// e2e/milestone059-mobileListMode.spec.js
// Milestone 0.5.9 — Mobile List mode end-to-end contract.
//
// Locks down the polish this release ships on top of the 0.5.9.1 beta:
//   1. Pinned notes read as full rows with their title, the native star and a
//      rule separating them from the unpinned notes (no desktop star sliver).
//   2. The welcome art yields as soon as a note exists and returns with the
//      last note deleted.
//   3. The writing surface spans the workspace without sliding under the
//      floating bottom bar.
//   4. The immersive back control keeps the list intact: the note keeps its
//      row and its content reaches localStorage.
//   5. The List/Grid toggles stay beta-gated: hidden, inert and unchecked —
//      grid mode is NOT part of 0.5.9.

import { test, expect } from "@playwright/test";
import { waitForAppReady, clearLocalStorage, getStoredTabs } from "./helpers.js";

const MOBILE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 800 };

const SEARCH_INPUT = '.tn-searchMobile__header .tn-container__searchBar input[type="text"]';

async function closeActiveNote(page) {
  await page.evaluate(() => {
    const active = document.querySelector('.tab-list input[type="radio"]:checked');
    if (active) active.checked = false;
    document.dispatchEvent(new CustomEvent("tabsChanged"));
  });
}

async function seedNotes(page) {
  await page.evaluate(() => {
    window.tabManager.createTab("Alpha groceries", "milk and bread");
    window.tabManager.createTab("Beta travel", "caribbean beach");
  });
}

async function bootMobile(page) {
  await page.setViewportSize(MOBILE);
  await page.goto("/");
  await clearLocalStorage(page);
  await page.reload();
  await waitForAppReady(page);
}

test.describe("0.5.9 — pinned notes in mobile list mode", () => {
  test.beforeEach(async ({ page }) => {
    await bootMobile(page);
    await seedNotes(page);
    await closeActiveNote(page);
  });

  test("a pinned note keeps its title, wears the native star and sits above a rule", async ({ page }) => {
    const firstRow = page.locator(".tab-list__item").first();
    await firstRow.locator(".pin-tab").click();

    await expect
      .poll(() => firstRow.evaluate((el) => el.classList.contains("pinned")))
      .toBe(true);

    // 1. The title is readable — mobile never inherits the desktop sliver
    const title = firstRow.locator("label span").first();
    const titleColor = await title.evaluate((el) => getComputedStyle(el).color);
    expect(titleColor).not.toMatch(/rgba\(0,\s*0,\s*0,\s*0\)|transparent/);
    await expect(title).toBeVisible();

    // 2. The TomaNote star is still there, in the native orange accent
    const star = firstRow.locator(".tn-pinned-star");
    await expect(star).toBeVisible();
    const fill = await star.evaluate((el) => getComputedStyle(el).fill);
    expect(fill).toMatch(/255,\s*165,\s*0/);

    // 3. The row is a full-width row, not the 40px desktop sliver
    const labelBox = await firstRow.locator("label").boundingBox();
    expect(labelBox.width).toBeGreaterThan(MOBILE.width * 0.5);

    // 4. A rule separates the pinned block from the unpinned notes
    const separator = page.locator(".tn-pinned-separator");
    await expect(separator).toHaveCount(1);
    await expect(separator).toBeVisible();

    const order = await page.evaluate(() => {
      const list = document.querySelector(".tab-list");
      return [...list.children].map((node) =>
        node.classList.contains("tn-pinned-separator")
          ? "separator"
          : node.classList.contains("pinned")
            ? "pinned"
            : node.classList.contains("tab-list__item")
              ? "row"
              : "other"
      );
    });

    const firstRowIndex = order.indexOf("pinned");
    const separatorIndex = order.indexOf("separator");
    const firstUnpinnedIndex = order.indexOf("row");
    expect(firstRowIndex).toBe(0);
    expect(separatorIndex).toBeGreaterThan(firstRowIndex);
    expect(separatorIndex).toBeLessThan(firstUnpinnedIndex);
  });

  test("unpinning the last pinned note removes the rule", async ({ page }) => {
    const firstRow = page.locator(".tab-list__item").first();
    await firstRow.locator(".pin-tab").click();
    await expect(page.locator(".tn-pinned-separator")).toHaveCount(1);

    await firstRow.locator(".pin-tab").click();

    await expect(page.locator(".tn-pinned-separator")).toHaveCount(0);
  });
});

test.describe("0.5.9 — mobile welcome art", () => {
  test("is hidden once a note exists", async ({ page }) => {
    await bootMobile(page);
    await seedNotes(page);
    await closeActiveNote(page);

    await expect(page.locator("#tn-empty-state")).toBeHidden();
  });

  test("is visible again when the list is emptied", async ({ page }) => {
    await bootMobile(page);
    await seedNotes(page);
    await closeActiveNote(page);
    await expect(page.locator("#tn-empty-state")).toBeHidden();

    await page.evaluate(() => {
      document.querySelectorAll(".tab-list__item").forEach((row) => row.remove());
      document.dispatchEvent(new CustomEvent("tabsChanged"));
    });

    await expect(page.locator("#tn-empty-state")).toBeVisible();
  });

  test("is never hidden on desktop", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto("/");
    await waitForAppReady(page);

    await expect(page.locator("#tn-empty-state")).toBeVisible();
    await expect(page.locator("#tn-empty-state")).not.toHaveAttribute("data-tn-empty-state", "hidden");
  });
});

