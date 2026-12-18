import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { at, day, fmt } from "../../packages/availability-engine/index";
const settle = async (page: Page) =>
  page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((r) => requestAnimationFrame(r));
    await Promise.allSettled(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished),
    );
  });
const today = fmt(Date.now());
const click = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).first().click();
async function choose(page: Page) {
  await page.locator(".wx-location").first().click();
  await page.getByLabel("Tìm địa điểm").fill("Hà Nội");
  await page.locator(".wx-pick").first().click({ timeout: 16000 });
  await click(page, "Xong");
}
test("Open-Meteo • geocoding, hourly, weekly, responsive", async ({
  page,
  context,
}) => {
  await context.clearPermissions();
  await page.goto("/");
  await click(page, "Ngày");
  await page.locator(".wx-location").click();
  await click(page, "Dùng vị trí thiết bị");
  await expect(page.getByText(/Không lấy được vị trí/)).toBeVisible({
    timeout: 10000,
  });
  await click(page, "Xong");
  await choose(page);
  await expect(page.locator(".wx-hours>div")).toHaveCount(24, {
    timeout: 16000,
  });
  await expect(page.locator(".wx-hours [aria-current]")).toHaveCount(1);
  await click(page, "Thu gọn thời tiết");
  await expect(page.locator(".wx-hours")).toHaveCount(0);
  await click(page, "Mở rộng thời tiết");
  for (const width of [1440, 375, 320, 360, 390, 430, 768, 1024, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await click(page, "Ngày");
    await expect(page.locator(".wx-card")).toBeVisible();
    await expect(page.locator(".wx-hours>div")).toHaveCount(24);
    await page.mouse.move(0, 0);
    await settle(page);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if ([1440, 375].includes(width))
      await page.screenshot({
        path: "docs/audit/after-day" + width + ".png",
        animations: "disabled",
      });
    await click(page, "Tuần");
    await expect(page.locator(".week-date")).toHaveCount(7);
    await expect(page.locator(".week-sky .sky")).toHaveCount(7, {
      timeout: 16000,
    });
    await expect(page.locator(".week-cell[data-selected=true]")).toHaveCount(1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if ([1440, 375].includes(width)) {
      await settle(page);
      await page.screenshot({
        path: "docs/audit/after-week" + width + ".png",
        animations: "disabled",
      });
      const chosen = await page
        .locator(".week-date[aria-pressed=true]")
        .getAttribute("aria-description");
      await page.locator(".week-sky").nth(1).click();
      await expect(page.locator(".wx-hours>div")).toHaveCount(24);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      expect(
        await page
          .locator(".week-date[aria-pressed=true]")
          .getAttribute("aria-description"),
      ).toBe(chosen);
    }
  }
  await click(page, "Danh sách");
  await page.locator(".week-date").nth(1).click();
  await click(page, "Trục giờ");
  await expect(page.locator(".week-date").nth(1)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.setViewportSize({ width: 375, height: 844 });
  await page.locator(".week-scroll").evaluate((el) => (el.scrollLeft = 300));
  expect(
    await page.locator(".week-scroll").evaluate((el) => el.scrollLeft),
  ).toBeGreaterThan(0);
  await click(page, "Tiếp theo");
  await click(page, "Trước đó");
  await click(page, "Hôm nay");
  await expect(
    page.locator(".week-cell[data-selected=true][data-today=true]"),
  ).toHaveCount(1);
});
test("day timeline, overlap, copy, drag, all day and weather outage", async ({
  page,
}) => {
  await page.goto("/");
  await click(page, "Đăng nhập");
  await click(page, "Chưa có tài khoản? Đăng ký");
  await page.getByLabel("Họ tên").fill("Lịch thử");
  await page.getByLabel("Email").fill(randomUUID() + "@example.org");
  await page.getByLabel("Mật khẩu").fill(randomUUID());
  await click(page, "Đăng ký");
  await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 12000 });
  await click(page, "Ngày");
  const slot = page.locator('.fc-timegrid-slot-lane[data-time="10:00:00"]');
  await slot.waitFor();
  await settle(page);
  await slot.click();
  await page.getByLabel("Tên sự kiện").fill("Hẹn sáng");
  await click(page, "Lưu sự kiện");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const events = page.locator(".fc-timegrid-event");
  await expect(events).toHaveCount(1);
  await events.first().click();
  await click(page, "Nhân bản");
  await page.getByLabel("Tên sự kiện").fill("Hẹn trùng");
  await click(page, "Lưu sự kiện");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(events).toHaveCount(2);
  const box = (await events.first().boundingBox())!;
  expect(box.width).toBeLessThan((await slot.boundingBox())!.width * 0.6);
  const edit = page.waitForResponse((r) => r.url().endsWith("/api/edit"), {
    timeout: 12000,
  });
  await page.mouse.move(box.x + 16, box.y + 12);
  await page.mouse.down();
  await page.mouse.move(box.x + 16, box.y + 80, { steps: 15 });
  await page.mouse.up();
  expect((await edit).ok()).toBeTruthy();
  await page.locator(".fc-daygrid-day").first().click();
  await page.getByLabel("Tên sự kiện").fill("Cả ngày thử");
  await click(page, "Lưu sự kiện");
  await expect(page.locator(".fc-daygrid-event")).toContainText("Cả ngày thử");
  await page.locator(".schedule-range select").selectOption("custom");
  await page.getByLabel("Giờ bắt đầu").fill("15:00");
  await page.getByText(/Có sự kiện ngoài/).click();
  await click(page, "Danh sách");
  await expect(page.locator(".agenda-item")).toHaveCount(3);
  await page.route("**/api/weather/forecast", (route) => route.abort());
  await page.route("**/api/weather/geocoding", (route) =>
    route.fulfill({ json: [{ name: "Hà Nội", lat: 21, lon: 105 }] }),
  );
  await choose(page);
  await expect(page.getByText("Không tải được thời tiết")).toBeVisible();
  await expect(page.locator(".agenda-item")).toHaveCount(3);
  await click(page, "Tiếp theo");
  await click(page, "Hôm nay");
  await page.locator(".month button").first().click();
  await page
    .getByRole("dialog")
    .getByLabel("Ngày")
    .fill(fmt(at(today) + 30 * day));
  await click(page, "Đến ngày");
  await expect(page.getByText("Chưa có dự báo")).toBeVisible();
});
test("rapid navigation, location change, units, dark theme and reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/weather/geocoding", (route) =>
    route.fulfill({
      json: [
        { name: "Hà Nội", lat: 21, lon: 105 },
        { name: "Đà Nẵng", lat: 16, lon: 108 },
      ],
    }),
  );
  let resolveSlow!: () => void;
  const slow = new Promise<void>((resolve) => {
    resolveSlow = resolve;
  });
  const next = fmt(at(today) + day);
  await page.route("**/api/weather/forecast", async (route) => {
    const { from, lat } = route.request().postDataJSON();
    if (from === next) await slow;
    await route
      .fulfill({
        json: {
          days: [
            {
              date: from,
              hours: [],
              high: lat === 16 ? 30 : from === next ? 12 : 20,
              low: 10,
              code: 1,
            },
          ],
        },
      })
      .catch(() => {});
  });
  await page.goto("/");
  await click(page, "Đổi giao diện");
  await page.getByRole("menuitem", { name: "Tối" }).click();
  await click(page, "Ngày");
  await choose(page);
  const temp = page.locator(".wx-main strong");
  await expect(temp).toHaveText("20°C");
  const pending = page.waitForRequest(
    (r) => r.url().endsWith("/forecast") && r.postDataJSON().from === next,
  );
  await click(page, "Tiếp theo");
  await pending;
  await click(page, "Tiếp theo");
  await expect(page.locator(".wx-main")).toContainText("Dự báo");
  resolveSlow();
  await expect(temp).toHaveText("20°C");
  await click(page, "Hôm nay");
  await click(page, "Trước đó");
  await expect(page.locator(".wx-main")).toContainText("Dữ liệu lịch sử");
  await page.locator(".wx-location").first().click();
  await page.getByLabel("Tìm địa điểm").fill("Đà Nẵng");
  await page.locator(".wx-pick").filter({ hasText: "Đà Nẵng" }).click();
  await page.getByLabel("Nhiệt độ").selectOption("1");
  await click(page, "Xong");
  await expect(temp).toHaveText("86°F");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.reload();
  await click(page, "Ngày");
  await expect(temp).toHaveText("86°F");
});
