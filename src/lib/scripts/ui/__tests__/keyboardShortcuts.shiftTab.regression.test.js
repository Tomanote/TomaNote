import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { KeyboardShortcuts } from "../keyboardShortcuts.js";

function makeView(leadingSpaces = 4, indentSizeStorage = null) {
  const tr = { delete: vi.fn().mockReturnThis() };
  const $from = { goBlockStart: vi.fn(), start: () => 1 };
  const state = {
    selection: { from: 1 + leadingSpaces, $from },
    doc: { textBetween: () => " ".repeat(leadingSpaces) + "indented" },
    tr,
  };
  return { state, dispatch: vi.fn(), tr };
}

describe("Shift+Tab regression (milestone-0.5.10.1)", () => {
  let ks;
  let view;
  let preventDefault;

  beforeEach(async () => {
    localStorage.removeItem("indentationSize");

    view = makeView(4);
    const tabEl = { dataset: { format: "text" } };
    const radio = { checked: true, closest: vi.fn().mockReturnValue(tabEl) };

    preventDefault = vi.fn();

    vi.stubGlobal("window", {
      matchMedia: vi.fn().mockReturnValue({ matches: true }),
      tabManager: { createTab: vi.fn(), saveTabs: vi.fn(), pinTab: vi.fn(), unpinTab: vi.fn(), deleteTabElement: vi.fn() },
      commandPalette: { toggle: vi.fn(), isOpen: false },
      milkdownEditor: { getEditorView: vi.fn().mockReturnValue(view) },
      editorSettings: { applyWidth: vi.fn() },
      keyboardShortcutsHelp: { toggle: vi.fn() },
      saveIndicator: { trigger: vi.fn(), show: vi.fn() },
    });

    const getElementById = vi.fn((id) => {
      if (id === "commandPalette") return { hasAttribute: vi.fn(() => false), showModal: vi.fn() };
      if (id === "info-notepad") return { hasAttribute: vi.fn(() => false), showModal: vi.fn(), close: vi.fn() };
      return null;
    });
    const querySelector = vi.fn((sel) => {
      if (sel === '.tab-list input[type="radio"]:checked') return radio;
      if (sel === 'label[contenteditable="true"]') return null;
      if (sel === "dialog#info-notepad") return { hasAttribute: vi.fn(() => false) };
      return null;
    });
    const querySelectorAll = vi.fn(() => []);

    Object.assign(document, {
      getElementById,
      querySelector,
      querySelectorAll,
      dispatchEvent: vi.fn(),
      hasFocus: () => true,
    });

    ks = new KeyboardShortcuts({ debug: false });
    await ks.init();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.removeItem("indentationSize");
  });

  it("prevents default and outdents by the configured (default 4) size", () => {
    const ev = { key: "Tab", shiftKey: true, ctrlKey: false, altKey: false, metaKey: false, location: 0, preventDefault };
    ks.handleKeydown(ev);
    expect(preventDefault).toHaveBeenCalled();
    expect(view.tr.delete).toHaveBeenCalledWith(1, 5);
    expect(view.dispatch).toHaveBeenCalledWith(view.tr);
  });

  it("outdents by 2 when configured", () => {
    localStorage.setItem("indentationSize", "2");
    // re-run with storage set; ks already init reads at call time
    const ev = { key: "Tab", shiftKey: true, ctrlKey: false, altKey: false, metaKey: false, location: 0, preventDefault };
    ks.handleKeydown(ev);
    expect(view.tr.delete).toHaveBeenCalledWith(1, 3);
  });
});
