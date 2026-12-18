<<<<<<< HEAD
import { weatherRoutes } from "./modules/weather/service.js";
=======
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
import { matrix } from "./modules/availability/matrix.js";
import { activities } from "./modules/activities/list.js";
import { notify } from "./modules/notifications/notify.js";
import { verifySession } from "./modules/auth/session.js";
import { registerSockets } from "./sockets/connect.js";
import { registerExport } from "./modules/users/export.js";
import { runReminders } from "./jobs/reminders.js";
import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { z } from "zod";
import helmet from "helmet";
import cors from "cors";
import cookie from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import * as webpush from "web-push";
import {
  User,
  Refresh,
  Member,
  Group,
  Invite,
  Event,
<<<<<<< HEAD
=======
  Confirmation,
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
  Exception,
  Settings,
  Notice,
  Connection,
  Audit,
  tx,
} from "./config/db.js";
import {
  check,
  stored,
  item,
  changed,
  modify,
  occurrences,
} from "./modules/events/calendar.js";
import {
  membership,
  action,
  token,
  digest,
  unlink,
} from "./modules/groups/actions.js";
import {
  name,
  credentials,
  id,
  event,
  group,
  range,
<<<<<<< HEAD
  types,
} from "../../packages/shared-types/index.js";
import { at, day, overlaps } from "../../packages/availability-engine/index.js";
=======
  date,
  types,
} from "../../packages/shared-types/index.js";
import {
  at,
  fmt,
  day,
  days,
  overlaps,
} from "../../packages/availability-engine/index.js";
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
export function createApp(env: Record<string, string | undefined>) {
  const secret = z.string().min(32).parse(env.JWT_SECRET),
    origin = z.url().parse(env.ORIGIN),
    secure = env.NODE_ENV === "production";
  if (secure && !origin.startsWith("https://")) throw Error("HTTPS required");
  const push = env.VAPID_PUBLIC && env.VAPID_PRIVATE && env.VAPID_CONTACT;
  if (push)
    webpush.setVapidDetails(push, env.VAPID_PUBLIC!, env.VAPID_PRIVATE!);
  const app = express(),
    server = createServer(app),
    io = new Server(server, {
      cors: { origin },
      allowRequest: (req, cb) =>
        cb(null, !req.headers.origin || req.headers.origin === origin),
    });
  if (secure) app.set("trust proxy", "loopback");
  app.use(
    helmet(),
    cors({ origin, credentials: true }),
    express.json({ limit: "100kb" }),
    cookie(),
    rateLimit({
      windowMs: 60000,
      limit: env.NODE_ENV === "test" ? 10000 : 300,
    }),
  );
  app.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (req.method !== "GET")
      check(
        req.headers.origin === origin && req.is("application/json"),
        403,
        "Nguồn yêu cầu không hợp lệ",
      );
    next();
  });
  app.get("/api/health", (_, res) => res.json({ ok: true }));
<<<<<<< HEAD
  app.use("/api/weather", weatherRoutes());
=======
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
  const options = {
    sameSite: "strict" as const,
    httpOnly: true,
    secure,
    path: "/api/auth",
  };
  const session = (raw: string) => verifySession(raw, secret);
  const invalidate = registerSockets(io, session);
  app.use(
    "/api/auth",
    rateLimit({
      windowMs: 60000,
      limit: env.NODE_ENV === "test" ? 1000 : 35,
      skipSuccessfulRequests: true,
      requestWasSuccessful: (req, res) =>
        req.originalUrl === "/api/auth/refresh" && res.statusCode < 400,
    }),
  );
  app.post("/api/auth/:mode", async (req, res) => {
    const mode = z
      .enum(["login", "register", "refresh", "logout"])
      .parse(req.params.mode);
    const raw = token(),
      maxAge = 30 * day;
    const next = {
      digest: digest(raw),
      expires: new Date(Date.now() + maxAge),
    };
    let u, r;
    if (mode === "refresh" || mode === "logout") {
      const filter = {
        digest: digest(String(req.cookies.refresh)),
        expires: { $gt: new Date() },
      };
      if (mode === "logout") {
        await Refresh.deleteOne(filter);
        res.clearCookie("refresh", options).json({ ok: true });
        return;
      }
      if (!req.cookies.refresh && req.body?.restore === true) {
        res.json({ guest: true });
        return;
      }
      const current = await Refresh.findOne(filter);
      check(current, 401, "Hãy đăng nhập lại");
      u = await User.findById(current.user);
      check(u, 401);
      // Atomic rotation keeps the session ID shared by access tokens in other tabs.
      r = await Refresh.findOneAndUpdate(
        filter,
        { $set: next },
        { returnDocument: "after" },
      );
      check(r, 401, "Hãy đăng nhập lại");
    } else {
      const { email, password } = credentials.parse(req.body);
      if (mode === "register")
        u = await User.create({
          email,
          name: name.parse(req.body.name),
          hash: await bcrypt.hash(password, 12),
        });
      else {
        u = await User.findOne({ email });
        check(
          u && (await bcrypt.compare(password, u.hash)),
          401,
          "Sai email hoặc mật khẩu",
        );
      }
    }
    check(u, 401);
    r ??= await Refresh.create({ user: u._id, ...next });
    res.cookie("refresh", raw, { ...options, maxAge }).json({
      token: jwt.sign({}, secret, {
        subject: u._id,
        jwtid: r._id,
        expiresIn: "15m",
      }),
      user: { id: u._id, name: u.name, email: u.email },
    });
  });
  app.use("/api", async (req, res, next) => {
    res.locals.user = (
      await session(req.headers.authorization?.replace(/^Bearer /, "") || "")
    ).sub;
    next();
  });
  app.get("/api/events", async (req, res) => {
    const { from, to } = range.parse(req.query),
      w = { start: at(from), end: at(to) + day };
    res.json(
      (await occurrences([res.locals.user], w)).filter((e) => overlaps(e, w)),
    );
  });
