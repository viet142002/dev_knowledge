import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LazyMarkdown } from "../src/modules/markdown/LazyMarkdown";

// A renderer that fails on demand.
const broken = vi.hoisted(() => ({ on: true }));
vi.mock("../src/modules/markdown/Markdown", () => ({
  default: ({ content }: { content: string }) => {
    if (broken.on && content.includes("boom")) throw new Error("boom");
    return <p>rendered {content}</p>;
  },
}));

describe("renderer lỗi", () => {
  beforeEach(() => {
    broken.on = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  it("hiện chữ nguyên văn thay vì làm sập trang, báo không còn heading", async () => {
    const onHeadings = vi.fn();
    render(<><h1>Page</h1><LazyMarkdown content="**boom**" onHeadings={onHeadings} /></>);
    expect((await screen.findByRole("alert")).textContent).toContain("could not be formatted");
    expect(screen.getByText("**boom**")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Page" })).toBeTruthy();
    expect(onHeadings).toHaveBeenLastCalledWith([]);
  });
  it("nội dung đổi thì render lại", async () => {
    const view = render(<LazyMarkdown content="boom" />);
    await screen.findByRole("alert");
    await act(async () => view.rerender(<LazyMarkdown content="fine" />));
    expect(await screen.findByText("rendered fine")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
  it("bấm Try again thì render lại", async () => {
    render(<LazyMarkdown content="boom" />);
    await screen.findByRole("alert");
    broken.on = false;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("rendered boom")).toBeTruthy();
  });
});
