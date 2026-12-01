import { createContext, useContext, useEffect } from "react";
import type { Crumb } from "./Breadcrumbs";

export interface PageHeader {
  crumbs: Crumb[];
  documentTitle: string;
}

export const PageHeaderContext = createContext<(header: PageHeader | null) => void>(() => {});

/** Replaces the breadcrumb and title while this page shows; null leaves the route's own. */
export function usePageHeader(header: PageHeader | null): void {
  const setHeader = useContext(PageHeaderContext);
  // Compared by value: a page builds a new object on every render.
  const key = JSON.stringify(header);
  useEffect(() => {
    setHeader(JSON.parse(key) as PageHeader | null);
    return () => setHeader(null);
  }, [setHeader, key]);
}
