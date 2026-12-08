import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentType } from "react";
import { describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../src/layout/Toast";
import { encodeBase64 } from "../src/modules/tools/encoding";
import { toolBySlug } from "../src/modules/tools/registry";
import { Workspace } from "../src/modules/tools/Workspace";
import JwtDecoderTool from "../src/modules/tools/jwt-decoder/Tool";
import StringCompareTool from "../src/modules/tools/string-compare/Tool";
import { renderAt } from "./render";

const mount = async (slug: string) => {
  const Tool: ComponentType = (await toolBySlug(slug)!.load()).default;
  return render(
    <ToastProvider>
      <Tool />
    </ToastProvider>,
  );
};
const follows = (a: Node, b: Node) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
const workspace = (props: Partial<Parameters<typeof Workspace>[0]>) =>
  render(
    <ToastProvider>
      <Workspace
        toolId="base64"
        input={<textarea aria-label="Input" />}
        output={<textarea aria-label="Output" readOnly />}
        onClear={() => {}}
        onReset={() => {}}
        {...props}
      />
    </ToastProvider>,
  );

describe("tool workspace layout", () => {
  it("puts the error between input and output, and Copy after the output", () => {
    workspace({ error: "Bad input" });
    const input = screen.getByRole("textbox", { name: "Input" });
    const output = screen.getByRole("textbox", { name: "Output" });
    const alert = screen.getByRole("alert");
    expect(follows(input, alert) && follows(alert, output)).toBe(true);
    const copy = screen.getByRole("button", { name: "Copy" });
    expect(follows(output, copy) && follows(copy, screen.getByRole("button", { name: "Clear" }))).toBe(true);
    expect(input.parentElement!.className).toContain("border-danger");
  });
  it("leaves the border alone without an error", () => {
    workspace({ error: "" });
    expect(screen.getByRole("textbox", { name: "Input" }).parentElement!.className).not.toContain("border-danger");
  });
  it("sets monospace text, and 16px on a phone so iOS does not zoom", () => {
    const { container } = workspace({});
    expect(container.querySelector("[data-wide]")!.className).toContain("[&_textarea]:font-mono");
    expect(container.querySelector("[data-wide]")!.className).toContain("max-sm:[&_:is(input,select,textarea)]:text-base");
  });
});

describe("examples and placeholders", () => {
  it.each([
    ["json-formatter", "JSON"],
    ["base64", "Text"],
    ["url-codec", "Text"],
    ["case-converter", "Text"],
    ["hash-generator", "Text"],
    ["markdown-preview", "Markdown"],
    ["jwt-decoder", "Token"],
    ["string-compare", "Original"],
  ])("%s hints at its input and fills an example", async (slug, label) => {
    await mount(slug);
    const box = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: label });
    expect(box().placeholder).not.toBe("");
    await act(async () => void fireEvent.click(screen.getByRole("button", { name: "Example" })));
    expect(box().value).not.toBe("");
    expect(screen.getByRole("alert").textContent).toBe("");
  });
  it("says what the empty diff area is for", () => {
    render(
      <ToastProvider>
        <StringCompareTool />
      </ToastProvider>,
    );
    expect(screen.getByText("Enter two texts to see what differs")).toBeTruthy();
  });
});

describe("JWT warnings", () => {
  it("shows each one only once on screen", () => {
    vi.useRealTimers();
    render(
      <ToastProvider>
        <JwtDecoderTool />
      </ToastProvider>,
    );
    const token = `${encodeBase64('{"alg":"HS256"}', true)}.${encodeBase64('{"exp":1}', true)}.sig`;
    fireEvent.change(screen.getByRole("textbox", { name: "Token" }), { target: { value: token } });
    expect(within(screen.getByRole("alert")).getByText("This token has expired").className).toBe("sr-only");
    expect(screen.getByRole("button", { name: "Copy payload" })).toBeTruthy();
  });
});

describe("recent tools", () => {
  it("shows only the latest four, as compact links", async () => {
    localStorage.setItem("devspace.tools.recent", '["base64","url-codec","timestamp","hash-generator","jwt-decoder"]');
    renderAt("/tools");
    const recent = (await screen.findByRole("heading", { level: 2, name: "Recent" })).closest("section")!;
    expect(within(recent).getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Base64 Encode/Decode",
      "URL Encode/Decode",
      "Timestamp Converter",
      "Hash Generator",
    ]);
  });
});

describe("tool controls", () => {
  const button = (name: string) => screen.queryByRole("button", { name });
  it("offers Reset only where there are options to restore", () => {
    workspace({ onReset: undefined });
    expect(button("Reset")).toBeNull();
  });
  it.each(["jwt-decoder", "markdown-preview"])("%s has no Reset, as it would only clear", async (slug) => {
    await mount(slug);
    expect(button("Clear")).toBeTruthy();
    expect(button("Reset")).toBeNull();
  });
  it("names the shortcut only where there is one", () => {
    const { unmount } = workspace({ toolbar: <span>x</span> });
    expect(screen.queryByText(/Enter$/)).toBeNull();
    unmount();
    workspace({ toolbar: <span>x</span>, onRun: () => {} });
    expect(screen.getByText(/^(Ctrl\+|⌘)Enter$/)).toBeTruthy();
  });
  it.each([
    ["json-formatter", "Format"],
    ["uuid-generator", "Regenerate"],
  ])("%s marks %s as the main action", async (slug, name) => {
    await mount(slug);
    expect(button(name)!.className).toContain("bg-accent");
  });
  it.each([
    ["base64", "Direction"],
    ["url-codec", "Direction"],
    ["hash-generator", "Output format"],
    ["string-compare", "View"],
  ])("%s groups its %s choices", async (slug, name) => {
    await mount(slug);
    const buttons = within(screen.getByRole("group", { name })).getAllByRole("button");
    expect(buttons.map((b) => b.getAttribute("aria-pressed"))).toEqual(["true", "false"]);
  });
  it("keeps the name of Favorite when a phone shows only the star", () => {
    workspace({});
    expect(button("Favorite")!.querySelector("span")!.className).toBe("max-sm:sr-only");
  });
});

describe("finding a tool", () => {
  it("opens the first match on Enter, and nothing without one", async () => {
    const router = renderAt("/tools");
    const box = await screen.findByRole("searchbox", { name: "Filter tools" });
    expect(box.getAttribute("placeholder")).not.toBeNull();
    fireEvent.keyDown(box, { key: "Enter" });
    fireEvent.change(box, { target: { value: "zzz" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(router.state.location.pathname).toBe("/tools");
    fireEvent.change(box, { target: { value: "snake" } });
    await act(async () => void fireEvent.keyDown(box, { key: "Enter" }));
    expect(router.state.location.pathname).toBe("/tools/case-converter");
  });
  it("folds only sidebar groups that hold more than one tool", async () => {
    renderAt("/tools");
    const nav = await screen.findByRole("navigation", { name: "Developer Tools" });
    const folding = [...nav.querySelectorAll("summary")].map((summary) => summary.textContent);
    expect(folding).toEqual(["String", "Token"]);
    expect(within(nav).getByText("JSON")).toBeTruthy();
  });
});
