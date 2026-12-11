module.exports = {
  plugins: {
    tailwindcss: {},
    // Per-theme color remapping (see lib/themes.json). Must run after Tailwind.
    "./postcss-themes.js": {},
    autoprefixer: {},
  },
}
