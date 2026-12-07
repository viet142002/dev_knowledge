import { normalizeText } from "@devspace/shared";
import { CaseSensitive, type LucideIcon } from "lucide-react";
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
