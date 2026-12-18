import { it, expect } from "vitest";
import {
  availability,
  at,
  days,
  minute,
  day,
  expand,
  common,
  windowOf,
} from "../../packages/availability-engine/index.js";
import { lunarDay } from "vietnamese-lunar";
const d = "2026-02-17",
  w = windowOf(d, "08:00", "22:00");
function calc(...slots: number[][]) {
  return availability(
    w,
    slots.map(([a, b]) => ({
      busy: true,
      block: { start: w.start + a * minute, end: w.start + b * minute },
    })),
    120,
  );
}
it.each([
  ["free", [], 840],
  ["busy", [[0, 840]], 0],
  ["partial", [[120, 840]], 120],
  [
    "partial",
    [
      [0, 240],
      [420, 840],
    ],
    180,
  ],
  ["partial", [[0, 720]], 120],
  [
    "busy",
    [
      [0, 240],
      [300, 540],
      [600, 840],
    ],
    60,
  ],
  ["busy", [[119, 840]], 119],
  [
    "free",
    [
      [-50, 0],
      [840, 900],
    ],
    840,
  ],
  [
    "busy",
    [
      [0, 450],
      [320, 600],
      [600, 840],
    ],
    0,
  ],
] as [string, number[][], number][])("%s %j", (status, slots, longest) =>
  expect(calc(...slots)).toMatchObject({ status, longest }),
);
const base = {
  start: at(d),
  end: at(d) + day,
  repeat: "none" as const,
  weekdays: [],
  busy: true,
  before: 0,
  after: 0,
};
it("overnight", () => {
  const x = windowOf(d, "22:00", "03:00");
  expect(days(x)).toHaveLength(2);
  expect(
    availability(x, expand({ ...base, ...windowOf(d, "23:00", "06:00") }, x))
      .longest,
  ).toBe(60);
});
it.each([1, 3])("whole days %i", (n) =>
  expect(
    availability(w, expand({ ...base, end: base.start + n * day }, w)).status,
  ).toBe("busy"),
);
it("buffer", () =>
  expect(
    availability(w, expand({ ...base, end: w.start, after: 15 }, w)).longest,
  ).toBe(825));
it("recurrence exceptions", () =>
  expect(
    expand(
      { ...base, repeat: "weekly", weekdays: [2, 4], count: 3 },
      { ...w, end: w.end + 30 * day },
      new Set([base.start]),
    ),
  ).toHaveLength(2));
<<<<<<< HEAD
it("empty shared calendar", () =>
  expect(availability(w, []).status).toBe("free"));
=======
it.each(["hidden", "unconfirmed"])("%s", () =>
  expect(availability(w, [], 60, false)).toMatchObject({
    free: [],
    status: "unknown",
  }),
);
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
const people = [
  { id: "A", ...calc([120, 840]) },
  { id: "B", ...calc([0, 720]) },
];
it("two yellow", () => expect(common(people, 120, 2)).toEqual([]));
it("required", () => expect(common(people, 120, 1, ["C"])).toEqual([]));
it("minute accurate across membership changes", () =>
  expect(
    common(
      [
        { id: "A", ...calc() },
        { id: "B", ...calc([0, 33]) },
        { id: "C", ...calc([81, 840]) },
      ],
      120,
      2,
    )[0].start,
  ).toBe(w.start + 33 * minute));
it("invalid minimum", () => expect(() => availability(w, [], 841)).toThrow());
it("Vietnam Tet", () => {
  for (const date of ["17/02/2026", "17/02/2007", "29/01/2025"])
    expect(lunarDay(date)).toMatchObject({ date: 1, month: 1 });
});
