import type { KnowledgeFields } from "@devspace/shared";
import { describe, expect, it } from "vitest";
import { endpoints } from "../src/api/endpoints";
import { adminService } from "../src/api/services/admin";
import { authService } from "../src/api/services/auth";
import { knowledgeService } from "../src/api/services/knowledge";
import { taxonomyService } from "../src/api/services/taxonomy";
import { json, mockApi, noContent, pageOf } from "./api";

const fields: KnowledgeFields = {
  title: "T", slug: "t", summary: "", type: "note", contentMarkdown: "x", language: null,
  categoryId: null, tagIds: [], sourceUrl: null, seoTitle: null, seoDescription: null,
};

describe("endpoints", () => {
  it("login url is the only absolute path", () => {
    expect(endpoints.loginUrl).toBe("/api/v1/auth/github");
  });
  it("ids and slugs are encoded", () => {
    expect(endpoints.knowledge.item("a/b c")).toBe("/knowledge/a%2Fb%20c");
    expect(endpoints.admin.knowledge.favorite("a/b")).toBe("/admin/knowledge/a%2Fb/favorite");
    expect(endpoints.admin.tags.item("?x")).toBe("/admin/tags/%3Fx");
  });
});

describe("authService", () => {
  it.each([true, false])("me gives %s", async (value) => {
    mockApi({ "GET /auth/me": json({ authenticated: value }) });
    await expect(authService.me()).resolves.toBe(value);
  });
  it.each([{}, { authenticated: "yes" }])("me rejects the body %j", async (body) => {
    mockApi({ "GET /auth/me": json(body) });
    await expect(authService.me()).rejects.toThrow();
  });
  it("logout posts and accepts 204", async () => {
    const server = mockApi({ "POST /auth/logout": noContent });
    await expect(authService.logout()).resolves.toBeUndefined();
    expect(server.sent("POST /auth/logout")).toHaveLength(1);
  });
  it("passes the signal down", async () => {
    const server = mockApi();
    const controller = new AbortController();
    await authService.me(controller.signal);
    expect(server.sent("GET /auth/me")[0]!.init?.signal).toBeInstanceOf(AbortSignal);
  });
});

describe("knowledgeService", () => {
  it("list repeats tag, leaves out undefined and keeps the rest", async () => {
    const server = mockApi({ "GET /knowledge": json(pageOf([])) });
    await knowledgeService.list({ q: "a b", tags: ["x", "y"], category: undefined, page: 2, pageSize: 8, favorite: true });
    const query = server.sent("GET /knowledge")[0]!.url.searchParams;
    expect([...query.keys()].sort()).toEqual(["favorite", "page", "pageSize", "q", "tag", "tag"]);
    expect([query.get("q"), query.get("favorite"), query.getAll("tag")]).toEqual(["a b", "true", ["x", "y"]]);
  });
  it("list without params has no query string", async () => {
    const server = mockApi({ "GET /knowledge": json(pageOf([])) });
    await knowledgeService.list({});
    expect(server.sent("GET /knowledge")[0]!.url.search).toBe("");
  });
  it("item encodes the slug", async () => {
    const server = mockApi({ "GET /knowledge/a%2Fb%20c": json({}) });
    await knowledgeService.item("a/b c");
    expect(server.sent("GET /knowledge/a%2Fb%20c")).toHaveLength(1);
  });
});

describe("taxonomyService", () => {
  it.each(["categories", "tags"] as const)("%s bypasses the browser cache", async (name) => {
    const server = mockApi({ [`GET /${name}`]: json([]) });
    await taxonomyService[name]();
    expect(server.sent(`GET /${name}`)[0]!.init?.cache).toBe("reload");
  });
});

describe("adminService", () => {
  it("knowledge calls use the right method, path and body", async () => {
    const server = mockApi({
      "GET /admin/knowledge": json(pageOf([])),
      "GET /admin/knowledge/a%2Fb": json({}),
      "POST /admin/knowledge": json({}, 201),
      "PATCH /admin/knowledge/k": json({}),
      "POST /admin/knowledge/k/publish": json({}),
      "POST /admin/knowledge/k/unpublish": json({}),
      "DELETE /admin/knowledge/k/draft": json({}),
      "DELETE /admin/knowledge/k": noContent,
      "PUT /admin/knowledge/k/favorite": json({}),
    });
    await adminService.knowledge.list({ status: "draft", q: "x", page: 3 });
    await adminService.knowledge.get("a/b");
    await adminService.knowledge.create(fields);
    await adminService.knowledge.save("k", { updatedAt: 1, fields });
    await adminService.knowledge.publish("k", { updatedAt: 1, fields });
    await adminService.knowledge.unpublish("k", { updatedAt: 1 });
    await adminService.knowledge.discardDraft("k", { updatedAt: 1 });
    await adminService.knowledge.remove("k", { updatedAt: 1 });
    await adminService.knowledge.setFavorite("k", true);
    expect(server.sent("GET /admin/knowledge")[0]!.url.search).toBe("?status=draft&q=x&page=3");
    expect(server.sent("POST /admin/knowledge")[0]!.body).toEqual(fields);
    expect(server.sent("PATCH /admin/knowledge/k")[0]!.body).toEqual({ updatedAt: 1, fields });
    expect(server.sent("POST /admin/knowledge/k/unpublish")[0]!.body).toEqual({ updatedAt: 1 });
    expect(server.sent("DELETE /admin/knowledge/k")[0]!.body).toEqual({ updatedAt: 1 });
    expect(server.sent("PUT /admin/knowledge/k/favorite")[0]!.body).toEqual({ isFavorite: true });
  });
  it("taxonomy and search writes", async () => {
    const server = mockApi({
      "POST /admin/categories": json({}, 201),
      "PATCH /admin/categories/c": json({}),
      "DELETE /admin/categories/c": noContent,
      "PUT /admin/categories/reorder": noContent,
      "POST /admin/tags": json({}, 201),
      "PATCH /admin/tags/t": json({}),
      "DELETE /admin/tags/t": noContent,
      "POST /admin/search/reindex": json({ indexed: 2, cursor: null }),
    });
    const category = { name: "N", parentId: null, description: "", icon: null };
    await adminService.categories.create(category);
    await adminService.categories.update("c", category);
    await adminService.categories.remove("c");
    await adminService.categories.reorder(["a", "b"]);
    await adminService.tags.create({ name: "T" });
    await adminService.tags.update("t", { name: "T" });
    await adminService.tags.remove("t");
    await expect(adminService.search.reindex("c1")).resolves.toEqual({ indexed: 2, cursor: null });
    expect(server.sent("PUT /admin/categories/reorder")[0]!.body).toEqual({ ids: ["a", "b"] });
    expect(server.sent("POST /admin/search/reindex")[0]!.body).toEqual({ cursor: "c1" });
    expect(server.sent("PATCH /admin/tags/t")[0]!.body).toEqual({ name: "T" });
  });
});
