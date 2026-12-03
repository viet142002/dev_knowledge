import { useTheme } from "../../layout/ThemeButton";
import { PANEL } from "../../ui";

const OPTIONS: { value: Theme; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

export function SettingsPage() {
  const theme = useTheme();

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Settings</h1>
      <fieldset className={`${PANEL} mt-6 max-w-sm`}>
        <legend className="px-1 font-medium">Theme</legend>
        <div className="mt-2 space-y-1">
          {OPTIONS.map(({ value, label }) => (
            <label key={value} className="flex items-center gap-2 py-1">
              <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => window.devspaceTheme.set(value)} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
