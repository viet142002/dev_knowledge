import { reindexSchema } from "@devspace/shared";
import { Hono } from "hono";
import { readJson } from "../http/validate";
import { reindexBatch } from "../repos/search";

export const adminSearchRoutes = new Hono<{ Bindings: Env }>();

adminSearchRoutes.post("/search/reindex", async (c) => {
  const { cursor } = await readJson(c, reindexSchema);
  return c.json(await reindexBatch(c.env.DB, cursor));
});
