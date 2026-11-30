import type { Context } from "hono";

export const apiError = (c: Context, status: 400 | 401 | 403 | 404 | 500, code: string, message: string) =>
  c.json({ error: { code, message } }, status);
