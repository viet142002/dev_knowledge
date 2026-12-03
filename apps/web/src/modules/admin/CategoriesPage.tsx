import type { CategoryDto } from "@devspace/shared";
import { useId, useState, type FormEvent } from "react";
import { ErrorNotice } from "../../api/ErrorNotice";
import { ApiError } from "../../api/httpClient";
import { adminService } from "../../api/services/admin";
import { BUTTON, BUTTON_DANGER, BUTTON_PRIMARY, Field, Loading, PANEL } from "../../ui";
import { CATEGORY_ICONS } from "../knowledge/categoryIcons";
import { categoryTree, useCategories } from "../knowledge/taxonomy";
import { useTaxonomyWrite } from "./useTaxonomyWrite";

export function CategoriesPage() {
  const categories = useCategories();
  const write = useTaxonomyWrite("categories");
  const [editing, setEditing] = useState<CategoryDto | null>(null);
  // A new key empties the form after something was created or saved.
  const [formVersion, setFormVersion] = useState(0);
  const errors = write.error instanceof ApiError ? write.error.fields : {};
  const iconList = useId();

  const all = categories.data ?? [];
  const tree = categoryTree(all);
  const roots = tree.filter(({ depth }) => depth === 0).map(({ category }) => category);
  // A category cannot go inside itself or its descendants. Parents come first in the tree.
  const excluded = new Set(editing ? [editing.id] : []);
  for (const { category } of tree) {
    if (category.parentId !== null && excluded.has(category.parentId)) excluded.add(category.id);
  }

  const edit = (category: CategoryDto | null) => {
    write.reset();
    setEditing(category);
  };
  const clearForm = () => {
    setEditing(null);
    setFormVersion((version) => version + 1);
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? "");
    // Every field is sent: the API resets any that are missing.
    const body = {
      name: value("name"),
      slug: value("slug"),
      parentId: value("parentId") || null,
      description: value("description"),
      icon: value("icon") || null,
    };
    write.send(
      () => (editing ? adminService.categories.update(editing.id, body) : adminService.categories.create(body)),
      clearForm,
    );
  };
  const move = (siblings: CategoryDto[], from: number, to: number) => {
    const ids = siblings.map((category) => category.id);
    [ids[from], ids[to]] = [ids[to]!, ids[from]!];
    write.send(() => adminService.categories.reorder(ids));
  };
  const remove = (category: CategoryDto) => {
    if (!window.confirm(`Delete category "${category.name}"?`)) return;
    write.send(() => adminService.categories.remove(category.id), () => {
      if (editing?.id === category.id) clearForm();
    });
  };

  const list = (siblings: CategoryDto[]) => (
    <ul className="space-y-2">
      {siblings.map((category, index) => {
        const children = all.filter((child) => child.parentId === category.id);
        const action = (label: string, text: string, onClick: () => void, disabled = false, style = BUTTON) => (
          <button
            type="button"
            aria-label={label}
            disabled={write.busy || disabled}
            onClick={onClick}
            className={style}
          >
            {text}
          </button>
        );
        return (
          <li key={category.id} className="space-y-2 border-t border-line pt-2">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-medium break-words">{category.name}</p>
                <p className="text-sm break-words text-muted">
                  {category.slug}
                  {category.description && ` — ${category.description}`}
                </p>
              </div>
              <div className="flex gap-1">
                {action(`Move ${category.name} up`, "↑", () => move(siblings, index, index - 1), index === 0)}
                {action(`Move ${category.name} down`, "↓", () => move(siblings, index, index + 1), index === siblings.length - 1)}
                {action(`Edit ${category.name}`, "Edit", () => edit(category))}
                {action(`Delete ${category.name}`, "Delete", () => remove(category), false, BUTTON_DANGER)}
              </div>
            </div>
            {children.length > 0 && <div className="border-l border-line pl-4">{list(children)}</div>}
          </li>
        );
      })}
    </ul>
  );

  const input = (name: "name" | "slug" | "description" | "icon", label: string, maxLength: number) => (
    <Field label={label} error={errors[name]}>
      {(control) => (
        <input
          {...control}
          name={name}
          maxLength={maxLength}
          defaultValue={editing?.[name] ?? ""}
          list={name === "icon" ? iconList : undefined}
          autoFocus={editing !== null && name === "name"}
        />
      )}
    </Field>
  );

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Categories</h1>
      <div className="mt-4 space-y-6">
        <ErrorNotice error={categories.error} onRetry={() => void categories.refetch()} />
        <ErrorNotice error={write.error} />
        {categories.isPending && <Loading />}
        {categories.data && (roots.length === 0 ? <p>No categories yet.</p> : list(roots))}
        <form key={editing?.id ?? `new-${formVersion}`} onSubmit={submit} className={`${PANEL} space-y-3`}>
          <h2 className="text-lg font-semibold">{editing ? "Edit category" : "New category"}</h2>
          {input("name", "Name", 100)}
          {input("slug", "Slug", 100)}
          <Field label="Parent" error={errors.parentId}>
            {(control) => (
              <select {...control} name="parentId" defaultValue={editing?.parentId ?? ""}>
                <option value="">None</option>
                {tree
                  .filter(({ category }) => !excluded.has(category.id))
                  .map(({ category, depth }) => (
                    <option key={category.id} value={category.id}>
                      {"  ".repeat(depth) + category.name}
                    </option>
                  ))}
              </select>
            )}
          </Field>
          {input("description", "Description", 500)}
          {input("icon", "Icon", 50)}
          <datalist id={iconList}>
            {Object.keys(CATEGORY_ICONS).map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          <div className="flex gap-2">
            <button type="submit" disabled={write.busy} className={BUTTON_PRIMARY}>
              {editing ? "Save category" : "Create category"}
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
