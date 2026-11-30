import type { MiddlewareHandler } from "hono";
import { apiError } from "./errors";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const CONTENT_SECURITY_POLICY =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; connect-src 'self'";

export function withCsp(response: Response): Response {
  if (!response.headers.get("content-type")?.includes("text/html")) return response;
  // Headers of asset responses are immutable, so copy before setting.
  const copy = new Response(response.body, response);
  copy.headers.set("Content-Security-Policy", CONTENT_SECURITY_POLICY);
  return copy;
}

export function appOrigin(env: Env): string {
  const url = new URL(env.APP_ORIGIN);
  // Other schemes have the opaque origin "null", which a browser can send as an Origin header.
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("APP_ORIGIN must be an http(s) URL");
  return url.origin;
}

export const noStore: MiddlewareHandler<{ Bindings: Env }> = async (c, next) => {
  await next();
  c.header("Cache-Control", "no-store");
};

export const checkOrigin: MiddlewareHandler<{ Bindings: Env }> = async (c, next) => {
  if (!SAFE_METHODS.has(c.req.method) && c.req.header("origin") !== appOrigin(c.env)) {
    return apiError(c, 403, "forbidden_origin", "Invalid origin");
  }
  await next();
};
