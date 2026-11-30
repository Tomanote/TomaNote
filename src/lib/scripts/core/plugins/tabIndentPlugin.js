// src/lib/scripts/core/plugins/tabIndentPlugin.js
// ProseMirror plugin: pressing Tab inside the editor inserts 4 spaces at the
// cursor instead of moving focus to the next focusable control (#129).
//
// Scope of this fix:
//   - Tab       → inserts 4 spaces, keeps focus inside the editor
//   - Shift+Tab → removes up to 4 leading spaces from the current line (#130)
//   - user-configurable indent size is NOT implemented yet
//
// Both keys are consumed unconditionally while the editor has focus: the
// browser's native focus cycle (forward or reverse) must never steal the
// caret, even when there is nothing to outdent.

import { Plugin } from "@milkdown/prose/state";
import { $prose } from "@milkdown/utils";

/** Number of spaces inserted when Tab is pressed (and the outdent cap). */
export const TAB_INDENT_SPACES = 4;

/**
 * Insert the Tab indent at the current selection.
 * Selected text is replaced, matching ProseMirror's usual insert behaviour.
 *
 * @param {import("prosemirror-state").EditorState} state
 * @param {((tr: any) => void)|null} dispatch
 * @returns {boolean} true when the command ran
 */
export function insertIndentSpaces(state, dispatch) {
  const { from, to } = state.selection;
  const tr = state.tr.insertText(" ".repeat(TAB_INDENT_SPACES), from, to);
  if (dispatch) dispatch(tr);
  return true;
}

/**
 * Remove up to TAB_INDENT_SPACES leading spaces from the current line
 * (VSCode-style outdent). Only whitespace at the start of the active
 * textblock is touched, so real content is never deleted.
 *
 * @param {import("prosemirror-state").EditorState} state
 * @param {((tr: any) => void)|null} dispatch
 * @returns {boolean} true when spaces were removed
 */
export function outdentSpaces(state, dispatch) {
  const { selection } = state;
  if (!selection.empty) return false;

  const { $from } = selection;
  if (!$from.parent?.isTextblock) return false;

  const leading = /^( {1,4})/.exec($from.parent.textContent ?? "");
  if (!leading) return false;

  const count = Math.min(leading[1].length, TAB_INDENT_SPACES);
  const start = $from.start();
  const tr = state.tr.delete(start, start + count);
  if (dispatch) dispatch(tr);
  return true;
}

/**
 * Build the plugin instance.
 *
 * @returns {Plugin}
 */
export function createTabIndentPlugin() {
  return new Plugin({
    props: {
      handleKeyDown(view, event) {
        if (event.key !== "Tab") return false;
        // Leave OS/browser modifier combos alone (Ctrl+Tab, Alt+Tab, Cmd+Tab)
        if (event.ctrlKey || event.metaKey || event.altKey) return false;

        if (event.shiftKey) {
          // Consume even when there is no indentation to remove: swallowing the
          // stroke is what stops the reverse focus cycle from leaving the editor.
          event.preventDefault();
          outdentSpaces(view.state, view.dispatch);
          return true;
        }

        event.preventDefault();
        insertIndentSpaces(view.state, view.dispatch);
        return true;
      },
    },
  });
}

/** Milkdown-compatible plugin (wrapped with $prose) for .use(). */
export const tabIndent = $prose(() => createTabIndentPlugin());
