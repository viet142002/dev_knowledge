import { useId } from "react";
import { MarkdownEditor } from "./MarkdownEditor";

interface Props {
  value: string;
  onChange(value: string): void;
  disabled: boolean;
  error?: string;
}

/** The article's content: one block editor, no toolbar; "/" lists the blocks. */
export function ContentField({ value, onChange, disabled, error }: Props) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div className="space-y-2">
      <span
        id={id}
        onClick={() => document.querySelector<HTMLElement>(`[aria-labelledby="${id}"]`)?.focus()}
        className="block text-sm font-medium"
      >
        Content (Markdown)
      </span>
      <MarkdownEditor
        value={value}
        onChange={onChange}
        disabled={disabled}
        labelledBy={id}
        invalid={error !== undefined}
        describedBy={error ? errorId : undefined}
      />
      {error && (
        <p id={errorId} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
