import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, httpConfig, request } from "../src/api/httpClient";
import { fail, json, mockApi, noContent, offline } from "./api";

const defaults = { ...httpConfig, retryDelaysMs: [...httpConfig.retryDelaysMs] };
beforeEach(() => {
  httpConfig.retryDelaysMs = [1, 1];
});
afterEach(() => Object.assign(httpConfig, defaults));

const failure = (path = "/x", options: Parameters<typeof request>[1] = {}) =>
  request(path, options).then(() => { throw new Error("no error"); }, (e: unknown) => e);

/** A fetch that never answers; it only ends when its signal aborts. */
const hang = ((_input: RequestInfo | URL, init?: RequestInit) =>
  new Promise<Response>((_, reject) => {
    init?.signal?.addEventListener("abort", () => reject(init.signal!.reason ?? new DOMException("aborted", "AbortError")));
  })) satisfies typeof fetch;

describe("request: bản dịch response", () => {
  it("gửi body JSON và trả JSON", async () => {
    const server = mockApi({ "POST /tags": json({ id: "t" }, 201) });
    await expect(request("/tags", { method: "POST", body: { name: "A" } })).resolves.toEqual({ id: "t" });
    const [call] = server.sent("POST /tags");
    expect(call!.url.pathname).toBe("/api/v1/tags");
    expect(call!.body).toEqual({ name: "A" });
    expect(new Headers(call!.init?.headers).get("content-type")).toBe("application/json");
  });
  it("204 trả undefined", async () => {
    mockApi({ "DELETE /tags/t": noContent });
    await expect(request("/tags/t", { method: "DELETE" })).resolves.toBeUndefined();
  });
  it("lỗi server giữ status, code và bỏ tiền tố fields.", async () => {
    mockApi({ "POST /x": fail(400, "validation", { "fields.title": "Too long", slug: "Bad" }) });
    expect(await failure("/x", { method: "POST" })).toMatchObject({
      status: 400, code: "validation", fields: { title: "Too long", slug: "Bad" },
    });
  });
  it("mất mạng khi ghi", async () => {
    mockApi({ "POST /x": offline });
    expect(await failure("/x", { method: "POST" })).toMatchObject({ status: 0, code: "network", fields: {} });
  });
  it.each([200, 400])("response %i không phải JSON", async (status) => {
    mockApi({ "POST /x": () => new Response("<!doctype html>", { status }) });
    expect(await failure("/x", { method: "POST" })).toMatchObject({ status, code: "internal" });
  });
});

describe("request: retry", () => {
  it("GET lỗi mạng: thử lại rồi thành công", async () => {
    let calls = 0;
    const server = mockApi({ "GET /x": () => (++calls < 3 ? offline({} as never) : Response.json({ ok: true })) });
    await expect(request("/x")).resolves.toEqual({ ok: true });
    expect(server.sent("GET /x")).toHaveLength(3);
  });
  it("GET hết lần thử: ném lỗi cuối, đúng 3 request", async () => {
    const server = mockApi({ "GET /x": offline });
    expect(await failure()).toMatchObject({ status: 0, code: "network" });
    expect(server.sent("GET /x")).toHaveLength(3);
  });
  it.each([429, 502, 503, 504])("GET %i được retry", async (status) => {
    const server = mockApi({ "GET /x": fail(status, "x") });
    expect(await failure()).toMatchObject({ status });
    expect(server.sent("GET /x")).toHaveLength(3);
  });
  it.each([400, 401, 404, 409, 500])("GET %i không retry", async (status) => {
    const server = mockApi({ "GET /x": fail(status, "x") });
    expect(await failure()).toMatchObject({ status });
    expect(server.sent("GET /x")).toHaveLength(1);
  });
  it.each(["POST", "PATCH", "PUT", "DELETE"] as const)("%s lỗi mạng: đúng một request", async (method) => {
    const server = mockApi({ [`${method} /x`]: offline });
    expect(await failure("/x", { method })).toMatchObject({ code: "network" });
    expect(server.sent(`${method} /x`)).toHaveLength(1);
  });
  it.each(["POST", "PATCH", "PUT", "DELETE"] as const)("%s nhận 503: đúng một request", async (method) => {
    const server = mockApi({ [`${method} /x`]: fail(503, "x") });
    expect(await failure("/x", { method })).toMatchObject({ status: 503 });
    expect(server.sent(`${method} /x`)).toHaveLength(1);
  });
  it("retryDelaysMs rỗng: không retry", async () => {
    httpConfig.retryDelaysMs = [];
    const server = mockApi({ "GET /x": offline });
    await failure();
    expect(server.sent("GET /x")).toHaveLength(1);
  });
});

