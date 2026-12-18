import "dotenv/config";
import { chromium, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import express from "express";
import { mongoConfig } from "../backend/src/config/mongo.js";
import { createApp } from "../backend/src/app.js";
import { Group, User, Member } from "../backend/src/config/db.js";
import { accounts, groups, demoSet } from "./demo-plan.js";
import { fmt, at, day, minute } from "../packages/availability-engine/index.js";
const { uri, options } = mongoConfig(process.env);
if (process.env.FOX_DEMO_TARGET !== new URL(uri).host + "/" + options.dbName)
  throw Error("Sai đích");
const origin = "http://127.0.0.1:5199";
const { app, io, server } = createApp({
  NODE_ENV: "test",
  ORIGIN: origin,
  JWT_SECRET: randomBytes(48).toString("hex"),
});
app.use(express.static("dist"));
const lines = readFileSync(".data/fox-demo-v1/accounts.csv", "utf8")
  .trim()
  .split(/\r?\n/)
  .slice(1);
const browser = await chromium.launch({ channel: "chrome" });
let errors = 0;
const pages: Page[] = [];
try {
  await mongoose.connect(uri, {
    ...options,
    autoCreate: false,
    autoIndex: false,
  });
  const users = await User.find({ demoSet }).sort({ email: 1 }),
    teams = await Group.find({ demoSet }).sort({ name: 1 });
  expect(users.length).toBe(10);
  expect(teams.length).toBe(2);
  const date = fmt(users[0].createdAt);
  await new Promise<void>((resolve, reject) =>
    server.once("error", reject).listen(5199, "127.0.0.1", resolve),
  );
  for (const [i, a] of accounts.entries()) {
    const team = teams[a.groupIndex];
    expect(team.name).toBe(groups[a.groupIndex].name);
    expect(users[i].email).toBe(a.email);
    expect(await Member.countDocuments({ user: users[i].id })).toBe(1);
    const context = await browser.newContext({
      viewport: { width: [1440, 768, 375][i % 3], height: 900 },
      timezoneId: "America/New_York",
      serviceWorkers: "block",
    });
    await context.route("**/*", (route) =>
      new URL(route.request().url()).origin === origin
        ? route.continue()
        : route.abort(),
    );
    const page = await context.newPage();
    pages.push(page);
    page.setDefaultTimeout(15000);
    page.on("pageerror", () => errors++);
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors++;
        console.log(
          "console error",
          msg.location().url.split("?")[0].slice(0, 64),
        );
      }
    });
    page.on("response", (res) => {
      if (res.status() >= 400) {
        errors++;
        console.log("http", res.status(), new URL(res.url()).pathname);
      }
    });
    await page.goto(origin);
    await page.getByRole("button", { name: "Đăng nhập" }).first().click();
    await page.getByLabel("Email").fill(a.email);
    await page.getByLabel("Mật khẩu").fill(lines[i].split(",")[4]);
    const login = page.waitForResponse((r) => r.url().endsWith("/auth/login"));
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Đăng nhập" })
      .click();
    const { user, token } = await (await login).json();
    expect(user).toMatchObject({
      email: a.email,
      name: a.name,
      id: users[i].id,
    });
    await page.getByRole("button", { name: "Tài khoản", exact: true }).click();
    await expect(page.getByRole("dialog")).toContainText(a.email);
    await page.keyboard.press("Escape");
    const list = page.waitForResponse((r) => r.url().endsWith("/api/groups"));
    await page.getByRole("button", { name: "Lịch nhóm" }).click();
    expect(await (await list).json()).toMatchObject([
      { name: team.name, id: team.id, role: a.role, share: "status" },
    ]);
    const rows = page.locator(".matrix tbody tr");
    await expect(rows).toHaveCount(5, { timeout: 15000 });
    if (fmt(Date.now()) !== date) {
      await page.getByLabel("Từ ngày").fill(date);
      await page.getByLabel("Đến ngày").fill(fmt(at(date) + 6 * day));
    }
    await expect(page.locator(".matrix thead button").first()).toContainText(
      fmt(at(date), "dd/MM"),
    );
    await expect(page.locator(".stats > div")).toHaveCount(3);
    await expect(page.locator(".stats .free b")).toHaveText("5");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    const headers = page.locator(".matrix th button");
    for (let d = 0; d < 7; d++) {
      const t = at(date) + d * day;
      const n = new Date(t + 7 * 3600000).getUTCDay();
      await expect(headers.nth(d)).toContainText(
        n ? "Thứ " + (n + 1) : "Chủ nhật",
      );
    }
    await headers.nth(1).click();
    await expect(page.locator(".stats .partial b")).toHaveText("5");
    await headers.nth(5).click();
    await expect(page.locator(".stats .busy b")).toHaveText("5");
    await headers.first().click();
    await page.getByText("Bản đồ nhiệt", { exact: true }).click();
    await expect(page.locator(".heat tbody button").first()).toHaveText("5/5");
    await expect(page.locator(".result").first()).toContainText("5/5");
    const denied = await context.request.post(
      origin + "/api/groups/" + teams[1 - a.groupIndex].id + "/search",
      {
        headers: { Origin: origin, Authorization: "Bearer " + token },
        data: {
          from: date,
          to: date,
          a: "08:00",
          b: "22:00",
          threshold: 1,
          required: [],
          min: 60,
        },
      },
    );
    expect(denied.status()).toBe(403);
    console.log(a.username, a.role, team.name, "OK");
    if (i === 2) {
      const owner = pages[0];
      const cell = owner
        .locator(".matrix tbody tr")
        .filter({ hasText: a.name })
        .locator("button")
        .first();
      const post = async (path: string, data: object) => {
        const res = await context.request.post(origin + "/api/" + path, {
          headers: { Origin: origin, Authorization: "Bearer " + token },
          data,
        });
        expect(res.ok()).toBeTruthy();
        return res.json();
      };
      const start = at(date, "08:00");
      const data = {
        title: "Kiểm tra đồng bộ riêng tư",
        kind: "Học",
        location: "",
        notes: "",
        start,
        end: start + 90 * minute,
        repeat: "none",
        weekdays: [],
        allDay: false,
        busy: true,
        before: 0,
        after: 0,
        privacy: "status",
        color: "#225de2",
      };
      await expect(cell).toHaveText("Rảnh");
      const { id } = await post("events", data);
      let version = 0;
      try {
        await expect(cell).toHaveText("Rảnh một phần", { timeout: 15000 });
        await cell.click();
        await expect(owner.getByRole("dialog")).not.toContainText(data.title);
        await owner.keyboard.press("Escape");
        await post("edit", {
          id,
          start,
          scope: "all",
          version,
          data: { ...data, end: at(date, "22:00") },
        });
        version++;
        await expect(cell).toHaveText("Bận", { timeout: 15000 });
      } finally {
        await post("edit", { id, start, scope: "all", version });
      }
      await expect(cell).toHaveText("Rảnh", { timeout: 15000 });
      console.log("Realtime CRUD OK");
    }
    if (i !== 0) {
      await context.request.post(origin + "/api/auth/logout", {
        headers: { Origin: origin },
        data: {},
      });
      await context.close();
    }
  }
  await pages[0].request.post(origin + "/api/auth/logout", {
    headers: { Origin: origin },
    data: {},
  });
  console.log({ errors });
  expect(errors).toBe(0);
} catch (e) {
  console.error(
    (e as Error).name,
    (e as Error).stack
      ?.split("\n")
      .filter((s) => s.includes("check-demo-ui.ts"))
      .slice(0, 2),
  );
  process.exitCode = 1;
} finally {
  await browser.close();
  await io.close();
  await mongoose.disconnect();
}
