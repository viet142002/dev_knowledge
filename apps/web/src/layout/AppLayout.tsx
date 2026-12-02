import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, Outlet, ScrollRestoration } from "react-router";
import { AuthProvider } from "../modules/auth/AuthProvider";
import { Breadcrumbs, useCrumbs } from "./Breadcrumbs";
import { MobileNav } from "./MobileNav";
import { NavLinks } from "./NavLinks";
import { PageHeaderContext, type PageHeader } from "./pageHeader";

// Loaded the first time it opens: cmdk stays out of the bundle every visitor downloads.
const CommandPalette = lazy(() =>
  import("../modules/search/CommandPalette").then((m) => ({ default: m.CommandPalette })),
);
const SHORTCUT = /Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘K" : "Ctrl K";

export function AppLayout() {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteLoaded, setPaletteLoaded] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const openPalette = () => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setPaletteLoaded(true);
    setPaletteOpen(true);
  };
  const closePalette = () => {
    setPaletteOpen(false);
    opener.current?.focus();
  };
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey || event.key.toLowerCase() !== "k") return;
      // Also stops the browser's own Ctrl+K (focus the address bar's search) from taking it.
      event.preventDefault();
      if (paletteOpen) closePalette();
      else openPalette();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [paletteOpen]);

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
          <button
            type="button"
            aria-label="Open search"
            onClick={openPalette}
            className="ml-auto flex items-center gap-2 rounded border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
          >
            <Search aria-hidden="true" size={16} />
            <span aria-hidden="true" className="hidden sm:inline">Search</span>
            <kbd aria-hidden="true" className="hidden text-xs text-neutral-600 sm:inline dark:text-neutral-400">{SHORTCUT}</kbd>
          </button>
        </header>
        {paletteLoaded && (
          <Suspense fallback={null}>
            <CommandPalette open={paletteOpen} onClose={closePalette} />
          </Suspense>
        )}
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
