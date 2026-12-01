import type { AdminKnowledge, KnowledgeFields, Page } from "@devspace/shared";
import { vi } from "vitest";

type Handler = (request: { url: URL; body: unknown }) => Response | Promise<Response>;
interface Call { key: string; url: URL; body: unknown; init?: RequestInit }

/** Stubs fetch with "METHOD /path" routes (without /api/v1). Signed in unless overridden. */
export function mockApi(handlers: Record<string, Handler> = {}) {
  const calls: Call[] = [];
  const routes: Record<string, Handler> = { "GET /auth/me": json({ authenticated: true }), ...handlers };
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), "http://localhost");
    const key = `${init?.method ?? "GET"} ${url.pathname.replace("/api/v1", "")}`;
    const body: unknown = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    calls.push({ key, url, body, init });
    const handler = routes[key];
    if (!handler) throw new Error(`unexpected request: ${key}`);
    return handler({ url, body });
  }));
  return { routes, sent: (key: string) => calls.filter((call) => call.key === key) };
}
export function json(body: unknown, status = 200): Handler {
  return () => Response.json(body, { status });
}
export const fail = (status: number, code: string, fields?: Record<string, string>): Handler =>
  json({ error: { code, message: `server: ${code}`, fields } }, status);
export const noContent: Handler = () => new Response(null, { status: 204 });
export const offline: Handler = () => { throw new TypeError("offline"); };
export function deferred() {
  let resolve!: (response: Response) => void;
  const promise = new Promise<Response>((done) => { resolve = done; });
  return { handler: (() => promise) satisfies Handler, resolve };
}
export const pageOf = <T>(items: T[], total = items.length, page = 1): Page<T> => ({ items, page, pageSize: 20, total });
export const article = (patch: Partial<AdminKnowledge> = {}, fields: Partial<KnowledgeFields> = {}): AdminKnowledge => ({
  id: "k1", status: "draft", isFavorite: false, hasDraft: false, createdAt: 1, updatedAt: 100,
  publishedAt: null, publishedSlug: null, ...patch,
  fields: {
    title: "Hello", slug: "hello", summary: "", type: "note", contentMarkdown: "Body", language: null,
    categoryId: null, tagIds: [], sourceUrl: null, seoTitle: null, seoDescription: null, ...fields,
  },
});
