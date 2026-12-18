import { Activity, Vote, Participant, Poll } from "../../config/db.js";
export async function activities(group: string) {
  const result = [];
  for (const a of await Activity.find({ group }).sort({ createdAt: -1 })) {
    const activity = a._id;
    result.push({
      id: activity,
      title: a.title,
      creator: a.creator,
      chosen: a.chosen,
      cancelled: a.cancelled,
      options: (await Poll.findOne({ activity }))!.options.map((o: any) => ({
        start: +o.start,
        end: +o.end,
      })),
      votes: await Vote.find({ activity }, "user choices"),
      responses: await Participant.find({ activity }, "user response"),
    });
  }
  return result;
}
