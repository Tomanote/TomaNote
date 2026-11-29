import { describe, it, expect, vi } from "vitest";
import {
  TAB_INDENT_SPACES,
  insertIndentSpaces,
  createTabIndentPlugin,
} from "../tabIndentPlugin.js";

function createMockView(from = 3, to = 3) {
  const tr = { insertText: vi.fn().mockReturnThis() };
  const state = { selection: { from, to }, tr };
  return { state, dispatch: vi.fn(), tr };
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

  it("ignores Shift+Tab (outdent is deferred to 0.5.10)", () => {
    const plugin = createTabIndentPlugin();
    const view = createMockView();

    const { handled, event } = pressTab(plugin, view, { shiftKey: true });

    expect(handled).toBe(false);
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(view.tr.insertText).not.toHaveBeenCalled();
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
