import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { expect, it } from "vitest";

// These read the build output, so they need `npm run build` first (`npm test` does that).
const dist = resolve(__dirname, "../dist");
const assets = () => readdirSync(resolve(dist, "assets"));

it("bản build web không kéo theo Zod (Zod thử eval, vi phạm CSP)", () => {
  const scripts = assets().filter((name) => name.endsWith(".js"));
  expect(scripts.length).toBeGreaterThan(0);
  expect(scripts.filter((name) => readFileSync(resolve(dist, "assets", name), "utf8").includes("ZodObject"))).toEqual([]);
});

it("không có WebAssembly (CSP chặn, highlight dùng engine JavaScript)", () => {
  expect(assets().filter((name) => name.endsWith(".wasm"))).toEqual([]);
});

it("phần tải ban đầu dưới 250 KB gzip", () => {
  const html = readFileSync(resolve(dist, "index.html"), "utf8");
  // Everything the page itself asks for, including preloaded modules.
  const files = [...html.matchAll(/(?:src|href)="\/([^"]+\.(?:js|css))"/g)].map((match) => match[1]!);
  expect(files.length).toBeGreaterThanOrEqual(3);
  const bytes = files.reduce((sum, file) => sum + gzipSync(readFileSync(resolve(dist, file))).length, 0);
  expect(bytes).toBeLessThan(250 * 1024);
});

it("cmdk nằm ngoài bundle đầu, trong một chunk riêng", () => {
  const html = readFileSync(resolve(dist, "index.html"), "utf8");
  const initial = new Set([...html.matchAll(/(?:src|href)="\/assets\/([^"]+\.js)"/g)].map((match) => match[1]!));
  const hasCmdk = (name: string) => readFileSync(resolve(dist, "assets", name), "utf8").includes("cmdk-input");
  const scripts = assets().filter((name) => name.endsWith(".js"));
  expect([...initial].filter(hasCmdk)).toEqual([]);
  expect(scripts.filter((name) => !initial.has(name)).some(hasCmdk)).toBe(true);
});
