import { randomUUID, createHash } from "node:crypto";
import { z } from "zod";
import {
  Event,
  Exception,
  Trash,
  Activity,
  Participant,
  Poll,
} from "../../config/db.js";
import { item, changed, check } from "./calendar.js";
import {
  at,
  day,
  starts,
  overlaps,
} from "../../../../packages/availability-engine/index.js";
import { id, range, stamp } from "../../../../packages/shared-types/index.js";

const days = Number(process.env.EVENT_TRASH_DAYS || 30);
if (!Number.isInteger(days) || days < 1 || days > 3650)
  throw Error("EVENT_TRASH_DAYS must be 1–3650");
const stale = "Lịch đã thay đổi. Hãy xem trước lại.";
const request = range
  .safeExtend({
    scope: z.enum(["one", "range", "future", "all"]),
    selected: z
      .array(z.object({ id, start: stamp }))
      .min(1)
      .max(5000)
      .optional(),
    kind: z.string().max(100).optional(),
    term: z.string().max(100).optional(),
    busy: z.boolean().optional(),
    single: z.boolean().optional(),
    cross: z.boolean().optional(),
    token: z.string().optional(),
    confirmed: z.boolean().optional(),
  })
  .strict();
type Plan = { doc: any; times: number[]; scope: string; exceptions: any[] };
const key = (e: { id: string; start: number }) => e.id + "@" + e.start;
const limit = at("2100-01-01");
export async function trash(user: string) {
  const rows = await Trash.find({ user, expires: { $gt: new Date() } }).sort({
    deletedAt: -1,
  });
  return rows.map((x) => ({
    id: x._id,
    title: x.snapshot.title,
    kind: x.snapshot.kind,
    start: +x.snapshot.start,
    end: +x.snapshot.end,
    repeat: x.snapshot.repeat,
    expires: +x.expires,
  }));
}
async function archive(user: string, plans: Plan[]) {
  const deletionBatchId = randomUUID(),
    deletedAt = new Date(),
    expires = new Date(+deletedAt + days * day);
  const records: any[] = [],
    ops: any[] = [],
    excluded: any[] = [],
    remove: string[] = [];
  for (const { doc, times, scope, exceptions } of plans) {
    const snapshot = doc.toObject(),
      filter = { user, _id: doc._id, version: doc.version };
    const base = {
      user,
      deletedBy: user,
      deletionBatchId,
      deletedAt,
      expires,
      originalId: doc._id,
    };
    const e = item(doc);
    if (
      e.repeat === "none" ||
      scope === "all" ||
      (scope === "future" && times[0] === e.start)
    ) {
      records.push({ ...base, snapshot, exceptions });
      ops.push({ deleteOne: { filter } });
      remove.push(...exceptions.map((x) => x._id));
    } else if (scope === "future") {
      const start = times[0],
        count = [...starts(e, start)].length;
      const tail = exceptions.filter((x) => +x.original >= start);
      records.push({
        ...base,
        exceptions: tail,
        snapshot: {
          ...snapshot,
          _id: randomUUID(),
          start: new Date(start),
          end: new Date(start + e.end - e.start),
          count: e.count ? e.count - count : undefined,
        },
      });
      remove.push(...tail.map((x) => x._id));
      ops.push({
        updateOne: {
          filter,
          update: {
            $inc: { version: 1 },
            $set: { count },
            $unset: { until: 1 },
          },
        },
      });
    } else {
      for (const start of times) {
        const exceptionId = randomUUID();
        excluded.push({
          _id: exceptionId,
          event: e.id,
          original: new Date(start),
        });
        records.push({
          ...base,
          exceptionId,
          snapshot: {
            ...snapshot,
            _id: randomUUID(),
            start: new Date(start),
            end: new Date(start + e.end - e.start),
            repeat: "none",
            count: undefined,
            until: undefined,
          },
        });
      }
      ops.push({ updateOne: { filter, update: { $inc: { version: 1 } } } });
    }
  }
  const result = await Event.bulkWrite(ops);
  check(
    result.deletedCount + result.modifiedCount === plans.length,
    409,
    stale,
  );
  if (remove.length)
    await Exception.deleteMany({
      _id: { $in: remove },
      event: { $in: plans.map((p) => p.doc._id) },
    });
  if (excluded.length) await Exception.insertMany(excluded);
  const saved = await Trash.insertMany(records);
  await changed(user);
  return { count: saved.length, ids: saved.map((x) => x._id) };
}
export async function legacyRemove(
  user: string,
  doc: any,
  scope: string,
  start: number,
) {
  const e = item(doc),
    exceptions = await Exception.find({ event: e.id }).lean<
      { _id: string; event: string; original: Date }[]
    >();
  if (scope !== "all" && e.repeat !== "none")
    check(
      [...starts(e, start + 1)].at(-1) === start &&
        !exceptions.some((x) => +x.original === start),
    );
  return archive(user, [{ doc, scope, times: [start], exceptions }]);
}

