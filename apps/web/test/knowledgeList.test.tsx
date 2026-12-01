import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { json, mockApi, offline, pageOf, summary } from "./api";
import { renderAt } from "./render";

const categories = [
  { id: "w", name: "Web", slug: "web", parentId: null, description: "Web docs", icon: null, sortOrder: 0 },
  { id: "r", name: "React", slug: "react", parentId: "w", description: "", icon: null, sortOrder: 0 },
];
const tags = [{ id: "a", name: "Alpha", slug: "alpha" }, { id: "b", name: "Beta", slug: "beta" }];
const open = (path = "/knowledge", handlers = {}) => {
  const server = mockApi({
    "GET /categories": json(categories), "GET /tags": json(tags),
    "GET /knowledge": json(pageOf([summary({ categoryId: "r", tags: [tags[0]!] })])),
    "GET /knowledge/getting-started": json({ error: { code: "not_found", message: "x" } }, 404),
    ...handlers,
  });
  return { server, router: renderAt(path) };
};
const sent = (server: ReturnType<typeof mockApi>) => server.sent("GET /knowledge").at(-1)!.url.searchParams;
const select = (name: string) => screen.getByRole("combobox", { name }) as HTMLSelectElement;
const main = () => within(screen.getByRole("main"));

describe("danh sách kiến thức", () => {
  it("hiện bài với link tới bài, category và tag", async () => {
    open();
    expect((await main().findByRole("link", { name: "Hello" })).getAttribute("href")).toBe("/knowledge/hello");
    expect((await main().findByRole("link", { name: "React" })).getAttribute("href")).toBe("/knowledge?category=react");
    expect(main().getByRole("link", { name: "Alpha" }).getAttribute("href")).toBe("/knowledge?tag=alpha");
    expect(main().getByText("About hello")).toBeTruthy();
    expect(screen.getByText("Page 1 of 1")).toBeTruthy();
  });
  it("gửi filter lấy từ URL", async () => {
    const { server } = open("/knowledge?type=hook&category=web&tag=alpha&tag=beta&language=typescript&sort=title&page=2");
    await screen.findByRole("heading", { level: 2, name: "Web" });
    expect(sent(server).getAll("tag")).toEqual(["alpha", "beta"]);
    expect(Object.fromEntries(sent(server))).toMatchObject({ type: "hook", category: "web", language: "typescript", sort: "title", page: "2" });
    expect([select("Type").value, select("Category").value, select("Sort").value]).toEqual(["hook", "web", "title"]);
    expect(screen.getByText("Web docs")).toBeTruthy();
  });
  it("đổi filter về trang 1 và ghi vào URL", async () => {
    const { server, router } = open("/knowledge?page=2");
    await screen.findByRole("checkbox", { name: "Beta" });
    fireEvent.change(select("Type"), { target: { value: "note" } });
    await waitFor(() => expect(sent(server).get("type")).toBe("note"));
    expect(sent(server).get("page")).toBe("1");
    fireEvent.click(screen.getByRole("checkbox", { name: "Beta" }));
    await waitFor(() => expect(sent(server).getAll("tag")).toEqual(["beta"]));
    expect(router.state.location.search).toBe("?type=note&tag=beta");
  });
  it("bỏ giá trị lạ trong URL", async () => {
    const many = Array.from({ length: 12 }, (_, i) => `tag=t${i}`).join("&");
    const { server } = open(`/knowledge?type=zzz&language=cobol&sort=x&page=abc&category=${"a".repeat(300)}&tag=Bad%20Tag&${many}`);
    await main().findByRole("link", { name: "Hello" });
    expect(sent(server).getAll("tag")).toEqual(Array.from({ length: 10 }, (_, i) => `t${i}`));
    expect([...new Set(sent(server).keys())].sort()).toEqual(["page", "tag"]);
    expect(sent(server).get("page")).toBe("1");
  });
  it("category và tag không còn: hiện đúng filter, xóa được", async () => {
    const { router } = open("/knowledge?category=gone&tag=old", { "GET /knowledge": json(pageOf([])) });
    await screen.findByText("No articles found.");
    await waitFor(() => expect(select("Category").selectedOptions[0]!.textContent).toBe("Unknown: gone"));
    expect(((await screen.findByRole("checkbox", { name: "Unknown: old" })) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => expect(router.state.location.search).toBe(""));
  });
  it("Next sang trang sau", async () => {
    const { server } = open("/knowledge", { "GET /knowledge": json(pageOf([summary()], 21)) });
    await screen.findByText("Page 1 of 2");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(sent(server).get("page")).toBe("2"));
  });
  it("category tải lỗi: vẫn có danh sách, có nút thử lại", async () => {
    const { server } = open("/knowledge", { "GET /categories": offline });
    const retry = await main().findByRole("button", { name: "Try again" });
    expect(await main().findByRole("link", { name: "Hello" })).toBeTruthy();
    server.routes["GET /categories"] = json(categories);
    fireEvent.click(retry);
    expect(await main().findByRole("link", { name: "React" })).toBeTruthy();
  });
  it("lỗi tải: thử lại được", async () => {
    const { server } = open("/knowledge", { "GET /knowledge": offline });
    const retry = await main().findByRole("button", { name: "Try again" });
    server.routes["GET /knowledge"] = json(pageOf([summary()]));
    fireEvent.click(retry);
    expect(await main().findByRole("link", { name: "Hello" })).toBeTruthy();
  });
});
