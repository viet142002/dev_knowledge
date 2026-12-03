import { KNOWLEDGE_TYPES, PROGRAMMING_LANGUAGES } from "@devspace/shared";
import { useQuery } from "@tanstack/react-query";
import { SlidersHorizontal, X } from "lucide-react";
import { useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "react-router";
import { ErrorNotice } from "../../api/ErrorNotice";
import { publicQueries } from "../../api/queries";
import type { ListParams } from "../../api/services/knowledge";
import { BUTTON, BUTTON_PRIMARY, displayName, INPUT, Modal, SELECT, TOGGLE } from "../../ui";
import { MAX_TAGS, readFilters, SORTS, toParams, type ListFilters } from "./filters";
import { KnowledgeList } from "./KnowledgeList";
import { categoryTree, useCategories, useTags } from "./taxonomy";

// The quick row stays one line; on a narrow screen fewer chips fit.
const NARROW = "(width < 40rem)";
const subscribeNarrow = (changed: () => void) => {
  const media = window.matchMedia(NARROW);
  media.addEventListener("change", changed);
  return () => media.removeEventListener("change", changed);
};

interface FilterChip {
  key: string;
  name: string;
  pressed: boolean;
  disabled?: boolean;
  toggle(): void;
}

const chipButton = ({ key, name, pressed, disabled, toggle }: FilterChip, short = false) => (
  <button key={key} type="button" title={short ? name : undefined} aria-pressed={pressed} disabled={disabled} onClick={toggle} className={TOGGLE}>
    {/* In the quick row a long tag name must not push the others onto more lines. */}
    {short ? <span className="block max-w-32 truncate max-sm:max-w-28">{name}</span> : name}
  </button>
);

export function KnowledgeListPage() {
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params);
  const { q, type, category, tags: chosen, language, sort, page } = filters;
  const categories = useCategories();
  const tags = useTags();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersButton = useRef<HTMLButtonElement | null>(null);
  const [draft, setDraft] = useState("");
  const narrow = useSyncExternalStore(subscribeNarrow, () => window.matchMedia(NARROW).matches);
  const active = Number(!!q) + Number(!!type) + chosen.length + Number(!!language) + Number(!!category);
  const openFilters = () => {
    setDraft(q ?? "");
    setFiltersOpen(true);
  };
  const closeFilters = () => setFiltersOpen(false);

  /** Changing a filter goes back to the first page. */
  const change = (next: Partial<ListFilters>, replace = false) =>
    setParams(toParams({ ...filters, page: 1, ...next }), { replace });
  // A chip or select refines the same list, so Back leaves the list instead of undoing each choice.
  const refine = (next: Partial<ListFilters>) => change(next, true);
  // Sort is left out when it is the default, as in the address bar.
  const listParams: ListParams = { q, type, category, tags: chosen, language, sort: sort === "published" ? undefined : sort, page };

  const tree = categoryTree(categories.data ?? []);
  const selected = categories.data?.find(({ slug }) => slug === category);
  // The same query as the list below, so the popup can say how many it leads to.
  const total = useQuery(publicQueries.list(listParams)).data?.total;
  const typed = draft.trim() || undefined;

  // A filter that names something unknown must still show, or the box would claim "All".
  const unknown = (loaded: unknown, slug: string) => (loaded ? `Unknown: ${slug}` : slug);
  const tagOptions = [
    ...(tags.data ?? []),
    ...chosen
      .filter((slug) => !tags.data?.some((tag) => tag.slug === slug))
      .map((slug) => ({ id: slug, slug, name: unknown(tags.data, slug) })),
  ];

  const select = (label: string, value: string, onChange: (value: string) => void, options: [string, string][]) => (
    <label className="block text-sm font-medium">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} className={SELECT}>
        {options.map(([option, text]) => (
          <option key={option} value={option}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );

  const typeChips: FilterChip[] = KNOWLEDGE_TYPES.map((value) => ({
    key: `type:${value}`,
    name: displayName(value),
    pressed: type === value,
    toggle: () => refine({ type: type === value ? undefined : value }),
  }));
  const tagChips: FilterChip[] = tagOptions.map((tag) => {
    const pressed = chosen.includes(tag.slug);
    return {
      key: `tag:${tag.slug}`,
      name: tag.name,
      pressed,
      // The API takes no more, so another press would look ignored.
      disabled: !pressed && chosen.length >= MAX_TAGS,
      toggle: () => refine({ tags: pressed ? chosen.filter((s) => s !== tag.slug) : [...chosen, tag.slug] }),
    };
  });
  // Chosen filters always show; types and tags share the room that is left.
  const on = [...typeChips, ...tagChips].filter((c) => c.pressed);
  const offTypes = typeChips.filter((c) => !c.pressed);
  const offTags = tagChips.filter((c) => !c.pressed);
  const free = Math.max(0, (narrow ? 2 : 6) - on.length);
  const someTypes = offTypes.slice(0, Math.max(Math.ceil(free / 2), free - offTags.length));
  const quick = [...on, ...someTypes, ...offTags.slice(0, free - someTypes.length)];
  const more = typeChips.length + tagChips.length - quick.length;

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Knowledge</h1>
      <div className="mt-4 space-y-4">
        <div className="flex items-start gap-2">
          <div role="group" aria-label="Quick filters" className="flex min-w-0 flex-1 flex-wrap gap-2">
            {q && (
              <button
                type="button"
                aria-label={`Remove search “${q}”`}
                onClick={() => refine({ q: undefined })}
                className={`${TOGGLE} !flex min-w-0 items-center gap-1`}
              >
                <span className="truncate">“{q}”</span>
                <X aria-hidden="true" size={14} className="shrink-0" />
              </button>
            )}
            {quick.map((chip) => chipButton(chip, true))}
            {more > 0 && (
              <button type="button" aria-label={`+${more} more filters`} aria-haspopup="dialog" onClick={openFilters} className={TOGGLE}>
                +{more}
              </button>
            )}
          </div>
          <button
            ref={filtersButton}
            type="button"
            aria-label={active ? `Filters, ${active} active` : "Filters"}
            aria-haspopup="dialog"
            aria-expanded={filtersOpen}
            onClick={openFilters}
            className={`${BUTTON} !flex shrink-0 items-center gap-1.5 max-sm:min-h-11`}
          >
            <SlidersHorizontal aria-hidden="true" size={16} />
            <span aria-hidden="true" className="max-sm:hidden">
              Filters
            </span>
            {active > 0 && (
              <span aria-hidden="true" className="rounded-full bg-accent px-1.5 text-xs text-on-accent">
                {active}
              </span>
            )}
          </button>
        </div>
        {filtersOpen && (
          <Modal label="Filters" onClose={closeFilters} returnFocus={() => filtersButton.current}>
            <form
              role="search"
              className="space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                // Unchanged words keep the page the reader is on.
                if (typed !== q) change({ q: typed });
                closeFilters();
              }}
            >
              <input
                type="search"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                aria-label="Search articles"
                placeholder="Search articles…"
                className={INPUT}
              />
              <p aria-hidden="true" className="text-sm font-medium">
                Type
              </p>
              <div role="group" aria-label="Type" className="!mt-1 flex flex-wrap gap-2">
                {typeChips.map((chip) => chipButton(chip))}
              </div>
              {tagChips.length > 0 && (
                <>
                  <p aria-hidden="true" className="text-sm font-medium">
                    Tags
                  </p>
                  <div role="group" aria-label="Tags" className="!mt-1 flex flex-wrap gap-2">
                    {tagChips.map((chip) => chipButton(chip))}
                  </div>
                </>
              )}
              {select(
                "Language",
                language ?? "",
                (value) => refine({ language: PROGRAMMING_LANGUAGES.find((l) => l === value) }),
                [["", "All"], ...PROGRAMMING_LANGUAGES.map((value): [string, string] => [value, displayName(value)])],
              )}
              {select("Category", category ?? "", (value) => refine({ category: value || undefined }), [
                ["", "All"],
                ...tree.map(({ category: c, depth }): [string, string] => [c.slug, "\u00a0\u00a0".repeat(depth) + c.name]),
                ...(category && !selected ? [[category, unknown(categories.data, category)] as [string, string]] : []),
              ])}
              {q ? (
                <p className="text-sm text-muted">Sorted by relevance</p>
              ) : (
                select("Sort", sort, (value) => refine({ sort: value as ListFilters["sort"] }), Object.entries(SORTS))
              )}
              {/* Stays in view: with many tags the popup scrolls. */}
              <div className="sticky bottom-0 -mx-4 !-mb-4 flex justify-between gap-2 bg-canvas px-4 py-3">
                <button
                  type="button"
                  disabled={!active}
                  onClick={() => {
                    setDraft("");
                    setParams({});
                  }}
                  className={BUTTON}
                >
                  Clear filters
                </button>
                <button type="submit" className={BUTTON_PRIMARY}>
                  {typed !== q || total === undefined ? "Search" : `Show ${total} ${total === 1 ? "article" : "articles"}`}
                </button>
              </div>
            </form>
          </Modal>
        )}
        {active > 0 && (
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
