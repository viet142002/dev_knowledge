import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { ErrorNotice } from "../../api/ErrorNotice";
import { publicQueries } from "../../api/queries";
import type { ListParams } from "../../api/services/knowledge";
import { formatDate, Pagination } from "../../ui";
import { useCategories } from "./taxonomy";

/** One page of published articles. `params` are the filters sent to the API. */
export function KnowledgeList({ params, emptyText, onPage }: { params: ListParams; emptyText: string; onPage(page: number): void }) {
  const list = useQuery(publicQueries.list(params));
  const categories = useCategories();

  return (
    <div className="space-y-4">
      <ErrorNotice error={list.error} onRetry={() => void list.refetch()} />
      {list.isPending && <p>Loading…</p>}
      {list.data && (
        <>
          {list.data.items.length === 0 && <p>{emptyText}</p>}
          <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
            {list.data.items.map((item) => {
              const category = categories.data?.find(({ id }) => id === item.categoryId);
              return (
                <li key={item.id} className="space-y-1 py-3">
                  <Link to={`/knowledge/${item.slug}`} className="font-medium break-words underline">
                    {item.title}
                  </Link>
                  {item.summary && <p className="text-sm break-words">{item.summary}</p>}
                  <p className="flex flex-wrap gap-x-3 text-sm text-neutral-600 dark:text-neutral-400">
                    <span>{item.type}</span>
                    {item.language && <span>{item.language}</span>}
                    {category && (
                      <Link to={`/knowledge?category=${category.slug}`} className="underline">
                        {category.name}
                      </Link>
                    )}
                    {item.tags.map((tag) => (
                      <Link key={tag.id} to={`/knowledge?tag=${tag.slug}`} className="underline">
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
