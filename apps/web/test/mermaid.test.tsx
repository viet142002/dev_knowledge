import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Markdown from "../src/modules/markdown/Markdown";

const draw = vi.hoisted(() => vi.fn());
vi.mock("mermaid", () => ({ default: { initialize: vi.fn(), render: draw } }));
const source = "```mermaid\nflowchart LR\n  A --> B\n```";

describe("sơ đồ mermaid", () => {
  it("vẽ thành SVG", async () => {
    draw.mockResolvedValue({ svg: "<svg data-testid='diagram'></svg>" });
    render(<Markdown content={source} />);
    expect(await screen.findByTestId("diagram")).toBeTruthy();
  });
  it("vẽ lỗi thì giữ mã nguồn", async () => {
    draw.mockReset().mockRejectedValue(new Error("syntax"));
    render(<Markdown content={source} />);
    await vi.waitFor(() => expect(draw).toHaveBeenCalled());
    expect(document.querySelector("pre")!.textContent).toBe("flowchart LR\n  A --> B");
  });
  it("noImages thì không vẽ", () => {
    draw.mockReset();
    render(<Markdown content={source} noImages />);
    expect(document.querySelector("pre")).toBeTruthy();
    expect(draw).not.toHaveBeenCalled();
  });
});
