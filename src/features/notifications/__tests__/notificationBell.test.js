import { describe, it, expect, beforeEach, vi } from "vitest";
import { NotificationBell } from "../notification-bell.js";

const localStorageMock = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
};
vi.stubGlobal("localStorage", localStorageMock);

describe("NotificationBell", () => {
  let bell;

  beforeEach(() => {
    vi.clearAllMocks();
    localStorageMock.getItem.mockReturnValue(null);
    localStorageMock.setItem.mockImplementation((k, v) => {
      localStorageMock.getItem.mockReturnValue(v);
    });
    document.body.innerHTML = `
      <button class="notification-bell notification-bell--desktop"></button>
      <button class="notification-bell notification-bell--mobile"></button>
      <dialog id="notification-modal">
        <p data-notification-message></p>
        <button data-notification-accept>Accept</button>
        <button data-notification-close>Close</button>
      </dialog>
    `;
    bell = new NotificationBell({ debug: false });
    bell.init();
  });

  it("is visible when there is an undismissed notification", () => {
    const desktop = document.querySelector(".notification-bell--desktop");
    expect(desktop.style.display).not.toBe("none");
  });

  it("dismissal persists and hides bell", () => {
    bell.dismissAndClose();
    expect(localStorageMock.setItem).toHaveBeenCalledWith("dismissedNotifications", expect.any(String));
    const stored = JSON.parse(localStorageMock.setItem.mock.calls[0][1]);
    expect(stored).toContain("legacy-migration-0.5.10");
    // updateVisibility applied
    const desktop = document.querySelector(".notification-bell--desktop");
    expect(desktop.style.display).toBe("none");
  });

  it("does not reappear on reload (dismissed id present)", () => {
    localStorageMock.getItem.mockReturnValue(JSON.stringify(["legacy-migration-0.5.10"]));
    const bell2 = new NotificationBell({ debug: false });
    // re-init DOM
    bell2.init();
    const desktop = document.querySelector(".notification-bell--desktop");
    expect(desktop.style.display).toBe("none");
  });

  it("modal opens and closes on Accept", () => {
    const modal = document.getElementById("notification-modal");
    modal.showModal = vi.fn();
    modal.close = vi.fn();
    bell.open();
    expect(modal.showModal).toHaveBeenCalled();
    bell.accept();
    expect(modal.close).toHaveBeenCalled();
  });
});
