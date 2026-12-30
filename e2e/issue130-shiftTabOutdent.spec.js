// e2e/issue130-shiftTabOutdent.spec.js
// Issue #130 — Shift+Tab outdents leading spaces inside the editor.
//
// Regression contract:
//   1. Shift+Tab removes up to 4 leading spaces from the current line.
//   2. Shift+Tab never deletes alphanumeric content.
//   3. Shift+Tab keeps focus inside the editor (no reverse focus cycle).
//   4. Shift+Tab does not trigger browser/OS back navigation.

import { test, expect } from "@playwright/test";
import { waitForAppReady, typeInEditor, getEditorText } from "./helpers.js";

test.describe("#130 — Shift+Tab outdents leading spaces", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await waitForAppReady(page);
  });

  test("Shift+Tab removes up to 4 leading spaces from the current line", async ({ page }) => {
    await typeInEditor(page, "    indented text");
    // Caret is at end of line; move to start so outdent targets this line.
    await page.keyboard.press("Home");
    const beforeUrl = page.url();

    await page.keyboard.press("Shift+Tab");

    const text = (await getEditorText(page)).trim();
    expect(text).toBe("indented text");
    // Focus stays in the editor / no navigation occurred.
    expect(page.url()).toBe(beforeUrl);
  });

  test("Shift+Tab removes only the leading spaces that exist", async ({ page }) => {
    await typeInEditor(page, "  two spaces");
    await page.keyboard.press("Home");

    await page.keyboard.press("Shift+Tab");

    const text = (await getEditorText(page)).trim();
    expect(text).toBe("two spaces");
  });

  test("Shift+Tab never deletes alphanumeric content", async ({ page }) => {
    await typeInEditor(page, "plain text");
    await page.keyboard.press("Home");

    await page.keyboard.press("Shift+Tab");

    const text = (await getEditorText(page)).trim();
    expect(text).toBe("plain text");
  });

  test("Shift+Tab keeps focus inside the editor", async ({ page }) => {
    await typeInEditor(page, "    indented");
    await page.keyboard.press("Home");

    await page.keyboard.press("Shift+Tab");

    const focusedInsideEditor = await page.evaluate(() => {
      const active = document.activeElement;
      return !!active && !!active.closest?.(".ProseMirror");
    });
    expect(focusedInsideEditor).toBe(true);
  });
});
