import { env } from "cloudflare:workers";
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
