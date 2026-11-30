import type { KnowledgeFields } from "@devspace/shared";
import { DomainError } from "./errors";
import * as domain from "./knowledge";
import type { KnowledgeState } from "./knowledge";
import type { Deps } from "./ports";

export function knowledgeUseCases(deps: Deps) {
  const existingTags = async (tagIds: string[]) => {
    const known = new Set((await deps.tags.list()).map((tag) => tag.id));
    return [...new Set(tagIds)].filter((tagId) => known.has(tagId));
  };
  // Deleting a tag unlinks it from items, but a draft payload keeps the ID. Drop it on read,
  // otherwise the editor would send it back and every Save would be rejected.
  const get = async (id: string): Promise<KnowledgeState> => {
    const state = await deps.knowledge.get(id);
    if (!state) throw new DomainError("not_found", "Knowledge item not found");
    if (!state.draft) return state;
    const tagIds = await existingTags(state.draft.fields.tagIds);
    return { ...state, draft: { ...state.draft, fields: { ...state.draft.fields, tagIds } } };
  };
  const assertSlugFree = async (slug: string, exceptId: string | null) => {
    if (await deps.knowledge.isSlugTaken(slug, exceptId)) {
      throw new DomainError("slug_taken", "Slug is already in use", { slug: "Slug is already in use" });
    }
  };
  const assertCategoryExists = async (categoryId: string | null) => {
    if (categoryId === null) return;
    if (!(await deps.categories.list()).some((category) => category.id === categoryId)) {
      throw new DomainError("validation", "Category does not exist", { categoryId: "Unknown category" });
    }
  };
  // A tag deleted since it was chosen is dropped, not an error.
  const withExistingTags = async (state: KnowledgeState): Promise<KnowledgeState> => ({
    ...state,
    item: { ...state.item, tagIds: await existingTags(state.item.tagIds) },
  });
  /** Validates the references of fields being saved now. */
  const checked = async (fields: KnowledgeFields, exceptId: string | null): Promise<KnowledgeFields> => {
    const tagIds = [...new Set(fields.tagIds)];
    await assertCategoryExists(fields.categoryId);
    if ((await existingTags(tagIds)).length !== tagIds.length) {
      throw new DomainError("validation", "Tag does not exist", { tagIds: "Unknown tag" });
    }
    await assertSlugFree(fields.slug, exceptId);
    return { ...fields, tagIds };
  };
  // Strictly newer than the stored version, even within one clock tick.
  const nextTime = (state: KnowledgeState) => Math.max(deps.now(), domain.currentUpdatedAt(state) + 1);

  return {
    get,
    async create(fields: KnowledgeFields) {
      const state = domain.createKnowledge(deps.newId(), await checked(fields, null), deps.now());
      await deps.knowledge.insert(state);
      return state;
    },
    async save(id: string, fields: KnowledgeFields, expectedUpdatedAt: number) {
      const current = await get(id);
      const next = domain.saveKnowledge(current, await checked(fields, id), expectedUpdatedAt, nextTime(current));
      await deps.knowledge.update(next, expectedUpdatedAt);
      return next;
    },
    async publish(id: string, expectedUpdatedAt: number, fields?: KnowledgeFields) {
      let state = await get(id);
      const now = nextTime(state);
      let version = expectedUpdatedAt;
      if (fields) {
        await assertCategoryExists(fields.categoryId);
        state = domain.saveKnowledge(state, { ...fields, tagIds: await existingTags(fields.tagIds) }, version, now);
        version = domain.currentUpdatedAt(state);
      }
      const next = await withExistingTags(domain.publishKnowledge(state, version, now));
      await assertSlugFree(next.item.slug, id);
      await deps.knowledge.update(next, expectedUpdatedAt);
      return next;
    },
    async unpublish(id: string, expectedUpdatedAt: number) {
      const current = await get(id);
      const next = await withExistingTags(domain.unpublishKnowledge(current, expectedUpdatedAt, nextTime(current)));
      await assertSlugFree(next.item.slug, id);
      await deps.knowledge.update(next, expectedUpdatedAt);
      return next;
    },
    async discardDraft(id: string, expectedUpdatedAt: number) {
      const next = domain.discardDraft(await get(id), expectedUpdatedAt);
      await deps.knowledge.update(next, expectedUpdatedAt);
      return next;
    },
    async setFavorite(id: string, isFavorite: boolean) {
      const next = domain.setFavorite(await get(id), isFavorite);
      await deps.knowledge.setFavorite(id, isFavorite);
      return next;
    },
    async remove(id: string, expectedUpdatedAt: number) {
      await get(id);
      await deps.knowledge.delete(id, expectedUpdatedAt);
    },
  };
}
