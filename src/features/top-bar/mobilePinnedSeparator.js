// src/features/top-bar/mobilePinnedSeparator.js
// Milestone 0.5.9 — Mobile list mode: the pinned/unpinned boundary.
//
// On desktop a pinned note collapses to a star-only sliver (TabList.scss
// narrows the label to 40px and hides the title). In list mode that sliver is
// wrong: pinned notes keep their full row and their title, they are grouped at
// the top of the list and separated from the rest by a rule.
//
// Ordering is not owned here — tabManager.reorderTabs() already moves pinned
// rows to the top. This controller owns only the DOM rule that marks the
// boundary, and it exists exclusively inside the <=768px band: the desktop tab
// strip (and the sortable drag-and-drop engine that scans its children) never
// sees an extra node.

import { devLogger } from "../../lib/scripts/utils/devLogger.js";

export const PINNED_SEPARATOR_CLASS = "tn-pinned-separator";
export const PINNED_SEPARATOR_SELECTOR = `.${PINNED_SEPARATOR_CLASS}`;

const ROW_SELECTOR = ".tab-list__item";
const PINNED_CLASS = "pinned";
const MOBILE_QUERY = "(max-width: 768px)";

/**
 * True only when a boundary actually exists to draw: at least one pinned row
 * AND at least one unpinned row. A fully pinned (or fully unpinned) list has
 * nothing to separate.
 * @param {Array<Element>|null} items
 * @returns {boolean}
 */
export function shouldShowPinnedSeparator(items) {
  if (!Array.isArray(items) || items.length === 0) return false;

  let pinned = 0;
  items.forEach((item) => {
    if (item?.classList?.contains?.(PINNED_CLASS)) pinned += 1;
  });

  return pinned > 0 && pinned < items.length;
}

/**
 * Remove every separator currently mounted in the list.
 * @param {Element|null} tabList
 * @returns {number} how many nodes were removed
 */
export function removePinnedSeparators(tabList) {
  if (!tabList?.querySelectorAll) return 0;

  const mounted = Array.from(tabList.querySelectorAll(PINNED_SEPARATOR_SELECTOR));
  mounted.forEach((separator) => separator.remove());
  return mounted.length;
}

/**
 * Rebuild the boundary rule: drop any stale separator, then insert exactly one
 * between the last pinned row and the first unpinned one.
 * Idempotent by construction.
 * @param {Element|null} tabList
 * @returns {HTMLHRElement|null} the separator now in the document, or null
 */
export function syncPinnedSeparator(tabList) {
  if (!tabList?.querySelectorAll) return null;

  removePinnedSeparators(tabList);

  const items = Array.from(tabList.querySelectorAll(ROW_SELECTOR));
  if (!shouldShowPinnedSeparator(items)) return null;

  const firstUnpinned = items.find((item) => !item.classList.contains(PINNED_CLASS));
  // Only inject where insertBefore is meaningful (the row is a direct child)
  if (!firstUnpinned || firstUnpinned.parentNode !== tabList) return null;

  const separator = document.createElement("hr");
  separator.className = PINNED_SEPARATOR_CLASS;
  separator.setAttribute("data-tn-pinned-separator", "");
  // Pure presentation: the boundary must never be announced by screen readers
  separator.setAttribute("aria-hidden", "true");

  tabList.insertBefore(separator, firstUnpinned);
  return separator;
}

export class MobilePinnedSeparator {
  constructor(options = {}) {
    this.options = { debug: true, ...options };

    this.tabList = null;
    this.initialized = false;

    this.mobileMedia = null;
    this.boundRefresh = null;
    this.boundClick = null;
  }

  /**
   * @returns {this}
   */
  async init() {
    this.tabList = document.querySelector(".tab-list");
    if (!this.tabList) {
      this.log("Tab list not found — pinned separator unavailable");
      return this;
    }

    this.mobileMedia =
      typeof window.matchMedia === "function"
        ? window.matchMedia(MOBILE_QUERY)
        : null;

    this.boundRefresh = () => this.refresh();

    // Rows are created, deleted, restored and reordered under a single event.
    document.addEventListener("tabsChanged", this.boundRefresh);
    this.mobileMedia?.addEventListener?.("change", this.boundRefresh);

    // Pin toggles deliberately do NOT dispatch tabsChanged (the handler never
    // does), so the delegated toggle is observed directly.
    this.boundClick = (event) => {
      if (event.target?.closest?.(".pin-tab")) this.refresh();
    };
    this.tabList.addEventListener("click", this.boundClick);

    this.refresh();
    this.initialized = true;
    this.log("initialized");
    return this;
  }

  /** @returns {boolean} true inside the <=768px mobile list band */
  isMobile() {
    if (this.mobileMedia) return this.mobileMedia.matches === true;
    return typeof window !== "undefined" && window.innerWidth <= 768;
  }

  /**
   * Reconcile the boundary with the current rows and viewport.
   * @returns {HTMLHRElement|null}
   */
  refresh() {
    if (!this.tabList) return null;

    if (!this.isMobile()) {
      removePinnedSeparators(this.tabList);
      return null;
    }

    return syncPinnedSeparator(this.tabList);
  }

  destroy() {
    if (this.boundRefresh) {
      document.removeEventListener("tabsChanged", this.boundRefresh);
      this.mobileMedia?.removeEventListener?.("change", this.boundRefresh);
    }
    if (this.tabList && this.boundClick) {
      this.tabList.removeEventListener("click", this.boundClick);
    }
    removePinnedSeparators(this.tabList);

    this.boundRefresh = null;
    this.boundClick = null;
    this.mobileMedia = null;
    this.tabList = null;
    this.initialized = false;
  }

  log(...args) {
    if (this.options.debug) {
      devLogger.log("[MobilePinnedSeparator]", ...args);
    }
  }
}
