import { z } from "zod";
import { base64Url } from "./crypto";

const tokenSchema = z.object({ access_token: z.string().min(1) });
const userSchema = z.object({ id: z.number().int().positive() });

export async function pkceChallenge(verifier: string): Promise<string> {
  return base64Url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
}

export function authorizeUrl(input: { clientId: string; redirectUri: string; state: string; challenge: string }): string {
  const url = new URL("https://github.com/login/oauth/authorize");
  url.search = new URLSearchParams({
    client_id: input.clientId,
    redirect_uri: input.redirectUri,
    state: input.state,
    code_challenge: input.challenge,
    code_challenge_method: "S256",
  }).toString();
  return url.toString();
}

// Error messages carry the status only: they are logged, and bodies can hold tokens.
const unexpected = (step: string, status: number) => new Error(`GitHub ${step}: unexpected response, status ${status}`);

async function readJson(res: Response, step: string): Promise<unknown> {
  if (!res.ok) throw unexpected(step, res.status);
  return res.json().catch(() => { throw unexpected(step, res.status); });
}

/** Returns null when GitHub refuses the code; throws on any other unexpected response. */
export async function fetchGitHubUserId(input: {
  clientId: string; clientSecret: string; code: string; verifier: string; redirectUri: string;
}): Promise<number | null> {
  const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json" },
    body: new URLSearchParams({
      client_id: input.clientId,
      client_secret: input.clientSecret,
      code: input.code,
      code_verifier: input.verifier,
      redirect_uri: input.redirectUri,
    }),
  });
  const tokenBody = await readJson(tokenResponse, "token");
  if (typeof tokenBody === "object" && tokenBody !== null && "error" in tokenBody) return null;
  const token = tokenSchema.safeParse(tokenBody);
  if (!token.success) throw unexpected("token", tokenResponse.status);

  const userResponse = await fetch("https://api.github.com/user", {
    headers: {
      Authorization: `Bearer ${token.data.access_token}`,
      Accept: "application/vnd.github+json",
      // The GitHub API rejects requests without one, and Workers send none by default.
      "User-Agent": "DevSpace",
    },
  });
  const user = userSchema.safeParse(await readJson(userResponse, "user"));
  if (!user.success) throw unexpected("user", userResponse.status);
  return user.data.id;
}
