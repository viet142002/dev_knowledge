// Types for public/theme.js.
type Theme = "light" | "dark" | "system";

interface Window {
  devspaceTheme: {
    get(): Theme;
    set(theme: Theme): void;
  };
}
