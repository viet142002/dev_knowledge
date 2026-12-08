import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { json, mockApi, published } from "./api";
import { setMedia } from "./matchMedia";
import { renderAt } from "./render";

const shell = { "GET /categories": json([]), "GET /tags": json([]) };
const press = (key: string, target: Element = document.body) => act(() => void fireEvent.keyDown(target, { key }));
const button = (name: string) => screen.getByRole("button", { name });
const sidebarHidden = () => !document.getElementById("sidebar")!.classList.contains("md:block");

beforeEach(() => {
  setMedia("(min-width: 48rem)", true);
  setMedia("(min-width: 80rem)", true);
});

describe("sidebar", () => {
  const open = async () => {
    mockApi(shell);
    renderAt("/settings");
    await screen.findByRole("heading", { level: 1 });
  };

  it("ẩn/hiện bằng nút và phím [, nhớ sau khi tải lại", async () => {
    await open();
    expect(sidebarHidden()).toBe(false);
    fireEvent.click(button("Hide sidebar"));
    expect(sidebarHidden()).toBe(true);
    expect(button("Show sidebar").getAttribute("aria-expanded")).toBe("false");
    press("[");
    expect(sidebarHidden()).toBe(false);
    press("[");
    cleanup();
    await open();
    expect(sidebarHidden()).toBe(true);
  });
  it("bộ gõ Telex gửi ơ cho phím [ thì một lần bấm vẫn đủ", async () => {
    await open();
    press("ơ");
    expect(sidebarHidden()).toBe(true);
    // The second press makes the input method take the letter back and send the bracket.
    press("Backspace");
    press("[");
    expect(sidebarHidden()).toBe(false);
  });
  it("phím bị bỏ qua khi đang gõ, hoặc màn hình hẹp", async () => {
    await open();
    const input = document.body.appendChild(document.createElement("input"));
    press("[", input);
    input.remove();
    const editable = document.body.appendChild(document.createElement("div"));
    editable.setAttribute("contenteditable", "true");
    press("[", editable);
    editable.remove();
    act(() => void fireEvent.keyDown(document.body, { key: "[", ctrlKey: true }));
    setMedia("(min-width: 48rem)", false);
    press("[");
    expect(sidebarHidden()).toBe(false);
  });
  it("localStorage bị chặn thì nút vẫn chạy", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    await open();
    fireEvent.click(button("Hide sidebar"));
    expect(sidebarHidden()).toBe(true);
  });
});

describe("mục lục thu gọn", () => {
  const open = async (contentMarkdown: string) => {
    mockApi({ ...shell, "GET /knowledge/hello": json(published({ contentMarkdown })) });
    renderAt("/knowledge/hello");
    await screen.findByRole("heading", { level: 2, name: /One/ });
  };
  const collapsed = () => document.querySelector("[data-contents=hidden]") !== null;

  it("ẩn/hiện bằng nút và phím ]", async () => {
    await open("## One\n\n## Two");
    fireEvent.click(await screen.findByRole("button", { name: "Hide contents" }));
    expect(collapsed()).toBe(true);
    expect(button("Show contents").getAttribute("aria-expanded")).toBe("false");
    press("]");
    expect(collapsed()).toBe(false);
  });
  it("bài không có mục lục thì không có nút, phím không làm gì", async () => {
    await open("## One");
    expect(screen.queryByRole("button", { name: /contents/ })).toBeNull();
    press("]");
    expect(localStorage.getItem("devspace:contents-hidden")).toBeNull();
  });
});
