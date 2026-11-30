import { currentUpdatedAt, type KnowledgeState } from "@devspace/core";
import {
  adminListQuerySchema, favoriteSchema, knowledgeFieldsSchema, publishKnowledgeSchema, saveKnowledgeSchema,
  versionSchema, type AdminKnowledge,
} from "@devspace/shared";
import { Hono } from "hono";
import { parseQuery, readJson } from "../http/validate";
import { listAdminKnowledge } from "../repos/knowledgeQueries";
import { services } from "../services";

export function toAdminKnowledge(state: KnowledgeState): AdminKnowledge {
  const { item, draft } = state;
  const {
    title, slug, summary, type, contentMarkdown, language, categoryId, tagIds, sourceUrl, seoTitle, seoDescription,
  } = draft?.fields ?? item;
  return {
    id: item.id,
    status: item.status,
    isFavorite: item.isFavorite,
    hasDraft: draft !== null,
    createdAt: item.createdAt,
    updatedAt: currentUpdatedAt(state),
    publishedAt: item.publishedAt,
    publishedSlug: item.status === "published" ? item.slug : null,
    fields: { title, slug, summary, type, contentMarkdown, language, categoryId, tagIds, sourceUrl, seoTitle, seoDescription },
  };
}

export const adminKnowledgeRoutes = new Hono<{ Bindings: Env }>();

adminKnowledgeRoutes.get("/knowledge", async (c) =>
  c.json(await listAdminKnowledge(c.env.DB, parseQuery(adminListQuerySchema, c.req.query()))));
adminKnowledgeRoutes.get("/knowledge/:id", async (c) =>
  c.json(toAdminKnowledge(await services(c.env).knowledge.get(c.req.param("id")))));
adminKnowledgeRoutes.post("/knowledge", async (c) => {
  const fields = await readJson(c, knowledgeFieldsSchema);
  return c.json(toAdminKnowledge(await services(c.env).knowledge.create(fields)), 201);
});
adminKnowledgeRoutes.patch("/knowledge/:id", async (c) => {
  const { fields, updatedAt } = await readJson(c, saveKnowledgeSchema);
  return c.json(toAdminKnowledge(await services(c.env).knowledge.save(c.req.param("id"), fields, updatedAt)));
});
adminKnowledgeRoutes.delete("/knowledge/:id", async (c) => {
  const { updatedAt } = await readJson(c, versionSchema);
  await services(c.env).knowledge.remove(c.req.param("id"), updatedAt);
  return c.body(null, 204);
});
adminKnowledgeRoutes.post("/knowledge/:id/publish", async (c) => {
  const { updatedAt, fields } = await readJson(c, publishKnowledgeSchema);
  return c.json(toAdminKnowledge(await services(c.env).knowledge.publish(c.req.param("id"), updatedAt, fields)));
});
adminKnowledgeRoutes.post("/knowledge/:id/unpublish", async (c) => {
  const { updatedAt } = await readJson(c, versionSchema);
  return c.json(toAdminKnowledge(await services(c.env).knowledge.unpublish(c.req.param("id"), updatedAt)));
});
adminKnowledgeRoutes.delete("/knowledge/:id/draft", async (c) => {
  const { updatedAt } = await readJson(c, versionSchema);
  return c.json(toAdminKnowledge(await services(c.env).knowledge.discardDraft(c.req.param("id"), updatedAt)));
});
adminKnowledgeRoutes.put("/knowledge/:id/favorite", async (c) => {
  const { isFavorite } = await readJson(c, favoriteSchema);
  return c.json(toAdminKnowledge(await services(c.env).knowledge.setFavorite(c.req.param("id"), isFavorite)));
});
