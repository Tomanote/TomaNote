// src/features/contextual-menu/contextual-menu.js
// Context menu system for text and tabs

import { FormattingUtils } from "../../lib/scripts/utils/formatting.js";

export class ContextMenu {
  constructor(options = {}) {
    this.options = {
      enableTextContext: true,
      enableTabContext: true,
      enableMiddleClickClose: true,
      debug: true,
      ...options,
    };

    this.contextMenu = null;
    this.activeEditableElement = null;
    this.activeSelection = null;
    this.activeTabElement = null;
  }

  async init() {
    try {
      // 1. Find the menu item
      this.contextMenu = await this.waitForElement("#context-menu");

      // 2. Configure according to flags
      if (this.options.enableTextContext || this.options.enableTabContext) {
        this.setupContextMenu();
      }

      return this;
    } catch (error) {
      throw error;
    }
  }

  async waitForElement(selector, timeout = 3000) {
    return new Promise((resolve, reject) => {
      const element = document.querySelector(selector);
      if (element) {
        resolve(element);
        return;
      }

      const observer = new MutationObserver(() => {
        const element = document.querySelector(selector);
        if (element) {
          observer.disconnect();
          resolve(element);
        }
      });

      observer.observe(document.body, {
        childList: true,
        subtree: true,
      });

      setTimeout(() => {
        observer.disconnect();
        reject(new Error(`Elemento ${selector} no encontrado`));
      }, timeout);
    });
  }

  setupContextMenu() {
    // Do not add listener on touch (mobile) devices
    if ("ontouchstart" in window) {
      this.log("📱 Contextual menu disabled on mobile");
      return;
    }

    // Show context menu on right click
    document.addEventListener("contextmenu", (e) => {
      const target = e.target;
      const isContentEditable = target.closest(".tab-list__item--content");
      const isTabLabel = target.closest(".tab-list__item label");

      if (
        (isContentEditable && this.options.enableTextContext) ||
        (isTabLabel && this.options.enableTabContext)
      ) {
        e.preventDefault();
        this.handleContextMenu(e);
      }
    });

    // Hide menu on click
    document.addEventListener("click", () => {
      this.hideContextMenu();
    });

    // Manage menu actions
    this.contextMenu.addEventListener("click", (e) => {
      this.handleMenuAction(e);
    });
  }

  handleContextMenu(e) {
    const target = e.target;

    // Check if it is editable content
    const isContentEditable = target.closest(".tab-list__item--content");

    // Check if it's a tab label
    const isTabLabel = target.closest(".tab-list__item label");

    if (isContentEditable && this.options.enableTextContext) {
      this.showTextContextMenu(e, isContentEditable);
    } else if (isTabLabel && this.options.enableTabContext) {
      this.showTabContextMenu(e, isTabLabel);
    }
  }

  showTextContextMenu(e, editableElement) {
    // Save the active editable element
    this.activeEditableElement = editableElement;

    // Check if there is text selection
    const selection = window.getSelection();
    const hasSelection = selection.toString().length > 0;

    // Save the caret/selection range so paste and commands respect it
    if (selection.rangeCount > 0) {
      this.activeSelection = selection.getRangeAt(0).cloneRange();
    }

    // Show/hide options based on context
    this.contextMenu.querySelectorAll(".context-menu__item").forEach((item) => {
      if (item.dataset.requiresSelection === "true") {
        item.classList.toggle("disabled", !hasSelection);
      }

      if (item.dataset.context === "tab") {
        item.style.display = "none";
      } else {
        item.style.display = "block";
      }
    });

    // Mostrar separadores
    this.contextMenu.querySelectorAll(".context-menu__separator").forEach((separator) => {
      separator.style.display = "block";
    });

    // Show menu at mouse position
    this.showMenuAt(e.pageX, e.pageY);

    // Apply i18n translations to the menu
    if (window.i18n && typeof window.i18n.applyTranslations === "function") {
      window.i18n.applyTranslations();
    }

    this.log("📝 Textual contextual menu shown");
  }

  showTabContextMenu(e, tabLabel) {
    // Save the active tab item
    this.activeTabElement = tabLabel.closest(".tab-list__item");
    this.activeEditableElement = null;
    this.activeSelection = null;

    // Check if the tab is pinned
    const isPinned = this.activeTabElement.classList.contains("pinned");

    // Update pin button label based on state
    const pinItem = this.contextMenu?.querySelector?.("[data-action='pin-tab']");
    if (pinItem) {
      const pinLabel = pinItem.querySelector?.("span, .context-menu__label");
      if (pinLabel) {
        const labelKey = isPinned ? "context-menu.unpin-tab" : "context-menu.pin-tab";
        // Keep data-i18n in sync: applyTranslations() runs right after this block and
        // must re-apply the SAME state-specific key instead of overwriting the
        // dynamic label back to the static pin-tab translation.
        pinLabel.setAttribute("data-i18n", labelKey);
        pinLabel.textContent = window.i18n?.t(labelKey) ?? (isPinned ? "Unpin tab" : "Pin tab");
      }
    }

    // Show only tab options
    this.contextMenu.querySelectorAll(".context-menu__item").forEach((item) => {
      if (item.dataset.context === "tab") {
        item.style.display = "block";
      } else {
        item.style.display = "none";
      }
    });

    // Hide separators
    this.contextMenu.querySelectorAll(".context-menu__separator").forEach((separator) => {
      separator.style.display = "none";
    });

    // Show menu at mouse position
    this.showMenuAt(e.pageX, e.pageY);

    // Apply i18n translations to the menu
    if (window.i18n && typeof window.i18n.applyTranslations === "function") {
      window.i18n.applyTranslations();
    }

    this.log("📑 Tab contextual menu shown");
  }

