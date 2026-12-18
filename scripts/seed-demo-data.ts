import "dotenv/config";
import mongoose from "mongoose";
import { randomBytes, randomUUID } from "node:crypto";
import {
  mkdirSync,
  writeFileSync,
  readFileSync,
  renameSync,
  existsSync,
} from "node:fs";
import bcrypt from "bcryptjs";
const { EJSON } = mongoose.mongo.BSON;
import {
  User,
  Settings,
  Member,
  Group,
  Event,
  Exception,
  Activity,
  Invite,
  Refresh,
  tx,
} from "../backend/src/config/db.js";
import { mongoConfig } from "../backend/src/config/mongo.js";
import { stored } from "../backend/src/modules/events/calendar.js";
import { matrix } from "../backend/src/modules/availability/matrix.js";
import { credentials, name } from "../packages/shared-types/index.js";
import { at, fmt, day } from "../packages/availability-engine/index.js";
import { accounts, groups, schedule, demoSet } from "./demo-plan.js";
const dry = process.argv.includes("--dry-run"),
  reset = process.argv.includes("--reset"),
  verify = process.argv.includes("--verify");
const dir = ".data/fox-demo-v1",
  file = dir + "/accounts.csv";
const { uri, options } = mongoConfig(process.env);
const target = new URL(uri).host + "/" + options.dbName;
function ensure(ok: unknown, message: string): asserts ok {
  if (!ok) throw new SeedError(message);
}
class SeedError extends Error {}
const models = [User, Group, Member, Settings, Event];
const filter = { demoSet };
const today = fmt(Date.now());
const plans = accounts.map((_, i) => schedule(today, i));
const counts = [10, 2, 10, 10, plans.flat().length];
async function inspect() {
  const totals = [];
  for (const model of models) totals.push(await model.countDocuments(filter));
  const empty = totals.every((n) => !n);
  ensure(
    empty || totals.every((n, i) => n === counts[i]),
    "Dữ liệu demo khác kế hoạch, dừng để tránh ghi đè",
  );
  ensure(
    !(await User.exists({
      demoSet: { $ne: demoSet },
      $or: [
        { email: { $in: accounts.map((a) => a.email) } },
        { username: { $in: accounts.map((a) => a.username) } },
      ],
    }).collation({ locale: "en", strength: 2 })),
    "Trùng email hoặc username",
  );
  ensure(
    !(await Group.exists({
      demoSet: { $ne: demoSet },
      name: { $in: groups.map((g) => g.name) },
    })),
    "Trùng tên nhóm",
  );
  console.log({ target, totals, planned: counts });
  return empty;
}
async function check() {
  const users = await User.find(filter).sort({ email: 1 });
  const teams = await Group.find(filter).sort({ name: 1 });
  const start = fmt(users[0].createdAt);
  ensure(
    users.length === 10 && teams.length === 2,
    "Thiếu nhóm hoặc tài khoản",
  );
  const lines = readFileSync(file, "utf8").trim().split(/\r?\n/).slice(1);
  for (const [i, a] of accounts.entries()) {
    const u = users[i],
      g = teams[a.groupIndex],
      fields = lines[i].split(",");
    ensure(
      a.email === u.email &&
        a.username === u.username &&
        u.name === a.name &&
        fields[2] === a.email &&
        (await bcrypt.compare(fields[4], u.hash)),
      "Sai tài khoản hoặc mật khẩu",
    );
    ensure(
      (await Settings.exists({ ...filter, user: u.id })) &&
        (await Member.exists({
          ...filter,
          user: u.id,
          group: g.id,
          role: a.role,
          share: "status",
        })),
      "Sai quyền hoặc cài đặt",
    );
    const n = await Event.countDocuments({ ...filter, user: u.id });
    ensure(n === plans[i].length, "Sai số sự kiện");
    console.log(a.username, a.role, n);
  }
  for (const [i, g] of teams.entries()) {
    ensure(
      g.name === groups[i].name &&
        (await Member.countDocuments({ group: g.id })) === 5,
      "Sai nhóm",
    );
    const result = await matrix(g.id, {
      from: start,
      to: fmt(at(start) + 17 * day),
      a: "08:00",
      b: "22:00",
      min: 60,
      threshold: 1,
      required: [],
    });
    const maxima = [5, 1, 2, 3, 4, 0, 5];
    for (const [d, n] of maxima.entries()) {
      const best = result.matches.find(
        (m) => fmt(m.start) === fmt(at(start) + d * day),
      );
      ensure((best?.ids.length ?? 0) === n, "Sai giao giờ rảnh ngày +" + d);
    }
    for (const r of result.rows) {
      ensure(
        r.cells.every((c) => !c.details.length) &&
          r.cells[1].status === "partial" &&
          r.cells[7].status === "busy" &&
          r.cells[16].status === "busy" &&
          r.cells[17].status === "partial",
        "Sai trạng thái hoặc quyền riêng tư",
      );
    }
    console.log(g.name, start, maxima);
  }
}
async function run() {
  ensure(
    process.argv
      .slice(2)
      .every((k) => ["--reset", "--verify", "--dry-run"].includes(k)) &&
      !(reset && verify),
    "Sai tham số",
  );
  ensure(
    dry || verify || process.env.FOX_DEMO_TARGET === target,
    "Cần FOX_DEMO_TARGET trùng host/database",
  );
  await mongoose.connect(uri, {
    ...options,
    autoIndex: false,
    autoCreate: false,
  });
  const db = mongoose.connection.db!;
  const collections = await db
    .listCollections({}, { nameOnly: true })
    .toArray();
  ensure(
    models.every((m) => collections.some((c) => c.name === m.collection.name)),
    "Thiếu collection",
  );
  ensure(
    (await User.collection.indexes()).some(
      (i) => i.unique && i.key.email === 1,
    ),
    "Thiếu index email",
  );
  const empty = await inspect();
  if (dry) return;
  if (verify || (!reset && !empty)) {
    ensure(!empty, "Chưa có demo");
    return check();
  }
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const stamp = Date.now();
  if (reset) {
    if (empty) return;
    await check();
    await tx(async () => {
      ensure(!(await inspect()), "Dữ liệu vừa thay đổi");
      const user = { $in: await User.distinct("_id", filter) },
        group = { $in: await Group.distinct("_id", filter) };
      ensure(
        !(await Settings.exists({ user, demoSet: { $ne: demoSet } })) &&
          !(await Member.exists({
            $or: [{ user }, { group }],
            demoSet: { $ne: demoSet },
          })) &&
          !(await Activity.exists({ group })) &&
          !(await Invite.exists({ group })) &&
          !(await Event.exists({ user, demoSet: { $ne: demoSet } })) &&
          !(await Exception.exists({
            event: { $in: await Event.distinct("_id", filter) },
          })),
        "Có dữ liệu phát sinh, dừng reset",
      );
      const backup: Record<string, unknown> = {};
      for (const m of models)
        backup[m.collection.name] = await m.find(filter).lean();
      writeFileSync(
        dir + "/backup-" + randomUUID() + ".json",
        EJSON.stringify(backup),
        { mode: 0o600, flag: "wx" },
      );
      await Refresh.deleteMany({ user });
      for (const m of [...models].reverse()) await m.deleteMany(filter);
    });
    renameSync(file, dir + "/retired-" + stamp + ".csv");
    return;
  }
  ensure(!existsSync(file), "Đã có tệp tài khoản, hãy kiểm tra lại đích");
  const passwords = accounts.map(
    () => "Fc" + randomBytes(18).toString("base64url"),
  );
  const users: {
    _id: string;
    demoSet: string;
    name: string;
    username: string;
    email: string;
    hash: string;
    changed: Date;
  }[] = [];
  for (const [i, a] of accounts.entries()) {
    const { email, password } = credentials.parse({
      ...a,
      password: passwords[i],
    });
    users.push({
      _id: randomUUID(),
      demoSet,
      name: name.parse(a.name),
      username: a.username,
      email,
      hash: await bcrypt.hash(password, 12),
      changed: new Date(),
    });
  }
  const teams = groups.map((g) => ({ ...g, _id: randomUUID(), demoSet }));
  const memberships = accounts.map((a, i) => ({
    demoSet,
    user: users[i]._id,
    group: teams[a.groupIndex]._id,
    role: a.role,
    share: "status",
  }));
  const events = plans.flatMap((list, i) =>
    list.map((e) => ({ ...stored(e), user: users[i]._id, demoSet })),
  );
  const settings = users.map((u) => ({
    demoSet,
    user: u._id,
    disabled: [],
    muted: [],
  }));
  const csv = [
    "STT,Họ tên,Email,Username,Mật khẩu,Nhóm,Vai trò",
    ...accounts.map((a, i) =>
      [
        i + 1,
        a.name,
        a.email,
        a.username,
        passwords[i],
        groups[a.groupIndex].name,
        a.role,
      ].join(","),
    ),
  ];
  writeFileSync(
    dir + "/before-" + stamp + ".json",
    JSON.stringify({
      target,
      demoSet,
      today,
      previousCounts: models.map(() => 0),
      ids: users.map((u) => u._id),
      groups: teams.map((g) => g._id),
    }),
    { flag: "wx", mode: 0o600 },
  );
  writeFileSync(file, "\uFEFF" + csv.join("\r\n"), { mode: 0o600, flag: "wx" });
  await tx(async () => {
    ensure(await inspect(), "Bộ demo đã tồn tại");
    await User.insertMany(users, { ordered: true });
    await Group.insertMany(teams, { ordered: true });
    await Member.insertMany(memberships, { ordered: true });
    await Settings.insertMany(settings, { ordered: true });
    await Event.insertMany(events, { ordered: true });
  });
  await check();
}
try {
  await run();
} catch (e) {
  console.error(e instanceof SeedError ? e.message : (e as Error).name);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