async function recover(user: string, body: unknown, restore: boolean) {
  const { ids } = z
    .strictObject({ ids: z.array(id).min(1).max(5000) })
    .parse(body);
  const filter = { user, _id: { $in: ids }, expires: { $gt: new Date() } };
  const records = await Trash.find(filter);
  check(records.length === ids.length, 409, stale);
  if (restore) {
    // Restore parent series before individual exceptions in the same batch.
    const whole = records.filter((x) => !x.exceptionId);
    const snapshots = whole.map((x) => ({
      ...x.snapshot,
      user,
      version: x.snapshot.version + 1,
    }));
    const exceptions = whole.flatMap((x) =>
      x.exceptions.map((v: any) => ({ ...v, event: x.snapshot._id })),
    );
    for (const s of snapshots)
      if (s.activity) {
        const activity = s.activity,
          a = await Activity.findOne({
            _id: activity,
            cancelled: { $ne: true },
          });
        check(
          a &&
            a.chosen != null &&
            (await Participant.exists({ user, activity, response: "yes" })),
          409,
          "Hoạt động không còn hiệu lực",
        );
        const slot = (await Poll.findOne({ activity }))!.options[a.chosen];
        s.start = slot.start;
        s.end = slot.end;
      }
    if (snapshots.length) await Event.insertMany(snapshots);
    if (exceptions.length) await Exception.insertMany(exceptions);
    const partial = records.filter((x) => x.exceptionId);
    const parents = await Event.distinct("_id", { user });
    const existing = await Exception.find({
      _id: { $in: partial.map((x) => x.exceptionId) },
      event: { $in: parents },
    });
    const active = new Set(existing.map((x) => x._id));
    const detached = partial.filter((x) => !active.has(x.exceptionId));
    if (detached.length)
      await Event.insertMany(detached.map((x) => ({ ...x.snapshot, user })));
    if (existing.length) {
      await Exception.deleteMany({
        _id: { $in: [...active] },
        event: { $in: parents },
      });
      await Event.updateMany(
        { user, _id: { $in: existing.map((x) => x.event) } },
        { $inc: { version: 1 } },
      );
    }
    await changed(user);
  }
  check(
    (await Trash.deleteMany(filter)).deletedCount === ids.length,
    409,
    stale,
  );
  return { count: ids.length };
}

export async function manage(user: string, op: string, body: unknown) {
  if (op === "bulk-restore" || op === "bulk-permanent")
    return recover(user, body, op === "bulk-restore");
  const { token, confirmed, ...q } = request.parse(body);
  const w = { start: at(q.from), end: at(q.to) + day };
  const docs = await Event.find({ user }).sort({ _id: 1 });
  const exceptions = await Exception.find({
    event: { $in: docs.map((x) => x._id) },
  })
    .sort({ _id: 1 })
    .lean<{ _id: string; event: string; original: Date }[]>();
  const digest = createHash("sha256")
    .update(JSON.stringify([user, q, docs, exceptions]))
    .digest("hex");
  if (op === "bulk-delete") check(token === digest, 409, stale);
  const selected = new Set(q.selected?.map(key));
  check(!q.selected || selected.size === q.selected.length);
  check(q.scope !== "one" || q.selected);
  const plans: Plan[] = [],
    rows: { title: string; start: number; end: number; repeat: string }[] = [];
  let full = true,
    outside = false;
  for (const doc of docs) {
    const e = item(doc),
      xs = exceptions.filter((x) => x.event === e.id),
      skip = new Set(xs.map((x) => +x.original));
    const matches =
      (!q.kind || q.kind === e.kind) &&
      (!q.busy || e.busy) &&
      (!q.single || e.repeat === "none") &&
      e.title.toLowerCase().includes(q.term?.toLowerCase() || "");
    const times: number[] = [];
    let remaining = false;
    for (const start of starts(e, limit)) {
      if (skip.has(start)) continue;
      const end = start + e.end - e.start;
      const fits = start >= w.start && end <= w.end;
      if (matches && (fits || (q.cross && overlaps({ start, end }, w)))) {
        const picked = selected.delete(key({ id: e.id, start }));
        if (
          !q.selected ||
          picked ||
          (q.scope === "range" &&
            e.repeat !== "none" &&
            q.selected.some((x) => x.id === e.id))
        ) {
          times.push(start);
          if (!fits) outside = true;
          continue;
        }
      }
      if (q.scope !== "future" || !times.length) remaining = true;
      if (start >= w.end) break;
    }
    if (remaining && !(q.scope === "all" && times.length)) full = false;
    if (!times.length) continue;
    plans.push({ doc, times, scope: q.scope, exceptions: xs });
    const grouped = e.repeat !== "none" && ["all", "future"].includes(q.scope);
    if (grouped) outside = true;
    for (const start of grouped
      ? [q.scope === "all" ? e.start : times[0]]
      : times)
      rows.push({
        title: e.title,
        start,
        end: start + e.end - e.start,
        repeat: e.repeat,
      });
  }
  check(!selected.size, 403, "Không thể chọn sự kiện này");
  check(rows.length <= 5000, 400, "Hãy chia thành các đợt tối đa 5.000 mục");
  if (op === "bulk-preview")
    return {
      rows: rows.sort((a, b) => a.start - b.start),
      count: rows.length,
      token: digest,
      full: full && !!rows.length,
      outside,
      recurring: plans.filter((x) => x.doc.repeat !== "none").length,
    };
  check(rows.length && (!full || confirmed));
  return archive(user, plans);
}
