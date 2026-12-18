import { at, day, minute } from "../packages/availability-engine/index.js";
import { event, group } from "../packages/shared-types/index.js";
export const demoSet = "FoxCalendar Demo v1";
export const groups = [
  group.parse({
    name: "Fox Friends",
    description:
      "Nhóm bạn bè dùng để sắp xếp lịch đi chơi, ăn uống và gặp mặt.",
    avatar: "",
  }),
  group.parse({
    name: "Fox Study",
    description:
      "Nhóm học tập dùng để tìm thời gian học nhóm và tổ chức hoạt động chung.",
    avatar: "",
  }),
];
export const accounts = [
  "Nguyễn Minh An",
  "Trần Gia Huy",
  "Lê Ngọc Linh",
  "Phạm Đức Minh",
  "Hoàng Khánh Vy",
  "Vũ Tuấn Anh",
  "Đặng Mai Anh",
  "Bùi Quốc Bảo",
  "Đỗ Thanh Hà",
  "Phan Nhật Nam",
].map((name, i) => {
  const username = "foxdemo" + String(i + 1).padStart(2, "0");
  return {
    name,
    username,
    email: username + "@example.com",
    role: ["owner", "admin"][i % 5] ?? "member",
    groupIndex: Math.floor(i / 5),
  };
});
export function schedule(date: string, i: number) {
  const base = at(date),
    slot = i % 5;
  const events: ReturnType<typeof event.parse>[] = [];
  function add(
    d: number,
    start: number,
    end: number,
    title: string,
    extra: Partial<(typeof events)[number]> = {},
  ) {
    events.push(
      event.parse({
        title,
        kind: "Cá nhân",
        start: base + d * day + start * minute,
        end: base + d * day + end * minute,
        location: "",
        notes: "",
        before: 0,
        after: 0,
        allDay: false,
        busy: true,
        privacy: "status",
        repeat: "none",
        weekdays: [],
        color: ["#2563eb", "#059669", "#9333ea"][(i + events.length) % 3],
        ...extra,
      }),
    );
  }
  // Days 0 and 6 are empty. Day 1 has five disjoint two-hour gaps.
  const gap = 480 + slot * 180;
  if (gap > 480) add(1, 480, gap, "Đi học");
  if (gap + 120 < 1320) add(1, gap + 120, 1320, "Công việc cá nhân");
  for (const count of [2, 3, 4])
    if (slot >= count) add(count, 480, 1320, "Đi chơi");
  add(5, 0, 1440, "Du lịch", { allDay: true });
  add(7, 480, 690, "Đi học");
  add(7, 735, 975, "Học nhóm");
  add(7, 1020, 1320, "Học tiếng Anh");
  add(8, 540, 720, "Học tiếng Trung");
  add(8, 660, 780, "Làm bài tập");
  add(8, 780, 870, "Lịch hẹn");
  add(9, 1380, 1800, "Nghỉ ngơi");
  add(11, 0, 2880, "Du lịch", { allDay: true });
  add(13, 1020 + i * 5, 1080 + i * 5, "Tập thể dục", {
    repeat: "weekly",
    count: 3,
  });
  add(14, 1110, 1230, "Gặp bạn bè", { before: 30, after: 15 });
  add(15, 0, 1440, "Sinh nhật", { allDay: true, busy: false });
  add(16, 480, 1261, "Công việc cá nhân");
  add(17, 480, 1260, "Học nhóm");
  const titles = [
    "Đi học",
    "Tập thể dục",
    "Công việc cá nhân",
    "Làm bài tập",
    "Ăn tối",
    "Chơi game",
    "Học tiếng Anh",
    "Gặp bạn bè",
  ];
  for (const d of [
    -7, -6, -4, -2, -1, 18, 19, 20, 22, 23, 25, 26, 28, 29, 30,
  ]) {
    const n = (d + 8 + i) % titles.length;
    const start = [420, 360, 810, 900, 1080, 1200, 1140, 960][n] + i * 5;
    add(d, start, start + (n === 0 ? 225 : 90), titles[n]);
  }
  return events;
}
