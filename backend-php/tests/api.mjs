import { randomUUID, randomBytes, createCipheriv } from "node:crypto";
import { gzipSync } from "node:zlib";
import { spawnSync } from "node:child_process";
import { writeFileSync, unlinkSync } from "node:fs";
import assert from "node:assert/strict";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { migrate, tables } from "../migrate.mjs";
const root = "http://127.0.0.1:4324/api/";
async function request(path, body, token = "", status = 200, cookie = "") {
  const r = await fetch(root + path, {
    method: body ? "POST" : "GET",
    headers: {
      Origin: "http://localhost:5186",
      "Content-Type": "application/json",
      Cookie: cookie,
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify(body),
  });
  if (r.status !== status)
    throw Error(path.split("?")[0] + " " + r.status + " expected " + status);
  const data = await r.json();
  if (r.headers.has("set-cookie"))
    data.cookie = r.headers.get("set-cookie").split(";")[0];
  return data;
}
await request("health");
const repl = await MongoMemoryReplSet.create({
  binary: { version: "7.0.14" },
  replSet: { count: 1 },
});
try {
  const uri = repl.getUri("foxcalendar");
  const client = new mongoose.mongo.MongoClient(uri);
  const user = randomUUID(),
    password = randomUUID(),
    email = user + "@example.org";
  try {
    await client.connect();
    const db = client.db("foxcalendar");
    await db.collection("users").insertOne({
      _id: user,
      email,
      name: "Test",
      hash: await bcrypt.hash(password, 10),
    });
    const id = randomUUID(),
      start = new Date("2027-03-01T10:00:00+07:00"),
      end = new Date(+start + 3600000);
    await db.collection("personal_events").insertOne({
      _id: id,
      user,
      title: "Test",
      kind: "Test",
      start,
      end,
      privacy: "hidden",
      before: 0,
      after: 0,
      repeat: "daily",
      count: 2,
      busy: true,
      allDay: false,
      weekdays: [],
      location: "",
      notes: "",
      color: "#123abc",
    });
    await db
      .collection("event_exceptions")
      .insertOne({ event: id, original: start });
    const group = randomUUID();
    await db
      .collection("groups")
      .insertOne({ _id: group, name: "Test", description: "", avatar: "" });
    await db
      .collection("group_members")
      .insertOne({ group, user, role: "owner", share: "hidden" });
    await migrate(uri);
    await assert.rejects(migrate(uri));
    await assert.rejects(migrate(uri, true));
    const session = await request("auth/login", { email, password });
    const events = await request(
      "events?from=2027-03-01&to=2027-03-02",
      undefined,
      session.token,
    );
    assert.equal(events.length, 1);
    assert.equal(events[0].start, +start + 86400000);
    assert.equal(
      (await request("groups", undefined, session.token))[0].share,
      "hidden",
    );
  } finally {
    await client.close();
  }
} finally {
  await repl.stop();
}
const fake=Object.fromEntries(tables.map(t=>[t,[]]));
const testPassword=randomUUID(), testEmail=randomUUID()+"@example.org";
fake.users.push({_id:randomUUID(),name:"Import",email:testEmail,hash:await bcrypt.hash(testPassword,10)});
const key=randomBytes(32), iv=randomBytes(12), cipher=createCipheriv("aes-256-gcm",key,iv);
const ciphertext=Buffer.concat([cipher.update(gzipSync(JSON.stringify(fake))),cipher.final()]);
const input=Buffer.concat([iv,cipher.getAuthTag(),ciphertext]).toString("base64");
const keyFile=".data/"+randomUUID()+".key";
writeFileSync(keyFile,key.toString("base64"),{mode:0o600,flag:"wx"});
try{
  const result=spawnSync(process.env.PHP_EXE,["backend-php/import.php","--merge","--encrypted","--backup"],{input,windowsHide:true,env:{...process.env,FOX_MIGRATION_KEY_FILE:keyFile}});
  assert.equal(result.status,0);
  assert.equal(JSON.parse(result.stdout).imported.users,1);
  await request("auth/login",{email:testEmail,password:testPassword});
}finally{unlinkSync(keyFile)}
const register = () =>
  request("auth/register", {
    name: "Test",
    email: randomUUID() + "@example.org",
    password: randomUUID(),
  });
const a = await register(),
  b = await register(),
  c = await register();
async function revision(account) {
  const response = await fetch(root + "stream", {
    headers: { Authorization: "Bearer " + account.token },
  });
  assert.equal(
    response.headers.get("content-type")?.split(";")[0],
    "text/event-stream",
  );
  const event = await response.text();
  assert.match(event, /^event: sync\nid: [a-z0-9-]+\ndata: \{\}\n\n$/);
  return event;
}
await request("stream", undefined, "", 401);
const isolated = await revision(c);
const inbox = await request("inbox", undefined, c.token);
assert.equal(inbox.key.length, 87);
const settings = { muted: [], disabled: [] };
const push = {
  endpoint: "https://fcm.googleapis.com/fcm/send/test",
  keys: { auth: Buffer.alloc(16).toString("base64url"), p256dh: inbox.key },
};
await request(
  "settings",
  {
    ...settings,
    push: { ...push, endpoint: "https://fcm.googleapis.com.example.org/test" },
  },
  c.token,
  400,
);
await request("settings", { ...settings, push }, c.token);
assert.equal((await request("inbox", undefined, c.token)).pushEnabled, true);
await request("settings", { ...settings, push: null }, c.token);
assert.equal((await request("inbox", undefined, c.token)).pushEnabled, false);
assert.notEqual(await revision(c), isolated);
const outsider = await revision(c);
const { cookie } = await request("auth/refresh", {}, "", 200, a.cookie);
await request("auth/refresh", {}, "", 401, a.cookie);
const { id: group } = await request(
  "groups",
  { name: "Test", description: "", avatar: "" },
  a.token,
);
const action = (type, body = {}, token = a.token, status) =>
  request("action", { group, type, ...body }, token, status);
await request("join", await action("invite"), b.token);
const params = {
  from: "2027-02-12",
  to: "2027-02-12",
  a: "22:00",
  b: "03:00",
  min: 60,
  required: [],
  threshold: 2,
};
const search = (token, status) =>
  request("groups/" + group + "/search", params, token, status);
await search(c.token, 403);
assert.equal((await search(a.token)).matches.length, 1);
const start = Date.parse("2027-02-12T23:00:00+07:00"),
  end = start + 3600000;
const data = {
  start,
  end,
  kind: "Test",
  title: randomUUID(),
  privacy: "hidden",
  before: 0,
  after: 0,
  repeat: "daily",
  count: 3,
  busy: true,
  allDay: false,
  weekdays: [],
  location: "",
  notes: "",
  color: "#123abc",
};
const before = await revision(a);
const e = await request("events", data, b.token);
assert.notEqual(await revision(a), before);
assert.equal(await revision(c), outsider);
await action("role", { target: a.user.id, role: "admin" }, b.token, 403);
await action("share", { share: "details" }, b.token);
const hidden = await search(a.token);
assert.equal(hidden.matches.length, 0);
assert(!JSON.stringify(hidden).includes(data.title));
const edit = { start, id: e.id, scope: "one", version: 0 };
await request("edit", edit, a.token, 403);
await request("edit", edit, b.token);
await request("edit", edit, b.token, 409);
assert.equal((await search(a.token)).matches.length, 1);
const q = { from: params.from, to: "2027-02-16", scope: "range" };
const preview = await request("bulk-preview", q, b.token);
assert.equal(preview.count, 2);
await request("bulk-delete", { ...q, token: preview.token }, b.token, 400);
const { ids } = await request(
  "bulk-delete",
  { ...q, token: preview.token, confirmed: true },
  b.token,
);
await request("bulk-restore", { ids }, a.token, 403);
await request("bulk-restore", { ids }, b.token);
await action("propose", { title: "Test", options: [{ start, end }] });
const [{ id: activity }] = await request(
  "groups/" + group + "/activities",
  undefined,
  a.token,
);
await action("vote", { activity, choices: [0] }, b.token);
await action("final", { activity, chosen: 0 });
for (let i = 0; i < 2; i++)
  await action("respond", { activity, response: "yes" }, b.token);
assert.equal(
  (
    await request("events?from=2027-02-12&to=2027-02-13", undefined, b.token)
  ).filter((x) => x.activity).length,
  1,
);
await action("cancel", { activity });
await request("auth/logout", {}, "", 200, cookie);
await request("groups", undefined, a.token, 401);
console.log("PHP API regression passed");
