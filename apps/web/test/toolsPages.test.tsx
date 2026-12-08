import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { CaseSensitive } from "lucide-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TOOLS, type ToolEntry } from "../src/modules/tools/registry";
import { resetToolPrefs } from "../src/modules/tools/useToolPrefs";
import { renderAt } from "./render";

const h1 = (name: string) => screen.findByRole("heading", { level: 1, name });
const heading = (name: string) => screen.queryByRole("heading", { level: 2, name });
const filter = (value: string) => fireEvent.change(screen.getByRole("searchbox", { name: "Filter tools" }), { target: { value } });
const main = () => within(screen.getByRole("main"));
const toolsNav = () => within(screen.getByRole("navigation", { name: "Developer Tools" }));

const added: ToolEntry[] = [];
function addTool(extra: Partial<ToolEntry>) {
  const entry: ToolEntry = {
    id: "temp", slug: "temp", name: "Temp Tool", description: "", group: "json", icon: CaseSensitive,
    keywords: [], status: "available", load: async () => ({ default: () => <p>temp ready</p> }), ...extra,
  };
  added.push(entry);
  TOOLS.push(entry);
}

beforeEach(() => resetToolPrefs());
afterEach(() => {
  for (const entry of added.splice(0)) TOOLS.splice(TOOLS.indexOf(entry), 1);
});

describe("tools index", () => {
  it("lists tools under their group, without Favorites or Recent while empty", async () => {
    renderAt("/tools");
    await h1("Developer Tools");
    expect(heading("String")).toBeTruthy();
    expect(main().getByRole("link", { name: /Case Converter/ }).getAttribute("href")).toBe("/tools/case-converter");
    expect(heading("Favorites")).toBeNull();
    expect(heading("Recent")).toBeNull();
  });
  it("filters by name and keyword, in local state only", async () => {
    const router = renderAt("/tools");
    await h1("Developer Tools");
    expect(main().getByText("Filter tools").tagName).toBe("LABEL");
    filter("snake");
    expect(main().getByRole("link", { name: /Case Converter/ })).toBeTruthy();
    filter("converter");
    expect(main().getByRole("link", { name: /Case Converter/ })).toBeTruthy();
    filter("zzz");
    expect(main().queryByRole("link", { name: /Case Converter/ })).toBeNull();
    expect(main().getByText("No tools match")).toBeTruthy();
    expect(router.state.location.search).toBe("");
  });
  it("never offers a tool that is not available yet", async () => {
    addTool({ status: "soon" });
    localStorage.setItem("devspace.tools.favorites", '["temp"]');
    renderAt("/tools");
    await h1("Developer Tools");
    expect(screen.queryByRole("link", { name: /Temp Tool/ })).toBeNull();
    expect(heading("Favorites")).toBeNull();
    filter("temp");
    expect(main().getByText("No tools match")).toBeTruthy();
  });
  it("shows Favorites and Recent once they have something", async () => {
    localStorage.setItem("devspace.tools.favorites", '["case-converter"]');
    localStorage.setItem("devspace.tools.recent", '["case-converter"]');
    renderAt("/tools");
    await h1("Developer Tools");
    expect(heading("Favorites")).toBeTruthy();
    expect(heading("Recent")).toBeTruthy();
  });
});

describe("tool page", () => {
  it("shows the tool, its breadcrumb and title, and remembers it as recent", async () => {
    renderAt("/tools/case-converter");
    await h1("Case Converter");
    expect(screen.getByRole("main").querySelector("[data-wide]")).toBeTruthy();
    const crumbs = within(screen.getByRole("navigation", { name: "Breadcrumb" }));
    expect(crumbs.getByRole("link", { name: "Developer Tools" }).getAttribute("href")).toBe("/tools");
    expect(crumbs.getByText("Case Converter").getAttribute("aria-current")).toBe("page");
    expect(document.title).toBe("Case Converter · DevSpace");
    expect(localStorage.getItem("devspace.tools.recent")).toBe('["case-converter"]');
  });
  it.each(["nope", "temp"])("/tools/%s is not found", async (slug) => {
    addTool({ status: "soon" });
    renderAt(`/tools/${slug}`);
    await h1("Page not found");
    expect(document.title).toBe("Page not found · DevSpace");
    expect(localStorage.getItem("devspace.tools.recent")).toBeNull();
  });
  it("a chunk that fails to load shows Retry and keeps the layout", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const load = vi.fn<ToolEntry["load"]>().mockRejectedValueOnce(new Error("offline"));
    load.mockResolvedValue({ default: () => <p>temp ready</p> });
    addTool({ load });
    renderAt("/tools/temp");
    const retry = await screen.findByRole("button", { name: "Retry" });
    expect(screen.getByRole("alert").textContent).toContain("This tool stopped working");
    expect(screen.getByRole("navigation", { name: "Main" })).toBeTruthy();
    fireEvent.click(retry);
    expect(await screen.findByText("temp ready")).toBeTruthy();
  });
});

describe("a tool that throws while rendering", () => {
  it("shows an alert and Retry, and keeps the layout", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const Boom = (): never => { throw new Error("boom"); };
    addTool({ id: "boom", slug: "boom", load: async () => ({ default: Boom }) });
    renderAt("/tools/boom");
    expect(await screen.findByRole("button", { name: "Retry" })).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toBe("This tool stopped working or could not be loaded. Try again.");
    expect(screen.getByRole("navigation", { name: "Main" })).toBeTruthy();
  });
});

describe("tools sidebar", () => {
  it("lists the groups and marks the open tool", async () => {
    renderAt("/tools/case-converter");
    await h1("Case Converter");
    expect(toolsNav().getByText("String")).toBeTruthy();
    expect(toolsNav().getByRole("link", { name: "Case Converter" }).getAttribute("aria-current")).toBe("page");
  });
  it("is absent outside the tools section", async () => {
    renderAt("/knowledge");
    await h1("Knowledge");
    expect(screen.queryByRole("navigation", { name: "Developer Tools" })).toBeNull();
  });
  it("closes the mobile drawer when a tool is picked", async () => {
    renderAt("/tools");
    fireEvent.click(await screen.findByRole("button", { name: "Open navigation" }));
    const drawer = within(screen.getByRole("dialog", { name: "Navigation" }));
    fireEvent.click(drawer.getByRole("link", { name: "Case Converter" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Navigation" })).toBeNull());
  });
});
