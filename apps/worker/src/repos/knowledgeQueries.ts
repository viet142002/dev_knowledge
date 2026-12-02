import {
  foldText, type AdminKnowledgeSummary, type AdminListQuery, type KnowledgeSummary, type Page,
  type PublicKnowledge, type PublicListQuery, type TagDto,
} from "@devspace/shared";
import { matchQuery, rankedIds } from "./search";
import { categoryRepository } from "./taxonomy";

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

// Public reads touch knowledge_items only, always filtered to published: drafts stay private.

const SUMMARY_COLUMNS = `id, title, slug, summary, type, language, category_id AS categoryId,
  is_favorite AS isFavorite, updated_at AS updatedAt, published_at AS publishedAt`;

type SummaryRow = Omit<KnowledgeSummary, "tags" | "isFavorite"> & { isFavorite: number };

async function withTags<T extends SummaryRow>(db: D1Database, rows: T[]) {
  const { results } = await db.prepare(
    `SELECT kt.knowledge_id AS knowledgeId, t.id, t.name, t.slug
     FROM knowledge_tags kt JOIN tags t ON t.id = kt.tag_id
     WHERE kt.knowledge_id IN (SELECT value FROM json_each(?)) ORDER BY t.name`,
  ).bind(JSON.stringify(rows.map((row) => row.id))).all<TagDto & { knowledgeId: string }>();
  return rows.map((row) => ({
    ...row,
    isFavorite: row.isFavorite === 1,
    tags: results.filter((tag) => tag.knowledgeId === row.id).map(({ id, name, slug }) => ({ id, name, slug })),
  }));
}

/** The category with that slug and all its descendants; empty for an unknown slug. */
async function categoryTree(db: D1Database, slug: string): Promise<string[]> {
  const all = await categoryRepository(db).list();
  const ids = all.filter((category) => category.slug === slug).map((category) => category.id);
  // The array grows while being walked, which visits every level.
  for (const parent of ids) {
    ids.push(...all.filter((c) => c.parentId === parent && !ids.includes(c.id)).map((c) => c.id));
  }
  return ids;
}

const ORDER = { published: "published_at DESC, id", updated: "updated_at DESC, id", title: "id" };
const vietnamese = new Intl.Collator("vi");

export async function listPublicKnowledge(db: D1Database, query: PublicListQuery): Promise<Page<KnowledgeSummary>> {
  const conditions = ["status = 'published'"];
  const values: unknown[] = [];
  const where = (condition: string, ...bound: unknown[]) => {
    conditions.push(condition);
    values.push(...bound);
  };
  if (query.type) where("type = ?", query.type);
  if (query.language) where("language = ?", query.language);
  if (query.favorite !== undefined) where("is_favorite = ?", query.favorite ? 1 : 0);
  if (query.category !== undefined) {
    where("category_id IN (SELECT value FROM json_each(?))", JSON.stringify(await categoryTree(db, query.category)));
  }
  const tagSlugs = [...new Set(query.tag)];
  if (tagSlugs.length > 0) {
    where(
      `(SELECT count(*) FROM knowledge_tags kt JOIN tags t ON t.id = kt.tag_id
        WHERE kt.knowledge_id = knowledge_items.id AND t.slug IN (SELECT value FROM json_each(?))) = ?`,
      JSON.stringify(tagSlugs), tagSlugs.length,
    );
  }

  // A search replaces the sort: items come back in the order of relevance.
  const match = matchQuery(query.q ?? "");
  const ranked = match ? await rankedIds(db, match) : null;
  if (ranked) where("id IN (SELECT value FROM json_each(?))", JSON.stringify(ranked));

  // Only ids and titles for every match; the full rows are read for one page.
  const { results: matches } = await db.prepare(
    `SELECT id, title FROM knowledge_items WHERE ${conditions.join(" AND ")} ORDER BY ${ORDER[query.sort]}`,
  ).bind(...values).all<{ id: string; title: string }>();
  // The sort is stable, so equal titles keep the id order.
  if (ranked) matches.sort((a, b) => ranked.indexOf(a.id) - ranked.indexOf(b.id));
  else if (query.sort === "title") matches.sort((a, b) => vietnamese.compare(a.title, b.title));
  const page = paginate(matches, query);

  // The subquery hides json_each's own "id" column, which would make "id" ambiguous.
  const { results: rows } = await db.prepare(
    `SELECT ${SUMMARY_COLUMNS} FROM knowledge_items
     JOIN (SELECT key, value FROM json_each(?)) wanted ON wanted.value = knowledge_items.id ORDER BY wanted.key`,
  ).bind(JSON.stringify(page.items.map((match) => match.id))).all<SummaryRow>();
  return { ...page, items: await withTags(db, rows) };
}

type DetailRow = SummaryRow & Omit<PublicKnowledge, keyof KnowledgeSummary>;

export async function getPublicKnowledge(db: D1Database, slug: string): Promise<PublicKnowledge | null> {
  const row = await db.prepare(
    `SELECT ${SUMMARY_COLUMNS}, content_markdown AS contentMarkdown, source_url AS sourceUrl,
       seo_title AS seoTitle, seo_description AS seoDescription, created_at AS createdAt
     FROM knowledge_items WHERE slug = ? AND status = 'published'`,
  ).bind(slug).first<DetailRow>();
  if (!row) return null;
  const [knowledge] = await withTags(db, [row]);
  return knowledge!;
}
