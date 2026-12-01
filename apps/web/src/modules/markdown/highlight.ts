import { PROGRAMMING_LANGUAGES, type ProgrammingLanguage } from "@devspace/shared";
import type { HighlighterCore, LanguageInput } from "shiki/core";

// Written out one by one so that each grammar becomes its own chunk.
const GRAMMARS: Record<ProgrammingLanguage, LanguageInput> = {
  typescript: () => import("@shikijs/langs/typescript"),
  javascript: () => import("@shikijs/langs/javascript"),
  tsx: () => import("@shikijs/langs/tsx"),
  jsx: () => import("@shikijs/langs/jsx"),
  html: () => import("@shikijs/langs/html"),
  css: () => import("@shikijs/langs/css"),
  json: () => import("@shikijs/langs/json"),
  bash: () => import("@shikijs/langs/bash"),
  sql: () => import("@shikijs/langs/sql"),
  python: () => import("@shikijs/langs/python"),
  java: () => import("@shikijs/langs/java"),
  kotlin: () => import("@shikijs/langs/kotlin"),
  swift: () => import("@shikijs/langs/swift"),
  dart: () => import("@shikijs/langs/dart"),
  go: () => import("@shikijs/langs/go"),
  rust: () => import("@shikijs/langs/rust"),
  csharp: () => import("@shikijs/langs/csharp"),
  yaml: () => import("@shikijs/langs/yaml"),
  xml: () => import("@shikijs/langs/xml"),
  markdown: () => import("@shikijs/langs/markdown"),
};

const ALIASES: Record<string, ProgrammingLanguage> = {
  ts: "typescript", js: "javascript", mjs: "javascript", cjs: "javascript", sh: "bash", shell: "bash", zsh: "bash",
  py: "python", kt: "kotlin", golang: "go", rs: "rust", cs: "csharp", "c#": "csharp", yml: "yaml", md: "markdown",
  htm: "html",
};

/** The language to highlight a fence name as, or null for plain text. */
export function resolveLanguage(name: string | null): ProgrammingLanguage | null {
  const key = name?.toLowerCase() ?? "";
  return PROGRAMMING_LANGUAGES.find((language) => language === key) ?? (Object.hasOwn(ALIASES, key) ? ALIASES[key]! : null);
}

export interface Token {
  content: string;
  htmlStyle?: Record<string, string>;
}

// Tokenizing runs on the main thread and its cost grows much faster than the text: a 100 KB line takes minutes.
const MAX_CODE_LENGTH = 30_000;
const MAX_LINE_LENGTH = 1_000;

let shared: Promise<HighlighterCore> | undefined;

async function create() {
  const [{ createHighlighterCore }, { createJavaScriptRegexEngine }, light, dark] = await Promise.all([
    import("shiki/core"),
    import("shiki/engine/javascript"),
    import("@shikijs/themes/github-light"),
    import("@shikijs/themes/github-dark"),
  ]);
  // The JavaScript engine needs no WebAssembly, which the content security policy would block.
  return createHighlighterCore({ themes: [light.default, dark.default], langs: [], engine: createJavaScriptRegexEngine() });
}

/** One array of tokens per line. */
export async function highlight(code: string, language: ProgrammingLanguage): Promise<Token[][]> {
  if (code.length > MAX_CODE_LENGTH) return code.split(/\r?\n/).map((content) => (content ? [{ content }] : []));
  // A failed download must not be remembered, so that a later block can try again.
  shared ??= create().catch((error: unknown) => {
    shared = undefined;
    throw error;
  });
  const highlighter = await shared;
  if (!highlighter.getLoadedLanguages().includes(language)) await highlighter.loadLanguage(GRAMMARS[language]);
  return highlighter.codeToTokens(code, {
    lang: language,
    themes: { light: "github-light", dark: "github-dark" },
    defaultColor: false,
    tokenizeMaxLineLength: MAX_LINE_LENGTH,
  }).tokens;
}
