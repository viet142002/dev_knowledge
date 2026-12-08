import { describe, expect, it } from "vitest";
import { formatJson, locateJsonError, MAX_JSON_CHARS, minifyJson, validateJson } from "../src/modules/tools/json-formatter/logic";

const at = (text: string) => {
  const error = locateJsonError(text);
  return error && [error.line, error.column];
};

describe("locateJsonError", () => {
  it("points at the first character that cannot continue the document", () => {
    expect(at('{"a":1,}')).toEqual([1, 8]);
    expect(locateJsonError('{\n  "a": tru\n}')).toMatchObject({ line: 2, column: 11, snippet: '  "a": tru' });
    expect(locateJsonError('{\r\n  "a": tru\r\n}')).toMatchObject({ line: 2, column: 11, snippet: '  "a": tru' });
  });
  it("counts end of input as the position after the last character", () => {
    expect(at("[1, 2")).toEqual([1, 6]);
    expect(locateJsonError("[1, 2")!.message).toContain("end of input");
  });
  it("reports empty input", () => {
    expect(locateJsonError("")).toEqual({ message: "Input is empty", line: 1, column: 1, snippet: "" });
  });
  it.each([
    '{"a":1}',
    ' [ ] ',
    "{}",
    "-0.5e+10",
    "0",
    "true",
    "false",
    "null",
    '"\\u00Af\\n\\\\\\" \u2028"',
    '{"a":{"b":[{},[],"",1E2]},"c":null}\r\n',
  ])("accepts %j", (text) => {
    expect(locateJsonError(text)).toBeNull();
    expect(() => JSON.parse(text)).not.toThrow();
  });
  it.each([
    '{"a":01}',
    "[1,]",
    '{"a":1,}',
    "{'a':1}",
    "['a']",
    '{"a":1} // note',
    "/* c */ 1",
    "{a:1}",
    '{"a" 1}',
    '{"a":}',
    "[1 2]",
    "[1}",
    "1 2",
    "+1",
    ".5",
    "1.",
    "1e",
    "-",
    "NaN",
    "undefined",
    '"abc',
    '"a\tb"',
    '"\\x"',
    '"\\u12G4"',
    '"\\',
    "\uFEFF{}",
    "[",
    "{",
    "   ",
  ])("rejects %j", (text) => {
    expect(locateJsonError(text)).not.toBeNull();
    expect(() => JSON.parse(text)).toThrow();
  });
});

describe("format, minify, validate", () => {
  it("formats with spaces or a tab", () => {
    expect(formatJson('{"a":[1,2]}', 2)).toEqual({ ok: true, output: '{\n  "a": [\n    1,\n    2\n  ]\n}' });
    expect(formatJson('{"a":1}', 4)).toEqual({ ok: true, output: '{\n    "a": 1\n}' });
    expect(formatJson('{"a":1}', "tab")).toEqual({ ok: true, output: '{\n\t"a": 1\n}' });
  });
  it("minifies and validates", () => {
    expect(minifyJson('{ "a" : [ 1, 2 ] }')).toEqual({ ok: true, output: '{"a":[1,2]}' });
    expect(validateJson("[1]")).toEqual({ ok: true, output: "Valid JSON" });
  });
  it("returns the located error", () => {
    for (const run of [(t: string) => formatJson(t, 2), minifyJson, validateJson]) {
      expect(run("[1,]")).toEqual({ ok: false, error: locateJsonError("[1,]") });
    }
  });
  it("refuses input over the limit without scanning it", () => {
    const text = "x".repeat(MAX_JSON_CHARS + 1);
    for (const run of [(t: string) => formatJson(t, 2), minifyJson, validateJson]) {
      expect(run(text)).toMatchObject({ ok: false, error: { message: "Input is larger than 1 MB", line: 0 } });
    }
    expect(validateJson(`"${"x".repeat(MAX_JSON_CHARS - 2)}"`).ok).toBe(true);
  });
  it("refuses to format what indentation would blow up, but still minifies it", () => {
    const text = "[".repeat(3000) + "1,".repeat(40_000) + "1" + "]".repeat(3000);
    for (const indent of [2, 4, "tab"] as const) {
      expect(formatJson(text, indent)).toMatchObject({
        ok: false,
        error: { message: "Formatted output would be too large; use Minify", line: 0 },
      });
    }
    expect(minifyJson(text)).toEqual({ ok: true, output: text });
  });
  it.each(["x".repeat(900_000), "\\n".repeat(450_000), "[{,".repeat(300_000)])("formats a very long string value (case %#)", (value) => {
    // Brackets and commas inside a string add no indentation.
    const text = `["${value}"]`;
    expect(formatJson(text, 4).ok).toBe(true);
  });
  it.each(["[".repeat(100_000), "[".repeat(100_000) + "]".repeat(100_000), '{"a":'.repeat(100_000) + "1" + "}".repeat(100_000)])(
    "never throws on deep nesting (case %#)",
    (text) => {
      for (const run of [(t: string) => formatJson(t, 2), minifyJson, validateJson]) {
        expect(() => run(text)).not.toThrow();
      }
    },
  );
});
