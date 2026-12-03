export const SITE = "DevSpace";
export const DEFAULT_DESCRIPTION = "A personal library of developer knowledge.";
const MAX_SLUG = 200;

export interface PageMeta {
  /** For the <title> element. */
  title: string;
  /** For og:title. */
  ogTitle: string;
  description: string;
  canonical: string;
  ogType: "website" | "article";
  noindex: boolean;
  status: 200 | 404;
}

const page = (origin: string, path: string, title: string, patch: Partial<PageMeta> = {}): PageMeta => ({
  title,
  ogTitle: title,
  description: DEFAULT_DESCRIPTION,
  canonical: `${origin}${path}`,
  ogType: "website",
  noindex: false,
  status: 200,
  ...patch,
});

interface ArticleRow {
  title: string;
  summary: string;
  seoTitle: string | null;
  seoDescription: string | null;
}

/** What the HTML of this URL should say about itself; null leaves the page alone. Reads published items only. */
export async function resolvePageMeta(db: D1Database, origin: string, url: URL): Promise<PageMeta | null> {
  const path = url.pathname.length > 1 && url.pathname.endsWith("/") ? url.pathname.slice(0, -1) : url.pathname;
  const lower = path.toLowerCase();

  if (lower === "/") return page(origin, "/", SITE);
  if (lower === "/about") {
    return page(origin, "/about", `About · ${SITE}`, {
      description: "A personal library of hooks, snippets, tips and references, written down once and open to anyone.",
    });
  }
  if (lower === "/knowledge") {
    return page(origin, "/knowledge", `Knowledge · ${SITE}`, { noindex: url.searchParams.has("q") });
  }
  if (lower === "/tools") return page(origin, "/tools", `Developer Tools · ${SITE}`);
  if (lower === "/settings" || lower === "/admin" || lower.startsWith("/admin/")) {
    return page(origin, lower, SITE, { noindex: true });
  }

  const match = /^\/knowledge\/([^/]+)$/i.exec(path);
  if (!match) return null;
  const rawSlug = match[1]!;
  const notFound = page(origin, `/knowledge/${rawSlug}`, `Article not found · ${SITE}`, { noindex: true, status: 404 });

  let slug: string;
  try {
    slug = decodeURIComponent(rawSlug);
  } catch {
    return notFound;
  }
  if (slug.length > MAX_SLUG) return notFound;
  const row = await db.prepare(
    `SELECT title, summary, seo_title AS seoTitle, seo_description AS seoDescription
     FROM knowledge_items WHERE slug = ? AND status = 'published'`,
  ).bind(slug).first<ArticleRow>();
  if (!row) return notFound;
  const ogTitle = row.seoTitle || row.title;
  // Built from the decoded slug, so /knowledge/%64ebounce does not become a second canonical URL.
  return page(origin, `/knowledge/${encodeURIComponent(slug)}`, `${ogTitle} · ${SITE}`, {
    ogTitle,
    description: row.seoDescription || row.summary || DEFAULT_DESCRIPTION,
    ogType: "article",
  });
}
