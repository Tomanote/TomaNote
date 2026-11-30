// e2e/issue128-listBackspace.spec.js
// Issue #128 — Backspace at offset 0 of a populated list item must never lift
// the node out of its bullet_list.
//
// Regression contract:
//   1. The list wrapper and every list item survive Backspace at position 0.
//   2. The characters are untouched (the guard swallows the stroke instead of
//      deleting through the list_item boundary).
//   3. The list is not rewritten into a top-level paragraph.
//   4. Backspace keeps deleting normally once the caret is past offset 0, so
//      the guard cannot eat everyday keystrokes.

import { test, expect } from "@playwright/test";
import { waitForAppReady, clearLocalStorage } from "./helpers.js";

/**
 * Seeds a note whose first list item starts with a manual hyphen and opens it.
 * The markdown parser may build `* - text` as a nested list, so the assertions
 * stay shape-agnostic and compare the DOM before/after instead.
 */
async function bootWithListNote(page) {
  await page.goto("/");
  await clearLocalStorage(page);
  await page.reload();
  await waitForAppReady(page);

  await page.evaluate(() => {
    window.tabManager.createTab("Issue 128", "* - item text");
  });

  const row = page.locator(".tab-list__item", { hasText: "Issue 128" }).first();
  await row.locator("label").first().click();

  const editor = row.locator(".ProseMirror");
  await expect(editor).toBeVisible();
  await expect(editor.locator("li")).not.toHaveCount(0);

  const items = editor.locator("li");
  return { editor, items, before: await items.count() };
}

test.describe("#128 — Backspace at offset 0 keeps the list node", () => {
  test("a populated `* -` item survives Backspace at the start of the line", async ({ page }) => {
    const { editor, items, before } = await bootWithListNote(page);

    // Caret must land in the paragraph that holds the text, not in an empty
    // wrapper paragraph (an empty item is allowed to lift by design).
    const target = editor.locator("li p").last();
    const beforeText = (await target.innerText()).trim();
    expect(beforeText.length).toBeGreaterThan(0);

    // Put the caret at offset 0 of the first textblock that HAS text, so the
    // stroke cannot land in an empty wrapper paragraph (those may lift).
    const placed = await page.evaluate(() => {
      const entries = window.milkdownEditor?.editors;
      const entry = entries ? [...entries.values()].pop() : null;
      const view = entry?.view;
      if (!view) return null;
      let pos = null;
      view.state.doc.descendants((node, p) => {
        if (pos === null && node.isTextblock && node.textContent.trim().length > 0) pos = p + 1;
      });
      if (pos === null) return null;
      const Selection = view.state.selection.constructor;
      view.dispatch(view.state.tr.setSelection(Selection.near(view.state.doc.resolve(pos))));
      view.focus();
      return pos;
    });
    expect(placed).not.toBeNull();

    await page.keyboard.press("Backspace");

    // 1. Wrapper and children intact
    await expect(editor.locator("ul")).not.toHaveCount(0);
    await expect(items).toHaveCount(before);

    // 3. No paragraph replaced the list
    await expect(editor.locator(":scope > p")).toHaveCount(0);

    // 2. Nothing was deleted through the boundary
    expect((await target.innerText()).trim()).toBe(beforeText);
    expect(beforeText.startsWith("-") || beforeText.length > 0).toBe(true);
  });

  test("Backspace still deletes once the caret is past offset 0", async ({ page }) => {
    const { editor, items, before } = await bootWithListNote(page);

    const target = editor.locator("li p").last();
    const beforeText = (await target.innerText()).trim();

    await target.click();
    await page.keyboard.press("End");
    await page.keyboard.press("Backspace");

    await expect(items).toHaveCount(before);
    expect((await target.innerText()).trim()).toBe(beforeText.slice(0, -1));
  });
});
