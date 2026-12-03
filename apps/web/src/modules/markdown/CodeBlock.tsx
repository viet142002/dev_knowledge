import { Fragment, useEffect, useState, type CSSProperties } from "react";
import { highlight, resolveLanguage, type Token } from "./highlight";

export function CodeBlock({ code, language }: { code: string; language: string | null }) {
  const known = resolveLanguage(language);
  const [result, setResult] = useState<{ code: string; language: string; lines: Token[][] } | null>(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!known) return;
    let current = true;
    highlight(code, known).then(
      (lines) => {
        if (current) setResult({ code, language: known, lines });
      },
      () => {}, // The plain text stays.
    );
    return () => {
      current = false;
    };
  }, [code, known]);

  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => setStatus(""), 2000);
    return () => clearTimeout(timer);
  }, [status]);

  // Colours that belong to earlier code are never shown.
  const lines = result && result.code === code && result.language === known ? result.lines : null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setStatus("Copied");
    } catch {
      setStatus("Copy failed");
    }
  };

  return (
    <div className="code-block overflow-hidden rounded-lg border border-line">
      <div className="flex items-center justify-end gap-2 border-b border-line bg-surface py-1 pr-1 pl-3 text-xs text-muted">
        {language && <span className="mr-auto">{language}</span>}
        <span role="status">{status}</span>
        <button type="button" onClick={copy} className="rounded-md px-3 py-1.5 hover:bg-line hover:text-fg active:scale-[0.97]">
          Copy
        </button>
      </div>
      <pre>
        <code>
          {lines
            ? lines.map((line, row) => (
                <Fragment key={row}>
                  {row > 0 && "\n"}
                  {line.map((token, column) => (
                    <span key={column} style={token.htmlStyle as CSSProperties}>
                      {token.content}
                    </span>
                  ))}
                </Fragment>
              ))
            : code}
        </code>
      </pre>
    </div>
  );
}
