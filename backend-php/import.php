<?php
if (PHP_SAPI !== "cli") {
    exit(1);
}
require __DIR__ . "/store.php";
require __DIR__ . "/calendar.php";
require __DIR__ . "/groups.php";
define("FOX_INSERT_ONLY", true);
set_error_handler(function () {
    throw new InvalidArgumentException();
});
function migratedEvent($x, $u)
{
    check($x["user"] === $u);
    return eventData($x) + [
            "id" => $x["_id"],
            "owner" => $u,
            "version" => $x["version"] ?? 0,
        ] +
        array_intersect_key($x, array_flip(["activity", "external"]));
}
try {
    $merge = in_array("--merge", $argv, true);
    $input = defined("FOX_SOURCE_FILE") ? file_get_contents(FOX_SOURCE_FILE) : stream_get_contents(STDIN);
    if (in_array("--encrypted", $argv, true)) {
        $bundle = base64_decode($input, true);
        $key = base64_decode(
            trim(file_get_contents(getenv("FOX_MIGRATION_KEY_FILE") ?: __DIR__ . "/migration.key")),
            true,
        );
        check(strlen($key) === 32);
        $compressed = openssl_decrypt(
            substr($bundle, 28),
            "aes-256-gcm",
            $key,
            OPENSSL_RAW_DATA,
            substr($bundle, 0, 12),
            substr($bundle, 12, 16),
        );
        check($compressed !== false);
        $input = gzdecode($compressed);
    }
    $src = json_decode($input, true, 64, JSON_THROW_ON_ERROR);
    $backup = in_array("--backup", $argv, true);
    if ($backup) {
        $table = "fox_backup_" . gmdate("Ymd_His");
        sql("CREATE TABLE $table LIKE fox_records");
    }
    beginWrite();
    if ($backup) {
        $saved = sql("INSERT INTO $table SELECT * FROM fox_records WHERE kind NOT IN ('access','sessions','devices','outbox','limits','weather')")->rowCount();
        check((int)sql("SELECT COUNT(*) FROM $table")->fetchColumn() === $saved);
        db()->commit();
        beginWrite();
    }
    if (!$merge) {
        check(
            (int) sql("SELECT COUNT(*) FROM fox_records")->fetchColumn() === 0,
        );
    }
    $counts = fn() => sql(
        "SELECT kind,COUNT(*) FROM fox_records GROUP BY kind",
    )->fetchAll(PDO::FETCH_KEY_PAIR);
    $before = $counts();
    foreach ($src["users"] as $account) {
        check(
            !findRow("users", $account["_id"]) &&
                !findRow("users", strtolower($account["email"]), true),
            409,
        );
    }
    $users = [];
    $groups = [];
    $events = [];
    $activities = [];
    foreach ($src["users"] as $x) {
        $u = $x["_id"];
        check(
            !isset($users[$u]) &&
                preg_match(
                    '/^\$2[aby]\$\d\d\$[.\/A-Za-z0-9]{53}$/D',
                    $x["hash"],
                ),
        );
        $users[$u] = put(
            "users",
            [
                "id" => $u,
                "name" => label($x["name"]),
                "email" => strtolower($x["email"]),
                "hash" => $x["hash"],
                "changed" => gmdate("c", intdiv($x["changed"] ?? 0, 1000)),
            ],
            "",
            strtolower($x["email"]),
        );
    }
    foreach ($src["personal_events"] as $x) {
        $u = $x["user"];
        check(isset($users[$u]));
        $events[$x["_id"]] = migratedEvent($x, $u);
    }
    foreach ($src["event_exceptions"] as $x) {
        check(isset($events[$x["event"]]));
        $events[$x["event"]]["skip"][] = $x["original"];
    }
    foreach ($events as $e) {
        saveEvent($e["owner"], $e);
    }
    foreach ($src["groups"] as $x) {
        $groups[$x["_id"]] = ["id" => $x["_id"], "members" => []] + details($x);
    }
    foreach ($src["group_members"] as $x) {
        check(
            isset($users[$x["user"]], $groups[$x["group"]]) &&
                in_array($x["share"], ["hidden", "status", "details"], true) &&
                in_array($x["role"], ["owner", "admin", "member"], true),
        );
        $groups[$x["group"]]["members"][$x["user"]] = [
            "role" => $x["role"],
            "share" => $x["share"],
        ];
    }
    foreach ($groups as $g) {
        check(
            count(
                array_keys(array_column($g["members"], "role"), "owner", true),
            ) === 1,
        );
        put("groups", $g);
    }
    foreach ($src["group_invites"] as $x) {
        if ($x["expires"] > time() * 1000 && isset($groups[$x["group"]])) {
            put(
                "invites",
                [
                    "id" => $x["digest"],
                    "group" => $x["group"],
                    "expires" => intdiv($x["expires"], 1000),
                ],
                $x["group"],
            );
        }
    }
    foreach ($src["group_activities"] as $x) {
        check(isset($groups[$x["group"]]));
        $activities[$x["_id"]] = [
            "id" => $x["_id"],
            "createdAt" => $x["createdAt"] / 1000,
            "votes" => [],
            "responses" => [],
        ] +
            array_intersect_key(
                $x,
                array_flip([
                    "title",
                    "creator",
                    "chosen",
                    "cancelled",
                    "group",
                ]),
            ) + ["cancelled" => false];
    }
    foreach ($src["polls"] as $x) {
        check(isset($activities[$x["activity"]]));
        $activities[$x["activity"]]["options"] = array_map(
            "validSpan",
            $x["options"],
        );
    }
    foreach (
        ["poll_votes" => "votes", "activity_participants" => "responses"]
        as $k => $field
    ) {
        foreach ($src[$k] as $x) {
            $id = $x["activity"];
            check(
                isset(
                    $groups[$activities[$id]["group"]]["members"][$x["user"]],
                ),
            );
            $activities[$id][$field][$x["user"]] = array_intersect_key(
                $x,
                array_flip(["user", "choices", "response"]),
            );
        }
    }
    foreach ($activities as $a) {
        check(!empty($a["options"]));
        put("activities", $a, $a["group"]);
    }
    foreach ($src["event_trash"] as $x) {
        if ($x["expires"] <= time() * 1000) {
            continue;
        }
        $u = $x["user"];
        check(isset($users[$u]));
        $snapshot = migratedEvent($x["snapshot"], $u);
        $snapshot["skip"] = array_column($x["exceptions"] ?? [], "original");
        put(
            "trash",
            [
                "id" => $x["_id"],
                "owner" => $u,
                "expires" => $x["expires"],
                "deletedAt" => $x["deletedAt"] / 1000,
                "snapshot" => $snapshot,
            ],
            $u,
        );
    }
    foreach (
        [
            "user_settings" => "settings",
            "notifications" => "notifications",
            "calendar_connections" => "connections",
            "audit_logs" => "audit",
        ]
        as $k => $kind
    ) {
        foreach ($src[$k] as $x) {
            $u = $x["user"];
            check(isset($users[$u]));
            if (isset($x["expires"])) {
                $x["expires"] = intdiv($x["expires"], 1000);
                if ($x["expires"] <= time()) {
                    continue;
                }
            }
            $x["id"] = $kind === "settings" ? $u : $x["_id"];
            if ($kind === "settings") {
                $x = array_intersect_key(
                    $x,
                    array_flip(["id", "disabled", "muted"]),
                );
            }
            if ($kind === "notifications") {
                $x["createdAt"] = gmdate("c", intdiv($x["createdAt"], 1000));
            }
            put($kind, $x, $u, $x["key"] ?? null);
        }
    }
    $after = $counts();
    foreach (
        [
            "users" => $users,
            "groups" => $groups,
            "events" => $events,
            "activities" => $activities,
        ]
        as $kind => $rows
    ) {
        check(($after[$kind] ?? 0) - ($before[$kind] ?? 0) === count($rows));
    }
    check(count($events) === count($src["personal_events"]));
    check(
        array_sum(array_map(fn($g) => count($g["members"]), $groups)) ===
            count($src["group_members"]),
    );
    foreach ($events as $id => $e) {
        $stored = findRow("events", $id);
        check(
            $stored["owner"] === $e["owner"] &&
                $stored["privacy"] === $e["privacy"] &&
                $stored["skip"] === ($e["skip"] ?? []),
        );
    }
    $summary = [];
    foreach ($after as $kind => $n) {
        if ($n > ($before[$kind] ?? 0)) {
            $summary[$kind] = $n - ($before[$kind] ?? 0);
        }
    }
    $summary["exceptions"] = count($src["event_exceptions"]);
    $summary["members"] = count($src["group_members"]);
    db()->commit();
    echo json_encode(["imported" => $summary, "backup" => $table ?? null]);
} catch (Throwable $err) {
    if (isset($src)) {
        try {
            if (db()->inTransaction()) {
                db()->rollBack();
            }
        } catch (Throwable) {
        }
    }
    echo json_encode([
        "rolledBack" => true,
        "line" => $err->getLine(),
        "code" => (int) $err->getCode(),
    ]);
    exit(1);
}
