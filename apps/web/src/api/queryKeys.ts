/** Params as they identify a result: no undefined fields, tags sorted and unique. */
function normalize<T extends object>(params: T): T {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    clean[key] = key === "tags" && Array.isArray(value) ? [...new Set(value as string[])].sort() : value;
  }
  return clean as T;
}

const group = <Root extends string>(root: Root) => ({ all: [root] as const });

/** Every query key in the app. Lists end in their params; items in their id. */
export const keys = {
  public: {
    ...group("public"),
    lists: () => ["public", "list"] as const,
    list: <P extends object>(params: P) => ["public", "list", normalize(params)] as const,
    item: (slug: string) => ["public", "item", slug] as const,
  },
  admin: {
    ...group("admin"),
    lists: () => ["admin", "list"] as const,
    list: <P extends object>(params: P) => ["admin", "list", normalize(params)] as const,
    item: (id: string) => ["admin", "item", id] as const,
  },
  taxonomy: {
    ...group("taxonomy"),
    categories: () => ["taxonomy", "categories"] as const,
    tags: () => ["taxonomy", "tags"] as const,
  },
};
