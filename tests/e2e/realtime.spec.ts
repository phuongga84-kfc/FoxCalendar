import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { fmt, at, minute } from "../../packages/availability-engine/index";
test("Hai tài khoản · giữ ô đang mở, cuộn và đồng bộ lại", async ({
  page,
  request,
  baseURL,
}) => {
  if (baseURL !== "http://localhost:5185") throw Error("Test server required");
  const post = async (path: string, data: object, token = "") => {
    const r = await request.post("/api/" + path, {
      data,
      headers: { Origin: baseURL, Authorization: "Bearer " + token },
    });
    expect(r.ok()).toBeTruthy();
    return r.json();
  };
  const a = {
    email: randomUUID() + "@example.org",
    password: randomUUID(),
    name: "Chủ nhóm",
  };
  const owner = await post("auth/register", a);
  const member = await post("auth/register", {
    ...a,
    email: randomUUID() + "@example.org",
    name: "Thành viên B",
  });
  const group = (
    await post(
      "groups",
      { name: "Nhóm kiểm thử", avatar: "", description: "" },
      owner.token,
    )
  ).id;
  const code = await post("action", { group, type: "invite" }, owner.token);
  await post("join", code, member.token);
  const date = fmt(Date.now()),
    start = at(date, "10:00");
<<<<<<< HEAD
=======
  await post("confirm", { date, days: 7 }, member.token);
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Đăng nhập" }).first().click();
  await page.getByLabel("Email").fill(a.email);
  await page.getByLabel("Mật khẩu").fill(a.password);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Đăng nhập" })
    .click();
  await page.getByRole("button", { name: "Lịch nhóm" }).click();
  await expect(page.locator(".sync")).toHaveText("Đã đồng bộ");
  const row = page
    .locator(".matrix tbody tr")
    .filter({ hasText: "Thành viên B" });
  await row.locator("button").first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("840 phút");
  const scroller = page.locator(".matrix");
  await scroller.evaluate((x) => (x.scrollLeft = 95));
  const payload = {
    title: "Nội dung riêng",
    kind: "Học",
    location: "Phòng riêng",
    notes: "Cá nhân",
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
  const e = await post("events", payload, member.token);
<<<<<<< HEAD
=======
  await expect(dialog).toContainText("Chưa rõ");
  await post("confirm", { date, days: 1 }, member.token);
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
  await expect(dialog).toContainText("750 phút");
  await expect(dialog).not.toContainText("Nội dung riêng");
  expect(await scroller.evaluate((x) => x.scrollLeft)).toBe(95);
  await page.context().setOffline(true);
  await expect(page.locator(".sync")).not.toHaveText("Đã đồng bộ", {
    timeout: 12000,
  });
  await post(
    "edit",
    { id: e.id, start, scope: "all", version: 0 },
    member.token,
  );
<<<<<<< HEAD
=======
  await post("confirm", { date, days: 1 }, member.token);
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
  await page.context().setOffline(false);
  await expect(dialog).toContainText("840 phút", { timeout: 25000 });
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "Xem lịch" }).click();
  await page.getByRole("button", { name: "Thêm sự kiện" }).click();
  await page.getByLabel("Tên sự kiện").fill("Không lưu");
  await page.route("**/api/events", async (route) => {
    await new Promise((done) => setTimeout(done, 350));
    await route.fulfill({ status: 409, json: { error: "Không thể lưu" } });
  });
  await page.getByRole("button", { name: "Lưu sự kiện" }).click();
  await expect(page.getByText("Không thể lưu")).toBeVisible();
  await expect(page.locator(".event-row")).toHaveCount(0);
  await expect(page.getByLabel("Tên sự kiện")).toHaveValue("Không lưu");
});
