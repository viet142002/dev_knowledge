// The theme button and "Recent articles". theme.js (in <head>) owns the choice; this only shows it.
(() => {
  const button = document.querySelector("[data-theme-button]");
  const theme = window.devspaceTheme;
  if (!button || !theme) return;
  const NEXT = { system: "light", light: "dark", dark: "system" };
  const NAMES = { system: "System", light: "Light", dark: "Dark" };
  const show = () => {
    button.textContent = NAMES[theme.get()];
    button.setAttribute("aria-label", `Theme: ${NAMES[theme.get()]}`);
  };
  button.addEventListener("click", () => theme.set(NEXT[theme.get()]));
  window.addEventListener("devspace:theme", show);
  show();
})();

(async () => {
  const box = document.querySelector("[data-recent]");
  if (!box) return;
  try {
    const response = await fetch("/api/v1/knowledge?pageSize=5");
    if (!response.ok) throw new Error(String(response.status));
    const { items } = await response.json();
    if (!items.length) return;
    const list = box.querySelector("ul");
    for (const item of items) {
      const link = document.createElement("a");
      link.className = "link";
      link.href = `/knowledge/${encodeURIComponent(item.slug)}`;
      link.textContent = item.title;
      const row = document.createElement("li");
      row.append(link);
      list.append(row);
    }
    box.hidden = false;
  } catch {
    // The block stays hidden: the library link beside it still works.
  }
})();
