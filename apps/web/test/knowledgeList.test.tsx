import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { json, mockApi, offline, pageOf, summary } from "./api";
import { setMedia } from "./matchMedia";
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
const openFilters = async () => fireEvent.click(await screen.findByRole("button", { name: /^Filters/ }));
const chip = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
const row = () => within(screen.getByRole("group", { name: "Quick filters" }));
const rowNames = () => row().getAllByRole("button").map((b) => b.textContent);
const popup = () => within(screen.getByRole("dialog", { name: "Filters" }));
const searchBox = () => popup().getByRole("searchbox", { name: "Search articles" }) as HTMLInputElement;
const closeDialog = () => act(() => void screen.getByRole("dialog", { name: "Filters" }).dispatchEvent(new Event("close")));

describe("danh sách kiến thức", () => {
  it("hiện bài với link tới bài, category và tag", async () => {
    open();
    expect((await main().findByRole("link", { name: "Hello" })).getAttribute("href")).toBe("/knowledge/hello");
    expect((await main().findByRole("link", { name: "React" })).getAttribute("href")).toBe("/knowledge?category=react");
    expect(main().getByRole("link", { name: "Alpha" }).getAttribute("href")).toBe("/knowledge?tag=alpha");
    expect(main().getByText("About hello")).toBeTruthy();
    expect(screen.queryByText(/^Page /)).toBeNull();
  });
  it("gửi filter lấy từ URL", async () => {
    const { server } = open("/knowledge?type=hook&category=web&tag=alpha&tag=beta&language=typescript&sort=title&page=2");
    await screen.findByRole("heading", { level: 2, name: "Web" });
    expect(sent(server).getAll("tag")).toEqual(["alpha", "beta"]);
    expect(Object.fromEntries(sent(server))).toMatchObject({ type: "hook", category: "web", language: "typescript", sort: "title", page: "2" });
    expect(chip("Hook").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("Web docs")).toBeTruthy();
    expect(chip("Filters, 5 active").getAttribute("aria-haspopup")).toBe("dialog");
    await openFilters();
    expect([select("Category").value, select("Sort").value]).toEqual(["web", "title"]);
  });
  it("đổi filter về trang 1 và ghi vào URL", async () => {
    const { server, router } = open("/knowledge?page=2");
    await screen.findByRole("button", { name: "Beta" });
    fireEvent.click(chip("Tip"));
    await waitFor(() => expect(sent(server).get("type")).toBe("tip"));
    expect(sent(server).get("page")).toBe("1");
    fireEvent.click(chip("Beta"));
    await waitFor(() => expect(sent(server).getAll("tag")).toEqual(["beta"]));
    expect(router.state.location.search).toBe("?type=tip&tag=beta");
    fireEvent.click(chip("Tip"));
    await waitFor(() => expect(router.state.location.search).toBe("?tag=beta"));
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
    expect((await screen.findByRole("button", { name: "Unknown: old" })).getAttribute("aria-pressed")).toBe("true");
    await openFilters();
    await waitFor(() => expect(select("Category").selectedOptions[0]!.textContent).toBe("Unknown: gone"));
    closeDialog();
    fireEvent.click(chip("Unknown: old"));
    await waitFor(() => expect(router.state.location.search).toBe("?category=gone"));
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => expect(router.state.location.search).toBe(""));
  });
  it("tối đa 10 tag: chip chưa chọn bị khóa", async () => {
    const many = Array.from({ length: 11 }, (_, i) => ({ id: `t${i}`, name: `t${i}`, slug: `t${i}` }));
    open(`/knowledge?${many.slice(0, 10).map((t) => `tag=${t.slug}`).join("&")}`, { "GET /tags": json(many) });
    await screen.findByRole("button", { name: "t9" });
    await openFilters();
    const inPopup = (name: string) => popup().getByRole("button", { name }) as HTMLButtonElement;
    await waitFor(() => expect(inPopup("t10").disabled).toBe(true));
    expect(inPopup("t0").disabled).toBe(false);
  });
  it("popup: đổi Language áp dụng ngay, đóng thì focus về nút", async () => {
    const { server, router } = open();
    await openFilters();
    fireEvent.change(select("Language"), { target: { value: "typescript" } });
    await waitFor(() => expect(sent(server).get("language")).toBe("typescript"));
    expect(router.state.historyAction).toBe("REPLACE");
    closeDialog();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(chip("Filters, 1 active"));
  });
  it("trang không có ô tìm và nút Search; ô tìm nằm trong popup và được focus", async () => {
    open();
    await main().findByRole("link", { name: "Hello" });
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(screen.queryByRole("button", { name: "Search" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
    await openFilters();
    expect(document.activeElement).toBe(searchBox());
  });
  it("một hàng: 6 chip, phần còn lại nằm sau +N và mở popup", async () => {
    open();
    await screen.findByRole("button", { name: "Alpha" });
    expect(rowNames()).toEqual(["Hook", "Snippet", "Tip", "Trick", "Alpha", "Beta", "+2"]);
    fireEvent.click(chip("+2 more filters"));
    expect(popup().getByRole("button", { name: "Note" })).toBeTruthy();
    expect(popup().getByRole("button", { name: "Reference" })).toBeTruthy();
  });
  it("filter đang chọn đứng đầu hàng", async () => {
    open("/knowledge?type=reference&tag=beta");
    await screen.findByRole("button", { name: "Alpha" });
    expect(rowNames().slice(0, 2)).toEqual(["Reference", "Beta"]);
  });
  it("màn hẹp chỉ 2 chip: một type, một tag", async () => {
    setMedia("(width < 40rem)", true);
    open();
    await screen.findByRole("button", { name: "Alpha" });
    expect(rowNames()).toEqual(["Hook", "Alpha", "+6"]);
  });
  it("màn hẹp: filter đang chọn vẫn hiện đủ", async () => {
    setMedia("(width < 40rem)", true);
    open("/knowledge?type=note&tag=alpha&tag=beta&tag=c&tag=d", {
      "GET /tags": json([...tags, { id: "c", name: "C", slug: "c" }, { id: "d", name: "D", slug: "d" }]),
    });
    await screen.findByRole("button", { name: "Alpha" });
    expect(rowNames()).toEqual(["Note", "Alpha", "Beta", "C", "D", "+5"]);
  });
  it("popup: Show N articles đóng popup; gõ chữ thì nút thành Search và đặt q", async () => {
    const { server, router } = open("/knowledge?page=2", { "GET /knowledge": json(pageOf([summary()], 21)) });
    await screen.findByText(/^Page /);
    await openFilters();
    fireEvent.click(popup().getByRole("button", { name: "Show 21 articles" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(router.state.location.search).toBe("?page=2");
    await openFilters();
    fireEvent.change(searchBox(), { target: { value: "cache" } });
    fireEvent.click(popup().getByRole("button", { name: "Search" }));
    await waitFor(() => expect(sent(server).get("q")).toBe("cache"));
    expect(router.state.historyAction).toBe("PUSH");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("từ khóa hiện thành chip, bấm thì bỏ", async () => {
    const { router } = open("/knowledge?q=cache&type=hook");
    fireEvent.click(await screen.findByRole("button", { name: "Remove search “cache”" }));
    await waitFor(() => expect(router.state.location.search).toBe("?type=hook"));
    expect(screen.queryByRole("button", { name: /^Remove search/ })).toBeNull();
  });
  it("popup: Clear filters xóa hết, kể cả chữ trong ô tìm", async () => {
    const { router } = open("/knowledge?q=cache&type=hook");
    await openFilters();
    fireEvent.click(popup().getByRole("button", { name: "Clear filters" }));
    await waitFor(() => expect(router.state.location.search).toBe(""));
    expect(searchBox().value).toBe("");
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
