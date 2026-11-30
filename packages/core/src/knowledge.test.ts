import type { KnowledgeFields } from "@devspace/shared";
import { describe, expect, it } from "vitest";
import { DomainError } from "./errors";
import * as k from "./knowledge";

const fields = (patch: Partial<KnowledgeFields> = {}): KnowledgeFields => ({
  title: "Debounce", slug: "debounce", summary: "", type: "hook", contentMarkdown: "body",
  language: null, categoryId: null, tagIds: [], sourceUrl: null, seoTitle: null, seoDescription: null,
  ...patch,
});
const code = (fn: () => unknown) => {
  try { fn(); } catch (e) { return e instanceof DomainError ? e.code : e; }
  return "no error";
};
const published = () => k.publishKnowledge(k.createKnowledge("id", fields(), 1), 1, 2);
const withDraft = () => k.saveKnowledge(published(), fields({ title: "New" }), 2, 3);

describe("validate", () => {
  it.each([
    { title: "  " }, { slug: "" }, { slug: "Có Dấu" }, { slug: "a--b" },
    { type: "other" as never }, { sourceUrl: "javascript:alert(1)" }, { sourceUrl: "not a url" },
  ])("từ chối %j", (patch) => {
    expect(code(() => k.validateForSave(fields(patch)))).toBe("validation");
  });
  it("cho lưu nội dung trống nhưng không cho publish", () => {
    expect(() => k.validateForSave(fields({ contentMarkdown: "" }))).not.toThrow();
    expect(code(() => k.validateForPublish(fields({ contentMarkdown: " \n " })))).toBe("validation");
  });
  it("tính giới hạn theo byte UTF-8", () => {
    expect(() => k.validateForSave(fields({ contentMarkdown: "a".repeat(102400) }))).not.toThrow();
    expect(code(() => k.validateForSave(fields({ contentMarkdown: "a".repeat(102401) })))).toBe("content_too_large");
    // "ệ" chiếm 3 byte: 34134 ký tự = 102402 byte
    expect(code(() => k.validateForSave(fields({ contentMarkdown: "ệ".repeat(34134) })))).toBe("content_too_large");
  });
  it("đo và lưu văn bản ở dạng NFC, nên gõ NFD không bị giới hạn thấp hơn", () => {
    // NFC: 60000 byte. NFD: 100000+ byte nếu không chuẩn hóa.
    const nfc = "ệ".repeat(21000).normalize("NFC");
    const nfd = nfc.normalize("NFD");
    const patch = { title: nfd.slice(0, 3), summary: nfd.slice(0, 3), contentMarkdown: nfd, seoTitle: nfd.slice(0, 3), seoDescription: nfd.slice(0, 3) };
    const { item } = k.createKnowledge("id", fields(patch), 1);
    expect(item.contentMarkdown).toBe(nfc);
    for (const value of [item.title, item.summary, item.seoTitle, item.seoDescription]) {
      expect(value).toBe(value?.normalize("NFC"));
    }
  });
});

describe("vòng đời", () => {
  it("tạo bài ở trạng thái draft", () => {
    expect(k.createKnowledge("id", fields(), 1)).toMatchObject({
      item: { id: "id", status: "draft", isFavorite: false, createdAt: 1, updatedAt: 1, publishedAt: null },
      draft: null,
    });
  });
  it("lưu bài chưa publish thì sửa thẳng item", () => {
    const next = k.saveKnowledge(k.createKnowledge("id", fields(), 1), fields({ title: "New" }), 1, 5);
    expect(next).toMatchObject({ item: { title: "New", updatedAt: 5 }, draft: null });
  });
  it("lưu bài đã publish thì chỉ tạo bản nháp", () => {
    const before = published();
    const next = k.saveKnowledge(before, fields({ title: "New" }), 2, 3);
    expect(next.item).toEqual(before.item);
    expect(next.draft).toMatchObject({ knowledgeId: "id", updatedAt: 3, fields: { title: "New" } });
    expect(before.draft).toBeNull();
  });
  it("publish chép bản nháp và giữ ngày publish đầu tiên", () => {
    expect(k.publishKnowledge(withDraft(), 3, 9)).toMatchObject({
      item: { title: "New", status: "published", publishedAt: 2, updatedAt: 9 }, draft: null,
    });
  });
  it("publish lại sau khi unpublish vẫn giữ ngày đầu tiên", () => {
    const off = k.unpublishKnowledge(published(), 2, 4);
    expect(k.publishKnowledge(off, 4, 8).item.publishedAt).toBe(2);
  });
  it("unpublish gộp bản nháp", () => {
    expect(k.unpublishKnowledge(withDraft(), 3, 9)).toMatchObject({
      item: { title: "New", status: "draft", publishedAt: 2, updatedAt: 9 }, draft: null,
    });
  });
  it("discard xóa bản nháp, giữ bản public", () => {
    expect(k.discardDraft(withDraft(), 3)).toEqual(published());
  });
  it("publish, unpublish, discard không có gì để làm thì giữ nguyên", () => {
    const pub = published();
    const draft = k.createKnowledge("id", fields(), 1);
    expect(k.publishKnowledge(pub, 2, 9)).toEqual(pub);
    expect(k.unpublishKnowledge(draft, 1, 9)).toEqual(draft);
    expect(k.discardDraft(pub, 2)).toEqual(pub);
  });
  it("favorite không đổi updatedAt và không tạo bản nháp", () => {
    expect(k.setFavorite(published(), true)).toMatchObject({ item: { isFavorite: true, updatedAt: 2 }, draft: null });
  });
  it("bỏ qua property lạ đi kèm fields, ví dụ khi truyền lại cả item", () => {
    const stale = { ...k.createKnowledge("id", fields(), 1).item, id: "khác", isFavorite: true, status: "published" as const };
    const next = k.saveKnowledge(k.createKnowledge("id", fields(), 1), stale, 1, 5);
    expect(next.item).toMatchObject({ id: "id", isFavorite: false, status: "draft" });
    expect(k.saveKnowledge(published(), stale, 2, 5).draft?.fields).toEqual(fields());
  });
  it.each([
    ["save", () => k.saveKnowledge(withDraft(), fields(), 2, 9)],
    ["publish", () => k.publishKnowledge(withDraft(), 2, 9)],
    ["unpublish", () => k.unpublishKnowledge(withDraft(), 2, 9)],
    ["discard", () => k.discardDraft(withDraft(), 2)],
  ])("%s với updatedAt cũ báo conflict", (_name, run) => {
    expect(code(run)).toBe("conflict");
  });
});
