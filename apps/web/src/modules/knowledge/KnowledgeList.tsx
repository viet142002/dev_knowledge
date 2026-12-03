import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { ErrorNotice } from "../../api/ErrorNotice";
import { publicQueries } from "../../api/queries";
import type { ListParams } from "../../api/services/knowledge";
import { CHIP, CHIP_LINK, displayName, formatDate, Loading, Pagination } from "../../ui";
import { useCategories } from "./taxonomy";

/** One page of published articles. `params` are the filters sent to the API. */
export function KnowledgeList({ params, emptyText, onPage }: { params: ListParams; emptyText: string; onPage(page: number): void }) {
  const list = useQuery({ ...publicQueries.list(params), placeholderData: keepPreviousData });
  const categories = useCategories();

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
          <ul className="divide-y divide-line">
            {list.data.items.map((item) => {
              const category = categories.data?.find(({ id }) => id === item.categoryId);
              return (
                <li key={item.id} className="space-y-1 py-3">
                  <Link to={`/knowledge/${item.slug}`} className="font-medium break-words hover:text-accent">
                    {item.title}
                  </Link>
                  {item.summary && <p className="text-sm break-words">{item.summary}</p>}
                  <p className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted">
                    <span className={CHIP}>{displayName(item.type)}</span>
                    {item.language && <span className={CHIP}>{displayName(item.language)}</span>}
                    {category && (
                      <Link to={`/knowledge?category=${category.slug}`} className={CHIP_LINK}>
                        {category.name}
                      </Link>
                    )}
                    {item.tags.map((tag) => (
                      <Link key={tag.id} to={`/knowledge?tag=${tag.slug}`} className={CHIP_LINK}>
                        {tag.name}
                      </Link>
                    ))}
                    <span>{formatDate(item.publishedAt)}</span>
                  </p>
                </li>
              );
            })}
          </ul>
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
