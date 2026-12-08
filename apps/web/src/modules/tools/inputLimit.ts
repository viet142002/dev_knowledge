const MAX_INPUT_CHARS = 5_000_000;

/** Converts on every keystroke on the main thread, so very large text is refused first. */
export function capped(text: string, convert: () => { result: string; error?: string }): { result: string; error?: string } {
  if (text.length > MAX_INPUT_CHARS) return { result: "", error: "Input is too large (limit: 5,000,000 characters)" };
  return convert();
}
