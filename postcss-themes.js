/**
 * PostCSS plugin: theme tokens.
 *
 * The app styles surfaces with hardcoded Tailwind colors (bg-[#F6F8FB],
 * border-white/[0.08], text-[#667085] ...). Rather than rewriting every
 * class, this plugin runs on the compiled CSS and sorts each color into
 * a small, named token ladder:
 *
 *   neutral n0..n16   white -> near-black, by lightness
 *   accent  a0..a3    soft tint, light, base, strong
 *
 * Every declaration using such a color is cloned once under
 * html[data-theme] and reads  var(--mh-<token>, <default>).
 *
 * A theme (lib/themes.json) hand-authors the value of every token for
 * its "light" and "dark" mode; the app sets data-theme and data-mode
 * on <html>. With no data-theme the default stylesheet is untouched.
 * Colors that are neither neutral nor blue (greens, reds, ambers,
 * violets) are status colors and are never remapped.
 *
 * Step boundaries live in lib/theme-steps.json.
 */
const config = require("./lib/themes.json");
const steps = require("./lib/theme-steps.json");

const hexToRgb = (hex) => {
  let value = hex.replace("#", "");

  if (value.length === 3) {
    value = value
      .split("")
      .map((char) => char + char)
      .join("");
  }

  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
};

const rgbToHsl = ([r, g, b]) => {
  r /= 255;
  g /= 255;
  b /= 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;

  if (d === 0) return [0, 0, l];

  const s = d / (1 - Math.abs(2 * l - 1));
  let h;

  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;

  h *= 60;
  if (h < 0) h += 360;

  return [h, s, l];
};

/*
 * Returns the token id for a color, or null for colors that must
 * never change (pure black scrims, status colors, violets...).
 */
