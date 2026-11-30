import { foldText, type AdminKnowledgeSummary, type AdminListQuery, type Page } from "@devspace/shared";

const paginate = <T>(all: T[], { page, pageSize }: { page: number; pageSize: number }): Page<T> => ({
  items: all.slice((page - 1) * pageSize, page * pageSize),
  page,
  pageSize,
  total: all.length,
});

type AdminRow = Omit<AdminKnowledgeSummary, "hasDraft" | "isFavorite"> & { hasDraft: number; isFavorite: number };

/** Shows the version being edited (the draft when there is one). */
export async function listAdminKnowledge(db: D1Database, query: AdminListQuery): Promise<Page<AdminKnowledgeSummary>> {
  const { results } = await db.prepare(
    `SELECT i.id,
       coalesce(json_extract(d.payload, '$.title'), i.title) AS title,
       coalesce(json_extract(d.payload, '$.slug'), i.slug) AS slug,
       coalesce(json_extract(d.payload, '$.type'), i.type) AS type,
       i.status, d.knowledge_id IS NOT NULL AS hasDraft, i.is_favorite AS isFavorite,
       coalesce(d.updated_at, i.updated_at) AS updatedAt, i.published_at AS publishedAt
     FROM knowledge_items i LEFT JOIN knowledge_drafts d ON d.knowledge_id = i.id
     WHERE ?1 IS NULL OR i.status = ?1
     ORDER BY updatedAt DESC, i.id`,
  ).bind(query.status ?? null).all<AdminRow>();

  // shortcut: title search and paging run in the Worker because SQLite cannot fold Vietnamese
  // letters; move them into SQL (stored folded title) if the library outgrows a few thousand items.
  const needle = foldText(query.q ?? "");
  const matches = needle ? results.filter((row) => foldText(row.title).includes(needle)) : results;
  return paginate(
    matches.map((row) => ({ ...row, hasDraft: row.hasDraft === 1, isFavorite: row.isFavorite === 1 })),
    query,
  );
}
