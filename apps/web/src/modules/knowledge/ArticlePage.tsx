import type { CategoryDto, PublicKnowledge } from "@devspace/shared";
import { Link, useParams } from "react-router";
import { ApiError } from "../../api/client";
import { ErrorNotice } from "../../api/ErrorNotice";
import { usePageHeader, type PageHeader } from "../../layout/pageHeader";
import { formatDate } from "../../ui";
import { categoryChain, useCategories } from "./taxonomy";
import { useArticle } from "./useArticle";

const KNOWLEDGE = { title: "Knowledge", to: "/knowledge" };

function headerFor(article: PublicKnowledge, categories: CategoryDto[]): PageHeader {
  const chain = categoryChain(categories, article.categoryId);
  return {
    crumbs: [
      KNOWLEDGE,
      ...chain.map(({ name, slug }) => ({ title: name, to: `/knowledge?category=${slug}` })),
      { title: article.title, to: `/knowledge/${article.slug}` },
    ],
    documentTitle: article.seoTitle ?? article.title,
  };
}

export function ArticlePage() {
  const { slug = "" } = useParams();
  const article = useArticle(slug);
  // Only for the breadcrumb: the article is readable without it.
  const categories = useCategories();
  // Checked before the data: a copy loaded earlier must go once the article is unpublished.
  const missing = article.error instanceof ApiError && article.error.status === 404;

  usePageHeader(
    missing
      ? {
          crumbs: [KNOWLEDGE, { title: "Article not found", to: `/knowledge/${slug}` }],
          documentTitle: "Article not found",
        }
      : article.data
        ? headerFor(article.data, categories.data ?? [])
        : null,
  );

  if (missing) {
    return (
      <>
        <h1 className="text-2xl font-semibold">Article not found</h1>
        <Link to="/knowledge" className="mt-4 inline-block underline">
          Back to knowledge
        </Link>
      </>
    );
  }
  if (!article.data) {
    if (article.error) return <ErrorNotice error={article.error} onRetry={() => void article.refetch()} />;
    return <p>Loading…</p>;
  }

  const { title, summary, type, language, publishedAt, updatedAt, tags, isFavorite, contentMarkdown, sourceUrl } =
    article.data;
  return (
    <article className="space-y-4">
      <h1 className="text-2xl font-semibold break-words">{title}</h1>
      {summary && <p className="break-words text-neutral-600 dark:text-neutral-400">{summary}</p>}
      <p className="flex flex-wrap gap-x-3 text-sm text-neutral-600 dark:text-neutral-400">
        <span>{type}</span>
        {language && <span>{language}</span>}
        <span>Published {formatDate(publishedAt)}</span>
        <span>Updated {formatDate(updatedAt)}</span>
        {tags.map((tag) => (
          <Link key={tag.id} to={`/knowledge?tag=${tag.slug}`} className="underline">
            {tag.name}
          </Link>
        ))}
        {isFavorite && <span>★ Favorite</span>}
      </p>
      {/* Shown as typed until the Markdown renderer arrives (stage 5). */}
      <div className="break-words whitespace-pre-wrap">{contentMarkdown}</div>
      {sourceUrl && (
        <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-block underline">
          Source
        </a>
      )}
    </article>
  );
}
