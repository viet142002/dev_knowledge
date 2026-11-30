import type { Category } from "./category";
import type { KnowledgeState } from "./knowledge";

export interface Tag {
  id: string;
  name: string;
  slug: string;
}

export interface KnowledgeRepository {
  get(id: string): Promise<KnowledgeState | null>;
  /** True when another item, or another item's draft, holds the slug. */
  isSlugTaken(slug: string, exceptId: string | null): Promise<boolean>;
  insert(state: KnowledgeState): Promise<void>;
  /** Atomic: writes only while the stored version is still expectedUpdatedAt, otherwise throws "conflict". */
  update(next: KnowledgeState, expectedUpdatedAt: number): Promise<void>;
  delete(id: string, expectedUpdatedAt: number): Promise<void>;
  setFavorite(id: string, isFavorite: boolean): Promise<void>;
}

export interface CategoryRepository {
  list(): Promise<Category[]>;
  insert(category: Category): Promise<void>;
  update(category: Category): Promise<void>;
  delete(id: string): Promise<void>;
  usage(id: string): Promise<{ childCount: number; itemCount: number; draftCount: number }>;
  /** Sets each sortOrder to the category's position in ids. */
  reorder(ids: string[]): Promise<void>;
}

export interface TagRepository {
  list(): Promise<Tag[]>;
  insert(tag: Tag): Promise<void>;
  update(tag: Tag): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface Repositories {
  knowledge: KnowledgeRepository;
  categories: CategoryRepository;
  tags: TagRepository;
}

export interface Deps extends Repositories {
  now(): number;
  newId(): string;
}
