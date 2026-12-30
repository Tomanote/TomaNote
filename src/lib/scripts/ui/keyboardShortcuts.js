// src/lib/scripts/ui/keyboardShortcuts.js
// Desktop keyboard shortcut system with centralized registry

import { devLogger } from "../utils/devLogger.js";
import { FormattingUtils } from "../utils/formatting.js";
import { resolveIndentSize } from "../core/plugins/tabIndentPlugin.js";

export class KeyboardShortcuts {
  constructor(options = {}) {
    this.options = {
      debug: true,
      ...options,
    };

    this.isDesktop = typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(pointer: fine)").matches : true;
    this.shortcuts = [];
    this.boundHandler = null;
  }

  async init() {
    this.log("init() called. isDesktop =", this.isDesktop, "| matchMedia(pointer:fine) =", window.matchMedia?.("(pointer: fine)").matches);

    if (!this.isDesktop) {
      this.log("❌ ABORTING init — isDesktop is false. Keydown will not be registered.");
      return this;
    }

    // Guard against duplicate registration: remove old listener first
    if (this.boundHandler) {
      document.removeEventListener("keydown", this.boundHandler, { capture: true });
      this.boundHandler = null;
    }
    // Clear shortcuts to prevent duplicates on re-init
    this.shortcuts = [];

    this.registerDefaults();
    this.log("✅ registerDefaults() executed. Registered shortcuts:", this.shortcuts.length);

    this.boundHandler = (e) => this.handleKeydown(e);
    document.addEventListener("keydown", this.boundHandler, { capture: true });
    this.log("✅ addEventListener registered with capture: true");

    return this;
  }

  registerShortcut(config) {
    this.shortcuts.push({
      key: config.key,
      modifiers: config.modifiers || {},
      location: config.location ?? undefined,
      handler: config.handler,
      scope: config.scope || "global",
      preventDefault: config.preventDefault !== false,
      skipWhenInputFocused: config.skipWhenInputFocused !== false,
      label: config.label || "",
      description: config.description || "",
      category: config.category || "",
    });
  }

  handleKeydown(e) {
    this.log("🔑 Tecla presionada:", { key: e.key, altKey: e.altKey, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, metaKey: e.metaKey, location: e.location, target: e.target?.tagName });

    if (!document.hasFocus()) {
      this.log("🚫 BLOQUEADO por !document.hasFocus()");
      return;
    }

    for (const s of this.shortcuts) {
      if (!this.matchesKey(e, s)) {
        if (s.key === e.key) {
          this.log("⚡ Key matches but modifiers do not:", s.label || s.key, "expected modifiers:", JSON.stringify(s.modifiers), "| actual state:", { ctrlKey: e.ctrlKey, altKey: e.altKey, shiftKey: e.shiftKey, metaKey: e.metaKey, location: e.location });
        }
        continue;
      }

      if (s.scope !== "system" && this.isModalOpen()) {
        this.log("🚫 BLOQUEADO por modal abierto:", s.label || s.key);
        continue;
      }

      if (s.skipWhenInputFocused && this.isInputFocused()) {
        this.log("🚫 BLOQUEADO por input enfocado:", s.label || s.key, "activeElement:", document.activeElement?.tagName, "contentEditable:", document.activeElement?.isContentEditable);
        continue;
      }

      this.log("✅ EJECUTANDO shortcut:", s.label || s.key);
      if (s.preventDefault) e.preventDefault();
      s.handler(e);
      return;
    }
  }

  matchesKey(e, s) {
    // Issue #106: Chromium delivers letter keys UPPERCASE when Ctrl is held
    // (a real Ctrl+S press yields e.key === "S"), so a strict comparison made
    // every Ctrl+letter shortcut silently dead with real keypresses while
    // unit tests (synthetic lowercase keys) kept passing. Compare single
    // characters case-insensitively; named keys ("Escape", "Enter") stay exact.
    const eventKey = typeof e.key === "string" && e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const shortcutKey = typeof s.key === "string" && s.key.length === 1 ? s.key.toLowerCase() : s.key;
    if (eventKey !== shortcutKey) return false;
    if (s.location !== undefined && e.location !== s.location) return false;
    const m = s.modifiers;

    if (m.ctrl !== undefined && e.ctrlKey !== m.ctrl) return false;
    if (m.alt !== undefined) {
      if (e.altKey !== !!m.alt) return false;
    }
    if (m.shift !== undefined && e.shiftKey !== m.shift) return false;
    if (m.meta !== undefined && e.metaKey !== m.meta) return false;

    return true;
  }

