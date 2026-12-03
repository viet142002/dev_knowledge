import type { TagDto } from "@devspace/shared";
import { useRef, useState } from "react";
import { ErrorNotice } from "../../api/ErrorNotice";
import { adminService } from "../../api/services/admin";
import { useToast } from "../../layout/Toast";
import { BUTTON, BUTTON_DANGER, BUTTON_PRIMARY, Loading, Modal, ROWS } from "../../ui";
import { useTags } from "../knowledge/taxonomy";
import { TagForm } from "./TagForm";
import { useTaxonomyWrite } from "./useTaxonomyWrite";

export function TagsPage() {
  const tags = useTags();
  const write = useTaxonomyWrite("tags");
  const toast = useToast();
  const [dialog, setDialog] = useState<{ tag: TagDto | null } | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const newButton = useRef<HTMLButtonElement | null>(null);

  const open = (tag: TagDto | null, from: HTMLElement) => {
    opener.current = from;
    write.reset();
    setDialog({ tag });
  };
  const save = (tag: TagDto | null, body: { name: string; slug: string }) =>
    write.send(
      () => (tag ? adminService.tags.update(tag.id, body) : adminService.tags.create(body)),
      () => {
        setDialog(null);
        toast(tag ? "Tag saved" : "Tag created");
      },
    );
  const remove = (tag: TagDto) => {
    if (!window.confirm(`Delete tag "${tag.name}"? It will be removed from every article.`)) return;
    write.send(() => adminService.tags.remove(tag.id), () => {
      newButton.current?.focus();
      toast("Tag deleted");
    });
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Tags</h1>
        <button ref={newButton} type="button" onClick={(event) => open(null, event.currentTarget)} className={BUTTON_PRIMARY}>
          New tag
        </button>
      </div>
      <div className="mt-4 space-y-6">
        <ErrorNotice error={tags.error} onRetry={() => void tags.refetch()} />
        {/* With a popup open the page is behind its backdrop, so the popup shows the error. */}
        {!dialog && <ErrorNotice error={write.error} />}
        {tags.isPending && <Loading />}
        {tags.data?.length === 0 && <p>No tags yet.</p>}
        <ul className={ROWS}>
          {tags.data?.map((tag) => (
            <li key={tag.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="min-w-0">
                <p className="font-medium break-words">{tag.name}</p>
                <p className="text-sm break-words text-muted">{tag.slug}</p>
              </div>
              <div className="flex gap-1">
                <button type="button" aria-label={`Edit ${tag.name}`} disabled={write.busy} onClick={(event) => open(tag, event.currentTarget)} className={BUTTON}>
                  Edit
                </button>
                <button type="button" aria-label={`Delete ${tag.name}`} disabled={write.busy} onClick={() => remove(tag)} className={BUTTON_DANGER}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
      {dialog && (
        <Modal
          label={dialog.tag ? "Edit tag" : "New tag"}
          onClose={() => setDialog(null)}
          returnFocus={() => (opener.current?.isConnected ? opener.current : newButton.current)}
        >
          <TagForm
            tag={dialog.tag}
            error={write.error}
            busy={write.busy}
            onSubmit={(body) => save(dialog.tag, body)}
            onCancel={() => setDialog(null)}
          />
        </Modal>
      )}
    </>
  );
}
