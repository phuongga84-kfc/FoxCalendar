<?php
date_default_timezone_set("Asia/Ho_Chi_Minh");
const DAY = 86400000,
    MINUTE = 60000;
class Fault extends Exception {}
function check($ok, $status = 400, $msg = "Thông tin không hợp lệ")
{
    if (!$ok) {
        throw new Fault($msg, $status);
    }
}
function uuid()
{
    $b = random_bytes(16);
    $b[6] = chr((ord($b[6]) & 15) | 64);
    $b[8] = chr((ord($b[8]) & 63) | 128);
    return vsprintf("%s%s-%s-%s-%s-%s%s%s", str_split(bin2hex($b), 4));
}
function secret()
{
    return rtrim(strtr(base64_encode(random_bytes(32)), "+/", "-_"), "=");
}
function digest($s)
{
    return hash("sha256", $s);
}
function db()
{
    static $pdo;
    $cfg = __DIR__ . "/config.php";
    $env = !getenv("FOX_DSN") && is_file($cfg) ? require $cfg : [];
    $dsn = $env["dsn"] ?? getenv("FOX_DSN");
    check(str_starts_with((string) $dsn, "mysql:"), 503);
    return $pdo ??= new PDO(
        $dsn,
        $env["user"] ?? getenv("FOX_USER"),
        $env["password"] ?? getenv("FOX_PASSWORD"),
        [
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        ],
    );
}
function sql($query, ...$args)
{
    $s = db()->prepare($query);
    $s->execute($args);
    return $s;
}
function beginWrite()
{
    db()->beginTransaction();
    check(
        sql("SELECT id FROM fox_lock WHERE id=1 FOR UPDATE")->fetchColumn(),
        503,
    );
}
function records($kind, $owner = null)
{
    $s =
        $owner === null
            ? sql("SELECT payload FROM fox_records WHERE kind=?", $kind)
            : sql(
                "SELECT payload FROM fox_records WHERE kind=? AND owner_id=?",
                $kind,
                $owner,
            );
    $rows = [];
    while ($v = $s->fetchColumn()) {
        $r = json_decode($v, true, 64, JSON_THROW_ON_ERROR);
        $rows[$r["id"]] = $r;
    }
    return $rows;
}
function findRow($kind, $id, $lookup = false)
{
    check(is_string($id) && $id !== "");
    $key = $lookup ? "lookup_key" : "id";
    $v = sql(
        "SELECT payload FROM fox_records WHERE kind=? AND $key=?",
        $kind,
        $id,
    )->fetchColumn();
    return $v === false ? null : json_decode($v, true, 64, JSON_THROW_ON_ERROR);
}
function put($kind, $r, $owner = "", $lookup = null)
{
    $json = json_encode($r, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
    if (!defined("FOX_INSERT_ONLY") && findRow($kind, $r["id"])) {
        sql(
            "UPDATE fox_records SET owner_id=?,lookup_key=?,payload=? WHERE kind=? AND id=?",
            $owner,
            $lookup,
            $json,
            $kind,
            $r["id"],
        );
    } else {
        sql(
            "INSERT INTO fox_records VALUES(?,?,?,?,?)",
            $kind,
            $r["id"],
            $owner,
            $lookup,
            $json,
        );
    }
    return $r;
}
function dropRow($kind, $id)
{
    sql("DELETE FROM fox_records WHERE kind=? AND id=?", $kind, $id);
}
function profile($r)
{
    return array_intersect_key($r, array_flip(["id", "name", "email"]));
}
function label($v)
{
    check(is_string($v) && trim($v) !== "" && mb_strlen($v) <= 100);
    return trim($v);
}
function auth($mode, $b)
{
    $raw = $_COOKIE["refresh"] ?? "";
    $cookie = [
        "path" => "/api/auth",
        "secure" => !str_starts_with(ORIGIN, "http://localhost:"),
        "httponly" => true,
        "samesite" => "Lax",
    ];
    if (in_array($mode, ["refresh", "logout"], true)) {
        $s = findRow("sessions", digest($raw), true);
        if ($mode === "logout") {
            if ($s) {
                dropRow("devices",deviceId($s["id"]));
                dropRow("outbox",deviceId($s["id"]));
                dropRow("sessions", $s["id"]);
            }
            setcookie("refresh", "", $cookie + ["expires" => 1]);
            return ["ok" => true];
        }
        if (!$raw && ($b["restore"] ?? false) === true) {
            return ["guest" => true];
        }
        check($s && $s["expires"] > time(), 401);
        $u = findRow("users", $s["user"]);
        check($u, 401);
    } else {
        check(in_array($mode, ["login", "register"], true), 404);
        $email = strtolower($b["email"]);
        $pw = $b["password"];
        check(
            filter_var($email, FILTER_VALIDATE_EMAIL) &&
                strlen($email) <= 254 &&
                is_string($pw) &&
                mb_strlen($pw) >= 10 &&
                strlen($pw) <= 72,
        );
        $u = findRow("users", $email, true);
        if ($mode === "register") {
            check(!$u, 409, "Email đã tồn tại");
            $u = put(
                "users",
                [
                    "id" => uuid(),
                    "email" => $email,
                    "name" => label($b["name"]),
                    "hash" => password_hash($pw, PASSWORD_BCRYPT, [
                        "cost" => 12,
                    ]),
                ],
                "",
                $email,
            );
        } else {
            check(
                $u && password_verify($pw, $u["hash"]),
                401,
                "Sai email hoặc mật khẩu",
            );
        }
        $s = ["id" => uuid(), "user" => $u["id"]];
    }
    $refresh = secret();
    $token = secret();
    $s["expires"] = time() + 2592000;
    put("sessions", $s, $u["id"], digest($refresh));
    put(
        "access",
        ["id" => digest($token), "sid" => $s["id"], "expires" => time() + 900],
        $u["id"],
    );
    setcookie("refresh", $refresh, $cookie + ["expires" => $s["expires"]]);
    return ["token" => $token, "user" => profile($u)];
}
function identity()
{
    check(
        preg_match(
            '/^Bearer ([a-zA-Z0-9_-]{43})$/D',
            $_SERVER["HTTP_AUTHORIZATION"] ??
                ($_SERVER["REDIRECT_HTTP_AUTHORIZATION"] ?? ""),
            $m,
        ),
        401,
    );
    $a = findRow("access", digest($m[1]));
    check($a && $a["expires"] > time(), 401);
    $s = findRow("sessions", $a["sid"]);
    check($s && $s["expires"] > time(), 401);
    $u = findRow("users", $s["user"]);
    check($u, 401);
    return $u + ["sessionId"=>$s["id"]];
}
