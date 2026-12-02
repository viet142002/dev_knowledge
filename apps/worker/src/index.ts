import { DomainError } from "@devspace/core";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { authRoutes } from "./auth/routes";
import { requireOwner } from "./auth/session";
import { apiError, domainError } from "./http/errors";
import { checkOrigin, noStore, withCsp } from "./http/security";
import { adminKnowledgeRoutes } from "./routes/adminKnowledge";
import { adminSearchRoutes } from "./routes/adminSearch";
import { adminTaxonomyRoutes } from "./routes/adminTaxonomy";
import { publicRoutes } from "./routes/public";

// Room for 100 KB of Markdown even when JSON escaping expands it six times.
const MAX_BODY_BYTES = 768 * 1024;

const app = new Hono<{ Bindings: Env }>();

app.onError((err, c) => {
  if (err instanceof DomainError) return domainError(c, err);
  console.error(err);
  return apiError(c, 500, "internal", "Internal error");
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
app.all("*", async (c) => withCsp(await c.env.ASSETS.fetch(c.req.raw)));

export default app;
