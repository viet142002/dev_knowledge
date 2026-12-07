import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ToastProvider } from "../src/layout/Toast";
import CaseConverterTool from "../src/modules/tools/case-converter/Tool";
import { CASE_STYLES, convertCase, splitWords, type CaseStyle } from "../src/modules/tools/case-converter/logic";
import { toolBySlug } from "../src/modules/tools/registry";

describe("splitWords", () => {
  it.each([
    ["helloWorld", ["hello", "World"]],
    ["XMLHttpRequest", ["XML", "Http", "Request"]],
    ["user_id-v2 now", ["user", "id", "v", "2", "now"]],
    ["version2Final", ["version", "2", "Final"]],
    ["  ", []],
    ["đườngDẫn", ["đường", "Dẫn"]],
    // Decomposed accents are combining marks, not separators.
    ["tiếngViệt", ["tiếng", "Việt"]],
  ])("splits %j", (input, words) => {
    expect(splitWords(input)).toEqual(words);
  });
});

describe("convertCase", () => {
  it.each<[string, CaseStyle, string]>([
    ["Hello World", "camel", "helloWorld"],
    ["Hello World", "pascal", "HelloWorld"],
    ["XMLHttpRequest", "snake", "xml_http_request"],
    ["XMLHttpRequest", "kebab", "xml-http-request"],
    ["XMLHttpRequest", "constant", "XML_HTTP_REQUEST"],
    ["hello big world", "title", "Hello Big World"],
    ["A-b c", "upper", "A-B C"],
    ["A-b c", "lower", "a-b c"],
    ["", "camel", ""],
    ["user name\n\norder id", "camel", "userName\n\norderId"],
  ])("converts %j to %s", (input, style, output) => {
    expect(convertCase(input, style)).toBe(output);
  });
  it("offers every style under its own name", () => {
    expect(CASE_STYLES.map(({ label }) => label)).toEqual([
      "camelCase", "PascalCase", "snake_case", "kebab-case", "CONSTANT_CASE", "Title Case", "lower case", "UPPER CASE",
    ]);
  });
});

describe("Case Converter tool", () => {
  const setup = () =>
    render(
      <ToastProvider>
        <CaseConverterTool />
      </ToastProvider>,
    );
  const text = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Text" });
  const result = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Result" });
  const style = () => screen.getByRole<HTMLSelectElement>("combobox", { name: "Style" });
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  const type = (value: string) => fireEvent.change(text(), { target: { value } });

  it("is registered and loads this component", async () => {
    const entry = toolBySlug("case-converter")!;
    expect(entry).toMatchObject({ id: "case-converter", group: "string", status: "available" });
    expect(entry.keywords).toEqual(["camel", "snake", "kebab", "pascal", "rename"]);
    expect((await entry.load()).default).toBe(CaseConverterTool);
  });
  it("starts empty, without an error", () => {
    setup();
    expect(result().value).toBe("");
    expect(screen.getByRole("alert").textContent).toBe("");
  });
  it("converts what is typed into the chosen style", () => {
    setup();
    type("hello world");
    fireEvent.change(style(), { target: { value: "snake" } });
    expect(result().value).toBe("hello_world");
    fireEvent.change(style(), { target: { value: "camel" } });
    expect(result().value).toBe("helloWorld");
  });
  it("clears the text but keeps the style", () => {
    setup();
    type("hello world");
    fireEvent.change(style(), { target: { value: "kebab" } });
    click("Clear");
    expect([text().value, result().value, style().value]).toEqual(["", "", "kebab"]);
  });
  it("resets the text and the style", () => {
    setup();
    type("hello world");
    fireEvent.change(style(), { target: { value: "kebab" } });
    click("Reset");
    expect([text().value, result().value, style().value]).toEqual(["", "", "camel"]);
  });
});
