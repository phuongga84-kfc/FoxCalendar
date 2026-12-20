<?php
function details($b)
{
    $name = label($b["name"]);
    $description = $b["description"];
    $avatar = $b["avatar"];
    check(
        is_string($description) &&
            mb_strlen($description) <= 500 &&
            is_string($avatar) &&
            strlen($avatar) <= 500 &&
            ($avatar === "" ||
                (filter_var($avatar, FILTER_VALIDATE_URL) &&
                    str_starts_with($avatar, "https://"))),
    );
    return compact("name", "description", "avatar");
}
function groupsOf($u)
{
    $out = [];
    foreach (records("groups") as $g) {
        if (isset($g["members"][$u])) {
            $out[] = ["id" => $g["id"]] + details($g) + $g["members"][$u];
        }
    }
    return $out;
}
function memberGroup($id, $u)
{
    $g = findRow("groups", $id);
    check(isset($g["members"][$u]), 403, "Bạn không thuộc nhóm này");
    return $g;
}
function notice($u, $kind, $message, $group = null, $key = null)
{
    $p = findRow("settings", $u);
    if (
        in_array($kind, $p["disabled"] ?? [], true) ||
        in_array($group, $p["muted"] ?? [], true)
    ) {
        return;
    }
    if ($key && findRow("notifications", $key, true)) {
        return;
    }
    put(
        "notifications",
        [
            "id" => uuid(),
            "createdAt" => gmdate("c"),
            "expires" => time() + 2592000,
        ] + compact("message", "kind", "group"),
        $u,
        $key,
    );
    invalidateUsers([$u]);
    foreach(records("devices",$u) as $device)queueDevice($u,$device["id"]);
}
function updateLink($u, $a, $yes)
{
    foreach (records("events", $u) as $e) {
        if (($e["activity"] ?? null) === $a["id"]) {
            if (!$yes) {
                dropRow("events", $e["id"]);
            } else {
                saveEvent(
                    $u,
                    $a["options"][$a["chosen"]] + [
                            "version" => $e["version"] + 1,
                        ] +
                        $e,
                );
            }
            return;
        }
    }
    if ($yes) {
        saveEvent(
            $u,
            $a["options"][$a["chosen"]] + [
                "activity" => $a["id"],
                "title" => $a["title"],
                "kind" => "Nhóm",
                "color" => "#7355cf",
                "location" => "",
                "notes" => "",
                "busy" => true,
                "before" => 0,
                "after" => 0,
                "weekdays" => [],
                "allDay" => false,
                "repeat" => "none",
                "privacy" => "status",
            ],
        );
    }
}
function leaveGroup(&$g, $u)
{
    unset($g["members"][$u]);
    foreach (records("activities", $g["id"]) as $a) {
        updateLink($u, $a, false);
        unset($a["votes"][$u], $a["responses"][$u]);
        if (($a["creator"] ?? null) === $u) {
            unset($a["creator"]);
        }
        put("activities", $a, $g["id"]);
    }
}
function activities($id)
{
    $out = [];
    foreach (records("activities", $id) as $a) {
        $a["votes"] = array_values($a["votes"]);
        $a["responses"] = array_values($a["responses"]);
        $out[] = $a;
    }
    usort($out, fn($a, $b) => $b["createdAt"] <=> $a["createdAt"]);
    return $out;
}
function groupsApi($op, $u, $b)
{
    $member = ["role" => "member", "share" => "status"];
    if ($op === "groups") {
        $id = uuid();
        put(
            "groups",
            [
                "id" => $id,
                "members" => [$u => ["role" => "owner", "share" => "status"]],
            ] + details($b),
        );
        return compact("id");
    }
    if ($op === "join") {
        check(is_string($b["code"]) && strlen($b["code"]) === 43);
        $invite = findRow("invites", digest($b["code"]));
        check($invite && $invite["expires"] > time(), 404);
        $id = $invite["group"];
        $g = findRow("groups", $id);
        check($g, 404);
        check(!isset($g["members"][$u]), 409);
        $g["members"][$u] = $member;
        put("groups", $g);
        return compact("id");
    }
    $id = $b["group"];
    $g = memberGroup($id, $u);
    $m = $g["members"][$u];
    $manager = in_array($m["role"], ["owner", "admin"], true);
    $owner = $m["role"] === "owner";
    $type = $b["type"];
    check(is_string($type));
    switch ($type) {
        case "share":
            check(in_array($b["share"], ["hidden", "status", "details"], true));
            $g["members"][$u]["share"] = $b["share"];
            break;
        case "edit":
            check($manager, 403);
            $g = details($b) + $g;
            break;
        case "invite":
            check($manager, 403);
            $code = secret();
            put(
                "invites",
                [
                    "id" => digest($code),
                    "group" => $id,
                    "expires" => time() + 7 * 86400,
                ],
                $id,
            );
            if (!empty($b["email"])) {
                $to = findRow("users", strtolower($b["email"]), true);
                if ($to) {
                    notice(
                        $to["id"],
                        "invite",
                        "Mã mời tham gia nhóm: " . $code,
                        $id,
                    );
                }
            }
            return compact("code");
        case "delete":
            check($owner, 403);
            foreach (array_keys($g["members"]) as $uid) {
                leaveGroup($g, $uid);
            }
            sql(
                "DELETE FROM fox_records WHERE kind='activities' AND owner_id=?",
                $id,
            );
            dropRow("groups", $id);
        case "revoke":
            check($manager, 403);
            sql(
                "DELETE FROM fox_records WHERE kind='invites' AND owner_id=?",
                $id,
            );
            return ["ok" => true];
        case "leave":
            check(!$owner, 409);
            leaveGroup($g, $u);
            break;
        case "role":
        case "transfer":
        case "remove":
            $t = $b["target"];
            check(is_string($t) && $t !== $u && isset($g["members"][$t]));
            check(
                $owner ||
                    ($manager &&
                        $type === "remove" &&
                        $g["members"][$t]["role"] === "member"),
                403,
            );
            if ($type === "remove") {
                leaveGroup($g, $t);
            } elseif ($type === "transfer") {
                $g["members"][$u]["role"] = "admin";
                $g["members"][$t]["role"] = "owner";
            } else {
                check(in_array($b["role"], ["admin", "member"], true));
                $g["members"][$t]["role"] = $b["role"];
            }
            break;
        default:
            if ($type === "propose") {
                check(
                    array_is_list($b["options"]) &&
                        count($b["options"]) >= 1 &&
                        count($b["options"]) <= 20,
                );
                $a = [
                    "id" => uuid(),
                    "group" => $id,
                    "creator" => $u,
                    "title" => label($b["title"]),
                    "options" => array_map("validSpan", $b["options"]),
                    "votes" => [],
                    "responses" => [],
                    "cancelled" => false,
                    "createdAt" => microtime(true),
                ];
                $kind = "poll";
                $message = "Bình chọn mới · ";
            } else {
                $a = findRow("activities", $b["activity"]);
                check($a && $a["group"] === $id && !$a["cancelled"], 404);
                $choice = fn($i) => is_int($i) && isset($a["options"][$i]);
                if ($type === "vote") {
                    check(!isset($a["chosen"]), 409);
                    $choices = $b["choices"];
                    check(array_is_list($choices) && count($choices) <= 20);
                    foreach ($choices as $i) {
                        check($choice($i));
                    }
                    $a["votes"][$u] = [
                        "user" => $u,
                        "choices" => array_values(array_unique($choices)),
                    ];
                } elseif ($type === "respond") {
                    check(
                        isset($a["chosen"]) &&
                            in_array(
                                $b["response"],
                                ["yes", "no", "maybe"],
                                true,
                            ),
                    );
                    $a["responses"][$u] = [
                        "user" => $u,
                        "response" => $b["response"],
                    ];
                    updateLink($u, $a, $b["response"] === "yes");
                } else {
                    check($manager || ($a["creator"] ?? null) === $u, 403);
                    check(in_array($type, ["cancel", "final"], true));
                    $kind = "change";
                    $message = "Đã hủy · ";
                    if ($type === "cancel") {
                        $a["cancelled"] = true;
                    } else {
                        check($choice($b["chosen"]));
                        $kind = isset($a["chosen"]) ? "change" : "final";
                        $message = "Đã chốt · ";
                        $a["chosen"] = $b["chosen"];
                    }
                    foreach ($a["responses"] as $r) {
                        if ($r["response"] === "yes") {
                            updateLink($r["user"], $a, !$a["cancelled"]);
                        }
                    }
                }
            }
            put("activities", $a, $id);
            if (isset($kind)) {
                foreach (array_keys($g["members"]) as $uid) {
                    notice($uid, $kind, $message . $a["title"], $id);
                };
            }
            return ["ok" => true];
    }
    put("groups", $g);
    return ["ok" => true];
}
