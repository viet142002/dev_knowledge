import { z } from "zod";
import {
  KNOWLEDGE_STATUSES, KNOWLEDGE_TYPES, PROGRAMMING_LANGUAGES,
  type KnowledgeFields, type KnowledgeStatus, type KnowledgeType, type ProgrammingLanguage,
} from "./knowledge";

const id = z.string().max(64);
const slug = z.string().max(200);

export const knowledgeFieldsSchema = z.object({
  title: z.string().max(200),
  slug,
  summary: z.string().max(1000),
  type: z.enum(KNOWLEDGE_TYPES),
  // No length limit here: core measures UTF-8 bytes and reports it as "content too large".
  contentMarkdown: z.string(),
  language: z.enum(PROGRAMMING_LANGUAGES).nullable(),
  categoryId: id.nullable(),
  tagIds: z.array(id).max(20),
  sourceUrl: z.string().max(2000).nullable(),
  seoTitle: z.string().max(200).nullable(),
  seoDescription: z.string().max(500).nullable(),
}) satisfies z.ZodType<KnowledgeFields>;

const updatedAt = z.number().int().min(0);
export const versionSchema = z.object({ updatedAt });
export const reindexSchema = z.object({ cursor: z.string().min(1).max(100).nullable() });
export const saveKnowledgeSchema = z.object({ updatedAt, fields: knowledgeFieldsSchema });
export const publishKnowledgeSchema = z.object({ updatedAt, fields: knowledgeFieldsSchema.optional() });
export const favoriteSchema = z.object({ isFavorite: z.boolean() });

export const categoryInputSchema = z.object({
  name: z.string().trim().min(1).max(100),
  slug: z.string().max(100).optional(),
  parentId: id.nullable().default(null),
  description: z.string().max(500).default(""),
  icon: z.string().max(50).nullable().default(null),
});
export const reorderSchema = z.object({ ids: z.array(id).min(1).max(200) });
export const tagInputSchema = z.object({
  name: z.string().trim().min(1).max(50),
  slug: z.string().max(50).optional(),
});

// Query values arrive as strings.
const paging = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
};
export const publicListQuerySchema = z.object({
  type: z.enum(KNOWLEDGE_TYPES).optional(),
  category: slug.optional(),
  tag: z.array(slug).max(10).default([]),
  language: z.enum(PROGRAMMING_LANGUAGES).optional(),
  q: z.string().max(200).optional(),
  favorite: z.enum(["true", "false"]).transform((value) => value === "true").optional(),
  sort: z.enum(["published", "updated", "title"]).default("published"),
  ...paging,
});
export const adminListQuerySchema = z.object({
  status: z.enum(KNOWLEDGE_STATUSES).optional(),
  q: z.string().max(200).optional(),
  ...paging,
});

export type CategoryInput = z.infer<typeof categoryInputSchema>;
export type TagInput = z.infer<typeof tagInputSchema>;
export type PublicListQuery = z.infer<typeof publicListQuerySchema>;
export type AdminListQuery = z.infer<typeof adminListQuerySchema>;

export interface TagDto {
  id: string;
  name: string;
  slug: string;
}

export interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  description: string;
  icon: string | null;
  sortOrder: number;
}

export interface KnowledgeSummary {
  id: string;
  title: string;
  slug: string;
  summary: string;
  type: KnowledgeType;
  language: ProgrammingLanguage | null;
  categoryId: string | null;
  tags: TagDto[];
  isFavorite: boolean;
  updatedAt: number;
  publishedAt: number;
}

export interface PublicKnowledge extends KnowledgeSummary {
  contentMarkdown: string;
  sourceUrl: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  createdAt: number;
}

export interface AdminKnowledgeSummary {
  id: string;
  title: string;
  slug: string;
  type: KnowledgeType;
  status: KnowledgeStatus;
  hasDraft: boolean;
  isFavorite: boolean;
  updatedAt: number;
  publishedAt: number | null;
}

export interface AdminKnowledge {
  id: string;
  status: KnowledgeStatus;
  isFavorite: boolean;
  hasDraft: boolean;
  createdAt: number;
  /** Version being edited: the draft's when there is one. Send it back with the next write. */
  updatedAt: number;
  publishedAt: number | null;
  publishedSlug: string | null;
  fields: KnowledgeFields;
}

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface ReindexResult {
  indexed: number;
  /** Id to continue from, or null when every published item has been indexed. */
  cursor: string | null;
}
