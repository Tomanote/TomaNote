import { test, expect } from "@playwright/test";
import { waitForAppReady } from "./helpers.js";

test.describe("Legacy pill", () => {
  test("legacy pill visible on legacy tab", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("tabsData", JSON.stringify([{ id: "body-tab-1", name: "Legacy", content: "<p>x</p>", format: "legacy", isPinned: false, updatedAt: Date.now() }]));
    });
    await page.goto("/");
    await page.waitForFunction(() => typeof window.tabManager !== "undefined", null, { timeout: 30000 });
    await page.waitForTimeout(1000);
    const firstLabel = page.locator(".tab-list__item label").first();
    if (await firstLabel.isVisible().catch(() => false)) await firstLabel.click();
    await page.waitForTimeout(500);
    await expect(page.locator(".legacy-pill").first()).toBeVisible();
  });

  test("legacy pill hidden on milkdown tab", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("tabsData", JSON.stringify([{ id: "body-tab-1", name: "MD", content: "# hi", format: "milkdown", isPinned: false, updatedAt: Date.now() }]));
    });
    await page.goto("/");
    await page.waitForFunction(() => typeof window.tabManager !== "undefined", null, { timeout: 30000 });
    await page.waitForTimeout(1000);
    const firstLabel2 = page.locator(".tab-list__item label").first();
    if (await firstLabel2.isVisible().catch(() => false)) await firstLabel2.click();
    await page.waitForTimeout(500);
    await expect(page.locator(".legacy-pill")).toHaveCount(0);
  });
});

test.describe("Notification bell", () => {
  test("bell visible when undismissed notification", async ({ page }) => {
    await page.goto("/");
    await waitForAppReady(page);
    await expect(page.locator(".notification-bell").first()).toBeVisible();
  });

  test("bell disappears after dismissal", async ({ page }) => {
    await page.goto("/");
    await waitForAppReady(page);
    const bell = page.locator(".notification-bell").first();
    await bell.click();
    const modal = page.locator("#notification-modal");
    await expect(modal).toBeVisible();
    await modal.locator("[data-notification-accept]").click();
    await expect(modal).not.toBeVisible();
    await expect(bell).not.toBeVisible();
  });

  test("modal closes on overlay click", async ({ page }) => {
    await page.goto("/");
    await waitForAppReady(page);
    const bell = page.locator(".notification-bell").first();
    await bell.click();
    const modal = page.locator("#notification-modal");
    await expect(modal).toBeVisible();
    await page.locator(".notification-modal__backdrop").click({ force: true });
    await expect(modal).not.toBeVisible();
  });

  test("modal closes on Escape", async ({ page }) => {
    await page.goto("/");
    await waitForAppReady(page);
    const bell = page.locator(".notification-bell").first();
    await bell.click();
    const modal = page.locator("#notification-modal");
    await expect(modal).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(modal).not.toBeVisible();
  });

  test("bell hidden when dismissed id stored", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("dismissedNotifications", JSON.stringify(["legacy-migration-0.5.10"]));
    });
    await page.goto("/");
    await waitForAppReady(page);
    await expect(page.locator(".notification-bell").first()).not.toBeVisible();
  });
});
