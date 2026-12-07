import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { describe, expect, it, vi } from "vitest";
import { AuthProvider } from "../src/modules/auth/AuthProvider";
import { CommandPalette } from "../src/modules/search/CommandPalette";
import { fail, json, mockApi, offline, pageOf, summary } from "./api";

const categories = [
  { id: "q", name: "Quản lý", slug: "quan-ly", parentId: null, description: "", icon: null, sortOrder: 0 },
];
const tags = [{ id: "t1", name: "Hooks", slug: "hooks" }];
const handlers = (extra = {}) => ({
  "GET /categories": json(categories), "GET /tags": json(tags),
  "GET /knowledge": json(pageOf([summary({ title: "Debounce guide", slug: "debounce-guide" })])), ...extra,
});

function mount(open = true) {
  const onClose = vi.fn();
  const router = createMemoryRouter(
    [{
      path: "*",
      element: (
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <AuthProvider><CommandPalette open={open} onClose={onClose} /></AuthProvider>
        </QueryClientProvider>
      ),
    }],
    { initialEntries: ["/start"] },
  );
  const view = render(<RouterProvider router={router} />);
  return { router, onClose, view };
}
const input = () => screen.getByRole("combobox") as HTMLInputElement;
const type = (value: string) => fireEvent.change(input(), { target: { value } });
const option = (name: string | RegExp) => screen.findByRole("option", { name });

describe("command palette", () => {
  it("focus ở ô nhập; gõ ra bài, category, tag, trang", async () => {
    mockApi(handlers());
    mount();
    expect(document.activeElement).toBe(input());
    type("ly");
    expect(await option("Quản lý")).toBeTruthy();
    type("debounce");
    expect(await option("Debounce guide")).toBeTruthy();
    type("hook");
    expect(await option("Hooks")).toBeTruthy();
    type("fav");
    expect(await option("Favorites")).toBeTruthy();
  });
  it("Enter mở dòng đang chọn và đóng palette", async () => {
    mockApi(handlers());
    const { router, onClose } = mount();
    type("debounce");
    await option("Debounce guide");
    fireEvent.keyDown(input(), { key: "ArrowDown" });
    fireEvent.keyDown(input(), { key: "Enter" });
    await waitFor(() => expect(router.state.location.pathname).toBe("/knowledge/debounce-guide"));
    expect(onClose).toHaveBeenCalled();
  });
  it("chọn category và tag dẫn tới danh sách đã lọc", async () => {
    mockApi(handlers());
    const { router } = mount();
    type("ly");
    fireEvent.click(await option("Quản lý"));
    await waitFor(() => expect(router.state.location.search).toBe("?category=quan-ly"));
  });
  it("dòng Search for dẫn tới trang kết quả, mã hóa đúng", async () => {
    mockApi(handlers());
    const { router, onClose } = mount();
    type("a&b #c");
    fireEvent.click(await option("Search for “a&b #c”"));
    await waitFor(() => expect(router.state.location.pathname).toBe("/knowledge"));
    expect(router.state.location.search).toBe("?q=a%26b+%23c");
    expect(onClose).toHaveBeenCalled();
  });
  it("query chỉ dấu câu: có Search for, không gọi API bài", async () => {
    const server = mockApi(handlers());
    mount();
    type("?!");
    expect(await option("Search for “?!”")).toBeTruthy();
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(server.sent("GET /knowledge")).toHaveLength(0);
  });
  it("lỗi API: báo lỗi nhưng category, trang và Search for vẫn chọn được", async () => {
    mockApi(handlers({ "GET /knowledge": offline }));
    const { router } = mount();
    type("quan");
    expect((await screen.findByRole("alert")).textContent).toBe("Could not search articles.");
    expect(await option("Quản lý")).toBeTruthy();
    fireEvent.click(await option("Search for “quan”"));
    await waitFor(() => expect(router.state.location.search).toBe("?q=quan"));
  });
  it("API trả 500 cũng báo lỗi", async () => {
    mockApi(handlers({ "GET /knowledge": fail(500, "internal") }));
    mount();
    type("quan");
    expect(await screen.findByRole("alert")).toBeTruthy();
  });
  it("không có gì khớp: No matches", async () => {
    mockApi(handlers({ "GET /knowledge": json(pageOf([])) }));
    mount();
    type("zzzzqqq");
    await waitFor(() => expect(screen.queryByText("Searching…")).toBeNull());
    expect(await screen.findByText("No matches")).toBeTruthy();
  });
  it("Esc và bấm nền gọi onClose", async () => {
    mockApi(handlers());
    const { onClose } = mount();
    const dialog = screen.getByRole("dialog", { name: "Search" });
    fireEvent.click(input());
    expect(onClose).not.toHaveBeenCalled();
    fireEvent(dialog, new Event("close"));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(2);
  });
  it("open=false không render gì; mở lại thì ô nhập rỗng", async () => {
    mockApi(handlers());
    const { view } = mount(false);
    expect(screen.queryByRole("dialog")).toBeNull();
    view.unmount();
    mount(true);
    expect(input().value).toBe("");
  });
  it("không có cảnh báo console khi mở", async () => {
    mockApi(handlers());
    const error = vi.spyOn(console, "error");
    const warn = vi.spyOn(console, "warn");
    mount();
    type("de");
    await option("Debounce guide");
    expect(error).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });
  it("a tool is listed under Tools and opens its page", async () => {
    mockApi(handlers({ "GET /knowledge": json(pageOf([])) }));
    const { router, onClose } = mount();
    type("case");
    const item = await option("Case Converter");
    expect(screen.getByRole("group", { name: "Tools" }).contains(item)).toBe(true);
    fireEvent.click(item);
    await waitFor(() => expect(router.state.location.pathname).toBe("/tools/case-converter"));
    expect(onClose).toHaveBeenCalled();
  });
});