  isModalOpen() {
    if (window.commandPalette?.isOpen) return true;
    const modal = document.getElementById("info-notepad");
    if (modal?.hasAttribute("open")) return true;
    return false;
  }

  isInputFocused() {
    const el = document.activeElement;
    if (!el) {
      this.log("isInputFocused: no activeElement → false");
      return false;
    }
    const tag = el.tagName;
    const result = tag === "INPUT" || tag === "TEXTAREA";
    this.log("isInputFocused:", result, "| tag:", tag, "| isContentEditable:", el.isContentEditable);
    return result;
  }

  /**
   * Manual save (Ctrl+S / Cmd+S) — issue #106.
   * Persists the current note state to localStorage immediately and shows the
   * exact same visual success toast used by the autosave routine.
   * Calls saveIndicator.show() directly: trigger() would defer the feedback
   * behind the 5000ms autosave debounce, leaving the user without confirmation.
   * @param {KeyboardEvent} [e] - originating event (logging only)
   */
  executeManualSave(e) {
    try {
      // Force the local storage backup (same routine autosave relies on)
      window.tabManager?.saveTabs();
    } catch (error) {
      devLogger.error("[KeyboardShortcuts] Manual save failed:", error);
    }
    // Immediate visual confirmation via the shared autosave toast
    window.saveIndicator?.show();
    if (e) this.log("💾 Manual save executed via keyboard shortcut");
  }

  getShortcutsByCategory() {
    return this.shortcuts.filter((s) => s.label && s.category);
  }

  // ===== DEFAULT SHORTCUTS =====

