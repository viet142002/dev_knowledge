export const KNOWLEDGE_TYPES = ["hook", "snippet", "tip", "trick", "note", "reference"] as const;
export type KnowledgeType = (typeof KNOWLEDGE_TYPES)[number];

export const KNOWLEDGE_STATUSES = ["draft", "published"] as const;
export type KnowledgeStatus = (typeof KNOWLEDGE_STATUSES)[number];

export const PROGRAMMING_LANGUAGES = [
  "typescript", "javascript", "tsx", "jsx", "html", "css", "json", "bash", "sql", "python",
  "java", "kotlin", "swift", "dart", "go", "rust", "csharp", "yaml", "xml", "markdown",
] as const;
export type ProgrammingLanguage = (typeof PROGRAMMING_LANGUAGES)[number];

export const MAX_CONTENT_BYTES = 100 * 1024;
export const MAX_CATEGORY_DEPTH = 3;

export interface KnowledgeFields {
  title: string;
  slug: string;
  summary: string;
  type: KnowledgeType;
  contentMarkdown: string;
  language: ProgrammingLanguage | null;
  categoryId: string | null;
  tagIds: string[];
  sourceUrl: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
}
