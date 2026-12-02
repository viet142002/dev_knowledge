import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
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
