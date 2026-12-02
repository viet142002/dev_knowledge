import { normalizeText } from "@devspace/shared";

export interface PaletteEntry {
  id: string;
  label: string;
  to: string;
}

/** Entries whose label contains every word of the query, folded the way the server folds text. */
export function matchEntries(entries: PaletteEntry[], query: string, limit: number): PaletteEntry[] {
  const words = normalizeText(query).split(" ").filter(Boolean);
  return entries
    .filter((entry) => {
      const label = normalizeText(entry.label);
      return words.every((word) => label.includes(word));
    })
    .slice(0, limit);
}
