import type { ReindexResult } from "@devspace/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import { ErrorNotice } from "../../api/ErrorNotice";
import { adminQueries } from "../../api/queries";
import { adminService, type AdminListParams } from "../../api/services/admin";
import { BUTTON, BUTTON_PRIMARY } from "../../ui";
import { useAuth } from "../auth/AuthProvider";

const useList = (params: AdminListParams) => useQuery(adminQueries.list(params));

/** The server indexes a few articles per request, so keep asking until it has no cursor left. */
async function rebuildIndex(): Promise<number> {
  let indexed = 0;
  let cursor: string | null = null;
  do {
    const batch: ReindexResult = await adminService.search.reindex(cursor);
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
      <h1 className="text-3xl font-semibold tracking-tight">Admin</h1>
      <div className="mt-4 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <p>You are signed in.</p>
          <button type="button" onClick={handleSignOut} className={BUTTON}>
            Sign out
          </button>
        </div>
        {signOutFailed && (
          <p role="alert" className="text-danger">
            Sign out failed. Try again.
          </p>
        )}
        <ErrorNotice error={failed[0]?.error} onRetry={() => failed.forEach((query) => void query.refetch())} />
        <div className="grid grid-cols-2 gap-3">
          {published.data && <p className="enter rounded-lg border border-line p-4 text-lg font-semibold">Published: {published.data.total}</p>}
          {drafts.data && <p className="enter rounded-lg border border-line p-4 text-lg font-semibold">Drafts: {drafts.data.total}</p>}
        </div>
        <Link to="/admin/knowledge/new" className={BUTTON_PRIMARY}>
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
            <ul className="enter mt-2 divide-y divide-line">
              {recent.data.items.map((item) => (
                <li key={item.id} className="py-2">
                  <Link to={`/admin/knowledge/${item.id}`} className="break-words hover:text-accent">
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
