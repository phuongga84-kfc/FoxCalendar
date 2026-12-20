<?php
function at($d, $h = "00:00")
{
    check(
        is_string($d) &&
            preg_match('/^(19[789]\d|20\d\d)-\d\d-\d\d$/D', $d) &&
            date("Y-m-d", strtotime($d)) === $d &&
            preg_match('/^([01]\d|2[0-3]):[0-5]\d$/D', $h),
    );
    return strtotime("$d $h") * 1000;
}
function span($start, $end)
{
    return compact("start", "end");
}
function dates($b, $max = 366)
{
    $w = span(at($b["from"]), at($b["to"]) + DAY);
    check($w["end"] > $w["start"] && $w["end"] - $w["start"] <= $max * DAY);
    return $w;
}
function overlap($a, $b)
{
    return $a["start"] < $b["end"] && $a["end"] > $b["start"];
}
function validSpan($b)
{
    foreach (["start", "end"] as $k) {
        check(
            is_int($b[$k]) &&
                $b[$k] % MINUTE === 0 &&
                $b[$k] >= -25200000 &&
                $b[$k] <= 4102419600000,
        );
    }
    check($b["end"] > $b["start"]);
    return span($b["start"], $b["end"]);
}
function eventData($b)
{
    validSpan($b);
    foreach (["title", "kind"] as $k) {
        $b[$k] = label($b[$k]);
    }
    foreach (["location" => 300, "notes" => 3000] as $k => $max) {
        check(is_string($b[$k]) && mb_strlen($b[$k]) <= $max);
    }
    check(
        preg_match('/^#[a-f0-9]{6}$/iD', $b["color"]) &&
            is_bool($b["busy"]) &&
            is_bool($b["allDay"]),
    );
    check(
        in_array(
            $b["repeat"],
            ["none", "daily", "weekly", "monthly", "yearly"],
            true,
        ) && in_array($b["privacy"], ["hidden", "status", "details"], true),
    );
    foreach (
        [
            "before" => 1440,
            "after" => 1440,
            "reminder" => 10080,
            "count" => 50000,
        ]
        as $k => $max
    ) {
        if (in_array($k, ["reminder", "count"]) && !array_key_exists($k, $b)) {
            continue;
        }
        check(
            is_int($b[$k]) &&
                $b[$k] >= ($k === "count" ? 1 : 0) &&
                $b[$k] <= $max,
        );
    }
    check(
        is_array($b["weekdays"]) &&
            array_is_list($b["weekdays"]) &&
            count($b["weekdays"]) <= 7,
    );
    foreach ($b["weekdays"] as $d) {
        check(is_int($d) && $d >= 0 && $d < 7);
    }
    if ($b["repeat"] === "weekly" && $b["weekdays"]) {
        check(
            in_array((int) date("w", $b["start"] / 1000), $b["weekdays"], true),
        );
    }
    if ($b["allDay"]) {
        foreach (["start", "end"] as $k) {
            check(date("Hi", $b[$k] / 1000) === "0000");
        };
    }
    if (array_key_exists("until", $b)) {
        check(!isset($b["count"]) && at($b["until"]) + DAY > $b["start"]);
    }
    return array_intersect_key(
        $b,
        array_flip(
            explode(
                " ",
                "title kind color location notes busy allDay before after start end reminder repeat weekdays until count privacy",
            ),
        ),
    );
}
function starts($e, $limit)
{
    $base = $e["start"] / 1000;
    $n = 0;
    if (isset($e["until"])) {
        $limit = min($limit, at($e["until"]) + DAY);
    }
    for ($t = $e["start"]; $t < $limit; $t += DAY) {
        $d = $t / 1000;
        if (
            $e["repeat"] === "weekly" &&
            !in_array(
                (int) date("w", $d),
                $e["weekdays"] ?: [(int) date("w", $base)],
                true,
            )
        ) {
            continue;
        }
        if ($e["repeat"] === "monthly" && date("d", $d) !== date("d", $base)) {
            continue;
        }
        if ($e["repeat"] === "yearly" && date("md", $d) !== date("md", $base)) {
            continue;
        }
        yield ++$n => $t;
        if ($e["repeat"] === "none" || $n >= ($e["count"] ?? PHP_INT_MAX)) {
            break;
        }
    }
}
function occurrence($e, $start)
{
    $end = $start + $e["end"] - $e["start"];
    $block = span($start - $e["before"] * MINUTE, $end + $e["after"] * MINUTE);
    unset($e["skip"], $e["external"], $e["owner"]);
    return span($start, $end) + ["origin" => $e["start"], "block" => $block] +
        $e;
}
function occurrences($events, $w, $buffer = false)
{
    $out = [];
    foreach ($events as $e) {
        foreach (starts($e, $w["end"] + DAY) as $t) {
            if (in_array($t, $e["skip"] ?? [], true)) {
                continue;
            }
            $o = occurrence($e, $t);
            if (overlap($buffer ? $o["block"] : $o, $w)) {
                $out[] = $o;
            }
        };
    }
    usort($out, fn($a, $b) => $a["start"] <=> $b["start"]);
    return $out;
}
function saveEvent($u, $e)
{
    $e += ["id" => uuid(), "version" => 0, "skip" => []];
    $e["owner"] = $u;
    return put("events", $e, $u);
}
function singleEvent($e)
{
    unset($e["until"], $e["count"]);
    $e["repeat"] = "none";
    $e["skip"] = [];
    return $e;
}
function splitEvent($u, $e, $scope, $start, $data = null)
{
    check(!isset($e["activity"]), 403);
    $id = $e["id"];
    $e["version"]++;
    if (
        $scope === "all" ||
        $e["repeat"] === "none" ||
        ($scope === "future" && $start === $e["start"])
    ) {
        if ($data) {
            if (
                $data["start"] !== $e["start"] ||
                $data["repeat"] !== $e["repeat"]
            ) {
                $e["skip"] = [];
            }
            saveEvent(
                $u,
                $data +
                    array_intersect_key(
                        $e,
                        array_flip(["id", "version", "external", "skip"]),
                    ),
            );
            return null;
        }
        dropRow("events", $id);
    } else {
        check(
            in_array($scope, ["one", "range", "future"], true) &&
                is_int($start) &&
                !in_array($start, $e["skip"], true),
        );
        foreach (starts($e, $start + 1) as $n => $t) {
        }
        check(isset($t) && $t === $start);
        $rest = $e;
        if ($scope === "future") {
            $rest["count"] = $n - 1;
            unset($rest["until"]);
            if (isset($e["count"])) {
                $e["count"] -= $n - 1;
            }
            $e["skip"] = array_values(
                array_filter($e["skip"], fn($x) => $x >= $start),
            );
            $rest["skip"] = array_values(
                array_filter($rest["skip"], fn($x) => $x < $start),
            );
            if ($data) {
                $data["skip"] = $e["skip"];
            }
        } else {
            $rest["skip"][] = $start;
            $e = singleEvent($e);
            if ($data) {
                $data = singleEvent($data);
            }
        }
        saveEvent($u, $rest);
        $e["end"] += $start - $e["start"];
        $e["start"] = $start;
        unset($e["external"]);
        if ($data) {
            saveEvent($u, $data);
            return null;
        }
    }
    $days = (int) (getenv("EVENT_TRASH_DAYS") ?: 30);
    check($days >= 1 && $days <= 3650);
    $trash = put(
        "trash",
        [
            "id" => uuid(),
            "owner" => $u,
            "snapshot" => $e,
            "expires" => (time() + $days * 86400) * 1000,
            "deletedAt" => time(),
        ],
        $u,
    );
    return $trash["id"];
}
function calendarApi($op, $u, $b)
{
    if ($op === "events") {
        $e = saveEvent($u, eventData($b));
        return occurrence($e, $e["start"]);
    }
    if ($op === "edit") {
        $e = findRow("events", $b["id"]);
        check($e && $e["owner"] === $u, 403);
        check(
            $e["version"] === $b["version"],
            409,
            "Lịch đã thay đổi, hãy tải lại",
        );
        check(in_array($b["scope"], ["one", "future", "all"], true));
        check(is_int($b["start"]) && $b["start"] >= -25200000 && $b["start"] <= 4102419600000 && $b["start"] % MINUTE === 0);
        splitEvent(
            $u,
            $e,
            $b["scope"],
            $b["start"],
            array_key_exists("data", $b) ? eventData($b["data"]) : null,
        );
        return ["ok" => true];
    }
    $events = records("events", $u);
    if ($op === "import") {
        check(count($b["entries"]) >= 1 && count($b["entries"]) <= 100);
        $map = array_column(
            array_filter($events, fn($x) => isset($x["external"])),
            null,
            "external",
        );
        foreach ($b["entries"] as $x) {
            check(
                is_string($x["uid"]) &&
                    strlen($x["uid"]) > 0 &&
                    strlen($x["uid"]) <= 512 &&
                    is_bool($x["cancel"]),
            );
            $key = digest($x["uid"]);
            $old = $map[$key] ?? null;
            if ($x["cancel"]) {
                if ($old) {
                    dropRow("events", $old["id"]);
                }
                unset($map[$key]);
                continue;
            }
            $e = eventData($x["data"]);
            check($e["repeat"] === "none");
            $map[$key] = saveEvent(
                $u,
                $e + [
                    "id" => $old["id"] ?? uuid(),
                    "version" => ($old["version"] ?? -1) + 1,
                    "external" => $key,
                ],
            );
        }
        return ["ok" => true];
    }
    if ($op === "bulk-restore" || $op === "bulk-permanent") {
        check(
            array_is_list($b["ids"]) &&
                count($b["ids"]) > 0 &&
                count($b["ids"]) <= 5000,
        );
        foreach ($b["ids"] as $id) {
            $r = findRow("trash", $id);
            check(
                $r && $r["owner"] === $u && $r["expires"] > time() * 1000,
                403,
            );
            if ($op === "bulk-restore") {
                $e = $r["snapshot"];
                unset($e["id"], $e["activity"]);
                if (isset($e["external"])) {
                    check(
                        !in_array(
                            $e["external"],
                            array_column($events, "external"),
                            true,
                        ),
                        409,
                    );
                }
                $events[] = saveEvent($u, $e);
            }
            dropRow("trash", $id);
        }
        return ["count" => count($b["ids"])];
    }
    check(in_array($op, ["bulk-preview", "bulk-delete"], true), 404);
    $q = $b;
    unset($q["token"], $q["confirmed"]);
    ksort($q);
    ksort($events);
    $token = digest(json_encode([$u, $q, $events], JSON_THROW_ON_ERROR));
    if ($op === "bulk-delete") {
        check(
            ($b["token"] ?? "") === $token,
            409,
            "Lịch đã thay đổi. Hãy xem trước lại.",
        );
    }
    $w = dates($q);
    $scope = $q["scope"];
    check(in_array($scope, ["one", "range", "future", "all"], true));
    $selected = [];
    $series = [];
    foreach ($q["selected"] ?? [] as $x) {
        $selected[$x["id"] . "@" . $x["start"]] = true;
        $series[$x["id"]] = true;
    }
    check(
        !array_key_exists("selected", $q)
            ? $scope !== "one"
            : count($selected) > 0 &&
                count($selected) === count($q["selected"]),
    );
    $rows = [];
    $plans = [];
    $outside = false;
    $full = true;
    $recurring = 0;
    foreach ($events as $id => $e) {
        $times = [];
        $remaining = false;
        $matches =
            !isset($e["activity"]) &&
            (empty($q["kind"]) || $q["kind"] === $e["kind"]) &&
            (empty($q["busy"]) || $e["busy"]) &&
            (empty($q["single"]) || $e["repeat"] === "none") &&
            mb_stripos($e["title"], $q["term"] ?? "") !== false;
        foreach (starts($e, 4102419600000) as $t) {
            if (in_array($t, $e["skip"], true)) {
                continue;
            }
            $o = occurrence($e, $t);
            $fits = $t >= $w["start"] && $o["end"] <= $w["end"];
            $key = "$id@$t";
            if (
                $matches &&
                ($fits ||
                    (($q["cross"] ?? false) === true && overlap($o, $w))) &&
                (!isset($q["selected"]) ||
                    isset($selected[$key]) ||
                    ($scope === "range" &&
                        isset($series[$id]) &&
                        $e["repeat"] !== "none"))
            ) {
                unset($selected[$key]);
                $times[] = $t;
                if (!$fits) {
                    $outside = true;
                }
            } elseif (!$times || $scope !== "future") {
                $remaining = true;
            }
            if ($t >= $w["end"]) {
                break;
            }
        }
        if ($remaining && !($scope === "all" && $times)) {
            $full = false;
        }
        if (!$times) {
            continue;
        }
        if ($e["repeat"] !== "none") {
            $recurring++;
            if (in_array($scope, ["all", "future"])) {
                $outside = true;
                $times = [$scope === "all" ? $e["start"] : $times[0]];
            }
        }
        foreach ($times as $t) {
            $rows[] = occurrence($e, $t);
            $plans[] = [$id, $t];
            check(count($rows) <= 5000);
        }
    }
    check(!$selected, 403);
    $count = count($rows);
    $full = $full && $count > 0;
    usort($rows, fn($a, $b) => $a["start"] <=> $b["start"]);
    if ($op === "bulk-preview") {
        return compact(
            "token",
            "rows",
            "count",
            "full",
            "outside",
            "recurring",
        );
    }
    check($count && (!$full || ($b["confirmed"] ?? false) === true));
    $ids = [];
    foreach ($plans as [$id, $t]) {
        $ids[] = splitEvent($u, findRow("events", $id), $scope, $t);
    }
    return compact("ids", "count");
}
