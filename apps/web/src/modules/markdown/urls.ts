const PROTOCOLS = { href: ["http:", "https:", "mailto:"], src: ["https:"] };

/** The URL when it may be used, otherwise "". Resolved as the browser would, so disguised schemes are seen. */
export function safeUrl(url: string, kind: "href" | "src"): string {
  let parsed: URL;
  try {
    parsed = new URL(url, location.origin);
  } catch {
    return "";
  }
  // An image may also come from this site, which is plain http in local development.
  const ownImage = kind === "src" && parsed.protocol === location.protocol && parsed.origin === location.origin;
  return ownImage || PROTOCOLS[kind].includes(parsed.protocol) ? url : "";
}
