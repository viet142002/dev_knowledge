import { Code2, FolderTree, Search } from "lucide-react";
import { useEffect } from "react";
import { Link, ScrollRestoration } from "react-router";
import { ThemeButton } from "../layout/ThemeButton";
import { BUTTON_PRIMARY, SHORTCUT } from "../ui";

const FEATURES = [
  {
    Icon: Search,
    title: "Search everything",
    text: `Full-text search across articles, plus a command palette (${SHORTCUT}) inside the app.`,
  },
  {
    Icon: Code2,
    title: "Readable code",
    text: "Syntax-highlighted code blocks, one-click copy, and a table of contents.",
  },
  {
    Icon: FolderTree,
    title: "Organised",
    text: "Browse by category, tag, type and language, in a light or dark theme.",
  },
];

/** Static and outside AppLayout: it needs no API, session or navigation. */
export function AboutPage() {
  useEffect(() => {
    document.title = "About · DevSpace";
  }, []);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-30 focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-on-accent"
      >
        Skip to content
      </a>
      <header className="border-b border-line">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4">
          <Link to="/" className="font-semibold">
            DevSpace
          </Link>
          <Link to="/knowledge" className="ml-auto py-2 text-sm text-muted hover:text-fg">
            Browse knowledge
          </Link>
          <ThemeButton />
        </div>
      </header>
      <main id="content" tabIndex={-1} className="mx-auto w-full max-w-5xl flex-1 px-4">
        <section className="enter py-16 text-center sm:py-24">
          <h1 className="mx-auto max-w-2xl text-3xl font-semibold tracking-tight text-balance sm:text-5xl">
            A developer's knowledge, easy to find again
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-lg text-muted">
            A personal library of hooks, snippets, tips and references, written down once and open to anyone.
          </p>
          <Link to="/knowledge" className={`${BUTTON_PRIMARY} mt-8 px-5 py-3`}>
            Browse knowledge
          </Link>
        </section>
        <ul className="enter grid gap-8 border-t border-line py-12 sm:grid-cols-3" style={{ animationDelay: "120ms" }}>
          {FEATURES.map(({ Icon, title, text }) => (
            <li key={title}>
              <Icon aria-hidden="true" size={24} className="text-accent" />
              <h2 className="mt-3 font-semibold">{title}</h2>
              <p className="mt-1 text-sm leading-6 text-muted">{text}</p>
            </li>
          ))}
        </ul>
      </main>
      <footer className="border-t border-line px-4 py-6 text-center text-sm text-muted">
        Written and maintained by one developer. Anyone can read.
      </footer>
      <ScrollRestoration />
    </div>
  );
}
