import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

async function register(page: Page) {
  const email = randomUUID() + "@example.org";
  const password = randomUUID();
  await page.goto("/");
  await page.getByRole("button", { name: "Đăng nhập" }).first().click();
  await page.getByText("Chưa có tài khoản? Đăng ký").click();
  await page.getByLabel("Họ tên").fill("Kiểm tra phiên");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill(password);
  await page.getByRole("button", { name: "Đăng ký", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Tài khoản", exact: true }),
  ).toBeVisible();
  expect(
    (await page.context().cookies()).some(
      (c) => c.name === "refresh" && c.httpOnly,
    ),
  ).toBe(true);
  return { email, password };
}

test("xóa tài khoản cần xác nhận bằng mật khẩu", async ({ page }) => {
  const { password } = await register(page);
  await page.getByRole("button", { name: "Tài khoản", exact: true }).click();
  await page.getByRole("button", { name: "Xóa tài khoản" }).click();
  await page.getByRole("button", { name: "Hủy", exact: true }).click();
  await expect(page.getByLabel("Mật khẩu hiện tại")).toHaveCount(0);
  await page.getByRole("button", { name: "Xóa tài khoản" }).click();
  await page.getByLabel("Mật khẩu hiện tại").fill(password);
  await page.getByRole("button", { name: "Xác nhận xóa vĩnh viễn" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Đăng nhập" }).first(),
  ).toBeVisible();
});

test("khôi phục bằng cookie khi thiếu dấu phiên, đăng xuất không tự đăng nhập lại", async ({
  page,
}) => {
  const { email, password } = await register(page);
  await page.evaluate(() => localStorage.removeItem("session"));
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Tài khoản", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Tài khoản", exact: true }).click();
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Đăng nhập" }).first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Đăng nhập" }).first().click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill(password);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Đăng nhập", exact: true })
    .click();
  const account = page.getByRole("button", { name: "Tài khoản", exact: true });
  await expect(account).toBeVisible();
  await page.reload();
  await expect(account).toBeVisible();
  await account.click();
  await expect(page.getByRole("dialog")).toContainText(email);
});

test("tải lại sau khi API tạm lỗi và mở đồng thời hai thẻ", async ({
  page,
  context,
}) => {
  await register(page);
  await page.route(
    "**/api/auth/refresh",
    (route) => route.fulfill({ status: 503, json: { error: "Tạm gián đoạn" } }),
    { times: 1 },
  );
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Tài khoản", exact: true }),
  ).toBeVisible({ timeout: 8000 });
  const other = await context.newPage();
  await Promise.all([other.goto("/"), page.reload()]);
  for (const tab of [page, other]) {
    await expect(
      tab.getByRole("button", { name: "Tài khoản", exact: true }),
    ).toBeVisible();
    await tab.getByLabel("Thông báo").click();
    await expect(tab.getByText("Chưa có thông báo mới.")).toBeVisible();
  }
});
