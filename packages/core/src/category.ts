import { MAX_CATEGORY_DEPTH } from "@devspace/shared";
import { DomainError } from "./errors";

export interface Category {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  description: string;
  icon: string | null;
  sortOrder: number;
}

export function assertValidParent(
  categories: readonly Category[], categoryId: string, parentId: string | null,
): void {
  if (parentId === null) return;
  const byId = new Map(categories.map((c) => [c.id, c]));
  if (parentId !== categoryId && !byId.has(parentId)) {
    throw new DomainError("validation", "Parent category does not exist", { parentId: "Unknown category" });
  }

  // Walk up from the new parent; the visited set stops on data that is already cyclic.
  const ancestors = new Set<string>();
  for (let id: string | null = parentId; id !== null; id = byId.get(id)?.parentId ?? null) {
    if (id === categoryId || ancestors.has(id)) {
      throw new DomainError("category_cycle", "A category cannot be placed inside itself");
    }
    ancestors.add(id);
  }

  const height = (id: string): number =>
    1 + Math.max(0, ...categories.filter((c) => c.parentId === id).map((c) => height(c.id)));

  if (ancestors.size + height(categoryId) > MAX_CATEGORY_DEPTH) {
    throw new DomainError("category_depth", `Categories can be nested at most ${MAX_CATEGORY_DEPTH} levels`);
  }
}

export function assertCategoryDeletable(usage: { childCount: number; itemCount: number; draftCount: number }): void {
  if (usage.childCount > 0 || usage.itemCount > 0 || usage.draftCount > 0) {
    throw new DomainError("category_in_use", "Category still has subcategories or knowledge items");
  }
}
