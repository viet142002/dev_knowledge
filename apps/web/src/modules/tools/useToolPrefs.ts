import { useMemo, useSyncExternalStore } from "react";
import { toolById } from "./registry";

export const MAX_RECENT = 8;
const RECENT = "devspace.tools.recent";
const FAVORITES = "devspace.tools.favorites";

// Holds a value only while storage refuses to take it.
const unsaved = new Map<string, string>();
// useSyncExternalStore needs the same array back for the same stored string.
const parsed = new Map<string, { raw: string | null; ids: string[] }>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

function readRaw(key: string): string | null {
  const pending = unsaved.get(key);
  if (pending !== undefined) return pending;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function parse(raw: string | null): string[] {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === "string"))] : [];
  } catch {
    return [];
  }
}

function read(key: string): string[] {
  const raw = readRaw(key);
  let entry = parsed.get(key);
  if (!entry || entry.raw !== raw) parsed.set(key, (entry = { raw, ids: parse(raw) }));
  return entry.ids;
}

function write(key: string, ids: string[]) {
  const raw = JSON.stringify(ids);
  try {
    localStorage.setItem(key, raw);
    unsaved.delete(key);
  } catch {
    unsaved.set(key, raw);
  }
  notify();
}

// Another tab changed storage; a null key means it was cleared.
function onStorage({ key }: StorageEvent) {
  if (key === null) unsaved.clear();
  else unsaved.delete(key);
  notify();
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

const touch = (id: string) => write(RECENT, [id, ...read(RECENT).filter((other) => other !== id)].slice(0, MAX_RECENT));

function toggleFavorite(id: string) {
  const ids = read(FAVORITES);
  write(FAVORITES, ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]);
}

/** For tests: forgets what only lives in memory. */
export const resetToolPrefs = () => unsaved.clear();

// Unknown ids are hidden here but stay in storage, so a tool that comes back is still listed.
function useStoredTools(key: string) {
  const ids = useSyncExternalStore(subscribe, () => read(key));
  return useMemo(() => ids.filter((id) => toolById(id)), [ids]);
}

export function useToolPrefs() {
  return { recent: useStoredTools(RECENT), favorites: useStoredTools(FAVORITES), touch, toggleFavorite };
}
