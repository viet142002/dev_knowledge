import { DomainError } from "@devspace/core";
import type { Context } from "hono";
import type { z } from "zod";

const invalid = (fields?: Record<string, string>) => new DomainError("validation", "Invalid request", fields);

export function parseQuery<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  throw invalid(Object.fromEntries(result.error.issues.map((issue) => [issue.path.join(".") || "body", issue.message])));
}

export async function readJson<T>(c: Context, schema: z.ZodType<T>): Promise<T> {
  // Only bad JSON becomes a validation error; other read failures (e.g. the size limit) pass through.
  const body: unknown = await c.req.json().catch((error: unknown) => {
    throw error instanceof SyntaxError ? invalid() : error;
  });
  return parseQuery(schema, body);
}
