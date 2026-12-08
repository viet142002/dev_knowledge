export const MAX_JSON_CHARS = 1_000_000;

export interface JsonError {
  message: string;
  /** 1-based; 0 when the error is not at a place in the text. */
  line: number;
  column: number;
  snippet: string;
}

export type JsonResult = { ok: true; output: string } | { ok: false; error: JsonError };

const isDigit = (char = "") => char >= "0" && char <= "9";
const isHex = (char = "") => /^[0-9a-fA-F]$/.test(char);

/** Strict JSON scanner. It keeps its own stack of open brackets, so deep nesting cannot overflow the call stack. */
export function locateJsonError(text: string): JsonError | null {
  if (text === "") return { message: "Input is empty", line: 1, column: 1, snippet: "" };
  let at = 0;

  // `at` stays on the first character that cannot continue the document.
  const fail = (expected: string): never => {
    const before = text.slice(0, at).split("\n");
    const start = at - before.at(-1)!.length;
    const end = text.indexOf("\n", start);
    const message = at < text.length ? `Expected ${expected}` : `Unexpected end of input, expected ${expected}`;
    throw {
      message,
      line: before.length,
      column: at - start + 1,
      snippet: text.slice(start, end < 0 ? text.length : end).replace(/\r$/, ""),
    } satisfies JsonError;
  };
  const eat = (char: string) => {
    if (text[at] !== char) return false;
    at++;
    return true;
  };
  const space = () => {
    while (eat(" ") || eat("\n") || eat("\r") || eat("\t"));
  };
  const digits = () => {
    if (!isDigit(text[at])) fail("a digit");
    while (isDigit(text[at])) at++;
  };
  const string = () => {
    at++;
    while (!eat('"')) {
      if (at >= text.length) fail("a closing quote");
      if (text[at]! < " ") fail("an escaped control character");
      if (!eat("\\")) at++;
      else if (eat("u")) {
        for (let n = 0; n < 4; n++, at++) if (!isHex(text[at])) fail("a hex digit");
      } else if (at < text.length && '"\\/bfnrt'.includes(text[at]!)) at++;
      else fail("a valid escape");
    }
  };
  const scalar = () => {
    const first = text[at];
    if (first === '"') string();
    else if (first === "-" || isDigit(first)) {
      eat("-");
      if (!eat("0")) digits();
      if (eat(".")) digits();
      if (eat("e") || eat("E")) {
        if (!eat("+")) eat("-");
        digits();
      }
    } else {
      const word = first === "t" ? "true" : first === "f" ? "false" : first === "n" ? "null" : fail("a value");
      for (const char of word) if (!eat(char)) fail(`"${word}"`);
    }
  };
  const key = () => {
    space();
    if (text[at] !== '"') fail("a property name in double quotes");
    string();
    space();
    if (!eat(":")) fail('":"');
  };

  const open: ("]" | "}")[] = [];
  try {
    for (;;) {
      space();
      if (eat("[")) {
        space();
        if (!eat("]")) {
          open.push("]");
          continue;
        }
      } else if (eat("{")) {
        space();
        if (!eat("}")) {
          open.push("}");
          key();
          continue;
        }
      } else scalar();
      // A value ended: close brackets until a comma asks for another value.
      for (;;) {
        space();
        const close = open.at(-1);
        if (!close) {
          if (at < text.length) fail("end of input");
          return null;
        }
        if (eat(",")) {
          if (close === "}") key();
          break;
        }
        if (!eat(close)) fail(`"," or "${close}"`);
        open.pop();
      }
    }
  } catch (error) {
    return error as JsonError;
  }
}

const unplaced = (message: string): JsonResult => ({ ok: false, error: { message, line: 0, column: 0, snippet: "" } });

const MAX_OUTPUT_CHARS = 10_000_000;

/** Estimates the indented length. Indentation grows with depth, so a small input can format to hundreds of MB. */
function indentedSize(text: string, width: number) {
  let depth = 0;
  let size = text.length;
  // Strings are matched whole, without per-character backtracking, so their brackets and commas are not counted.
  for (const [token] of text.matchAll(/"[^"\\]*(?:\\.[^"\\]*)*"|[[\]{},]/g)) {
    if (token[0] === '"') continue;
    if (token === "[" || token === "{") depth++;
    else if (token !== ",") depth--;
    size += 1 + depth * width;
  }
  return size;
}

function run(text: string, output: () => string, refuse?: () => string | false): JsonResult {
  if (text.length > MAX_JSON_CHARS) return unplaced("Input is larger than 1 MB");
  const error = locateJsonError(text);
  if (error) return { ok: false, error };
  const refusal = refuse?.();
  if (refusal) return unplaced(refusal);
  try {
    return { ok: true, output: output() };
  } catch {
    // Valid JSON can still be nested too deeply for the browser's parse or stringify.
    return unplaced("This JSON is too deeply nested or too large to process");
  }
}

export const formatJson = (text: string, indent: 2 | 4 | "tab") =>
  run(
    text,
    () => JSON.stringify(JSON.parse(text), null, indent === "tab" ? "\t" : indent),
    () => indentedSize(text, indent === "tab" ? 1 : indent) > MAX_OUTPUT_CHARS && "Formatted output would be too large; use Minify",
  );
export const minifyJson = (text: string) => run(text, () => JSON.stringify(JSON.parse(text)));
export const validateJson = (text: string) => run(text, () => "Valid JSON");
