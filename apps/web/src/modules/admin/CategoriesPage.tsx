import type { CategoryDto } from "@devspace/shared";
import { useRef, useState } from "react";
import { ErrorNotice } from "../../api/ErrorNotice";
import { adminService } from "../../api/services/admin";
import { useToast } from "../../layout/Toast";
import { BUTTON, BUTTON_DANGER, BUTTON_PRIMARY, Loading, Modal } from "../../ui";
import { categoryTree, useCategories } from "../knowledge/taxonomy";
import { CategoryForm } from "./CategoryForm";
import { useTaxonomyWrite } from "./useTaxonomyWrite";

export function CategoriesPage() {
  const categories = useCategories();
  const write = useTaxonomyWrite("categories");
  const toast = useToast();
  const [dialog, setDialog] = useState<{ category: CategoryDto | null } | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const newButton = useRef<HTMLButtonElement | null>(null);

  const all = categories.data ?? [];
  const roots = categoryTree(all).filter(({ depth }) => depth === 0).map(({ category }) => category);

  const open = (category: CategoryDto | null, from: HTMLElement) => {
    opener.current = from;
    write.reset();
    setDialog({ category });
  };
  const save = (category: CategoryDto | null, body: Parameters<typeof adminService.categories.create>[0]) =>
    write.send(
      () => (category ? adminService.categories.update(category.id, body) : adminService.categories.create(body)),
      () => {
        setDialog(null);
        toast(category ? "Category saved" : "Category created");
      },
    );
  const move = (siblings: CategoryDto[], from: number, to: number) => {
    const ids = siblings.map((category) => category.id);
    [ids[from], ids[to]] = [ids[to]!, ids[from]!];
    write.send(() => adminService.categories.reorder(ids));
  };
  const remove = (category: CategoryDto) => {
    if (!window.confirm(`Delete category "${category.name}"?`)) return;
    write.send(() => adminService.categories.remove(category.id), () => {
      newButton.current?.focus();
      toast("Category deleted");
    });
  };

  const list = (siblings: CategoryDto[]) => (
    <ul className="space-y-2">
      {siblings.map((category, index) => {
        const children = all.filter((child) => child.parentId === category.id);
        const action = (label: string, text: string, onClick: (button: HTMLElement) => void, disabled = false, style = BUTTON) => (
          <button
            type="button"
            aria-label={label}
            disabled={write.busy || disabled}
            onClick={(event) => onClick(event.currentTarget)}
            className={style}
          >
            {text}
          </button>
        );
        return (
          <li key={category.id} className="space-y-2 py-1">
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
                {action(`Edit ${category.name}`, "Edit", (button) => open(category, button))}
                {action(`Delete ${category.name}`, "Delete", () => remove(category), false, BUTTON_DANGER)}
              </div>
            </div>
            {children.length > 0 && <div className="pl-4">{list(children)}</div>}
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Categories</h1>
        <button ref={newButton} type="button" onClick={(event) => open(null, event.currentTarget)} className={BUTTON_PRIMARY}>
          New category
        </button>
      </div>
      <div className="mt-4 space-y-6">
        <ErrorNotice error={categories.error} onRetry={() => void categories.refetch()} />
        {/* With a popup open the page is behind its backdrop, so the popup shows the error. */}
        {!dialog && <ErrorNotice error={write.error} />}
        {categories.isPending && <Loading />}
        {categories.data && (roots.length === 0 ? <p>No categories yet.</p> : list(roots))}
      </div>
      {dialog && (
        <Modal
          label={dialog.category ? "Edit category" : "New category"}
          onClose={() => setDialog(null)}
          returnFocus={() => (opener.current?.isConnected ? opener.current : newButton.current)}
        >
          <CategoryForm
            category={dialog.category}
            categories={all}
            error={write.error}
            busy={write.busy}
            onSubmit={(body) => save(dialog.category, body)}
            onCancel={() => setDialog(null)}
          />
        </Modal>
      )}
    </>
  );
}
