export const THEME_KEY = "cb-theme";

export type ThemeChoice = "light" | "dark";

export function systemTheme(): ThemeChoice {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function readTheme(): ThemeChoice {
  if (typeof window === "undefined") return "light";
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === "dark" || saved === "light") return saved;
  return systemTheme();
}

export function applyTheme(theme: ThemeChoice) {
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "dark" ? "#10241c" : "#d5ebe3");
}

export function writeTheme(theme: ThemeChoice) {
  localStorage.setItem(THEME_KEY, theme);
  applyTheme(theme);
}
