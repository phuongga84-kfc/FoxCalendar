import "dotenv/config";
import mongoose from "mongoose";
import { mongoConfig } from "../backend/src/config/mongo.js";
const { uri, options } = mongoConfig(process.env);
try {
  const m = await mongoose.connect(uri, {
    ...options,
    autoIndex: false,
    autoCreate: false,
  });
  const db = m.connection.db!;
  await db.command({ ping: 1 });
  const hello = await db.admin().command({ hello: 1 });
  console.log({
    ping: true,
    databaseMatches: db.databaseName === options.dbName,
    replicaOrRouter: !!hello.setName || hello.msg === "isdbgrid",
  });
} catch (e) {
  const error = e as { name: string; code?: number | string };
  console.log({ ping: false, name: error.name, code: error.code });
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
