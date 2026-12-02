import { API_BASE } from "./endpoints";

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

/** Tunable in one place; tests zero the retries. */
export const httpConfig = {
  readTimeoutMs: 15_000,
  writeTimeoutMs: 30_000,
  /** Waits before each retry of a GET/HEAD. Writes are never retried: they are guarded by `updatedAt`. */
  retryDelaysMs: [300, 900],
};

interface Options {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  cache?: RequestCache;
  signal?: AbortSignal;
}

interface ErrorBody {
  error?: { code?: unknown; message?: unknown; fields?: Record<string, string> };
}

const RETRY_STATUS = new Set([429, 502, 503, 504]);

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

type Outcome = { data: unknown; status: number; ok: boolean } | ApiError;

/** One attempt, timed out as a whole (headers and body). Throws only the caller's abort reason. */
async function attempt(url: string, init: RequestInit, timeoutMs: number, caller?: AbortSignal): Promise<Outcome> {
  const controller = new AbortController();
  let timedOut = false;
  const onAbort = () => controller.abort(caller?.reason);
  caller?.addEventListener("abort", onAbort, { once: true });
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const data = response.status === 204 ? undefined : await response.json().catch((error: unknown) => {
          // An abort mid-body is a timeout or a caller abort, not a malformed body.
          if (controller.signal.aborted) throw error;
          return null;
        });
    return { data, status: response.status, ok: response.ok };
  } catch {
    if (caller?.aborted) throw caller.reason;
    return timedOut
      ? new ApiError(0, "timeout", "The server took too long to respond")
      : new ApiError(0, "network", "Could not reach the server");
  } finally {
    clearTimeout(timer);
    caller?.removeEventListener("abort", onAbort);
  }
}

/** Waits, but ends at once (with the abort reason) when the caller gives up. */
function pause(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal!.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export async function request<T>(path: string, { method = "GET", body, cache, signal }: Options = {}): Promise<T> {
  const read = method === "GET";
  const delays = read ? httpConfig.retryDelaysMs : [];
  const init: RequestInit = {
    method: read ? undefined : method,
    cache,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  };
  for (let tried = 0; ; tried++) {
    signal?.throwIfAborted();
    const outcome = await attempt(
      `${API_BASE}${path}`, init, read ? httpConfig.readTimeoutMs : httpConfig.writeTimeoutMs, signal,
    );
    const status = outcome instanceof ApiError ? 0 : outcome.status;
    const transient = outcome instanceof ApiError || RETRY_STATUS.has(status);
    if (transient && tried < delays.length) {
      await pause(delays[tried]!, signal);
      continue;
    }
    if (outcome instanceof ApiError) throw outcome;
    if (status === 204) return undefined as T;
    if (!outcome.ok || outcome.data === null) throw toError(status, outcome.data);
    return outcome.data as T;
  }
}
