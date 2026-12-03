import type { PageMeta } from "./pageMeta";

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const tags = (meta: PageMeta) =>
  [
    `<meta name="description" content="${escapeHtml(meta.description)}">`,
    `<link rel="canonical" href="${escapeHtml(meta.canonical)}">`,
    `<meta property="og:title" content="${escapeHtml(meta.ogTitle)}">`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}">`,
    `<meta property="og:type" content="${meta.ogType}">`,
    `<meta property="og:url" content="${escapeHtml(meta.canonical)}">`,
    ...(meta.noindex ? ['<meta name="robots" content="noindex">'] : []),
  ].join("");

/** The page's own title and meta tags in an HTML shell; anything else is returned as it came. */
export function applyMeta(response: Response, meta: PageMeta): Response {
  if (response.status !== 200 || !response.headers.get("content-type")?.includes("text/html")) return response;
  const rewritten = new HTMLRewriter()
    .on("title", { element: (title) => void title.setInnerContent(meta.title) })
    // The shell's own description is for pages without meta; here it would be a second one.
    .on('meta[name="description"]', { element: (element) => void element.remove() })
    // A static page (/about) writes its own for the file; these replace them.
    .on("meta[property='og:title'], meta[property='og:description'], meta[property='og:type']", { element: (element) => void element.remove() })
    .on("head", { element: (head) => void head.append(tags(meta), { html: true }) })
    .transform(response);
  // The same shell serves every page, so its validators and lifetime must not outlive this content.
  const headers = new Headers(rewritten.headers);
  for (const name of ["etag", "last-modified", "content-length"]) headers.delete(name);
  headers.set("Cache-Control", "no-cache");
  return new Response(rewritten.body, { status: meta.status, headers });
}
