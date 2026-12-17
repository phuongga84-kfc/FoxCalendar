import type { Server } from "socket.io";
import { minute, day } from "../../../packages/availability-engine/index.js";
import { Event } from "../config/db.js";
import { occurrences } from "../modules/events/calendar.js";
import { notify } from "../modules/notifications/notify.js";
export async function runReminders(io: Server) {
  const now = Math.floor(Date.now() / minute) * minute;
  for (const user of await Event.distinct("user", {
    reminder: { $exists: true },
  })) {
    for (const e of await occurrences([user], {
      start: now,
      end: now + 7 * day + minute,
    })) {
      if (
        e.reminder !== undefined &&
        e.start - e.reminder * minute === now &&
        (await notify(
          user,
          "reminder",
          "Sắp đến sự kiện · " + e.title,
          undefined,
          e.id + "-" + e.start,
        ))
      )
        io.to(user).emit("sync");
    }
  }
}
