import { normalizeText } from "@devspace/shared";
import { Binary, Braces, CaseSensitive, Clock, FileText, Fingerprint, GitCompareArrows, Hash, KeyRound, Link2, type LucideIcon } from "lucide-react";
import type { ComponentType } from "react";

export type ToolGroup = "json" | "string" | "token" | "regex" | "datetime" | "generators";

export const GROUP_LABELS: Record<ToolGroup, string> = {
  json: "JSON",
  string: "String",
  token: "Token",
  regex: "Regex",
  datetime: "Date & Time",
  generators: "Generators",
};

export interface ToolEntry {
  id: string;
  slug: string;
  name: string;
  description: string;
  group: ToolGroup;
  icon: LucideIcon;
  keywords: string[];
  status: "available" | "soon";
  load: () => Promise<{ default: ComponentType }>;
}

export const TOOLS: ToolEntry[] = [
  {
    id: "json-formatter",
    slug: "json-formatter",
    name: "JSON Formatter",
    description: "Format, minify and validate JSON",
    group: "json",
    icon: Braces,
    keywords: ["json", "format", "minify", "validate", "pretty"],
    status: "available",
    load: () => import("./json-formatter/Tool"),
  },
  {
    id: "case-converter",
    slug: "case-converter",
    name: "Case Converter",
    description: "Switch text between camel, snake, kebab and other cases",
    group: "string",
    icon: CaseSensitive,
    keywords: ["camel", "snake", "kebab", "pascal", "rename"],
    status: "available",
    load: () => import("./case-converter/Tool"),
  },
  {
    id: "base64",
    slug: "base64",
    name: "Base64 Encode/Decode",
    description: "Encode text to Base64 or decode it back, with UTF-8 support",
    group: "string",
    icon: Binary,
    keywords: ["base64", "encode", "decode", "btoa", "atob"],
    status: "available",
    load: () => import("./base64/Tool"),
  },
  {
    id: "string-compare",
    slug: "string-compare",
    name: "String Compare",
    description: "See the lines and words that differ between two texts",
    group: "string",
    icon: GitCompareArrows,
    keywords: ["diff", "compare", "text", "difference"],
    status: "available",
    load: () => import("./string-compare/Tool"),
  },
  {
    id: "jwt-decoder",
    slug: "jwt-decoder",
    name: "JWT Decoder",
    description: "Read the header, payload and time claims of a JWT",
    group: "token",
    icon: KeyRound,
    keywords: ["jwt", "token", "bearer", "claims", "decode"],
    status: "available",
    load: () => import("./jwt-decoder/Tool"),
  },
  {
    id: "url-codec",
    slug: "url-codec",
    name: "URL Encode/Decode",
    description: "Percent-encode text for URLs or decode it back",
    group: "string",
    icon: Link2,
    keywords: ["url", "uri", "percent", "encode", "decode", "query"],
    status: "available",
    load: () => import("./url-codec/Tool"),
  },
  {
    id: "hash-generator",
    slug: "hash-generator",
    name: "Hash Generator",
    description: "SHA-1, SHA-256, SHA-384 and SHA-512 digests of text",
    group: "token",
    icon: Hash,
    keywords: ["hash", "sha", "sha256", "digest", "checksum"],
    status: "available",
    load: () => import("./hash-generator/Tool"),
  },
  {
    id: "uuid-generator",
    slug: "uuid-generator",
    name: "UUID Generator",
    description: "Random version 4 UUIDs, up to 100 at a time",
    group: "generators",
    icon: Fingerprint,
    keywords: ["uuid", "guid", "random", "id", "v4"],
    status: "available",
    load: () => import("./uuid-generator/Tool"),
  },
  {
    id: "markdown-preview",
    slug: "markdown-preview",
    name: "Markdown Preview",
    description: "See Markdown as it will look",
    group: "string",
    icon: FileText,
    keywords: ["markdown", "md", "preview", "render"],
    status: "available",
    load: () => import("./markdown-preview/Tool"),
  },
  {
    id: "timestamp",
    slug: "timestamp",
    name: "Timestamp Converter",
    description: "Convert Unix timestamps to dates and back, in any time zone",
    group: "datetime",
    icon: Clock,
    keywords: ["timestamp", "epoch", "unix", "date", "time", "timezone"],
    status: "available",
    load: () => import("./timestamp/Tool"),
  },
];

export const toolById = (id: string) => TOOLS.find((tool) => tool.id === id);
export const toolBySlug = (slug: string) => TOOLS.find((tool) => tool.slug === slug);
export const availableTools = () => TOOLS.filter((tool) => tool.status === "available");

export const toolsByGroup = (): { group: ToolGroup; tools: ToolEntry[] }[] =>
  (Object.keys(GROUP_LABELS) as ToolGroup[])
    .map((group) => ({ group, tools: availableTools().filter((tool) => tool.group === group) }))
    .filter(({ tools }) => tools.length > 0);

export function matchTools(query: string): ToolEntry[] {
  const words = normalizeText(query).split(" ").filter(Boolean);
  if (words.length === 0) return [];
  return TOOLS.filter((tool) => {
    const text = normalizeText(`${tool.name} ${tool.keywords.join(" ")}`);
    return words.every((word) => text.includes(word));
  });
}
