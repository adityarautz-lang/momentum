# Momentum Task Tracker

A smooth and emotionally rewarding productivity app built with:
- Next.js
- TailwindCSS
- Framer Motion

## Getting Started

```bash
npm install
npm run dev
```

Open:
http://localhost:3000

## Vision

Designed around:
- Momentum
- Pride in progress
- Emotional reward loops
- Smooth transitions
- Low-friction task capture
## Themes

Colors are themed through a small token ladder instead of per-component styles.

- `lib/theme-steps.json` defines the tokens: neutral `n0` (white) to `n16`
  (near-black) and accent `a0` (soft tint), `a1` (light), `a2` (base), `a3`
  (strong). `postcss-themes.js` sorts every neutral or blue color in the
  compiled CSS into one of these steps by lightness.
- `lib/themes.json` holds the themes. Each theme hand-authors all 17 neutral
  and 4 accent values for its `light` and `dark` mode. The app sets
  `data-theme` and `data-mode` on `<html>`.
- To add a theme, copy the `sapphire` entry, change the values, and set
  `id`, `name`, `description`, `mode` (preferred mode), `accent` and
  `preview` (page, surface and accent swatches).
- With no themes listed, the plugin emits nothing and the Appearance card is hidden.
- Green, red, amber and violet status colors are never remapped.
- Optional per-theme flags: `monochrome` folds every non-red, non-neutral color
  (greens, ambers, violets) into gray and every red into the theme's accent;
  per-mode `onAccent` sets the text color on solid accent fills (use it for
  very light accents such as neon).
