import { KNOWLEDGE_TYPES, PROGRAMMING_LANGUAGES } from "@devspace/shared";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { ErrorNotice } from "../../api/ErrorNotice";
import type { ListParams } from "../../api/services/knowledge";
import { BUTTON, BUTTON_PRIMARY, displayName, INPUT, PANEL } from "../../ui";
import { readFilters, SORTS, toParams, type ListFilters } from "./filters";
import { KnowledgeList } from "./KnowledgeList";
import { categoryTree, useCategories, useTags } from "./taxonomy";

export function KnowledgeListPage() {
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params);
  const { q, type, category, tags: chosen, language, sort, page } = filters;
  const categories = useCategories();
  const tags = useTags();
  // Open when the page arrives with tags chosen; after that the reader decides.
  const [tagsOpen] = useState(chosen.length > 0);

  /** Changing a filter goes back to the first page. */
  const change = (next: Partial<ListFilters>, replace = false) =>
    setParams(toParams({ ...filters, page: 1, ...next }), { replace });
  // A select or checkbox refines the same list, so Back leaves the list instead of undoing each choice.
  const refine = (next: Partial<ListFilters>) => change(next, true);
  // Sort is left out when it is the default, as in the address bar.
  const listParams: ListParams = { q, type, category, tags: chosen, language, sort: sort === "published" ? undefined : sort, page };

  const tree = categoryTree(categories.data ?? []);
  const selected = categories.data?.find(({ slug }) => slug === category);
  // A filter that names something unknown must still show, or the box would claim "All".
  const unknown = (loaded: unknown, slug: string) => (loaded ? `Unknown: ${slug}` : slug);
  const tagOptions = [
    ...(tags.data ?? []),
    ...chosen
      .filter((slug) => !tags.data?.some((tag) => tag.slug === slug))
      .map((slug) => ({ id: slug, slug, name: unknown(tags.data, slug) })),
  ];

  const select = (label: string, value: string, onChange: (value: string) => void, options: [string, string][]) => (
    <label className="text-sm font-medium">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} className={INPUT}>
        {options.map(([option, text]) => (
          <option key={option} value={option}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Knowledge</h1>
      <div className="mt-4 space-y-4">
        <div className={`${PANEL} space-y-3 bg-surface`}>
        <form
          role="search"
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            change({ q: String(new FormData(event.currentTarget).get("q") ?? "").trim() || undefined });
          }}
        >
          {/* Uncontrolled; the key makes a new URL replace what was typed. */}
          <input key={q ?? ""} type="search" name="q" defaultValue={q} aria-label="Search articles" placeholder="Search articles…" className={INPUT} />
          <button type="submit" className={BUTTON_PRIMARY}>
            Search
          </button>
        </form>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {select("Type", type ?? "", (value) => refine({ type: KNOWLEDGE_TYPES.find((t) => t === value) }), [
            ["", "All"],
            ...KNOWLEDGE_TYPES.map((value): [string, string] => [value, displayName(value)]),
          ])}
          {select(
            "Language",
            language ?? "",
            (value) => refine({ language: PROGRAMMING_LANGUAGES.find((l) => l === value) }),
            [["", "All"], ...PROGRAMMING_LANGUAGES.map((value): [string, string] => [value, displayName(value)])],
          )}
          {select("Category", category ?? "", (value) => refine({ category: value || undefined }), [
            ["", "All"],
            ...tree.map(({ category: c, depth }): [string, string] => [c.slug, "  ".repeat(depth) + c.name]),
            ...(category && !selected ? [[category, unknown(categories.data, category)] as [string, string]] : []),
          ])}
          {q ? (
            <p className="self-end pb-2 text-sm text-muted">Sorted by relevance</p>
          ) : (
            select("Sort", sort, (value) => refine({ sort: value as ListFilters["sort"] }), Object.entries(SORTS))
          )}
        </div>
        <details open={tagsOpen}>
          <summary className="cursor-pointer text-sm font-medium">Tags</summary>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            {tagOptions.map((tag) => (
              <label key={tag.slug} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={chosen.includes(tag.slug)}
                  onChange={(event) =>
                    refine({ tags: event.target.checked ? [...chosen, tag.slug] : chosen.filter((s) => s !== tag.slug) })
                  }
                />
                {tag.name}
              </label>
            ))}
          </div>
        </details>
        </div>
        {(q || type || category || chosen.length > 0 || language) && (
          <button type="button" onClick={() => setParams({})} className={BUTTON}>
            Clear filters
          </button>
        )}
        <ErrorNotice
          error={categories.error ?? tags.error}
          onRetry={() => void Promise.all([categories.refetch(), tags.refetch()])}
        />
        {selected?.description && (
          <div>
            <h2 className="text-lg font-semibold">{selected.name}</h2>
            <p className="text-muted">{selected.description}</p>
          </div>
        )}
        <KnowledgeList
          params={listParams}
          emptyText={q ? `No articles match “${q}”.` : "No articles found."}
          onPage={(next) => change({ page: next })}
        />
      </div>
    </>
  );
}
