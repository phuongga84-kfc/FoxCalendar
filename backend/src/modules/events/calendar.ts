import { z } from "zod";
<<<<<<< HEAD
import { Event, Exception, User } from "../../config/db.js";
import {
  day,
=======
import { Event, Exception, Confirmation, User } from "../../config/db.js";
import {
  at,
  day,
  days,
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
  expand,
  starts,
  type Span,
} from "../../../../packages/availability-engine/index.js";
import { event, id, stamp } from "../../../../packages/shared-types/index.js";
import { check } from "../../middleware/check.js";
export { check } from "../../middleware/check.js";
export const stored = (e: Span) => ({
  ...e,
  start: new Date(e.start),
  end: new Date(e.end),
});
export const item = (e: any) => ({
  ...event.parse({ ...e.toObject(), start: +e.start, end: +e.end }),
  id: e._id,
  version: e.version,
  activity: e.activity,
  origin: +e.start,
});
export async function occurrences(users: string[], w: Span) {
  const list = await Event.find({
    user: { $in: users },
    start: { $lt: new Date(w.end + day) },
    $or: [
      { repeat: { $ne: "none" } },
      { end: { $gt: new Date(w.start - day) } },
    ],
  });
  const excluded = new Map<string, Set<number>>();
  for (const x of await Exception.find({
    event: { $in: list.map((e) => e._id) },
  })) {
    if (!excluded.has(x.event)) excluded.set(x.event, new Set());
    excluded.get(x.event)!.add(+x.original);
  }
  return list
    .flatMap((e) =>
      expand({ ...item(e), user: String(e.user) }, w, excluded.get(e._id)),
    )
    .sort((a, b) => a.start - b.start);
}
<<<<<<< HEAD
export async function changed(user: string) {
=======
export async function changed(user: string, ...events: any[]) {
  const dates = await Confirmation.find({ user }).sort({ date: 1 });
  if (dates.length) {
    const range = {
      start: at(dates[0].date),
      end: at(dates.at(-1)!.date) + day,
    };
    const affected = new Set<string>();
    for (const e of events)
      for (const x of expand(e, range))
        for (const d of days(x.block)) affected.add(d);
    await Confirmation.deleteMany({ user, date: { $in: [...affected] } });
  }
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
  await User.updateOne({ _id: user }, { $set: { changed: new Date() } });
}
const edit = z.object({
  id,
  version: z.int().nonnegative(),
  scope: z.enum(["one", "future", "all"]),
  start: stamp,
  data: event.optional(),
});
export async function modify(user: string, body: unknown) {
  const { id, version, scope, start, data } = edit.parse(body);
  const doc = await Event.findOne({ _id: id, user });
  check(doc && !doc.activity, 403, "Không thể sửa sự kiện này");
  check(doc.version === version, 409, "Lịch đã thay đổi, hãy tải lại");
  const old = item(doc),
    q = { _id: id, user, version };
  if (
    scope === "all" ||
    old.repeat === "none" ||
    (scope === "future" && start === old.start)
  ) {
    if (!data) {
      await Event.deleteOne(q);
      await Exception.deleteMany({ event: id });
    } else {
      await Event.updateOne(q, {
        $set: { ...stored(data), version: version + 1 },
        $unset: Object.fromEntries(
          (["count", "until", "reminder"] as const)
            .filter((k) => data[k] === undefined)
            .map((k) => [k, 1]),
        ),
      });
      if (data.start !== old.start || old.repeat !== data.repeat)
        await Exception.deleteMany({ event: id });
    }
<<<<<<< HEAD
    await changed(user);
=======
    await changed(user, old, ...(data ? [data] : []));
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
    return;
  }
  const past = [...starts(old, start + 1)];
  check(
    past.at(-1) === start &&
      !(await Exception.exists({ event: id, original: new Date(start) })),
  );
  const one = scope === "one";
  if (one) {
    await Exception.create({ event: id, original: new Date(start) });
    await Event.updateOne(q, { $inc: { version: 1 } });
  } else {
    await Event.updateOne(q, {
      $inc: { version: 1 },
      $set: { count: past.length - 1 },
      $unset: { until: 1 },
    });
  }
  if (data) {
    const replacement = await Event.create({
      ...stored(data),
      user,
      ...(one ? { repeat: "none", count: undefined, until: undefined } : {}),
    });
    if (!one)
      await Exception.updateMany(
        { event: id, original: { $gte: new Date(start) } },
        { $set: { event: replacement._id } },
      );
  }
<<<<<<< HEAD
  await changed(user);
=======
  await changed(
    user,
    one
      ? { ...old, start, end: start + old.end - old.start, repeat: "none" }
      : old,
    ...(data ? [data] : []),
  );
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
}
