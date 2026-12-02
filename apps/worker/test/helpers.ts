import { env } from "cloudflare:workers";
import { createSession } from "../src/auth/session";
import app from "../src/index";

export const ORIGIN = "https://devspace.test";
// Override all four so a developer's .dev.vars never leaks into tests.
export const testEnv = (patch: Partial<Env> = {}) => ({
  ...env,
  APP_ORIGIN: ORIGIN,
  GITHUB_CLIENT_ID: "test-client-id",
  GITHUB_CLIENT_SECRET: "test-client-secret",
  OWNER_GITHUB_ID: "42",
  ...patch,
});
export const call = (path: string, init: RequestInit = {}, patch: Partial<Env> = {}) =>
  app.request(path, init, testEnv(patch));

// Storage persists between tests of a file. RESTRICT on categories is checked row by row,
// so detach children before deleting.
export const reset = () => env.DB.batch([
  "DELETE FROM knowledge_items", "DELETE FROM knowledge_fts", "UPDATE categories SET parent_id = NULL", "DELETE FROM categories",
  "DELETE FROM tags", "DELETE FROM sessions",
].map((sql) => env.DB.prepare(sql)));

export async function admin(method: string, path: string, body?: unknown) {
  const token = await createSession(env.DB, Date.now());
  return call(`/api/v1/admin${path}`, {
    method,
    headers: { Origin: ORIGIN, Cookie: `__Host-session=${token}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}
