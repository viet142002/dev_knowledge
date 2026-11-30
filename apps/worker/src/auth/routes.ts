import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { z } from "zod";
import { apiError } from "../http/errors";
import { appOrigin } from "../http/security";
import { randomToken } from "./crypto";
import { authorizeUrl, fetchGitHubUserId, pkceChallenge } from "./github";
import {
  clearSessionCookie, COOKIE_OPTIONS, createSession, deleteSession, isAuthenticated, readSessionToken, setSessionCookie,
} from "./session";

const OAUTH_COOKIE = "__Host-oauth";
const OAUTH_TTL_SECONDS = 600;
const callbackQuery = z.object({ code: z.string().min(1), state: z.string().min(1) });
// Built from APP_ORIGIN, never from the request's Host header.
const redirectUri = (env: Env) => `${appOrigin(env)}/api/v1/auth/github/callback`;

export const authRoutes = new Hono<{ Bindings: Env }>();

authRoutes.get("/github", async (c) => {
  const state = randomToken();
  const verifier = randomToken();
  // SameSite must stay Lax: Strict drops the cookie when GitHub redirects back.
  setCookie(c, OAUTH_COOKIE, `${state}.${verifier}`, { ...COOKIE_OPTIONS, maxAge: OAUTH_TTL_SECONDS });
  return c.redirect(authorizeUrl({
    clientId: c.env.GITHUB_CLIENT_ID,
    redirectUri: redirectUri(c.env),
    state,
    challenge: await pkceChallenge(verifier),
  }), 302);
});

authRoutes.get("/github/callback", async (c) => {
  const [state, verifier] = (getCookie(c, OAUTH_COOKIE) ?? "").split(".");
  deleteCookie(c, OAUTH_COOKIE, COOKIE_OPTIONS);
  const failed = () => apiError(c, 400, "oauth_failed", "GitHub sign-in failed. Please start again.");

  const query = callbackQuery.safeParse(c.req.query());
  if (!query.success || !state || !verifier || query.data.state !== state) return failed();

  const userId = await fetchGitHubUserId({
    clientId: c.env.GITHUB_CLIENT_ID,
    clientSecret: c.env.GITHUB_CLIENT_SECRET,
    code: query.data.code,
    verifier,
    redirectUri: redirectUri(c.env),
  });
  if (userId === null) return failed();
  if (String(userId) !== c.env.OWNER_GITHUB_ID.trim()) {
    return apiError(c, 403, "forbidden", "This GitHub account is not allowed");
  }

  setSessionCookie(c, await createSession(c.env.DB, Date.now()));
  return c.redirect("/admin", 302);
});

authRoutes.get("/me", async (c) => c.json({ authenticated: await isAuthenticated(c) }));

authRoutes.post("/logout", async (c) => {
  const token = readSessionToken(c);
  if (token) await deleteSession(c.env.DB, token);
  clearSessionCookie(c);
  return c.body(null, 204);
});
