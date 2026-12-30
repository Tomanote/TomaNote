// e2e/critical-user-journeys.spec.js
// Critical User Journeys (CUJ) — essential TomaNote flows, end to end, in a
// real browser. Run against the production build in CI:
//
//   npm run build
//   npm run preview -- --host 127.0.0.1 --port 4322
//   E2E_BASE_URL=http://127.0.0.1:4322 npx playwright test e2e/critical-user-journeys.spec.js
//
// Covered: Milkdown mounts and accepts typing, create/open/edit/delete notes,
// save and recover content, switch tabs, pin/unpin, reload persistence.
// Import/export is not implemented yet in TomaNote (roadmap: Pending), so it
// is intentionally not covered here until the feature ships.

import { test, expect } from "@playwright/test";
import {
  waitForAppReady,
  createNewTab,
  typeInEditor,
  getEditorText,
  getStoredTabs,
  getTabCount,
  waitForAutoSave,
} from "./helpers.js";

/** Collect uncaught browser errors so a broken production bundle fails loudly. */
function trackPageErrors(page) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

/** Seed notes in localStorage before the app boots (simulates returning user). */
async function seedNotes(page, tabs) {
  await page.addInitScript((data) => {
    localStorage.setItem("tabsData", JSON.stringify(data));
  }, tabs);
}

test.describe("CUJ — Milkdown mounts and accepts typing", () => {
  test("production build boots, mounts ProseMirror and accepts text without page errors", async ({ page }) => {
    const errors = trackPageErrors(page);

    await page.goto("/");
    await waitForAppReady(page);

    const editor = page.locator(".ProseMirror").last();
    await expect(editor).toBeVisible();

    await typeInEditor(page, "Hello from a real browser");
    expect(await getEditorText(page)).toContain("Hello from a real browser");

    // Basic formatting works through the real editor path.
    await editor.click();
    await page.keyboard.press("Control+A");
    await page.keyboard.press("Control+B");
    expect(await editor.locator("strong").count()).toBeGreaterThanOrEqual(1);

    // No runtime exception from the bundled JS (the failure mode that shipped
    // in the dependency bump that motivated this suite).
    expect(errors).toEqual([]);
  });
});

test.describe("CUJ — Returning user: existing notes appear and open", () => {
  test("notes already stored in localStorage are listed, open and are editable", async ({ page }) => {
    const errors = trackPageErrors(page);

    await seedNotes(page, [
      { id: "body-tab-1", name: "Nota uno", content: "Contenido uno", format: "markdown", isPinned: false, emoji: null, updatedAt: 3000 },
      { id: "body-tab-2", name: "Nota dos", content: "Contenido dos", format: "markdown", isPinned: false, emoji: null, updatedAt: 2000 },
      { id: "body-tab-3", name: "Nota tres", content: "Contenido tres", format: "markdown", isPinned: false, emoji: null, updatedAt: 1000 },
    ]);

    await page.goto("/");
    await waitForAppReady(page);

    // All three notes must render — never a blank app with data still stored.
    await expect(page.locator(".tab-list__item")).toHaveCount(3);

    // Open the second note and edit it.
    await page.locator(".tab-list__item label", { hasText: "Nota dos" }).click();
    await page.waitForTimeout(500);
    await expect(page.locator(".ProseMirror").last()).toContainText("Contenido dos");

    await typeInEditor(page, " editada");
    await waitForAutoSave(page);

    const stored = await getStoredTabs(page);
    expect(JSON.stringify(stored)).toContain("Contenido dos editada");
    expect(errors).toEqual([]);
  });
});

test.describe("CUJ — Create, edit, save and recover a note", () => {
  test("a newly created note can be written, saved and recovered after reload", async ({ page }) => {
    await page.goto("/");
    await waitForAppReady(page);

    await typeInEditor(page, "Journey persistence proof");
    await waitForAutoSave(page);

    const saved = await getStoredTabs(page);
    expect(JSON.stringify(saved)).toContain("Journey persistence proof");

    await page.goto("about:blank");
    await page.goto("/");
    await waitForAppReady(page);

    expect(await getEditorText(page)).toContain("Journey persistence proof");
  });
});

test.describe("CUJ — Switch between notes", () => {
  test("content is kept when switching tabs back and forth", async ({ page }) => {
    await page.goto("/");
    await waitForAppReady(page);

    await typeInEditor(page, "First note body");
    await waitForAutoSave(page);

    await createNewTab(page);
    await typeInEditor(page, "Second note body");
    await waitForAutoSave(page);

    expect(await getTabCount(page)).toBeGreaterThanOrEqual(2);

    await page.locator(".tab-list__item label").first().click();
    await page.waitForTimeout(600);
    expect(await getEditorText(page)).toContain("First note body");

    await page.locator(".tab-list__item label").nth(1).click();
    await page.waitForTimeout(600);
    expect(await getEditorText(page)).toContain("Second note body");
  });
});

test.describe("CUJ — Pin and unpin a note", () => {
  test("pin state toggles from the context menu, persists across reload and can be undone", async ({ page }) => {
    await page.goto("/");
    await waitForAppReady(page);

    const firstTab = page.locator(".tab-list__item").first();
    const firstLabel = page.locator(".tab-list__item label").first();

    // Pin via right-click context menu.
    await firstLabel.click({ button: "right" });
    const menu = page.locator("#context-menu");
    await expect(menu).toBeVisible();
    await menu.locator('.context-menu__item[data-action="pin-tab"]').click();

    await expect.poll(() => firstTab.evaluate((el) => el.classList.contains("pinned"))).toBe(true);

    // Persists across reload.
    await page.goto("about:blank");
    await page.goto("/");
    await waitForAppReady(page);
    await expect.poll(() => page.locator(".tab-list__item").first().evaluate((el) => el.classList.contains("pinned"))).toBe(true);

    // Unpin through the same menu.
    await page.locator(".tab-list__item label").first().click({ button: "right" });
    await expect(page.locator("#context-menu")).toBeVisible();
    await page.locator('#context-menu .context-menu__item[data-action="pin-tab"]').click();
    await expect.poll(() => page.locator(".tab-list__item").first().evaluate((el) => el.classList.contains("pinned"))).toBe(false);
  });
});

test.describe("CUJ — Delete a note", () => {
  test("deleting the active note asks for confirmation, removes it and persists", async ({ page }) => {
    await page.goto("/");
    await waitForAppReady(page);

    // Two notes so a note remains after deletion.
    await typeInEditor(page, "Keep me");
    await waitForAutoSave(page);
    await createNewTab(page);
    await typeInEditor(page, "Delete me");
    await waitForAutoSave(page);
    expect(await getTabCount(page)).toBe(2);

    // Open the Tab submenu in the floating nav and delete the active tab.
    await page.locator('label[for="tn-open-options__tab"]').click();
    await page.waitForTimeout(400);
    await page.locator('#tn-navbar__tab button[data-floating-action="delete-tab"]').click();

    // Confirmation dialog.
    const dialog = page.locator("#closeTabConfirmation");
    await expect(dialog).toBeVisible();
    await dialog.locator('[data-action="delete"]').click();

    await expect.poll(() => getTabCount(page)).toBe(1);

    const stored = await getStoredTabs(page);
    expect(stored).toHaveLength(1);
    expect(JSON.stringify(stored)).not.toContain("Delete me");
    expect(JSON.stringify(stored)).toContain("Keep me");
  });
});
