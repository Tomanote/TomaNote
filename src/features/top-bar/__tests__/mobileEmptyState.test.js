// src/features/top-bar/__tests__/mobileEmptyState.test.js
// Milestone 0.5.9 — Mobile list mode: the welcome art must yield to the notes.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  EMPTY_STATE_HIDDEN_ATTR,
  MobileEmptyState,
  countNotes,
  shouldHideEmptyState,
} from "../mobileEmptyState.js";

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

function mountWorkspace({ notes = 0 } = {}) {
  document.body.innerHTML = `
    <main>
      <div id="tn-empty-state" class="h-auto flex items-center justify-center"></div>
      <div class="tab-list"></div>
    </main>
  `;
  const list = document.querySelector(".tab-list");
  for (let index = 0; index < notes; index += 1) {
    const row = document.createElement("div");
    row.className = "tab-list__item";
    row.innerHTML = `<input type="radio" name="body-tab" id="body-tab-${index}">`;
    list.appendChild(row);
  }
  return list;
}

function addNote() {
  const row = document.createElement("div");
  row.className = "tab-list__item";
  document.querySelector(".tab-list").appendChild(row);
  return row;
}

function isHidden() {
  const root = document.getElementById("tn-empty-state");
  return root.style.getPropertyValue("display") === "none";
}

describe("shouldHideEmptyState — pure predicate", () => {
  it("hides only on mobile, and only once at least one note exists", () => {
    expect(shouldHideEmptyState({ isMobile: true, noteCount: 1 })).toBe(true);
    expect(shouldHideEmptyState({ isMobile: true, noteCount: 3 })).toBe(true);
    expect(shouldHideEmptyState({ isMobile: true, noteCount: 0 })).toBe(false);
    expect(shouldHideEmptyState({ isMobile: false, noteCount: 5 })).toBe(false);
    expect(shouldHideEmptyState({ isMobile: false, noteCount: 0 })).toBe(false);
  });

  it("defaults to visible when the input is incomplete", () => {
    expect(shouldHideEmptyState({})).toBe(false);
    expect(shouldHideEmptyState(undefined)).toBe(false);
  });
});

describe("countNotes", () => {
  it("counts the rows currently in the tab list", () => {
    const list = mountWorkspace({ notes: 2 });

    expect(countNotes(list)).toBe(2);
    expect(countNotes(null)).toBe(0);
  });
});

describe("MobileEmptyState — hide/show lifecycle", () => {
  let controller;
  let media;

  beforeEach(() => {
    document.body.innerHTML = "";
    media = installMatchMedia(true);
    controller = new MobileEmptyState({ debug: false });
  });

  afterEach(() => {
    controller?.destroy();
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("keeps the welcome art on an empty mobile session", async () => {
    mountWorkspace({ notes: 0 });

    await controller.init();

    expect(isHidden()).toBe(false);
    expect(document.getElementById("tn-empty-state").hasAttribute(EMPTY_STATE_HIDDEN_ATTR)).toBe(false);
  });

  it("hides the welcome art as soon as one note exists", async () => {
    mountWorkspace({ notes: 1 });

    await controller.init();

    expect(isHidden()).toBe(true);
    expect(document.getElementById("tn-empty-state").getAttribute(EMPTY_STATE_HIDDEN_ATTR)).toBe("hidden");
  });

  it("reacts to a note being created after boot", async () => {
    mountWorkspace({ notes: 0 });
    await controller.init();
    expect(isHidden()).toBe(false);

    addNote();
    document.dispatchEvent(new CustomEvent("tabsChanged"));

    expect(isHidden()).toBe(true);
  });

  it("brings the welcome art back when the last note is deleted", async () => {
    const list = mountWorkspace({ notes: 2 });
    await controller.init();
    expect(isHidden()).toBe(true);

    list.querySelectorAll(".tab-list__item").forEach((row) => row.remove());
    document.dispatchEvent(new CustomEvent("tabsChanged"));

    expect(isHidden()).toBe(false);
  });

  it("never hides the art on desktop, even with notes", async () => {
    media.setMatches(false);
    mountWorkspace({ notes: 4 });

    await controller.init();

    expect(isHidden()).toBe(false);
  });

  it("restores the art when the viewport crosses into desktop", async () => {
    mountWorkspace({ notes: 2 });
    await controller.init();
    expect(isHidden()).toBe(true);

    media.setMatches(false);

    expect(isHidden()).toBe(false);
  });

  it("hands the art back untouched on destroy", async () => {
    mountWorkspace({ notes: 2 });
    await controller.init();
    expect(isHidden()).toBe(true);

    controller.destroy();

    expect(isHidden()).toBe(false);
  });

  it("is a no-op when the empty state is not mounted", async () => {
    document.body.innerHTML = `<div class="tab-list"></div>`;
    const orphan = new MobileEmptyState({ debug: false });

    await expect(orphan.init()).resolves.toBe(orphan);
    expect(orphan.root).toBeNull();
    expect(orphan.refresh()).toBe(false);
    orphan.destroy();
  });
});
