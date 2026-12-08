import { describe, expect, it } from "vitest";
import { decodeBase64, encodeBase64 } from "../src/modules/tools/encoding";

describe("encodeBase64", () => {
  it.each<[string, boolean, string]>([
    ["héllo ✓", false, "aMOpbGxvIOKckw=="],
    ["??>>", false, "Pz8+Pg=="],
    ["??>>", true, "Pz8-Pg"],
    ["", false, ""],
  ])("encodes %j (url-safe %s)", (input, urlSafe, output) => {
    expect(encodeBase64(input, urlSafe)).toBe(output);
  });
});

describe("decodeBase64", () => {
  it.each([
    ["aMOpbGxvIOKckw==", "héllo ✓"],
    ["Pz8-Pg", "??>>"],
    ["aMOp\nbGxv", "héllo"],
    ["", ""],
  ])("decodes %j", (input, output) => {
    expect(decodeBase64(input)).toBe(output);
  });
  // "/w==" is a lone 0xFF byte, which is not UTF-8.
  it.each(["%%%", "/w==", "a"])("rejects %j", (input) => {
    expect(() => decodeBase64(input)).toThrow("Not valid Base64");
  });
  it("round-trips a large text and a leading BOM", () => {
    const text = `\uFEFF${"✓".repeat(200_000)}`;
    expect(decodeBase64(encodeBase64(text))).toBe(text);
  });
});
