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

const chunksWith = (marker: string) => {
  const html = readFileSync(resolve(dist, "index.html"), "utf8");
  const initial = new Set([...html.matchAll(/(?:src|href)="\/assets\/([^"]+\.js)"/g)].map((match) => match[1]!));
  expect(initial.size).toBeGreaterThan(0);
  const found = assets().filter((name) => name.endsWith(".js") && readFileSync(resolve(dist, "assets", name), "utf8").includes(marker));
  return { initial: found.filter((name) => initial.has(name)), lazy: found.filter((name) => !initial.has(name)) };
};

it("thư viện diff chỉ nằm trong một chunk riêng, ngoài bundle đầu", () => {
  // An error message inside the library's word tokenizer: minification keeps it.
  const { initial, lazy } = chunksWith("segmenter passed must have a granularity");
  expect(initial).toEqual([]);
  expect(lazy).toHaveLength(1);

  // The core every diff function shares: an option name, which minification keeps.
  const core = chunksWith("oneChangePerToken");
  expect(core.initial).toEqual([]);
  expect(core.lazy).toHaveLength(1);
  const [compare] = chunksWith("Ignore line endings").lazy;
  const holder = core.lazy[0]!;
  expect(holder === compare || readFileSync(resolve(dist, "assets", compare!), "utf8").includes(holder)).toBe(true);
});

// One string per tool that only its own code has. Names and descriptions will not do: the registry is in the first load.
it.each([
  ["json-formatter", "This JSON is too deeply nested"],
  ["string-compare", "Ignore line endings"],
  ["base64", "URL-safe"],
  ["url-codec", "Malformed % sequence"],
  ["case-converter", "CONSTANT_CASE"],
  ["markdown-preview", "Too many quotes or list items"],
  ["jwt-decoder", "Signature is not verified"],
  ["hash-generator", "Text is too large to hash"],
  ["timestamp", "Read in the time zone chosen above"],
  ["uuid-generator", "Random UUIDs are not available"],
])("tool %s không nằm trong bundle đầu", (_id, marker) => {
  const { initial, lazy } = chunksWith(marker);
  expect(initial).toEqual([]);
  expect(lazy.length).toBeGreaterThan(0);
});
