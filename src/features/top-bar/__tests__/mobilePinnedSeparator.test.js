// src/features/top-bar/__tests__/mobilePinnedSeparator.test.js
// Milestone 0.5.9 — Mobile list mode: the pinned/unpinned boundary rule.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  MobilePinnedSeparator,
  PINNED_SEPARATOR_CLASS,
  PINNED_SEPARATOR_SELECTOR,
  removePinnedSeparators,
  shouldShowPinnedSeparator,
  syncPinnedSeparator,
} from "../mobilePinnedSeparator.js";

function installMatchMedia(matches) {
  const media = {
    matches,
    media: "",
    listeners: new Set(),
    addEventListener(type, callback) {
      if (type === "change") this.listeners.add(callback);
    },
    removeEventListener(type, callback) {
      this.listeners.delete(callback);
    },
    setMatches(value) {
      this.matches = value;
      [...this.listeners].forEach((callback) => callback({ matches: value }));
    },
  };
  window.matchMedia = vi.fn(() => media);
  return media;
}

function addRow(list, { pinned = false, name = "Note" } = {}) {
  const row = document.createElement("div");
  row.className = pinned ? "tab-list__item pinned" : "tab-list__item";
  row.innerHTML = `<input type="radio" name="body-tab" id="body-tab-${list.children.length}"><label><span>${name}</span></label>`;
  list.appendChild(row);
  return row;
}

function mountList(rows) {
  document.body.innerHTML = `<div class="tab-list"></div>`;
  const list = document.querySelector(".tab-list");
  rows.forEach((row) => addRow(list, row));
  return list;
}

function separatorCount() {
  return document.querySelectorAll(PINNED_SEPARATOR_SELECTOR).length;
}

describe("syncPinnedSeparator — the <hr> boundary between pinned and unpinned rows", () => {
  it("inserts exactly one separator between the pinned block and the rest", () => {
    const list = mountList([{ pinned: true, name: "Pinned A" }, { name: "B" }, { name: "C" }]);

    const separator = syncPinnedSeparator(list);

    expect(separator).toBeInstanceOf(HTMLHRElement);
    expect(separator.classList.contains(PINNED_SEPARATOR_CLASS)).toBe(true);
    expect(separator.getAttribute("aria-hidden")).toBe("true");
    expect(separatorCount()).toBe(1);

    // It sits immediately after the pinned row and before the first unpinned one
    const children = [...list.children].map((node) => node.className);
    expect(children[0]).toContain("tab-list__item");
    expect(children[1]).toContain(PINNED_SEPARATOR_CLASS);
    expect(children[2]).toContain("tab-list__item");
  });

  it("is idempotent — re-syncing never accumulates separators", () => {
    const list = mountList([{ pinned: true }, { name: "B" }]);

    syncPinnedSeparator(list);
    syncPinnedSeparator(list);
    syncPinnedSeparator(list);

    expect(separatorCount()).toBe(1);
  });

  it("adds nothing when every row is pinned", () => {
    const list = mountList([{ pinned: true }, { pinned: true, name: "B" }]);

    expect(syncPinnedSeparator(list)).toBeNull();
    expect(separatorCount()).toBe(0);
  });

  it("adds nothing when no row is pinned", () => {
    const list = mountList([{ name: "A" }, { name: "B" }]);

    expect(syncPinnedSeparator(list)).toBeNull();
    expect(separatorCount()).toBe(0);
  });

  it("removes a stale separator when the last pinned row is unpinned", () => {
    const list = mountList([{ pinned: true }, { name: "B" }]);
    syncPinnedSeparator(list);

    list.firstElementChild.classList.remove("pinned");
    syncPinnedSeparator(list);

    expect(separatorCount()).toBe(0);
  });

  it("removePinnedSeparators reports how many nodes it removed", () => {
    const list = mountList([{ pinned: true }, { name: "B" }]);
    syncPinnedSeparator(list);

    expect(removePinnedSeparators(list)).toBe(1);
    expect(separatorCount()).toBe(0);
  });
});

describe("shouldShowPinnedSeparator — pure predicate", () => {
  const pinned = () => ({ classList: { contains: (c) => c === "pinned" } });
  const normal = () => ({ classList: { contains: () => false } });

  it("requires at least one pinned and at least one unpinned row", () => {
    expect(shouldShowPinnedSeparator([pinned(), normal()])).toBe(true);
    expect(shouldShowPinnedSeparator([pinned(), pinned()])).toBe(false);
    expect(shouldShowPinnedSeparator([normal(), normal()])).toBe(false);
    expect(shouldShowPinnedSeparator([])).toBe(false);
    expect(shouldShowPinnedSeparator(null)).toBe(false);
  });
});

describe("MobilePinnedSeparator — mobile-only lifecycle", () => {
  let controller;
  let media;

  beforeEach(() => {
    document.body.innerHTML = "";
    media = installMatchMedia(true);
    mountList([{ pinned: true }, { name: "B" }]);
    controller = new MobilePinnedSeparator({ debug: false });
  });

  afterEach(() => {
    controller?.destroy();
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("renders the separator on boot inside the mobile band", async () => {
    await controller.init();

    expect(separatorCount()).toBe(1);
  });

  it("keeps the separator current when a pin toggle changes the pinned set", async () => {
    const list = document.querySelector(".tab-list");
    // Real markup: the toggle button lives inside the row label
    list.querySelectorAll(".tab-list__item").forEach((row) => {
      row.insertAdjacentHTML("beforeend", '<button class="pin-tab"></button>');
    });
    await controller.init();
    expect(separatorCount()).toBe(1);

    // Unpin the only pinned row, then let the delegated pin toggle run
    list.firstElementChild.classList.remove("pinned");
    list.querySelector(".pin-tab").dispatchEvent(new MouseEvent("click", { bubbles: true }));

    expect(separatorCount()).toBe(0);
  });

  it("removes the separator when the viewport crosses into desktop", async () => {
    await controller.init();
    expect(separatorCount()).toBe(1);

    media.setMatches(false);

    expect(separatorCount()).toBe(0);
  });

  it("restores the separator when the viewport returns to mobile", async () => {
    await controller.init();
    media.setMatches(false);
    media.setMatches(true);

    expect(separatorCount()).toBe(1);
  });

  it("strips everything on destroy", async () => {
    await controller.init();
    controller.destroy();

    expect(separatorCount()).toBe(0);
  });

  it("is a no-op when the tab list is absent", async () => {
    document.body.innerHTML = "";
    const orphan = new MobilePinnedSeparator({ debug: false });

    await expect(orphan.init()).resolves.toBe(orphan);
    expect(orphan.tabList).toBeNull();
    orphan.destroy();
  });
});
