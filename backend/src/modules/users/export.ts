import type { Express } from "express";
import {
  User,
  Event,
  Exception,
  Member,
<<<<<<< HEAD
=======
  Confirmation,
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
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
<<<<<<< HEAD
=======
      confirmations: await Confirmation.find({ user }),
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
      settings: await Settings.findOne({ user }, "-push"),
      votes: await Vote.find({ user }),
      responses: await Participant.find({ user }),
      notifications: await Notice.find({ user }),
    });
  });
}
