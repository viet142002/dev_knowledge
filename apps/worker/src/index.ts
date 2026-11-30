import { Hono } from "hono";
import { apiError } from "./http/errors";
import { checkOrigin, noStore } from "./http/security";

const app = new Hono<{ Bindings: Env }>();

app.onError((err, c) => {
  console.error(err);
  return apiError(c, 500, "internal", "Internal error");
});

app.use("/api/v1/auth/*", noStore);
app.use("/api/v1/admin/*", noStore);
app.use("*", checkOrigin);

// "/api/*" also matches "/api" itself, but not "/apiary".
app.all("/api/*", (c) => apiError(c, 404, "not_found", "Not found"));
app.all("*", (c) => c.env.ASSETS.fetch(c.req.raw));

export default app;
