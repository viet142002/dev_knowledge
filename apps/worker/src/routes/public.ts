import { publicListQuerySchema } from "@devspace/shared";
import { Hono, type Context } from "hono";
import { apiError } from "../http/errors";
import { parseQuery } from "../http/validate";
import { getPublicKnowledge, listPublicKnowledge } from "../repos/knowledgeQueries";
import { categoryRepository, tagRepository } from "../repos/taxonomy";

// Browser cache only, so an unpublished item can linger for at most this long.
const cached = <T extends object>(c: Context, body: T) => {
  c.header("Cache-Control", "public, max-age=60");
  return c.json(body);
};

export const publicRoutes = new Hono<{ Bindings: Env }>();

publicRoutes.get("/knowledge", async (c) => {
  const query = parseQuery(publicListQuerySchema, { ...c.req.query(), tag: c.req.queries("tag") ?? [] });
  return cached(c, await listPublicKnowledge(c.env.DB, query));
});
publicRoutes.get("/knowledge/:slug", async (c) => {
  const knowledge = await getPublicKnowledge(c.env.DB, c.req.param("slug"));
  return knowledge ? cached(c, knowledge) : apiError(c, 404, "not_found", "Not found");
});
publicRoutes.get("/categories", async (c) => cached(c, await categoryRepository(c.env.DB).list()));
publicRoutes.get("/tags", async (c) => cached(c, await tagRepository(c.env.DB).list()));
