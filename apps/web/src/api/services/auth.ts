import { endpoints } from "../endpoints";
import { request } from "../httpClient";

export const authService = {
  /** Whether the visitor is signed in. Throws when the answer is missing or malformed. */
  async me(signal?: AbortSignal): Promise<boolean> {
    const body = await request<{ authenticated?: unknown }>(endpoints.auth.me, { signal });
    if (typeof body.authenticated !== "boolean") throw new Error("Unexpected sign-in status");
    return body.authenticated;
  },
  logout: (): Promise<void> => request<void>(endpoints.auth.logout, { method: "POST" }),
};
