import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import type { Heading } from "../markdown/Markdown";

/** One look per depth: the article's top headings, their children, and the rest. */
const DEPTH = ["font-medium text-fg", "text-muted", "text-xs text-muted"];

/** The last heading that has scrolled up to just under the sticky header. */
function useActiveHeading(headings: Heading[]) {
  const [active, setActive] = useState<string>();
  useEffect(() => {
    const update = () => {
      // A short last section never reaches the top, so the end of the page counts as reading it.
      const atEnd = scrollY > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
      const passed = atEnd
        ? headings
        : headings.filter(({ id }) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= 96);
      setActive((passed.at(-1) ?? headings[0])?.id);
    };
    update();
    addEventListener("scroll", update, { passive: true });
    return () => removeEventListener("scroll", update);
  }, [headings]);
  return active;
}

export function TableOfContents({ headings }: { headings: Heading[] }) {
  // Open where it sits in its own column; collapsed above the text elsewhere.
  const [open] = useState(() => matchMedia("(min-width: 80rem)").matches);
  const active = useActiveHeading(headings);
  const box = useRef<HTMLElement>(null);
  // A long list scrolls by itself; scrollIntoView would also disturb the page's own scrolling.
  useEffect(() => {
    const link = box.current?.querySelector("[aria-current]");
    if (!link) return;
    const outer = box.current!.getBoundingClientRect();
    const inner = link.getBoundingClientRect();
    box.current!.scrollTop += Math.min(0, inner.top - outer.top) + Math.max(0, inner.bottom - outer.bottom);
  }, [active]);

  if (headings.length < 2) return null;
  const top = Math.min(...headings.map(({ level }) => level));

  return (
    <nav ref={box} aria-label="On this page" className="text-sm xl:max-h-[calc(100dvh-5.5rem)] xl:overflow-y-auto">
      <details open={open}>
        <summary className="cursor-pointer font-medium">On this page</summary>
        <ul className="mt-2">
          {headings.map(({ id, text, level }) => (
            <li key={id}>
              <Link
                to={{ hash: id }}
                aria-current={id === active ? "location" : undefined}
                style={{ paddingLeft: `${0.75 + (level - top) * 0.75}rem` }}
                className={`block border-l-2 py-1 wrap-break-word hover:text-accent ${DEPTH[Math.min(level - top, 2)]} ${
                  id === active ? "border-accent !text-accent" : "border-line"
                }`}
              >
                {text}
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </nav>
  );
}
