import { expect, it, vi } from "vitest";
import { at, day, minute, fmt } from "../../packages/availability-engine/index";
import {
  weatherService,
  normalize,
} from "../../backend/src/modules/weather/service";
import { forecastRequest } from "../../packages/shared-types/weather";
import { eventSummary } from "../../frontend/src/features/weather/forecast";
const from = "2026-12-18",
  now = at(from, "16:00"),
  location = { lat: 21.03333, lon: 105.855 },
  range = { from, to: "2026-12-24", ...location };
const sample = {
  daily: { time: [from, range.to], temperature_2m_max: [28, null] },
  current: { time: from + "T16:00", temperature_2m: 22 },
  hourly: {
    time: [14, 15, 16, 17].map((i) => from + "T" + i + ":00"),
    temperature_2m: [26, 25, 22, 18],
    precipitation_probability: [10, 15, 60, 95],
  },
};
it("Vietnam dates, location rounding, request coalescing and expiry", async () => {
  let clock = now;
  const get = vi.fn(async (url: string) => {
    const u = new URL(url);
    expect(u.searchParams.get("timezone")).toBe("Asia/Ho_Chi_Minh");
    expect(u.searchParams.get("start_date")).toBe(from);
    expect(u.searchParams.get("end_date")).toBe(range.to);
    return Response.json(sample);
  });
  const api = weatherService(get as typeof fetch, () => clock);
  const [r] = await Promise.all([api.report(range), api.report(range)]);
  expect(get).toHaveBeenCalledTimes(1);
  expect(r.days[0].current?.temp).toBe(22);
  expect(r.days).toHaveLength(1);
  await api.report({ ...range, lat: 22 });
  expect(get).toHaveBeenCalledTimes(2);
  clock += 13 * minute;
  await api.report(range);
  expect(get).toHaveBeenCalledTimes(3);
});
it("clamps forecast, routes archive, never fills a different day", async () => {
  const get = vi.fn(async () => Response.json(sample));
  const api = weatherService(get, () => now);
  const future = fmt(now + 16 * day);
  expect(
    (await api.report({ ...range, from: future, to: future })).days,
  ).toEqual([]);
  expect(get).not.toHaveBeenCalled();
  const past = "2019-02-12";
  expect((await api.report({ ...range, from: past, to: past })).days).toEqual(
    [],
  );
  expect(get.mock.calls[0].toString()).toContain("archive-api");
  expect(normalize(sample, range.to, range.to, from)).toEqual([]);
  expect(forecastRequest.safeParse({ ...range, lat: 91 }).success).toBe(false);
});
it("only overlapping event hours contribute", () => {
  const d = normalize(sample, from, from, from);
  expect(eventSummary(d, at(from, "14:30"), at(from, "17:00"))).toMatchObject({
    high: 26,
    low: 22,
    chance: 60,
    count: 3,
    partial: false,
  });
});
it("network retry bounded, failures never cached", async () => {
  const get = vi.fn().mockRejectedValue(new TypeError("network"));
  const api = weatherService(get, () => now);
  await expect(api.report(range)).rejects.toThrow();
  expect(get).toHaveBeenCalledTimes(2);
  get.mockResolvedValue(Response.json(sample));
  await expect(api.report(range)).resolves.toHaveProperty("days");
});
it("stops when upstream times out", async () => {
  const get = vi.fn(
    (_url, init) =>
      new Promise<Response>((_, reject) =>
        init.signal.addEventListener("abort", () => reject(init.signal.reason)),
      ),
  );
  await expect(
    weatherService(get, () => now, 10).report(range),
  ).rejects.toMatchObject({ name: "TimeoutError" });
  expect(get).toHaveBeenCalledTimes(1);
});
it("geocoding query is cached and handles missing locations", async () => {
  const get = vi.fn(async () => Response.json({}));
  const s = weatherService(get);
  expect(await s.search("Hà Nội")).toEqual([]);
  await s.search("Hà Nội");
  expect(get).toHaveBeenCalledTimes(1);
});
