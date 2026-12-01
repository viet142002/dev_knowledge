import type { CategoryDto, TagDto } from "@devspace/shared";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";

// These public lists are browser-cached for 60 s; "reload" goes past the cache and refreshes it,
// so something just added or removed shows at once. Admin writes invalidate the copy held here.
const useList = <T>(name: "categories" | "tags") =>
  useQuery({
    queryKey: ["taxonomy", name],
    queryFn: () => api<T[]>(`/${name}`, { cache: "reload" }),
    staleTime: 60_000,
  });

export const useCategories = () => useList<CategoryDto>("categories");
export const useTags = () => useList<TagDto>("tags");

/** The category and its ancestors, root first. Stops at a missing parent or a repeat. */
export function categoryChain(all: CategoryDto[], id: string | null): CategoryDto[] {
  const byId = new Map(all.map((category) => [category.id, category]));
  const chain: CategoryDto[] = [];
  let next = id === null ? undefined : byId.get(id);
  while (next && !chain.includes(next)) {
    chain.unshift(next);
    next = next.parentId === null ? undefined : byId.get(next.parentId);
  }
  return chain;
}

/** Parents before children, siblings in the API's order. A missing parent makes an entry a root. */
export function categoryTree(all: CategoryDto[]): { category: CategoryDto; depth: number }[] {
  const ids = new Set(all.map((category) => category.id));
  const parentOf = ({ parentId }: CategoryDto) => (parentId !== null && ids.has(parentId) ? parentId : null);
  const walk = (parent: string | null, depth: number): { category: CategoryDto; depth: number }[] =>
    all
      .filter((category) => parentOf(category) === parent)
      .flatMap((category) => [{ category, depth }, ...walk(category.id, depth + 1)]);
  return walk(null, 0);
}
