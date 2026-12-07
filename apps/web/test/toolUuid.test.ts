import { describe, expect, it } from "vitest";
import { clampCount, generateUuids, MAX_UUIDS, MIN_UUIDS } from "../src/modules/tools/uuid-generator/logic";

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const PLAIN = { uppercase: false, noDashes: false };

describe("uuid", () => {
  it("gives distinct version 4 values", () => {
    const ids = generateUuids(5, PLAIN);
    expect(new Set(ids).size).toBe(5);
    for (const id of ids) expect(id).toMatch(V4);
  });
  it("clamps the count", () => {
    expect([MIN_UUIDS, MAX_UUIDS]).toEqual([1, 100]);
    expect([0, 500, NaN, Infinity, -3, 2.9].map(clampCount)).toEqual([1, 100, 1, 1, 1, 2]);
    expect(generateUuids(500, PLAIN)).toHaveLength(100);
  });
  it("upper-cases and drops dashes on request", () => {
    expect(generateUuids(1, { uppercase: true, noDashes: false })[0]).toMatch(/^[0-9A-F-]{36}$/);
    expect(generateUuids(1, { uppercase: false, noDashes: true })[0]).toMatch(/^[0-9a-f]{32}$/);
  });
});
