import { Hono } from "hono";
import { clearSessionCookie, deleteSession, isAuthenticated, readSessionToken } from "./session";

export const authRoutes = new Hono<{ Bindings: Env }>();

authRoutes.get("/me", async (c) => c.json({ authenticated: await isAuthenticated(c) }));

authRoutes.post("/logout", async (c) => {
  const token = readSessionToken(c);
  if (token) await deleteSession(c.env.DB, token);
  clearSessionCookie(c);
  return c.body(null, 204);
});
