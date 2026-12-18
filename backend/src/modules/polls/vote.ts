import { z } from "zod";
import { Vote } from "../../config/db.js";
export async function castVote(
  user: string,
  activity: string,
  body: { choices: unknown },
  choice: z.ZodNumber,
) {
  const choices = [...new Set(z.array(choice).max(20).parse(body.choices))];
  await Vote.updateOne({ user, activity }, { choices }, { upsert: true });
}
