// Loaded before the app so the page never flashes the wrong theme.
// A separate file because the CSP forbids inline scripts.
(function () {
  var KEY = "devspace.theme";
  var THEMES = ["light", "dark", "system"];
  var systemDark = matchMedia("(prefers-color-scheme: dark)");
  var theme = "system";

  // Storage throws when the browser blocks it; the theme then lasts for this page only.
  try {
    var stored = localStorage.getItem(KEY);
    if (THEMES.indexOf(stored) !== -1) theme = stored;
  } catch {
    // keep "system"
  }

  // Tells every control that shows the theme (header button, Settings).
  function announce() {
    window.dispatchEvent(new window.Event("devspace:theme"));
  }

  function apply() {
    var dark = theme === "dark" || (theme === "system" && systemDark.matches);
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
  }

  systemDark.addEventListener("change", apply);
  apply();

  window.devspaceTheme = {
    get: function () {
      return theme;
    },
    set: function (next) {
      theme = next;
      try {
        localStorage.setItem(KEY, next);
      } catch {
        // not persisted
      }
      apply();
      announce();
    },
  };

  // Another tab changed it.
  window.addEventListener("storage", function (event) {
    if (event.key !== KEY) return;
    theme = THEMES.indexOf(event.newValue) !== -1 ? event.newValue : "system";
    apply();
    announce();
  });
})();