const tokenFor = (rgb, includeOther = false) => {
  const [h, s, l] = rgbToHsl(rgb);
  const chroma = (Math.max(...rgb) - Math.min(...rgb)) / 255;

  let kind = null;

  if (l < 0.02 && s < 0.1) {
    return null; /* black scrims and shadows */
  } else if (s < 0.1) {
    kind = "neutral";
  } else if (h >= 195 && h <= 250) {
    /*
     * Cool slates and blues. Near-whites and dark slates have high
     * relative saturation but almost no color: treat them as neutral.
     */
    kind =
      s < 0.45 || chroma < 0.05 || l < 0.3 ? "neutral" : "accent";
  }

  /*
   * Monochrome themes also fold every remaining hue (greens, ambers,
   * violets...) into the neutral ladder.
   */
  let lightness = l;

  /*
   * Monochrome themes: every red joins the theme's own accent ladder,
   * so pale red tints become neutral and strong reds become the theme red.
   */
  if (!kind && includeOther && s >= 0.1 && (h < 15 || h > 345)) {
    kind = "accent";
  }

  if (!kind && includeOther && h >= 15 && h <= 345) {
    kind = "neutral";

    /* Perceptual luma, so a pale green becomes a pale gray. */
    lightness =
      (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
  }

  if (!kind) return null;

  const step = steps[kind].find((entry) => lightness >= entry.minL);

  return step ? step.id : null;
};

const HEX_RE = /#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g;
const RGB_RE =
  /rgba?\(\s*(\d{1,3})(?:\s*,\s*|\s+)(\d{1,3})(?:\s*,\s*|\s+)(\d{1,3})\s*(?:(?:,|\/)\s*((?:[^()]|\([^()]*\))+?))?\s*\)/g;

const fallbackByToken = {};

[...steps.neutral, ...steps.accent].forEach((entry) => {
  fallbackByToken[entry.id] = hexToRgb(entry.fallback).join(" ");
});

const tokenVar = (token) =>
  `var(--mh-${token}, ${fallbackByToken[token]})`;

module.exports = () => ({
  postcssPlugin: "momentuhm-themes",

  Once(root, { Rule, Declaration }) {
    /* Only the global Tailwind stylesheet. */
    const file = root.source && root.source.input.file;

    if (!file || !/globals\.css$/.test(file)) return;

    /* No themes defined: emit nothing so the default stylesheet is untouched. */
    if (!config.themes || config.themes.length === 0) return;

    const monochromeThemes = config.themes.filter(
      (theme) => theme.monochrome
    );

    const rewrite = (value, includeOther = false) => {
      let changed = false;

      let next = value.replace(HEX_RE, (match, digits) => {
        if (digits.length === 8) return match;

        const token = tokenFor(hexToRgb(digits), includeOther);

        if (!token) return match;

        changed = true;
        return `rgb(${tokenVar(token)})`;
      });

      next = next.replace(RGB_RE, (match, r, g, b, alpha) => {
        const rgb = [Number(r), Number(g), Number(b)];

        if (rgb.some((n) => n > 255)) return match;

        const token = tokenFor(rgb, includeOther);

        if (!token) return match;

        changed = true;

        return alpha
          ? `rgb(${tokenVar(token)} / ${alpha.trim()})`
          : `rgb(${tokenVar(token)})`;
      });

      return changed ? next : null;
    };

    const clones = [];

    root.walkRules((rule) => {
      if (
        rule.parent &&
        rule.parent.type === "atrule" &&
        /keyframes$/i.test(rule.parent.name)
      ) {
        return;
      }

      if (rule.selector.includes("*")) return;
      if (rule.selector.includes("::backdrop")) return;
      if (/^(html|body|:root)\b/.test(rule.selector.trim())) return;

      const changedDecls = [];
      const monoDecls = [];

      rule.walkDecls((decl) => {
        const next = rewrite(decl.value);

        if (next !== null) {
          changedDecls.push({ prop: decl.prop, value: next });
        }

        if (monochromeThemes.length > 0) {
          const mono = rewrite(decl.value, true);

          if (mono !== null && mono !== next) {
            monoDecls.push({ prop: decl.prop, value: mono });
          }
        }
      });

      if (changedDecls.length > 0) {
        const selector = rule.selectors
          .map((part) => `html[data-theme] ${part}`)
          .join(", ");

        clones.push({ rule, selector, decls: changedDecls });
      }

      /*
       * "On accent" text: themes with a very light accent (a neon, say)
       * define onAccent per mode. Any element with a solid accent fill
       * then also gets that text color, so labels stay readable.
       */
      const solidAccentFill = (theme) => {
        let found = false;

        rule.walkDecls("background-color", (decl) => {
          const value =
            (theme.monochrome ? rewrite(decl.value, true) : null) ||
            rewrite(decl.value);

          if (
            value &&
            /--mh-a[23],/.test(value) &&
            value.includes("var(--tw-bg-opacity")
          ) {
            found = true;
          }
        });

        return found;
      };

      config.themes.forEach((theme) => {
        ["light", "dark"].forEach((mode) => {
          const palette = theme[mode];

          if (!palette || !palette.onAccent) return;
          if (!solidAccentFill(theme)) return;

          /* Extra attribute selector outranks text-white and friends. */
          const selector = rule.selectors
            .map(
              (part) =>
                `html[data-theme="${theme.id}"][data-mode="${mode}"] ${part}`
            )
            .join(", ");

          clones.push({
            rule,
            selector,
            decls: [
              { prop: "color", value: `rgb(var(--mh-on-accent))` },
            ],
          });
        });
      });

      /* Monochrome themes override with the stricter mapping. */
      if (monoDecls.length > 0) {
        monochromeThemes.forEach((theme) => {
          const selector = rule.selectors
            .map((part) => `html[data-theme="${theme.id}"] ${part}`)
            .join(", ");

          clones.push({ rule, selector, decls: monoDecls });
        });
      }
    });

    /* Insert clones after their source rule so media queries keep structure. */
    const cursor = new Map();

    clones.forEach(({ rule, selector, decls }) => {
      const clone = new Rule({ selector });

      decls.forEach(({ prop, value }) => {
        clone.append(new Declaration({ prop, value }));
      });

      /* Keep several clones of one rule in the order they were made. */
      (cursor.get(rule) || rule).after(clone);
      cursor.set(rule, clone);
    });

    /* Hand-authored token values: one block per theme and mode. */
    config.themes.forEach((theme) => {
      ["light", "dark"].forEach((mode) => {
        const palette = theme[mode];

        if (!palette) return;

        /*
         * Light is the base block, so a theme without data-mode still
         * renders. Dark overrides it when data-mode="dark".
         */
        const selector =
          mode === "light"
            ? `html[data-theme="${theme.id}"]`
            : `html[data-theme="${theme.id}"][data-mode="dark"]`;

        const block = new Rule({ selector });

        const add = (entry, hex) => {
          if (!hex) return;

          block.append(
            new Declaration({
              prop: `--mh-${entry.id}`,
              value: hexToRgb(hex).join(" "),
            })
          );
        };

        steps.neutral.forEach((entry, index) =>
          add(entry, palette.n && palette.n[index])
        );

        steps.accent.forEach((entry, index) =>
          add(entry, palette.a && palette.a[index])
        );

        add({ id: "on-accent" }, palette.onAccent);

        root.append(block);
      });
    });
  },
});

module.exports.postcss = true;
