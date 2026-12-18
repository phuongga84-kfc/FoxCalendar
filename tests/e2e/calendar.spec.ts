import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { fmt } from "../../packages/availability-engine/index";
for (const [width, height] of [
  [1440, 900],
  [768, 1024],
  [375, 812],
  [320, 700],
  [360, 800],
  [390, 844],
  [430, 932],
  [1024, 768],
  [1920, 1080],
]) {
  test("Calendar " + width, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).first().click();
    const fit = async () =>
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    if (width === 390) await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await expect(page.locator(".fc-day-today").first()).toHaveAttribute(
      "data-date",
      fmt(Date.now()),
    );
    await fit();
    await expect
      .poll(() =>
        page
          .locator(".fc-scroller")
          .evaluateAll((xs) =>
            Math.max(...xs.map((x) => x.scrollHeight - x.clientHeight)),
          ),
      )
      .toBeLessThanOrEqual(2);
    if (width === 1440) {
      const axe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa"])
        .analyze();
      expect(axe.violations.map((v) => v.id)).toEqual([]);
    }
    for (const v of ["Ngày", "Tuần", "Năm", "Tháng"]) {
      await click(v);
      await fit();
    }
    await click("Tiếp theo");
    await click("Hôm nay");
    await click("Đổi giao diện");
    await page.getByRole("menuitem", { name: "Tối" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await fit();
    await click("Đổi giao diện");
    await page.getByRole("menuitem", { name: "Sáng" }).click();
    await click("Đăng nhập");
    await click("Chưa có tài khoản? Đăng ký");
    await page.getByLabel("Họ tên").fill("Cáo");
    await page.getByLabel("Email").fill(randomUUID() + "@example.org");
    await page.getByLabel("Mật khẩu").fill(randomUUID());
    await click("Đăng ký");
    await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 15000 });
    await click("Thêm sự kiện");
    await page.getByLabel("Tên sự kiện").fill("Học nhạc");
    await fit();
    await click("Lưu sự kiện");
    await expect(page.locator(".event-row")).toContainText("Học nhạc");
    if (width === 1440) {
      await page.locator(".event-row").first().click();
      await page.getByLabel("Tên sự kiện").fill("Học đàn");
      await click("Lưu sự kiện");
      await expect(page.locator(".event-row")).toContainText("Học đàn");
      await page.locator(".event-row").first().click();
      page.once("dialog", (d) => d.accept());
      await click("Xóa");
      await expect(page.locator(".event-row")).toHaveCount(0);
      await click("Thêm sự kiện");
      await page.getByLabel("Tên sự kiện").fill("Học nhạc");
      await click("Lưu sự kiện");
      await expect(page.locator(".event-row")).toContainText("Học nhạc");
    }
    await click("Lịch nhóm");
    await click("Tạo nhóm");
    await page.getByLabel("Tên nhóm").fill("CLB");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Tạo nhóm" })
      .click();
    const first = page.locator("tbody tr").first();
<<<<<<< HEAD
    await expect(first).toContainText("Rảnh một phần");
    await expect(page.locator(".stats > div")).toHaveCount(3);
=======
    await expect(first).toContainText("Chưa rõ");
    await click("Xác nhận 7 ngày");
    await expect(first).toContainText("Một phần");
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
    await fit();
    const sticky = page.locator("tbody td").first(),
      left = (await sticky.boundingBox())!.x;
    await page
      .locator(".scroll")
      .first()
      .evaluate((e) => (e.scrollLeft = 500));
    expect(Math.abs((await sticky.boundingBox())!.x - left)).toBeLessThan(5);
    if (width === 1440) {
      await page.getByLabel("Tối thiểu (phút)").fill("800");
      await expect(first.locator("button").first()).toHaveText("Bận");
      await page.getByLabel("Tối thiểu (phút)").fill("60");
<<<<<<< HEAD
      await expect(first.locator("button").first()).toHaveText("Rảnh một phần");
=======
      await expect(first.locator("button").first()).toHaveText("Một phần");
>>>>>>> 32e70717d4e7304d485444969e3165bcdabbfedf
      await first.locator("button").first().click();
      await expect(page.getByRole("dialog")).toContainText(
        "Tổng thời gian rảnh",
      );
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
    await page.getByLabel("Từ giờ").fill("22:00");
    await page.getByLabel("Đến giờ").fill("03:00");
    await click("Tìm giờ rảnh");
    await expect(page.locator("main")).toContainText("22:00 – 03:00");
    await expect(first).toContainText("Rảnh");
    await page.getByText("Bản đồ nhiệt", { exact: true }).click();
    await page.getByLabel("Độ phân giải").selectOption("15");
    await expect(page.locator("table").last().locator("tbody tr")).toHaveCount(
      20,
    );
    await fit();
    await page.screenshot({
      path: "docs/audit/group-" + width + ".png",
      fullPage: true,
    });
    await click("Quản lý");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.reload();
    await expect(page.locator(".event-row")).toContainText("Học nhạc");
    if (width === 1440) {
      await click("Tài khoản");
      await page.getByText("Lịch ICS", { exact: true }).click();
      const dl = page.waitForEvent("download");
      await click("Xuất từng lần trong năm hiện tại");
      expect((await dl).suggestedFilename()).toMatch(/ics$/);
      page.once("dialog", (dialog) => dialog.accept());
      const dt = fmt(Date.now(), "yyyyMMdd");
      await page.locator("input[type=file]").setInputFiles({
        name: "test.ics",
        mimeType: "text/calendar",
        buffer: Buffer.from(
          [
            "BEGIN:VCALENDAR",
            "VERSION:2.0",
            "BEGIN:VEVENT",
            "UID:sample-1",
            "DTSTART:" + dt + "T053000Z",
            "DTEND:" + dt + "T063000Z",
            "SUMMARY:ICS Sample",
            "END:VEVENT",
            "END:VCALENDAR",
          ].join("\r\n"),
        ),
      });
      await expect(page.getByText("Đã nhập lịch")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.locator(".event-row")).toHaveCount(2);
    }
    expect(errors).toEqual([]);
  });
}
