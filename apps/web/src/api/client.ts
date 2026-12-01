export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface Options {
  method?: "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  cache?: RequestCache;
}

interface ErrorBody {
  error?: { code?: unknown; message?: unknown; fields?: Record<string, string> };
}

function toError(status: number, data: unknown): ApiError {
  const error = (data as ErrorBody | null)?.error;
  if (typeof error?.code !== "string" || typeof error.message !== "string") {
    return new ApiError(status, "internal", `Request failed (${status})`);
  }
  // Schema errors name a field "fields.title", domain errors just "title".
  const fields = Object.fromEntries(
    Object.entries(error.fields ?? {}).map(([key, value]) => [key.replace(/^fields\./, ""), value]),
  );
  return new ApiError(status, error.code, error.message, fields);
}

export async function api<T>(path: string, { method, body, cache }: Options = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      cache,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "network", "Could not reach the server");
  }
  if (response.status === 204) return undefined as T;
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok || data === null) throw toError(response.status, data);
  return data as T;
}
