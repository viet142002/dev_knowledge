import { cleanup, configure } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { httpConfig } from "../src/api/httpClient";
import { publicDefault } from "./api";
import { installMatchMedia } from "./matchMedia";
import { loadThemeScript } from "./themeScript";

// The first render in a file takes over a second when the whole suite runs in parallel.
configure({ asyncUtilTimeout: 5000 });

window.scrollTo = () => {};
// CodeMirror measures text; jsdom has no layout to measure.
Range.prototype.getClientRects ??= () => Object.assign([], { item: () => null }) as unknown as DOMRectList;
Range.prototype.getBoundingClientRect ??= () => ({ x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }) as DOMRect;
Element.prototype.scrollIntoView ??= () => {};
// jsdom does not implement these two.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.open = false;
  this.dispatchEvent(new Event("close"));
};
beforeEach(() => {
  // Retrying would double every failing request a test counts, and wait for nothing.
  httpConfig.retryDelaysMs = [];
  installMatchMedia();
  document.documentElement.className = "";
  document.documentElement.style.colorScheme = "";
  loadThemeScript();
  // Signed out and an empty library unless a test stubs its own API.
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => publicDefault(String(input))));
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
// cmdk observes the size of its list; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
