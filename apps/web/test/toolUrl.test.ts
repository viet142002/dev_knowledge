import { describe, expect, it } from "vitest";
import { decodeUrl, encodeUrl } from "../src/modules/tools/url-codec/logic";

describe("url codec", () => {
  it("encodes a component or a full URL", () => {
    expect(encodeUrl("a b&c=d/é", "component")).toBe("a%20b%26c%3Dd%2F%C3%A9");
    expect(encodeUrl("a b&c=d/é", "full")).toBe("a%20b&c=d/%C3%A9");
  });
  it("decodes, keeping reserved characters encoded in full mode", () => {
    expect(decodeUrl("a%20b%26c", "component")).toBe("a b&c");
    expect(decodeUrl("a%20b%26c", "full")).toBe("a b%26c");
  });
  it.each(["component", "full"] as const)("reports bad input in %s mode", (mode) => {
    expect(() => decodeUrl("%E0%A4%A", mode)).toThrow("Malformed % sequence");
    expect(() => encodeUrl("\uD800", mode)).toThrow("Text contains an unpaired surrogate");
  });
});
