import type { ReindexResult } from "@devspace/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import { ErrorNotice } from "../../api/ErrorNotice";
import { adminQueries } from "../../api/queries";
import type { AdminListParams } from "../../api/services/admin";
import { BUTTON } from "../../ui";
import { useAuth } from "../auth/AuthProvider";

const useList = (params: AdminListParams) => useQuery(adminQueries.list(params));

/** The server indexes a few articles per request, so keep asking until it has no cursor left. */
async function rebuildIndex(): Promise<number> {
  let indexed = 0;
  let cursor: string | null = null;
  do {
    const batch: ReindexResult = await api("/admin/search/reindex", { method: "POST", body: { cursor } });
    indexed += batch.indexed;
    cursor = batch.cursor;
  } while (cursor !== null);
  return indexed;
}

export function AdminPage() {
  const rebuild = useMutation({ mutationFn: rebuildIndex });
  const { signOut } = useAuth();
  const [signOutFailed, setSignOutFailed] = useState(false);
  const handleSignOut = async () => {
    setSignOutFailed(false);
    setSignOutFailed(!(await signOut()));
  };
  const published = useList({ status: "published", pageSize: 1 });
  const drafts = useList({ status: "draft", pageSize: 1 });
  const recent = useList({ pageSize: 5 });
  const failed = [published, drafts, recent].filter((query) => query.isError);

  return (
    <>
      <h1 className="text-2xl font-semibold">Admin</h1>
      <div className="mt-4 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <p>You are signed in.</p>
          <button type="button" onClick={handleSignOut} className={BUTTON}>
            Sign out
          </button>
        </div>
        {signOutFailed && (
          <p role="alert" className="text-red-700 dark:text-red-400">
            Sign out failed. Try again.
          </p>
        )}
        <ErrorNotice error={failed[0]?.error} onRetry={() => failed.forEach((query) => void query.refetch())} />
        {published.data && <p>Published: {published.data.total}</p>}
        {drafts.data && <p>Drafts: {drafts.data.total}</p>}
        <Link to="/admin/knowledge/new" className={BUTTON}>
          New article
        </Link>
        <div className="space-y-2">
          <button type="button" onClick={() => rebuild.mutate()} disabled={rebuild.isPending} className={BUTTON}>
            {rebuild.isPending ? "Rebuilding…" : "Rebuild search index"}
          </button>
          {rebuild.isSuccess && <p role="status">Search index rebuilt: {rebuild.data} {rebuild.data === 1 ? "article" : "articles"}</p>}
          <ErrorNotice error={rebuild.error} onRetry={() => rebuild.mutate()} />
        </div>
        {recent.data && recent.data.items.length > 0 && (
          <section>
            <h2 className="text-lg font-semibold">Recently updated</h2>
            <ul className="mt-2 space-y-1">
              {recent.data.items.map((item) => (
                <li key={item.id}>
                  <Link to={`/admin/knowledge/${item.id}`} className="underline">
                    {item.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
