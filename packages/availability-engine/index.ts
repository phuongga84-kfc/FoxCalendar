import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
export const zone = "Asia/Ho_Chi_Minh",
  minute = 60000,
  day = 1440 * minute;
export const fmt = (t: number | Date, pattern = "yyyy-MM-dd") =>
  formatInTimeZone(t, zone, pattern);
export const at = (d: string, h = "00:00") => +fromZonedTime(d + "T" + h, zone);
export const clock = (t: number) => fmt(t, "HH:mm");
export type Span = { start: number; end: number };
export function windowOf(d: string, a: string, b: string) {
  const start = at(d, a),
    end = at(d, b);
  return { start, end: end <= start ? end + day : end };
}
export function days(w: Span) {
  const out: string[] = [];
  for (let t = at(fmt(w.start)); t < w.end; t += day) out.push(fmt(t));
  return out;
}
export const overlaps = (a: Span, b: Span) =>
  a.start < b.end && b.start < a.end;
export type Rule = {
  repeat: "none" | "daily" | "weekly" | "monthly" | "yearly";
  weekdays: number[];
  until?: string;
  count?: number;
  before: number;
  after: number;
  busy: boolean;
};
const local = (t: number) => new Date(t + 7 * 60 * minute);
export function* starts(e: Rule & Span, limit: number) {
  const base = local(e.start),
    last = Math.min(limit, e.until ? at(e.until) + day : Infinity);
  let n = 0;
  for (let t = e.start; t < last; t += day) {
    const d = local(t);
    if (
      e.repeat === "weekly" &&
      !(e.weekdays.length ? e.weekdays : [base.getUTCDay()]).includes(
        d.getUTCDay(),
      )
    )
      continue;
    if (
      (e.repeat === "monthly" || e.repeat === "yearly") &&
      d.getUTCDate() !== base.getUTCDate()
    )
      continue;
    if (e.repeat === "yearly" && base.getUTCMonth() !== d.getUTCMonth())
      continue;
    yield t;
    if (e.repeat === "none" || ++n === (e.count ?? Infinity)) return;
  }
}
export function expand<T extends Rule & Span>(
  e: T,
  w: Span,
  excluded = new Set<number>(),
) {
  const result: (T & { block: Span })[] = [];
  for (const start of starts(e, w.end + e.before * minute)) {
    if (excluded.has(start)) continue;
    const end = start + e.end - e.start,
      block = { start: start - e.before * minute, end: end + e.after * minute };
    if (overlaps(block, w)) result.push({ ...e, start, end, block });
  }
  return result;
}
export function availability(
  w: Span,
  events: { busy: boolean; block: Span }[],
  min = 60,
<<<<<<< HEAD
=======
  trusted = true,
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
) {
  if (!Number.isInteger(min) || min < 1 || !(w.end - w.start >= min * minute))
    throw new RangeError("Thời lượng không hợp lệ");
  const busy: Span[] = [],
    free: Span[] = [];
<<<<<<< HEAD
=======
  if (!trusted) return { status: "unknown", busy, free, longest: 0 };
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
  for (const { block: b } of events
    .filter((e) => e.busy && overlaps(w, e.block))
    .sort((a, b) => a.block.start - b.block.start)) {
    const prev = busy.at(-1),
      end = Math.min(b.end, w.end);
    if (prev && prev.end >= b.start) prev.end = Math.max(prev.end, end);
    else busy.push({ start: Math.max(w.start, b.start), end });
  }
  let start = w.start;
  for (const b of busy) {
    if (start < b.start) free.push({ start, end: b.start });
    start = b.end;
  }
  if (start < w.end) free.push({ start, end: w.end });
  const longest = free.reduce(
    (m, x) => Math.max(m, (x.end - x.start) / minute),
    0,
  );
  return {
    busy,
    free,
    longest,
    status: !busy.length ? "free" : longest >= min ? "partial" : "busy",
  };
}
export type Person = { id: string; free: Span[] };
export function attending(people: Person[], w: Span) {
  return people
    .filter((p) => p.free.some((f) => f.start <= w.start && f.end >= w.end))
    .map((p) => p.id);
}
export function common(
  people: Person[],
  min: number,
  threshold: number,
  required: string[] = [],
) {
  if (!Number.isInteger(min) || min < 1 || threshold < 1)
    throw new RangeError();
  const points = new Map<number, { id: string; end: number }[]>();
  for (const p of people)
    for (const f of p.free) {
      if (f.end - f.start < min * minute) continue;
      if (!points.has(f.start)) points.set(f.start, []);
      points.get(f.start)!.push({ id: p.id, end: f.end });
    }
  const active = new Map<string, number>(),
    results: (Span & { ids: string[]; missing: string[] })[] = [];
  for (const [start, entries] of [...points].sort(([a], [b]) => a - b)) {
    for (const e of entries) active.set(e.id, e.end);
    for (const [id, end] of active)
      if (end < start + min * minute) active.delete(id);
    if (active.size < threshold || required.some((id) => !active.has(id)))
      continue;
    results.push({
      start,
      end: Math.min(...active.values()),
      ids: [...active.keys()],
      missing: people.filter((p) => !active.has(p.id)).map((p) => p.id),
    });
  }
  return results.sort(
    (a, b) => b.ids.length - a.ids.length || a.start - b.start,
  );
}
