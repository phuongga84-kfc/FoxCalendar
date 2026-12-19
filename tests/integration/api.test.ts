import { beforeAll, afterAll, it, expect } from "vitest";
import request from "supertest";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import m from "mongoose";
import { io } from "socket.io-client";
import { once } from "node:events";
import { connect, Invite, Event } from "../../backend/src/config/db.js";
import { createApp } from "../../backend/src/app.js";
import { token } from "../../backend/src/modules/groups/actions.js";
import { at, minute } from "../../packages/availability-engine/index.js";
let db: MongoMemoryReplSet;
const origin = "http://localhost:5173",
  api = createApp({ JWT_SECRET: token(), ORIGIN: origin, NODE_ENV: "test" }),
  r = request(api.app);
const users: any[] = [],
  groups: string[] = [];
const post = (n: number, path: string, data: any) =>
  r
    .post("/api/" + path)
    .set("Origin", origin)
    .set("Authorization", "Bearer " + users[n]?.token)
    .send(data);
const action = (n: number, type: string, data = {}, g = 0) =>
  post(n, "action", { group: groups[g], type, ...data });
const d = "2027-04-19",
  start = at(d, "10:00"),
  end = start + 90 * minute;
const input = {
  title: "Bí mật",
  color: "#134567",
  kind: "Học",
  start,
  end,
  busy: true,
  before: 15,
  after: 0,
  allDay: false,
  privacy: "status",
  location: "Riêng tư",
  notes: "Mật",
  weekdays: [],
  repeat: "none",
};
const find = (n: number, g = 0) =>
  post(n, "groups/" + groups[g] + "/search", {
    from: d,
    to: d,
    a: "08:00",
    b: "22:00",
    threshold: 1,
    required: [],
    min: 120,
  });
