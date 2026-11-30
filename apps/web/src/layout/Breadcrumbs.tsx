import { Link, useMatches } from "react-router";
import type { RouteHandle } from "../routes";

interface Crumb {
  title: string;
  pathname: string;
}

export function useCrumbs(): Crumb[] {
  return useMatches().flatMap(({ handle, pathname }) => {
    const title = (handle as RouteHandle | undefined)?.title;
    return title ? [{ title, pathname }] : [];
  });
}

export function Breadcrumbs({ crumbs }: { crumbs: Crumb[] }) {
  if (crumbs.length === 0) return null;
  return (
    <nav aria-label="Breadcrumb" className="mb-4 text-sm text-neutral-600 dark:text-neutral-400">
      <ol className="flex flex-wrap gap-2">
        <li>
          <Link to="/" className="hover:underline">
            Home
          </Link>
        </li>
        {crumbs.map(({ title, pathname }, index) => (
          <li key={pathname} className="flex gap-2">
            <span aria-hidden="true">/</span>
            {index === crumbs.length - 1 ? (
              <span aria-current="page">{title}</span>
            ) : (
              <Link to={pathname} className="hover:underline">
                {title}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
