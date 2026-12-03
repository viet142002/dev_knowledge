import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

const ToastContext = createContext<(message: string) => void>(() => {});
export const useToast = () => useContext(ToastContext);

/** One short confirmation at a time. It lives above the routes, so it outlasts the page that asked. */
export function ToastProvider({ children }: { children: ReactNode }) {
  // The count makes the same message twice restart the timer.
  const [toast, setToast] = useState({ message: "", count: 0 });
  const show = useCallback((message: string) => setToast(({ count }) => ({ message, count: count + 1 })), []);
  useEffect(() => {
    if (!toast.message) return;
    const timer = setTimeout(() => setToast((current) => ({ ...current, message: "" })), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      {/* Always there: a screen reader only announces changes to a region it already knows. */}
      <div role="status" className="fixed bottom-4 left-1/2 z-30 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2">
        {toast.message && <p className="enter rounded-md bg-fg px-4 py-2 text-sm text-canvas shadow-lg">{toast.message}</p>}
      </div>
    </ToastContext>
  );
}
