import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../src/layout/Toast";
import { toolBySlug } from "../src/modules/tools/registry";
import StringCompareTool from "../src/modules/tools/string-compare/Tool";

describe("String Compare tool", () => {
  // Date stays real, so the diff's own timeout works as it does in a browser.
  beforeEach(() => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] }));
  afterEach(() => vi.useRealTimers());

  const setup = () =>
    render(
      <ToastProvider>
        <StringCompareTool />
      </ToastProvider>,
    );
  const type = (name: string, value: string) => fireEvent.change(screen.getByRole("textbox", { name }), { target: { value } });
  const settle = () => act(() => vi.advanceTimersByTime(250));
  const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  const result = () => screen.queryByRole("list", { name: "Differences" });
  const cells = () => within(result()!).getAllByRole("listitem");
  const texts = () => cells().map((cell) => cell.textContent);
  const status = () => screen.getAllByRole("status")[0]!.textContent; // the other one is the toast

  it("is registered and loads this component", async () => {
    const entry = toolBySlug("string-compare")!;
    expect(entry).toMatchObject({ id: "string-compare", name: "String Compare", group: "string", status: "available" });
    expect(entry.keywords).toEqual(["diff", "compare", "text", "difference"]);
    expect((await entry.load()).default).toBe(StringCompareTool);
  });
  it("shows no result and no error for empty inputs", () => {
    setup();
    settle();
    expect(result()).toBeNull();
    expect(screen.getByRole("alert").textContent).toBe("");
    type("Original", "a");
    settle();
    type("Original", "");
    expect(result()).toBeNull();
  });
  it("waits for typing to pause, then marks rows by sign and class", () => {
    setup();
    type("Original", "a\nb");
    type("Changed", "a\nx");
    expect(result()).toBeNull();
    settle();
    expect(screen.getByRole("heading", { level: 2, name: "Differences" })).toBeTruthy();
    press("Inline");
    expect(texts()).toEqual(["a", "−b", "+x"]);
    expect(cells()[1]!.className).toContain("bg-danger/10");
    expect(cells()[2]!.className).toContain("bg-accent/10");
    expect(status()).toBe("1 added, 1 removed");
  });
  it("puts the two sides next to each other", () => {
    setup();
    type("Original", "a");
    type("Changed", "a\ny");
    settle();
    expect(screen.getByRole("button", { name: "Side-by-side" }).getAttribute("aria-pressed")).toBe("true");
    expect([...result()!.children].map((cell) => cell.textContent)).toEqual(["a", "a", "", "+y"]);
    expect(cells()).toHaveLength(3); // the empty placeholder is hidden from screen readers
  });
  it("follows the option checkboxes", () => {
    setup();
    type("Original", "A  b");
    type("Changed", "a b");
    fireEvent.click(screen.getByRole("checkbox", { name: "Ignore case" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Ignore whitespace" }));
    expect(screen.getByRole("checkbox", { name: "Ignore line endings" })).toBeTruthy();
    settle();
    expect(status()).toBe("No differences");
  });
  it("shows each side's own text on a row that only differs in an ignored way", () => {
    setup();
    fireEvent.click(screen.getByRole("checkbox", { name: "Ignore case" }));
    type("Original", "A");
    type("Changed", "a");
    settle();
    expect(texts()).toEqual(["A", "a"]);
  });
  it("says when word highlighting stops", () => {
    setup();
    let time = 0;
    const clock = vi.spyOn(performance, "now").mockImplementation(() => (time += 150));
    type("Original", "a1\nb1");
    type("Changed", "a2\nb2");
    settle();
    clock.mockRestore();
    expect(status()).toBe("2 added, 2 removed. Word highlighting stopped early to keep the page responsive");
  });
  it("renders only the first 2,000 rows and says so", () => {
    setup();
    press("Inline"); // before the rows exist: role queries over thousands of them are slow
    type("Changed", Array(2500).fill("z").join("\n"));
    settle();
    expect(result()!.children).toHaveLength(2000);
    expect(status()).toBe("2500 added, 0 removed. Showing first 2,000 rows of 2,500");
  });
  it("says when it gives up", () => {
    setup();
    type("Original", Array(5000).fill("a").join("\n"));
    type("Changed", Array(5000).fill("b").join("\n"));
    settle();
    expect(result()).toBeNull();
    expect(screen.getByRole("alert").textContent).toBe("These texts differ too much to compare. Try smaller parts of them.");
  });
  it("clears the texts, and reset also restores the options", () => {
    setup();
    type("Original", "a");
    settle();
    press("Inline");
    fireEvent.click(screen.getByRole("checkbox", { name: "Ignore case" }));
    press("Reset");
    expect(result()).toBeNull();
    expect(screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Original" }).value).toBe("");
    expect(screen.getByRole<HTMLInputElement>("checkbox", { name: "Ignore case" }).checked).toBe(false);
    expect(screen.getByRole("button", { name: "Side-by-side" }).getAttribute("aria-pressed")).toBe("true");
  });
});
