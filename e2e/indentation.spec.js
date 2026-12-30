// e2e/indentation.spec.js
// Configurable indentation settings (milestone 0.5.10.1).

import { test, expect } from "@playwright/test";
import { waitForAppReady, typeInEditor, getEditorText } from "./helpers.js";

async function openAppearanceSettings(page) {
  await page.evaluate(() => {
    const modal = document.querySelector("dialog#info-notepad");
    if (modal && !modal.open) modal.showModal();
  });
  await page.waitForSelector("#info-notepad[open]", { timeout: 5000 });
  await page.locator('button.nav-item[data-tab="appearance"]').click();
  await page.waitForTimeout(300);
}

async function setIndentation(page, size) {
  await openAppearanceSettings(page);
  await page.locator(`label[for="indentation-${size}"]`).click();
  await page.waitForTimeout(200);
  await page.evaluate(() => {
    const modal = document.querySelector("dialog#info-notepad");
    if (modal && modal.open) modal.close();
  });
  await page.waitForTimeout(200);
}

test.describe("Indentation settings (2/4/8 spaces)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await waitForAppReady(page);
  });

  for (const size of [2, 4, 8]) {
    test(`Tab inserts ${size} spaces when indentation is set to ${size}`, async ({ page }) => {
      await setIndentation(page, size);

      const editor = page.locator(".ProseMirror").last();
      await editor.click();
      await page.keyboard.press("Tab");

      const text = await getEditorText(page);
      const leading = (text.match(/^ */) || [""])[0].length;
      expect(leading).toBe(size);
    });
  }

  test("Shift+Tab removes the configured number of leading spaces", async ({ page }) => {
    await setIndentation(page, 2);

    await typeInEditor(page, "    indented");
    await page.keyboard.press("Home");
    const beforeUrl = page.url();

    await page.keyboard.press("Shift+Tab");

    const text = await getEditorText(page);
    const leading = (text.match(/^ */) || [""])[0].length;
    expect(leading).toBe(2);
    expect(page.url()).toBe(beforeUrl);
  });
});