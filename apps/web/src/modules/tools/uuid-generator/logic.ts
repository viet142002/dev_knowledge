export const MIN_UUIDS = 1;
export const MAX_UUIDS = 100;

export interface UuidOptions {
  uppercase: boolean;
  noDashes: boolean;
}

export function clampCount(count: number): number {
  if (!Number.isFinite(count)) return MIN_UUIDS;
  return Math.min(MAX_UUIDS, Math.max(MIN_UUIDS, Math.floor(count)));
}

export function formatUuid(uuid: string, { uppercase, noDashes }: UuidOptions): string {
  const joined = noDashes ? uuid.replaceAll("-", "") : uuid;
  return uppercase ? joined.toUpperCase() : joined;
}

export function generateUuids(count: number, options: UuidOptions): string[] {
  return Array.from({ length: clampCount(count) }, () => formatUuid(crypto.randomUUID(), options));
}
