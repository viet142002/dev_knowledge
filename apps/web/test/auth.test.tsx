import { act, fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { publicDefault } from "./api";
import { renderAt } from "./render";

type Reply = () => Promise<Response>;
const signedIn: Reply = async () => Response.json({ authenticated: true });
const signedOut: Reply = async () => Response.json({ authenticated: false });
const loggedOut: Reply = async () => new Response(null, { status: 204 });
const offline: Reply = async () => { throw new TypeError("offline"); };
const api = (me: Reply, logout: Reply = loggedOut) => {
  const mock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    void init;
    const url = String(input);
    if (url.includes("/admin/")) return Response.json({ items: [], page: 1, pageSize: 20, total: 0 });
    if (!url.includes("/auth/")) return publicDefault(url);
    return url.endsWith("/logout") ? logout() : me();
  });
  vi.stubGlobal("fetch", mock);
  return mock;
};
const adminLink = () => within(screen.getByRole("navigation", { name: "Main" })).queryByRole("link", { name: "Admin" });
const signInLink = () => screen.queryByRole("link", { name: "Sign in with GitHub" });

describe("đăng nhập", () => {
  it("chưa đăng nhập: có link GitHub, không có link Admin", async () => {
    api(signedOut);
    renderAt("/admin");
    const link = await screen.findByRole("link", { name: "Sign in with GitHub" });
    expect(link.getAttribute("href")).toBe("/api/v1/auth/github");
    expect(adminLink()).toBeNull();
  });
  it("đã đăng nhập: có link Admin, đăng xuất được", async () => {
    const fetchMock = api(signedIn);
    renderAt("/admin");
    await screen.findByText("You are signed in.");
    expect(adminLink()?.getAttribute("href")).toBe("/admin");
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(await screen.findByRole("link", { name: "Sign in with GitHub" })).toBeTruthy();
    expect(adminLink()).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/auth/logout", expect.objectContaining({ method: "POST" }));
  });
  it("chỉ gọi /me một lần khi chuyển trang", async () => {
    const fetchMock = api(signedIn);
    const router = renderAt("/");
    await screen.findByRole("link", { name: "Admin" });
    await act(() => router.navigate("/knowledge"));
    await act(() => router.navigate("/admin"));
    expect(fetchMock.mock.calls.filter(([url]) => url === "/api/v1/auth/me")).toHaveLength(1);
  });
  it.each<[string, Reply]>([
    ["mất mạng", offline],
    ["500", async () => Response.json({ error: {} }, { status: 500 })],
    ["trả HTML", async () => new Response("<!doctype html>")],
    ["body lạ", async () => Response.json({})],
  ])("/me lỗi (%s): báo lỗi, thử lại được", async (_name, reply) => {
    api(reply);
    renderAt("/admin");
    await screen.findByText("Could not check sign-in.");
    expect(signInLink()).toBeNull();
    expect(adminLink()).toBeNull();
    api(signedIn);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("You are signed in.")).toBeTruthy();
  });
  it("/me lỗi không ảnh hưởng trang public", async () => {
    api(offline);
    renderAt("/knowledge");
    expect(await screen.findByRole("heading", { level: 1, name: "Knowledge" })).toBeTruthy();
  });
  it.each<[string, Reply]>([
    ["500", async () => new Response(null, { status: 500 })],
    ["mất mạng", offline],
  ])("đăng xuất lỗi (%s): vẫn đăng nhập, hiện lỗi", async (_name, reply) => {
    api(signedIn, reply);
    renderAt("/admin");
    fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Sign out failed. Try again.");
    expect(screen.getByText("You are signed in.")).toBeTruthy();
    expect(adminLink()).not.toBeNull();
  });
});
