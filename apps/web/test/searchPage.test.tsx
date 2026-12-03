import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { json, mockApi, pageOf, summary } from "./api";
import { renderAt } from "./render";

const open = (path: string, handlers = {}) => {
  const server = mockApi({
    "GET /categories": json([]), "GET /tags": json([]), "GET /knowledge": json(pageOf([summary()])), ...handlers,
  });
  return { server, router: renderAt(path) };
};
const sent = (server: ReturnType<typeof mockApi>) => server.sent("GET /knowledge").at(-1)!.url.searchParams;
const openFilters = () => fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
// The search box is in the filter popup.
const box = () => {
  if (!screen.queryByRole("dialog", { name: "Filters" })) openFilters();
  return screen.getByRole("searchbox", { name: "Search articles" }) as HTMLInputElement;
};
const submit = (value: string) => {
  fireEvent.change(box(), { target: { value } });
  fireEvent.submit(box().closest("form")!);
};

describe("trang kết quả tìm kiếm", () => {
  it("gửi q lấy từ URL và điền vào ô tìm", async () => {
    const { server } = open("/knowledge?q=debounce");
    await within(screen.getByRole("main")).findByRole("link", { name: "Hello" });
    expect(sent(server).get("q")).toBe("debounce");
    expect(box().value).toBe("debounce");
  });
  it("có q thì ẩn Sort và ghi xếp theo độ liên quan", async () => {
    open("/knowledge?q=debounce");
    await within(screen.getByRole("main")).findByRole("link", { name: "Hello" });
    openFilters();
    expect(screen.getByText("Sorted by relevance")).toBeTruthy();
    expect(screen.queryByRole("combobox", { name: "Sort" })).toBeNull();
    act(() => void screen.getByRole("dialog", { name: "Filters" }).dispatchEvent(new Event("close")));
    submit("");
    openFilters();
    expect(await screen.findByRole("combobox", { name: "Sort" })).toBeTruthy();
    expect(screen.queryByText("Sorted by relevance")).toBeNull();
  });
  it("gửi form đặt q, về trang 1, giữ filter khác", async () => {
    const { server, router } = open("/knowledge?type=hook&page=3");
    await within(screen.getByRole("main")).findByRole("link", { name: "Hello" });
    submit(" cache ");
    await waitFor(() => expect(sent(server).get("q")).toBe("cache"));
    expect(router.state.location.search).toBe("?q=cache&type=hook");
    expect(sent(server).get("page")).toBe("1");
  });
  it("submit ô rỗng bỏ q", async () => {
    const { router } = open("/knowledge?q=abc");
    await within(screen.getByRole("main")).findByRole("link", { name: "Hello" });
    submit("");
    await waitFor(() => expect(router.state.location.search).toBe(""));
  });
  it("q dài hơn 200 ký tự bị cắt, q chỉ có khoảng trắng bị bỏ", async () => {
    const long = open(`/knowledge?q=${"a".repeat(300)}`);
    await within(screen.getByRole("main")).findByRole("link", { name: "Hello" });
    expect(sent(long.server).get("q")).toBe("a".repeat(200));
  });
  it("q chỉ có khoảng trắng không được gửi", async () => {
    const { server } = open("/knowledge?q=%20%20");
    await within(screen.getByRole("main")).findByRole("link", { name: "Hello" });
    expect(sent(server).has("q")).toBe(false);
  });
  it("không có kết quả: nói rõ từ khóa", async () => {
    open("/knowledge?q=cache", { "GET /knowledge": json(pageOf([])) });
    expect(await screen.findByText("No articles match “cache”.")).toBeTruthy();
  });
  it("không có q và không có bài: vẫn là No articles found", async () => {
    open("/knowledge", { "GET /knowledge": json(pageOf([])) });
    expect(await screen.findByText("No articles found.")).toBeTruthy();
  });
  it("&, #, % và dấu nháy đi nguyên vẹn", async () => {
    const { server } = open("/knowledge");
    await within(screen.getByRole("main")).findByRole("link", { name: "Hello" });
    submit(`a&b #c 100% "x"`);
    await waitFor(() => expect(sent(server).get("q")).toBe(`a&b #c 100% "x"`));
  });
  it("q chỉ có dấu câu bị bỏ: không gửi, không ghi xếp theo độ liên quan", async () => {
    const { server } = open("/knowledge?q=%3F!");
    await within(screen.getByRole("main")).findByRole("link", { name: "Hello" });
    expect(sent(server).has("q")).toBe(false);
    openFilters();
    expect(screen.queryByText("Sorted by relevance")).toBeNull();
    expect(screen.getByRole("combobox", { name: "Sort" })).toBeTruthy();
  });
});
