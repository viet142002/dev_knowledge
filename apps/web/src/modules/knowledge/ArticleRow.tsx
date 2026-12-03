import type { KnowledgeSummary } from "@devspace/shared";
import { Link } from "react-router";
import { CHIP, CHIP_LINK, displayName, formatDate } from "../../ui";
import { useCategories } from "./taxonomy";

export function ArticleRow({ item }: { item: KnowledgeSummary }) {
  const category = useCategories().data?.find(({ id }) => id === item.categoryId);
  return (
    <li className="space-y-1 py-4 break-words">
      <Link to={`/knowledge/${item.slug}`} className="text-lg font-medium hover:text-accent">
        {item.title}
      </Link>
      {item.summary && <p className="max-w-[68ch] text-sm text-muted">{item.summary}</p>}
      <p className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted">
        <span className={CHIP}>{displayName(item.type)}</span>
        {item.language && <span className={CHIP}>{displayName(item.language)}</span>}
        {category && (
          <Link to={`/knowledge?category=${category.slug}`} className={CHIP_LINK}>
            {category.name}
          </Link>
        )}
        {item.tags.map((tag) => (
          <Link key={tag.id} to={`/knowledge?tag=${tag.slug}`} className={CHIP_LINK}>
            {tag.name}
          </Link>
        ))}
        <span className="font-mono">{formatDate(item.publishedAt)}</span>
      </p>
    </li>
  );
}
