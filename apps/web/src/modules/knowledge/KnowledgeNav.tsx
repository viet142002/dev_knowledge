import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { ErrorNotice } from "../../api/ErrorNotice";
import { categoryIcon } from "./categoryIcons";
import { categoryTree, useCategories, useTags } from "./taxonomy";
import { useArticle } from "./useArticle";

const SUMMARY = "cursor-pointer px-3 py-2 font-medium";

export function KnowledgeNav({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname, search } = useLocation();
  const categories = useCategories();
  const tags = useTags();
  const start = useArticle("getting-started");
  const filters = new URLSearchParams(pathname === "/knowledge" ? search : "");

  const item = (key: string, to: string, current: boolean, content: ReactNode, depth = 0) => (
    <li key={key}>
      <Link
        to={to}
        onClick={onNavigate}
        aria-current={current ? "page" : undefined}
        style={{ paddingLeft: `${0.75 + depth * 0.75}rem` }}
        className={`flex items-center gap-2 rounded py-1.5 pr-3 break-words hover:bg-neutral-100 dark:hover:bg-neutral-900 ${
          current ? "bg-neutral-100 font-medium dark:bg-neutral-900" : "text-neutral-600 dark:text-neutral-400"
        }`}
      >
        {content}
      </Link>
    </li>
  );

  return (
    <nav aria-label="Knowledge" className="mt-3 space-y-2 border-t border-neutral-200 pt-3 text-sm dark:border-neutral-800">
      <ul>
        {start.isSuccess &&
          item("start", "/knowledge/getting-started", pathname === "/knowledge/getting-started", "Getting Started")}
        {item("all", "/knowledge", pathname === "/knowledge" && search === "", "All Knowledge")}
        {item("favorites", "/favorites", pathname === "/favorites", "Favorites")}
      </ul>
      <ErrorNotice
        error={categories.error ?? tags.error}
        onRetry={() => void Promise.all([categories.refetch(), tags.refetch()])}
      />
      <details open>
        <summary className={SUMMARY}>Categories</summary>
        <ul>
          {categoryTree(categories.data ?? []).map(({ category, depth }) => {
            const Icon = categoryIcon(category.icon);
            return item(
              category.id,
              `/knowledge?category=${category.slug}`,
              filters.get("category") === category.slug,
              <>
                {Icon && <Icon aria-hidden="true" className="size-4 shrink-0" />}
                {category.name}
              </>,
              depth,
            );
          })}
        </ul>
      </details>
      <details>
        <summary className={SUMMARY}>Tags</summary>
        <ul>
          {tags.data?.map((tag) =>
            item(tag.id, `/knowledge?tag=${tag.slug}`, filters.getAll("tag").includes(tag.slug), tag.name),
          )}
        </ul>
      </details>
    </nav>
  );
}
