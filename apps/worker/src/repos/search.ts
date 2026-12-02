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
