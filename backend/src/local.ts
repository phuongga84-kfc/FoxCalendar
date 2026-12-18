import {
  MongoMemoryReplSet,
  MongoMemoryServer,
} from "mongodb-memory-server-core";
import { mkdirSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
const dbPath = resolve(".data/dev");
mkdirSync(dbPath, { recursive: true });
const temp = process.env.NODE_ENV === "test";
// Existing volumes already contain the replica configuration. Let Mongo elect the primary.
const db =
  !temp && existsSync(resolve(dbPath, "storage.bson"))
    ? await MongoMemoryServer.create({
        binary: { version: "8.3.16" },
        instance: {
          dbPath,
          port: 27349,
          portGeneration: false,
          replSet: "testset",
          storageEngine: "wiredTiger",
        },
      })
    : await MongoMemoryReplSet.create({
        binary: { version: "8.3.16" },
        instanceOpts: temp ? [] : [{ dbPath, port: 27349 }],
        replSet: { count: 1, storageEngine: "wiredTiger" },
      });
Object.assign(process.env, {
  JWT_SECRET: randomBytes(48).toString("hex"),
  ORIGIN: process.env.ORIGIN || "http://localhost:5173",
  PORT: process.env.PORT || "4311",
  MONGODB_USERNAME: "",
  MONGODB_PASSWORD: "",
  MONGODB_DATABASE: "foxcalendar",
  MONGODB_URI: db.getUri("foxcalendar"),
});
await import("./main.js");
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, async () => {
    await db.stop({ doCleanup: temp });
    process.exit();
  });
