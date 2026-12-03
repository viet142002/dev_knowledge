import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CodeBlock } from "../src/modules/markdown/CodeBlock";
import { fail, json, mockApi, pageOf, published, summary } from "./api";
import { renderAt } from "./render";

const shell = { "GET /categories": json([]), "GET /tags": json([{ id: "a", name: "Alpha", slug: "alpha" }]), "GET /knowledge/getting-started": fail(404, "not_found") };
const main = () => within(screen.getByRole("main"));

describe("danh sách", () => {
  it("một trang thì không có phân trang, có số bài", async () => {
    mockApi({ ...shell, "GET /knowledge": json(pageOf([summary()])) });
    renderAt("/knowledge");
    await main().findByRole("link", { name: "Hello" });
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
    expect(main().getByText("1 article")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
    expect(screen.getByRole("searchbox", { name: "Search articles" }).getAttribute("placeholder")).toBeTruthy();
  });
  it("quá trang cuối vẫn còn nút Previous", async () => {
    mockApi({ ...shell, "GET /knowledge": json(pageOf([], 1, 5)) });
    renderAt("/knowledge?page=5");
    expect(await screen.findByRole("button", { name: "Previous" })).toBeTruthy();
  });
  it("sang trang: giữ danh sách cũ với aria-busy, focus về nội dung", async () => {
    const server = mockApi({ ...shell, "GET /knowledge": json(pageOf([summary()], 21)) });
    renderAt("/knowledge");
    await main().findByRole("link", { name: "Hello" });
    server.routes["GET /knowledge"] = () => new Promise<Response>(() => {});
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(document.querySelector("[aria-busy='true']")).not.toBeNull());
    expect(main().getByRole("link", { name: "Hello" })).toBeTruthy();
    expect(document.activeElement?.id).toBe("content");
  });
  it("đổi filter không thêm vào history", async () => {
    mockApi({ ...shell, "GET /knowledge": json(pageOf([summary()])) });
    const router = renderAt("/knowledge");
    fireEvent.click(await screen.findByRole("button", { name: "Alpha" }));
    await waitFor(() => expect(router.state.location.search).toBe("?tag=alpha"));
    expect(router.state.historyAction).toBe("REPLACE");
  });
});

describe("bài viết", () => {
  const open = async (patch: object) => {
    mockApi({ ...shell, "GET /knowledge/hello": json(published({ slug: "hello", ...patch })) });
    renderAt("/knowledge/hello");
    await screen.findByText(/Published /);
  };
  it("không lặp Updated khi cùng ngày", async () => {
    await open({ publishedAt: 100, updatedAt: 100 });
    expect(screen.queryByText(/Updated /)).toBeNull();
  });
  it("hiện Updated khi khác ngày", async () => {
    await open({ publishedAt: 0, updatedAt: Date.UTC(2026, 5, 1) });
    expect(screen.getByText(/Updated Jun 1, 2026/)).toBeTruthy();
  });
});

describe("khối code", () => {
  afterEach(() => vi.useRealTimers());
  it("trạng thái Copied tự mất", async () => {
    vi.useFakeTimers();
    Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.resolve() }, configurable: true });
    render(<CodeBlock code="a" language={null} />);
    await act(async () => void fireEvent.click(screen.getByRole("button", { name: "Copy" })));
    expect(screen.getByRole("status").textContent).toBe("Copied");
    act(() => void vi.advanceTimersByTime(2000));
    expect(screen.getByRole("status").textContent).toBe("");
  });
});

describe("theme giữa các tab", () => {
  it("tab khác đổi theme thì tab này theo", () => {
    localStorage.setItem("devspace.theme", "dark");
    window.dispatchEvent(new StorageEvent("storage", { key: "devspace.theme", newValue: "dark" }));
    expect(window.devspaceTheme.get()).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });
});
