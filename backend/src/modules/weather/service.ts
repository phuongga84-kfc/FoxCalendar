import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import {
  at,
  fmt,
  day,
  zone,
  minute,
} from "../../../../packages/availability-engine/index.js";
import {
  forecastRequest,
  place,
  type Conditions,
  type Report,
  type WeatherDay,
} from "../../../../packages/shared-types/weather.js";

const fields =
  "temperature_2m,apparent_temperature,weather_code,relative_humidity_2m,wind_speed_10m,precipitation,is_day";
const daily =
  "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_sum,wind_speed_10m_max";
const block = z
  .object({ time: z.array(z.string()) })
  .catchall(z.array(z.union([z.number(), z.string(), z.null()])));
const forecast = z.object({
  daily: block,
  hourly: block.optional(),
  current: z.record(z.string(), z.unknown()).optional(),
});
const locations = z.object({
  results: z
    .array(
      z.object({
        name: z.string(),
        admin1: z.string().optional(),
        country: z.string().optional(),
        latitude: z.number(),
        longitude: z.number(),
      }),
    )
    .optional(),
});
function num(v: unknown) {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}
function point(time: string, read: (key: string) => unknown): Conditions {
  return {
    time,
    temp: num(read("temperature_2m")),
    feels: num(read("apparent_temperature")),
    code: num(read("weather_code")),
    humidity: num(read("relative_humidity_2m")),
    wind: num(read("wind_speed_10m")),
    rain: num(read("precipitation")),
    chance: num(read("precipitation_probability")),
    uv: num(read("uv_index")),
    light: num(read("is_day")),
  };
}
export function normalize(
  raw: unknown,
  from: string,
  to: string,
  today: string,
) {
  const { daily: d, hourly: h, current: c } = forecast.parse(raw);
  const days: WeatherDay[] = [];
  for (const [i, date] of d.time.entries()) {
    if (date < from || date > to) continue;
    const read = (k: string) => num(d[k]?.[i]);
    const high = read("temperature_2m_max"),
      low = read("temperature_2m_min"),
      code = read("weather_code");
    const hours =
      h?.time.flatMap((t, j) =>
        t.startsWith(date + "T") ? [point(t, (k) => h[k]?.[j])] : [],
      ) ?? [];
    const current =
      date === today &&
      typeof c?.time === "string" &&
      c.time.startsWith(date + "T")
        ? point(c.time, (k) => c[k])
        : undefined;
    if (
      high == null &&
      low == null &&
      code == null &&
      current?.temp == null &&
      !hours.some((x) => x.temp != null)
    )
      continue;
    days.push({
      date,
      high,
      low,
      code,
      hours,
      current,
      sunrise: String(d.sunrise?.[i] ?? "").slice(11, 16),
      sunset: String(d.sunset?.[i] ?? "").slice(11, 16),
      wind: read("wind_speed_10m_max"),
      rain: read("precipitation_sum"),
      chance: read("precipitation_probability_max"),
      uv: read("uv_index_max"),
    });
  }
  return days;
}
export function weatherService(
  request: typeof fetch = fetch,
  now = Date.now,
  timeout = 5500,
) {
  const cache = new Map<string, { expires: number; value: Promise<unknown> }>();
  function get<T>(
    url: string,
    ttl: number,
    decode: (raw: unknown) => T,
  ): Promise<T> {
    const cached = cache.get(url);
    if (cached && cached.expires > now()) return cached.value as Promise<T>;
    const value = (async () => {
      for (let attempt = 0; attempt < 2; attempt++) {
        let res: Response;
        try {
          res = await request(url, {
            signal: AbortSignal.timeout(timeout),
            redirect: "error",
          });
        } catch (e) {
          if (attempt || (e as Error).name === "TimeoutError") throw e;
          continue;
        }
        if (res.ok) return decode(await res.json());
        if (res.status < 500) break;
      }
      throw Error("Weather unavailable");
    })();
    if (cache.size >= 256) cache.delete(cache.keys().next().value!);
    cache.set(url, { expires: now() + ttl * minute, value });
    void value.catch(() => {
      if (cache.get(url)?.value === value) cache.delete(url);
    });
    return value;
  }
  return {
    search(name: string) {
      const params = new URLSearchParams({ name, language: "vi", count: "8" });
      return get(
        "https://geocoding-api.open-meteo.com/v1/search?" + params,
        1440,
        (data) =>
          (locations.parse(data).results ?? []).map((r) =>
            place.parse({
              name: [
                ...new Set([r.name, r.admin1, r.country].filter(Boolean)),
              ].join(", "),
              lat: r.latitude,
              lon: r.longitude,
            }),
          ),
      );
    },
    async report(input: z.infer<typeof forecastRequest>): Promise<Report> {
      const today = fmt(now()),
        until = fmt(at(today) + 15 * day);
      if (input.from > until) return { days: [], until };
      const to = input.to > until ? until : input.to,
        from = input.from;
      const archive = to < fmt(at(today) - 10 * day);
      const live = from <= today && to >= today;
      const params = new URLSearchParams({
        latitude: input.lat.toFixed(2),
        longitude: input.lon.toFixed(2),
        timezone: zone,
        start_date: from,
        end_date: to,
        hourly: fields + (archive ? "" : ",precipitation_probability,uv_index"),
        daily:
          daily +
          (archive ? "" : ",precipitation_probability_max,uv_index_max"),
      });
      if (live) params.set("current", fields);
      const url = archive
        ? "https://archive-api.open-meteo.com/v1/archive"
        : "https://api.open-meteo.com/v1/forecast";
      const days = await get(
        url + "?" + params,
        live ? 12 : archive ? 720 : 45,
        (raw) => normalize(raw, from, to, today),
      );
      return { days, until };
    },
  };
}
export function weatherRoutes() {
  const router = Router(),
    service = weatherService();
  router.use(rateLimit({ windowMs: 60000, limit: 100 }));
  router.post("/forecast", async (req, res) => {
    const input = forecastRequest.parse(req.body);
    try {
      res.json(await service.report(input));
    } catch {
      res.status(503).json({ error: "Chưa tải được thời tiết" });
    }
  });
  router.post("/geocoding", async (req, res) => {
    const { name } = z
      .object({ name: z.string().trim().min(2).max(120) })
      .parse(req.body);
    try {
      res.json(await service.search(name));
    } catch {
      res.status(503).json({ error: "Không thể tìm địa điểm" });
    }
  });
  return router;
}