  registerDefaults() {
    // --- Escape: priority chain ---
    this.registerShortcut({
      key: "Escape",
      modifiers: {},
      scope: "system",
      preventDefault: false,
      skipWhenInputFocused: false,
      handler: (e) => this.handleEscape(e),
    });

    // --- Ctrl+K: Command Palette ---
    this.registerShortcut({
      key: "k",
      modifiers: { ctrl: true, alt: false, shift: false, meta: false },
      scope: "system",
      skipWhenInputFocused: false,
      label: "Ctrl+K",
      description: "shortcuts.desc.commandPalette",
      category: "navigation",
      handler: () => {
        window.commandPalette?.toggle();
      },
    });

    // --- Alt+N: New tab ---
    this.registerShortcut({
      key: "n",
      modifiers: { alt: true, ctrl: false, shift: false, meta: false },
      label: "Alt+N",
      description: "shortcuts.desc.newTab",
      category: "tabs",
      handler: () => {
        window.tabManager?.createTab();
      },
    });

    // --- Alt+W: Close active tab ---
    this.registerShortcut({
      key: "w",
      modifiers: { alt: true, ctrl: false, shift: false, meta: false },
      label: "Alt+W",
      description: "shortcuts.desc.closeTab",
      category: "tabs",
      handler: () => {
        const activeTab = document.querySelector('.tab-list input[type="radio"]:checked');
        if (activeTab) {
          activeTab.checked = false;
          document.dispatchEvent(new CustomEvent("tabsChanged"));
        }
      },
    });

    // --- Alt+, : Previous tab ---
    this.registerShortcut({
      key: ",",
      modifiers: { alt: true, ctrl: false, shift: false, meta: false },
      location: 0,
      label: "Alt+,",
      description: "shortcuts.desc.previousTab",
      category: "tabs",
      handler: () => {
        const tabs = document.querySelectorAll('.tab-list input[type="radio"]');
        if (tabs.length === 0) return;
        const current = document.querySelector('.tab-list input[type="radio"]:checked');
        let idx = current ? Array.from(tabs).indexOf(current) : -1;
        idx = (idx - 1 + tabs.length) % tabs.length;
        tabs[idx].checked = true;
        document.dispatchEvent(new CustomEvent("tabsChanged"));
      },
    });

    // --- Alt+. : Next tab ---
    this.registerShortcut({
      key: ".",
      modifiers: { alt: true, ctrl: false, shift: false, meta: false },
      location: 0,
      label: "Alt+.",
      description: "shortcuts.desc.nextTab",
      category: "tabs",
      handler: () => {
        const tabs = document.querySelectorAll('.tab-list input[type="radio"]');
        if (tabs.length === 0) return;
        const current = document.querySelector('.tab-list input[type="radio"]:checked');
        let idx = current ? Array.from(tabs).indexOf(current) : -1;
        idx = (idx + 1) % tabs.length;
        tabs[idx].checked = true;
        document.dispatchEvent(new CustomEvent("tabsChanged"));
      },
    });

    // --- Alt+1...9: Jump to tab ---
    for (let i = 1; i <= 9; i++) {
      this.registerShortcut({
        key: String(i),
        modifiers: { alt: true, ctrl: false, shift: false, meta: false },
        location: 0,
        label: `Alt+${i}`,
        description: "shortcuts.desc.jumpToTab",
        category: "tabs",
        handler: () => {
          const tabs = document.querySelectorAll('.tab-list input[type="radio"]');
          if (tabs.length >= i) {
            tabs[i - 1].checked = true;
            document.dispatchEvent(new CustomEvent("tabsChanged"));
          }
        },
      });
    }

    // --- Alt+S: Open Settings ---
    this.registerShortcut({
      key: "s",
      modifiers: { alt: true, ctrl: false, shift: false, meta: false },
      label: "Alt+S",
      description: "shortcuts.desc.openSettings",
      category: "navigation",
      handler: () => {
        const modal = document.querySelector("dialog#info-notepad");
        if (modal) modal.showModal();
      },
    });

    // --- Alt+T: Rename active tab ---
    this.registerShortcut({
      key: "t",
      modifiers: { alt: true, ctrl: false, shift: false, meta: false },
      label: "Alt+T",
      description: "shortcuts.desc.renameTab",
      category: "tabs",
      handler: () => {
        const activeTab = document.querySelector('.tab-list input[type="radio"]:checked');
        if (!activeTab) return;
        const tabItem = activeTab.closest(".tab-list__item");
        const editButton = tabItem?.querySelector(".edit-name-tab");
        if (editButton) {
          editButton.click();
        }
      },
    });

    // --- Alt+P: Pin/Unpin active tab ---
    this.registerShortcut({
      key: "p",
      modifiers: { alt: true, ctrl: false, shift: false, meta: false },
      label: "Alt+P",
      description: "shortcuts.desc.pinTab",
      category: "tabs",
      handler: () => {
        const activeTab = document.querySelector('.tab-list input[type="radio"]:checked');
        if (!activeTab) return;
        const tabElement = activeTab.closest(".tab-list__item");
        if (!tabElement) return;
        if (tabElement.classList.contains("pinned")) {
          window.tabManager?.unpinTab(tabElement);
        } else {
          window.tabManager?.pinTab(tabElement);
        }
      },
    });

    // --- Alt+E: Toggle editor width ---
    this.registerShortcut({
      key: "e",
      modifiers: { alt: true, ctrl: false, shift: false, meta: false },
      label: "Alt+E",
      description: "shortcuts.desc.toggleEditorWidth",
      category: "editor",
      handler: () => {
        const current = localStorage.getItem("editorWidth") || "default";
        const next = current === "default" ? "stretch" : "default";
        window.editorSettings?.applyWidth(next);
        localStorage.setItem("editorWidth", next);
      },
    });

    // --- Ctrl+S: Manual save + immediate visual confirmation (issue #106) ---
    // Executes the localStorage backup AND fires the SAME success toast used by
    // the autosave routine — immediately, without the 5s autosave debounce.
    // matchesKey() guarantees meta:false when it is pinned, so this entry never
    // fires on macOS; Cmd+S gets its own registration below.
    this.registerShortcut({
      key: "s",
      modifiers: { ctrl: true, alt: false, shift: false, meta: false },
      skipWhenInputFocused: false,
      label: "Ctrl+S",
      description: "shortcuts.desc.save",
      category: "editor",
      handler: () => {
        this.executeManualSave();
      },
    });

    // --- Cmd+S: Manual save on macOS (issue #106) ---
    this.registerShortcut({
      key: "s",
      modifiers: { ctrl: false, alt: false, shift: false, meta: true },
      skipWhenInputFocused: false,
      label: "Cmd+S",
      description: "shortcuts.desc.save",
      category: "editor",
      handler: () => {
        this.executeManualSave();
      },
    });

    // --- Ctrl+B: Bold ---
    this.registerShortcut({
      key: "b",
      modifiers: { ctrl: true, alt: false, shift: false, meta: false },
      label: "Ctrl+B",
      description: "shortcuts.desc.bold",
      category: "editor",
      handler: () => {
        this.executeFormatCommand("bold");
      },
    });

    // --- Ctrl+I: Italic ---
    this.registerShortcut({
      key: "i",
      modifiers: { ctrl: true, alt: false, shift: false, meta: false },
      label: "Ctrl+I",
      description: "shortcuts.desc.italic",
      category: "editor",
      handler: () => {
        this.executeFormatCommand("italic");
      },
    });

    // --- Ctrl+U: Underline ---
    this.registerShortcut({
      key: "u",
      modifiers: { ctrl: true, alt: false, shift: false, meta: false },
      label: "Ctrl+U",
      description: "shortcuts.desc.underline",
      category: "editor",
      handler: () => {
        this.executeFormatCommand("underline");
      },
    });

    // --- Ctrl+Z: Undo ---
    // Always call e.preventDefault() to stop the browser's native undo from
    // interfering. Then route through executeFormatCommand which handles both
    // Milkdown (via milkdownEditor.undo) and legacy (via execCommand) tabs.
    this.registerShortcut({
      key: "z",
      modifiers: { ctrl: true, alt: false, shift: false, meta: false },
      preventDefault: false,
      label: "Ctrl+Z",
      description: "shortcuts.desc.undo",
      category: "editor",
      handler: (e) => {
        e.preventDefault(); // Prevent browser native undo for all tab types
        this.executeFormatCommand("undo");
      },
    });

    // --- Ctrl+Y: Redo ---
    // Same logic as Ctrl+Z — always preventDefault and route through
    // executeFormatCommand for Milkdown (via milkdownEditor.redo) or legacy.
    this.registerShortcut({
      key: "y",
      modifiers: { ctrl: true, alt: false, shift: false, meta: false },
      preventDefault: false,
      label: "Ctrl+Y",
      description: "shortcuts.desc.redo",
      category: "editor",
      handler: (e) => {
        e.preventDefault(); // Prevent browser native redo for all tab types
        this.executeFormatCommand("redo");
      },
    });

    // --- Alt+/ : Show shortcuts help ---
    this.registerShortcut({
      key: "/",
      modifiers: { alt: true, ctrl: false, shift: false, meta: false },
      label: "Alt+/",
      description: "shortcuts.desc.shortcutsHelp",
      category: "navigation",
      handler: () => {
        window.keyboardShortcutsHelp?.toggle();
      },
    });

    // --- Alt+Backspace: Delete active tab ---
    this.registerShortcut({
      key: "Backspace",
      modifiers: { alt: true, ctrl: false, shift: false, meta: false },
      label: "Alt+Backspace",
      description: "shortcuts.desc.deleteTab",
      category: "tabs",
      handler: async () => {
        const activeTab = document.querySelector('.tab-list input[type="radio"]:checked');
        if (!activeTab) return;
        const tabElement = activeTab.closest(".tab-list__item");
        if (tabElement) {
          window.tabManager?.deleteTabElement(tabElement);
        }
      },
    });

    // --- Shift+Tab: Reverse indentation (outdent) on active text line
    // Removes up to 4 leading spaces from the current line so the block shifts
    // left, mirroring VSCode-style reverse indentation. Safe for Markdown,
    // GFM, and legacy text tabs.
    this.registerShortcut({
      key: "Tab",
      modifiers: { shift: true, ctrl: false, alt: false, meta: false },
      label: "Shift+Tab",
      description: "shortcuts.desc.reverseIndent",
      category: "editor",
      preventDefault: false,
      handler: (e) => {
        const indentSize = resolveIndentSize();

        // Operator: target the active tab element directly (avoid stale closure)
        const activeInput = document.querySelector('.tab-list input[type="radio"]:checked');
        if (!activeInput) return true;

        const tabElement = activeInput.closest(".tab-list__item");
        if (!tabElement) return true;

        const activeView = window.milkdownEditor?.getEditorView(tabElement.id);
        if (activeView) {
          // Markdown (and other) tabs with a live ProseMirror view are handled
          // by the tabIndent plugin, which also calls preventDefault. Do not
          // double-apply here; let the event propagate to the plugin.
          return true;
        }

        // Legacy text tabs without a ProseMirror view: keep the original
        // text-based outdent, capped by the configured size.
        if (tabElement.dataset?.format !== "text") {
          // Markdown (and other) tabs are handled by the tabIndent plugin,
          // which calls preventDefault itself. Do not block the event here.
          return true;
        }

        // Prevent the native browser reverse focus shift for legacy text tabs.
        e.preventDefault();

        const legacyView = window.milkdownEditor?.getEditorView(tabElement.id);
        if (!legacyView) return true;
        try {
          const { selection, doc } = legacyView.state;
          const $from = selection.$from;
          $from.goBlockStart();

          const raw = doc.textBetween($from.start(), selection.from, "\n", " ");
          const leading = raw.match(/^\s*/)?.[0] || "";

          const toDelete = leading.slice(0, indentSize);
          if (!toDelete) return true;

          const tr = legacyView.state.tr;
          tr.delete($from.start(), $from.start() + toDelete.length);
          legacyView.dispatch(tr);
        } catch (_) {
          // Silent guard: never corrupt the prose layer on offset errors
        }

        return true;
      },
    });
  }

