import "dotenv/config";
import { connect, Notice, Settings } from "./config/db.js";
import { createApp } from "./app.js";
import * as webpush from "web-push";
import { z } from "zod";
import { mongoConfig } from "./config/mongo.js";
const mongo = mongoConfig(process.env);
try {
  await connect(mongo.uri, mongo.options);
} catch {
  console.error(
    "Không thể kết nối MongoDB. Kiểm tra URI, tài khoản, mạng và quyền truy cập.",
  );
  process.exit(1);
}
const { server, tick, push, io } = createApp(process.env);
const port = z.coerce
  .number()
  .int()
  .min(1024)
  .max(65535)
  .parse(process.env.PORT);
server.listen(port, "127.0.0.1", () => console.log("FoxCalendar API", port));
setInterval(() => tick().catch(() => console.error("Lỗi nhắc lịch")), 30000);
const stream = Notice.watch([{ $match: { operationType: "insert" } }]);
stream.on("change", async (change: any) => {
  const { user } = change.fullDocument;
  io.to(user).emit("sync");
  if (push)
    try {
      const settings = await Settings.findOne({ user });
      if (settings?.push)
        await webpush.sendNotification(
          settings.push,
          JSON.stringify({
            title: "FoxCalendar",
            body: "Bạn có thông báo mới",
          }),
        );
    } catch {
      console.error("Lỗi Web Push");
    }
});
stream.on("error", () => console.error("Lỗi luồng thông báo"));
