import { normalizeText } from "@devspace/shared";
import { useQuery } from "@tanstack/react-query";
import { publicQueries } from "../../api/queries";
import { NAV_LINKS } from "../../layout/NavLinks";
import { useAuth } from "../auth/AuthProvider";
import { useCategories, useTags } from "../knowledge/taxonomy";
import { matchTools } from "../tools/registry";
import { matchEntries, type PaletteEntry } from "./entries";
import { useDebounced } from "./useDebounced";

export const DEBOUNCE_MS = 250;
// The API rejects a longer q.
const MAX_QUERY = 200;

export function usePaletteResults(query: string) {
  const signedIn = useAuth().status === "signedIn";
  const categories = useCategories();
  const tags = useTags();
  const term = query.trim().slice(0, MAX_QUERY);
  const settled = useDebounced(term, DEBOUNCE_MS);
  // A term of punctuation only has nothing to search for.
  const searchable = normalizeText(term) !== "";
  const list = useQuery({
    ...publicQueries.list({ q: settled, pageSize: 8 }),
    enabled: normalizeText(settled) !== "",
  });

  // Results of an earlier term are never shown under a newer one.
  const current = searchable && term === settled;
  const entries = (items: { id: string; name: string; slug: string }[] | undefined, key: "category" | "tag") =>
    matchEntries(
      (items ?? []).map(({ id, name, slug }) => ({ id, label: name, to: `/knowledge?${key}=${slug}` })),
      term,
      5,
    );
  const pages: PaletteEntry[] = NAV_LINKS.filter((link) => signedIn || !link.ownerOnly).map((link) => ({
    id: link.to, label: link.label, to: link.to,
  }));

  return {
    pages: matchEntries(pages, term, 8),
    categories: searchable ? entries(categories.data, "category") : [],
    tags: searchable ? entries(tags.data, "tag") : [],
    tools: matchTools(term)
      .filter((tool) => tool.status === "available")
      .slice(0, 5)
      .map((tool): PaletteEntry => ({ id: tool.id, label: tool.name, to: `/tools/${tool.slug}` })),
    knowledge: current ? (list.data?.items ?? []) : [],
    searching: searchable && (term !== settled || list.isFetching),
    error: current ? list.error : null,
  };
}
