import type { SuggestionKeyDownProps } from "@tiptap/suggestion";
import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
import type { Tool } from "./tools";

interface Props {
  items: Tool[];
  command(item: Tool): void;
}

export interface SlashMenuHandle {
  onKeyDown(props: SuggestionKeyDownProps): boolean;
}

/** The bar that opens when "/" is typed: a row of formats and blocks, filtered by what follows the "/". */
export const SlashMenu = forwardRef<SlashMenuHandle, Props>(function SlashMenu({ items, command }, ref) {
  const [index, setIndex] = useState(0);
  // A new filter starts at the first button again.
  useEffect(() => setIndex(0), [items]);

  useImperativeHandle(ref, () => ({
    onKeyDown({ event }) {
      if (!items.length) return false;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") setIndex((index + 1) % items.length);
      else if (event.key === "ArrowLeft" || event.key === "ArrowUp") setIndex((index + items.length - 1) % items.length);
      else if (event.key === "Enter") command(items[index]!);
      else return false;
      return true;
    },
  }));

  return (
    <div role="listbox" aria-label="Formats and blocks" className="flex max-w-[30rem] flex-wrap items-center gap-0.5 rounded-md bg-canvas p-1 shadow-lg ring-1 ring-line">
      {items.length === 0 && <span className="px-3 py-1.5 text-sm text-muted">No match</span>}
      {items.map((item, i) => (
        <button
          key={item.title}
          type="button"
          role="option"
          aria-selected={i === index}
          aria-label={item.title}
          // mousedown, not click: the editor must not lose its selection first.
          onMouseDown={(event) => {
            event.preventDefault();
            command(item);
          }}
          onMouseMove={() => setIndex(i)}
          className={`rounded-sm px-2.5 py-1.5 text-sm whitespace-nowrap ${i === index ? "bg-surface" : ""} ${
            item.title === "Bold" ? "font-bold" : item.title === "Italic" ? "italic" : ""
          }`}
        >
          {item.label ?? item.title}
        </button>
      ))}
    </div>
  );
});
