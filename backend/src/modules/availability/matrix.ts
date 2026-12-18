<<<<<<< HEAD
import { Member, User } from "../../config/db.js";
import { search } from "../../../../packages/shared-types/index.js";
import {
  at,
=======
import { Member, User, Confirmation } from "../../config/db.js";
import { search } from "../../../../packages/shared-types/index.js";
import {
  at,
  fmt,
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
  day,
  days,
  windowOf,
  availability,
  common,
  overlaps,
} from "../../../../packages/availability-engine/index.js";
import { check, occurrences } from "../events/calendar.js";
export async function matrix(group: string, body: unknown) {
  const { from, to, a, b, min, threshold, required } = search.parse(body);
  const windows = days({ start: at(from), end: at(to) + day }).map((d) =>
    windowOf(d, a, b),
  );
  const range = { start: windows[0].start, end: windows.at(-1)!.end };
  check(
    min * 60000 <= windows[0].end - windows[0].start,
    400,
    "Thời lượng vượt quá khung giờ",
  );
  const members = await Member.find({ group }),
<<<<<<< HEAD
    ids = members
      .filter((m) => ["status", "details"].includes(m.share))
      .map((m) => m.user);
=======
    ids = members.filter((m) => m.share !== "hidden").map((m) => m.user);
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
  const profiles = await User.find(
    { _id: { $in: members.map((m) => m.user) } },
    "name changed",
  );
<<<<<<< HEAD
=======
  const confirmed = new Set(
    (
      await Confirmation.find({
        user: { $in: ids },
        date: { $gte: from, $lte: fmt(range.end - 1) },
      })
    ).map((x) => x.user + x.date),
  );
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
  const events = await occurrences(ids, range);
  const rows = members.map((m) => {
    const u = profiles.find((p) => p._id === m.user),
      own = events.filter((e) => e.user === m.user);
    return {
      id: String(m.user),
<<<<<<< HEAD
      name: u?.name || "Thành viên",
=======
      name: u?.name,
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
      role: m.role,
      updated: m.share === "hidden" ? undefined : u?.changed,
      cells: windows.map((w) => {
        const relevant = own.filter((e) => overlaps(e.block, w));
<<<<<<< HEAD
        if (
          !u ||
          !ids.includes(m.user) ||
          relevant.some((e) => e.busy && e.privacy === "hidden")
        )
          return {
            status: null,
            unavailable: u ? "private" : "missing",
            free: [],
            busy: [],
            details: [],
            longest: 0,
          };
        const details =
          m.share === "details"
=======
        const trusted =
          m.share !== "hidden" &&
          days(w).every((d) => confirmed.has(m.user + d)) &&
          !relevant.some((e) => e.busy && e.privacy === "hidden");
        const details =
          trusted && m.share === "details"
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
            ? relevant
                .filter((e) => e.privacy === "details" && overlaps(e, w))
                .map(({ title, start, end, location, notes }) => ({
                  title,
                  start,
                  end,
                  location,
                  notes,
                }))
            : [];
<<<<<<< HEAD
        return { ...availability(w, relevant, min), details };
=======
        return { ...availability(w, relevant, min, trusted), details };
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
      }),
    };
  });
  const matches = windows
    .flatMap((_, i) =>
      common(
        rows.map((r) => ({ id: r.id, free: r.cells[i].free })),
        min,
        threshold,
        required,
<<<<<<< HEAD
      ).map((match) => ({
        ...match,
        unavailable: rows
          .filter((r) => r.cells[i].status === null)
          .map((r) => r.id),
      })),
=======
      ),
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
    )
    .sort((a, b) => b.ids.length - a.ids.length || a.start - b.start);
  return { rows, windows, matches };
}
