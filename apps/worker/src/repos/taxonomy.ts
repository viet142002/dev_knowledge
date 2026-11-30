import { DomainError, type Category, type CategoryRepository, type Tag, type TagRepository } from "@devspace/core";

/** Turns a unique-slug violation (two writes racing past the use case check) into the domain error. */
export async function guardSlug<T>(table: string, write: Promise<T>): Promise<T> {
  try {
    return await write;
  } catch (error) {
    if (String(error).includes(`UNIQUE constraint failed: ${table}.slug`)) {
      throw new DomainError("slug_taken", "Slug is already in use", { slug: "Slug is already in use" });
    }
    throw error;
  }
}

export function categoryRepository(db: D1Database): CategoryRepository {
  const run = (sql: string, ...values: unknown[]) => guardSlug("categories", db.prepare(sql).bind(...values).run());
  return {
    async list() {
      const { results } = await db.prepare(
        "SELECT id, name, slug, parent_id AS parentId, description, icon, sort_order AS sortOrder FROM categories ORDER BY sort_order, name",
      ).all<Category>();
      return results;
    },
    async insert(c) {
      await run(
        "INSERT INTO categories (id, name, slug, parent_id, description, icon, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)",
        c.id, c.name, c.slug, c.parentId, c.description, c.icon, c.sortOrder,
      );
    },
    async update(c) {
      await run(
        "UPDATE categories SET name = ?, slug = ?, parent_id = ?, description = ?, icon = ?, sort_order = ? WHERE id = ?",
        c.name, c.slug, c.parentId, c.description, c.icon, c.sortOrder, c.id,
      );
    },
    async delete(id) {
      await run("DELETE FROM categories WHERE id = ?", id);
    },
    async usage(id) {
      const row = await db.prepare(
        `SELECT (SELECT count(*) FROM categories WHERE parent_id = ?1) AS childCount,
                (SELECT count(*) FROM knowledge_items WHERE category_id = ?1) AS itemCount,
                (SELECT count(*) FROM knowledge_drafts WHERE json_extract(payload, '$.categoryId') = ?1) AS draftCount`,
      ).bind(id).first<{ childCount: number; itemCount: number; draftCount: number }>();
      return row!;
    },
    async reorder(ids) {
      await run(
        `UPDATE categories SET sort_order = (SELECT key FROM json_each(?1) WHERE value = categories.id)
         WHERE id IN (SELECT value FROM json_each(?1))`,
        JSON.stringify(ids),
      );
    },
  };
}

export function tagRepository(db: D1Database): TagRepository {
  const run = (sql: string, ...values: unknown[]) => guardSlug("tags", db.prepare(sql).bind(...values).run());
  return {
    async list() {
      const { results } = await db.prepare("SELECT id, name, slug FROM tags ORDER BY name").all<Tag>();
      return results;
    },
    async insert(tag) {
      await run("INSERT INTO tags (id, name, slug) VALUES (?, ?, ?)", tag.id, tag.name, tag.slug);
    },
    async update(tag) {
      await run("UPDATE tags SET name = ?, slug = ? WHERE id = ?", tag.name, tag.slug, tag.id);
    },
    async delete(id) {
      // knowledge_tags rows go with it (ON DELETE CASCADE).
      await run("DELETE FROM tags WHERE id = ?", id);
    },
  };
}
