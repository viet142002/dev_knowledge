import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { keys } from "../src/api/queryKeys";
import { adminQueries, publicQueries } from "../src/api/queries";
import { json, mockApi, pageOf } from "./api";

describe("keys", () => {
  it("tags in a different order, with repeats, give the same key", () => {
    expect(keys.public.list({ tags: ["b", "a"] })).toEqual(keys.public.list({ tags: ["a", "b", "a"] }));
  });
  it("undefined fields do not change the key", () => {
    expect(keys.public.list({ q: "x", type: undefined })).toEqual(keys.public.list({ q: "x" }));
    expect(keys.admin.list({ status: undefined, page: 2 })).toEqual(keys.admin.list({ page: 2 }));
  });
  it("different params give different keys", () => {
    expect(keys.public.list({ q: "a" })).not.toEqual(keys.public.list({ q: "b" }));
    expect(keys.public.list({ page: 1 })).not.toEqual(keys.public.list({ page: 2 }));
  });
  it("every key starts with its group's root", () => {
    for (const key of [keys.public.list({}), keys.public.item("a"), keys.public.lists()]) {
      expect(key.slice(0, keys.public.all.length)).toEqual([...keys.public.all]);
    }
    for (const key of [keys.admin.list({}), keys.admin.item("a"), keys.admin.lists()]) {
      expect(key.slice(0, keys.admin.all.length)).toEqual([...keys.admin.all]);
    }
    for (const key of [keys.taxonomy.categories(), keys.taxonomy.tags()]) expect(key[0]).toBe(keys.taxonomy.all[0]);
  });
  it("a list key sits under its group's lists key, an item key does not", () => {
    const under = (child: readonly unknown[], parent: readonly unknown[]) =>
      parent.every((part, index) => JSON.stringify(child[index]) === JSON.stringify(part));
    expect(under(keys.admin.list({ page: 1 }), keys.admin.lists())).toBe(true);
    expect(under(keys.admin.item("a"), keys.admin.lists())).toBe(false);
    expect(under(keys.public.list({}), keys.public.lists())).toBe(true);
  });
});

describe("queries", () => {
  it("lists with the same tags in another order share one request", async () => {
    const server = mockApi({ "GET /knowledge": json(pageOf([])) });
    const client = new QueryClient();
    await client.fetchQuery(publicQueries.list({ tags: ["b", "a"] }));
    await client.fetchQuery(publicQueries.list({ tags: ["a", "b", "a"] }));
    expect(server.sent("GET /knowledge")).toHaveLength(1);
  });
  it("invalidating the admin lists refetches a list but not an item", async () => {
    const server = mockApi({ "GET /admin/knowledge": json(pageOf([])), "GET /admin/knowledge/k": json({}) });
    const client = new QueryClient();
    await client.fetchQuery({ ...adminQueries.list({ page: 1 }), staleTime: Infinity });
    await client.fetchQuery({ ...adminQueries.item("k"), staleTime: Infinity });
    await client.invalidateQueries({ queryKey: keys.admin.lists() });
    // Only active queries refetch on invalidation; this checks the key match through staleness.
    expect(client.getQueryState(keys.admin.list({ page: 1 }))?.isInvalidated).toBe(true);
    expect(client.getQueryState(keys.admin.item("k"))?.isInvalidated).toBe(false);
    expect(server.sent("GET /admin/knowledge/k")).toHaveLength(1);
  });
  it("passes the query's signal to the request", async () => {
    const server = mockApi({ "GET /knowledge/a": json({}) });
    await new QueryClient().fetchQuery(publicQueries.item("a"));
    expect(server.sent("GET /knowledge/a")[0]!.init?.signal).toBeInstanceOf(AbortSignal);
  });
});
