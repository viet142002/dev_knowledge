import { describe, expect, it } from "vitest";
import * as s from "./api";

const fields = { title: "T", slug: "t", summary: "", type: "hook", contentMarkdown: "", language: null,
  categoryId: null, tagIds: [], sourceUrl: null, seoTitle: null, seoDescription: null };

describe("api schema", () => {
  it("nhận field đầy đủ và bỏ key lạ", () => {
    expect(s.knowledgeFieldsSchema.parse({ ...fields, status: "published" })).toEqual(fields);
  });
  it.each([
    { title: "a".repeat(201) }, { type: "x" }, { language: "cobol" }, { tagIds: Array(21).fill("a") },
    { tagIds: "a" }, { summary: null }, { contentMarkdown: 1 },
  ])("từ chối %j", (patch) => {
    expect(s.knowledgeFieldsSchema.safeParse({ ...fields, ...patch }).success).toBe(false);
  });
  it("thiếu field thì từ chối", () => {
    const missing: Record<string, unknown> = { ...fields };
    delete missing.summary;
    expect(s.knowledgeFieldsSchema.safeParse(missing).success).toBe(false);
  });
  it.each([-1, 1.5, "1", undefined])("updatedAt %j bị từ chối", (updatedAt) => {
    expect(s.versionSchema.safeParse({ updatedAt }).success).toBe(false);
  });
  it("category có giá trị mặc định và trim tên", () => {
    expect(s.categoryInputSchema.parse({ name: " React " }))
      .toEqual({ name: "React", parentId: null, description: "", icon: null });
    expect(s.tagInputSchema.safeParse({ name: "   " }).success).toBe(false);
  });
  it("query public có mặc định và ép kiểu từ chuỗi", () => {
    expect(s.publicListQuerySchema.parse({})).toEqual({ tag: [], sort: "published", page: 1, pageSize: 20 });
    expect(s.publicListQuerySchema.parse({ page: "2", pageSize: "50", favorite: "false", tag: ["a"] }))
      .toMatchObject({ page: 2, pageSize: 50, favorite: false, tag: ["a"] });
  });
  it("nhận q tới 200 ký tự", () => {
    expect(s.publicListQuerySchema.parse({ q: "debounce" }).q).toBe("debounce");
    expect(s.publicListQuerySchema.safeParse({ q: "a".repeat(201) }).success).toBe(false);
  });
  it("reindexSchema cần cursor là chuỗi không rỗng hoặc null", () => {
    expect(s.reindexSchema.safeParse({ cursor: null }).success).toBe(true);
    expect(s.reindexSchema.safeParse({ cursor: "a" }).success).toBe(true);
    expect(s.reindexSchema.safeParse({}).success).toBe(false);
    expect(s.reindexSchema.safeParse({ cursor: "" }).success).toBe(false);
  });
  it.each([{ page: "0" }, { pageSize: "51" }, { page: "x" }, { sort: "views" }, { favorite: "yes" }])(
    "query %j bị từ chối", (query) => {
      expect(s.publicListQuerySchema.safeParse(query).success).toBe(false);
    });
});
