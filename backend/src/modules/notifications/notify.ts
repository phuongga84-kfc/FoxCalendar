import { Settings, Notice } from "../../config/db.js";
import { day } from "../../../../packages/availability-engine/index.js";
export async function notify(
  user: string,
  kind: string,
  message: string,
  group?: string,
  key?: string,
) {
  const prefs = await Settings.findOne({ user });
  if (prefs?.disabled.includes(kind) || (group && prefs?.muted.includes(group)))
    return;
  if (key && (await Notice.exists({ key }))) return;
  return Notice.create({
    user,
    group,
    kind,
    message,
    key,
    expires: new Date(Date.now() + 90 * day),
  });
}
