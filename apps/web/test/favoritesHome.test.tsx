import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fail, json, mockApi, offline, pageOf, summary } from "./api";
import { renderAt } from "./render";

const shell = { "GET /categories": json([]), "GET /tags": json([]), "GET /knowledge/getting-started": fail(404, "not_found") };
const main = () => within(screen.getByRole("main"));

describe("favorites", () => {
  it("chỉ lấy bài favorite, giữ khi sang trang", async () => {
    const server = mockApi({ ...shell, "GET /knowledge": json(pageOf([summary()], 21)) });
    renderAt("/favorites?type=hook&favorite=false");
    await main().findByRole("link", { name: "Hello" });
    const params = () => Object.fromEntries(server.sent("GET /knowledge").at(-1)!.url.searchParams);
    expect(params()).toEqual({ favorite: "true", page: "1" });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(params()).toEqual({ favorite: "true", page: "2" }));
  });
  it("rỗng", async () => {
    mockApi({ ...shell, "GET /knowledge": json(pageOf([])) });
    renderAt("/favorites");
    expect(await screen.findByText("No favorites yet.")).toBeTruthy();
  });
});

describe("trang chủ", () => {
  it("hiện 5 bài mới nhất", async () => {
    const server = mockApi({ "GET /knowledge": json(pageOf([summary()])) });
    renderAt("/");
    expect((await main().findByRole("link", { name: "Hello" })).getAttribute("href")).toBe("/knowledge/hello");
    expect(main().getByRole("link", { name: "All knowledge" }).getAttribute("href")).toBe("/knowledge");
    expect(server.sent("GET /knowledge")[0]!.url.searchParams.get("pageSize")).toBe("5");
    expect(main().getByRole("link", { name: "About DevSpace" }).getAttribute("href")).toBe("/about");
    expect(main().getByText(summary().summary)).toBeTruthy();
  });
  it("có lối vào category gốc và meta của bài", async () => {
    const category = (id: string, parentId: string | null) => ({ id, name: id, slug: id, parentId, description: "", icon: null, sortOrder: 0 });
    mockApi({ "GET /knowledge": json(pageOf([summary()])), "GET /categories": json([category("web", null), category("react", "web")]) });
    renderAt("/");
    expect((await main().findByRole("link", { name: "web" })).getAttribute("href")).toBe("/knowledge?category=web");
    expect(main().queryByRole("link", { name: "react" })).toBeNull();
    expect(main().getByText("Hook")).toBeTruthy();
  });
  it("lỗi tải vẫn còn trang, thử lại được", async () => {
    const server = mockApi({ "GET /knowledge": offline });
    renderAt("/");
    const retry = await main().findByRole("button", { name: "Try again" });
    expect(screen.getByRole("heading", { level: 1, name: "DevSpace" })).toBeTruthy();
    server.routes["GET /knowledge"] = json(pageOf([]));
    fireEvent.click(retry);
    expect(await screen.findByText("No articles yet.")).toBeTruthy();
  });
});
