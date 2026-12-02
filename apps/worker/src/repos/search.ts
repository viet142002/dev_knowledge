import type { KnowledgeItem } from "@devspace/core";
import { normalizeText } from "@devspace/shared";

type Indexable = Pick<KnowledgeItem, "id" | "title" | "summary" | "contentMarkdown" | "status">;

/**
 * Replaces the item's search row; only published content is indexed, so drafts never show up.
 * shortcut: the row is rewritten on every save and the delete scans the table (knowledge_id is
 * UNINDEXED); compare content first or key by rowid if saves or search get slow.
 */
export function indexStatements(db: D1Database, item: Indexable): D1PreparedStatement[] {
  const statements = [db.prepare("DELETE FROM knowledge_fts WHERE knowledge_id = ?").bind(item.id)];
  if (item.status === "published") {
    statements.push(
      db.prepare("INSERT INTO knowledge_fts (knowledge_id, title, summary, body) VALUES (?, ?, ?, ?)").bind(
        item.id, normalizeText(item.title), normalizeText(item.summary), normalizeText(item.contentMarkdown),
      ),
    );
  }
  return statements;
}

/** FTS5 MATCH expression: every word is quoted (so no operator survives) and matches by prefix. */
export function matchQuery(q: string): string | null {
  const words = normalizeText(q).split(" ").filter(Boolean);
  return words.length > 0 ? words.map((word) => `"${word}"*`).join(" ") : null;
}

/** Ids of published items matching the expression, most relevant first; title outweighs summary, summary body. */
export async function rankedIds(db: D1Database, match: string): Promise<string[]> {
  const { results } = await db.prepare(
    `SELECT knowledge_id AS id FROM knowledge_fts WHERE knowledge_fts MATCH ?
     ORDER BY bm25(knowledge_fts, 0, 10, 5, 1), knowledge_id`,
  ).bind(match).all<{ id: string }>();
  return results.map((row) => row.id);
}
