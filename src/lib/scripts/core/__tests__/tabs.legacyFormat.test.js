import { describe, it, expect, beforeEach, vi } from "vitest";
import { TabManager } from "../tabs.js";

const localStorageMock = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
};
vi.stubGlobal("localStorage", localStorageMock);

const i18nMock = { t: vi.fn((k) => k), getLang: vi.fn(() => "en") };
vi.stubGlobal("window", { i18n: i18nMock });

describe("TabManager - legacy format marking", () => {
  let tabManager;

  beforeEach(() => {
    vi.clearAllMocks();
    localStorageMock.getItem.mockReturnValue(null);
    tabManager = new TabManager({ enablePersistence: true, enableCreation: true, enableAutoSave: true, debug: false });
    tabManager.tabList = { querySelectorAll: vi.fn(() => []), querySelector: vi.fn(), insertBefore: vi.fn(), contains: vi.fn(() => true), appendChild: vi.fn() };
    tabManager.createTabButton = {};
    tabManager.createTabElement = TabManager.prototype.createTabElement;
  });

  it("new tabs are marked format milkdown", () => {
    tabManager.tabList.querySelectorAll = vi.fn(() => []);
    const tab = tabManager.createTab("New tab");
    expect(tab.format).toBe("milkdown");
  });

  it("restore marks tabs without milkdown format as legacy", () => {
    const saved = [{ id: "body-tab-1", name: "Legacy", content: "<p>x</p>", isPinned: false }];
    localStorageMock.getItem.mockReturnValue(JSON.stringify(saved));
    tabManager.tabList.querySelectorAll = vi.fn(() => []);
    tabManager.restoreTabs();
    expect(tabManager.tabsData[0].format).toBe("legacy");
  });

  it("restore migrates markdown format to milkdown", () => {
    const saved = [{ id: "body-tab-1", name: "MD", content: "# hi", format: "markdown", isPinned: false }];
    localStorageMock.getItem.mockReturnValue(JSON.stringify(saved));
    tabManager.tabList.querySelectorAll = vi.fn(() => []);
    tabManager.restoreTabs();
    expect(tabManager.tabsData[0].format).toBe("milkdown");
  });
});
