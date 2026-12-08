import { BUTTON, SELECTED } from "../../ui";

interface Props<T extends string> {
  label: string;
  value: T;
  options: readonly { value: NoInfer<T>; label: string }[];
  onChange(value: NoInfer<T>): void;
}

/** One of a few choices, drawn as a single control. */
export function Segmented<T extends string>({ label, value, options, onChange }: Props<T>) {
  return (
    // The overlap keeps one line between buttons; the raised one shows its whole border.
    <div role="group" aria-label={label} className="flex [&>button]:relative [&>button+button]:-ml-px [&>button:not(:first-child)]:rounded-l-none [&>button:not(:last-child)]:rounded-r-none [&>button[aria-pressed=true]]:z-10">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={value === option.value ? `${BUTTON} ${SELECTED}` : BUTTON}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
