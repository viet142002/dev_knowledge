import { categoryInputSchema, reorderSchema, tagInputSchema } from "@devspace/shared";
import { Hono } from "hono";
import { readJson } from "../http/validate";
import { services } from "../services";

export const adminTaxonomyRoutes = new Hono<{ Bindings: Env }>();

adminTaxonomyRoutes.put("/categories/reorder", async (c) => {
  const { ids } = await readJson(c, reorderSchema);
  await services(c.env).categories.reorder(ids);
  return c.body(null, 204);
});
adminTaxonomyRoutes.post("/categories", async (c) =>
  c.json(await services(c.env).categories.create(await readJson(c, categoryInputSchema)), 201));
adminTaxonomyRoutes.patch("/categories/:id", async (c) =>
  c.json(await services(c.env).categories.update(c.req.param("id"), await readJson(c, categoryInputSchema))));
adminTaxonomyRoutes.delete("/categories/:id", async (c) => {
  await services(c.env).categories.remove(c.req.param("id"));
  return c.body(null, 204);
});

adminTaxonomyRoutes.post("/tags", async (c) =>
  c.json(await services(c.env).tags.create(await readJson(c, tagInputSchema)), 201));
adminTaxonomyRoutes.patch("/tags/:id", async (c) =>
  c.json(await services(c.env).tags.update(c.req.param("id"), await readJson(c, tagInputSchema))));
adminTaxonomyRoutes.delete("/tags/:id", async (c) => {
  await services(c.env).tags.remove(c.req.param("id"));
  return c.body(null, 204);
});
