import { slugify, type CategoryInput, type TagInput } from "@devspace/shared";
import { assertCategoryDeletable, assertValidParent, type Category } from "./category";
import { DomainError } from "./errors";
import { SLUG } from "./knowledge";
import type { Deps, Tag } from "./ports";

function found<T extends { id: string }>(list: T[], id: string): T {
  const value = list.find((item) => item.id === id);
  if (!value) throw new DomainError("not_found", "Not found");
  return value;
}

/** The given slug, else the current one, else one made from the name; unique among the others. */
function resolveSlug(
  others: readonly { id: string; slug: string }[], id: string, name: string, slug: string | undefined, current?: string,
): string {
  const value = slug === undefined && current !== undefined ? current : slug || slugify(name);
  if (!SLUG.test(value)) {
    throw new DomainError("validation", "Invalid slug", { slug: "Slug may contain only a-z, 0-9 and single hyphens" });
  }
  if (others.some((other) => other.id !== id && other.slug === value)) {
    throw new DomainError("slug_taken", "Slug is already in use", { slug: "Slug is already in use" });
  }
  return value;
}

const nextSortOrder = (categories: Category[], parentId: string | null) =>
  Math.max(-1, ...categories.filter((c) => c.parentId === parentId).map((c) => c.sortOrder)) + 1;

export function categoryUseCases(deps: Pick<Deps, "categories" | "newId">) {
  return {
    async create(input: CategoryInput): Promise<Category> {
      const all = await deps.categories.list();
      const id = deps.newId();
      assertValidParent(all, id, input.parentId);
      const category: Category = {
        ...input,
        id,
        slug: resolveSlug(all, id, input.name, input.slug),
        sortOrder: nextSortOrder(all, input.parentId),
      };
      await deps.categories.insert(category);
      return category;
    },
    async update(id: string, input: CategoryInput): Promise<Category> {
      const all = await deps.categories.list();
      const current = found(all, id);
      assertValidParent(all, id, input.parentId);
      const category: Category = {
        ...input,
        id,
        slug: resolveSlug(all, id, input.name, input.slug, current.slug),
        // Moving to another parent appends at its end.
        sortOrder: input.parentId === current.parentId ? current.sortOrder : nextSortOrder(all, input.parentId),
      };
      await deps.categories.update(category);
      return category;
    },
    async remove(id: string): Promise<void> {
      found(await deps.categories.list(), id);
      assertCategoryDeletable(await deps.categories.usage(id));
      await deps.categories.delete(id);
    },
    async reorder(ids: string[]): Promise<void> {
      const known = new Set((await deps.categories.list()).map((c) => c.id));
      if (new Set(ids).size !== ids.length || !ids.every((id) => known.has(id))) {
        throw new DomainError("validation", "Invalid category order", { ids: "Unknown or repeated category" });
      }
      await deps.categories.reorder(ids);
    },
  };
}

export function tagUseCases(deps: Pick<Deps, "tags" | "newId">) {
  return {
    async create(input: TagInput): Promise<Tag> {
      const all = await deps.tags.list();
      const id = deps.newId();
      const tag = { id, name: input.name, slug: resolveSlug(all, id, input.name, input.slug) };
      await deps.tags.insert(tag);
      return tag;
    },
    async update(id: string, input: TagInput): Promise<Tag> {
      const all = await deps.tags.list();
      const current = found(all, id);
      const tag = { id, name: input.name, slug: resolveSlug(all, id, input.name, input.slug, current.slug) };
      await deps.tags.update(tag);
      return tag;
    },
    async remove(id: string): Promise<void> {
      found(await deps.tags.list(), id);
      await deps.tags.delete(id);
    },
  };
}
