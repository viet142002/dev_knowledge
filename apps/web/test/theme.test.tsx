import { act, fireEvent, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { setMedia } from "./matchMedia";
import { renderAt } from "./render";
import { loadThemeScript } from "./themeScript";

const DARK = "(prefers-color-scheme: dark)";
const isDark = () => document.documentElement.classList.contains("dark");

describe("theme.js", () => {
  it.each([
    [null, false, false], [null, true, true], ["light", true, false],
    ["dark", false, true], ["system", true, true], ["purple", true, true],
  ])("lưu %s, hệ thống tối %s: tối = %s", (stored, systemDark, expected) => {
    if (stored) localStorage.setItem("devspace.theme", stored);
    setMedia(DARK, systemDark);
    loadThemeScript();
    expect(isDark()).toBe(expected);
    expect(document.documentElement.style.colorScheme).toBe(expected ? "dark" : "light");
  });
  it("giá trị lạ được đọc là system", () => {
    localStorage.setItem("devspace.theme", "purple");
    loadThemeScript();
    expect(window.devspaceTheme.get()).toBe("system");
  });
  it("System đổi theo hệ thống", () => {
    setMedia(DARK, true);
    expect(isDark()).toBe(true);
    setMedia(DARK, false);
    expect(isDark()).toBe(false);
  });
  it("chọn Light thì hệ thống đổi cũng giữ nguyên", () => {
    window.devspaceTheme.set("light");
    setMedia(DARK, true);
    expect(isDark()).toBe(false);
  });
  it("set lưu lại và áp ngay", () => {
    window.devspaceTheme.set("dark");
    expect(localStorage.getItem("devspace.theme")).toBe("dark");
    expect(isDark()).toBe(true);
  });
  it("localStorage bị chặn vẫn chạy", () => {
    for (const method of ["getItem", "setItem"] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => { throw new Error("blocked"); });
    }
    setMedia(DARK, true);
    loadThemeScript();
    expect(isDark()).toBe(true);
    window.devspaceTheme.set("light");
    expect(isDark()).toBe(false);
    expect(window.devspaceTheme.get()).toBe("light");
  });
  it("index.html tải theme.js trước app, không có inline script", () => {
    const html = readFileSync(resolve(__dirname, "../index.html"), "utf8");
    const scripts = [...new DOMParser().parseFromString(html, "text/html").querySelectorAll("script")];
    expect(scripts.map((s) => [s.getAttribute("src"), s.textContent?.trim(), s.parentElement?.tagName])[0])
      .toEqual(["/theme.js", "", "HEAD"]);
    expect(scripts.every((s) => s.hasAttribute("src"))).toBe(true);
    expect(scripts[0]!.hasAttribute("defer") || scripts[0]!.hasAttribute("async") || scripts[0]!.type === "module").toBe(false);
  });
});

describe("Settings", () => {
  const radio = (name: string) => screen.getByRole("radio", { name }) as HTMLInputElement;
  it("chọn theme áp ngay và còn sau khi mở lại", async () => {
    const router = renderAt("/settings");
    await screen.findByRole("group", { name: "Theme" });
    expect(radio("System").checked).toBe(true);
    fireEvent.click(radio("Dark"));
    expect(radio("Dark").checked).toBe(true);
    expect(isDark()).toBe(true);
    await act(() => router.navigate("/"));
    await act(() => router.navigate("/settings"));
    expect(radio("Dark").checked).toBe(true);
    expect(radio("Light").checked).toBe(false);
  });
});

describe("nút theme trên header", () => {
  it("xoay System, Light, Dark và radio ở Settings đi theo", async () => {
    renderAt("/settings");
    await screen.findByRole("group", { name: "Theme" });
    const radio = (name: string) => screen.getByRole("radio", { name }) as HTMLInputElement;
    fireEvent.click(screen.getByRole("button", { name: "Theme: System" }));
    expect(radio("Light").checked).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Theme: Light" }));
    expect(radio("Dark").checked).toBe(true);
    expect(isDark()).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Theme: Dark" }));
    expect(radio("System").checked).toBe(true);
  });
});
