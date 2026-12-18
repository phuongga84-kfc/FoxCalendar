import { z } from "zod";
import { at, fmt, minute, day } from "../availability-engine/index.js";
export const id = z.uuid(),
  date = z.iso
    .date()
    .min(10)
    .refine((v) => v >= "1970-01-01" && v < "2100-01-01"),
  time = z.iso.time({ precision: -1 });
export const name = z.string().trim().min(1).max(100),
  email = z.email().max(254).toLowerCase();
export const credentials = z.object({
  email,
  password: z
    .string()
    .min(10)
    .refine((s) => new TextEncoder().encode(s).length <= 72),
});
export const stamp = z
  .int()
  .min(at("1970-01-01"))
  .max(at("2100-01-01"))
  .multipleOf(minute);
export const privacy = z.enum(["hidden", "status", "details"]);
export const event = z
  .object({
    title: name,
    kind: name,
    color: z.string().regex(/^#[a-fA-F0-9]{6}$/),
    start: stamp,
    end: stamp,
    location: z.string().max(300),
    notes: z.string().max(3000),
    allDay: z.boolean(),
    busy: z.boolean(),
    before: z.int().min(0).max(1440),
    after: z.int().min(0).max(1440),
    reminder: z.int().min(0).max(10080).optional(),
    repeat: z.enum(["none", "daily", "weekly", "monthly", "yearly"]),
    weekdays: z.array(z.int().min(0).max(6)).max(7),
    until: date.optional(),
    count: z.int().positive().max(50000).optional(),
    privacy,
  })
  .refine(
    (e) =>
      e.end > e.start &&
      (!e.allDay ||
        (at(fmt(e.start)) === e.start && at(fmt(e.end)) === e.end)) &&
      (!e.until || e.until >= fmt(e.start)) &&
      (!e.count || !e.until) &&
      (!e.weekdays.length ||
        e.repeat !== "weekly" ||
        e.weekdays.includes(new Date(e.start + (day * 7) / 24).getUTCDay())),
    "Kiểm tra giờ kết thúc, ngày lặp đầu tiên và giới hạn lặp",
  );
export type Item = z.infer<typeof event> & {
  id: string;
  version: number;
  activity?: string;
  origin: number;
};
export const group = z.object({
  name,
  description: z.string().max(500),
  avatar: z.union([z.literal(""), z.url({ protocol: /^https$/ }).max(500)]),
});
export const range = z
  .object({ from: date, to: date })
  .refine((x) => x.from <= x.to && at(x.to) - at(x.from) <= 365 * day);
export const search = z
  .object({
    from: date,
    to: date,
    a: time,
    b: time,
    min: z.int().positive().max(1440),
    threshold: z.int().positive(),
    required: z.array(id).max(500),
  })
  .refine((x) => x.from <= x.to && at(x.to) - at(x.from) < 62 * day);
export const proposal = z.object({
  title: name,
  options: z
    .array(
      z.object({ start: stamp, end: stamp }).refine((x) => x.end > x.start),
    )
    .min(1)
    .max(20),
});
export const types = [
  "invite",
  "poll",
  "final",
  "change",
  "reminder",
  "conflict",
<<<<<<< HEAD
=======
  "nudge",
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
] as const;
