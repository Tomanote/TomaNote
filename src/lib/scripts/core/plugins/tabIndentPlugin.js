// src/lib/scripts/core/plugins/tabIndentPlugin.js
// ProseMirror plugin: pressing Tab inside the editor inserts 4 spaces at the
// cursor instead of moving focus to the next focusable control (#129).
//
// Scope of this fix:
//   - Tab  → inserts 4 spaces, keeps focus inside the editor
//   - Shift+Tab and user-configurable indent size are NOT implemented yet;
//     they are deferred to 0.5.10 with the rest of the indentation work.

import { Plugin } from "@milkdown/prose/state";
import { $prose } from "@milkdown/utils";

/** Number of spaces inserted when Tab is pressed. */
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
 * Build the plugin instance.
 *
 * @returns {Plugin}
 */
export function createTabIndentPlugin() {
  return new Plugin({
    props: {
      handleKeyDown(view, event) {
        if (event.key !== "Tab") return false;
        // Modifier combos stay untouched (Shift+Tab outdent is deferred)
        if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return false;

        event.preventDefault();
        insertIndentSpaces(view.state, view.dispatch);
        return true;
      },
    },
  });
}

/** Milkdown-compatible plugin (wrapped with $prose) for .use(). */
export const tabIndent = $prose(() => createTabIndentPlugin());
