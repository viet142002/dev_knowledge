import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, Outlet, ScrollRestoration } from "react-router";
import { AuthProvider } from "../modules/auth/AuthProvider";
import { Breadcrumbs, useCrumbs } from "./Breadcrumbs";
import { MobileNav } from "./MobileNav";
import { NavLinks } from "./NavLinks";
import { PageHeaderContext, type PageHeader } from "./pageHeader";

export function AppLayout() {
  // "always": an offline request must fail with a message, not wait silently for the network.
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: false, networkMode: "always", refetchOnWindowFocus: false },
          mutations: { networkMode: "always" },
        },
      }),
  );
  // A page that knows more than its route (an article) replaces the breadcrumb and title.
  const [header, setHeader] = useState<PageHeader | null>(null);
  const routeCrumbs = useCrumbs();
  const crumbs = header?.crumbs ?? routeCrumbs;
  const title = header?.documentTitle ?? crumbs.at(-1)?.title;
  useEffect(() => {
    document.title = title ? `${title} · DevSpace` : "DevSpace";
  }, [title]);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:rounded focus:bg-neutral-900 focus:px-3 focus:py-2 focus:text-white dark:focus:bg-neutral-100 dark:focus:text-neutral-900"
        >
          Skip to content
        </a>
        <header className="flex h-14 items-center gap-3 border-b border-neutral-200 px-4 dark:border-neutral-800">
          <MobileNav />
          <Link to="/" className="font-semibold">
            DevSpace
          </Link>
        </header>
        <div className="flex">
          <aside className="hidden w-56 shrink-0 border-r border-neutral-200 p-3 md:block md:min-h-[calc(100dvh-3.5rem)] dark:border-neutral-800">
            <NavLinks />
          </aside>
          <main id="content" tabIndex={-1} className="min-w-0 flex-1 px-4 py-6 md:px-8">
            <div className="mx-auto max-w-3xl xl:has-[[data-wide]]:max-w-5xl">
              <Breadcrumbs crumbs={crumbs} />
              <PageHeaderContext value={setHeader}>
                <Outlet />
              </PageHeaderContext>
            </div>
          </main>
        </div>
        <ScrollRestoration />
      </AuthProvider>
    </QueryClientProvider>
  );
}