describe("request: timeout", () => {
  it("quá hạn: ApiError code timeout, status 0", async () => {
    httpConfig.retryDelaysMs = [];
    httpConfig.readTimeoutMs = 10;
    vi.stubGlobal("fetch", hang);
    expect(await failure()).toMatchObject({ status: 0, code: "timeout" });
  });
  it("timeout của lần đầu không làm hỏng lần retry", async () => {
    httpConfig.readTimeoutMs = 20;
    const fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) =>
      fetch.mock.calls.length === 1 ? hang(input, init) : Promise.resolve(Response.json({ ok: true })));
    vi.stubGlobal("fetch", fetch);
    await expect(request("/x")).resolves.toEqual({ ok: true });
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it("ghi dùng writeTimeoutMs, đọc dùng readTimeoutMs", async () => {
    httpConfig.retryDelaysMs = [];
    httpConfig.readTimeoutMs = 10;
    httpConfig.writeTimeoutMs = 5_000;
    const spy = vi.spyOn(globalThis, "setTimeout");
    vi.stubGlobal("fetch", hang);
    await failure("/x");
    expect(spy.mock.calls.map(([, ms]) => ms)).toContain(10);
    spy.mockClear();
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({})));
    await request("/x", { method: "POST" });
    expect(spy.mock.calls.map(([, ms]) => ms)).toContain(5_000);
  });
});

/** Headers arrive at once; the body never does and only ends when the signal aborts. */
const stalledBody = () =>
  vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
    const body = new ReadableStream({
      start(controller) {
        init?.signal?.addEventListener("abort", () => controller.error(init.signal!.reason ?? new DOMException("aborted", "AbortError")));
      },
    });
    return new Response(body, { status: 200, headers: { "content-type": "application/json" } });
  });

describe("request: body đang đọc", () => {
  it("timeout khi đọc body: ApiError timeout, không phải internal", async () => {
    httpConfig.retryDelaysMs = [];
    httpConfig.readTimeoutMs = 20;
    vi.stubGlobal("fetch", stalledBody());
    expect(await failure()).toMatchObject({ status: 0, code: "timeout" });
  });
  it("GET timeout khi đọc body được retry", async () => {
    httpConfig.readTimeoutMs = 20;
    const fetch = stalledBody();
    vi.stubGlobal("fetch", fetch);
    await failure();
    expect(fetch).toHaveBeenCalledTimes(3);
  });
  it("người gọi hủy khi đang đọc body: ném reason", async () => {
    vi.stubGlobal("fetch", stalledBody());
    const controller = new AbortController();
    const pending = failure("/x", { signal: controller.signal });
    await new Promise((resolve) => setTimeout(resolve, 5));
    controller.abort(new Error("stale"));
    const error = await pending;
    expect(error).not.toBeInstanceOf(ApiError);
    expect((error as Error).message).toBe("stale");
  });
});

describe("request: người gọi hủy", () => {
  it("đang fetch: ném reason, không retry, không phải ApiError", async () => {
    const fetch = vi.fn(hang);
    vi.stubGlobal("fetch", fetch);
    const controller = new AbortController();
    const pending = failure("/x", { signal: controller.signal });
    controller.abort(new Error("stale"));
    const error = await pending;
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(ApiError);
    expect((error as Error).message).toBe("stale");
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("hủy khi đang chờ giữa hai lần thử: dừng ngay, không còn timer", async () => {
    vi.useFakeTimers();
    try {
      httpConfig.retryDelaysMs = [60_000];
      mockApi({ "GET /x": offline });
      const controller = new AbortController();
      const pending = failure("/x", { signal: controller.signal });
      await vi.advanceTimersByTimeAsync(0);
      controller.abort(new Error("stale"));
      expect((await pending)).toMatchObject({ message: "stale" });
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
  it("signal đã hủy sẵn: không gọi fetch", async () => {
    const server = mockApi({ "GET /x": json({}) });
    const controller = new AbortController();
    controller.abort(new Error("early"));
    expect(await failure("/x", { signal: controller.signal })).toMatchObject({ message: "early" });
    expect(server.sent("GET /x")).toHaveLength(0);
  });
});
