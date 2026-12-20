<?php
if (PHP_SAPI !== "cli") {
    exit(1);
}
require __DIR__ . "/store.php";
require __DIR__ . "/calendar.php";
require __DIR__ . "/groups.php";
require __DIR__ . "/delivery.php";
try {
    beginWrite();
    $now = time();
    foreach (
        [
            "sessions",
            "access",
            "notifications",
            "audit",
            "limits",
            "weather",
            "invites",
            "trash",
        ]
        as $kind
    ) {
        sql(
            "DELETE FROM fox_records WHERE kind=? AND CAST(JSON_UNQUOTE(JSON_EXTRACT(payload,'$.expires')) AS UNSIGNED)<=?",
            $kind,
            $kind === "trash" ? $now * 1000 : $now,
        );
    }
    foreach (records("events") as $e) {
        if (!isset($e["reminder"])) {
            continue;
        }
        $end = $now * 1000 + $e["reminder"] * MINUTE;
        foreach (occurrences([$e], span($end - 5 * MINUTE, $end + 1)) as $o) {
            if ($o["start"] > $end - 5 * MINUTE && $o["start"] <= $end) {
                notice(
                    $e["owner"],
                    "reminder",
                    "Sắp đến giờ · " . $e["title"],
                    null,
                    digest($e["id"] . "@" . $o["start"]),
                );
            }
        }
    }
    foreach (records("devices") as $id => $device) {
        if (!findRow("sessions", $device["sid"])) {
            dropRow("devices", $id);
            dropRow("outbox", $id);
        }
    }
    db()->commit();
    drainPush();
} catch (Throwable) {
    exit(1);
}
