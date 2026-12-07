export type EpochUnit = "auto" | "s" | "ms";
export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

const BAD_DATE = "Use YYYY-MM-DD HH:mm:ss";
// A day inside years 0001 to 9999, so that every zone still writes the year with four digits.
const MIN_MS = Date.parse("0001-01-02T00:00:00Z");
const MAX_MS = Date.parse("9999-12-30T23:59:59.999Z");

const inRange = (ms: number): Parsed<number> =>
  ms >= MIN_MS && ms <= MAX_MS ? { ok: true, value: ms } : { ok: false, error: "Out of range" };

export function parseEpoch(input: string, unit: EpochUnit): Parsed<number> {
  const text = input.trim();
  if (!text) return { ok: false, error: "Enter a timestamp" };
  if (!/^[+-]?\d+(\.\d+)?$/.test(text)) return { ok: false, error: "Not a number" };
  const number = Number(text);
  const isMs = unit === "ms" || (unit === "auto" && Math.abs(number) >= 1e11);
  return inRange(Math.round(isMs ? number : number * 1000));
}

export function formatInZone(ms: number, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(ms);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)!.value;
  return `${part("year").padStart(4, "0")}-${part("month")}-${part("day")} ${part("hour")}:${part("minute")}:${part("second")}`;
}

export function describeInstant(ms: number, timeZone: string): { iso: string; utc: string; zoned: string } {
  const date = new Date(ms);
  return { iso: date.toISOString(), utc: date.toUTCString(), zoned: formatInZone(ms, timeZone) };
}

const asUtc = (dateTime: string) => Date.parse(`${dateTime.replace(" ", "T")}Z`);

export function parseDateTime(input: string, timeZone: string): Parsed<number> {
  const text = input.trim();
  const wall = /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(text) ? asUtc(text) : NaN;
  // Date.parse rolls 30 February over to March, so the date must read back as written.
  if (Number.isNaN(wall) || new Date(wall).toISOString().slice(0, 19) !== text.replace(" ", "T")) {
    return { ok: false, error: BAD_DATE };
  }
  const range = inRange(wall);
  if (!range.ok) return range;
  const offset = (ms: number) => asUtc(formatInZone(ms, timeZone)) - ms;
  // The second pass corrects a guess that landed on the other side of a clock change.
  return inRange(wall - offset(wall - offset(wall)));
}

export function localZone(): string {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return zone && zone !== "Etc/Unknown" ? zone : "UTC";
}

// The local zone is added because the browser's list may spell it another way (Asia/Saigon).
export function timeZones(): string[] {
  const known = Intl.supportedValuesOf?.("timeZone") ?? [];
  return [...new Set(["UTC", localZone(), ...known])];
}
