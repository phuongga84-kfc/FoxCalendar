import { castVote } from "../polls/vote.js";
import { z } from "zod";
import { randomBytes, createHash } from "node:crypto";
import {
  Activity,
  Poll,
  Participant,
  Vote,
  Group,
  Member,
  Invite,
  User,
  Event,
} from "../../config/db.js";
<<<<<<< HEAD
import { check, changed, stored } from "../events/calendar.js";
=======
import { check, changed, item, stored } from "../events/calendar.js";
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
import { day } from "../../../../packages/availability-engine/index.js";
import {
  group as groupInput,
  id,
  proposal,
  privacy,
  email,
} from "../../../../packages/shared-types/index.js";
import { notify } from "../notifications/notify.js";
export const token = () => randomBytes(32).toString("base64url"),
  digest = (s: string) => createHash("sha256").update(s).digest("hex");
export async function membership(user: string, group: string) {
  const member = await Member.findOne({ user, group: id.parse(group) });
  check(member, 403, "Bạn không thuộc nhóm này");
  return member;
}
export async function removeLinks(activity: string, user?: string) {
  for (const e of await Event.find({ activity, ...(user ? { user } : {}) })) {
<<<<<<< HEAD
    await changed(e.user);
=======
    await changed(e.user, item(e));
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
    await e.deleteOne();
  }
}
export async function unlink(group: string, user?: string) {
  const q = user ? { user } : {};
  for (const a of await Activity.find({ group })) {
    const activity = a._id;
    await removeLinks(activity, user);
    await Vote.deleteMany({ activity, ...q });
    await Participant.deleteMany({ activity, ...q });
    if (!user) await Poll.deleteOne({ activity });
    else if (a.creator === user)
      await Activity.updateOne({ _id: activity }, { $unset: { creator: 1 } });
  }
  await Member.deleteMany({ group, ...q });
  if (!user) {
    await Invite.deleteMany({ group });
    await Activity.deleteMany({ group });
    await Group.deleteOne({ _id: group });
  }
}
export async function action(user: string, group: string, body: any) {
  const m = await membership(user, group),
    owner = m.role === "owner",
    manager = owner || m.role === "admin";
  // Serialize membership and activity writes for this group.
  check(
    (
      await Group.updateOne(
        { _id: group },
        { $currentDate: { updatedAt: true } },
        { timestamps: false },
      )
    ).matchedCount,
    404,
  );
  const type = z.string().parse(body?.type);
  if (type === "share") {
    m.share = privacy.parse(body.share);
    await m.save();
    return;
  }
  if (type === "leave") {
    check(!owner, 409, "Hãy chuyển quyền chủ nhóm trước");
    await unlink(group, user);
    return;
  }
  if (type === "delete") {
    check(owner, 403);
    await unlink(group);
    return;
  }
  if (type === "edit") {
    check(manager, 403);
    await Group.updateOne({ _id: group }, groupInput.parse(body));
    return;
  }
  if (type === "invite") {
    check(manager, 403);
    const code = token();
    await Invite.create({
      group,
      digest: digest(code),
      expires: new Date(Date.now() + 7 * day),
    });
    if (body.email) {
      const target = await User.findOne({ email: email.parse(body.email) });
      if (target)
        await notify(
          target._id,
          "invite",
          "Mã mời tham gia nhóm: " + code,
          group,
        );
    }
    return { code };
  }
  if (type === "revoke") {
    check(manager, 403);
    await Invite.deleteMany({ group });
    return;
  }
<<<<<<< HEAD
  if (["role", "transfer", "remove"].includes(type)) {
    const target = await membership(id.parse(body.target), group);
    check(target.user !== user);
=======
  if (["role", "transfer", "remove", "nudge"].includes(type)) {
    const target = await membership(id.parse(body.target), group);
    check(target.user !== user);
    if (type === "nudge") {
      await notify(
        target.user,
        "nudge",
        "Có thành viên nhắc bạn xác nhận lịch trong " +
          (await Group.findById(group))!.name,
        group,
      );
      return;
    }
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
    check(
      owner || (manager && target.role === "member" && type === "remove"),
      403,
    );
    if (type === "remove") {
      await unlink(group, target.user);
      return;
    }
    if (type === "transfer") {
      m.role = "admin";
      await m.save();
      target.role = "owner";
    } else target.role = z.enum(["member", "admin"]).parse(body.role);
    await target.save();
    return;
  }
  async function broadcast(kind: string, message: string) {
    for (const p of await Member.find({ group }))
      await notify(p.user, kind, message, group);
  }
  if (type === "propose") {
    const { title, options } = proposal.parse(body);
    const a = await Activity.create({ group, title, creator: user });
    await Poll.create({ activity: a._id, options: options.map(stored) });
    await broadcast("poll", "Bình chọn mới · " + title);
    return;
  }
  const activity = id.parse(body.activity),
    a = await Activity.findOne({ _id: activity, group });
  check(a && !a.cancelled, 404);
  const poll = (await Poll.findOne({ activity }))!,
    options = poll.options;
  const choice = z
    .int()
    .min(0)
    .max(options.length - 1);
  if (type === "vote") {
    check(a.chosen == null, 409);
    await castVote(user, activity, body, choice);
    return;
  }
  if (type === "final" || type === "cancel") {
    check(manager || a.creator === user, 403);
    if (type === "cancel") {
      a.cancelled = true;
      await removeLinks(activity);
      await broadcast("change", "Đã hủy · " + a.title);
    } else {
      const first = a.chosen == null;
      a.chosen = choice.parse(body.chosen);
      for (const e of await Event.find({ activity })) {
<<<<<<< HEAD
=======
        const old = item(e);
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
        e.start = options[a.chosen].start;
        e.end = options[a.chosen].end;
        e.version++;
        await e.save();
<<<<<<< HEAD
        await changed(e.user);
=======
        await changed(e.user, old, item(e));
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
      }
      await broadcast(
        first ? "final" : "change",
        (first ? "Đã chốt · " : "Đổi giờ · ") + a.title,
      );
    }
    await a.save();
    return;
  }
  check(type === "respond" && a.chosen != null);
  const response = z.enum(["yes", "no", "maybe"]).parse(body.response);
  await Participant.updateOne(
    { user, activity },
    { response },
    { upsert: true },
  );
  if (response !== "yes") await removeLinks(activity, user);
  else if (!(await Event.exists({ user, activity }))) {
    const { start, end } = options[a.chosen];
<<<<<<< HEAD
    await Event.create({
=======
    const e = await Event.create({
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
      user,
      activity,
      title: a.title,
      start,
      end,
      kind: "Nhóm",
      color: "#7355cf",
      location: "",
      notes: "",
      before: 0,
      after: 0,
      repeat: "none",
      allDay: false,
      busy: true,
      privacy: "status",
      source: "group",
    });
<<<<<<< HEAD
    await changed(user);
=======
    await changed(user, item(e));
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
  }
}
