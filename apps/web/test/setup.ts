import { cleanup, configure } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { installMatchMedia } from "./matchMedia";
import { loadThemeScript } from "./themeScript";

// The first render in a file takes over a second when the whole suite runs in parallel.
configure({ asyncUtilTimeout: 5000 });

window.scrollTo = () => {};
// jsdom does not implement these two.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.open = false;
  this.dispatchEvent(new Event("close"));
};
beforeEach(() => {
  installMatchMedia();
  document.documentElement.className = "";
  document.documentElement.style.colorScheme = "";
  loadThemeScript();
  // Signed out unless a test stubs its own API.
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ authenticated: false })));
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
