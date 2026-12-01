import { fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { describe, expect, it, vi } from "vitest";
import { routes } from "../src/routes";
import { renderAt } from "./render";

const h1 = (name: string) => screen.findByRole("heading", { level: 1, name });
const mainNav = () => within(screen.getByRole("navigation", { name: "Main" }));

describe("trang", () => {
  it.each([
    ["/", "DevSpace", "DevSpace"],
    ["/knowledge", "Knowledge", "Knowledge · DevSpace"],
    ["/favorites", "Favorites", "Favorites · DevSpace"],
    ["/tools", "Developer Tools", "Developer Tools · DevSpace"],
    ["/settings", "Settings", "Settings · DevSpace"],
    ["/admin", "Admin", "Admin · DevSpace"],
  ])("%s có heading và title", async (path, heading, title) => {
    renderAt(path);
    expect(await h1(heading)).toBeTruthy();
    expect(document.title).toBe(title);
  });
  it.each(["/nope", "/knowledge/abc/def", "/tools/json"])("%s là trang không tìm thấy", async (path) => {
    renderAt(path);
    expect(await h1("Page not found")).toBeTruthy();
    expect(document.title).toBe("Page not found · DevSpace");
    expect(screen.getByRole("link", { name: "Back to home" }).getAttribute("href")).toBe("/");
  });
  it("lỗi khi render hiện trang lỗi có nút tải lại", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const Boom = (): never => { throw new Error("boom"); };
    const router = createMemoryRouter([{ ...routes[0]!, children: [{ index: true, Component: Boom }] }] as typeof routes);
    render(<RouterProvider router={router} />);
    expect(await h1("Something went wrong")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reload" })).toBeTruthy();
    expect(screen.queryByText("boom")).toBeNull();
  });
});

describe("điều hướng", () => {
  it("sidebar có đủ link, chưa có Admin, đánh dấu trang hiện tại", async () => {
    renderAt("/knowledge");
    await h1("Knowledge");
    expect(mainNav().getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Home", "/"], ["Knowledge", "/knowledge"], ["Favorites", "/favorites"],
      ["Developer Tools", "/tools"], ["Settings", "/settings"],
    ]);
    const current = mainNav().getAllByRole("link").filter((a) => a.getAttribute("aria-current") === "page");
    expect(current.map((a) => a.textContent)).toEqual(["Knowledge"]);
  });
  it("bấm link chuyển trang", async () => {
    const router = renderAt("/");
    await h1("DevSpace");
    fireEvent.click(mainNav().getByRole("link", { name: "Developer Tools" }));
    expect(await h1("Developer Tools")).toBeTruthy();
    expect(router.state.location.pathname).toBe("/tools");
  });
  it("breadcrumb dẫn về Home, không hiện ở trang chủ", async () => {
    renderAt("/knowledge");
    await h1("Knowledge");
    const crumbs = within(screen.getByRole("navigation", { name: "Breadcrumb" }));
    expect(crumbs.getByRole("link", { name: "Home" }).getAttribute("href")).toBe("/");
    expect(crumbs.getByText("Knowledge").getAttribute("aria-current")).toBe("page");
  });
  it("trang chủ không có breadcrumb", async () => {
    renderAt("/");
    await h1("DevSpace");
    expect(screen.queryByRole("navigation", { name: "Breadcrumb" })).toBeNull();
  });
  it("có skip link tới nội dung", async () => {
    renderAt("/");
    await h1("DevSpace");
    expect(screen.getByRole("link", { name: "Skip to content" }).getAttribute("href")).toBe("#content");
    expect(screen.getByRole("main").id).toBe("content");
  });
});
