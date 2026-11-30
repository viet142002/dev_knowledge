import { Hono } from "hono";

const app = new Hono<{ Bindings: Env }>();

// "/api/*" also matches "/api" itself, but not "/apiary".
app.all("/api/*", (c) => c.json({ error: { code: "not_found", message: "Not found" } }, 404));
app.all("*", (c) => c.env.ASSETS.fetch(c.req.raw));

export default app;
