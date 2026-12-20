<?php
ini_set("display_errors", "0");
ini_set("log_errors", "0");
require __DIR__ . "/../store.php";
require __DIR__ . "/../calendar.php";
require __DIR__ . "/../groups.php";
require __DIR__ . "/../availability.php";
require __DIR__ . "/../weather.php";
require __DIR__ . "/../delivery.php";
define("ORIGIN", getenv("FOX_ORIGIN") ?: "https://calendar.foxlabs.id.vn");
header("Content-Type: application/json; charset=utf-8");
header("Cache-Control: private, no-store");
header("X-Content-Type-Options: nosniff");
header("Vary: Origin");
set_error_handler(static function () {
    throw new InvalidArgumentException();
});
function rateLimit($kind, $max)
{
    $id = digest($kind . $_SERVER["REMOTE_ADDR"] . floor(time() / 60));
    $r = findRow("limits", $id) ?? [
        "id" => $id,
        "hits" => 0,
        "expires" => time() + 120,
    ];
    check(++$r["hits"] <= $max, 429);
    put("limits", $r);
}
function route($op, $post, $b)
{
    if (!$post && $op === "stream") {
        streamChanges();
    }
    if (!$post && $op === "health") {
        sql("SELECT id FROM fox_lock");
        return ["ok" => true];
    }
    if ($post && str_starts_with($op, "weather/")) {
        beginWrite();
        rateLimit("weather", 100);
        db()->commit();
        return weather($op, $b);
    }
    if ($post && str_starts_with($op, "auth/")) {
        if (!in_array($op, ["auth/refresh", "auth/logout"], true)) {
            beginWrite();
            rateLimit("auth", 25);
            db()->commit();
        }
        beginWrite();
        return auth(substr($op, 5), $b);
    }
    if ($post && !str_ends_with($op, "/search")) {
        beginWrite();
    } else {
        db()->beginTransaction();
    }
    $user = identity();
    $u = $user["id"];
    $sid = $user["sessionId"];
    unset($user["sessionId"]);
    if (
        preg_match('#^groups/([a-f0-9-]{36})/(search|activities)$#D', $op, $m)
    ) {
        $g = memberGroup($m[1], $u);
        check($post === ($m[2] === "search"), 405);
        return $post ? matrix($g, $b) : activities($m[1]);
    }
    if (!$post) {
        if ($op === "events") {
            return occurrences(records("events", $u), dates($_GET));
        }
        if ($op === "groups") {
            return groupsOf($u);
        }
        if ($op === "events/trash") {
            $out = [];
            foreach (records("trash", $u) as $r) {
                if ($r["expires"] > time() * 1000) {
                    $out[] =
                        ["id" => $r["id"], "expires" => $r["expires"]] +
                        array_intersect_key(
                            $r["snapshot"],
                            array_flip([
                                "title",
                                "kind",
                                "start",
                                "end",
                                "repeat",
                            ]),
                        );
                }
            }
            usort($out, fn($a, $b) => $b["expires"] <=> $a["expires"]);
            return $out;
        }
        $settings = findRow("settings", $u) ?? [
            "disabled" => [],
            "muted" => [],
        ];
        unset($settings["push"]);
        $notifications = [];
        foreach (records("notifications", $u) as $r) {
            if ($r["expires"] > time() && $r["kind"] !== "nudge") {
                $notifications[] = [
                    "_id" => $r["id"],
                    "createdAt" => $r["createdAt"],
                    "message" => $r["message"],
                ];
            }
        }
        usort(
            $notifications,
            fn($a, $b) => strcmp($b["createdAt"], $a["createdAt"]),
        );
        if ($op === "inbox") {
            return [
                "key" => vapid()["publicKey"] ?? null,
                "pushEnabled" => !!findRow("devices", deviceId($sid)),
                "notifications" => array_slice($notifications, 0, 50),
            ] + $settings;
        }
        check($op === "export", 404);
        $groups = groupsOf($u);
        $votes = [];
        $responses = [];
        foreach ($groups as $g) {
            foreach (records("activities", $g["id"]) as $a) {
                if (isset($a["votes"][$u])) {
                    $votes[] = ["activity" => $a["id"]] + $a["votes"][$u];
                }
                if (isset($a["responses"][$u])) {
                    $responses[] =
                        ["activity" => $a["id"]] + $a["responses"][$u];
                }
            }
        }
        return [
            "profile" => profile($user),
            "events" => array_values(records("events", $u)),
        ] +
            compact(
                "groups",
                "settings",
                "votes",
                "responses",
                "notifications",
            );
    }
    if (in_array($op, ["groups", "join", "action"], true)) {
        $before = peers($u);
        $out = groupsApi($op, $u, $b);
        invalidateUsers(array_merge($before, peers($u)));
        return $out;
    }
    if ($op === "settings") {
        $muted = $b["muted"];
        $disabled = $b["disabled"];
        check(
            array_is_list($muted) &&
                count($muted) <= 500 &&
                array_is_list($disabled) &&
                !array_diff($disabled, [
                    "invite",
                    "poll",
                    "change",
                    "final",
                    "reminder",
                    "conflict",
                ]),
        );
        foreach ($muted as $id) {
            check(is_string($id) && strlen($id) === 36);
        }
        if (array_key_exists("push", $b)) {
            subscribeDevice($u, $sid, $b["push"]);
        }
        put("settings", ["id" => $u] + compact("muted", "disabled"), $u);
        invalidateUsers([$u]);
        return ["ok" => true];
    }
    if ($op === "erase") {
        check(password_verify($b["password"], $user["hash"]), 403);
        invalidateUsers(peers($u));
        foreach (groupsOf($u) as $row) {
            check($row["role"] !== "owner", 409);
            $g = memberGroup($row["id"], $u);
            leaveGroup($g, $u);
            put("groups", $g);
        }
        sql(
            "DELETE FROM fox_records WHERE owner_id=? AND kind IN ('access','sessions','events','trash','notifications','settings','connections','audit','devices','outbox','revision')",
            $u,
        );
        dropRow("users", $u);
        setcookie("refresh", "", ["path" => "/api/auth", "expires" => 1]);
        return ["ok" => true];
    }
    $r = calendarApi($op, $u, $b);
    if ($op !== "bulk-preview") {
        $user["changed"] = gmdate("c");
        put("users", $user, "", $user["email"]);
        invalidateUsers(peers($u));
    }
    return $r;
}
try {
    $method = $_SERVER["REQUEST_METHOD"];
    $origin = $_SERVER["HTTP_ORIGIN"] ?? "";
    if ($origin === ORIGIN) {
        header("Access-Control-Allow-Origin: " . ORIGIN);
        header("Access-Control-Allow-Credentials: true");
        header("Access-Control-Allow-Headers: Content-Type, Authorization");
        header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
    }
    if ($method === "OPTIONS") {
        check($origin === ORIGIN, 403);
        http_response_code(204);
        exit();
    }
    check(in_array($method, ["POST", "GET"], true), 405);
    $post = $method === "POST";
    $b = [];
    $path = parse_url($_SERVER["REQUEST_URI"], PHP_URL_PATH);
    check(str_starts_with($path, "/api/"), 404);
    $op = substr($path, 5);
    if ($post) {
        check($origin === ORIGIN, 403);
        check(
            strtolower(
                trim(explode(";", $_SERVER["CONTENT_TYPE"] ?? "")[0]),
            ) === "application/json",
            415,
        );
        $raw = file_get_contents("php://input", false, null, 0, 1048577);
        check(
            strlen($raw) <= (str_starts_with($op, "bulk-") ? 1048576 : 102400),
            413,
        );
        $b = json_decode($raw, true, 32);
        check(is_array($b) && str_starts_with(ltrim($raw), "{"));
    }
    $result = json_encode(route($op, $post, $b), JSON_THROW_ON_ERROR);
    if (db()->inTransaction()) {
        db()->commit();
    }
    echo $result;
} catch (Throwable $e) {
    try {
        if (db()->inTransaction()) {
            db()->rollBack();
        }
    } catch (Throwable) {
    }
    $status =
        $e instanceof Fault
            ? $e->getCode()
            : ($e instanceof InvalidArgumentException || $e instanceof TypeError
                ? 400
                : 500);
    http_response_code($status);
    echo json_encode([
        "error" =>
            $e instanceof Fault ? $e->getMessage() : "Không thể xử lý yêu cầu",
    ]);
}
