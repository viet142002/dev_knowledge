import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AuthProvider } from "../src/modules/auth/AuthProvider";
import { matchEntries, type PaletteEntry } from "../src/modules/search/entries";
import { usePaletteResults } from "../src/modules/search/usePaletteResults";
import { deferred, json, mockApi, offline, pageOf, summary } from "./api";

const entry = (label: string): PaletteEntry => ({ id: label, label, to: "/" });

describe("matchEntries", () => {
  it.each([
    ["ly", "Quản lý", true],
    ["ly", "Quản lý".normalize("NFD"), true],
    ["dong bo", "Đồng bộ", true],
    ["react hook", "React Hooks", true],
    ["react hook", "React", false],
    ["zzz", "React", false],
  ])("%j với %j khớp: %s", (query, label, expected) => {
    expect(matchEntries([entry(label)], query, 5).length).toBe(expected ? 1 : 0);
  });
  it("query rỗng trả limit entry đầu, giữ thứ tự", () => {
    expect(matchEntries(["a", "b", "c"].map(entry), "", 2).map((e) => e.label)).toEqual(["a", "b"]);
  });
  it("giới hạn số kết quả", () => {
    expect(matchEntries(["ab", "ac", "ad"].map(entry), "a", 2)).toHaveLength(2);
  });
});

function Probe({ query }: { query: string }) {
  const r = usePaletteResults(query);
  return (
    <div>
      <p data-testid="knowledge">{r.knowledge.map((k) => k.title).join("|")}</p>
      <p data-testid="categories">{r.categories.map((c) => c.label).join("|")}</p>
      <p data-testid="tags">{r.tags.map((t) => t.label).join("|")}</p>
      <p data-testid="pages">{r.pages.map((p) => p.label).join("|")}</p>
      <p data-testid="error">{r.error ? "error" : ""}</p>
      <p data-testid="searching">{String(r.searching)}</p>
    </div>
  );
}
const mount = (query: string) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const tree = (q: string) => (
    <QueryClientProvider client={client}><AuthProvider><Probe query={q} /></AuthProvider></QueryClientProvider>
  );
  const view = render(tree(query));
  return { rerender: (q: string) => view.rerender(tree(q)) };
};
const text = (id: string) => screen.getByTestId(id).textContent;
const categories = [
  { id: "q", name: "Quản lý", slug: "quan-ly", parentId: null, description: "", icon: null, sortOrder: 0 },
  ...Array.from({ length: 7 }, (_, i) => ({
    id: `x${i}`, name: `Xe ${i}`, slug: `xe-${i}`, parentId: null, description: "", icon: null, sortOrder: i + 1,
  })),
];
const tags = Array.from({ length: 7 }, (_, i) => ({ id: `t${i}`, name: `Tag ${i}`, slug: `tag-${i}` }));
const base = () => ({ "GET /categories": json(categories), "GET /tags": json(tags) });
const sentQueries = (server: ReturnType<typeof mockApi>) => server.sent("GET /knowledge").map((c) => c.url.searchParams);

describe("usePaletteResults", () => {
  it.each(["", "?!", "   "])("không gọi API cho query %j", async (query) => {
    const server = mockApi(base());
    mount(query);
    await waitFor(() => expect(text("categories")).toBeDefined());
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(server.sent("GET /knowledge")).toHaveLength(0);
  });
  it("gửi q đã trim, pageSize 8, và hiện bài", async () => {
    const server = mockApi({ ...base(), "GET /knowledge": json(pageOf([summary({ title: "Found" })])) });
    mount("  debounce ");
    await waitFor(() => expect(text("knowledge")).toBe("Found"));
    expect(Object.fromEntries(sentQueries(server)[0]!)).toEqual({ q: "debounce", pageSize: "8" });
  });
  it("cắt q còn 200 ký tự", async () => {
    const server = mockApi({ ...base(), "GET /knowledge": json(pageOf([])) });
    mount("a".repeat(300));
    await waitFor(() => expect(server.sent("GET /knowledge")).toHaveLength(1));
    expect(sentQueries(server)[0]!.get("q")).toBe("a".repeat(200));
  });
  it("ab rồi abc: response của ab về sau không đè abc", async () => {
    const ab = deferred();
    const abc = deferred();
    mockApi({
      ...base(),
      "GET /knowledge": ({ url }) => (url.searchParams.get("q") === "ab" ? ab.handler() : abc.handler()),
    });
    const { rerender } = mount("ab");
    await waitFor(() => expect(text("searching")).toBe("true"));
    await new Promise((resolve) => setTimeout(resolve, 350));
    rerender("abc");
    await new Promise((resolve) => setTimeout(resolve, 350));
    abc.resolve(Response.json(pageOf([summary({ title: "For abc" })])));
    await waitFor(() => expect(text("knowledge")).toBe("For abc"));
    ab.resolve(Response.json(pageOf([summary({ title: "For ab" })])));
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(text("knowledge")).toBe("For abc");
  });
  it("lỗi API: knowledge có error, nhóm client vẫn có", async () => {
    mockApi({ ...base(), "GET /knowledge": offline });
    mount("quan");
    await waitFor(() => expect(text("error")).toBe("error"));
    expect(text("categories")).toBe("Quản lý");
    expect(text("knowledge")).toBe("");
  });
  it("không dấu: ly ra Quản lý", async () => {
    mockApi({ ...base(), "GET /knowledge": json(pageOf([])) });
    mount("ly");
    await waitFor(() => expect(text("categories")).toBe("Quản lý"));
  });
  it("giới hạn 5 category và 5 tag; query rỗng thì hai nhóm này rỗng", async () => {
    mockApi({ ...base(), "GET /knowledge": json(pageOf([])) });
    const { rerender } = mount("tag");
    await waitFor(() => expect(text("tags").split("|")).toHaveLength(5));
    rerender("xe");
    await waitFor(() => expect(text("categories").split("|")).toHaveLength(5));
    rerender("");
    await waitFor(() => expect(text("categories")).toBe(""));
    expect(text("tags")).toBe("");
  });
  it("Admin chỉ hiện khi đã đăng nhập", async () => {
    mockApi(base());
    mount("");
    await waitFor(() => expect(text("pages")).toContain("Admin"));
  });
  it("chưa đăng nhập: không có Admin", async () => {
    mockApi({ ...base(), "GET /auth/me": json({ authenticated: false }) });
    mount("");
    await waitFor(() => expect(text("pages")).toContain("Knowledge"));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(text("pages")).not.toContain("Admin");
  });
});

describe("tìm kiếm bị thay thế", () => {
  it("gõ tiếp thì request của lần gõ trước bị hủy", async () => {
    const first = deferred();
    const server = mockApi({ ...base(), "GET /knowledge": ({ url }) => (url.searchParams.get("q") === "ab" ? first.handler() : Response.json(pageOf([]))) });
    const view = mount("ab");
    await waitFor(() => expect(server.sent("GET /knowledge")).toHaveLength(1));
    view.rerender("abc");
    await waitFor(() => expect(server.sent("GET /knowledge")).toHaveLength(2));
    expect(server.sent("GET /knowledge")[0]!.init?.signal?.aborted).toBe(true);
    expect(server.sent("GET /knowledge")[1]!.init?.signal?.aborted).toBe(false);
  });
});
