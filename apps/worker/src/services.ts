import { categoryUseCases, tagUseCases } from "@devspace/core";
import { categoryRepository, tagRepository } from "./repos/taxonomy";

export function services(env: Env) {
  const newId = () => crypto.randomUUID();
  return {
    categories: categoryUseCases({ categories: categoryRepository(env.DB), newId }),
    tags: tagUseCases({ tags: tagRepository(env.DB), newId }),
  };
}
