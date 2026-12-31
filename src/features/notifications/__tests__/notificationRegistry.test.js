import { describe, it, expect } from "vitest";
import { NotificationRegistry, getActiveNotification } from "../notificationRegistry.js";
import { NOTIFICATIONS } from "../notifications.data.js";

describe("NotificationRegistry", () => {
  it("reads notifications by id", () => {
    const reg = new NotificationRegistry(NOTIFICATIONS);
    const n = reg.byId("legacy-migration-0.5.10");
    expect(n).not.toBeNull();
    expect(n.id).toBe("legacy-migration-0.5.10");
  });

  it("returns active (undismissed) notification", () => {
    const reg = new NotificationRegistry(NOTIFICATIONS);
    const active = reg.active([]);
    expect(active.id).toBe("legacy-migration-0.5.10");
  });

  it("excludes dismissed ids", () => {
    const reg = new NotificationRegistry(NOTIFICATIONS);
    const active = reg.active(["legacy-migration-0.5.10"]);
    expect(active).toBeNull();
  });

  it("supports adding new notifications", () => {
    const reg = new NotificationRegistry([]);
    reg.add({ id: "new-1", version: "0.5.11", messageKey: "notification.x" });
    expect(reg.all()).toHaveLength(1);
    expect(reg.byId("new-1").id).toBe("new-1");
  });

  it("getActiveNotification helper works", () => {
    expect(getActiveNotification([]).id).toBe("legacy-migration-0.5.10");
    expect(getActiveNotification(["legacy-migration-0.5.10"])).toBeNull();
  });
});
