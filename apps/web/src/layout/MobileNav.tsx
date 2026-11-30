import { useEffect, useRef, useState } from "react";
import { NavLinks } from "./NavLinks";

// The same breakpoint as Tailwind's "md".
const DESKTOP = "(min-width: 48rem)";
const BUTTON = "rounded px-3 py-2 hover:bg-neutral-100 dark:hover:bg-neutral-900";

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement | null>(null);
  // close() rather than unmounting, so the browser returns focus to the opener.
  const close = () => dialog.current?.close();

  useEffect(() => {
    if (!open) return;
    const wide = matchMedia(DESKTOP);
    const closeIfWide = () => {
      if (wide.matches) setOpen(false);
    };
    wide.addEventListener("change", closeIfWide);
    return () => wide.removeEventListener("change", closeIfWide);
  }, [open]);

  return (
    <div className="md:hidden">
      <button type="button" aria-label="Open navigation" aria-expanded={open} onClick={() => setOpen(true)} className={BUTTON}>
        <span aria-hidden="true">☰</span>
      </button>
      {open && (
        <dialog
          aria-label="Navigation"
          ref={(element) => {
            dialog.current = element;
            if (element && !element.open) element.showModal();
          }}
          onClose={() => setOpen(false)}
          className="fixed inset-y-0 left-0 m-0 h-dvh max-h-dvh w-64 max-w-[80vw] border-r border-neutral-200 bg-white p-3 text-neutral-900 backdrop:bg-black/50 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-100"
        >
          <div className="mb-2 flex justify-end">
            <button type="button" aria-label="Close navigation" onClick={close} className={BUTTON}>
              <span aria-hidden="true">✕</span>
            </button>
          </div>
          <NavLinks onNavigate={close} />
        </dialog>
      )}
    </div>
  );
}
