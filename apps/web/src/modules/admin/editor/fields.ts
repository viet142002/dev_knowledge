import type { KnowledgeFields } from "@devspace/shared";

export const EMPTY_FIELDS: KnowledgeFields = {
  title: "", slug: "", summary: "", type: "note", contentMarkdown: "", language: null,
  categoryId: null, tagIds: [], sourceUrl: null, seoTitle: null, seoDescription: null,
};

// The key list fixes the order and ignores anything else; the order of tags carries no meaning.
const canonical = (fields: KnowledgeFields) =>
  JSON.stringify({ ...fields, tagIds: [...fields.tagIds].sort() }, Object.keys(EMPTY_FIELDS));

export const sameFields = (a: KnowledgeFields, b: KnowledgeFields) => canonical(a) === canonical(b);
