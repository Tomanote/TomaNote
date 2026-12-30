// e2e/smoke.spec.js
// Post-deploy smoke tests against the live production site.
//
// Run locally:   E2E_BASE_URL=https://tomanote.app npx playwright test e2e/smoke.spec.js
// In CI:         .github/workflows/smoke.yml runs after every successful deploy.
//
// Cache warning: tomanote.app is behind Cloudflare with a 4h HTML cache TTL.
// If a smoke run fails right after a deploy, purge the Cloudflare cache first.

import { test, expect } from "@playwright/test";
import {
  waitForAppReady,
  typeInEditor,
  getEditorText,
  getStoredTabs,
  waitForAutoSave,
} from "./helpers.js";

test.describe("Production smoke — tomanote.app", () => {
  test("loads, mounts the editor, edits, saves and reloads", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.goto("/");
    await waitForAppReady(page);

    // Editor is mounted on the production bundle.
    const editor = page.locator(".ProseMirror").last();
    await expect(editor).toBeVisible();

    // Write and save.
    const proof = `smoke-${Date.now()}`;
    await typeInEditor(page, proof);
    await waitForAutoSave(page);

    const stored = await getStoredTabs(page);
    expect(JSON.stringify(stored)).toContain(proof);

    // Reload and recover the content.
    await page.goto("about:blank");
    await page.goto("/");
    await waitForAppReady(page);
    expect(await getEditorText(page)).toContain(proof);

    // No runtime exception from the deployed bundle.
    expect(errors).toEqual([]);
  });
});
