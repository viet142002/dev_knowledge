import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { json, mockApi, pageOf } from "./api";
import { renderAt } from "./render";

const stub = () => mockApi({ "GET /categories": json([]), "GET /tags": json([]), "GET /knowledge": json(pageOf([])) });
const trigger = () => within(screen.getByRole("banner")).getByRole("button", { name: "Open search" });
const palette = () => screen.queryByRole("dialog", { name: "Search" });
const press = (init: KeyboardEventInit) => {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
  act(() => void document.body.dispatchEvent(event));
  return event;
};

describe("mở command palette", () => {
  it("bấm nút Search mở palette; đóng thì focus về nút", async () => {
    stub();
    renderAt("/");
    await screen.findByRole("heading", { name: "DevSpace" });
    expect(palette()).toBeNull();
    // A click focuses the button in a browser; fireEvent does not.
    trigger().focus();
    fireEvent.click(trigger());
    const dialog = await screen.findByRole("dialog", { name: "Search" });
    expect(document.activeElement).toBe(screen.getByRole("combobox"));
    fireEvent(dialog, new Event("close"));
    await waitFor(() => expect(palette()).toBeNull());
    expect(document.activeElement).toBe(trigger());
  });
  it.each([{ ctrlKey: true }, { metaKey: true }])("%j + K mở, nhấn lần nữa đóng, và chặn mặc định", async (mod) => {
    stub();
    renderAt("/");
    await screen.findByRole("heading", { name: "DevSpace" });
    expect(press({ key: "k", ...mod }).defaultPrevented).toBe(true);
    expect(await screen.findByRole("dialog", { name: "Search" })).toBeTruthy();
    press({ key: "K", ...mod });
    await waitFor(() => expect(palette()).toBeNull());
  });
  it("Ctrl+K khi focus ở một ô nhập vẫn mở và không đổi ô", async () => {
    stub();
    renderAt("/knowledge");
    fireEvent.click(await screen.findByRole("button", { name: /^Filters/ }));
    const box = screen.getByRole("searchbox", { name: "Search articles" }) as HTMLInputElement;
    box.focus();
    fireEvent.change(box, { target: { value: "abc" } });
    const event = new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true });
    act(() => void box.dispatchEvent(event));
    expect(event.defaultPrevented).toBe(true);
    expect(await screen.findByRole("dialog", { name: "Search" })).toBeTruthy();
    expect(box.value).toBe("abc");
  });
  it.each([{ key: "k" }, { key: "k", ctrlKey: true, shiftKey: true }, { key: "k", altKey: true }, { key: "j", ctrlKey: true }])(
    "%j không mở", async (init) => {
      stub();
      renderAt("/");
      await screen.findByRole("heading", { name: "DevSpace" });
      expect(press(init).defaultPrevented).toBe(false);
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(palette()).toBeNull();
    });
  it("chọn một trang: chuyển trang và palette biến mất", async () => {
    stub();
    const router = renderAt("/");
    await screen.findByRole("heading", { name: "DevSpace" });
    fireEvent.click(trigger());
    fireEvent.change(await screen.findByRole("combobox"), { target: { value: "favor" } });
    fireEvent.click(await screen.findByRole("option", { name: "Favorites" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/favorites"));
    await waitFor(() => expect(palette()).toBeNull());
  });
  it("mở lại thì ô nhập rỗng, kể cả sau khi chọn một dòng", async () => {
    stub();
    renderAt("/");
    await screen.findByRole("heading", { name: "DevSpace" });
    fireEvent.click(trigger());
    fireEvent.change(await screen.findByRole("combobox"), { target: { value: "debounce" } });
    fireEvent(screen.getByRole("dialog", { name: "Search" }), new Event("close"));
    await waitFor(() => expect(palette()).toBeNull());
    fireEvent.click(trigger());
    expect((await screen.findByRole("combobox") as HTMLInputElement).value).toBe("");
  });
  it("đóng bằng Ctrl+K lần nữa: focus về phần tử đã mở nó", async () => {
    stub();
    renderAt("/");
    await screen.findByRole("heading", { name: "DevSpace" });
    trigger().focus();
    press({ key: "k", ctrlKey: true });
    await screen.findByRole("dialog", { name: "Search" });
    press({ key: "k", ctrlKey: true });
    await waitFor(() => expect(palette()).toBeNull());
    expect(document.activeElement).toBe(trigger());
  });
  it("bấm chuột (trình duyệt không focus nút) rồi đóng: focus vẫn về nút", async () => {
    stub();
    renderAt("/");
    await screen.findByRole("heading", { name: "DevSpace" });
    fireEvent.click(trigger());
    fireEvent(await screen.findByRole("dialog", { name: "Search" }), new Event("close"));
    await waitFor(() => expect(palette()).toBeNull());
    expect(document.activeElement).toBe(trigger());
  });
  it("giữ phím (repeat), đang gõ IME, hoặc phím đã bị xử lý thì không mở", async () => {
    stub();
    renderAt("/");
    await screen.findByRole("heading", { name: "DevSpace" });
    expect(press({ key: "k", ctrlKey: true, repeat: true }).defaultPrevented).toBe(false);
    expect(press({ key: "k", ctrlKey: true, isComposing: true }).defaultPrevented).toBe(false);
    const handled = new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true });
    document.body.addEventListener("keydown", (event) => event.preventDefault(), { once: true });
    act(() => void document.body.dispatchEvent(handled));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(palette()).toBeNull();
  });
  it("ô nhập có tên truy cập đúng", async () => {
    stub();
    renderAt("/");
    await screen.findByRole("heading", { name: "DevSpace" });
    fireEvent.click(trigger());
    expect(await screen.findByRole("combobox", { name: "Search knowledge, categories, tags, tools and pages" })).toBeTruthy();
  });
});
