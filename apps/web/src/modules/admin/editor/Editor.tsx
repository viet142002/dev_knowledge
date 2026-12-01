import { KNOWLEDGE_TYPES, PROGRAMMING_LANGUAGES, slugify, type AdminKnowledge, type KnowledgeFields } from "@devspace/shared";
import type { EditorView } from "@codemirror/view";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { api, ApiError } from "../../../api/client";
import { ErrorNotice } from "../../../api/ErrorNotice";
import { BUTTON, Field } from "../../../ui";
import { categoryTree, useCategories, useTags } from "../../knowledge/taxonomy";
import { EditorActions } from "./EditorActions";
import { EMPTY_FIELDS, sameFields } from "./fields";
import { MarkdownEditor } from "./MarkdownEditor";
import { useUnsavedWarning } from "./useUnsavedWarning";

export function Editor({ initial }: { initial: AdminKnowledge | null }) {
  const [meta, setMeta] = useState(initial);
  const [saved, setSaved] = useState(initial?.fields ?? EMPTY_FIELDS);
  const [fields, setFields] = useState(saved);
  const [slugTouched, setSlugTouched] = useState(initial !== null);
  const [notice, setNotice] = useState<string | null>(null);
  const contentId = useId();
  const contentView = useRef<EditorView>(null);
  const categories = useCategories();
  const tags = useTags();
  const dirty = !sameFields(fields, saved);
  const { leave } = useUnsavedWarning(dirty);

  const write = useMutation({ mutationFn: (request: () => Promise<unknown>) => request() });
  // A ref because isPending reaches the screen too late to stop a second key press.
  const inFlight = useRef(false);
  const writes = useRef(0);
  const errors = write.error instanceof ApiError ? write.error.fields : {};

  const send = <T,>(request: () => Promise<T>, onSuccess: (response: T) => void, onError?: (error: Error) => void) => {
    if (inFlight.current) return;
    inFlight.current = true;
    writes.current += 1;
    setNotice(null);
    // Callbacks given to mutate() are dropped once the editor is gone, so a late reply never navigates.
    write.mutate(request, {
      onSuccess: (response) => onSuccess(response as T),
      onError,
      onSettled: () => { inFlight.current = false; },
    });
  };

  /** Takes the server's answer without overwriting anything typed since the request left. */
  const apply = (response: AdminKnowledge, sent: KnowledgeFields) => {
    setMeta(response);
    setSaved(response.fields);
    setFields((current) => (sameFields(current, sent) ? response.fields : current));
  };
  const replace = (response: AdminKnowledge) => {
    setMeta(response);
    setSaved(response.fields);
    setFields(response.fields);
  };

  /** A tag or category deleted since the editor opened would be rejected forever: drop it and say so. */
  const dropMissing = async (error: Error, sent: KnowledgeFields) => {
    if (!(error instanceof ApiError) || error.status !== 400) return;
    // A write started during the reload owns the screen now; reset() would cut it off and nothing could be saved again.
    const failed = writes.current;
    const superseded = () => writes.current !== failed;
    if (error.fields.tagIds) {
      const result = await tags.refetch();
      if (superseded() || result.isError || !result.data) return;
      const known = new Set(result.data.map((tag) => tag.id));
      if (sent.tagIds.every((id) => known.has(id))) return;
      setFields((current) => ({ ...current, tagIds: current.tagIds.filter((id) => known.has(id)) }));
      write.reset();
      setNotice("A selected tag no longer exists. It was removed; save again.");
    } else if (error.fields.categoryId) {
      const result = await categories.refetch();
      if (superseded() || result.isError || !result.data) return;
      if (result.data.some((category) => category.id === sent.categoryId)) return;
      setFields((current) => (current.categoryId === sent.categoryId ? { ...current, categoryId: null } : current));
      write.reset();
      setNotice("The selected category no longer exists. It was removed; save again.");
    }
  };

  const save = () => {
    if (meta && !dirty) return;
    const sent = fields;
    send(
      () =>
        meta
          ? api<AdminKnowledge>(`/admin/knowledge/${meta.id}`, { method: "PATCH", body: { updatedAt: meta.updatedAt, fields: sent } })
          : api<AdminKnowledge>("/admin/knowledge", { method: "POST", body: sent }),
      (response) => {
        if (!meta) return leave(`/admin/knowledge/${response.id}`, { replace: true });
        apply(response, sent);
        setNotice("Saved");
      },
      (error) => void dropMissing(error, sent),
    );
  };

  /** The actions of an existing article. Every write sends the version being edited, except favorite. */
  const actions = ({ id, updatedAt, isFavorite }: AdminKnowledge) => {
    const path = `/admin/knowledge/${id}`;
    const change = (url: string, method: "POST" | "DELETE", body: object, done: string) => {
      const sent = fields;
      send(
        () => api<AdminKnowledge>(url, { method, body }),
        (response) => {
          apply(response, sent);
          setNotice(done);
        },
        (error) => void dropMissing(error, sent),
      );
    };
    return {
      onPublish: () => change(`${path}/publish`, "POST", { updatedAt, fields }, "Changes published"),
      onUnpublish: () => change(`${path}/unpublish`, "POST", { updatedAt }, "Unpublished"),
      onDiscard: () => {
        if (window.confirm("Discard the saved draft and any unsaved changes? The published version stays.")) {
          change(`${path}/draft`, "DELETE", { updatedAt }, "Changes discarded");
        }
      },
      onDelete: () => {
        if (!window.confirm(`Delete "${saved.title}" permanently?`)) return;
        send(() => api(path, { method: "DELETE", body: { updatedAt } }), () => leave("/admin/knowledge"));
      },
      // Only the flag is taken: adopting the newer version here would let the next Save overwrite another tab.
      onFavorite: () =>
        send(
          () => api<AdminKnowledge>(`${path}/favorite`, { method: "PUT", body: { isFavorite: !isFavorite } }),
          (response) => setMeta((current) => current && { ...current, isFavorite: response.isFavorite }),
        ),
    };
  };
  const loadLatest = (id: string) => {
    if (!window.confirm("Replace your text with the latest saved version?")) return;
    send(() => api<AdminKnowledge>(`/admin/knowledge/${id}`), replace);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== "s") return;
      event.preventDefault();
      if (!event.repeat) save();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const set = <K extends keyof KnowledgeFields>(key: K, value: KnowledgeFields[K]) => {
    setNotice(null);
    setFields((current) => ({ ...current, [key]: value }));
  };
  const setTitle = (title: string) => {
    set("title", title);
    if (!slugTouched) set("slug", slugify(title));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save();
  };

  /** A one-line input; an optional field left empty is stored as null. */
  const text = (key: "sourceUrl" | "seoTitle" | "seoDescription", label: string, maxLength: number) => (
    <Field label={label} error={errors[key]}>
      {(control) => (
        <input {...control} value={fields[key] ?? ""} maxLength={maxLength} onChange={(e) => set(key, e.target.value || null)} />
      )}
    </Field>
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <h1 className="text-2xl font-semibold">{initial ? "Edit article" : "New article"}</h1>
      <div className="sticky top-0 z-1 space-y-2 bg-white py-2 dark:bg-neutral-950">
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" disabled={write.isPending || (meta !== null && !dirty)} className={BUTTON}>
            Save
          </button>
          {meta && <EditorActions meta={meta} dirty={dirty} busy={write.isPending} {...actions(meta)} />}
          <p role="status" className="text-sm">
            {notice}
          </p>
        </div>
        <ErrorNotice error={write.error} />
        {meta && write.error instanceof ApiError && write.error.code === "conflict" && (
          <button type="button" onClick={() => loadLatest(meta.id)} className={BUTTON}>
            Load latest version
          </button>
        )}
      </div>
      {/* Locked only while creating: the new article's page replaces this form and would drop later typing. */}
      <fieldset disabled={!meta && write.isPending} className="space-y-4">
        <Field label="Title" error={errors.title}>
          {(control) => <input {...control} value={fields.title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />}
        </Field>
        <Field label="Slug" error={errors.slug}>
          {(control) => (
            <input
              {...control}
              value={fields.slug}
              maxLength={200}
              onChange={(e) => {
                setSlugTouched(true);
                set("slug", e.target.value);
              }}
            />
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Type" error={errors.type}>
            {(control) => (
              <select {...control} value={fields.type} onChange={(e) => set("type", e.target.value as KnowledgeFields["type"])}>
                {KNOWLEDGE_TYPES.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Language" error={errors.language}>
            {(control) => (
              <select
                {...control}
                value={fields.language ?? ""}
                onChange={(e) => set("language", (e.target.value || null) as KnowledgeFields["language"])}
              >
                <option value="">None</option>
                {PROGRAMMING_LANGUAGES.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Category" error={errors.categoryId}>
            {(control) => (
              <select {...control} value={fields.categoryId ?? ""} onChange={(e) => set("categoryId", e.target.value || null)}>
                <option value="">None</option>
                {categoryTree(categories.data ?? []).map(({ category, depth }) => (
                  <option key={category.id} value={category.id}>
                    {"  ".repeat(depth) + category.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        <fieldset aria-describedby={errors.tagIds ? "tags-error" : undefined}>
          <legend className="text-sm font-medium">Tags</legend>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            {tags.data?.map((tag) => (
              <label key={tag.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={fields.tagIds.includes(tag.id)}
                  onChange={(e) =>
                    set(
                      "tagIds",
                      e.target.checked ? [...fields.tagIds, tag.id] : fields.tagIds.filter((id) => id !== tag.id),
                    )
                  }
                />
                {tag.name}
              </label>
            ))}
          </div>
          {errors.tagIds && (
            <p id="tags-error" className="text-sm text-red-700 dark:text-red-400">
              {errors.tagIds}
            </p>
          )}
        </fieldset>
        <Field label="Summary" error={errors.summary}>
          {(control) => (
            <textarea {...control} rows={2} value={fields.summary} maxLength={1000} onChange={(e) => set("summary", e.target.value)} />
          )}
        </Field>
        <div className="space-y-1">
          <span id={contentId} onClick={() => contentView.current?.focus()} className="block text-sm font-medium">
            Content (Markdown)
          </span>
          <MarkdownEditor
            viewRef={contentView}
            value={fields.contentMarkdown}
            onChange={(value) => set("contentMarkdown", value)}
            disabled={!meta && write.isPending}
            labelledBy={contentId}
            invalid={errors.contentMarkdown !== undefined}
            describedBy={errors.contentMarkdown ? `${contentId}-error` : undefined}
          />
          {errors.contentMarkdown && (
            <p id={`${contentId}-error`} className="text-sm text-red-700 dark:text-red-400">
              {errors.contentMarkdown}
            </p>
          )}
        </div>
        {text("sourceUrl", "Source URL", 2000)}
        {text("seoTitle", "SEO title", 200)}
        {text("seoDescription", "SEO description", 500)}
      </fieldset>
    </form>
  );
}
