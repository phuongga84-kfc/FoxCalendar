import { expect, it } from "vitest";
import { mongoConfig } from "../../backend/src/config/mongo.js";
it("uses separate credentials without encoding them into the URI", () => {
  const c = mongoConfig({
    MONGODB_URI: "mongodb+srv://old:pwd@host/?retryWrites=true",
    MONGODB_USERNAME: "test",
    MONGODB_PASSWORD: "@:/#%",
    MONGODB_DATABASE: "foxcalendar",
  });
  expect(c.uri).toBe("mongodb+srv://host/?retryWrites=true");
  expect(c.options).toMatchObject({
    user: "test",
    pass: "@:/#%",
    dbName: "foxcalendar",
  });
});
it("rejects partial credentials", () =>
  expect(() =>
    mongoConfig({
      MONGODB_URI: "mongodb://localhost",
      MONGODB_USERNAME: "test",
    }),
  ).toThrow());
