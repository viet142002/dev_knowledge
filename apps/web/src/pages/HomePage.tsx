import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { ErrorNotice } from "../api/ErrorNotice";
import { publicQueries } from "../api/queries";
import { ArticleRow } from "../modules/knowledge/ArticleRow";
import { useCategories } from "../modules/knowledge/taxonomy";
import { BUTTON, BUTTON_PRIMARY, Loading, ROWS } from "../ui";

export function HomePage() {
  const recent = useQuery(publicQueries.list({ pageSize: 5 }));

  // An extra way in: if it does not load, the library link above still works.
  const roots = useCategories().data?.filter((category) => category.parentId === null) ?? [];

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">DevSpace</h1>
      <p className="mt-2 text-muted">A personal library of developer knowledge.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link to="/knowledge" className={BUTTON_PRIMARY}>
          All knowledge
        </Link>
        <Link to="/about" reloadDocument className={BUTTON}>
          About DevSpace
        </Link>
      </div>
      {roots.length > 0 && (
        <section className="mt-10 space-y-3">
          <h2 className="text-lg font-semibold">Categories</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {roots.map((category) => (
              <li key={category.id}>
                <Link to={`/knowledge?category=${category.slug}`} className="flex h-full items-center rounded-lg border border-line p-4 font-medium break-words [overflow-wrap:anywhere] hover:border-accent hover:text-accent">
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="mt-10 space-y-3">
        <h2 className="text-lg font-semibold">Recent articles</h2>
        <ErrorNotice error={recent.error} onRetry={() => void recent.refetch()} />
        {recent.isPending && <Loading />}
        {recent.data?.items.length === 0 && <p className="text-muted">No articles yet.</p>}
        {recent.data && recent.data.items.length > 0 && (
          <ul className={ROWS}>
            {recent.data.items.map((item) => (
              <ArticleRow key={item.id} item={item} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
