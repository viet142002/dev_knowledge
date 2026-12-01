import { KNOWLEDGE_STATUSES, type AdminKnowledgeSummary, type Page } from "@devspace/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { api } from "../../api/client";
import { ErrorNotice } from "../../api/ErrorNotice";
import { BUTTON, INPUT } from "../../ui";

const STATUS_LABEL = { draft: "Draft", published: "Published" };
const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

/** The filters in the URL, with anything the API would reject dropped. */
function readFilters(params: URLSearchParams) {
  const status = KNOWLEDGE_STATUSES.find((value) => value === params.get("status"));
  const q = (params.get("q") ?? "").slice(0, 200);
  const page = Number(params.get("page") ?? 1);
  return { status, q, page: Number.isSafeInteger(page) && page >= 1 ? page : 1 };
}

export function ArticleListPage() {
  const [params, setParams] = useSearchParams();
  const { status, q, page } = readFilters(params);
  const search = new URLSearchParams({
    ...(status && { status }),
    ...(q && { q }),
    page: String(page),
  }).toString();

  const queryClient = useQueryClient();
  const list = useQuery({
    queryKey: ["admin", "list", search],
    queryFn: () => api<Page<AdminKnowledgeSummary>>(`/admin/knowledge?${search}`),
  });
  const favorite = useMutation({
    mutationFn: ({ id, isFavorite }: AdminKnowledgeSummary) =>
      api(`/admin/knowledge/${id}/favorite`, { method: "PUT", body: { isFavorite: !isFavorite } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "list"] }),
  });

  /** Changing a filter goes back to the first page. */
  const filter = (next: { status?: string; q?: string; page?: number }) => {
    const merged = { status, q, page: 1, ...next };
    setParams({
      ...(merged.status && { status: merged.status }),
      ...(merged.q && { q: merged.q }),
      ...(merged.page > 1 && { page: String(merged.page) }),
    });
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    filter({ q: String(new FormData(event.currentTarget).get("q") ?? "").trim() });
  };
  const pages = list.data ? Math.max(1, Math.ceil(list.data.total / list.data.pageSize)) : 1;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Articles</h1>
        <Link to="/admin/knowledge/new" className={BUTTON}>
          New article
        </Link>
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="text-sm font-medium">
          Status
          <select value={status ?? ""} onChange={(event) => filter({ status: event.target.value })} className={INPUT}>
            <option value="">All</option>
            {KNOWLEDGE_STATUSES.map((value) => (
              <option key={value} value={value}>
                {STATUS_LABEL[value]}
              </option>
            ))}
          </select>
        </label>
        {/* The key resets the box when the URL changes, e.g. with Back. */}
        <form key={q} role="search" onSubmit={submit} className="flex min-w-0 flex-1 items-end gap-2">
          <label className="min-w-0 flex-1 text-sm font-medium">
            Search titles
            <input type="search" name="q" defaultValue={q} maxLength={200} className={INPUT} />
          </label>
          <button type="submit" className={BUTTON}>
            Search
          </button>
        </form>
      </div>
      <div className="mt-4 space-y-4">
        <ErrorNotice error={list.error} onRetry={() => void list.refetch()} />
        <ErrorNotice error={favorite.error} />
        {list.isPending && <p>Loading…</p>}
        {list.data && (
          <>
            {list.data.items.length === 0 && <p>No articles found.</p>}
            <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {list.data.items.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link to={`/admin/knowledge/${item.id}`} className="font-medium break-words underline">
                      {item.title}
                    </Link>
                    <p className="flex flex-wrap gap-x-3 text-sm text-neutral-600 dark:text-neutral-400">
                      <span>{item.type}</span>
                      <span>{STATUS_LABEL[item.status]}</span>
                      {item.hasDraft && <span>Unpublished changes</span>}
                      <span>{dateFormat.format(item.updatedAt)}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Favorite ${item.title}`}
                    aria-pressed={item.isFavorite}
                    disabled={favorite.isPending}
                    onClick={() => favorite.mutate(item)}
                    className={BUTTON}
                  >
                    <span aria-hidden="true">{item.isFavorite ? "★" : "☆"}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex items-center gap-3">
              <button type="button" disabled={page <= 1} onClick={() => filter({ page: page - 1 })} className={BUTTON}>
                Previous
              </button>
              <p className="text-sm">
                Page {list.data.page} of {pages}
              </p>
              <button type="button" disabled={page >= pages} onClick={() => filter({ page: page + 1 })} className={BUTTON}>
                Next
              </button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
