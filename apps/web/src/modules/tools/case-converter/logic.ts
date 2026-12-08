export type CaseStyle = "camel" | "pascal" | "snake" | "kebab" | "constant" | "title" | "lower" | "upper";

export const CASE_STYLES: { style: CaseStyle; label: string }[] = [
  { style: "camel", label: "camelCase" },
  { style: "pascal", label: "PascalCase" },
  { style: "snake", label: "snake_case" },
  { style: "kebab", label: "kebab-case" },
  { style: "constant", label: "CONSTANT_CASE" },
  { style: "title", label: "Title Case" },
  { style: "lower", label: "lower case" },
  { style: "upper", label: "UPPER CASE" },
];

// \p{M} stays with its letter, so accents typed as combining marks do not split a word.
export const splitWords = (input: string): string[] =>
  input
    .replace(/(\p{Ll}\p{M}*)(?=\p{Lu})/gu, "$1 ") // helloWorld
    .replace(/(\p{Lu}\p{M}*)(?=\p{Lu}\p{M}*\p{Ll})/gu, "$1 ") // XMLHttp
    .replace(/(\p{L}\p{M}*)(?=\p{N})|(\p{N})(?=\p{L})/gu, "$1$2 ") // v2, 2F
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean);

const capitalize = (word: string) => word.toLowerCase().replace(/^./u, (first) => first.toUpperCase());

function convertLine(input: string, style: CaseStyle): string {
  if (style === "lower") return input.toLowerCase();
  if (style === "upper") return input.toUpperCase();
  const words = splitWords(input);
  switch (style) {
    case "camel":
      return words.map((word, index) => (index === 0 ? word.toLowerCase() : capitalize(word))).join("");
    case "pascal":
      return words.map(capitalize).join("");
    case "snake":
      return words.join("_").toLowerCase();
    case "kebab":
      return words.join("-").toLowerCase();
    case "constant":
      return words.join("_").toUpperCase();
    case "title":
      return words.map(capitalize).join(" ");
  }
}

// Line by line, so a list of names stays a list.
export const convertCase = (input: string, style: CaseStyle): string =>
  input
    .split("\n")
    .map((line) => convertLine(line, style))
    .join("\n");
