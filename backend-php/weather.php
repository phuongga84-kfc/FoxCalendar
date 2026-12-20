<?php
function weatherFetch($url, $query)
{
    $key = digest($url . json_encode($query));
    $cache = findRow("weather", $key);
    if ($cache && $cache["expires"] > time()) {
        return $cache["data"];
    }
    $ch = curl_init($url . "?" . http_build_query($query));
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 6,
        CURLOPT_CONNECTTIMEOUT => 3,
    ]);
    $data = json_decode((string) curl_exec($ch), true);
    check(
        curl_getinfo($ch, CURLINFO_HTTP_CODE) === 200 && is_array($data),
        503,
        "Chưa tải được thời tiết",
    );
    beginWrite();
    put("weather", ["id" => $key, "expires" => time() + 720, "data" => $data]);
    db()->commit();
    return $data;
}
function weather($op, $b)
{
    if ($op === "weather/geocoding") {
        $name = label($b["name"]);
        check(mb_strlen($name) >= 2);
        $data = weatherFetch("https://geocoding-api.open-meteo.com/v1/search", [
            "name" => $name,
            "language" => "vi",
            "count" => 8,
        ]);
        return array_map(
            fn($r) => [
                "lat" => $r["latitude"],
                "lon" => $r["longitude"],
                "name" => implode(
                    ", ",
                    array_unique(
                        array_filter([
                            $r["name"],
                            $r["admin1"] ?? null,
                            $r["country"] ?? null,
                        ]),
                    ),
                ),
            ],
            $data["results"] ?? [],
        );
    }
    check($op === "weather/forecast", 404);
    dates($b, 16);
    foreach (["lat" => 90, "lon" => 180] as $k => $max) {
        check(is_numeric($b[$k]) && abs($b[$k]) <= $max);
    }
    $today = date("Y-m-d");
    $until = date("Y-m-d", strtotime("+15 days"));
    $days = [];
    if ($b["from"] > $until) {
        return compact("days", "until");
    }
    $end = min($b["to"], $until);
    $archive = $end < date("Y-m-d", strtotime("-10 days"));
    $fields = [
        "temp" => "temperature_2m",
        "feels" => "apparent_temperature",
        "code" => "weather_code",
        "humidity" => "relative_humidity_2m",
        "wind" => "wind_speed_10m",
        "rain" => "precipitation",
        "light" => "is_day",
    ];
    $daily = [
        "high" => "temperature_2m_max",
        "low" => "temperature_2m_min",
        "code" => "weather_code",
        "wind" => "wind_speed_10m_max",
        "rain" => "precipitation_sum",
    ];
    $query = [
        "latitude" => round($b["lat"], 2),
        "longitude" => round($b["lon"], 2),
        "timezone" => "Asia/Ho_Chi_Minh",
        "start_date" => $b["from"],
        "end_date" => $end,
    ];
    if ($today >= $b["from"] && $today <= $end) {
        $query["current"] = implode(",", $fields);
    }
    if (!$archive) {
        $fields += [
            "chance" => "precipitation_probability",
            "uv" => "uv_index",
        ];
        $daily += [
            "chance" => "precipitation_probability_max",
            "uv" => "uv_index_max",
        ];
    }
    $query["daily"] = implode(",", $daily) . ",sunrise,sunset";
    $query["hourly"] = implode(",", $fields);
    $raw = weatherFetch(
        $archive
            ? "https://archive-api.open-meteo.com/v1/archive"
            : "https://api.open-meteo.com/v1/forecast",
        $query,
    );
    $d = $raw["daily"];
    $h = $raw["hourly"];
    foreach ($d["time"] as $i => $date) {
        $row = ["date" => $date, "hours" => []];
        foreach ($daily as $k => $key) {
            if (isset($d[$key][$i])) {
                $row[$k] = $d[$key][$i];
            }
        }
        foreach (["sunrise", "sunset"] as $key) {
            $row[$key] = substr($d[$key][$i] ?? "", 11, 5);
        }
        foreach ($h["time"] as $j => $time) {
            if (str_starts_with($time, $date)) {
                $p = ["time" => $time];
                foreach ($fields as $k => $key) {
                    if (isset($h[$key][$j])) {
                        $p[$k] = $h[$key][$j];
                    }
                }
                $row["hours"][] = $p;
            }
        }
        if ($date === $today && isset($raw["current"])) {
            foreach (["time" => "time"] + $fields as $k => $key) {
                if (isset($raw["current"][$key])) {
                    $row["current"][$k] = $raw["current"][$key];
                }
            };
        }
        $days[] = $row;
    }
    return compact("days", "until");
}
