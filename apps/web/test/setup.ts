import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { installMatchMedia } from "./matchMedia";
import { loadThemeScript } from "./themeScript";

window.scrollTo = () => {};
beforeEach(() => {
  installMatchMedia();
  document.documentElement.className = "";
  document.documentElement.style.colorScheme = "";
  loadThemeScript();
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
