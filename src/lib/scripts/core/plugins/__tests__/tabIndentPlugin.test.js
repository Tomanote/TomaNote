import { describe, it, expect, vi } from "vitest";
import {
  TAB_INDENT_SPACES,
  insertIndentSpaces,
  outdentSpaces,
  createTabIndentPlugin,
} from "../tabIndentPlugin.js";

function createMockView(from = 3, to = 3) {
  const tr = { insertText: vi.fn().mockReturnThis() };
  const state = { selection: { from, to }, tr };
  return { state, dispatch: vi.fn(), tr };
}

function createTextblockView(text, offset = 0, startPos = 1, selectionOverrides = {}) {
  const tr = { delete: vi.fn().mockReturnThis() };
  const $from = {
    parent: { isTextblock: true, textContent: text },
    start: () => startPos,
  };
  const state = {
    selection: {
      empty: true,
      from: startPos + offset,
      to: startPos + offset,
      $from,
      ...selectionOverrides,
    },
    tr,
  };
  return { state, dispatch: vi.fn(), tr, $from };
}

function pressTab(plugin, view, overrides = {}) {
  const event = {
    key: "Tab",
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    preventDefault: vi.fn(),
    ...overrides,
  };
  const handled = plugin.props.handleKeyDown(view, event);
  return { handled, event };
}

describe("tabIndentPlugin", () => {
  it("inserts exactly 4 spaces at the cursor", () => {
    const { state, dispatch, tr } = createMockView(5, 5);

    expect(insertIndentSpaces(state, dispatch)).toBe(true);
    expect(tr.insertText).toHaveBeenCalledWith("    ", 5, 5);
    expect(dispatch).toHaveBeenCalledWith(tr);
  });

  it("replaces the current selection", () => {
    const { state, dispatch, tr } = createMockView(2, 8);

    insertIndentSpaces(state, dispatch);
    expect(tr.insertText).toHaveBeenCalledWith("    ", 2, 8);
  });

  it("does not dispatch when dispatch is omitted (dry run)", () => {
    const { state, tr } = createMockView(1, 1);

    expect(insertIndentSpaces(state, null)).toBe(true);
    expect(tr.insertText).toHaveBeenCalled();
  });

  it("exposes a 4-space indent constant", () => {
    expect(TAB_INDENT_SPACES).toBe(4);
  });

  it("intercepts Tab, prevents focus leak and inserts spaces", () => {
    const plugin = createTabIndentPlugin();
    const view = createMockView(4, 4);

    const { handled, event } = pressTab(plugin, view);

    expect(handled).toBe(true);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
    expect(view.tr.insertText).toHaveBeenCalledWith("    ", 4, 4);
    expect(view.dispatch).toHaveBeenCalledWith(view.tr);
  });

  it("never inserts spaces on Shift+Tab", () => {
    const plugin = createTabIndentPlugin();
    const view = createTextblockView("    indented", 13, 1);

    pressTab(plugin, view, { shiftKey: true });

    expect(view.tr.insertText).toBeUndefined();
  });

  it.each(["ctrlKey", "metaKey", "altKey"])("ignores Tab combined with %s", (modifier) => {
    const plugin = createTabIndentPlugin();
    const view = createMockView();

    const { handled } = pressTab(plugin, view, { [modifier]: true });

    expect(handled).toBe(false);
    expect(view.tr.insertText).not.toHaveBeenCalled();
  });

  it.each(["Enter", "ArrowDown", "a"])("ignores the %s key", (key) => {
    const plugin = createTabIndentPlugin();
    const view = createMockView();

    const { handled } = pressTab(plugin, view, { key });

    expect(handled).toBe(false);
    expect(view.tr.insertText).not.toHaveBeenCalled();
  });
});