beforeAll(async () => {
  db = await MongoMemoryReplSet.create({
    binary: { version: "8.3.16" },
    replSet: { count: 1 },
  });
  await connect(db.getUri());
  api.server.listen(0, "127.0.0.1");
  await once(api.server, "listening");
  for (let i = 0; i < 8; i++) {
    const resp = await post(i, "auth/register", {
      name: "U" + i,
      email: "u" + i + "@example.org",
      password: token(),
    }).expect(200);
    users.push({
      ...resp.body,
      cookie: resp.headers["set-cookie"][0].split(";")[0],
    });
  }
  for (let i = 0; i < 2; i++) {
    const g = await post(0, "groups", {
      name: "G" + i,
      avatar: "",
      description: "",
    }).expect(200);
    groups.push(g.body.id);
    const invite = await action(0, "invite", {}, i).expect(200);
    for (const j of i ? [2, 3] : [1, 2, 3, 4, 5, 6])
      await post(j, "join", invite.body).expect(200);
  }
  await action(0, "role", { target: users[1].user.id, role: "admin" }).expect(
    200,
  );
}, 120000);
afterAll(async () => {
  api.io.close();
  await m.disconnect();
  await db?.stop();
});
it("reject outsider, injected ID and untrusted origin", async () => {
  await find(7).expect(403);
  await action(1, "transfer", { target: users[1].user.id }).expect(400);
  await action(1, "remove", { target: { $ne: null } }).expect(400);
  await r
    .post("/api/auth/refresh")
    .set("Cookie", users[7].cookie)
    .send({})
    .expect(403);
});
it("refresh rotation", async () => {
  const before = users[7].token;
  const rotate = () =>
    r
      .post("/api/auth/refresh")
      .set("Origin", origin)
      .set("Cookie", users[7].cookie)
      .send({});
  users[7].token = (await rotate().expect(200)).body.token;
  await rotate().expect(401);
  await r
    .get("/api/groups")
    .set("Authorization", "Bearer " + before)
    .expect(200);
});
it("revoked and expired codes", async () => {
  const a = await action(0, "invite");
  await action(0, "revoke").expect(200);
  await post(7, "join", a.body).expect(404);
  const b = await action(0, "invite");
  await Invite.updateMany({ group: groups[0] }, { expires: new Date(0) });
  await post(7, "join", b.body).expect(404);
});
it("sync create/update/delete, reconnect, overlapping groups, no leaks, version conflict", async () => {
  const url = "http://127.0.0.1:" + (api.server.address() as any).port;
  const sockets = [1, 3, 7].map((i) =>
    io(url, { auth: { token: users[i].token }, transports: ["websocket"] }),
  );
  await Promise.all(sockets.map((s) => once(s as any, "connect")));
  let leak = false;
  sockets[2].on("sync", () => (leak = true));
  const watch = () =>
    Promise.all(sockets.slice(0, 2).map((s) => once(s as any, "sync")));
  const read = async (g = 0) =>
    (await find(g ? 3 : 1, g).expect(200)).body.rows.find(
      (x: any) => x.name === "U2",
    ).cells[0];
  await new Promise((r) => setTimeout(r, 60));
  const signal = watch(),
    added = await post(2, "events", input).expect(200);
  expect(await signal).toEqual([[], []]);
  expect(await read()).toMatchObject({
    status: "partial",
    busy: [{ start: start - 15 * minute, end }],
    details: [],
  });
  expect(JSON.stringify((await find(1)).body)).not.toContain(input.title);
  await action(2, "share", { share: "hidden" }, 1).expect(200);
  expect((await read(1)).status).toBeNull();
  const edit = {
    id: added.body.id,
    version: 0,
    start,
    scope: "all",
    data: { ...input, privacy: "details" },
  };
  await post(1, "edit", edit).expect(403);
  const change = watch();
  expect(
    (await Promise.all([post(2, "edit", edit), post(2, "edit", edit)]))
      .map((r) => r.status)
      .sort(),
  ).toEqual([200, 409]);
  await change;
  sockets[0].disconnect();
  await action(2, "share", { share: "details" }).expect(200);
  sockets[0].connect();
  await once(sockets[0] as any, "connect");
  expect((await read()).details[0].title).toBe(input.title);
  const deleted = watch();
  await post(2, "edit", { ...edit, version: 1, data: undefined }).expect(200);
  await deleted;
  expect((await read()).status).toBe("free");

  const range = { from: d, to: d, scope: "range" };
  await post(2, "events", input).expect(200);
  await post(2, "events", input).expect(200);
  const preview = (await post(2, "bulk-preview", range).expect(200)).body;
  expect(preview.full).toBe(true);
  const args = { ...range, token: preview.token };
  await post(2, "bulk-delete", args).expect(400);
  const removing = watch();
  const { ids } = (
    await post(2, "bulk-delete", { ...args, confirmed: true }).expect(200)
  ).body;
  await removing;
  expect((await read()).status).toBe("free");
  const restoring = watch();
  await post(2, "bulk-restore", { ids }).expect(200);
  await restoring;
  expect((await read()).status).toBe("partial");
  const next = (await post(2, "bulk-preview", range).expect(200)).body;
  await post(2, "bulk-delete", {
    ...range,
    token: next.token,
    confirmed: true,
  }).expect(200);
  expect(leak).toBe(false);
  sockets.forEach((s) => s.disconnect());
}, 30000);
it("imports once, updates and cancels by scoped UID", async () => {
  const sync = (cancel: boolean, data = input) =>
    post(4, "import", { entries: [{ uid: "local", cancel, data }] }).expect(
      200,
    );
  await sync(false);
  await sync(false, { ...input, title: "Đổi" });
  expect(await Event.countDocuments({ source: "ics" })).toBe(1);
  expect((await Event.findOne({ source: "ics" }))!.title).toBe("Đổi");
  await sync(true);
  expect(await Event.countDocuments({ source: "ics" })).toBe(0);
});
it("one occurrence exception, future split and all series", async () => {
  const user = users[4].user.id,
    added = await post(4, "events", {
      ...input,
      repeat: "daily",
      count: 5,
    }).expect(200);
  const list = async () =>
    (
      await r
        .get("/api/events?from=" + d + "&to=2027-04-25")
        .set("Authorization", "Bearer " + users[4].token)
        .expect(200)
    ).body;
  const day = 86400000;
  expect(await list()).toHaveLength(5);
  await post(4, "edit", {
    id: added.body.id,
    version: 0,
    scope: "one",
    start: start + day,
  }).expect(200);
  expect(await list()).toHaveLength(4);
  await post(4, "edit", {
    id: added.body.id,
    version: 1,
    scope: "future",
    start: start + 2 * day,
    data: {
      ...input,
      repeat: "daily",
      count: 3,
      start: start + 2 * day,
      end: end + 2 * day,
      title: "Mới",
    },
  }).expect(200);
  expect((await list()).map((x: any) => x.title)).toEqual([
    input.title,
    "Mới",
    "Mới",
    "Mới",
  ]);
  await post(4, "edit", {
    id: added.body.id,
    version: 2,
    scope: "all",
    start,
  }).expect(200);
  expect(await Event.countDocuments({ user })).toBe(1);
});
it("event privacy overrides group permission and overnight needs no confirmation", async () => {
  const x = await post(2, "events", { ...input, privacy: "hidden" }).expect(
    200,
  );
  const cell = (await find(1)).body.rows.find((r: any) => r.name === "U2")
    .cells[0];
  expect(cell).toMatchObject({
    status: null,
    unavailable: "private",
    busy: [],
    free: [],
    details: [],
  });
  await post(2, "edit", {
    id: x.body.id,
    version: 0,
    scope: "all",
    start,
  }).expect(200);
  const result = await post(1, "groups/" + groups[0] + "/search", {
    from: d,
    to: d,
    a: "22:00",
    b: "03:00",
    threshold: 1,
    required: [],
    min: 120,
  }).expect(200);
  expect(
    result.body.rows.find((r: any) => r.name === "U2").cells[0].status,
  ).toBe("free");
});
it("vote, withdraw, finalize, idempotent RSVP, reschedule, cancel", async () => {
  await action(2, "propose", {
    title: "Chạy",
    options: [
      { start, end },
      { start: end, end: end + minute },
    ],
  }).expect(200);
  const activity = (
    await r
      .get("/api/groups/" + groups[0] + "/activities")
      .set("Authorization", "Bearer " + users[0].token)
      .expect(200)
  ).body[0].id;
  for (const choices of [[0, 1], [1], []])
    await action(1, "vote", { activity, choices }).expect(200);
  await action(0, "final", { activity, chosen: 0 }).expect(200);
  expect(await Event.countDocuments({ activity })).toBe(0);
  for (let i = 0; i < 2; i++)
    await action(1, "respond", { activity, response: "yes" }).expect(200);
  expect(await Event.countDocuments({ activity })).toBe(1);
  await action(0, "final", { activity, chosen: 1 }).expect(200);
  expect(+(await Event.findOne({ activity }))!.start).toBe(end);
  await action(0, "cancel", { activity }).expect(200);
  expect(await Event.countDocuments({ activity })).toBe(0);
});
it("preview, ownership, stale batch, repeated request, restore and purge", async () => {
  const create = async (extra = {}) =>
    (await post(5, "events", { ...input, ...extra }).expect(200)).body;
  const a = await create(),
    b = await create({ repeat: "weekly", count: 6 });
  const range = { from: d, to: d, scope: "range", kind: "Học" };
  const preview = async (args = range) =>
    (await post(5, "bulk-preview", args).expect(200)).body;
  await post(5, "bulk-preview", { ...range, to: "2026-01-01" }).expect(400);
  await post(6, "bulk-preview", {
    ...range,
    selected: [{ id: a.id, start }],
  }).expect(403);
  const first = await preview();
  expect(first.count).toBe(2);
  await create({ kind: "Khác" });
  await post(5, "bulk-delete", { ...range, token: first.token }).expect(409);
  const run = async () =>
    post(5, "bulk-delete", { ...range, token: (await preview()).token }).expect(
      200,
    );
  const p = await preview(),
    body = { ...range, token: p.token };
  const result = await post(5, "bulk-delete", body).expect(200);
  expect(result.body.count).toBe(2);
  await post(5, "bulk-delete", body).expect(409);
  expect((await preview()).count).toBe(0);
  expect(
    (await preview({ ...range, from: "2027-04-26", to: "2027-04-26" })).count,
  ).toBe(1);
  const ids = result.body.ids;
  await post(6, "bulk-restore", { ids }).expect(409);
  await post(5, "bulk-restore", { ids }).expect(200);
  expect((await preview()).count).toBe(2);
  expect(await Event.exists({ _id: b.id })).toBeTruthy();
  const purge = { ids: (await run()).body.ids };
  await post(5, "bulk-permanent", purge).expect(200);
  await post(5, "bulk-restore", purge).expect(409);
});

