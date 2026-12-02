import type { KnowledgeSummary, KnowledgeType, Page, ProgrammingLanguage, PublicKnowledge } from "@devspace/shared";
import { endpoints, withQuery } from "../endpoints";
import { request } from "../httpClient";

export interface ListParams {
  q?: string;
  type?: KnowledgeType;
  category?: string;
  tags?: string[];
  language?: ProgrammingLanguage;
  favorite?: boolean;
  sort?: "published" | "updated" | "title";
  page?: number;
  pageSize?: number;
}

export const knowledgeService = {
  list: ({ tags, ...rest }: ListParams, signal?: AbortSignal) =>
    request<Page<KnowledgeSummary>>(withQuery(endpoints.knowledge.list, { ...rest, tag: tags }), { signal }),
  item: (slug: string, signal?: AbortSignal) => request<PublicKnowledge>(endpoints.knowledge.item(slug), { signal }),
};