test.describe("0.5.9 — mobile writing surface geometry", () => {
  test("the editor stops above the floating bottom bar and fills the workspace", async ({ page }) => {
    await bootMobile(page);
    await page.waitForTimeout(400);

    const geometry = await page.evaluate(() => {
      const pane = document.querySelector(".tab-list__item--content");
      const bar = document.getElementById("bottom-bar");
      const paneRect = pane.getBoundingClientRect();
      const barRect = bar.getBoundingClientRect();
      return {
        paneTop: Math.round(paneRect.top),
        paneBottom: Math.round(paneRect.bottom),
        paneHeight: Math.round(paneRect.height),
        barTop: Math.round(barRect.top),
        viewportHeight: window.innerHeight,
      };
    });

    // Nothing slides under the bar (1px tolerance for sub-pixel rounding)
    expect(geometry.paneBottom).toBeLessThanOrEqual(geometry.barTop + 1);

    // ...and the surface actually reaches the bar instead of stopping short:
    // the old `--content-height + 15px` left a 29px dead strip above it.
    const deadStrip = geometry.barTop - geometry.paneBottom;
    expect(deadStrip).toBeGreaterThanOrEqual(0);
    expect(deadStrip).toBeLessThanOrEqual(12);

    // The surface still fills most of the workspace
    expect(geometry.paneTop).toBeLessThanOrEqual(20);
    expect(geometry.paneHeight).toBeGreaterThan(geometry.barTop - geometry.paneTop - 40);
  });

  test("desktop keeps its own editor height", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto("/");
    await waitForAppReady(page);
    await page.waitForTimeout(300);

    const height = await page.evaluate(() => {
      const pane = document.querySelector(".tab-list__item--content");
      return Math.round(pane.getBoundingClientRect().height);
    });

    // 93dvh of 800 — the desktop rule must be untouched by the mobile fix
    expect(height).toBeGreaterThan(DESKTOP.height * 0.8);
    expect(height).toBeLessThan(DESKTOP.height);
  });
});

test.describe("0.5.9 — immersive back control keeps the list", () => {
  test("going back preserves every row and flushes the edited content", async ({ page }) => {
    await bootMobile(page);
    await seedNotes(page);
    await closeActiveNote(page);

    const rowsBefore = await page.locator(".tab-list__item").count();
    expect(rowsBefore).toBeGreaterThanOrEqual(3);

    await page.locator(".tab-list__item label").first().click();
    await expect(page.locator("[data-tn-back]")).toBeVisible();

    const editor = page.locator(".ProseMirror").last();
    await editor.click();
    await page.keyboard.type("flush me to storage", { delay: 10 });

    await page.locator("[data-tn-back]").click();

    // The list is intact — no reload, no removed row
    await expect(page.locator(".tab-list__item")).toHaveCount(rowsBefore);
    await expect(page.locator('.tab-list input[type="radio"]:checked')).toHaveCount(0);
    await expect(page.locator("[data-tn-back]")).toHaveCount(0);

    const stored = await getStoredTabs(page);
    expect(JSON.stringify(stored)).toContain("flush me to storage");
  });
});

test.describe("0.5.9 — grid stays gated behind the beta gate", () => {
  test("List/Grid toggles are hidden, inert and unchecked on mobile", async ({ page }) => {
    await bootMobile(page);
    await page.waitForTimeout(300);

    await expect(page.locator(SEARCH_INPUT)).toBeVisible();
    await expect(page.locator(".tn-searchMobile__header .tn-container__buttons")).toBeHidden();

    const gate = await page
      .locator('.tn-container__buttons input[type="checkbox"]')
      .evaluateAll((els) =>
        els.map((el) => ({
          id: el.id,
          disabled: el.disabled,
          checked: el.checked,
          tabIndex: el.tabIndex,
          betaGated: el.getAttribute("data-tn-beta-gated"),
        }))
      );

    expect(gate.length).toBe(2);
    for (const box of gate) {
      expect(["tn-MobileList", "tn-MobileGrid"]).toContain(box.id);
      expect(box.disabled).toBe(true);
      expect(box.checked).toBe(false);
      expect(box.tabIndex).toBe(-1);
      expect(box.betaGated).toBe("checkbox-toggle");
    }

    // No grid layout leaks into the list
    const listClass = await page.locator(".tab-list").evaluate((el) => el.className);
    expect(listClass).not.toContain("tn-view-grid");
  });
});
