import { act, fireEvent, render, screen } from "@testing-library/react";
import { Wrench } from "lucide-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../src/layout/Toast";
import { TOOLS } from "../src/modules/tools/registry";
import { resetToolPrefs } from "../src/modules/tools/useToolPrefs";
import { Workspace } from "../src/modules/tools/Workspace";

describe("Workspace", () => {
  const original = [...TOOLS];
  beforeEach(() => {
    TOOLS.push({
      id: "demo",
      slug: "demo",
      name: "Demo tool",
      description: "Does demo things",
      group: "json",
      icon: Wrench,
      keywords: [],
      status: "available",
      load: async () => ({ default: () => null }),
    });
  });
  afterEach(() => {
    TOOLS.splice(0, TOOLS.length, ...original);
    resetToolPrefs();
  });

  const setup = (props: Partial<Parameters<typeof Workspace>[0]> = {}) =>
    render(
      <ToastProvider>
        <Workspace
          toolId="demo"
          input={<textarea aria-label="Input" />}
          output={<pre>result</pre>}
          onClear={() => {}}
          onReset={() => {}}
          {...props}
        />
      </ToastProvider>,
    );
  const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
  // jsdom has no clipboard.
  const clipboard = (writeText: (text: string) => Promise<void>) =>
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });

  it("shows the name, description, toolbar and panes", () => {
    setup({ toolbar: <span>toolbar slot</span> });
    expect(screen.getByRole("heading", { level: 1, name: "Demo tool" })).toBeTruthy();
    expect(screen.getByText("Does demo things")).toBeTruthy();
    expect(screen.getByText("toolbar slot")).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Input" })).toBeTruthy();
    expect(screen.getByText("result")).toBeTruthy();
  });
  it("copies the output and says so", async () => {
    const writeText = vi.fn(async () => {});
    clipboard(writeText);
    setup({ outputText: "result" });
    await act(async () => void fireEvent.click(button("Copy")));
    expect(writeText).toHaveBeenCalledWith("result");
    expect(screen.getByText("Copied")).toBeTruthy();
  });
  it("says when copying fails", async () => {
    clipboard(() => Promise.reject(new Error("denied")));
    setup({ outputText: "result" });
    await act(async () => void fireEvent.click(button("Copy")));
    expect(screen.getByText("Copy failed")).toBeTruthy();
  });
  it.each([undefined, ""])("disables Copy when the output is %j", (outputText) => {
    setup({ outputText });
    expect(button("Copy").disabled).toBe(true);
  });
  it("calls Clear and Reset", () => {
    const onClear = vi.fn();
    const onReset = vi.fn();
    setup({ onClear, onReset });
    fireEvent.click(button("Clear"));
    expect([onClear.mock.calls.length, onReset.mock.calls.length]).toEqual([1, 0]);
    fireEvent.click(button("Reset"));
    expect([onClear.mock.calls.length, onReset.mock.calls.length]).toEqual([1, 1]);
  });
  it("announces the error and the status", () => {
    setup({ error: "Bad input", status: "3 lines" });
    expect(screen.getByRole("alert").textContent).toBe("Bad input");
    expect(screen.getByText("3 lines").getAttribute("role")).toBe("status");
  });
  it("keeps an empty alert without an error", () => {
    setup({ error: null });
    expect(screen.getByRole("alert").textContent).toBe("");
  });
  it("runs on Ctrl+Enter and Meta+Enter only", () => {
    const onRun = vi.fn();
    setup({ onRun });
    const input = screen.getByRole("textbox", { name: "Input" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onRun).not.toHaveBeenCalled();
    // false: the default newline was prevented.
    expect(fireEvent.keyDown(input, { key: "Enter", ctrlKey: true })).toBe(false);
    expect(fireEvent.keyDown(input, { key: "Enter", metaKey: true })).toBe(false);
    expect(onRun).toHaveBeenCalledTimes(2);
  });
  it("toggles and persists the favorite", () => {
    setup();
    const favorite = button("Favorite");
    expect(favorite.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(favorite);
    expect(favorite.getAttribute("aria-pressed")).toBe("true");
    expect(JSON.parse(localStorage.getItem("devspace.tools.favorites")!)).toEqual(["demo"]);
    fireEvent.click(favorite);
    expect(favorite.getAttribute("aria-pressed")).toBe("false");
  });
  it("gives its buttons a touch-sized height on a phone", () => {
    setup();
    for (const name of ["Favorite", "Copy", "Clear", "Reset"]) expect(button(name).className).toContain("max-sm:min-h-11");
  });
  it("shows only the panes for an unknown tool", () => {
    setup({ toolId: "nope" });
    expect(screen.getByRole("textbox", { name: "Input" })).toBeTruthy();
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
