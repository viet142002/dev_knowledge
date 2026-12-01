import type { KnowledgeSummary, Page } from "@devspace/shared";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { api } from "../api/client";
import { ErrorNotice } from "../api/ErrorNotice";
import { PlaceholderPage } from "./PlaceholderPage";

export function HomePage() {
  const recent = useQuery({
    queryKey: ["public", "recent"],
    queryFn: () => api<Page<KnowledgeSummary>>("/knowledge?pageSize=5"),
    staleTime: 60_000,
  });

  return (
    <>
      <PlaceholderPage title="DevSpace" message="A developer knowledge library and browser tools." />
      <section className="mt-6 space-y-3">
        <h2 className="text-lg font-semibold">Recent articles</h2>
        <ErrorNotice error={recent.error} onRetry={() => void recent.refetch()} />
        {recent.isPending && <p>Loading…</p>}
        {recent.data?.items.length === 0 && <p>No articles yet.</p>}
        <ul className="space-y-1">
          {recent.data?.items.map((item) => (
            <li key={item.id}>
              <Link to={`/knowledge/${item.slug}`} className="break-words underline">
                {item.title}
              </Link>
            </li>
          ))}
        </ul>
        <Link to="/knowledge" className="inline-block underline">
          All knowledge
        </Link>
      </section>
    </>
  );
}
