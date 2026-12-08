export type UrlMode = "component" | "full";

export function encodeUrl(text: string, mode: UrlMode): string {
  try {
    return mode === "full" ? encodeURI(text) : encodeURIComponent(text);
  } catch (error) {
    if (error instanceof URIError) throw new Error("Text contains an unpaired surrogate", { cause: error });
    throw error;
  }
}

export function decodeUrl(text: string, mode: UrlMode): string {
  try {
    return mode === "full" ? decodeURI(text) : decodeURIComponent(text);
  } catch (error) {
    if (error instanceof URIError) throw new Error("Malformed % sequence", { cause: error });
    throw error;
  }
}
