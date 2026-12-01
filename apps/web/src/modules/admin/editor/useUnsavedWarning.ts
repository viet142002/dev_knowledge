import { useEffect, useRef } from "react";
import { useBlocker, useNavigate, type NavigateOptions } from "react-router";

/** Asks before unsaved changes are lost, on both in-app navigation and page unload. */
export function useUnsavedWarning(dirty: boolean) {
  const navigate = useNavigate();
  const leaving = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !leaving.current && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (blocker.state !== "blocked") return;
    if (window.confirm("Leave without saving? Your changes will be lost.")) blocker.proceed();
    else blocker.reset();
  }, [blocker]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  return {
    /** Navigates without asking: the caller knows nothing is lost. */
    leave(to: string, options?: NavigateOptions) {
      leaving.current = true;
      void navigate(to, options);
    },
  };
}
