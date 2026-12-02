import { DomainError, type KnowledgeItem, type KnowledgeRepository, type KnowledgeState } from "@devspace/core";
import type { KnowledgeFields } from "@devspace/shared";
import { indexStatements } from "./search";
import { guardSlug } from "./taxonomy";

const ITEM_COLUMNS = `id, title, slug, summary, type, content_markdown AS contentMarkdown, language,
  category_id AS categoryId, source_url AS sourceUrl, status, is_favorite AS isFavorite, seo_title AS seoTitle,
  seo_description AS seoDescription, created_at AS createdAt, updated_at AS updatedAt, published_at AS publishedAt`;

type ItemRow = Omit<KnowledgeItem, "tagIds" | "isFavorite"> & { isFavorite: number };

// is_favorite and created_at are left alone on update: favorite has its own write and no version,
// so writing back the value read earlier could undo it.
const UPSERT_ITEM = `INSERT INTO knowledge_items (id, title, slug, summary, type, content_markdown, language, category_id,
  source_url, status, is_favorite, seo_title, seo_description, created_at, updated_at, published_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT (id) DO UPDATE SET title = excluded.title, slug = excluded.slug, summary = excluded.summary,
  type = excluded.type, content_markdown = excluded.content_markdown, language = excluded.language,
  category_id = excluded.category_id, source_url = excluded.source_url, status = excluded.status,
  seo_title = excluded.seo_title, seo_description = excluded.seo_description, updated_at = excluded.updated_at,
  published_at = excluded.published_at`;

// First statement of a batch: json() fails on a stale version, which rolls the whole batch back.
const VERSION_GUARD = `SELECT json(CASE WHEN EXISTS (
  SELECT 1 FROM knowledge_items i LEFT JOIN knowledge_drafts d ON d.knowledge_id = i.id
  WHERE i.id = ?1 AND coalesce(d.updated_at, i.updated_at) = ?2
) THEN '1' ELSE 'stale' END)`;

export function knowledgeRepository(db: D1Database): KnowledgeRepository {
  const statement = (sql: string, ...values: unknown[]) => db.prepare(sql).bind(...values);

  const writes = ({ item, draft }: KnowledgeState) => [
    statement(
      UPSERT_ITEM, item.id, item.title, item.slug, item.summary, item.type, item.contentMarkdown, item.language,
      item.categoryId, item.sourceUrl, item.status, item.isFavorite ? 1 : 0, item.seoTitle, item.seoDescription,
      item.createdAt, item.updatedAt, item.publishedAt,
    ),
    ...indexStatements(db, item),
    statement("DELETE FROM knowledge_tags WHERE knowledge_id = ?", item.id),
    // A tag deleted since the use case checked it is skipped rather than failing the foreign key.
    statement(
      `INSERT INTO knowledge_tags (knowledge_id, tag_id)
       SELECT ?1, j.value FROM json_each(?2) j WHERE EXISTS (SELECT 1 FROM tags WHERE id = j.value) ORDER BY j.key`,
      item.id, JSON.stringify(item.tagIds),
    ),
    draft
      ? statement(
          `INSERT INTO knowledge_drafts (knowledge_id, payload, updated_at) VALUES (?, ?, ?)
           ON CONFLICT (knowledge_id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`,
          item.id, JSON.stringify(draft.fields), draft.updatedAt,
        )
      : statement("DELETE FROM knowledge_drafts WHERE knowledge_id = ?", item.id),
  ];

  const guarded = async (id: string, expectedUpdatedAt: number, statements: D1PreparedStatement[]) => {
    try {
      await guardSlug("knowledge_items", db.batch([statement(VERSION_GUARD, id, expectedUpdatedAt), ...statements]));
    } catch (error) {
      if (String(error).includes("malformed JSON")) {
        throw new DomainError("conflict", "Knowledge item was changed elsewhere");
      }
      throw error;
    }
  };

  return {
    async get(id) {
      // One batch, so the three reads see the same version.
      const [items, tags, drafts] = await db.batch([
        statement(`SELECT ${ITEM_COLUMNS} FROM knowledge_items WHERE id = ?`, id),
        statement("SELECT tag_id AS tagId FROM knowledge_tags WHERE knowledge_id = ? ORDER BY rowid", id),
        statement("SELECT payload, updated_at AS updatedAt FROM knowledge_drafts WHERE knowledge_id = ?", id),
      ]);
      const row = items!.results[0] as ItemRow | undefined;
      if (!row) return null;
      const draft = drafts!.results[0] as { payload: string; updatedAt: number } | undefined;
      return {
        item: {
          ...row,
          isFavorite: row.isFavorite === 1,
          tagIds: (tags!.results as { tagId: string }[]).map((t) => t.tagId),
        },
        draft: draft
          ? { knowledgeId: id, fields: JSON.parse(draft.payload) as KnowledgeFields, updatedAt: draft.updatedAt }
          : null,
      };
    },
    async isSlugTaken(slug, exceptId) {
      const row = await statement(
        `SELECT EXISTS (SELECT 1 FROM knowledge_items WHERE slug = ?1 AND id IS NOT ?2)
             OR EXISTS (SELECT 1 FROM knowledge_drafts WHERE json_extract(payload, '$.slug') = ?1 AND knowledge_id IS NOT ?2) AS taken`,
        slug, exceptId,
      ).first<{ taken: number }>();
      return row!.taken === 1;
    },
    async insert(state) {
      await guardSlug("knowledge_items", db.batch(writes(state)));
    },
    async update(next, expectedUpdatedAt) {
      await guarded(next.item.id, expectedUpdatedAt, writes(next));
    },
    async delete(id, expectedUpdatedAt) {
      // The draft and tag links go with it (ON DELETE CASCADE).
      await guarded(id, expectedUpdatedAt, [
        statement("DELETE FROM knowledge_fts WHERE knowledge_id = ?", id),
        statement("DELETE FROM knowledge_items WHERE id = ?", id),
      ]);
    },
    async setFavorite(id, isFavorite) {
      await statement("UPDATE knowledge_items SET is_favorite = ? WHERE id = ?", isFavorite ? 1 : 0, id).run();
    },
  };
}
