import { config } from "dotenv";
import mongoose from "mongoose";
import { tables } from "./migrate.mjs";
import { createCipheriv, randomBytes } from "node:crypto";
import { gzipSync } from "node:zlib";
import { writeFileSync, existsSync, readFileSync } from "node:fs";

// Only run manually with explicit permission to read the old Atlas database.
config({ quiet: true });
async function snapshot() {
  const dest = ".data/fox-migration.enc";
  if (existsSync(dest)) throw Error("exists");
  const key = Buffer.from(readFileSync(0, "utf8").trim(), "base64");
  if (key.length !== 32) throw Error("key");
  const {
    MONGODB_URI: uri,
    MONGODB_USERNAME: username,
    MONGODB_PASSWORD: password,
    MONGODB_DATABASE: name,
  } = process.env;
  if (!uri?.includes(".mongodb.net") || !name) throw Error("source");
  const client = new mongoose.mongo.MongoClient(
    username ? uri.replace(/^(mongodb(?:\+srv)?:\/\/)[^/]*@/, "$1") : uri,
    {
      ...(username ? { auth: { username, password } } : {}),
      retryWrites: false,
      serverSelectionTimeoutMS: 15000,
    },
  );
  try {
    await client.connect();
    const db = client.db(name);
    const data = {};
    await client.withSession({ snapshot: true }, async (session) => {
      for (const t of tables)
        data[t] = await db.collection(t).find({}, { session }).toArray();
    });
    const json = JSON.stringify(data, function (k, v) {
      return this[k] instanceof Date ? this[k].getTime() : v;
    });
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    const encrypted = Buffer.concat([
      cipher.update(gzipSync(json)),
      cipher.final(),
    ]);
    writeFileSync(dest, Buffer.concat([iv, cipher.getAuthTag(), encrypted]), {
      flag: "wx",
      mode: 0o600,
    });
    console.log(
      Object.fromEntries(tables.map((t) => [t, data[t].length])),
      encrypted.length,
    );
  } finally {
    await client.close();
  }
}
snapshot().catch((e) => {
  console.error(e.name, Number(e.code) || e.cause?.code || "connection failed");
  process.exitCode = 1;
});
