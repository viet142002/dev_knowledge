import { encodeBase64Url } from "hono/utils/encode";

// Hono keeps the "=" padding; PKCE verifiers must not contain it.
export const base64Url = (bytes: ArrayBufferLike): string => encodeBase64Url(bytes).replace(/=+$/, "");

export const randomToken = (): string => base64Url(crypto.getRandomValues(new Uint8Array(32)).buffer);

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
