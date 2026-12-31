// src/features/notifications/notification-bell.js
// One-time notification bell: desktop (sidebar) + mobile (floating).
// Dismissal persists in localStorage per notification id.

import { devLogger } from "../../lib/scripts/utils/devLogger.js";
import { getActiveNotification } from "./notifications.data.js";

const STORAGE_KEY = "dismissedNotifications";

export class NotificationBell {
  constructor(options = {}) {
    this.options = { debug: true, ...options };
    this.desktopBell = null;
    this.mobileBell = null;
    this.modal = null;
    this.acceptBtn = null;
    this.messageEl = null;
    this.boundKeydown = null;
  }

  init() {
    this.desktopBell = document.querySelector(".notification-bell--desktop");
    this.mobileBell = document.querySelector(".notification-bell--mobile");
    this.modal = document.getElementById("notification-modal");
    if (this.modal) {
      this.acceptBtn = this.modal.querySelector("[data-notification-accept]");
      this.messageEl = this.modal.querySelector("[data-notification-message]");
    }

    const bells = [this.desktopBell, this.mobileBell].filter(Boolean);
    bells.forEach((bell) => {
      bell.addEventListener("click", (e) => {
        e.preventDefault();
        this.open();
      });
    });

    if (this.acceptBtn) {
      this.acceptBtn.addEventListener("click", () => this.accept());
    }

    if (this.modal) {
      const closeBtn = this.modal.querySelector("[data-notification-close]");
      if (closeBtn) closeBtn.addEventListener("click", () => this.dismissAndClose());
    }

    this.boundKeydown = (e) => {
      if (e.key === "Escape" && this.modal && this.modal.open) {
        e.preventDefault();
        this.dismissAndClose();
      }
    };
    document.addEventListener("keydown", this.boundKeydown);

    this.updateVisibility();
    this.log("NotificationBell initialized");
    return this;
  }

  getDismissed() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  setDismissed(ids) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    } catch {
      // ignore
    }
  }

  activeNotification() {
    return getActiveNotification(this.getDismissed());
  }

  updateVisibility() {
    const active = this.activeNotification();
    const visible = !!active;
    [this.desktopBell, this.mobileBell].filter(Boolean).forEach((bell) => {
      bell.style.display = visible ? "" : "none";
      bell.classList.toggle("is-visible", visible);
      bell.setAttribute("aria-hidden", visible ? "false" : "true");
    });
    if (this.messageEl && active) {
      // resolve message via i18n if possible
      let text = "";
      try {
        const translated = window.i18n?.t?.(active.messageKey);
        if (typeof translated === "string" && translated && translated !== active.messageKey) text = translated;
      } catch {
        // ignore
      }
      if (!text) text = active.messageKey;
      this.messageEl.textContent = text;
      this.messageEl.setAttribute("data-i18n", active.messageKey);
    }
  }

  open() {
    const active = this.activeNotification();
    if (!active || !this.modal) return;
    // update message
    this.updateVisibility();
    if (typeof this.modal.showModal === "function") {
      try {
        this.modal.showModal();
      } catch {
        this.modal.setAttribute("open", "");
      }
    } else {
      this.modal.setAttribute("open", "");
    }
    // outside-click dismissal (backdrop)
    this._outsideClick = (e) => {
      const bell = e.target.closest && e.target.closest(".notification-bell");
      if (bell) return;
      const container = this.modal.querySelector(".notification-modal__container");
      if (container && !container.contains(e.target)) {
        this.dismissAndClose();
      }
    };
    document.addEventListener("click", this._outsideClick, true);
    // focus accept button
    setTimeout(() => {
      if (this.acceptBtn) this.acceptBtn.focus();
    }, 50);
  }

  accept() {
    this.dismissAndClose();
  }

  dismissAndClose() {
    const active = this.activeNotification();
    if (active) {
      const dismissed = this.getDismissed();
      if (!dismissed.includes(active.id)) dismissed.push(active.id);
      this.setDismissed(dismissed);
    }
    if (this._outsideClick) {
      document.removeEventListener("click", this._outsideClick, true);
      this._outsideClick = null;
    }
    if (this.modal) {
      if (typeof this.modal.close === "function") {
        try {
          this.modal.close();
        } catch {
          this.modal.removeAttribute("open");
        }
      } else {
        this.modal.removeAttribute("open");
      }
    }
    this.updateVisibility();
  }

  destroy() {
    if (this.boundKeydown) {
      document.removeEventListener("keydown", this.boundKeydown);
      this.boundKeydown = null;
    }
  }

  log(...args) {
    if (this.options.debug) devLogger.log("[NotificationBell]", ...args);
  }
}
