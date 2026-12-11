import themeConfig from "./themes.json";

/*
 * Theme definitions are shared with the PostCSS plugin
 * (postcss-themes.js), which generates the actual color rules.
 */
export type ThemeOption = {
  id: string;
  name: string;
  description: string;
  mode: "light" | "dark";
  accent: string;
  preview: string[];
};

export const DEFAULT_THEME_ID = themeConfig.defaultTheme.id;

export const THEME_OPTIONS: ThemeOption[] = [
  themeConfig.defaultTheme as ThemeOption,
  ...(themeConfig.themes as ThemeOption[]),
];

export const getThemeById = (id: unknown): ThemeOption =>
  THEME_OPTIONS.find((theme) => theme.id === id) ?? THEME_OPTIONS[0];
