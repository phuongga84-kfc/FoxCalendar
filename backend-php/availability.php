<?php
function cell($w, $items, $min, $share)
{
    $none = [
        "status" => null,
        "unavailable" => "private",
        "free" => [],
        "busy" => [],
        "details" => [],
        "longest" => 0,
    ];
    if (!in_array($share, ["details", "status"], true)) {
        return $none;
    }
    $blocks = [];
    $details = [];
    foreach ($items as $e) {
        if (!overlap($e["block"], $w)) {
            continue;
        }
        if ($e["busy"]) {
            if (!in_array($e["privacy"], ["details", "status"], true)) {
                return $none;
            }
            $blocks[] = $e["block"];
        }
        if (
            $share === "details" &&
            $e["privacy"] === "details" &&
            overlap($e, $w)
        ) {
            $details[] = array_intersect_key(
                $e,
                array_flip(["title", "start", "end", "location", "notes"]),
            );
        }
    }
    usort($blocks, fn($a, $b) => $a["start"] <=> $b["start"]);
    $busy = [];
    $free = [];
    $start = $w["start"];
    $longest = 0;
    foreach ($blocks as $b) {
        $end = min($b["end"], $w["end"]);
        if ($start < $b["start"]) {
            $free[] = span($start, $b["start"]);
        }
        if ($busy && $b["start"] <= $start) {
            $busy[count($busy) - 1]["end"] = max($start, $end);
        } else {
            $busy[] = span(max($w["start"], $b["start"]), $end);
        }
        $start = max($start, $end);
    }
    if ($start < $w["end"]) {
        $free[] = span($start, $w["end"]);
    }
    foreach ($free as $f) {
        $longest = max($longest, ($f["end"] - $f["start"]) / MINUTE);
    }
    $status = !$busy ? "free" : ($longest >= $min ? "partial" : "busy");
    return compact("busy", "free", "longest", "status", "details");
}
function matrix($g, $b)
{
    $range = dates($b, 62);
    $min = $b["min"];
    $threshold = $b["threshold"];
    $required = $b["required"];
    check(
        is_int($min) &&
            $min >= 1 &&
            is_int($threshold) &&
            $threshold >= 1 &&
            is_array($required) &&
            count($required) <= 500,
    );
    $windows = [];
    $rows = [];
    $matches = [];
    for ($d = $range["start"]; $d < $range["end"]; $d += DAY) {
        $day = date("Y-m-d", $d / 1000);
        $start = at($day, $b["a"]);
        $end = at($day, $b["b"]);
        if ($end <= $start) {
            $end += DAY;
        }
        check($end - $start >= $min * MINUTE);
        $windows[] = span($start, $end);
    }
    foreach ($g["members"] as $id => $m) {
        $user = findRow("users", $id);
        $cells = [];
        $share = $user ? $m["share"] : "hidden";
        $items =
            $share === "hidden"
                ? []
                : occurrences(
                    records("events", $id),
                    span($windows[0]["start"], $end),
                    true,
                );
        foreach ($windows as $w) {
            $c = cell($w, $items, $min, $share);
            if (!$user) {
                $c["unavailable"] = "missing";
            }
            $cells[] = $c;
        }
        $rows[] = [
            "id" => $id,
            "role" => $m["role"],
            "name" => $user["name"] ?? "Thành viên",
            "cells" => $cells,
            "updated" => $share === "hidden" ? null : $user["changed"] ?? null,
        ];
    }
    foreach ($windows as $i => $w) {
        $points = [];
        $active = [];
        $unavailable = [];
        foreach ($rows as $r) {
            $c = $r["cells"][$i];
            if ($c["status"] === null) {
                $unavailable[] = $r["id"];
            }
            foreach ($c["free"] as $f) {
                if ($f["end"] - $f["start"] >= $min * MINUTE) {
                    $points[$f["start"]][$r["id"]] = $f["end"];
                }
            }
        }
        ksort($points, SORT_NUMERIC);
        foreach ($points as $start => $new) {
            $active = array_filter(
                array_replace($active, $new),
                fn($t) => $t >= $start + $min * MINUTE,
            );
            $ids = array_keys($active);
            if (count($ids) < $threshold || array_diff($required, $ids)) {
                continue;
            }
            $missing = array_values(
                array_diff(array_keys($g["members"]), $ids),
            );
            $matches[] =
                span($start, min($active)) +
                compact("ids", "missing", "unavailable");
        }
    }
    usort(
        $matches,
        fn($a, $b) => count($b["ids"]) <=> count($a["ids"]) ?:
        $a["start"] <=> $b["start"],
    );
    return compact("rows", "windows", "matches");
}
