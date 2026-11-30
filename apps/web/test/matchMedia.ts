const state = new Map<string, boolean>();
const listeners = new Map<string, Set<() => void>>();

export function installMatchMedia() {
  state.clear();
  listeners.clear();
  window.matchMedia = (query: string) => {
    const set = listeners.get(query) ?? new Set<() => void>();
    listeners.set(query, set);
    return {
      media: query,
      get matches() { return state.get(query) ?? false; },
      addEventListener: (_: string, fn: () => void) => { set.add(fn); },
      removeEventListener: (_: string, fn: () => void) => { set.delete(fn); },
    } as unknown as MediaQueryList;
  };
}

export function setMedia(query: string, matches: boolean) {
  state.set(query, matches);
  listeners.get(query)?.forEach((fn) => fn());
}
