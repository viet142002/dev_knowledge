import { readdirSync, readFileSync } from "node:fs";
import { join, posix, relative } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(import.meta.dirname, "..", "src");
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(join(dir, entry.name)) : /\.tsx?$/.test(entry.name) ? [join(dir, entry.name)] : [],
  );
const sources = files(SRC).map((path) => ({
  path: relative(SRC, path).replaceAll("\\", "/"),
  text: readFileSync(path, "utf8"),
}));
const offenders = (matches: (file: { path: string; text: string }) => boolean) =>
  sources.filter(matches).map((file) => file.path);

describe("web api layer", () => {
  it("only httpClient calls fetch", () => {
    expect(offenders(({ path, text }) => path !== "api/httpClient.ts" && /(?<![.\w])fetch\(/.test(text))).toEqual([]);
  });
  it("only endpoints knows the API base path", () => {
    expect(offenders(({ path, text }) => path !== "api/endpoints.ts" && text.includes("/api/v1"))).toEqual([]);
  });
  it("only services and the query layer reach httpClient's request", () => {
    expect(
      offenders(({ path, text }) => !path.startsWith("api/") && /\brequest\b.*from ".*httpClient"/.test(text)),
    ).toEqual([]);
  });
  it("nothing imports the retired api/client module", () => {
    expect(offenders(({ text }) => /from "[./]+\/(api\/)?client"/.test(text) || /from "\.\/client"/.test(text))).toEqual([]);
  });
  it("modules and pages hold no API path", () => {
    const apiPath = /["`]\/(admin|knowledge|categories|tags|auth)(\/|\?|["`])/;
    expect(
      offenders(({ path, text }) => /^(modules|pages)\//.test(path) && text.split("\n").some((line) => apiPath.test(line) && /\b(api|request)\(/.test(line))),
    ).toEqual([]);
  });
  it("modules and pages build no query keys by hand", () => {
    expect(offenders(({ path, text }) => /^(modules|pages)\//.test(path) && /queryKey: \[/.test(text))).toEqual([]);
  });
});

describe("developer tools stay in the browser", () => {
  const inTools = (matches: (file: { path: string; text: string }) => boolean) =>
    offenders((file) => file.path.startsWith("modules/tools/") && matches(file));

  it("scans the tool sources", () => {
    expect(sources.filter(({ path }) => path.startsWith("modules/tools/")).length).toBeGreaterThanOrEqual(10);
  });
  it("make no network call", () => {
    const network = /(?<![.\w])fetch\(|\b(window|globalThis)\.fetch\b|\b(XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b/;
    expect(inTools(({ text }) => network.test(text))).toEqual([]);
  });
  it("import nothing from the API layer, knowledge or admin", () => {
    // Specifiers are resolved against the file, so "../knowledge" is caught as well as a longer path.
    const imports = /(?:\bfrom|\bimport)\s*\(?\s*["'](\.[^"']*)["']/g;
    expect(
      inTools(({ path, text }) =>
        [...text.matchAll(imports)].some((match) =>
          /^(api|modules\/knowledge|modules\/admin)(\/|$)/.test(posix.join(posix.dirname(path), match[1]!)),
        ),
      ),
    ).toEqual([]);
  });
  it("neither read nor write the query string or hash", () => {
    expect(inTools(({ text }) => /location\.(search|hash)|useSearchParams/.test(text))).toEqual([]);
  });
  it("load nothing by URL and never navigate", () => {
    const leaks = /<img|<iframe|\bnew Image\b|window\.open|location\.(href|assign|replace)|\buseLocation\b|\bnavigate\(|\bhistory\.\w|\bURLSearchParams\b/;
    expect(inTools(({ text }) => leaks.test(text))).toEqual([]);
  });
  it("store only through useToolPrefs", () => {
    const storage = /localStorage|sessionStorage|indexedDB|document\.cookie/;
    expect(inTools(({ path, text }) => path !== "modules/tools/useToolPrefs.ts" && storage.test(text))).toEqual([]);
  });
  it("evaluate no code", () => {
    expect(inTools(({ text }) => /\beval\(|\bnew Function\(/.test(text))).toEqual([]);
  });
});
