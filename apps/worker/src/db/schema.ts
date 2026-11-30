import { KNOWLEDGE_STATUSES, KNOWLEDGE_TYPES, type KnowledgeFields } from "@devspace/shared";
import { sql } from "drizzle-orm";
import { check, index, integer, primaryKey, sqliteTable, text, type AnySQLiteColumn } from "drizzle-orm/sqlite-core";

// CHECK constraints cannot take bound parameters, so inline the constant values.
const sqlList = (values: readonly string[]) => sql.raw(values.map((v) => `'${v}'`).join(", "));

export const categories = sqliteTable("categories", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  parentId: text("parent_id").references((): AnySQLiteColumn => categories.id, { onDelete: "restrict" }),
  description: text("description").notNull().default(""),
  icon: text("icon"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const knowledgeItems = sqliteTable(
  "knowledge_items",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    slug: text("slug").notNull().unique(),
    summary: text("summary").notNull().default(""),
    type: text("type", { enum: KNOWLEDGE_TYPES }).notNull(),
    contentMarkdown: text("content_markdown").notNull().default(""),
    language: text("language"),
    categoryId: text("category_id").references(() => categories.id, { onDelete: "restrict" }),
    sourceUrl: text("source_url"),
    status: text("status", { enum: KNOWLEDGE_STATUSES }).notNull().default("draft"),
    isFavorite: integer("is_favorite", { mode: "boolean" }).notNull().default(false),
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
    publishedAt: integer("published_at"),
  },
  (t) => [
    index("knowledge_items_status_published_idx").on(t.status, t.publishedAt),
    index("knowledge_items_status_updated_idx").on(t.status, t.updatedAt),
    index("knowledge_items_category_idx").on(t.categoryId),
    check("knowledge_items_type_check", sql`${t.type} in (${sqlList(KNOWLEDGE_TYPES)})`),
    check("knowledge_items_status_check", sql`${t.status} in (${sqlList(KNOWLEDGE_STATUSES)})`),
  ],
);

export const knowledgeDrafts = sqliteTable("knowledge_drafts", {
  knowledgeId: text("knowledge_id")
    .primaryKey()
    .references(() => knowledgeItems.id, { onDelete: "cascade" }),
  payload: text("payload", { mode: "json" }).$type<KnowledgeFields>().notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const tags = sqliteTable("tags", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
});

export const knowledgeTags = sqliteTable(
  "knowledge_tags",
  {
    knowledgeId: text("knowledge_id")
      .notNull()
      .references(() => knowledgeItems.id, { onDelete: "cascade" }),
    tagId: text("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.knowledgeId, t.tagId] }),
    index("knowledge_tags_tag_idx").on(t.tagId),
  ],
);

export const sessions = sqliteTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  expiresAt: integer("expires_at").notNull(),
  createdAt: integer("created_at").notNull(),
});
