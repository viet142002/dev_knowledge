import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ErrorNotice } from "../../api/ErrorNotice";
import { publicQueries } from "../../api/queries";
import type { ListParams } from "../../api/services/knowledge";
import { Loading, Pagination, ROWS } from "../../ui";
import { ArticleRow } from "./ArticleRow";

/** One page of published articles. `params` are the filters sent to the API. */
export function KnowledgeList({ params, emptyText, onPage }: { params: ListParams; emptyText: string; onPage(page: number): void }) {
  const list = useQuery({ ...publicQueries.list(params), placeholderData: keepPreviousData });

  return (
    <div className={`space-y-4 ${list.isPlaceholderData ? "opacity-60" : ""}`} aria-busy={list.isPlaceholderData}>
      <ErrorNotice error={list.error} onRetry={() => void list.refetch()} />
      {list.isPending && <Loading />}
      {list.data && (
        <>
          {list.data.items.length === 0 && <p>{emptyText}</p>}
          {list.data.total > 0 && (
            <p className="text-sm text-muted">
              {list.data.total} {list.data.total === 1 ? "article" : "articles"}
            </p>
          )}
          {list.data.items.length > 0 && <ul className={ROWS}>
            {list.data.items.map((item) => (
              <ArticleRow key={item.id} item={item} />
            ))}
          </ul>}
          <Pagination
            page={list.data.page}
            pages={Math.max(1, Math.ceil(list.data.total / list.data.pageSize))}
            onChange={onPage}
          />
        </>
      )}
    </div>
  );
}
