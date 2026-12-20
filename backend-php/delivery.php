<?php
use Minishlink\WebPush\WebPush;
use Minishlink\WebPush\Subscription;

function invalidateUsers(array $ids)
{
    foreach (array_unique($ids) as $id) {
        if (findRow("users", $id)) {
            put("revision", ["id" => $id, "value" => uuid()], $id);
        }
    }
}
function peers($u)
{
    $ids = [$u];
    foreach (records("groups") as $group) {
        if (isset($group["members"][$u])) {
            $ids = array_merge($ids, array_keys($group["members"]));
        }
    }
    return array_unique($ids);
}

// Close after each event so proxies which buffer output also deliver it immediately.
function streamChanges()
{
    $u = identity()["id"];
    $since = $_GET["since"] ?? "";
    check(is_string($since) && strlen($since) <= 36);
    header("Content-Type: text/event-stream; charset=utf-8");
    header("X-Accel-Buffering: no");
    $deadline = microtime(true) + (PHP_SAPI === "cli-server" ? 0.25 : 15);
    do {
        $version = findRow("revision", $u)["value"] ?? "initial";
        if ($version !== $since) {
            break;
        }
        usleep(PHP_SAPI === "cli-server" ? 50000 : 400000);
    } while (!connection_aborted() && microtime(true) < $deadline);
    check(identity()["id"] === $u, 401);
    $type = $version === $since ? "heartbeat" : "sync";
    echo "event: $type\nid: $version\ndata: {}\n\n";
    exit();
}
function vapid()
{
    static $keys;
    if (!isset($keys)) {
        $config = __DIR__ . "/push-config.php";
        $keys = is_file($config) ? require $config : [];
    }
    return $keys;
}
function deviceId($sid)
{
    return digest("device:" . $sid);
}
function subscribeDevice($user, $sid, $sub)
{
    $id = deviceId($sid);
    if ($sub === null) {
        dropRow("devices", $id);
        return;
    }
    check(!empty(vapid()), 503);
    $url = $sub["endpoint"];
    $keys = $sub["keys"];
    check(
        is_string($url) &&
            strlen($url) <= 2048 &&
            filter_var($url, FILTER_VALIDATE_URL) &&
            preg_match(
                '~^https://(?:fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/[^\s\\\\#]+$~iD',
                $url,
            ),
    );
    foreach (["p256dh" => 65, "auth" => 16] as $field => $length) {
        $v = $keys[$field];
        check(is_string($v) && preg_match('/^[a-zA-Z0-9_-]{1,100}$/D', $v));
        $raw = base64_decode(strtr($v, "-_", "+/"), true);
        check(
            $raw !== false &&
                strlen($raw) === $length &&
                ($field !== "p256dh" || $raw[0] === "\x04"),
        );
    }
    $lookup = digest($url);
    $old = findRow("devices", $lookup, true);
    if ($old && $old["id"] !== $id) {
        dropRow("devices", $old["id"]);
    }
    put(
        "devices",
        [
            "id" => $id,
            "user" => $user,
            "sid" => $sid,
            "subscription" => [
                "endpoint" => $url,
                "keys" => array_intersect_key(
                    $keys,
                    array_flip(["p256dh", "auth"]),
                ),
                "contentEncoding" => "aes128gcm",
            ],
        ],
        $user,
        $lookup,
    );
    queueDevice($user, $id);
}
function queueDevice($user, $id)
{
    put(
        "outbox",
        [
            "id" => $id,
            "user" => $user,
            "attempts" => 0,
            "next" => time(),
            "version" => uuid(),
        ],
        $user,
    );
}
function pushClient(array $options = [])
{
    require_once __DIR__ . "/vendor/autoload.php";
    return new WebPush(
        ["VAPID" => vapid()],
        ["TTL" => 300],
        6,
        ["allow_redirects" => false, "connect_timeout" => 3] + $options,
    );
}
function sendPush($client, $sub)
{
    return $client->sendOneNotification(
        Subscription::create($sub),
        json_encode(
            ["body" => "Bạn có thông báo mới trên FoxCalendar."],
            JSON_THROW_ON_ERROR,
        ),
    );
}
function drainPush()
{
    if (
        !vapid() ||
        !sql("SELECT GET_LOCK('foxcalendar_push_delivery',0)")->fetchColumn()
    ) {
        return;
    }
    try {
        $client = pushClient();
        $deadline = time() + 40;
        foreach (records("outbox") as $id => $job) {
            if (time() >= $deadline) {
                break;
            }
            if ($job["next"] > time()) {
                continue;
            }
            $device = findRow("devices", $id);
            $s = $device ? findRow("sessions", $device["sid"]) : null;
            $valid =
                $s &&
                $s["expires"] > time() &&
                $s["user"] === $job["user"] &&
                $device["user"] === $job["user"];
            $done = !$valid;
            $expired = !$valid;
            if ($valid) {
                try {
                    $report = sendPush($client, $device["subscription"]);
                    $expired = $report->isSubscriptionExpired();
                    $done = $expired || $report->isSuccess();
                } catch (Throwable) {
                };
            }
            beginWrite();
            if (
                (findRow("outbox", $id)["version"] ?? null) ===
                $job["version"]
            ) {
                if ($expired) {
                    dropRow("devices", $id);
                }
                if ($done || ++$job["attempts"] >= 5) {
                    dropRow("outbox", $id);
                } else {
                    $job["next"] = time() + 60 * 2 ** ($job["attempts"] - 1);
                    put("outbox", $job, $job["user"]);
                }
            }
            db()->commit();
        }
    } finally {
        sql("SELECT RELEASE_LOCK('foxcalendar_push_delivery')");
    }
}
