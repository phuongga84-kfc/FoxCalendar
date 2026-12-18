import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { io } from "socket.io-client";
import assert from "node:assert/strict";
import { createServer } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";
const tmp = createServer();
tmp.listen(0, "127.0.0.1");
await once(tmp, "listening");
const port = tmp.address().port;
tmp.close();
const db = await MongoMemoryReplSet.create({
  binary: { version: "8.3.16" },
  replSet: { count: 1 },
});
const origin = "https://calendar.foxlabs.id.vn",
  url = "http://127.0.0.1:" + port;
const child = spawn(process.execPath, ["build/backend/src/main.js"], {
  windowsHide: true,
  stdio: "inherit",
  env: {
    ...process.env,
    PORT: String(port),
    ORIGIN: origin,
    NODE_ENV: "production",
    MONGODB_USERNAME: "",
    MONGODB_PASSWORD: "",
    MONGODB_DATABASE: "foxcalendar_smoke",
    MONGODB_URI: db.getUri(),
    JWT_SECRET: randomBytes(40).toString("hex"),
  },
});
let socket;
try {
  for (let n = 0; n < 70; n++) {
    if (child.exitCode !== null) throw Error("Boot failed");
    if (
      await fetch(url + "/api/health")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await sleep(250);
  }
  const r = await fetch(url + "/api/auth/register", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "smoke@example.org",
      name: "Test",
      password: randomBytes(20).toString("hex"),
    }),
  });
  assert.equal(r.status, 200);
  assert.match(
    r.headers.get("set-cookie"),
    /HttpOnly; Secure; SameSite=Strict/i,
  );
  socket = io(url, {
    auth: { token: (await r.json()).token },
    transports: ["websocket"],
    extraHeaders: { Origin: origin },
  });
  await once(socket, "connect", { signal: AbortSignal.timeout(10000) });
  console.log("Compiled API + cookie + websocket OK");
} finally {
  socket?.disconnect();
  child.kill();
  await db.stop();
}
