import { useState } from "react";
import { Link } from "react-router";
import type { Heading } from "../markdown/Markdown";

export function TableOfContents({ headings }: { headings: Heading[] }) {
  // Open where it sits in its own column; collapsed above the text elsewhere.
  const [open] = useState(() => matchMedia("(min-width: 80rem)").matches);
  if (headings.length < 2) return null;
  const top = Math.min(...headings.map(({ level }) => level));

  return (
    <nav aria-label="On this page" className="text-sm">
      <details open={open}>
        <summary className="cursor-pointer font-medium">On this page</summary>
        <ul className="mt-2">
          {headings.map(({ id, text, level }) => (
            <li key={id} style={{ paddingLeft: `${(level - top) * 0.75}rem` }}>
              <Link to={{ hash: id }} className="block py-1 break-words text-neutral-600 hover:underline dark:text-neutral-400">
                {text}
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </nav>
  );
}
