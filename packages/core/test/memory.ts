import { currentUpdatedAt, DomainError, type Category, type Deps, type KnowledgeState, type Tag } from "../src";

export function memoryDeps() {
  const items = new Map<string, KnowledgeState>();
  const categories: Category[] = [];
  const tags: Tag[] = [];
  let ids = 0;
  let clock = 1000;
  const check = (id: string, expected: number) => {
    const state = items.get(id);
    if (!state || currentUpdatedAt(state) !== expected) throw new DomainError("conflict", "stale");
  };
  const replace = <T extends { id: string }>(list: T[], value: T) => { list[list.findIndex((x) => x.id === value.id)] = value; };
  const drop = <T extends { id: string }>(list: T[], id: string) => { list.splice(list.findIndex((x) => x.id === id), 1); };
  const deps: Deps = {
    now: () => clock,
    newId: () => `id${++ids}`,
    knowledge: {
      get: async (id) => structuredClone(items.get(id) ?? null),
      isSlugTaken: async (slug, except) => [...items.values()].some(
        (s) => s.item.id !== except && (s.item.slug === slug || s.draft?.fields.slug === slug)),
      insert: async (state) => { items.set(state.item.id, structuredClone(state)); },
      update: async (state, expected) => { check(state.item.id, expected); items.set(state.item.id, structuredClone(state)); },
      delete: async (id, expected) => { check(id, expected); items.delete(id); },
      setFavorite: async (id, isFavorite) => { items.get(id)!.item.isFavorite = isFavorite; },
    },
    categories: {
      list: async () => structuredClone(categories),
      insert: async (c) => { categories.push(c); },
      update: async (c) => { replace(categories, c); },
      delete: async (id) => { drop(categories, id); },
      usage: async (id) => ({
        childCount: categories.filter((c) => c.parentId === id).length,
        itemCount: [...items.values()].filter((s) => s.item.categoryId === id).length,
        draftCount: [...items.values()].filter((s) => s.draft?.fields.categoryId === id).length,
      }),
      reorder: async (order) => { for (const c of categories) { const i = order.indexOf(c.id); if (i >= 0) c.sortOrder = i; } },
    },
    tags: {
      list: async () => structuredClone(tags),
      insert: async (t) => { tags.push(t); },
      update: async (t) => { replace(tags, t); },
      delete: async (id) => { drop(tags, id); },
    },
  };
  return { deps, items, categories, tags, setClock: (value: number) => { clock = value; } };
}
