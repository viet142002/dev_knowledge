import { queryOptions } from "@tanstack/react-query";
import { keys } from "./queryKeys";
import { adminService, type AdminListParams } from "./services/admin";
import { knowledgeService, type ListParams } from "./services/knowledge";
import { taxonomyService } from "./services/taxonomy";

const FRESH_MS = 60_000;

export const publicQueries = {
  // No cache option: the browser may reuse the response for the 60 s the API allows.
  list: (params: ListParams) =>
    queryOptions({
      queryKey: keys.public.list(params),
      queryFn: ({ signal }) => knowledgeService.list(params, signal),
      staleTime: FRESH_MS,
    }),
  item: (slug: string) =>
    queryOptions({
      queryKey: keys.public.item(slug),
      queryFn: ({ signal }) => knowledgeService.item(slug, signal),
      staleTime: FRESH_MS,
    }),
};

export const taxonomyQueries = {
  categories: () =>
    queryOptions({
      queryKey: keys.taxonomy.categories(),
      queryFn: ({ signal }) => taxonomyService.categories(signal),
      staleTime: FRESH_MS,
    }),
  tags: () =>
    queryOptions({
      queryKey: keys.taxonomy.tags(),
      queryFn: ({ signal }) => taxonomyService.tags(signal),
      staleTime: FRESH_MS,
    }),
};

export const adminQueries = {
  list: (params: AdminListParams) =>
    queryOptions({
      queryKey: keys.admin.list(params),
      queryFn: ({ signal }) => adminService.knowledge.list(params, signal),
    }),
  // The editor takes this once; a fresh copy is read every time an article is opened.
  item: (id: string) =>
    queryOptions({
      queryKey: keys.admin.item(id),
      queryFn: ({ signal }) => adminService.knowledge.get(id, signal),
      gcTime: 0,
      staleTime: Infinity,
      refetchOnReconnect: false,
    }),
};
