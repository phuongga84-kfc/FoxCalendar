import type { Express } from "express";
import {
  User,
  Event,
  Exception,
  Member,
  Confirmation,
  Settings,
  Vote,
  Participant,
  Notice,
} from "../../config/db.js";
export function registerExport(app: Express) {
  app.get("/api/export", async (_, res) => {
    const user = res.locals.user,
      events = await Event.find({ user });
    res.json({
      profile: await User.findById(user, "-hash"),
      events,
      exceptions: await Exception.find({
        event: { $in: events.map((e) => e._id) },
      }),
      groups: await Member.find({ user }),
      confirmations: await Confirmation.find({ user }),
      settings: await Settings.findOne({ user }, "-push"),
      votes: await Vote.find({ user }),
      responses: await Participant.find({ user }),
      notifications: await Notice.find({ user }),
    });
  });
}
