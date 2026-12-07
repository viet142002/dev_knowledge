import { describe, expect, it } from "vitest";
import { encodeBase64 } from "../src/modules/tools/encoding";
import { decodeJwt, relativeTime } from "../src/modules/tools/jwt-decoder/logic";

const part = (json: string) => encodeBase64(json, true);
const token = (payload: string) => `${part('{"alg":"HS256"}')}.${part(payload)}.sig`;
const decoded = (payload: string, now?: number) => {
  const result = decodeJwt(token(payload), now);
  if (!result.ok) throw new Error(result.error);
  return result;
};

describe("decodeJwt", () => {
  const payload = '{"sub":"1","exp":1700000000}';

  it("decodes header, payload and an expired claim", () => {
    expect(decodeJwt(token(payload), 1700003600000)).toEqual({
      ok: true,
      header: { alg: "HS256" },
      payload: { sub: "1", exp: 1700000000 },
      claims: [{ name: "exp", seconds: 1700000000, iso: "2023-11-14T22:13:20.000Z", relative: "1 hour ago" }],
      status: "expired",
    });
  });
  it("reports valid, not yet valid and no expiry", () => {
    expect(decoded(payload, 1699990000000).status).toBe("valid");
    expect(decoded('{"nbf":1700000000,"exp":1800000000}', 1699990000000).status).toBe("not-yet-valid");
    expect(decoded('{"sub":"1"}').status).toBe("no-expiry");
  });
  it("is expired from the exp second on", () => {
    expect(decoded(payload, 1700000000000).status).toBe("expired");
  });
  it("ignores a Bearer prefix, surrounding space and line breaks", () => {
    const bare = token(payload);
    const expected = decodeJwt(bare, 0);
    for (const input of [`Bearer ${bare}`, `bearer   ${bare}`, `  ${bare}\n `, bare.replace(/.{7}/g, "$&\r\n  ")]) {
      expect(decodeJwt(input, 0)).toEqual(expected);
    }
  });
  it.each([
    ["a.b", "A JWT has three parts separated by dots"],
    ["a.b.c.d.e", "A JWT has three parts separated by dots"],
    [`!!!.${part("{}")}.s`, "The header is not valid Base64URL"],
    [`${part("{}")}.!!!.s`, "The payload is not valid Base64URL"],
    [`${part("nope")}.${part("{}")}.s`, "The header is not valid JSON"],
    [token("hello"), "The payload is not valid JSON"],
    [token(""), "The payload is not valid JSON"],
  ])("rejects %s", (input, error) => {
    expect(decodeJwt(input)).toEqual({ ok: false, error });
  });
  it.each(['"soon"', "null", "1e300", "-1e300", "1e400", "{}"])("ignores exp %s without throwing", (exp) => {
    const result = decoded(`{"exp":${exp},"iat":1}`);
    expect(result.claims.map((claim) => claim.name)).toEqual(["iat"]);
    expect(result.status).toBe("no-expiry");
  });
  it.each(["null", "5", '"text"', "[1]"])("accepts the non-object payload %s", (payload) => {
    expect(decoded(payload).claims).toEqual([]);
  });
  it.each([5_000, 100_000])("refuses a payload nested %i deep", (depth) => {
    expect(decodeJwt(token("[".repeat(depth) + "]".repeat(depth)))).toEqual({
      ok: false,
      error: "The payload is too deeply nested or too large to show",
    });
  });
  it("refuses a huge token", () => {
    expect(decodeJwt("a".repeat(1_000_001))).toEqual({ ok: false, error: "The token is larger than 1 MB" });
  });
});

describe("relativeTime", () => {
  it.each([
    [7200, "in 2 hours"],
    [-3 * 86400, "3 days ago"],
    [0, "now"],
    [-90 * 86400, "3 months ago"],
    [2 * 31_536_000, "in 2 years"],
  ])("formats an offset of %i seconds", (offset, text) => {
    expect(relativeTime(1_000_000_000 + offset, 1_000_000_000_000)).toBe(text);
  });
});
