// src/features/notifications/notificationRegistry.js
// Modular registry so future notifications can be added without rewriting UI.

import { NOTIFICATIONS, getActiveNotification } from "./notifications.data.js";

export class NotificationRegistry {
  constructor(notifications = NOTIFICATIONS) {
    this.notifications = Array.isArray(notifications) ? [...notifications] : [];
  }

  all() {
    return [...this.notifications];
  }

  byId(id) {
    return this.notifications.find((n) => n.id === id) || null;
  }

  active(dismissedIds = []) {
    const dismissed = Array.isArray(dismissedIds) ? dismissedIds : [];
    return this.notifications.find((n) => !dismissed.includes(n.id)) || null;
  }

  add(notification) {
    if (notification && notification.id) {
      this.notifications.push(notification);
    }
    return this;
  }
}

export { getActiveNotification };
