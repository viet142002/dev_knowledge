import { KNOWLEDGE_TYPES, PROGRAMMING_LANGUAGES, type KnowledgeType, type ProgrammingLanguage } from "@devspace/shared";

export const SORTS = { published: "Newest", updated: "Recently updated", title: "Title" } as const;
type Sort = keyof typeof SORTS;

export interface ListFilters {
  type?: KnowledgeType;
  category?: string;
  tags: string[];
  language?: ProgrammingLanguage;
  sort: Sort;
  page: number;
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const isSlug = (value: string) => value.length <= 200 && SLUG.test(value);
const MAX_TAGS = 10;

/** The filters in the URL, with anything the API would reject dropped. */
export function readFilters(params: URLSearchParams): ListFilters {
  const category = params.get("category") ?? "";
  const page = Number(params.get("page") ?? 1);
  return {
    type: KNOWLEDGE_TYPES.find((value) => value === params.get("type")),
    category: isSlug(category) ? category : undefined,
    tags: [...new Set(params.getAll("tag").filter(isSlug))].slice(0, MAX_TAGS),
    language: PROGRAMMING_LANGUAGES.find((value) => value === params.get("language")),
    sort: (Object.keys(SORTS) as Sort[]).find((value) => value === params.get("sort")) ?? "published",
    page: Number.isSafeInteger(page) && page >= 1 ? page : 1,
  };
}

/** The shortest query string for these filters: defaults are left out. */
export function toParams({ type, category, tags, language, sort, page }: ListFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (type) params.set("type", type);
  if (category) params.set("category", category);
  for (const tag of tags) params.append("tag", tag);
  if (language) params.set("language", language);
  if (sort !== "published") params.set("sort", sort);
  if (page > 1) params.set("page", String(page));
  return params;
}
