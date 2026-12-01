import { KNOWLEDGE_TYPES, PROGRAMMING_LANGUAGES, slugify, type AdminKnowledge, type KnowledgeFields } from "@devspace/shared";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, ApiError } from "../../../api/client";
import { ErrorNotice } from "../../../api/ErrorNotice";
import { BUTTON, Field } from "../../../ui";
import { categoryTree, useCategories, useTags } from "../../knowledge/taxonomy";
import { EMPTY_FIELDS, sameFields } from "./fields";
import { useUnsavedWarning } from "./useUnsavedWarning";

export function Editor({ initial }: { initial: AdminKnowledge | null }) {
  const [meta, setMeta] = useState(initial);
  const [saved, setSaved] = useState(initial?.fields ?? EMPTY_FIELDS);
  const [fields, setFields] = useState(saved);
  const [slugTouched, setSlugTouched] = useState(initial !== null);
  const [notice, setNotice] = useState<string | null>(null);
  const categories = useCategories();
  const tags = useTags();
  const dirty = !sameFields(fields, saved);
  const { leave } = useUnsavedWarning(dirty);

  const write = useMutation({ mutationFn: (request: () => Promise<AdminKnowledge>) => request() });
  // A ref because isPending reaches the screen too late to stop a second key press.
  const inFlight = useRef(false);
  const errors = write.error instanceof ApiError ? write.error.fields : {};

  const send = (request: () => Promise<AdminKnowledge>, onSuccess: (response: AdminKnowledge) => void) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setNotice(null);
    // Callbacks given to mutate() are dropped once the editor is gone, so a late reply never navigates.
    write.mutate(request, { onSuccess, onSettled: () => { inFlight.current = false; } });
  };

  /** Takes the server's answer without overwriting anything typed since the request left. */
  const apply = (response: AdminKnowledge, sent: KnowledgeFields) => {
    setMeta(response);
    setSaved(response.fields);
    setFields((current) => (sameFields(current, sent) ? response.fields : current));
  };

  const save = () => {
    if (meta && !dirty) return;
    const sent = fields;
    send(
      () =>
        meta
          ? api(`/admin/knowledge/${meta.id}`, { method: "PATCH", body: { updatedAt: meta.updatedAt, fields: sent } })
          : api("/admin/knowledge", { method: "POST", body: sent }),
      (response) => {
        if (!meta) return leave(`/admin/knowledge/${response.id}`, { replace: true });
        apply(response, sent);
        setNotice("Saved");
      },
    );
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
          <p role="status" className="text-sm">
            {notice}
          </p>
        </div>
        <ErrorNotice error={write.error} />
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
        <Field label="Content (Markdown)" error={errors.contentMarkdown}>
          {(control) => (
            <textarea
              {...control}
              className={`${control.className} font-mono`}
              rows={20}
              spellCheck={false}
              value={fields.contentMarkdown}
              onChange={(e) => set("contentMarkdown", e.target.value)}
            />
          )}
        </Field>
        {text("sourceUrl", "Source URL", 2000)}
        {text("seoTitle", "SEO title", 200)}
        {text("seoDescription", "SEO description", 500)}
      </fieldset>
    </form>
  );
}
