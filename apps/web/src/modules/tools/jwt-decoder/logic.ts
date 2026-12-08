import { decodeBase64 } from "../encoding";
import { formatJson, MAX_JSON_CHARS } from "../json-formatter/logic";

export type JwtStatus = "valid" | "expired" | "not-yet-valid" | "no-expiry";

export interface TimeClaim {
  name: "exp" | "iat" | "nbf";
  seconds: number;
  iso: string;
  relative: string;
}

export type JwtResult =
  | { ok: true; header: unknown; payload: unknown; claims: TimeClaim[]; status: JwtStatus }
  | { ok: false; error: string };

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 31_536_000],
  ["month", 2_592_000],
  ["day", 86_400],
  ["hour", 3600],
  ["minute", 60],
  ["second", 1],
];
const relativeFormat = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

export function relativeTime(seconds: number, now: number): string {
  const offset = seconds - now / 1000;
  const [unit, size] = UNITS.find(([, size]) => Math.abs(offset) >= size) ?? UNITS.at(-1)!;
  return relativeFormat.format(Math.round(offset / size), unit);
}

// The largest time a Date can hold; toISOString throws beyond it.
const MAX_DATE_MS = 8.64e15;

function decodePart(encoded: string, name: "header" | "payload"): unknown {
  let text: string;
  try {
    text = decodeBase64(encoded);
  } catch {
    throw new Error(`The ${name} is not valid Base64URL`);
  }
  // formatJson refuses what would be too deep or too large to pretty-print in the page.
  // shortcut: JSON.parse rounds integers above 2^53, use a lossless parser if exact large ids matter.
  const pretty = formatJson(text, 2);
  if (pretty.ok) return JSON.parse(pretty.output);
  throw new Error(`The ${name} is ${pretty.error.line ? "not valid JSON" : "too deeply nested or too large to show"}`);
}

export function decodeJwt(input: string, now = Date.now()): JwtResult {
  if (input.length > MAX_JSON_CHARS) return { ok: false, error: "The token is larger than 1 MB" };
  const parts = input.trim().replace(/^bearer\s+/i, "").replace(/\s/g, "").split(".");
  if (parts.length !== 3) return { ok: false, error: "A JWT has three parts separated by dots" };
  let header: unknown;
  let payload: unknown;
  try {
    header = decodePart(parts[0]!, "header");
    payload = decodePart(parts[1]!, "payload");
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }

  const values = (payload ?? {}) as Record<string, unknown>;
  const claims = (["exp", "iat", "nbf"] as const).flatMap((name): TimeClaim[] => {
    const seconds = values[name];
    if (typeof seconds !== "number" || !(Math.abs(seconds * 1000) <= MAX_DATE_MS)) return [];
    return [{ name, seconds, iso: new Date(seconds * 1000).toISOString(), relative: relativeTime(seconds, now) }];
  });
  const at = (name: TimeClaim["name"]) => claims.find((claim) => claim.name === name)?.seconds;
  const exp = at("exp");
  const nbf = at("nbf");
  const status =
    exp !== undefined && exp * 1000 <= now
      ? "expired"
      : nbf !== undefined && nbf * 1000 > now
        ? "not-yet-valid"
        : exp === undefined
          ? "no-expiry"
          : "valid";
  return { ok: true, header, payload, claims, status };
}
