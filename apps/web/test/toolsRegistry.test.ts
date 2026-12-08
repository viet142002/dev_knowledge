import { Wrench } from "lucide-react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { availableTools, matchTools, TOOLS, toolById, toolBySlug, toolsByGroup, type ToolEntry } from "../src/modules/tools/registry";

const entry = (over: Partial<ToolEntry>): ToolEntry => ({
  id: "tmp-base64",
  slug: "tmp-base64",
  name: "Base64 Encode/Decode",
  description: "Temporary",
  group: "string",
  icon: Wrench,
  keywords: ["binary"],
  status: "available",
  load: async () => ({ default: () => null }),
  ...over,
});

describe("tool registry", () => {
  const original = [...TOOLS];
  const base64 = entry({});
  const soon = entry({ id: "tmp-soon", slug: "tmp-soon", name: "Tmp Soon", group: "regex", status: "soon" });
  beforeEach(() => {
    TOOLS.splice(0, TOOLS.length, base64, soon);
  });
  afterEach(() => {
    TOOLS.splice(0, TOOLS.length, ...original);
  });

  it("finds an entry by id and slug", () => {
    expect(toolById("tmp-base64")).toBe(base64);
    expect(toolBySlug("tmp-base64")).toBe(base64);
    expect(toolById("nope")).toBeUndefined();
    expect(toolBySlug("nope")).toBeUndefined();
  });
  it("lists only available tools, and only groups that have one", () => {
    expect(availableTools()).toEqual([base64]);
    expect(toolsByGroup()).toEqual([{ group: "string", tools: [base64] }]);
  });
  it("orders groups as GROUP_LABELS does", () => {
    TOOLS.push(entry({ id: "tmp-json", slug: "tmp-json", group: "json" }));
    expect(toolsByGroup().map((g) => g.group)).toEqual(["json", "string"]);
  });
  it("matches every word of the query against name and keywords", () => {
    expect(matchTools("  ")).toEqual([]);
    expect(matchTools("base 64")).toEqual([base64]);
    expect(matchTools("BINARY decode")).toEqual([base64]);
    expect(matchTools("base zzz")).toEqual([]);
  });
});

describe("registered tools", () => {
  it("have unique ids and slugs and complete metadata", () => {
    expect(new Set(TOOLS.map((t) => t.id)).size).toBe(TOOLS.length);
    expect(new Set(TOOLS.map((t) => t.slug)).size).toBe(TOOLS.length);
    for (const tool of TOOLS) {
      expect(tool.slug).toMatch(/^[a-z0-9-]+$/);
      expect(tool.name.trim()).not.toBe("");
      expect(tool.description.trim()).not.toBe("");
      expect(tool.keywords.length).toBeGreaterThan(0);
    }
  });
  it("are the ten of the spec, each loading a component", async () => {
    expect(TOOLS.map((t) => t.id).sort()).toEqual([
      "base64",
      "case-converter",
      "hash-generator",
      "json-formatter",
      "jwt-decoder",
      "markdown-preview",
      "string-compare",
      "timestamp",
      "url-codec",
      "uuid-generator",
    ]);
    for (const tool of TOOLS) expect((await tool.load()).default, tool.id).toBeTypeOf("function");
  });
});
