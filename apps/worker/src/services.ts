import { categoryUseCases, knowledgeUseCases, tagUseCases, type Repositories } from "@devspace/core";
import { knowledgeRepository } from "./repos/knowledge";
import { categoryRepository, tagRepository } from "./repos/taxonomy";

export const repositories = (db: D1Database): Repositories => ({
  knowledge: knowledgeRepository(db),
  categories: categoryRepository(db),
  tags: tagRepository(db),
});

export function services(env: Env) {
  const deps = { ...repositories(env.DB), now: () => Date.now(), newId: () => crypto.randomUUID() };
  return {
    knowledge: knowledgeUseCases(deps),
    categories: categoryUseCases(deps),
    tags: tagUseCases(deps),
  };
}
