// src/features/notifications/notifications.data.js
// Hardcoded (one-time) notification registry. Future notifications can be
// appended to NOTIFICATIONS; the UI reads the first undismissed one.

export const NOTIFICATIONS = [
  {
    id: "legacy-migration-0.5.10",
    version: "0.5.10",
    messageKey: "notification.legacy-migration.message",
  },
];

export function getActiveNotification(dismissedIds = []) {
  const dismissed = Array.isArray(dismissedIds) ? dismissedIds : [];
  return NOTIFICATIONS.find((n) => !dismissed.includes(n.id)) || null;
}
