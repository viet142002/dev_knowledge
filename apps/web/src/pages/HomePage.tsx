import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { ErrorNotice } from "../api/ErrorNotice";
import { publicQueries } from "../api/queries";
import { BUTTON, BUTTON_PRIMARY, Loading } from "../ui";

export function HomePage() {
  const recent = useQuery(publicQueries.list({ pageSize: 5 }));

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">DevSpace</h1>
      <p className="mt-2 text-muted">A personal library of developer knowledge.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link to="/knowledge" className={BUTTON_PRIMARY}>
          All knowledge
        </Link>
        <Link to="/about" className={BUTTON}>
          About DevSpace
        </Link>
      </div>
      <section className="mt-10 space-y-3">
        <h2 className="text-lg font-semibold">Recent articles</h2>
        <ErrorNotice error={recent.error} onRetry={() => void recent.refetch()} />
        {recent.isPending && <Loading />}
        {recent.data?.items.length === 0 && <p className="text-muted">No articles yet.</p>}
        {recent.data && (
          <ul className="divide-y divide-line">
            {recent.data.items.map((item) => (
              <li key={item.id} className="py-3 break-words">
                <Link to={`/knowledge/${item.slug}`} className="font-medium hover:text-accent">
                  {item.title}
                </Link>
                {item.summary && <p className="mt-1 text-sm text-muted">{item.summary}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