describe("tabIndentPlugin — Shift+Tab outdent (#130)", () => {
  it("removes up to 4 leading spaces from the current line", () => {
    const { state, dispatch, tr } = createTextblockView("    indented line", 17, 1);

    expect(outdentSpaces(state, dispatch)).toBe(true);
    expect(tr.delete).toHaveBeenCalledWith(1, 5);
    expect(dispatch).toHaveBeenCalledWith(tr);
  });

  it("removes only the leading spaces that exist", () => {
    const { state, tr } = createTextblockView("  two spaces", 12, 1);

    expect(outdentSpaces(state, vi.fn())).toBe(true);
    expect(tr.delete).toHaveBeenCalledWith(1, 3);
  });

  it("does nothing when the line has no leading spaces", () => {
    const { state, dispatch, tr } = createTextblockView("plain text", 10, 1);

    expect(outdentSpaces(state, dispatch)).toBe(false);
    expect(tr.delete).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("never deletes alphanumeric content", () => {
    const { state, tr } = createTextblockView("    hello world", 16, 1);

    outdentSpaces(state, vi.fn());

    expect(tr.delete).toHaveBeenCalledWith(1, 5);
  });

  it("leaves a non-empty selection untouched", () => {
    const { state, tr } = createTextblockView("    indented", 17, 1, { empty: false });

    expect(outdentSpaces(state, vi.fn())).toBe(false);
    expect(tr.delete).not.toHaveBeenCalled();
  });

  it("supports dry runs without dispatch", () => {
    const { state, tr } = createTextblockView("    indented", 17, 1);

    expect(outdentSpaces(state, null)).toBe(true);
    expect(tr.delete).toHaveBeenCalledWith(1, 5);
  });

  it("intercepts Shift+Tab, preventing the native reverse focus cycle", () => {
    const plugin = createTabIndentPlugin();
    const view = createTextblockView("    indented", 17, 1);

    const { handled, event } = pressTab(plugin, view, { shiftKey: true });

    expect(handled).toBe(true);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
    expect(view.tr.delete).toHaveBeenCalledWith(1, 5);
    expect(view.dispatch).toHaveBeenCalledWith(view.tr);
  });

  it("still consumes Shift+Tab when there is nothing to outdent", () => {
    const plugin = createTabIndentPlugin();
    const view = createTextblockView("plain text", 10, 1);

    const { handled, event } = pressTab(plugin, view, { shiftKey: true });

    expect(handled).toBe(true);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
    expect(view.tr.delete).not.toHaveBeenCalled();
  });
});

describe("tabIndentPlugin — configurable indent size (milestone 0.5.10.1)", () => {
  it("insertIndentSpaces uses provided size 2", () => {
    const tr = { insertText: vi.fn().mockReturnThis() };
    const state = { selection: { from: 1, to: 1 }, tr };
    expect(insertIndentSpaces(state, vi.fn(), 2)).toBe(true);
    expect(tr.insertText).toHaveBeenCalledWith("  ", 1, 1);
  });

  it("insertIndentSpaces uses provided size 8", () => {
    const tr = { insertText: vi.fn().mockReturnThis() };
    const state = { selection: { from: 1, to: 1 }, tr };
    insertIndentSpaces(state, vi.fn(), 8);
    expect(tr.insertText).toHaveBeenCalledWith("        ", 1, 1);
  });

  it("insertIndentSpaces defaults to 4 when no size provided", () => {
    const tr = { insertText: vi.fn().mockReturnThis() };
    const state = { selection: { from: 1, to: 1 }, tr };
    insertIndentSpaces(state, vi.fn());
    expect(tr.insertText).toHaveBeenCalledWith("    ", 1, 1);
  });

  it("outdentSpaces uses provided size 2", () => {
    const tr = { delete: vi.fn().mockReturnThis() };
    const $from = { parent: { isTextblock: true, textContent: "  indented" }, start: () => 1 };
    const state = { selection: { empty: true, $from }, tr };
    expect(outdentSpaces(state, vi.fn(), 2)).toBe(true);
    expect(tr.delete).toHaveBeenCalledWith(1, 3);
  });

  it("outdentSpaces uses provided size 8 (caps to available)", () => {
    const tr = { delete: vi.fn().mockReturnThis() };
    const $from = { parent: { isTextblock: true, textContent: "        indented" }, start: () => 1 };
    const state = { selection: { empty: true, $from }, tr };
    outdentSpaces(state, vi.fn(), 8);
    expect(tr.delete).toHaveBeenCalledWith(1, 9);
  });

  it("outdentSpaces defaults to 4 when no size provided", () => {
    const tr = { delete: vi.fn().mockReturnThis() };
    const $from = { parent: { isTextblock: true, textContent: "    indented" }, start: () => 1 };
    const state = { selection: { empty: true, $from }, tr };
    outdentSpaces(state, vi.fn());
    expect(tr.delete).toHaveBeenCalledWith(1, 5);
  });

  it("createTabIndentPlugin accepts a numeric indent size", () => {
    const plugin = createTabIndentPlugin(2);
    const tr = { insertText: vi.fn().mockReturnThis(), delete: vi.fn().mockReturnThis() };
    const view = { state: { selection: { from: 1, to: 1 }, tr }, dispatch: vi.fn(), tr };
    const event = { key: "Tab", shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, preventDefault: vi.fn() };
    plugin.props.handleKeyDown(view, event);
    expect(view.tr.insertText).toHaveBeenCalledWith("  ", 1, 1);
  });

  it("createTabIndentPlugin reads dynamic size when none provided", () => {
    vi.stubGlobal("localStorage", {
      getItem: (k) => (k === "indentationSize" ? "8" : null),
      setItem: vi.fn(),
      removeItem: vi.fn(),
      clear: vi.fn(),
    });
    const plugin = createTabIndentPlugin();
    const tr = { insertText: vi.fn().mockReturnThis() };
    const view = { state: { selection: { from: 1, to: 1 }, tr }, dispatch: vi.fn(), tr };
    const event = { key: "Tab", shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, preventDefault: vi.fn() };
    plugin.props.handleKeyDown(view, event);
    expect(view.tr.insertText).toHaveBeenCalledWith("        ", 1, 1);
    vi.unstubAllGlobals();
  });
});
