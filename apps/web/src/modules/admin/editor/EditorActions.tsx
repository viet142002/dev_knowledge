import type { AdminKnowledge } from "@devspace/shared";
import { BUTTON } from "../../../ui";

interface Props {
  meta: AdminKnowledge;
  dirty: boolean;
  busy: boolean;
  onPublish(): void;
  onUnpublish(): void;
  onDiscard(): void;
  onDelete(): void;
  onFavorite(): void;
}

/** What can be done with an article that exists, besides saving it. */
export function EditorActions({ meta, dirty, busy, onPublish, onUnpublish, onDiscard, onDelete, onFavorite }: Props) {
  const published = meta.status === "published";
  return (
    <>
      <button type="button" disabled={busy || (published && !meta.hasDraft && !dirty)} onClick={onPublish} className={BUTTON}>
        {published ? "Publish changes" : "Publish"}
      </button>
      {published && (
        <button type="button" disabled={busy || dirty} onClick={onUnpublish} className={BUTTON}>
          Unpublish
        </button>
      )}
      {meta.hasDraft && (
        <button type="button" disabled={busy} onClick={onDiscard} className={BUTTON}>
          Discard changes
        </button>
      )}
      <button type="button" disabled={busy} onClick={onDelete} className={BUTTON}>
        Delete
      </button>
      <button type="button" aria-pressed={meta.isFavorite} disabled={busy} onClick={onFavorite} className={BUTTON}>
        <span aria-hidden="true">{meta.isFavorite ? "★ " : "☆ "}</span>
        Favorite
      </button>
      <p className="flex basis-full flex-wrap gap-x-3 text-sm text-neutral-600 dark:text-neutral-400">
        <span>{published ? "Published" : "Draft"}</span>
        {meta.hasDraft && <span>Unpublished changes</span>}
        {published && dirty && <span>Save before unpublishing.</span>}
      </p>
    </>
  );
}
