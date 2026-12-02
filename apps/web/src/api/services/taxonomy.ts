import type { CategoryDto, TagDto } from "@devspace/shared";
import { endpoints } from "../endpoints";
import { request } from "../httpClient";

// These public lists are browser-cached for 60 s; "reload" goes past the cache and refreshes it,
// so something just added or removed shows at once.
export const taxonomyService = {
  categories: (signal?: AbortSignal) => request<CategoryDto[]>(endpoints.categories, { cache: "reload", signal }),
  tags: (signal?: AbortSignal) => request<TagDto[]>(endpoints.tags, { cache: "reload", signal }),
};
