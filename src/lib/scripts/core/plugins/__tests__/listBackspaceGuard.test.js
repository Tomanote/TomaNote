import { describe, it, expect, vi } from "vitest";
import {
  shouldBlockListLift,
  handleListBackspace,
  createEditorViewOptions,
} from "../listBackspaceGuard.js";

/**
 * Minimal ProseMirror state stub for the Backspace boundary predicate.
 */
function createState({
  offset = 0,
  text = "item text",
  inList = true,
  empty = true,
  isTextblock = true,
} = {}) {
  const $from = {
    parent: { isTextblock, textContent: text },
    parentOffset: offset,
    depth: inList ? 2 : 1,
    node: (depth) => ({
      type: { name: depth === 1 && inList ? "list_item" : "paragraph" },
    }),
  };

  return { selection: { empty, from: 1, to: 1, $from } };
}

function createKey(overrides = {}) {
  return {
    key: "Backspace",
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    preventDefault: vi.fn(),
    ...overrides,
  };
}

describe("shouldBlockListLift (#128)", () => {
  it("blocks the lift at offset 0 of a non-empty list item", () => {
    expect(shouldBlockListLift(createState({ offset: 0, text: "- item text" }))).toBe(true);
  });

  it("does not block when the caret is past offset 0", () => {
    expect(shouldBlockListLift(createState({ offset: 3 }))).toBe(false);
  });

  it("does not block an empty list item (lifting it is the intended escape)", () => {
    expect(shouldBlockListLift(createState({ text: "" }))).toBe(false);
  });

  it("does not block outside a list item", () => {
    expect(shouldBlockListLift(createState({ inList: false }))).toBe(false);
  });

  it("does not block with a non-empty selection", () => {
    expect(shouldBlockListLift(createState({ empty: false }))).toBe(false);
  });

  it("does not block inside a non-textblock node", () => {
    expect(shouldBlockListLift(createState({ isTextblock: false }))).toBe(false);
  });
});

describe("handleListBackspace (#128)", () => {
  it("consumes Backspace and prevents the default lift", () => {
    const view = { state: createState({ text: "- item text" }) };
    const event = createKey();

    expect(handleListBackspace(view, event)).toBe(true);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
  });

  it("lets a normal in-line Backspace through", () => {
    const view = { state: createState({ offset: 2 }) };
    const event = createKey();

    expect(handleListBackspace(view, event)).toBe(false);
    expect(event.preventDefault).not.toHaveBeenCalled();
  });

  it("lets Backspace through on an empty list item", () => {
    const view = { state: createState({ text: "" }) };
    const event = createKey();

    expect(handleListBackspace(view, event)).toBe(false);
    expect(event.preventDefault).not.toHaveBeenCalled();
  });

  it.each(["Delete", "Enter", "a"])("ignores the %s key", (key) => {
    const view = { state: createState({ text: "- item text" }) };
    const event = createKey({ key });

    expect(handleListBackspace(view, event)).toBe(false);
    expect(event.preventDefault).not.toHaveBeenCalled();
  });

  it.each(["ctrlKey", "metaKey", "altKey"])("ignores Backspace combined with %s", (modifier) => {
    const view = { state: createState({ text: "- item text" }) };
    const event = createKey({ [modifier]: true });

    expect(handleListBackspace(view, event)).toBe(false);
    expect(event.preventDefault).not.toHaveBeenCalled();
  });
});

describe("createEditorViewOptions (#128)", () => {
  it("keeps the previous props intact", () => {
    const previous = { attributes: { class: "x" }, handleClick: vi.fn() };
    const options = createEditorViewOptions(previous);

    expect(options.attributes).toEqual({ class: "x" });
    expect(options.handleClick).toBe(previous.handleClick);
    expect(typeof options.handleKeyDown).toBe("function");
  });

  it("consumes the blocked stroke without delegating", () => {
    const previousHandler = vi.fn(() => true);
    const options = createEditorViewOptions({ handleKeyDown: previousHandler });
    const view = { state: createState({ text: "- item text" }) };

    expect(options.handleKeyDown(view, createKey())).toBe(true);
    expect(previousHandler).not.toHaveBeenCalled();
  });

  it("delegates every unhandled stroke to the previous handler", () => {
    const previousHandler = vi.fn(() => true);
    const options = createEditorViewOptions({ handleKeyDown: previousHandler });
    const view = { state: createState({ offset: 4 }) };
    const event = createKey();

    expect(options.handleKeyDown(view, event)).toBe(true);
    expect(previousHandler).toHaveBeenCalledWith(view, event);
  });

  it("returns false when neither handler consumes the stroke", () => {
    const options = createEditorViewOptions({});
    const view = { state: createState({ offset: 4 }) };

    expect(options.handleKeyDown(view, createKey())).toBe(false);
  });
});