  // ===== FORMAT COMMAND ROUTING =====

  executeFormatCommand(action) {
    // Get active tab
    const activeInput = document.querySelector('.tab-list input[type="radio"]:checked');
    if (!activeInput) return;

    const tabElement = activeInput.closest(".tab-list__item");
    const isMilkdown = tabElement?.dataset?.format === "markdown";
    const tabId = activeInput.id;

    // Route through Milkdown for markdown tabs
    if (isMilkdown && tabId && window.milkdownEditor?.hasEditor(tabId)) {
      // Handle undo/redo specially
      if (action === "undo") {
        window.milkdownEditor.undo(tabId);
        this.log(`📝 Milkdown undo: ${tabId}`);
        return;
      }
      if (action === "redo") {
        window.milkdownEditor.redo(tabId);
        this.log(`📝 Milkdown redo: ${tabId}`);
        return;
      }
      window.milkdownEditor.executeCommand(tabId, action);
      this.log(`📝 Milkdown command: ${action}`);
      return;
    }

    // Legacy commands
    switch (action) {
      case "bold":
        FormattingUtils.cycleBold();
        break;
      case "italic":
      case "underline":
        document.execCommand(action, false, null);
        break;
      case "undo":
      case "redo":
        document.execCommand(action, false, null);
        break;
    }
  }

