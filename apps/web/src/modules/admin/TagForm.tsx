import type { TagDto } from "@devspace/shared";
import type { FormEvent } from "react";
import { ErrorNotice } from "../../api/ErrorNotice";
import { ApiError } from "../../api/httpClient";
import { BUTTON, BUTTON_PRIMARY, BusyButton, Field } from "../../ui";

interface Props {
  tag: TagDto | null;
  error: Error | null;
  busy: boolean;
  onSubmit(body: { name: string; slug: string }): void;
  onCancel(): void;
}

/** The fields of a tag, for creating and editing it. */
export function TagForm({ tag, error, busy, onSubmit, onCancel }: Props) {
  const errors = error instanceof ApiError ? error.fields : {};
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    onSubmit({ name: String(data.get("name") ?? ""), slug: String(data.get("slug") ?? "") });
  };
  const input = (name: "name" | "slug", label: string) => (
    <Field label={label} error={errors[name]}>
      {(control) => <input {...control} name={name} maxLength={50} defaultValue={tag?.[name] ?? ""} />}
    </Field>
  );

  return (
    <form onSubmit={submit} className="space-y-3">
      <ErrorNotice error={error} />
      {input("name", "Name")}
      {input("slug", "Slug")}
      <div className="flex gap-2">
        <BusyButton type="submit" busy={busy} className={BUTTON_PRIMARY}>
          {tag ? "Save tag" : "Create tag"}
        </BusyButton>
        <button type="button" onClick={onCancel} className={BUTTON}>
          Cancel
        </button>
      </div>
    </form>
  );
}
