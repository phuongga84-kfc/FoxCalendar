import type { Server } from "socket.io";
import type { verifySession } from "../modules/auth/session.js";
import { Member } from "../config/db.js";
export function registerSockets(
  io: Server,
  session: (raw: string) => ReturnType<typeof verifySession>,
) {
  io.use(async (s, next) => {
    try {
      s.data.auth = await session(s.handshake.auth.token);
      next();
    } catch {
      next(Error("401"));
    }
  });
  io.on("connection", (s) => {
    s.join(s.data.auth.sub);
    const t = setTimeout(
      () => s.disconnect(true),
      Math.max(0, s.data.auth.exp * 1000 - Date.now()),
    );
    s.on("disconnect", () => clearTimeout(t));
  });
  async function invalidate(users: string[]) {
    const groups = await Member.distinct("group", { user: { $in: users } });
    const targets = await Member.distinct("user", { group: { $in: groups } });
    io.to([...new Set([...users, ...targets])]).emit("sync");
  }
  return invalidate;
}
