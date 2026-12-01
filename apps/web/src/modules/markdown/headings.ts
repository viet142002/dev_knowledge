import { slugify } from "@devspace/shared";
import type { Element, Nodes, Root } from "hast";

export const textOf = (node: Nodes): string =>
  node.type === "text" ? node.value : "children" in node ? node.children.map(textOf).join("") : "";

/** Gives each heading an ID. The "h-" prefix keeps a heading like "Content" off the page's own IDs. */
export function rehypeHeadingIds() {
  return (tree: Root) => {
    const used = new Set<string>();
    const walk = (node: Root | Element) => {
      for (const child of node.children) {
        if (child.type !== "element") continue;
        // The footnote heading already has the ID its references point at.
        if (/^h[1-6]$/.test(child.tagName) && !child.properties.id) {
          const base = `h-${slugify(textOf(child)) || "section"}`;
          let id = base;
          for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
          used.add(id);
          child.properties.id = id;
        }
        walk(child);
      }
    };
    walk(tree);
  };
}
