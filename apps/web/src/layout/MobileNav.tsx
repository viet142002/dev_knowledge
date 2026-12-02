import { Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NavLinks } from "./NavLinks";

// The same breakpoint as Tailwind's "md".
const DESKTOP = "(min-width: 48rem)";
const BUTTON = "inline-flex size-10 items-center justify-center rounded-md hover:bg-surface";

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
        <Menu aria-hidden="true" size={20} />
      </button>
      {open && (
        <dialog
          aria-label="Navigation"
          ref={(element) => {
            dialog.current = element;
            if (element && !element.open) element.showModal();
          }}
          onClose={() => setOpen(false)}
          className="drawer fixed inset-y-0 left-0 m-0 h-dvh max-h-dvh w-64 max-w-[80vw] border-r border-line bg-canvas p-3 text-fg backdrop:bg-black/50"
        >
          <div className="mb-2 flex justify-end">
            <button type="button" aria-label="Close navigation" onClick={close} className={BUTTON}>
              <X aria-hidden="true" size={20} />
            </button>
          </div>
          <NavLinks onNavigate={close} />
        </dialog>
      )}
    </div>
  );
}
