import type { AdminKnowledge } from "@devspace/shared";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import { api, ApiError } from "../../../api/client";
import { ErrorNotice } from "../../../api/ErrorNotice";
import { useCategories, useTags } from "../../knowledge/taxonomy";
import { Editor } from "./Editor";

/** Loads what the editor needs, for both a new article and an existing one. */
export function EditorPage() {
  const { id } = useParams();
  // The editor takes this once; a fresh copy is read every time an article is opened.
  const item = useQuery({
    queryKey: ["admin", "item", id],
    queryFn: () => api<AdminKnowledge>(`/admin/knowledge/${encodeURIComponent(id!)}`),
    enabled: id !== undefined,
    gcTime: 0,
    staleTime: Infinity,
    refetchOnReconnect: false,
  });
  const categories = useCategories();
  const tags = useTags();

  // Decided by data, not by errors: a failed refetch must never take the open editor away.
  if ((id === undefined || item.data) && categories.data && tags.data) {
    return <Editor key={id ?? "new"} initial={item.data ?? null} />;
  }
  if (item.error instanceof ApiError && item.error.status === 404) {
    return (
      <>
        <h1 className="text-2xl font-semibold">Article not found</h1>
        <Link to="/admin/knowledge" className="mt-4 inline-block underline">
          Back to articles
        </Link>
      </>
    );
  }
  const failed = [item, categories, tags].filter((query) => query.isError);
  if (failed.length === 0) return <p>Loading…</p>;
  return <ErrorNotice error={failed[0]!.error} onRetry={() => failed.forEach((query) => void query.refetch())} />;
}
