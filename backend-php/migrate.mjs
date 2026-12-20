import mongoose from "mongoose";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { pathToFileURL } from "node:url";
export const tables =
  "users personal_events event_exceptions event_trash user_settings groups group_members group_invites group_activities polls poll_votes activity_participants notifications calendar_connections audit_logs".split(
    " ",
  );
export async function migrate(uri, merge = false) {
  if (
    !/^mongodb:\/\/(localhost|127\.0\.0\.1):\d+\/foxcalendar(?:\?|$)/.test(
      uri,
    ) ||
    /[&,]?(?:srv|host)=/i.test(uri)
  )
    throw Error("Local replica set required");
  const client = new mongoose.mongo.MongoClient(uri, {
    directConnection: true,
  });
  try {
    await client.connect();
    const db = client.db("foxcalendar");
    const data = {};
    await client.withSession((session) =>
      session.withTransaction(
        async () => {
          for (const table of tables)
            data[table] = await db
              .collection(table)
              .find({}, { session })
              .toArray();
        },
        { readConcern: { level: "snapshot" } },
      ),
    );
    const input = JSON.stringify(data, function (key, value) {
      return this[key] instanceof Date ? this[key].getTime() : value;
    });
    const p = spawnSync(
      process.env.PHP_EXE || "php",
      [
        fileURLToPath(new URL("import.php", import.meta.url)),
        ...(merge ? ["--merge"] : []),
      ],
      { input, encoding: "utf8", windowsHide: true },
    );
    if (p.status !== 0) throw Error("Import rejected");
    console.log(
      "Migration OK",
      data.users.length,
      "users",
      data.personal_events.length,
      "events",
    );
  } finally {
    await client.close();
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    await migrate(process.env.FOX_LOCAL_SOURCE);
  } catch {
    console.error(
      "Migration failed. Check local source, schema and empty destination.",
    );
    process.exitCode = 1;
  }
}
