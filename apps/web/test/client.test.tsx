import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { api, ApiError } from "../src/api/client";
import { ErrorNotice } from "../src/api/ErrorNotice";
import { fail, json, mockApi, noContent, offline } from "./api";

const error = (path = "/x") => api(path).then(() => { throw new Error("no error"); }, (e: ApiError) => e);

describe("api", () => {
  it("gửi body JSON và trả JSON", async () => {
    const server = mockApi({ "POST /tags": json({ id: "t" }, 201) });
    await expect(api("/tags", { method: "POST", body: { name: "A" } })).resolves.toEqual({ id: "t" });
    const [call] = server.sent("POST /tags");
    expect(call!.url.pathname).toBe("/api/v1/tags");
    expect(call!.body).toEqual({ name: "A" });
    expect(new Headers(call!.init?.headers).get("content-type")).toBe("application/json");
  });
  it("204 trả undefined", async () => {
    mockApi({ "DELETE /tags/t": noContent });
    await expect(api("/tags/t", { method: "DELETE" })).resolves.toBeUndefined();
  });
  it("lỗi server giữ status, code và bỏ tiền tố fields.", async () => {
    mockApi({ "GET /x": fail(400, "validation", { "fields.title": "Too long", slug: "Bad" }) });
    expect(await error()).toMatchObject({ status: 400, code: "validation", fields: { title: "Too long", slug: "Bad" } });
  });
  it("mất mạng", async () => {
    mockApi({ "GET /x": offline });
    expect(await error()).toMatchObject({ status: 0, code: "network", fields: {} });
  });
  it.each([200, 503])("response %i không phải JSON", async (status) => {
    mockApi({ "GET /x": () => new Response("<!doctype html>", { status }) });
    expect(await error()).toMatchObject({ status, code: "internal" });
  });
});

describe("ErrorNotice", () => {
  it("401 có link đăng nhập mở tab mới", () => {
    render(<ErrorNotice error={new ApiError(401, "unauthorized", "x")} />);
    const link = screen.getByRole("link", { name: "Sign in again" });
    expect([link.getAttribute("href"), link.getAttribute("target")]).toEqual(["/api/v1/auth/github", "_blank"]);
  });
  it.each([
    [new ApiError(0, "network", "x"), /Could not reach the server/],
    [new ApiError(409, "conflict", "x"), /changed somewhere else/],
    [new ApiError(500, "internal", "x"), /Something went wrong/],
    [new ApiError(409, "category_in_use", "Category still has items"), /Category still has items/],
  ])("%o", (value, text) => {
    render(<ErrorNotice error={value} />);
    expect(screen.getByRole("alert").textContent).toMatch(text);
  });
  it("có nút thử lại khi được truyền onRetry", () => {
    const onRetry = vi.fn();
    render(<ErrorNotice error={new ApiError(0, "network", "x")} onRetry={onRetry} />);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
