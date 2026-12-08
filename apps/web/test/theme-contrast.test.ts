import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(import.meta.dirname, "..", "src", "styles.css"), "utf8");

/** `--<name>: #rrggbb;` pairs inside the first block that starts with `selector`. */
function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  const body = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map(([, k, v]) => [k!, v!.toLowerCase()]));
}
const channel = (hex: string, i: number) => {
  const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string) => 0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2);
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

describe.each([["sáng", tokens(":root")], ["tối", tokens(".dark")]])("token màu, theme %s", (_, t) => {
  it.each([
    ["fg", "canvas", 7], ["fg", "surface", 7], ["fg", "line", 7], ["muted", "canvas", 4.5], ["muted", "surface", 4.5],
    ["accent", "canvas", 4.5], ["accent", "surface", 4.5], ["on-accent", "accent", 4.5], ["danger", "canvas", 4.5],
    ["control", "canvas", 3], ["control", "surface", 3],
  ])("%s trên %s đạt %s:1", (fg, bg, min) => {
    expect(contrast(t[fg as string]!, t[bg as string]!)).toBeGreaterThanOrEqual(min as number);
  });
});

const ui = readFileSync(join(import.meta.dirname, "..", "src", "ui.tsx"), "utf8");
/** sRGB mix of two colours, as the browser paints a translucent fill. */
const blend = (fg: string, bg: string, alpha: number) =>
  "#" + [1, 3, 5].map((i) => Math.round(parseInt(fg.slice(i, i + 2), 16) * alpha + parseInt(bg.slice(i, i + 2), 16) * (1 - alpha))
    .toString(16).padStart(2, "0")).join("");

describe.each([["sáng", tokens(":root")], ["tối", tokens(".dark")]])("mục đang chọn, theme %s", (_, t) => {
  it.each(["surface", "canvas"])("chữ accent trên nền accent/10 (%s) đạt 4.5:1", (under) => {
    expect(contrast(t.accent!, blend(t.accent!, t[under]!, 0.1))).toBeGreaterThanOrEqual(4.5);
  });
});

describe("kiểu dùng chung", () => {
  it("không còn vạch accent bên trái", () => expect(ui).not.toContain("inset_2px"));
  it("select dùng mũi tên riêng, không dùng mũi tên hệ thống", () => {
    expect(css).toMatch(/\.select-box\s*\{[^}]*appearance:\s*none/);
    expect(css).toContain('url("data:image/svg+xml');
    expect(ui).toContain("SELECT = `${INPUT} select-box");
  });
});

describe.each([["sáng", tokens(":root")], ["tối", tokens(".dark")]])("nền ô nhập, theme %s", (_, t) => {
  it.each(["input-primary", "input-second"])("chữ đọc được trên %s", (bg) => {
    expect(contrast(t.fg!, t[bg]!)).toBeGreaterThanOrEqual(7);
    expect(contrast(t.muted!, t[bg]!)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t.danger!, t[bg]!)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("ô nhập dùng nền, không dùng viền", () => {
  const input = /export const INPUT =\s*"([^"]*)"/.exec(ui)![1]!.split(" ");
  it("viền trong suốt, nền tô", () => {
    expect(input).toContain("border-transparent");
    expect(input).toContain("bg-input-primary");
    expect(input).not.toContain("border-control");
  });
  it("focus chỉ có quầng mờ, không đổi viền, vẫn hiện ở High Contrast", () => {
    expect(input.filter((c) => c.startsWith("focus-visible:border"))).toEqual([]);
    expect(input).toContain("focus-visible:ring-3");
    expect(input).toContain("focus-visible:outline-transparent");
  });
});
