import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ToastProvider } from "../src/layout/Toast";
import JsonFormatterTool from "../src/modules/tools/json-formatter/Tool";
import { toolBySlug } from "../src/modules/tools/registry";

describe("JSON Formatter tool", () => {
  const setup = () =>
    render(
      <ToastProvider>
        <JsonFormatterTool />
      </ToastProvider>,
    );
  const input = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "JSON" });
  const result = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Result" });
  const indent = () => screen.getByRole<HTMLSelectElement>("combobox", { name: "Indent" });
  const status = () => screen.getAllByRole("status")[0]!.textContent; // the other one is the toast
  const alert = () => screen.getByRole("alert").textContent;
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  const type = (value: string) => fireEvent.change(input(), { target: { value } });

  it("is registered and loads this component", async () => {
    const entry = toolBySlug("json-formatter")!;
    expect(entry).toMatchObject({ id: "json-formatter", name: "JSON Formatter", group: "json", status: "available" });
    expect(entry.keywords).toEqual(["json", "format", "minify", "validate", "pretty"]);
    expect((await entry.load()).default).toBe(JsonFormatterTool);
  });
  it("formats, minifies and validates", () => {
    setup();
    type('{ "a" : 1 }');
    expect(result().value).toBe("");
    click("Format");
    expect(result().value).toBe('{\n  "a": 1\n}');
    click("Minify");
    expect(result().value).toBe('{"a":1}');
    click("Validate");
    expect(result().value).toBe("");
    expect(status()).toBe("Valid JSON");
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Copy" }).disabled).toBe(true);
    expect(alert()).toBe("");
  });
  it("announces what was done, until the input changes", () => {
    setup();
    type("[1]");
    expect(status()).toBe("");
    click("Format");
    expect(status()).toBe("Formatted");
    click("Minify");
    expect(status()).toBe("Minified");
    type("[");
    expect(status()).toBe("");
    click("Format");
    expect(status()).toBe("");
  });
  it("formats on Ctrl+Enter, with the chosen indent", () => {
    setup();
    type('{"a":1}');
    fireEvent.change(indent(), { target: { value: "tab" } });
    fireEvent.keyDown(input(), { key: "Enter", ctrlKey: true });
    expect(result().value).toBe('{\n\t"a": 1\n}');
    fireEvent.change(indent(), { target: { value: "4" } });
    expect(result().value).toBe('{\n    "a": 1\n}');
  });
  it("drops the old result when the input changes", () => {
    setup();
    type("[1]");
    click("Format");
    type("[12]");
    expect(result().value).toBe("");
  });
  it("shows the position, the line and a caret", () => {
    setup();
    type('{\n  "a": tru\n}');
    click("Format");
    expect(alert()).toMatch(/^Line 2, column 11: /);
    expect(alert()).toContain('  "a": tru\n          ^');
    expect(screen.getByRole("alert").querySelector('[aria-hidden="true"]')!.textContent).toBe('  "a": tru\n          ^');
    expect(result().value).toBe("");
  });
  it("shows only part of a very long line", () => {
    setup();
    type(`[${"1,".repeat(5000)}]`);
    click("Validate");
    expect(alert()).toContain("column 10002");
    expect(alert()!.length).toBeLessThan(300);
  });
  it("says only that the input is too large", () => {
    setup();
    type("1".repeat(1_000_001));
    click("Format");
    expect(alert()).toBe("Input is larger than 1 MB");
  });
  it.each(["", " \n "])("shows nothing for empty input %j", (value) => {
    setup();
    type(value);
    for (const name of ["Format", "Minify", "Validate"]) {
      click(name);
      expect(result().value).toBe("");
      expect(alert()).toBe("");
    }
  });
  it("clears the text but keeps the indent, then resets it", () => {
    setup();
    type("[1]");
    fireEvent.change(indent(), { target: { value: "4" } });
    click("Clear");
    expect([input().value, indent().value]).toEqual(["", "4"]);
    click("Reset");
    expect(indent().value).toBe("2");
  });
});
