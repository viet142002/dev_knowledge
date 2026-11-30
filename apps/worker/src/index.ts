import { Hono } from "hono";
import { authRoutes } from "./auth/routes";
import { requireOwner } from "./auth/session";
import { apiError } from "./http/errors";
import { checkOrigin, noStore, withCsp } from "./http/security";

const app = new Hono<{ Bindings: Env }>();

app.onError((err, c) => {
  console.error(err);
  return apiError(c, 500, "internal", "Internal error");
});

app.use("/api/v1/auth/*", noStore);
app.use("/api/v1/admin/*", noStore);
app.use("*", checkOrigin);
app.use("/api/v1/admin/*", requireOwner);

app.route("/api/v1/auth", authRoutes);
// "/api/*" also matches "/api" itself, but not "/apiary".
app.all("/api/*", (c) => apiError(c, 404, "not_found", "Not found"));
app.all("*", async (c) => withCsp(await c.env.ASSETS.fetch(c.req.raw)));

export default app;
