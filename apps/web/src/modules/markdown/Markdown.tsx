import { useEffect, useRef } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import { Link } from "react-router";
import remarkGfm from "remark-gfm";
import { CodeBlock } from "./CodeBlock";
import { rehypeHeadingIds, textOf } from "./headings";
import { Mermaid } from "./Mermaid";
import { safeUrl } from "./urls";

export interface Heading {
  id: string;
  text: string;
  level: number;
}

/** react-markdown hands each component its syntax node, which must not reach the DOM. */
function dom<T extends { node?: unknown }>(props: T): Omit<T, "node"> {
  const copy = { ...props };
  delete copy.node;
  return copy;
}

const heading = (Tag: "h1" | "h2" | "h3" | "h4" | "h5" | "h6"): Components["h1"] =>
  function MarkdownHeading({ children, id, ...props }) {
    return (
      <Tag {...dom(props)} id={id}>
        {children}
        {id?.startsWith("h-") && (
          <Link to={{ hash: id }} aria-label="Link to this section" className="markdown-anchor">
            #
          </Link>
        )}
      </Tag>
    );
  };

const pre = (diagrams: boolean): Components["pre"] =>
  function MarkdownPre({ node, children }) {
    const code = node?.children.find((child) => child.type === "element" && child.tagName === "code");
    if (code?.type !== "element") return <pre>{children}</pre>;
    const classes = Array.isArray(code.properties.className) ? code.properties.className.map(String) : [];
    const language = classes.find((name) => name.startsWith("language-"))?.slice("language-".length) ?? null;
    const text = textOf(code).replace(/\n$/, "");
    if (diagrams && language === "mermaid") return <Mermaid code={text} />;
    return <CodeBlock code={text} language={language} />;
  };

const components: Components = {
  h1: heading("h1"),
  h2: heading("h2"),
  h3: heading("h3"),
  h4: heading("h4"),
  h5: heading("h5"),
  h6: heading("h6"),
  a({ href, children, ...rest }) {
    const props = dom(rest);
    // A blocked URL arrives empty: keep the words, drop the link.
    if (!href) return <span>{children}</span>;
    const url = new URL(href, location.origin);
    if (url.protocol.startsWith("http") && url.origin !== location.origin) {
      // A new tab, so following a link from the editor preview does not leave the editor.
      return (
        <a {...props} href={href} target="_blank" rel="noopener noreferrer">
          {children}
        </a>
      );
    }
    if (href.startsWith("#") || href.startsWith("/")) {
      return (
        <Link {...props} to={href.startsWith("#") ? { hash: href } : url.pathname + url.search + url.hash}>
          {children}
        </Link>
      );
    }
    return (
      <a {...props} href={href}>
        {children}
      </a>
    );
  },
  img({ src, alt, ...props }) {
    return src ? <img {...dom(props)} src={src} alt={alt ?? ""} loading="lazy" /> : <span>{alt}</span>;
  },
  pre: pre(true),
  table(props) {
    return (
      <div className="markdown-table">
        <table {...dom(props)} />
      </div>
    );
  },
};

// For text that must not leave the browser: an image address is a request that can carry it.
// A diagram can name images too, so it stays as source.
const withoutImages: Components = { ...components, img: ({ alt }) => <span>{alt}</span>, pre: pre(false) };

function readHeadings(root: HTMLElement): Heading[] {
  return [...root.querySelectorAll<HTMLElement>('h1[id^="h-"], h2[id^="h-"], h3[id^="h-"]')].map((element) => ({
    id: element.id,
    // The heading's own words, without the "#" link.
    text: [...element.childNodes]
      .filter((child) => !(child instanceof Element && child.classList.contains("markdown-anchor")))
      .map((child) => child.textContent)
      .join("")
      .trim(),
    level: Number(element.tagName[1]),
  }));
}

/** The one renderer for articles and the editor preview. Raw HTML is shown as text, never rendered. */
export default function Markdown({ content, onHeadings, noImages }: {
  content: string;
  onHeadings?(headings: Heading[]): void;
  noImages?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (root.current) onHeadings?.(readHeadings(root.current));
  }, [content, onHeadings]);

  return (
    <div ref={root} className="markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHeadingIds]}
        urlTransform={(url, key) => safeUrl(url, key === "src" ? "src" : "href")}
        components={noImages ? withoutImages : components}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
