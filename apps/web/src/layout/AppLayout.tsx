import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PanelLeftClose, PanelLeftOpen, Search } from "lucide-react";
import { Component, lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Link, Outlet, ScrollRestoration, useLocation } from "react-router";
import { AuthProvider } from "../modules/auth/AuthProvider";
import { SHORTCUT } from "../ui";
import { Breadcrumbs, useCrumbs } from "./Breadcrumbs";
import { MobileNav } from "./MobileNav";
import { NavLinks } from "./NavLinks";
import { PageHeaderContext, type PageHeader } from "./pageHeader";
import { ThemeButton } from "./ThemeButton";
import { ToastProvider } from "./Toast";
import { usePanel } from "./usePanel";

// Loaded the first time it opens: cmdk stays out of the bundle every visitor downloads.
const loadPalette = () =>
  lazy(() => import("../modules/search/CommandPalette").then((m) => ({ default: m.CommandPalette })));
let CommandPalette = loadPalette();

/**
 * A chunk that no longer downloads (a deploy replaced it, the network dropped) must not reach the
 * route's error screen, which would throw away an open editor.
 */
class PaletteBoundary extends Component<{ onFailure(): void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    // A lazy component remembers a failed download, so it takes a new one to try again.
    CommandPalette = loadPalette();
    this.props.onFailure();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function AppLayout() {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteFailed, setPaletteFailed] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  // Some browsers do not focus a button when it is clicked, so the caller names the opener.
  const openPalette = (from: Element | null) => {
    opener.current = from instanceof HTMLElement ? from : null;
    setPaletteFailed(false);
    setPaletteOpen(true);
  };
  const closePalette = () => setPaletteOpen(false);
  // After the dialog is gone: while it is open, everything outside it cannot take focus.
  useEffect(() => {
    if (!paletteOpen) opener.current?.focus();
  }, [paletteOpen]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey || event.key.toLowerCase() !== "k") return;
      // Held down, typed during IME composition, or already used by a field (CodeMirror on a Mac).
      if (event.repeat || event.isComposing || event.defaultPrevented) return;
      // Also stops the browser's own Ctrl+K (focus the address bar's search) from taking it.
      event.preventDefault();
      if (paletteOpen) closePalette();
      else openPalette(document.activeElement);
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
  const { pathname } = useLocation();
  const [sidebarHidden, toggleSidebar] = usePanel("devspace:sidebar-hidden", "[", "(min-width: 48rem)");
  const SidebarIcon = sidebarHidden ? PanelLeftOpen : PanelLeftClose;
  const content = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    content.current?.animate?.([{ opacity: 0, translate: "0 8px" }, { opacity: 1, translate: "0 0" }], { duration: 200, easing: "ease-out" });
  }, [pathname]);
  useEffect(() => {
    document.title = title ? `${title} · DevSpace` : "DevSpace";
  }, [title]);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-30 focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-on-accent"
        >
          Skip to content
        </a>
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 bg-canvas px-4">
          <MobileNav />
          <button
            type="button"
            aria-label={sidebarHidden ? "Show sidebar" : "Hide sidebar"}
            aria-expanded={!sidebarHidden}
            aria-controls="sidebar"
            title={`${sidebarHidden ? "Show" : "Hide"} sidebar ( [ )`}
            onClick={toggleSidebar}
            className="hidden rounded-md p-1.5 text-muted hover:bg-surface hover:text-fg md:block"
          >
            <SidebarIcon aria-hidden="true" size={18} />
          </button>
          <Link to="/" className="font-semibold">
            DevSpace
          </Link>
          <button
            type="button"
            aria-label="Open search"
            onClick={(event) => openPalette(event.currentTarget)}
            className="ml-auto flex items-center gap-2 rounded-md border border-control px-3 py-1.5 text-sm hover:bg-surface"
          >
            <Search aria-hidden="true" size={16} />
            <span aria-hidden="true" className="hidden sm:inline">Search</span>
            <kbd aria-hidden="true" className="hidden text-xs text-muted sm:inline">{SHORTCUT}</kbd>
          </button>
          <ThemeButton />
        </header>
        {paletteFailed && (
          <div role="alert" className="flex items-center gap-3 border-b border-line px-4 py-2 text-sm text-danger">
            <p>Search could not be loaded. Check your connection and try again.</p>
            <button type="button" onClick={() => setPaletteFailed(false)} className="underline">
              Dismiss
            </button>
          </div>
        )}
        {/* Mounted only while open, so the box is empty the next time. */}
        {paletteOpen && (
          <PaletteBoundary
            onFailure={() => {
              setPaletteOpen(false);
              setPaletteFailed(true);
            }}
          >
            <Suspense fallback={null}>
              <CommandPalette open onClose={closePalette} />
            </Suspense>
          </PaletteBoundary>
        )}
        <div className="flex">
          <aside
            id="sidebar"
            className={`hidden w-56 shrink-0 overflow-y-auto bg-surface p-3 md:sticky md:top-14 md:h-[calc(100dvh-3.5rem)] md:self-start ${sidebarHidden ? "" : "md:block"}`}
          >
            <NavLinks />
          </aside>
          <main id="content" tabIndex={-1} className="min-w-0 flex-1 px-4 py-6 md:px-8">
            <div ref={content} className="mx-auto max-w-3xl xl:has-[[data-wide]]:max-w-5xl">
              <Breadcrumbs crumbs={crumbs} />
              <PageHeaderContext value={setHeader}>
                <Outlet />
              </PageHeaderContext>
            </div>
          </main>
        </div>
        <ScrollRestoration />
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
