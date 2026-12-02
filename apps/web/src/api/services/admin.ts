import type {
  AdminKnowledge, AdminKnowledgeSummary, CategoryInput, KnowledgeFields, KnowledgeStatus, Page, ReindexResult, TagInput,
} from "@devspace/shared";
import { endpoints, withQuery } from "../endpoints";
import { request } from "../httpClient";

export interface AdminListParams {
  status?: KnowledgeStatus;
  q?: string;
  page?: number;
  pageSize?: number;
}

/** Every write but favorite names the version it was made from; the API refuses a stale one. */
interface Version { updatedAt: number }

const knowledge = endpoints.admin.knowledge;

export const adminService = {
  knowledge: {
    list: (params: AdminListParams, signal?: AbortSignal) =>
      request<Page<AdminKnowledgeSummary>>(withQuery(knowledge.list, { ...params }), { signal }),
    get: (id: string, signal?: AbortSignal) => request<AdminKnowledge>(knowledge.item(id), { signal }),
    create: (fields: KnowledgeFields) => request<AdminKnowledge>(knowledge.list, { method: "POST", body: fields }),
    save: (id: string, body: Version & { fields: KnowledgeFields }) =>
      request<AdminKnowledge>(knowledge.item(id), { method: "PATCH", body }),
    publish: (id: string, body: Version & { fields: KnowledgeFields }) =>
      request<AdminKnowledge>(knowledge.publish(id), { method: "POST", body }),
    unpublish: (id: string, body: Version) => request<AdminKnowledge>(knowledge.unpublish(id), { method: "POST", body }),
    discardDraft: (id: string, body: Version) => request<AdminKnowledge>(knowledge.draft(id), { method: "DELETE", body }),
    remove: (id: string, body: Version) => request<void>(knowledge.item(id), { method: "DELETE", body }),
    setFavorite: (id: string, isFavorite: boolean) =>
      request<AdminKnowledge>(knowledge.favorite(id), { method: "PUT", body: { isFavorite } }),
  },
  categories: {
    create: (body: CategoryInput) => request<void>(endpoints.admin.categories.list, { method: "POST", body }),
    update: (id: string, body: CategoryInput) =>
      request<void>(endpoints.admin.categories.item(id), { method: "PATCH", body }),
    remove: (id: string) => request<void>(endpoints.admin.categories.item(id), { method: "DELETE" }),
    reorder: (ids: string[]) => request<void>(endpoints.admin.categories.reorder, { method: "PUT", body: { ids } }),
  },
  tags: {
    create: (body: TagInput) => request<void>(endpoints.admin.tags.list, { method: "POST", body }),
    update: (id: string, body: TagInput) => request<void>(endpoints.admin.tags.item(id), { method: "PATCH", body }),
    remove: (id: string) => request<void>(endpoints.admin.tags.item(id), { method: "DELETE" }),
  },
  search: {
    reindex: (cursor: string | null) =>
      request<ReindexResult>(endpoints.admin.search.reindex, { method: "POST", body: { cursor } }),
  },
};
