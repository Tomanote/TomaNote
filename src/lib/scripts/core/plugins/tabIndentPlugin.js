// src/lib/scripts/core/plugins/tabIndentPlugin.js
// ProseMirror plugin: pressing Tab inside the editor inserts N spaces at the
// cursor instead of moving focus to the next focusable control (#129).
//
// Scope of this fix:
//   - Tab       → inserts N spaces (configurable 2/4/8, default 4), keeps focus
//   - Shift+Tab → removes up to N leading spaces from the current line (#130)
//
// Both keys are consumed unconditionally while the editor has focus: the
// browser's native focus cycle (forward or reverse) must never steal the
// caret, even when there is nothing to outdent.

import { Plugin } from "@milkdown/prose/state";
import { $prose } from "@milkdown/utils";

/** Default number of spaces inserted when Tab is pressed (and the outdent cap). */
export const TAB_INDENT_SPACES = 4;
export const DEFAULT_INDENT_SPACES = 4;
export const INDENTATION_STORAGE_KEY = "indentationSize";
export const ALLOWED_INDENT_SIZES = [2, 4, 8];

/**
 * Resolve the configured indentation size (2, 4 or 8), defaulting to 4.
 *
 * @param {any} [override] Optional fixed size (number or {indentationSize}).
 * @returns {number}
 */
export function resolveIndentSize(override) {
  if (override === undefined || override === null) {
    let raw = null;
    try {
      if (typeof localStorage !== "undefined") {
        raw = localStorage.getItem(INDENTATION_STORAGE_KEY);
      }
    } catch (_) {
      raw = null;
    }
    const n = Number(raw);
    return ALLOWED_INDENT_SIZES.includes(n) ? n : DEFAULT_INDENT_SPACES;
  }

  if (typeof override === "number") {
    return ALLOWED_INDENT_SIZES.includes(override) ? override : DEFAULT_INDENT_SPACES;
  }

  if (typeof override === "object") {
    const v = override.indentationSize ?? override.size ?? override.indentSize;
    const n = Number(v);
    return ALLOWED_INDENT_SIZES.includes(n) ? n : DEFAULT_INDENT_SPACES;
  }

  const n = Number(override);
  return ALLOWED_INDENT_SIZES.includes(n) ? n : DEFAULT_INDENT_SPACES;
}

/** Backwards-compatible alias. */
export const getIndentationSize = resolveIndentSize;

/**
 * Insert the Tab indent at the current selection.
 *
 * @param {import("prosemirror-state").EditorState} state
 * @param {((tr: any) => void)|null} dispatch
 * @param {any} [size] optional indent size
 * @returns {boolean} true when the command ran
 */
export function insertIndentSpaces(state, dispatch, size) {
  const n = resolveIndentSize(size === undefined ? undefined : size);
  // When size is undefined, resolveIndentSize already reads storage.
  const finalN = (size === undefined) ? resolveIndentSize() : n;

  const { from, to } = state.selection;
  const tr = state.tr.insertText(" ".repeat(finalN), from, to);
  if (dispatch) dispatch(tr);
  return true;
}

/**
 * Remove up to N leading spaces from the current line.
 *
 * @param {import("prosemirror-state").EditorState} state
 * @param {((tr: any) => void)|null} dispatch
 * @param {any} [size] optional indent size
 * @returns {boolean} true when spaces were removed
 */
export function outdentSpaces(state, dispatch, size) {
  const n = (size === undefined) ? resolveIndentSize() : resolveIndentSize(size);

  const { selection } = state;
  if (!selection.empty) return false;

  const { $from } = selection;
  if (!$from.parent?.isTextblock) return false;

  const leading = new RegExp("^( {1," + n + "})").exec($from.parent.textContent ?? "");
  if (!leading) return false;

  const count = Math.min(leading[1].length, n);
  const start = $from.start();
  const tr = state.tr.delete(start, start + count);
  if (dispatch) dispatch(tr);
  return true;
}

/**
 * Build the plugin instance.
 *
 * @param {any} [indentSize] optional fixed size
 * @returns {Plugin}
 */
export function createTabIndentPlugin(indentSize) {
  const hasFixed = indentSize !== undefined && indentSize !== null;
  const fixedSize = hasFixed ? indentSize : null;

  return new Plugin({
    props: {
      handleKeyDown(view, event) {

        if (event.key !== "Tab") return false;
        if (event.ctrlKey || event.metaKey || event.altKey) return false;

        const sizeArg = hasFixed ? fixedSize : undefined;

        if (event.shiftKey) {
          event.preventDefault();
          outdentSpaces(view.state, view.dispatch, sizeArg);
          return true;
        }

        event.preventDefault();
        insertIndentSpaces(view.state, view.dispatch, sizeArg);
        return true;
      },
    },
  });
}

/** Milkdown-compatible plugin (wrapped with $prose) for .use(). */
export const tabIndent = $prose(() => createTabIndentPlugin());
