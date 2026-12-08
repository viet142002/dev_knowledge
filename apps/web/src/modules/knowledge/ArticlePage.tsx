import type { CategoryDto, PublicKnowledge } from "@devspace/shared";
import { PanelRightClose, PanelRightOpen, Star } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import { ApiError } from "../../api/httpClient";
import { ErrorNotice } from "../../api/ErrorNotice";
import { usePageHeader, type PageHeader } from "../../layout/pageHeader";
import { usePanel } from "../../layout/usePanel";
import { LazyMarkdown } from "../markdown/LazyMarkdown";
import type { Heading } from "../markdown/Markdown";
import { CHIP, CHIP_LINK, displayName, formatDate, Loading } from "../../ui";
import { TableOfContents } from "./TableOfContents";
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

/** The element an address like "#h-setup" points at; a malformed one points nowhere. */
function hashTarget(hash: string): HTMLElement | null {
  try {
    return document.getElementById(decodeURIComponent(hash.slice(1)));
  } catch {
    return null;
  }
}

export function ArticlePage() {
  const { slug = "" } = useParams();
  const article = useArticle(slug);
  // Only for the breadcrumb: the article is readable without it.
  const categories = useCategories();
  // Checked before the data: a copy loaded earlier must go once the article is unpublished.
  const missing = article.error instanceof ApiError && article.error.status === 404;

  const { hash } = useLocation();
  // Kept with the slug, so one article never shows another's contents.
  const [found, setFound] = useState<{ slug: string; headings: Heading[] } | null>(null);
  const onHeadings = useCallback((headings: Heading[]) => setFound({ slug, headings }), [slug]);
  const headings = found?.slug === slug ? found.headings : [];
  const hasContents = headings.length >= 2;
  const [contentsHidden, toggleContents] = usePanel("devspace:contents-hidden", "]", "(min-width: 80rem)", hasContents);
  const collapsed = hasContents && contentsHidden;
  const ContentsIcon = collapsed ? PanelRightOpen : PanelRightClose;
  // The browser could not scroll to the hash itself: the content arrived later. Clicks are the router's job.
  useEffect(() => {
    if (found) hashTarget(hash)?.scrollIntoView();
  }, [found]);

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
        <h1 className="text-3xl font-semibold tracking-tight">Article not found</h1>
        <Link to="/knowledge" className="mt-4 inline-block text-accent underline">
          Back to knowledge
        </Link>
      </>
    );
  }
  if (!article.data) {
    if (article.error) return <ErrorNotice error={article.error} onRetry={() => void article.refetch()} />;
    return <Loading />;
  }

  const { title, summary, type, language, publishedAt, updatedAt, tags, isFavorite, contentMarkdown, sourceUrl } =
    article.data;
  return (
    <article className="space-y-4">
      <header className="space-y-3 pb-4">
      <h1 className="text-3xl font-semibold tracking-tight wrap-break-word">{title}</h1>
      {summary && <p className="wrap-break-word text-muted">{summary}</p>}
      <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <span className={CHIP}>{displayName(type)}</span>
        {language && <span className={CHIP}>{displayName(language)}</span>}
        {tags.map((tag) => (
          <Link key={tag.id} to={`/knowledge?tag=${tag.slug}`} className={CHIP_LINK}>
            {tag.name}
          </Link>
        ))}
        {isFavorite && (
          <span className="inline-flex items-center gap-1">
            <Star aria-hidden="true" size={14} className="fill-current text-accent" />
            Favorite
          </span>
        )}
      </p>
      <p className="flex flex-wrap gap-x-3 text-xs text-muted">
        <span>Published {formatDate(publishedAt)}</span>
        {formatDate(updatedAt) !== formatDate(publishedAt) && <span>Updated {formatDate(updatedAt)}</span>}
      </p>
      </header>
      {/* The same tree with or without contents: remounting the renderer would report headings again. */}
      <div
        data-wide={hasContents || undefined}
        data-contents={collapsed ? "hidden" : undefined}
        className={
          hasContents
            ? `space-y-4 xl:grid xl:gap-8 xl:space-y-0 ${collapsed ? "xl:grid-cols-[minmax(0,1fr)_2rem]" : "xl:grid-cols-[minmax(0,1fr)_14rem]"}`
            : ""
        }
      >
        <div className="xl:sticky xl:top-18 xl:order-2 xl:self-start">
          {hasContents && (
            <button
              type="button"
              aria-label={collapsed ? "Show contents" : "Hide contents"}
              aria-expanded={!collapsed}
              title={`${collapsed ? "Show" : "Hide"} contents ( ] )`}
              onClick={toggleContents}
              className={`hidden rounded-md p-1 text-muted hover:bg-surface hover:text-fg xl:block ${collapsed ? "" : "absolute top-0 right-0"}`}
            >
              <ContentsIcon aria-hidden="true" size={18} />
            </button>
          )}
          {/* Hidden in the column only: above the text it has its own open and close. */}
          <div className={collapsed ? "xl:hidden" : ""}>
            <TableOfContents headings={headings} />
          </div>
        </div>
        <div className="min-w-0">
          <LazyMarkdown content={contentMarkdown} onHeadings={onHeadings} />
        </div>
      </div>
      {sourceUrl && (
        <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-accent underline">
          Source
        </a>
      )}
    </article>
  );
}
