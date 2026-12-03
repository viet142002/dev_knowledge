import { KNOWLEDGE_STATUSES, type AdminKnowledgeSummary } from "@devspace/shared";
import { Star } from "lucide-react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { ErrorNotice } from "../../api/ErrorNotice";
import { adminQueries } from "../../api/queries";
import { keys } from "../../api/queryKeys";
import { adminService } from "../../api/services/admin";
import { BUTTON, BUTTON_PRIMARY, CHIP, CHIP_ATTENTION, displayName, formatDate, INPUT, Loading, Pagination, ROWS, SELECT } from "../../ui";

const STATUS_LABEL = { draft: "Draft", published: "Published" };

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
  const queryClient = useQueryClient();
  const list = useQuery({
    ...adminQueries.list({ status, q: q || undefined, page }),
    placeholderData: keepPreviousData,
  });
  const favorite = useMutation({
    mutationFn: ({ id, isFavorite }: AdminKnowledgeSummary) => adminService.knowledge.setFavorite(id, !isFavorite),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.admin.lists() }),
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
        <h1 className="text-3xl font-semibold tracking-tight">Articles</h1>
        <Link to="/admin/knowledge/new" className={BUTTON_PRIMARY}>
          New article
        </Link>
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="text-sm font-medium">
          Status
          <select value={status ?? ""} onChange={(event) => filter({ status: event.target.value })} className={SELECT}>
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
      <div className={`mt-4 space-y-4 ${list.isPlaceholderData ? "opacity-60" : ""}`} aria-busy={list.isPlaceholderData}>
        <ErrorNotice error={list.error} onRetry={() => void list.refetch()} />
        <ErrorNotice error={favorite.error} />
        {list.isPending && <Loading />}
        {list.data && (
          <>
            {list.data.items.length === 0 && <p>No articles found.</p>}
            <ul className={list.data.items.length > 0 ? ROWS : undefined}>
              {list.data.items.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link to={`/admin/knowledge/${item.id}`} className="font-medium break-words hover:text-accent">
                      {item.title}
                    </Link>
                    <p className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted">
                      <span className={CHIP}>{displayName(item.type)}</span>
                      <span className={item.status === "draft" ? CHIP_ATTENTION : CHIP}>{STATUS_LABEL[item.status]}</span>
                      {item.hasDraft && <span className={CHIP_ATTENTION}>Unpublished changes</span>}
                      <span>{formatDate(item.updatedAt)}</span>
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
                    <Star aria-hidden="true" size={16} className={item.isFavorite ? "fill-current text-accent" : ""} />
                  </button>
                </li>
              ))}
            </ul>
            <Pagination page={list.data.page} pages={pages} onChange={(next) => filter({ page: next })} />
          </>
        )}
      </div>
    </>
  );
}
