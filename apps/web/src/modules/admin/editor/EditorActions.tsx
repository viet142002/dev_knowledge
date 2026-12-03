import type { AdminKnowledge } from "@devspace/shared";
import { Star } from "lucide-react";
import { BUTTON, BUTTON_DANGER, CHIP, CHIP_ATTENTION } from "../../../ui";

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
      <button type="button" disabled={busy} onClick={onDelete} className={BUTTON_DANGER}>
        Delete
      </button>
      <button type="button" aria-pressed={meta.isFavorite} disabled={busy} onClick={onFavorite} className={BUTTON}>
        <Star aria-hidden="true" size={14} className={`mr-1 inline align-[-2px] ${meta.isFavorite ? "fill-current text-accent" : ""}`} />
        Favorite
      </button>
      <p className="flex basis-full flex-wrap gap-2 text-xs text-muted">
        <span className={published ? CHIP : CHIP_ATTENTION}>{published ? "Published" : "Draft"}</span>
        {meta.hasDraft && <span className={CHIP_ATTENTION}>Unpublished changes</span>}
        {published && dirty && <span>Save before unpublishing.</span>}
      </p>
    </>
  );
}