  showMenuAt(x, y) {
    this.contextMenu.style.display = "block";

    // Adjust position so it doesn't go off the screen
    const menuWidth = this.contextMenu.offsetWidth;
    const menuHeight = this.contextMenu.offsetHeight;
    const windowWidth = window.innerWidth;
    const windowHeight = window.innerHeight;

    let finalX = x;
    let finalY = y;

    if (x + menuWidth > windowWidth) {
      finalX = windowWidth - menuWidth - 10;
    }

    if (y + menuHeight > windowHeight) {
      finalY = windowHeight - menuHeight - 10;
    }

    this.contextMenu.style.left = `${finalX}px`;
    this.contextMenu.style.top = `${finalY}px`;
  }

  hideContextMenu() {
    this.contextMenu.style.display = "none";
    this.activeEditableElement = null;
    this.activeSelection = null;
    this.activeTabElement = null;
  }

  handleMenuAction(e) {
    const menuItem = e.target.closest(".context-menu__item");
    if (!menuItem || menuItem.classList.contains("disabled")) {
      return;
    }

    const action = menuItem.dataset.action;

    if (action === "pin-tab" && this.activeTabElement) {
      this.handlePinTab(this.activeTabElement);
    } else if (this.activeEditableElement) {
      this.handleTextAction(action);
    }

    this.hideContextMenu();
  }

  handleTextAction(action) {
    // Ensure the element has focus
    this.activeEditableElement.focus();

    // Restore selection if it exists
    if (this.activeSelection) {
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(this.activeSelection);
    }

    // Route format commands through Milkdown for markdown tabs
    const tabItem = this.activeEditableElement?.closest?.(".tab-list__item");
    const isMilkdown = tabItem?.dataset?.format === "milkdown" || tabItem?.dataset?.format === "markdown";
    const tabId = tabItem?.querySelector?.("input")?.id;
    if (isMilkdown && tabId && window.milkdownEditor?.hasEditor(tabId)) {
      // Format commands
      const milkdownActions = ["bold", "italic", "underline"];
      if (milkdownActions.includes(action)) {
        window.milkdownEditor.executeCommand(tabId, action);
        this.log(`📝 Milkdown command executed: ${action}`);
        return;
      }
      // Undo/Redo
      if (action === "undo") {
        window.milkdownEditor.undo(tabId);
        this.log(`📝 Milkdown undo executed`);
        return;
      }
      if (action === "redo") {
        window.milkdownEditor.redo(tabId);
        this.log(`📝 Milkdown redo executed`);
        return;
      }
      // Paste via ProseMirror
      if (action === "paste") {
        navigator.clipboard.readText().then((text) => {
          window.milkdownEditor.pasteText(tabId, text);
        });
        this.log(`📝 Milkdown paste executed`);
        return;
      }
    }

    // Legacy commands for contenteditable tabs
    switch (action) {
      case "copy":
      case "cut":
        document.execCommand(action, false, null);
        break;

      case "paste":
        navigator.clipboard.readText().then((text) => {
          this.activeEditableElement.focus();
          document.execCommand("insertText", false, text);
        });
        break;

      case "undo":
      case "redo":
        document.execCommand(action, false, null);
        break;

      case "bold":
        FormattingUtils.cycleBold();
        break;

      default:
        document.execCommand(action, false, null);
    }

    this.log(`📝 Text action executed: ${action}`);
  }

  handlePinTab(tabElement) {
    const isPinned = tabElement.classList.contains("pinned");
    const method = isPinned ? "unpinTab" : "pinTab";

    if (window.tabManager && typeof window.tabManager[method] === "function") {
      window.tabManager[method](tabElement);
    } else {
      this.log("⚠️ TabManager unavailable to pin/unpin tab");
    }
  }

  log(...args) {
    if (this.options.debug) {
    }
  }

  debug() {
    return {
      options: this.options,
      elements: {
        contextMenu: !!this.contextMenu,
        activeEditable: !!this.activeEditableElement,
        activeTab: !!this.activeTabElement,
      },
    };
  }
}
