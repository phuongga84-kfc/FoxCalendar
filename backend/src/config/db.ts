import m, { Schema } from "mongoose";
import { randomUUID } from "node:crypto";
import { zone } from "../../../packages/availability-engine/index.js";
m.set("transactionAsyncLocalStorage", true);
function model(
  collection: string,
  fields: Record<string, any>,
  unique: string[] = [],
  indexes: string[] = [],
  ttl = false,
) {
  const schema = new Schema<any>(
    { _id: { type: String, default: () => randomUUID() }, ...fields },
    { collection, timestamps: true, versionKey: false, strict: "throw" },
  );
  const fieldsOf = (key: string) =>
    Object.fromEntries(key.split(" ").map((k) => [k, 1 as const]));
  for (const key of unique)
    schema.index(fieldsOf(key), { unique: true, sparse: !key.includes(" ") });
  for (const key of indexes) schema.index(fieldsOf(key));
  if (ttl) schema.index({ expires: 1 }, { expireAfterSeconds: 0 });
  if (collection === "personal_events")
    schema.index(
      { user: 1, external: 1 },
      {
        unique: true,
        partialFilterExpression: { external: { $type: "string" } },
      },
    );
  if (collection === "personal_events")
    schema.index(
      { user: 1, activity: 1 },
      {
        unique: true,
        partialFilterExpression: { activity: { $type: "string" } },
      },
    );
  return m.model<any>(collection, schema);
}
const user = String,
  group = String,
  activity = String,
  expires = Date;
export const User = model(
    "users",
<<<<<<< HEAD
    {
      demoSet: String,
      username: String,
      name: String,
      email: String,
      hash: String,
      changed: Date,
    },
=======
    { name: String, email: String, hash: String, changed: Date },
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
    ["email"],
  ),
  Settings = model(
    "user_settings",
<<<<<<< HEAD
    {
      demoSet: String,
      user,
      muted: [String],
      disabled: [String],
      push: Object,
    },
=======
    { user, muted: [String], disabled: [String], push: Object },
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
    ["user"],
  ),
  Event = model(
    "personal_events",
    {
<<<<<<< HEAD
      demoSet: String,
=======
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
      user,
      title: String,
      kind: String,
      color: String,
      start: Date,
      end: Date,
      before: Number,
      after: Number,
      busy: Boolean,
      allDay: Boolean,
      repeat: String,
      weekdays: [Number],
      count: Number,
      until: String,
      privacy: String,
      notes: String,
      location: String,
      reminder: Number,
      activity,
      version: { type: Number, default: 0 },
      zone: { type: String, default: zone },
      source: { type: String, default: "local" },
      external: String,
    },
    [],
    ["user start", "activity", "reminder"],
  ),
  Exception = model("event_exceptions", { event: String, original: Date }, [
    "event original",
  ]),
<<<<<<< HEAD
  Group = model("groups", {
    demoSet: String,
=======
  Confirmation = model("availability_confirmations", { user, date: String }, [
    "user date",
  ]),
  Group = model("groups", {
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
    name: String,
    description: String,
    avatar: String,
  }),
  Member = model(
    "group_members",
<<<<<<< HEAD
    {
      demoSet: String,
      group,
      user,
      role: String,
      share: { type: String, default: "status" },
    },
=======
    { group, user, role: String, share: { type: String, default: "status" } },
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
    ["group user"],
    ["user"],
  ),
  Invite = model(
    "group_invites",
    { group, digest: String, expires },
    ["digest"],
    ["group"],
    true,
  ),
  Activity = model(
    "group_activities",
    {
      group,
      title: String,
      creator: String,
      chosen: Number,
      cancelled: Boolean,
      rev: { type: Number, default: 0 },
    },
    [],
    ["group"],
  ),
  Participant = model(
    "activity_participants",
    { activity, user, response: String },
    ["activity user"],
    ["user"],
  ),
  Poll = model(
    "polls",
    { activity, options: [{ _id: false, start: Date, end: Date }] },
    ["activity"],
  ),
  Vote = model(
    "poll_votes",
    { activity, user, choices: [Number] },
    ["activity user"],
    ["user"],
  ),
  Notice = model(
    "notifications",
    { user, group, kind: String, message: String, key: String, expires },
    ["key"],
    ["user createdAt"],
    true,
  ),
  Connection = model(
    "calendar_connections",
    {
      user,
      provider: String,
      calendar: String,
      cipher: String,
      cursor: String,
    },
    ["user provider calendar"],
  ),
  Refresh = model(
    "refresh_tokens",
    { user, digest: String, expires },
    ["digest"],
    ["user"],
    true,
  ),
  Audit = model(
    "audit_logs",
    { user, action: String, expires },
    [],
    ["user"],
    true,
  );
export const tx = <T>(fn: () => Promise<T>) => m.connection.transaction(fn);
export async function connect(uri: string, options: m.ConnectOptions = {}) {
  await m.connect(uri, options);
  await Promise.all(Object.values(m.models).map((x) => x.init()));
}
