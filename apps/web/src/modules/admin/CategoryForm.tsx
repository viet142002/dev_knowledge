import type { CategoryDto } from "@devspace/shared";
import { useId, type FormEvent } from "react";
import { ErrorNotice } from "../../api/ErrorNotice";
import { ApiError } from "../../api/httpClient";
import { BUTTON, BUTTON_PRIMARY, BusyButton, Field, SELECT } from "../../ui";
import { CATEGORY_ICONS } from "../knowledge/categoryIcons";
import { categoryTree } from "../knowledge/taxonomy";

interface Body {
  name: string;
  slug: string;
  parentId: string | null;
  description: string;
  icon: string | null;
}

interface Props {
  category: CategoryDto | null;
  categories: CategoryDto[];
  error: Error | null;
  busy: boolean;
  onSubmit(body: Body): void;
  onCancel(): void;
}

/** The fields of a category, for creating and editing it. */
export function CategoryForm({ category, categories, error, busy, onSubmit, onCancel }: Props) {
  const errors = error instanceof ApiError ? error.fields : {};
  const iconList = useId();
  const tree = categoryTree(categories);
  // A category cannot go inside itself or its descendants. Parents come first in the tree.
  const excluded = new Set(category ? [category.id] : []);
  for (const entry of tree) {
    if (entry.category.parentId !== null && excluded.has(entry.category.parentId)) excluded.add(entry.category.id);
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? "");
    // Every field is sent: the API resets any that are missing.
    onSubmit({
      name: value("name"),
      slug: value("slug"),
      parentId: value("parentId") || null,
      description: value("description"),
      icon: value("icon") || null,
    });
  };
  const input = (name: "name" | "slug" | "description" | "icon", label: string, maxLength: number) => (
    <Field label={label} error={errors[name]}>
      {(control) => (
        <input
          {...control}
          name={name}
          maxLength={maxLength}
          defaultValue={category?.[name] ?? ""}
          list={name === "icon" ? iconList : undefined}
        />
      )}
    </Field>
  );

  return (
    <form onSubmit={submit} className="space-y-3">
      <ErrorNotice error={error} />
      {input("name", "Name", 100)}
      {input("slug", "Slug", 100)}
      <Field label="Parent" error={errors.parentId}>
        {(control) => (
          <select {...control} className={SELECT} name="parentId" defaultValue={category?.parentId ?? ""}>
            <option value="">None</option>
            {tree
              .filter((entry) => !excluded.has(entry.category.id))
              .map((entry) => (
                <option key={entry.category.id} value={entry.category.id}>
                  {"  ".repeat(entry.depth) + entry.category.name}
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
        <BusyButton type="submit" busy={busy} className={BUTTON_PRIMARY}>
          {category ? "Save category" : "Create category"}
        </BusyButton>
        <button type="button" onClick={onCancel} className={BUTTON}>
          Cancel
        </button>
      </div>
    </form>
  );
}
