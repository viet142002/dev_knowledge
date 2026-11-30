import type { DomainError, DomainErrorCode } from "@devspace/core";
import type { Context } from "hono";

type ErrorStatus = 400 | 401 | 403 | 404 | 409 | 413 | 500;

export const apiError = (c: Context, status: ErrorStatus, code: string, message: string, fields?: Record<string, string>) =>
  c.json({ error: { code, message, fields } }, status);

const DOMAIN_STATUS: Record<DomainErrorCode, ErrorStatus> = {
  validation: 400,
  category_cycle: 400,
  category_depth: 400,
  not_found: 404,
  conflict: 409,
  slug_taken: 409,
  category_in_use: 409,
  content_too_large: 413,
};

export const domainError = (c: Context, error: DomainError) =>
  apiError(c, DOMAIN_STATUS[error.code], error.code, error.message, error.fields);
