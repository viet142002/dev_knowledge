import { KNOWLEDGE_TYPES, MAX_CONTENT_BYTES, type KnowledgeFields, type KnowledgeStatus } from "@devspace/shared";
import { DomainError } from "./errors";

export interface KnowledgeItem extends KnowledgeFields {
  id: string;
  status: KnowledgeStatus;
  isFavorite: boolean;
  createdAt: number;
  updatedAt: number;
  publishedAt: number | null;
}

export interface KnowledgeDraft {
  knowledgeId: string;
  fields: KnowledgeFields;
  updatedAt: number;
}

export interface KnowledgeState {
  item: KnowledgeItem;
  draft: KnowledgeDraft | null;
}

export const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function isWebUrl(value: string): boolean {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

// Store one canonical form: NFD input (common on macOS) takes more bytes for identical text.
const nfc = (value: string) => value.normalize("NFC");
const nfcOrNull = (value: string | null) => (value === null ? null : nfc(value));

// Input may carry extra keys (e.g. a whole item), so copy only the editable ones.
function pickFields(f: KnowledgeFields): KnowledgeFields {
  return {
    title: nfc(f.title), slug: f.slug, summary: nfc(f.summary), type: f.type,
    contentMarkdown: nfc(f.contentMarkdown), language: f.language, categoryId: f.categoryId,
    tagIds: [...f.tagIds], sourceUrl: f.sourceUrl,
    seoTitle: nfcOrNull(f.seoTitle), seoDescription: nfcOrNull(f.seoDescription),
  };
}

export function validateForSave(fields: KnowledgeFields): void {
  const errors: Record<string, string> = {};
  if (!fields.title.trim()) errors.title = "Title is required";
  if (!SLUG.test(fields.slug)) errors.slug = "Slug may contain only a-z, 0-9 and single hyphens";
  if (!KNOWLEDGE_TYPES.includes(fields.type)) errors.type = "Unknown type";
  if (fields.sourceUrl !== null && !isWebUrl(fields.sourceUrl)) errors.sourceUrl = "Source URL must be http or https";
  if (Object.keys(errors).length > 0) throw new DomainError("validation", "Invalid knowledge fields", errors);

  if (new TextEncoder().encode(nfc(fields.contentMarkdown)).byteLength > MAX_CONTENT_BYTES) {
    throw new DomainError("content_too_large", "Content exceeds 100 KB");
  }
}

export function validateForPublish(fields: KnowledgeFields): void {
  validateForSave(fields);
  if (!fields.contentMarkdown.trim()) {
    throw new DomainError("validation", "Content is required to publish", { contentMarkdown: "Content is required" });
  }
}

export function currentUpdatedAt(state: KnowledgeState): number {
  return state.draft?.updatedAt ?? state.item.updatedAt;
}

function assertCurrent(state: KnowledgeState, expectedUpdatedAt: number): void {
  if (currentUpdatedAt(state) !== expectedUpdatedAt) {
    throw new DomainError("conflict", "Knowledge item was changed elsewhere");
  }
}

export function createKnowledge(id: string, fields: KnowledgeFields, now: number): KnowledgeState {
  validateForSave(fields);
  return {
    item: {
      ...pickFields(fields),
      id, status: "draft", isFavorite: false, createdAt: now, updatedAt: now, publishedAt: null,
    },
    draft: null,
  };
}

export function saveKnowledge(
  state: KnowledgeState, fields: KnowledgeFields, expectedUpdatedAt: number, now: number,
): KnowledgeState {
  assertCurrent(state, expectedUpdatedAt);
  validateForSave(fields);
  if (state.item.status === "published") {
    return { item: state.item, draft: { knowledgeId: state.item.id, fields: pickFields(fields), updatedAt: now } };
  }
  return { item: { ...state.item, ...pickFields(fields), updatedAt: now }, draft: null };
}

export function publishKnowledge(state: KnowledgeState, expectedUpdatedAt: number, now: number): KnowledgeState {
  assertCurrent(state, expectedUpdatedAt);
  if (state.item.status === "published" && !state.draft) return { ...state };
  const item: KnowledgeItem = {
    ...state.item,
    ...state.draft?.fields,
    status: "published",
    publishedAt: state.item.publishedAt ?? now,
    updatedAt: now,
  };
  validateForPublish(item);
  return { item, draft: null };
}

export function unpublishKnowledge(state: KnowledgeState, expectedUpdatedAt: number, now: number): KnowledgeState {
  assertCurrent(state, expectedUpdatedAt);
  if (state.item.status === "draft") return { ...state };
  return { item: { ...state.item, ...state.draft?.fields, status: "draft", updatedAt: now }, draft: null };
}

export function discardDraft(state: KnowledgeState, expectedUpdatedAt: number): KnowledgeState {
  assertCurrent(state, expectedUpdatedAt);
  return { item: state.item, draft: null };
}

export function setFavorite(state: KnowledgeState, isFavorite: boolean): KnowledgeState {
  return { item: { ...state.item, isFavorite }, draft: state.draft };
}
