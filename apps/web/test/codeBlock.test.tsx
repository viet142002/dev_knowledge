import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CodeBlock } from "../src/modules/markdown/CodeBlock";
import { highlight, type Token } from "../src/modules/markdown/highlight";

vi.mock("../src/modules/markdown/highlight", async (original) => ({
  ...(await original<typeof import("../src/modules/markdown/highlight")>()), highlight: vi.fn(),
}));
const pending: ((lines: Token[][]) => void)[] = [];
beforeEach(() => {
  pending.length = 0;
  vi.mocked(highlight).mockReset().mockImplementation(() => new Promise((done) => pending.push(done)));
});
const lines = (text: string): Token[][] => [[{ content: text, htmlStyle: { "--shiki-light": "#000" } }]];
const pre = () => document.querySelector("pre")!;

describe("khối code", () => {
  it("hiện text ngay, tô màu khi xong", async () => {
    render(<CodeBlock code="a" language="ts" />);
    expect(pre().textContent).toBe("a");
    await act(async () => pending[0]!(lines("a")));
    expect(pre().querySelector("span")!.getAttribute("style")).toContain("--shiki-light");
  });
  it("giữ nguyên xuống dòng sau khi tô màu", async () => {
    render(<CodeBlock code={"a\n\nb"} language="ts" />);
    await act(async () => pending[0]!([[{ content: "a" }], [], [{ content: "b" }]]));
    expect(pre().textContent).toBe("a\n\nb");
  });
  it("kết quả cũ về muộn không đè code mới", async () => {
    const view = render(<CodeBlock code="old" language="ts" />);
    view.rerender(<CodeBlock code="new" language="ts" />);
    await act(async () => pending[0]!(lines("old")));
    expect(pre().textContent).toBe("new");
  });
  it("highlight lỗi thì giữ text", async () => {
    vi.mocked(highlight).mockRejectedValue(new Error("chunk"));
    await act(async () => void render(<CodeBlock code="a" language="ts" />));
    expect(pre().textContent).toBe("a");
  });
  it("ngôn ngữ lạ không gọi highlight", () => {
    render(<CodeBlock code="a" language="cobol" />);
    expect(highlight).not.toHaveBeenCalled();
    expect(screen.getByText("cobol")).toBeTruthy();
  });
  it.each([["Copied", () => Promise.resolve()], ["Copy failed", () => Promise.reject(new Error("no"))]])(
    "Copy: %s", async (text, result) => {
      const writeText = vi.fn(result);
      // jsdom has no clipboard.
      Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
      render(<CodeBlock code={"a\n  b"} language={null} />);
      fireEvent.click(screen.getByRole("button", { name: "Copy" }));
      expect(await screen.findByText(text)).toBeTruthy();
      expect(writeText).toHaveBeenCalledWith("a\n  b");
    });
});