it("Vietnam midnight, cross-year, all-day, overlap, recurring scopes", async () => {
  const from = "2028-12-31",
    to = "2029-01-01",
    n = 3;
  const make = async (start: number, end: number, extra = {}) =>
    (await post(n, "events", { ...input, start, end, ...extra }).expect(200))
      .body;
  await make(at(from), at(to), { allDay: true });
  await make(at(from, "23:30"), at(to, "00:30"));
  await make(at("2028-12-30"), at("2029-01-03"));
  const weekly = await make(at(from, "10:00"), at(from, "11:00"), {
    repeat: "weekly",
    count: 5,
  });
  const range = { from, to, scope: "range" };
  const preview = async (args: object) =>
    (await post(n, "bulk-preview", args).expect(200)).body;
  expect((await preview(range)).count).toBe(3);
  expect((await preview({ ...range, to: from, single: true })).count).toBe(1);
  expect((await preview({ ...range, to: from, cross: true })).outside).toBe(
    true,
  );
  expect((await preview({ ...range, to: from, cross: true })).count).toBe(4);
  const all = { ...range, to: "2029-02-01" };
  const selected = [{ id: weekly.id, start: at("2029-01-14", "10:00") }];
  for (const [scope, remaining] of [
    ["one", 4],
    ["range", 0],
    ["all", 0],
    ["future", 2],
  ] as const) {
    const args = { ...all, scope, selected };
    const p = await preview(args);
    const { ids } = (
      await post(n, "bulk-delete", { ...args, token: p.token }).expect(200)
    ).body;
    expect((await preview(all)).count).toBe(remaining + 2);
    await post(n, "bulk-restore", { ids }).expect(200);
    expect((await preview(all)).count).toBe(7);
  }
});
