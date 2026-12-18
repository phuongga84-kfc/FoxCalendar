import { useSyncExternalStore, useState, useEffect } from "react";
import { QueryClient, useQuery } from "@tanstack/react-query";
import { base, useSession } from "../../services/api";
import {
  at,
  fmt,
  minute,
  day,
} from "../../../../packages/availability-engine/index";
import {
  place,
  type Place,
  type Report,
  type WeatherDay,
} from "../../../../packages/shared-types/weather";
import { z } from "zod";

const prefs = z.object({
  enabled: z.boolean(),
  hourly: z.boolean(),
  warnings: z.boolean(),
  expanded: z.boolean(),
  fahrenheit: z.boolean(),
  mph: z.boolean(),
  place: place.optional(),
  favorites: z.array(place),
});
export type Prefs = z.infer<typeof prefs>;
const defaults: Prefs = {
  enabled: true,
  hourly: true,
  warnings: true,
  expanded: true,
  fahrenheit: false,
  mph: false,
  favorites: [],
};
const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener("weather-change", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("weather-change", cb);
  };
};
export function useWeatherSettings() {
  const key = "weather-v1-" + useSession((s) => s.session?.user.id ?? "guest");
  const raw = useSyncExternalStore(subscribe, () => localStorage.getItem(key));
  let settings = defaults;
  try {
    if (raw) settings = prefs.parse(JSON.parse(raw));
  } catch {}
  function update(p: Partial<Prefs>) {
    localStorage.setItem(key, JSON.stringify({ ...settings, ...p }));
    window.dispatchEvent(new Event("weather-change"));
  }
  return { settings, update };
}
// Calendar writes invalidate the application's other queries.
const weatherCache = new QueryClient({
  defaultOptions: {
    queries: { retry: false, gcTime: 30 * minute, refetchOnWindowFocus: false },
  },
});
async function get<T>(
  path: string,
  data: object,
  signal: AbortSignal,
): Promise<T> {
  const res = await fetch(base + "/api/weather/" + path, {
    method: "POST",
    credentials: "omit",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal: AbortSignal.any([signal, AbortSignal.timeout(13000)]),
  });
  if (!res.ok) throw Error("Không tải được thời tiết");
  return res.json();
}
export function usePlaces(query: string) {
  const [name, set] = useState("");
  useEffect(() => {
    const t = setTimeout(() => set(query.trim()), 350);
    return () => clearTimeout(t);
  }, [query]);
  return useQuery(
    {
      queryKey: ["places", name],
      enabled: name === query.trim() && name.length >= 2,
      queryFn: ({ signal }) => get<Place[]>("geocoding", { name }, signal),
      staleTime: day,
      select: (places) => (name === query.trim() ? places : []),
    },
    weatherCache,
  );
}
export function useForecast(
  location: Place | undefined,
  from: string,
  to: string,
  enabled: boolean,
) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    if (!enabled) return;
    const timer = setInterval(() => tick(Date.now()), minute);
    return () => clearInterval(timer);
  }, [enabled]);
  const today = fmt(now),
    live = from <= today && to >= today;
  const args = { lat: location?.lat, lon: location?.lon, from, to };
  const key = ["forecast", args, today];
  const q = useQuery(
    {
      queryKey: key,
      enabled: enabled && !!location && from <= fmt(at(today) + 15 * day),
      queryFn: ({ signal }) => {
        if (from === to) {
          const cached = weatherCache
            .getQueryCache()
            .findAll({
              queryKey: ["forecast", { lat: args.lat, lon: args.lon }, today],
            })
            .find((x) => {
              const data = x.state.data as Report | undefined;
              return (
                x.state.dataUpdatedAt >
                  Date.now() - (live ? 10 : 40) * minute &&
                data?.days.some((d) => d.date === from)
              );
            });
          if (cached) return cached.state.data as Report;
        }
        return get<Report>("forecast", args, signal);
      },
      staleTime: (live ? 10 : 40) * minute,
      refetchInterval: live ? 12 * minute : false,
    },
    weatherCache,
  );
  return { ...q, now, today, days: q.data?.days ?? [] };
}
export const temp = (n: number | undefined, p: Prefs) =>
  n == null ? "—" : Math.round(p.fahrenheit ? n * 1.8 + 32 : n) + "°";
export const wind = (n: number | undefined, p: Prefs) =>
  n == null
    ? "—"
    : Math.round(p.mph ? n / 1.609344 : n) + (p.mph ? " mph" : " km/h");
export const unit = (n: number | undefined, u: string) =>
  n == null ? "—" : n + u;
export function label(date: string, today: string) {
  return date < today ? "Dữ liệu lịch sử" : date > today ? "Dự báo" : "Hôm nay";
}
export function eventSummary(days: WeatherDay[], start: number, end: number) {
  const hours = days
    .flatMap((d) => d.hours)
    .filter((h) => {
      const t = at(h.time.slice(0, 10), h.time.slice(11, 16));
      return t < end && t + 60 * minute > start;
    });
  const values = (k: "temp" | "chance" | "wind" | "uv" | "rain" | "code") =>
    hours.flatMap((h) => (h[k] == null ? [] : [h[k]]));
  const max = (k: Parameters<typeof values>[0]) =>
    values(k).length ? Math.max(...values(k)) : undefined;
  const high = max("temp"),
    low = high == null ? undefined : Math.min(...values("temp")),
    chance = max("chance"),
    code = max("code");
  const alerts = [
    (code ?? 0) >= 95
      ? "Dông"
      : (max("rain") ?? 0) > 0 || (chance ?? 0) >= 60
        ? "Mưa"
        : "",
    (high ?? 0) >= 35 ? "Nắng nóng" : "",
    (max("wind") ?? 0) >= 40 ? "Gió mạnh" : "",
    (max("uv") ?? 0) >= 6 ? "UV cao" : "",
  ].filter(Boolean);
  return {
    count: hours.length,
    low,
    high,
    chance,
    code,
    alerts,
    partial:
      hours.length < Math.ceil(end / 3600000) - Math.floor(start / 3600000),
  };
}
