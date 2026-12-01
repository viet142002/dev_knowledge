import type { PublicKnowledge } from "@devspace/shared";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";

export const useArticle = (slug: string) =>
  useQuery({
    queryKey: ["public", "item", slug],
    queryFn: () => api<PublicKnowledge>(`/knowledge/${encodeURIComponent(slug)}`),
    staleTime: 60_000,
  });
