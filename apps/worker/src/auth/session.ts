import { and, eq, gt, lte } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { Context, MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { sessions } from "../db/schema";
import { apiError } from "../http/errors";
import { randomToken, sha256Hex } from "./crypto";

const SESSION_COOKIE = "__Host-session";
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
// Attributes the __Host- prefix requires, plus the ones from the spec.
export const COOKIE_OPTIONS = { httpOnly: true, secure: true, sameSite: "Lax", path: "/" } as const;

export async function createSession(db: D1Database, now: number): Promise<string> {
  const token = randomToken();
  const orm = drizzle(db);
  await orm.batch([
    orm.delete(sessions).where(lte(sessions.expiresAt, now)),
    orm.insert(sessions).values({ tokenHash: await sha256Hex(token), expiresAt: now + SESSION_TTL_SECONDS * 1000, createdAt: now }),
  ]);
  return token;
}

export async function isSessionValid(db: D1Database, token: string, now: number): Promise<boolean> {
  const row = await drizzle(db)
    .select({ tokenHash: sessions.tokenHash })
    .from(sessions)
    .where(and(eq(sessions.tokenHash, await sha256Hex(token)), gt(sessions.expiresAt, now)))
    .get();
  return row !== undefined;
}

export async function deleteSession(db: D1Database, token: string): Promise<void> {
  await drizzle(db).delete(sessions).where(eq(sessions.tokenHash, await sha256Hex(token)));
}

export const setSessionCookie = (c: Context, token: string): void =>
  setCookie(c, SESSION_COOKIE, token, { ...COOKIE_OPTIONS, maxAge: SESSION_TTL_SECONDS });

export const clearSessionCookie = (c: Context): void => {
  deleteCookie(c, SESSION_COOKIE, COOKIE_OPTIONS);
};

export const readSessionToken = (c: Context): string | undefined => getCookie(c, SESSION_COOKIE);

export async function isAuthenticated(c: Context<{ Bindings: Env }>): Promise<boolean> {
  const token = readSessionToken(c);
  return token ? isSessionValid(c.env.DB, token, Date.now()) : false;
}

export const requireOwner: MiddlewareHandler<{ Bindings: Env }> = async (c, next) => {
  if (!(await isAuthenticated(c))) return apiError(c, 401, "unauthorized", "Authentication required");
  await next();
};
