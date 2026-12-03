import { DomainError } from "@devspace/core";
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { authRoutes } from "./auth/routes";
import { requireOwner } from "./auth/session";
import { apiError, domainError } from "./http/errors";
import { appOrigin, checkOrigin, noStore, withCsp } from "./http/security";
import { adminKnowledgeRoutes } from "./routes/adminKnowledge";
import { adminSearchRoutes } from "./routes/adminSearch";
import { adminTaxonomyRoutes } from "./routes/adminTaxonomy";
import { publicRoutes } from "./routes/public";
import { resolvePageMeta } from "./seo/pageMeta";
import { applyMeta } from "./seo/rewrite";
import { robotsTxt, sitemapXml } from "./seo/sitemap";

// Room for 100 KB of Markdown even when JSON escaping expands it six times.
const MAX_BODY_BYTES = 768 * 1024;

const app = new Hono<{ Bindings: Env }>();

async function pageMeta(c: Context<{ Bindings: Env }>) {
  if (c.req.method !== "GET" && c.req.method !== "HEAD") return null;
  try {
    return await resolvePageMeta(c.env.DB, appOrigin(c.env), new URL(c.req.url));
  } catch (error) {
    // The page still works without its meta, so a database failure must not take the page down.
    console.error(error);
    return null;
  }
}

app.onError((err, c) => {
  if (err instanceof DomainError) return domainError(c, err);
  console.error(err);
  return apiError(c, 500, "internal", "Internal error");
});

// Pages call the API to render, so it may be crawled; its JSON must not be indexed.
app.use("/api/*", async (c, next) => {
  await next();
  c.header("X-Robots-Tag", "noindex");
});
app.use("/api/v1/auth/*", noStore);
app.use("/api/v1/admin/*", noStore);
app.use("*", checkOrigin);
app.use("/api/v1/admin/*", requireOwner);
app.use("/api/*", bodyLimit({
  maxSize: MAX_BODY_BYTES,
  onError: (c) => apiError(c, 413, "content_too_large", "Request body is too large"),
}));

app.route("/api/v1/auth", authRoutes);
app.route("/api/v1/admin", adminTaxonomyRoutes);
app.route("/api/v1/admin", adminKnowledgeRoutes);
app.route("/api/v1/admin", adminSearchRoutes);
app.route("/api/v1", publicRoutes);
// "/api/*" also matches "/api" itself, but not "/apiary".
app.all("/api/*", (c) => apiError(c, 404, "not_found", "Not found"));
const CACHE_SEO = "public, max-age=300";
app.get("/sitemap.xml", async (c) =>
  c.body(await sitemapXml(c.env.DB, appOrigin(c.env)), 200, {
    "Content-Type": "application/xml; charset=utf-8",
    "Cache-Control": CACHE_SEO,
  }));
app.get("/robots.txt", (c) =>
  c.body(robotsTxt(appOrigin(c.env)), 200, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": CACHE_SEO }));
// The about page is a static file (apps/web/public/about), served at "/about" with the same meta and CSP.
app.get("/about", async (c) => {
  const request = new Request(new URL("/about/", c.req.url), c.req.raw);
  request.headers.delete("if-none-match");
  request.headers.delete("if-modified-since");
  const response = await c.env.ASSETS.fetch(request);
  const meta = await pageMeta(c);
  return withCsp(meta ? applyMeta(response, meta) : response);
});
app.on("GET", ["/about/", "/about/index.html"], (c) => c.redirect("/about", 301));
app.all("*", async (c) => {
  const meta = await pageMeta(c);
  if (!meta) return withCsp(await c.env.ASSETS.fetch(c.req.raw));
  // The shell is the same for every page, so a "not modified" answer for one page must not reach another.
  const headers = new Headers(c.req.raw.headers);
  headers.delete("if-none-match");
  headers.delete("if-modified-since");
  return withCsp(applyMeta(await c.env.ASSETS.fetch(new Request(c.req.raw, { headers })), meta));
});

export default app;
