// src/features/top-bar/mobileEmptyState.js
// Milestone 0.5.9 — Mobile list mode: the welcome art yields to the notes.
//
// `#tn-empty-state` is the doodle welcome card (components/EmptyState.astro).
// On desktop it is background art behind a narrow tab strip, but the mobile
// list occupies the whole viewport, so once a note exists the art would sit
// underneath the rows and bleed through the rounded card edges.
//
// Contract: hidden on mobile while at least one note exists, visible while the
// list is empty. Above 768px the art is left exactly as authored — this module
// removes every trace of its own intervention when it hands the DOM back.

import { devLogger } from "../../lib/scripts/utils/devLogger.js";

export const EMPTY_STATE_ID = "tn-empty-state";
export const EMPTY_STATE_HIDDEN_ATTR = "data-tn-empty-state";

const ROW_SELECTOR = ".tab-list__item";
const MOBILE_QUERY = "(max-width: 768px)";

/**
 * The whole decision, as a pure function.
 * @param {{ isMobile?: boolean, noteCount?: number }} state
 * @returns {boolean} true when the welcome art must be hidden
 */
export function shouldHideEmptyState(state) {
  if (!state) return false;
  return Boolean(state.isMobile) && Number(state.noteCount) > 0;
}

/**
 * @param {Element|null} tabList
 * @returns {number} how many notes the list currently holds
 */
export function countNotes(tabList) {
  return tabList?.querySelectorAll?.(ROW_SELECTOR)?.length ?? 0;
}

export class MobileEmptyState {
  constructor(options = {}) {
    this.options = { debug: true, ...options };

    this.root = null;
    this.tabList = null;
    this.initialized = false;

    this.mobileMedia = null;
    this.boundRefresh = null;
  }

  /**
   * @returns {this}
   */
  async init() {
    this.root = document.getElementById(EMPTY_STATE_ID);
    if (!this.root) {
      this.log("Empty state not mounted — nothing to reconcile");
      return this;
    }

    this.tabList = document.querySelector(".tab-list");

    this.mobileMedia =
      typeof window.matchMedia === "function"
        ? window.matchMedia(MOBILE_QUERY)
        : null;

    this.boundRefresh = () => this.refresh();

    // Every structural change in the list (create, delete, restore) funnels
    // through this event.
    document.addEventListener("tabsChanged", this.boundRefresh);
    this.mobileMedia?.addEventListener?.("change", this.boundRefresh);

    this.refresh();
    this.initialized = true;
    this.log("initialized");
    return this;
  }

  /** @returns {boolean} true inside the <=768px mobile band */
  isMobile() {
    if (this.mobileMedia) return this.mobileMedia.matches === true;
    return typeof window !== "undefined" && window.innerWidth <= 768;
  }

  /**
   * Reconcile the welcome art with the current notes and viewport.
   * Inline `display` is used on purpose: the element relies on the `flex`
   * utility class, which outranks the `[hidden]` attribute.
   * @returns {boolean} whether the art is hidden now
   */
  refresh() {
    if (!this.root) return false;

    const hide = shouldHideEmptyState({
      isMobile: this.isMobile(),
      noteCount: countNotes(this.tabList),
    });

    if (hide) {
      this.root.style.setProperty("display", "none");
      this.root.setAttribute(EMPTY_STATE_HIDDEN_ATTR, "hidden");
    } else {
      this.root.style.removeProperty("display");
      this.root.removeAttribute(EMPTY_STATE_HIDDEN_ATTR);
    }

    return hide;
  }

  destroy() {
    if (this.boundRefresh) {
      document.removeEventListener("tabsChanged", this.boundRefresh);
      this.mobileMedia?.removeEventListener?.("change", this.boundRefresh);
    }

    // Never leave the authored markup in a mutated state.
    if (this.root) {
      this.root.style.removeProperty("display");
      this.root.removeAttribute(EMPTY_STATE_HIDDEN_ATTR);
    }

    this.boundRefresh = null;
    this.mobileMedia = null;
    this.root = null;
    this.tabList = null;
    this.initialized = false;
  }

  log(...args) {
    if (this.options.debug) {
      devLogger.log("[MobileEmptyState]", ...args);
    }
  }
}
