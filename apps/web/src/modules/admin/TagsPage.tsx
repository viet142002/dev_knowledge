import type { TagDto } from "@devspace/shared";
import { useState, type FormEvent } from "react";
import { ErrorNotice } from "../../api/ErrorNotice";
import { ApiError } from "../../api/httpClient";
import { adminService } from "../../api/services/admin";
import { BUTTON, BUTTON_DANGER, BUTTON_PRIMARY, Field, Loading, PANEL, ROWS } from "../../ui";
import { useTags } from "../knowledge/taxonomy";
import { useTaxonomyWrite } from "./useTaxonomyWrite";

export function TagsPage() {
  const tags = useTags();
  const write = useTaxonomyWrite("tags");
  const [editing, setEditing] = useState<TagDto | null>(null);
  // A new key empties the form after something was created or saved.
  const [formVersion, setFormVersion] = useState(0);
  const errors = write.error instanceof ApiError ? write.error.fields : {};

  const edit = (tag: TagDto | null) => {
    write.reset();
    setEditing(tag);
  };
  const clearForm = () => {
    setEditing(null);
    setFormVersion((version) => version + 1);
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = { name: String(data.get("name") ?? ""), slug: String(data.get("slug") ?? "") };
    write.send(
      () => (editing ? adminService.tags.update(editing.id, body) : adminService.tags.create(body)),
      clearForm,
    );
  };
  const remove = (tag: TagDto) => {
    if (!window.confirm(`Delete tag "${tag.name}"? It will be removed from every article.`)) return;
    write.send(() => adminService.tags.remove(tag.id), () => {
      if (editing?.id === tag.id) clearForm();
    });
  };

  const input = (name: "name" | "slug", label: string) => (
    <Field label={label} error={errors[name]}>
      {(control) => (
        <input
          {...control}
          name={name}
          maxLength={50}
          defaultValue={editing?.[name] ?? ""}
          autoFocus={editing !== null && name === "name"}
        />
      )}
    </Field>
  );

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Tags</h1>
      <div className="mt-4 space-y-6">
        <ErrorNotice error={tags.error} onRetry={() => void tags.refetch()} />
        <ErrorNotice error={write.error} />
        {tags.isPending && <Loading />}
        {tags.data?.length === 0 && <p>No tags yet.</p>}
        <ul className={tags.data?.length ? ROWS : undefined}>
          {tags.data?.map((tag) => (
            <li key={tag.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div className="min-w-0">
                <p className="font-medium break-words">{tag.name}</p>
                <p className="text-sm break-words text-muted">{tag.slug}</p>
              </div>
              <div className="flex gap-1">
                <button type="button" aria-label={`Edit ${tag.name}`} disabled={write.busy} onClick={() => edit(tag)} className={BUTTON}>
                  Edit
                </button>
                <button type="button" aria-label={`Delete ${tag.name}`} disabled={write.busy} onClick={() => remove(tag)} className={BUTTON_DANGER}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
        <form key={editing?.id ?? `new-${formVersion}`} onSubmit={submit} className={`${PANEL} space-y-3`}>
          <h2 className="text-lg font-semibold">{editing ? "Edit tag" : "New tag"}</h2>
          {input("name", "Name")}
          {input("slug", "Slug")}
          <div className="flex gap-2">
            <button type="submit" disabled={write.busy} className={BUTTON_PRIMARY}>
              {editing ? "Save tag" : "Create tag"}
            </button>
            {editing && (
              <button type="button" onClick={() => edit(null)} className={BUTTON}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>
    </>
  );
}
