import { Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";

const subscribe = (onChange: () => void) => {
  window.addEventListener("devspace:theme", onChange);
  return () => window.removeEventListener("devspace:theme", onChange);
};
export const useTheme = () => useSyncExternalStore(subscribe, () => window.devspaceTheme.get());

const THEMES = {
  system: { label: "System", Icon: Monitor, next: "light" },
  light: { label: "Light", Icon: Sun, next: "dark" },
  dark: { label: "Dark", Icon: Moon, next: "system" },
} as const;

export function ThemeButton() {
  const { label, Icon, next } = THEMES[useTheme()];
  return (
    <button
      type="button"
      aria-label={`Theme: ${label}`}
      title={`Theme: ${label}`}
      onClick={() => window.devspaceTheme.set(next)}
      className="inline-flex size-9 shrink-0 items-center justify-center rounded-md hover:bg-surface"
    >
      <Icon aria-hidden="true" size={18} />
    </button>
  );
}
