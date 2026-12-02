const escapeXml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/** Public URLs only: the three fixed pages and every published article. Tools join in stage 7. */
export async function sitemapXml(db: D1Database, origin: string): Promise<string> {
  // shortcut: one file holds at most 50,000 URLs (the protocol's limit); split into an index if the library outgrows it.
  const { results } = await db.prepare(
    "SELECT slug, updated_at AS updatedAt FROM knowledge_items WHERE status = 'published' ORDER BY published_at DESC, id LIMIT 50000",
  ).all<{ slug: string; updatedAt: number }>();
  const url = (path: string, lastmod?: number) =>
    `<url><loc>${escapeXml(origin + path)}</loc>${lastmod === undefined ? "" : `<lastmod>${new Date(lastmod).toISOString()}</lastmod>`}</url>`;
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    url("/"),
    url("/about"),
    url("/knowledge"),
    ...results.map((row) => url(`/knowledge/${encodeURIComponent(row.slug)}`, row.updatedAt)),
    "</urlset>",
  ].join("\n");
}

/** Everything may be crawled, /api included: the pages call it to render. */
export const robotsTxt = (origin: string) => `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`;
