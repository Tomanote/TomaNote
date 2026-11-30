// src/lib/scripts/core/plugins/listBackspaceGuard.js
// Backspace boundary guard at offset 0 of a list item (#128).
//
// The default ProseMirror `baseKeymap` chains
//   deleteSelection → joinBackward → selectNodeBackward
// At offset 0 of a NON-empty textblock inside a `list_item`, `joinBackward`
// resolves its cut at the list_item boundary and lifts the item out of the
// bullet_list: `* - item` collapses into a plain paragraph. Lifting is only
// correct once the item holds no text, so the stroke is swallowed while the
// block still has content.
//
// Wiring note: this is installed through `editorViewOptionsCtx`
// (DirectEditorProps), which prosemirror-view consults BEFORE any plugin's
// `handleKeyDown`. A regular `$prose` plugin would be appended after the
// preset keymap and would never see the event.

/** Name of the list item node type this guard protects. */
export const LIST_ITEM_NODE = "list_item";

/**
 * True only when Backspace would trigger a block lift over a list item that
 * still contains text.
 *
 * @param {{ selection?: any } | null | undefined} state ProseMirror state
 * @returns {boolean}
 */
export function shouldBlockListLift(state) {
  const selection = state?.selection;
  if (!selection || !selection.empty) return false;

  const $from = selection.$from;
  const parent = $from?.parent;
  if (!parent?.isTextblock) return false;

  // joinBackward only crosses the list_item boundary at the very start of the
  // block; anywhere else it deletes a character as usual.
  if ($from.parentOffset !== 0) return false;

  // An empty item is the only case where lifting must still happen: that is how
  // a user leaves a list with Backspace.
  if ((parent.textContent ?? "") === "") return false;

  if (typeof $from.node !== "function" || $from.depth < 2) return false;
  return $from.node($from.depth - 1)?.type?.name === LIST_ITEM_NODE;
}

/**
 * `handleKeyDown` contract: return true only when the stroke was consumed.
 *
 * @param {{ state?: any } | null | undefined} view ProseMirror view
 * @param {KeyboardEvent | any} event
 * @returns {boolean}
 */
export function handleListBackspace(view, event) {
  if (!event || event.key !== "Backspace") return false;
  // Alt+Backspace deletes the active tab and Ctrl/Cmd+Backspace deletes a word:
  // neither belongs to this guard.
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  if (!shouldBlockListLift(view?.state)) return false;

  event.preventDefault();
  return true;
}

/**
 * Merge the guard into the editor view props without dropping the previous
 * `handleKeyDown` (Milkdown or any later feature may have set one).
 *
 * @param {{ handleKeyDown?: Function } | null | undefined} previous
 * @returns {{ handleKeyDown: (view: any, event: any) => boolean }}
 */
export function createEditorViewOptions(previous = {}) {
  const previousKeyDown = previous?.handleKeyDown;

  return {
    ...previous,
    handleKeyDown: (view, event) => {
      if (handleListBackspace(view, event)) return true;
      return previousKeyDown ? previousKeyDown(view, event) : false;
    },
  };
}
