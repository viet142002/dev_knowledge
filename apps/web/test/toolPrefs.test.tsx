import { act, renderHook } from "@testing-library/react";
import { Wrench } from "lucide-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TOOLS, type ToolEntry } from "../src/modules/tools/registry";
import { MAX_RECENT, resetToolPrefs, useToolPrefs } from "../src/modules/tools/useToolPrefs";

const RECENT = "devspace.tools.recent";
const FAVORITES = "devspace.tools.favorites";
const IDS = ["a", "b", "c", "d", "e", "f", "g", "h", "i"];

describe("useToolPrefs", () => {
  const original = [...TOOLS];
  beforeEach(() => {
    TOOLS.push(
      ...IDS.map((id): ToolEntry => ({
        id,
        slug: id,
        name: id,
        description: id,
        group: "json",
        icon: Wrench,
        keywords: [id],
        status: "available",
        load: async () => ({ default: () => null }),
      })),
    );
  });
  afterEach(() => {
    TOOLS.splice(0, TOOLS.length, ...original);
    resetToolPrefs();
  });

  const setup = () => renderHook(() => useToolPrefs()).result;

  it("puts the latest tool first without duplicates", () => {
    const prefs = setup();
    act(() => prefs.current.touch("a"));
    act(() => prefs.current.touch("b"));
    expect(prefs.current.recent).toEqual(["b", "a"]);
    act(() => prefs.current.touch("a"));
    expect(prefs.current.recent).toEqual(["a", "b"]);
  });
  it("keeps the newest eight", () => {
    const prefs = setup();
    for (const id of IDS) act(() => prefs.current.touch(id));
    expect(MAX_RECENT).toBe(8);
    expect(prefs.current.recent).toEqual(IDS.slice(1).reverse());
  });
  it("toggles a favorite", () => {
    const prefs = setup();
    act(() => prefs.current.toggleFavorite("a"));
    expect(prefs.current.favorites).toEqual(["a"]);
    expect(localStorage.getItem(FAVORITES)).toBe('["a"]');
    act(() => prefs.current.toggleFavorite("a"));
    expect(prefs.current.favorites).toEqual([]);
  });
  it("keeps two instances in sync, with stable values and functions", () => {
    const first = setup();
    const second = renderHook(() => useToolPrefs());
    const before = second.result.current;
    second.rerender();
    expect(second.result.current.recent).toBe(before.recent);
    act(() => first.current.touch("a"));
    expect(second.result.current.recent).toEqual(["a"]);
    expect(second.result.current.touch).toBe(before.touch);
    expect(second.result.current.toggleFavorite).toBe(before.toggleFavorite);
  });
  it("follows a change made in another tab", () => {
    const prefs = setup();
    act(() => {
      localStorage.setItem(RECENT, '["b"]');
      window.dispatchEvent(new StorageEvent("storage", { key: RECENT }));
    });
    expect(prefs.current.recent).toEqual(["b"]);
  });
  it.each(["{oops", '{"a":1}', "null"])("reads a bad stored value %s as empty", (raw) => {
    localStorage.setItem(RECENT, raw);
    expect(setup().current.recent).toEqual([]);
  });
  it("drops stored entries that are not strings", () => {
    localStorage.setItem(RECENT, '["a", 5, null, "a"]');
    expect(setup().current.recent).toEqual(["a"]);
  });
  it("hides unknown ids but keeps them in storage", () => {
    localStorage.setItem(RECENT, '["gone","a"]');
    const prefs = setup();
    expect(prefs.current.recent).toEqual(["a"]);
    act(() => prefs.current.touch("b"));
    expect(prefs.current.recent).toEqual(["b", "a"]);
    expect(JSON.parse(localStorage.getItem(RECENT)!)).toEqual(["b", "gone", "a"]);
  });
  it("still updates in memory when storage cannot be written", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    const prefs = setup();
    act(() => prefs.current.touch("a"));
    expect(prefs.current.recent).toEqual(["a"]);
  });
  it("works when storage cannot be read", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(setup().current.recent).toEqual([]);
  });
});
