import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../src/layout/Toast";
// Loaded before the tests, so the first findBy does not also wait for the renderer to be compiled.
import "../src/modules/markdown/Markdown";
import MarkdownPreviewTool from "../src/modules/tools/markdown-preview/Tool";
import { toolBySlug } from "../src/modules/tools/registry";

const rendered = vi.hoisted(() => vi.fn());
vi.mock("../src/modules/markdown/Markdown", async (original) => {
  const real = await original<typeof import("../src/modules/markdown/Markdown")>();
  return {
    default: (props: { content: string }) => {
      rendered(props.content);
      return <real.default {...props} />;
    },
  };
});

function Where() {
  const { pathname, hash } = useLocation();
  return <output data-testid="where">{pathname + hash}</output>;
}

describe("Markdown Preview tool", () => {
  const setup = () =>
    render(
      <MemoryRouter initialEntries={["/tools/markdown-preview"]}>
        <ToastProvider>
          <MarkdownPreviewTool />
        </ToastProvider>
        <Where />
      </MemoryRouter>,
    );
  const text = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Markdown" });
  const preview = () => within(screen.getByRole("region", { name: "Preview" }));
  const alert = () => screen.getByRole("alert").textContent;
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  const type = (value: string) => fireEvent.change(text(), { target: { value } });

  it("is registered and loads this component", async () => {
    const entry = toolBySlug("markdown-preview")!;
    expect(entry).toMatchObject({ id: "markdown-preview", name: "Markdown Preview", group: "string", status: "available" });
    expect(entry.keywords).toEqual(["markdown", "md", "preview", "render"]);
    expect((await entry.load()).default).toBe(MarkdownPreviewTool);
  });
  it("renders the Markdown, and copies the source that is shown", async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    setup();
    type("# Hi\n\n**bold**");
    const heading = await preview().findByRole("heading", { level: 1, name: /Hi/ });
    expect(heading.closest(".markdown")).toBeTruthy();
    expect(preview().getByText("bold").tagName).toBe("STRONG");
    // Still typing: the preview and Copy both keep the earlier text, and nothing is parsed again.
    rendered.mockClear();
    type("# Hi\n\n**bold** more");
    click("Copy");
    expect(writeText).toHaveBeenLastCalledWith("# Hi\n\n**bold**");
    expect(rendered).not.toHaveBeenCalled();
    await waitFor(() => expect(rendered).toHaveBeenCalledWith("# Hi\n\n**bold** more"));
    await screen.findByText("Copied");
  });
  it("shows no heading and no error for empty input", () => {
    setup();
    expect(preview().queryByRole("heading")).toBeNull();
    expect(alert()).toBe("");
  });
  it("does not make a javascript: link", async () => {
    setup();
    type("[run](javascript:alert(1))");
    await preview().findByText("run");
    expect(preview().queryByRole("link")).toBeNull();
  });
  it("shows the alt text of an image instead of requesting it", async () => {
    setup();
    type("![remote](https://host.example/p.png?d=secret)\n\n![relative](/anything?d=secret)\n\n![ref][r]\n\n[r]: p.png");
    await preview().findByText("remote");
    expect(preview().getByText("relative")).toBeTruthy();
    expect(preview().getByText("ref")).toBeTruthy();
    expect(document.querySelector("img")).toBeNull();
  });
  it("does not leave the page, or put the text in the address, on a link in the preview", async () => {
    setup();
    type("# Secret\n\n[home](/)");
    fireEvent.click(await preview().findByRole("link", { name: "home" }));
    fireEvent.click(preview().getByRole("link", { name: "Link to this section" }));
    expect(screen.getByTestId("where").textContent).toBe("/tools/markdown-preview");
  });
  it("does not open a link of this page on a middle click", async () => {
    setup();
    type("# Secret\n\n[home](/)");
    const middle = () => new MouseEvent("auxclick", { bubbles: true, cancelable: true, button: 1 });
    // false: the default, opening a tab, was prevented.
    expect(fireEvent(await preview().findByRole("link", { name: "home" }), middle())).toBe(false);
    expect(fireEvent(preview().getByRole("link", { name: "Link to this section" }), middle())).toBe(false);
  });
  it("empties both panes on Clear", async () => {
    setup();
    type("# Hi");
    await preview().findByRole("heading");
    click("Clear");
    expect(text().value).toBe("");
    expect(preview().queryByRole("heading")).toBeNull();
  });
  it.each([
    ["too long", "a".repeat(200_001), "Text is too large to preview (limit: 200,000 characters)"],
    ["too deeply nested", ">".repeat(5_001), "Too many quotes or list items to preview (limit: 5,000)"],
  ])("refuses text that is %s", async (_, value, message) => {
    setup();
    type("# Hi");
    await preview().findByRole("heading");
    rendered.mockClear();
    type(value);
    expect(alert()).toBe(message);
    expect(preview().queryByRole("heading")).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Copy" }).disabled).toBe(true);
    await act(() => new Promise((resolve) => setTimeout(resolve, 400)));
    expect(rendered).not.toHaveBeenCalled();
  });
});
