export function foldText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase();
}

const CAMEL_BOUNDARY = /(?<=[\p{Ll}\p{N}])(?=\p{Lu})|(?<=\p{Lu})(?=\p{Lu}\p{Ll})/u;

/** Folded words for search; a camelCase word also yields its parts, so "useDebounce" matches "debounce". */
export function normalizeText(input: string): string {
  const words: string[] = [];
  for (const word of input.normalize("NFC").match(/[\p{L}\p{N}]+/gu) ?? []) {
    words.push(foldText(word));
    const parts = word.split(CAMEL_BOUNDARY);
    if (parts.length > 1) words.push(...parts.map(foldText));
  }
  return words.join(" ");
}

export function slugify(input: string): string {
  return foldText(input)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
