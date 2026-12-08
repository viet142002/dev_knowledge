import { useEffect, useState } from "react";

const TYPING = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

function stored(key: string): boolean {
  try {
    return localStorage.getItem(key) === "true";
  } catch {
    return false;
  }
}

// Vietnamese Telex input methods turn the bracket keys into these letters.
const TELEX: Record<string, string> = { "ơ": "[", "ư": "]" };

/** Whether a side panel is hidden: remembered, and toggled by its key while `media` makes it a column. */
export function usePanel(storageKey: string, shortcut: string, media: string, enabled = true) {
  const [hidden, setHidden] = useState(() => stored(storageKey));
  const toggle = () => {
    setHidden(!hidden);
    try {
      localStorage.setItem(storageKey, String(!hidden));
    } catch {
      // Not remembered; the panel still moves.
    }
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((TELEX[event.key] ?? event.key) !== shortcut || !enabled || event.repeat || event.isComposing || event.defaultPrevented) return;
      // Some layouts type brackets with AltGr, which arrives as Ctrl+Alt.
      if ((event.ctrlKey || event.metaKey || event.altKey) && !event.getModifierState("AltGraph")) return;
      if ((event.target as Element).closest?.(TYPING) || document.querySelector("dialog[open]")) return;
      if (matchMedia(media).matches) toggle();
    };
    addEventListener("keydown", onKeyDown);
    return () => removeEventListener("keydown", onKeyDown);
  });

  return [hidden, toggle] as const;
}
