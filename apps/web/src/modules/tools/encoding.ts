export function encodeBase64(text: string, urlSafe = false): string {
  // One char per byte; spreading a large array into fromCharCode would overflow the stack.
  const base64 = btoa(Array.from(new TextEncoder().encode(text), (byte) => String.fromCharCode(byte)).join(""));
  return urlSafe ? base64.replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "") : base64;
}

export function decodeBase64(text: string): string {
  try {
    const binary = atob(text.replace(/\s/g, "").replaceAll("-", "+").replaceAll("_", "/"));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    throw new Error("Not valid Base64");
  }
}