<<<<<<< HEAD
=======
  app.get("/api/confirmed", async (req, res) => {
    const from = date.parse(req.query.date);
    res.json(
      await Confirmation.distinct("date", {
        user: res.locals.user,
        date: { $gte: from, $lt: fmt(at(from) + 7 * day) },
      }),
    );
  });
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
  app.get("/api/groups", async (_, res) => {
    const groups = [];
    for (const m of await Member.find({ user: res.locals.user })) {
      const g = await Group.findById(m.group);
      if (g)
        groups.push({
          id: m.group,
          name: g.name,
          description: g.description,
          avatar: g.avatar,
          role: m.role,
          share: m.share,
        });
    }
    res.json(groups);
  });
  app.get("/api/groups/:id/activities", async (req, res) => {
    await membership(res.locals.user, req.params.id);
    res.json(await activities(req.params.id));
  });
  app.post("/api/groups/:id/search", async (req, res) => {
    const result = await tx(async () => {
      await membership(res.locals.user, req.params.id);
      return matrix(req.params.id, req.body);
    });
    res.json(result);
  });
  app.get("/api/inbox", async (_, res) => {
    const user = res.locals.user,
      p = await Settings.findOne({ user });
    res.json({
<<<<<<< HEAD
      disabled: (p?.disabled || []).filter((kind: string) => kind !== "nudge"),
      muted: p?.muted || [],
      key: push ? env.VAPID_PUBLIC : null,
      notifications: await Notice.find(
        { user, kind: { $ne: "nudge" } },
        "message createdAt",
      )
=======
      disabled: p?.disabled || [],
      muted: p?.muted || [],
      key: push ? env.VAPID_PUBLIC : null,
      notifications: await Notice.find({ user }, "message createdAt")
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
        .sort({ createdAt: -1 })
        .limit(50),
    });
  });
  registerExport(app);
  app.post("/api/:operation", async (req, res) => {
    const user = String(res.locals.user),
      body = req.body,
      op = req.params.operation;
    const touched = new Set([user]),
      now = new Date();
    const result = await tx(async () => {
      check(await User.exists({ _id: user }), 401);
      let output;
      if (op === "events" || op === "edit") {
        if (op === "events") {
          const data = event.parse(body),
            doc = await Event.create({ ...stored(data), user });
<<<<<<< HEAD
          await changed(user);
=======
          await changed(user, data);
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
          output = item(doc);
        } else await modify(user, body);
        if (op === "events" || body.data) {
          for (const e of await Event.find({
            user,
            activity: { $exists: true },
            end: { $gt: now },
          })) {
            const w = item(e);
            if (
              (await occurrences([user], w)).some(
                (x) => !x.activity && x.busy && overlaps(x.block, w),
              )
            )
              await notify(
                user,
                "conflict",
                "Lịch cá nhân trùng hoạt động " + e.title,
              );
          }
        }
      } else if (op === "import") {
        const entries = z
          .array(
            z.object({
              uid: z.string().min(1).max(512),
              cancel: z.boolean(),
              data: event.refine((e) => e.repeat === "none"),
            }),
          )
          .min(1)
          .max(100)
          .parse(body.entries);
<<<<<<< HEAD
        for (const x of entries) {
          const external = digest(x.uid),
            doc = await Event.findOne({ user, external, source: "ics" });
=======
        const impacted = [];
        for (const x of entries) {
          const external = digest(x.uid),
            doc = await Event.findOne({ user, external, source: "ics" });
          if (doc) impacted.push(item(doc));
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
          if (x.cancel) {
            if (doc) await doc.deleteOne();
            continue;
          }
          if (doc) {
            doc.set(stored(x.data));
            doc.version++;
            await doc.save();
          } else
            await Event.create({
              user,
              external,
              source: "ics",
              ...stored(x.data),
            });
<<<<<<< HEAD
        }
        await changed(user);
=======
          impacted.push(x.data);
        }
        await changed(user, ...impacted);
      } else if (op === "confirm") {
        const start = at(date.parse(body.date)),
          n = z.union([z.literal(1), z.literal(7)]).parse(body.days);
        for (const date of days({ start, end: start + n * day }))
          await Confirmation.updateOne(
            { user, date },
            { user, date },
            { upsert: true },
          );
        await User.updateOne({ _id: user }, { changed: now });
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
      } else if (op === "groups") {
        const g = await Group.create(group.parse(body));
        await Member.create({ group: g._id, user, role: "owner" });
        output = { id: g._id };
      } else if (op === "join") {
        const invite = await Invite.findOne({
          digest: digest(z.string().length(43).parse(body.code)),
          expires: { $gt: now },
        });
        check(invite, 404, "Mã mời hết hạn hoặc bị thu hồi");
        check(
          (
            await Group.updateOne(
              { _id: invite.group },
              { $currentDate: { updatedAt: true } },
              { timestamps: false },
            )
          ).matchedCount,
          404,
        );
        await Member.create({ user, group: invite.group, role: "member" });
        output = { id: invite.group };
      } else if (op === "action") {
        const g = id.parse(body.group);
        await membership(user, g);
        if (["final", "cancel", "delete", "remove"].includes(body.type))
          for (const m of await Member.find({ group: g })) touched.add(m.user);
        output = await action(user, g, body);
      } else if (op === "settings") {
        const input = z
          .object({
            muted: z.array(id).max(500),
<<<<<<< HEAD
            disabled: z.array(z.enum(types)).max(types.length),
=======
            disabled: z.array(z.enum(types)).max(7),
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
            push: z
              .object({
                endpoint: z.url().refine((s) => {
                  const u = new URL(s);
                  return (
                    u.protocol === "https:" &&
                    !u.port &&
                    !u.username &&
                    !u.password &&
                    /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[\w-]+\.notify\.windows\.com)$/.test(
                      u.hostname,
                    )
                  );
                }),
                keys: z.object({
                  auth: z.string().max(128),
                  p256dh: z.string().max(256),
                }),
              })
              .nullable()
              .optional(),
          })
          .parse(body);
        await Settings.updateOne({ user }, input, { upsert: true });
      } else if (op === "erase") {
        check(
          !(await Member.exists({ user, role: "owner" })),
          409,
          "Hãy chuyển quyền hoặc xóa nhóm trước",
        );
        check(
          await bcrypt.compare(
            z.string().parse(body.password),
            (await User.findById(user))!.hash,
          ),
          403,
        );
        for (const m of await Member.find({ user })) {
          for (const p of await Member.find({ group: m.group }))
            touched.add(p.user);
          await unlink(m.group, user);
        }
        await Exception.deleteMany({
          event: { $in: await Event.distinct("_id", { user }) },
        });
        for (const model of [
          Event,
<<<<<<< HEAD
=======
          Confirmation,
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
          Notice,
          Refresh,
          Audit,
          Settings,
          Connection,
        ])
          await model.deleteMany({ user });
        await User.deleteOne({ _id: user });
        res.clearCookie("refresh", options);
        return;
      } else check(false, 404);
      await Audit.create({
        user,
        action: op,
        expires: new Date(Date.now() + 90 * day),
      });
      return output;
    });
    await invalidate([...touched]);
    res.json(result || { ok: true });
  });
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status =
      err.codeHttp ||
      (err instanceof z.ZodError || err.status === 400
        ? 400
        : err.code === 11000
          ? 409
          : 500);
    if (status === 500 && env.NODE_ENV === "test")
      console.error(err.name, err.stack?.split("\n").slice(1, 4));
    res.status(status).json({
      error: err.codeHttp
        ? err.message
        : status === 409
          ? "Dữ liệu đã tồn tại"
          : status === 400
            ? "Vui lòng kiểm tra thông tin"
            : "Lỗi máy chủ",
    });
  });
  const tick = () => runReminders(io);
  return { app, server, io, tick, push };
}
