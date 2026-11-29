---
name: "Bug: Insensitive Back Control and Link-Insertion Modal Hardening"
about: Confirmed regression in the 0.5.9.1 Mobile Beta workspace and link-modal input path.
title: "bug(editor): insensitive back control and link-modal fallback throws unhandled promise rejection"
labels:
  - bug
  - mobile
  - editor
  - regression
  - qa
assignees: []
---

## Description

In the 0.5.9.1 Mobile Beta workspace, `window.tabManager.back()` no longer normalizes its route keys or maps ambiguous/navigational history to the explicit `back`, `open`, `list`, and `details` states defined in `roadmap-data.json`. A plain `"back"` key can therefore be treated as a custom navigation target instead of a toggle, leaving the immersive back control visually inert while the bottom-bar list remains scrolled to an unrelated note. The linked `link-modal.js` pairing is also affected: embedded paste cycles expose a `setTimeout`-driven fallback that rejects when the modal fails to mount in time, and the async dispatch path throws before the modal can invalidate the cursor state. Together these regressions break the workspace load-and-back contract and the mobile slash-link entry point without exposing a console-level stack under normal UI actions.

## Current behavior

- Back control: a route key of `back` is dispatched through `TabManager.back()` as a custom path, not state-driven navigation. The immersive back control remains visible but inactive, and the active note list is not re-anchored.
- Link modal: on mobile the slash-slash stack overflows and the fallback via `setTimeout` rejects an already-settled promise, causing `Unhandled Promise Rejection: Invalid value used in setTimeout` under repeated paste/modal cycles.
- Editor/input path: desktop and mobile link insertion routes both share the same modal facade, but the mobile `handleTextInput` path does not consistently gate the trigger on a settled modal and fails to restore cursor positions after the async markdown dispatch.
- Test instrumentation: the existing E2E `issue107-mobileSlashLink.spec.js` gates off `_isMobileLayout()` timing scenarios, so the invalid `setTimeout` value and return-to-root state are not covered by the current suite.

## Expected behavior

- Navigation state must stay orthogonal to custom navigation commands: `back` must toggle the workspace back/forward traversal and not be dispatched as an unknown custom path when the current route lacks an explicit `back`, `open`, `list`, or `details` descriptor.
- The bottom-bar list must re-anchor to the root item after a closeive back action; the editor and its pending edits must not reset to a stale cursor position.
- The link-insertion modal must expose a deterministic resolve/error channel: if the modal does not mount within the configured `timeoutMs`, the slash command returns a structured error or fallback without a non-blocking rejection.
- The slash-link path must never dispatch text into a detached editor state and must invalidate focus only after a successful modal resolve.

## Technical investigation

Relevant codebase and test paths:

- `src/lib/scripts/core/tabManager.js` — back-traversal state machine and route-key dispatch.
- `src/lib/scripts/core/roadmap-data.json` — explicit navigation state definitions.
- `src/lib/scripts/ui/linkModal.js` — modal `Promise` resolve/reject surface and the `setTimeout` fallback used for mount latency.
- `src/lib/scripts/core/milkdownEditor.js` — `mobileSlashLinkPlugin`/`_handleMobileSlashInput()` and the ProseMirror `replaceSelectionWith` dispatch branch.
- `src/features/bottom-bar/bottom-bar.astro` — bottom-bar list anchor and active-note scroll state.
- `e2e/issue107-mobileSlashLink.spec.js` — mobile slash-link E2E gating.
- Existing regression evidence is present in `src/lib/scripts/core/__tests__/milkdownEditor.test.js` (async modal dispatch), and the 0.5.9.1 `e2e/milestone0591-mobileBeta.spec.js` tests confirm the back/close behavior is currently only covered for deterministic `window.tabManager.back()` values.

Observed failure mode:

- The invalid `setTimeout` value surfaces as `Unhandled Promise Rejection` during paste/modal re-open cycles.
- Return-to-root back action leaves the bottom bar scrolled to the previous note instead of the root item.
- The back control remains visible but unresponsive, and the mobile slash-link modal does not guarantee a resolved state before the editor re-focuses.

## Suggested approach

1. Introduce an explicit `NAVIGATION_STATE` map in `tabManager.js` and reject/redirect unknown or state-bearing route keys at dispatch time; keep `back` as a semantic toggle with a bounded history index rather than a pass-through custom path.
2. Add an escape hatch for context-switches inside `TabManager.back()` so a pending editor load can close the modal safely without re-entering the navigation promise chain.
3. Harden `linkModal.js` with a `Promise.race` around a deterministic `close` before `setTimeout`, and return a structured `{ ok: false, reason: "modalMountFailed" }` fallback instead of an unhandled `setTimeout` rejection.
4. Unify the async modal dispatch path in `milkdownEditor.js` so the slash-link branch validates cursor state, retries it from a settled state, and only focuses after a successful resolve.
5. Add a regression suite covering `back` state dispatch, modal timeout fallback, and paste-reopen cycles in `e2e/issue107-mobileSlashLink.spec.js` and the relevant Vitest cases.

## Acceptance criteria

- [x] `back` is a state toggle under `NAVIGATION_STATE`, never treated as a custom navigation target.
- [x] Mobile workspace: pressing back from `details` closes the note and re-anchors the bottom-bar list to the root item.
- [x] Pending editor edits are restored to the same note cursor after the back action.
- [x] Link modal rejects/validates with a structured timeout branch, and no `Unhandled Promise Rejection` is thrown for invalid `setTimeout` values.
- [x] Slash-link path returns clean resolve/fallback state and never dispatches into a detached editor.
- [x] Regression tests cover back state dispatch, modal timeout fallback, and paste/reopen cycles.
- [x] `npm run test:run` passes with 777 tests.
- [x] `npx astro check` passes with 0 errors.
- [x] `npm run build` succeeds and `dist/` contains `.nojekyll` before deploy.

## Priority

P2 — Medium
