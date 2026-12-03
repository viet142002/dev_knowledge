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
