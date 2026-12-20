import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
for (const width of [1440, 375])
  test("Manage " + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 850 });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).first().click();
    await page.goto("/");
    await click("Đăng nhập");
    await click("Chưa có tài khoản? Đăng ký");
    await page.getByLabel("Họ tên").fill("Cáo");
    await page.getByLabel("Email").fill(randomUUID() + "@example.org");
    await page.getByLabel("Mật khẩu").fill(randomUUID());
    await click("Đăng ký");
    await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 15000 });
    await click("Thêm sự kiện");
    await page.getByLabel("Tên sự kiện").fill("Học nhạc");

    await click("Lưu sự kiện");
    await expect(page.locator(".event-row")).toContainText("Học nhạc");

    await click("Chọn nhiều");
    const list = page.locator(".bulk-list input");
    await expect(list).toHaveCount(1);
    await click("Chọn tất cả");
    await expect(list).toBeChecked();
    await click("Bỏ chọn tất cả");
    await expect(list).not.toBeChecked();
    await click("Xóa theo khoảng ngày");
    await page
      .getByLabel("Khoảng ngày", { exact: true })
      .selectOption({ label: "Hôm nay" });
    await expect(page.locator(".bulk-list")).toContainText("Học nhạc");
    await expect(page.getByText("Đã cập nhật", { exact: true })).toHaveCount(
      0,
      { timeout: 8000 },
    );
    await page.waitForTimeout(300);
    expect(
      await page
        .locator(".manage")
        .evaluate((x) => x.scrollWidth - x.clientWidth),
    ).toBeLessThanOrEqual(2);
    await page.screenshot({
      path: info.outputPath("manager-" + width + ".png"),
    });
    await click("Xem trước");
    await page.getByText("Tôi xác nhận xóa toàn bộ lịch cá nhân").click();
    await click("Xác nhận xóa");
    await expect(page.locator(".event-row")).toHaveCount(0);
    await click("Thùng rác");
    await expect(list).toHaveCount(1);
    await click("Chọn tất cả");
    await click("Khôi phục");
    await expect(page.locator(".event-row")).toHaveCount(1);

    expect(errors).toEqual([]);
    await click("Chọn nhiều");
    await click("Chọn tất cả");
    await expect(list).toBeChecked();
    await click("Xem trước");
    await page.getByText("Tôi xác nhận xóa toàn bộ lịch cá nhân").click();
    await page.route(
      "**/api/bulk-delete",
      (route) => route.abort("internetdisconnected"),
      { times: 1 },
    );
    await click("Xác nhận xóa");
    await expect(page.getByText(/Mất kết nối. Kiểm tra/)).toBeVisible();
    await expect(page.locator(".event-row")).toHaveCount(1);
    await click("Xem trước");
    await page.getByText("Tôi xác nhận xóa toàn bộ lịch cá nhân").click();
    await click("Xác nhận xóa");
    await expect(page.locator(".event-row")).toHaveCount(0);
    await page.getByText("Hoàn tác", { exact: true }).click();
    await expect(page.locator(".event-row")).toHaveCount(1);
  });
