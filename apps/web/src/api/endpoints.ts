/** Every API path the web app calls, in one place. Paths are relative to API_BASE. */
export const API_BASE = "/api/v1";

const part = encodeURIComponent;

type Param = string | number | boolean | undefined;

/** `path` plus a query string; undefined values are left out and arrays repeat their key. */
export function withQuery(path: string, params: Record<string, Param | Param[]>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    for (const each of Array.isArray(value) ? value : [value]) if (each !== undefined) query.append(key, String(each));
  }
  const text = query.toString();
  return text === "" ? path : `${path}?${text}`;
}

export const endpoints = {
  /** A page address, not an API call: it starts the GitHub sign-in. */
  loginUrl: `${API_BASE}/auth/github`,
  auth: { me: "/auth/me", logout: "/auth/logout" },
  knowledge: { list: "/knowledge", item: (slug: string) => `/knowledge/${part(slug)}` },
  categories: "/categories",
  tags: "/tags",
  admin: {
    knowledge: {
      list: "/admin/knowledge",
      item: (id: string) => `/admin/knowledge/${part(id)}`,
      publish: (id: string) => `/admin/knowledge/${part(id)}/publish`,
      unpublish: (id: string) => `/admin/knowledge/${part(id)}/unpublish`,
      draft: (id: string) => `/admin/knowledge/${part(id)}/draft`,
      favorite: (id: string) => `/admin/knowledge/${part(id)}/favorite`,
    },
    categories: {
      list: "/admin/categories",
      item: (id: string) => `/admin/categories/${part(id)}`,
      reorder: "/admin/categories/reorder",
    },
    tags: { list: "/admin/tags", item: (id: string) => `/admin/tags/${part(id)}` },
    search: { reindex: "/admin/search/reindex" },
  },
};
