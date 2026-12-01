import { lazy, Suspense, type ComponentProps } from "react";
import type MarkdownRenderer from "./Markdown";

// Downloaded only where something is rendered.
const Markdown = lazy(() => import("./Markdown"));

export function LazyMarkdown(props: ComponentProps<typeof MarkdownRenderer>) {
  return (
    <Suspense fallback={<p>Loading…</p>}>
      <Markdown {...props} />
    </Suspense>
  );
}
