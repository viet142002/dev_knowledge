import { useState } from "react";

const OPTIONS: { value: Theme; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

export function SettingsPage() {
  const [theme, setTheme] = useState(() => window.devspaceTheme.get());
  const choose = (next: Theme) => {
    window.devspaceTheme.set(next);
    setTheme(next);
  };

  return (
    <>
      <h1 className="text-2xl font-semibold">Settings</h1>
      <fieldset className="mt-6">
        <legend className="font-medium">Theme</legend>
        <div className="mt-2 space-y-1">
          {OPTIONS.map(({ value, label }) => (
            <label key={value} className="flex items-center gap-2 py-1">
              <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => choose(value)} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
