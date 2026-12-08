import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { CodeBlock } from "./CodeBlock";

// The class that theme.js puts on <html>: it also follows the system theme.
const isDark = () => document.documentElement.classList.contains("dark");
const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["class"] });
  return () => observer.disconnect();
};

let renders = 0;

async function draw(code: string, dark: boolean) {
  // Loaded on demand: the library is large and most articles have no diagram.
  const { default: mermaid } = await import("mermaid");
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: "strict",
    suppressErrorRendering: true,
    theme: dark ? "dark" : "default",
  });
  return (await mermaid.render(`mermaid-${++renders}`, code)).svg;
}

/** A diagram, or `fallback` (the source) while loading and when it cannot be drawn. */
export function Mermaid({ code, fallback }: { code: string; fallback?: ReactNode }) {
  const dark = useSyncExternalStore(subscribe, isDark);
  // The last diagram stays while the next one is drawn, so typing in the editor does not flash.
  const [svg, setSvg] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    draw(code, dark).then(
      (drawn) => {
        if (current) setSvg(drawn);
      },
      () => {
        if (current) setSvg(null);
      },
    );
    return () => {
      current = false;
    };
  }, [code, dark]);

  if (svg === null) return fallback ?? <CodeBlock code={code} language="mermaid" />;
  // The SVG is sanitized by mermaid's "strict" security level.
  return <div className="flex justify-center overflow-x-auto" dangerouslySetInnerHTML={{ __html: svg }} />;
}