  // ===== ESCAPE HANDLER =====

  handleEscape(e) {
    const palette = document.getElementById("commandPalette");
    if (palette?.hasAttribute("open") || window.commandPalette?.isOpen) {
      this.log("Command Palette abierto - ignorando ESC");
      return;
    }

    const settingsModal = document.getElementById("info-notepad");
    if (settingsModal?.hasAttribute("open")) {
      this.log("Modal de settings abierto - ignorando ESC");
      return;
    }

    const editingLabel = document.querySelector('label[contenteditable="true"]');
    if (editingLabel) {
      this.log("Editing mode active — exiting editing mode");
      editingLabel.removeAttribute("contenteditable");
      if (window.tabManager?.saveTabs) {
        window.tabManager.saveTabs();
      }
      return;
    }

    const activeTab = document.querySelector('.tab-list input[type="radio"]:checked');
    if (activeTab) {
      this.log("Closing active tab");
      activeTab.checked = false;
      document.dispatchEvent(new CustomEvent("tabsChanged"));
    }
  }

  // ===== HELPERS =====

  /**
   * Check if the currently active tab is a Milkdown (markdown) tab.
   * Used by shortcuts that should be handled by ProseMirror natively.
   */
  _isActiveTabMilkdown() {
    const activeInput = document.querySelector('.tab-list input[type="radio"]:checked');
    if (!activeInput) return false;
    const tabElement = activeInput.closest(".tab-list__item");
    return tabElement?.dataset?.format === "markdown";
  }

  // ===== CLEANUP =====

  destroy() {
    if (this.boundHandler) {
      document.removeEventListener("keydown", this.boundHandler, { capture: true });
      this.boundHandler = null;
    }
    this.shortcuts = [];
  }

  log(...args) {
    if (this.options.debug) {
      devLogger.log("[KeyboardShortcuts]", ...args);
    }
  }
}
