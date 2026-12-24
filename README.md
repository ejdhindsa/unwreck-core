# unwreck-core

unwreck-core is the design system foundation for everything under the `unwreck` brand. It's the source of truth for colors, type, spacing and motion across all my projects, so I stop rebuilding the same buttons and color logic every time I start something new.

It takes a small set of design primitives (colors, typography, spacing, shadows, motion) and compiles them into whatever format a given repo needs: CSS custom properties, a Tailwind v4 theme, W3C DTCG tokens, or typed TypeScript constants.

---

## What is this?

The goal was to make the architecture the actual product, not just a pile of hex codes. Every output format (CSS, Tailwind, JSON, TS) is generated from one source instead of hand maintained separately.

- **Perceptual OKLCH color scales.** Colors are generated in OKLCH using [Culori](https://culorijs.org/), 12 steps per scale with contrast that progresses uniformly instead of me eyeballing it.
- **Automated WCAG contrast solver.** Solid steps (buttons, badges) get run through the solver at build time to enforce a 4.5:1 minimum on text fills, in both light and dark mode. If an accent doesn't clear it, the emitter adjusts the foreground token instead of me catching it later.
- **Multi target emitters.** One source of truth outputs CSS variables (`--uw-*`), a Tailwind v4 `@theme inline` config, DTCG JSON, and typed TS constants.
- **Zero FOUC theme manager.** Handles `light` / `dark` / `system` preferences synced across tabs via `localStorage`. There's also a Vite plugin that kills the flash of unstyled content on first paint.

## Why was this made?

I kept rebuilding the same buttons, cards and color logic for every project on the unwreck roadmap, and it was never consistent. Slightly different grays each time, no shared source of truth, contrast I never actually verified.

My internship's internal `vue-core` package is where the idea came from, but I wanted something framework agnostic from the start since not everything I build is Vue.

The real reason though was accessibility. I got tired of manually checking contrast ratios every time I picked a new accent color. Baking the contrast solver into the generator means I pick an anchor color once and the system guarantees the rest is readable.

---

## Distribution Targets

All artifacts are built into `packages/core/dist`:

| Target            | Import Path                 | Output File          | Description                                                            |
| :---------------- | :-------------------------- | :------------------- | :--------------------------------------------------------------------- |
| **CSS Variables** | `@unwreck/core/css`         | `dist/tokens.css`    | `:root`, `[data-theme="light"]`, and `[data-theme="dark"]` tokens.     |
| **Tailwind v4**   | `@unwreck/core/tailwind`    | `dist/tailwind.css`  | `@theme inline` mappings and dark mode variant.                        |
| **Palettes**      | `@unwreck/core/palettes/*`  | `dist/palettes/*`    | Extra color palettes, one file each.                                   |
| **CSS Reset**     | `@unwreck/core/reset`       | `dist/reset.css`     | Modern CSS reset with reduced motion defaults.                         |
| **Fonts**         | `@unwreck/core/fonts.css`   | `dist/fonts/all.css` | Self hosted variable fonts with metric matched fallbacks.              |
| **TypeScript**    | `@unwreck/core`             | `dist/index.js`      | Strongly typed token values, `cssVar()` helper, and `TokenName` union. |
| **Theme Runtime** | `@unwreck/core/theme`       | `dist/theme.js`      | Theme preference getter/setter, listeners, and DOM reader.             |
| **Vite Plugin**   | `@unwreck/core/vite`        | `dist/vite.js`       | Injects blocking theme initialization script into `<head>`.            |
| **DTCG JSON**     | `@unwreck/core/tokens.json` | `dist/tokens.json`   | Standard W3C Design Tokens Community Group JSON format.                |

---

## Getting Started

### 1. Installation

```bash
pnpm add @unwreck/core
# or
npm install @unwreck/core
```

### 2. CSS Setup

Import the reset, fonts and token variables into your application entrypoint:

```ts
import "@unwreck/core/reset";
import "@unwreck/core/fonts.css";
import "@unwreck/core/css";
```

Or via plain CSS:

```css
@import "@unwreck/core/reset";
@import "@unwreck/core/fonts.css";
@import "@unwreck/core/css";
```

The reset lives in `@layer base`, so your own unlayered CSS and Tailwind utilities override it in any import order. The exceptions are its two `!important` rules, for `[hidden]` and for reduced motion.

### 3. Tailwind CSS v4 Setup

If you're using Tailwind v4, import the theme definition in your main stylesheet:

```css
@import "tailwindcss";
@import "@unwreck/core/css";
@import "@unwreck/core/tailwind";
```

This maps the tokens to Tailwind utilities for color, radius, shadow, type (`text-*`, `font-*`, `leading-*`, `tracking-*`), motion (`duration-*`, `ease-*`), stacking (`z-modal`) and breakpoints. It also gives you the `@custom-variant dark` matching `[data-theme="dark"]`.

### 4. Vite Plugin (Prevent Flash of Unstyled Theme)

In `vite.config.ts`, add the `unwreck` plugin to inject a synchronous theme resolver into the HTML `<head>` before render:

```ts
import { defineConfig } from "vite";
import { unwreck } from "@unwreck/core/vite";

export default defineConfig({
  plugins: [unwreck()],
});
```

---

## Token Subsystems

### 1. Color Engine

The color system is built from 6 primary scales. Each scale defines light and dark modes across 12 perceptual steps:

- **`brand`** (Anchor: `#439124` in the default palette): Primary brand accents.
- **`neutral`** (Derived from brand with low chroma in the default palette): Tinted structural grays.
- **`success`** (Anchor: `#12A150`): Positive states and confirmations (guaranteed dark text on solid).
- **`warning`** (Anchor: `#D9A000`): Cautions and alerts (guaranteed dark text on solid).
- **`danger`** (Anchor: `#D62C2C`): Errors and destructive actions (guaranteed light text on solid).
- **`info`** (Anchor: `#2E7FD4`): Informational highlights and guidance.

#### The 12-Step Scale Roles

|  Step  | Role                     | Intended Usage                                                                                 |
| :----: | :----------------------- | :--------------------------------------------------------------------------------------------- |
| **1**  | App Canvas Background    | Base page background (`--uw-bg-canvas`)                                                        |
| **2**  | Subtle Background        | Code wells, hovered canvas (`--uw-bg-subtle`)                                                  |
| **3**  | Component Surface        | Cards, panels, input backgrounds (`--uw-bg-surface`, `*-bg`)                                   |
| **4**  | Component Surface Hover  | Hover state for cards and subtle buttons (`*-bg-hover`)                                        |
| **5**  | Component Surface Active | Active/pressed state for subtle elements (`--uw-bg-surface-active`)                            |
| **6**  | Subtle Border            | Low contrast dividers and separators (`--uw-border-subtle`)                                    |
| **7**  | Component Border         | Card outlines, decorative borders (`--uw-border-default`, `*-border`)                          |
| **8**  | Strong Border            | Hovered card outlines, stronger separators (`--uw-border-strong`)                              |
| **9**  | Solid Accent             | Primary buttons, filled badges (`*-solid`), guaranteed 4.5:1 minimum against `*-on-solid`      |
| **10** | Solid Accent Hover       | Hovered state for primary buttons (`*-solid-hover`), same 4.5:1 minimum against `*-on-solid`   |
| **11** | High-Contrast Text       | Colored badges, link text, labels (`*-fg`), guaranteed 4.5:1 minimum against steps 1 to 3      |
| **12** | Maximum-Contrast Text    | Primary body text, headings (`--uw-fg-default`), guaranteed 7.0:1 minimum against steps 1 to 2 |

Steps 6 to 8 are below 3:1 on some surfaces, so do not use them as the only edge of a control. For inputs, checkboxes and other controls use `--uw-border-control`. It is solved to reach 3:1 (WCAG 1.4.11) on every `--uw-bg-*` surface in both themes. `--uw-focus-ring` reaches 3:1 on the same surfaces.

#### Universal Accent Pattern (7 Tokens per Scale)

Every color scale exposes the same 7 token component API:

```css
var(--uw-{scale}-bg)          /* Step 3: subtle component background */
var(--uw-{scale}-bg-hover)    /* Step 4: subtle background hover */
var(--uw-{scale}-border)      /* Step 7: decorative border */
var(--uw-{scale}-solid)       /* Step 9: solid fill */
var(--uw-{scale}-solid-hover) /* Step 10: solid fill hover */
var(--uw-{scale}-fg)          /* Step 11: readable text on subtle surfaces */
var(--uw-{scale}-on-solid)    /* Solved accessible text on solid fill */
```

#### Palettes

A palette is a full set of colors with its own light and dark mode:

| `data-palette`     | Light     | Dark     | Brand color                |
| :----------------- | :-------- | :------- | :------------------------- |
| `unmown` (default) | Unmown    | Untamed  | Green                      |
| `unburnt`          | Unburnt   | Unmoored | Copper, seagreen in dark   |
| `unlit`            | Unclouded | Unlit    | Deep blue, ice blue in dark |

`unmown` is part of `@unwreck/core/css`. Import the others when you need them, and set the attribute on `<html>`:

```css
@import "@unwreck/core/css";
@import "@unwreck/core/palettes/unlit";
```

```html
<html data-palette="unlit"></html>
```

Light and dark still come from `data-theme`, so the theme runtime and Tailwind's `dark:` variant work with every palette. All palettes pass the same contrast tests.

- Each palette has its own body font. `unburnt` uses IBM Plex Sans and `unlit` uses Ubuntu Mono. Load them in your app, for example with `@fontsource-variable/ibm-plex-sans`, `@fontsource/ubuntu-mono/400.css` and `@fontsource/ubuntu-mono/700.css`. Without them, text uses Inter and JetBrains Mono.
- The heading font is Bricolage Grotesque in every palette. Set it on your headings with `var(--uw-font-display)` or Tailwind's `font-display`. Other headings use the body font.
- Set `data-palette` on `<html>` only. Nested palettes are not supported. A nested `data-theme` is.
- `tokens.json` and the TypeScript `tokens` object contain only `unmown`.
- In `unburnt`, copper is close to `danger` and seagreen is close to `success`. Give status messages an icon or a label as well as a color.

### 2. Typography & Fonts

Three self hosted variable font families, with fallback metric overrides (`ascent-override`, `descent-override`, `size-adjust`) matched to each font so text barely moves when the font loads:

- **Sans:** Inter (`--uw-font-sans`)
- **Display:** Bricolage Grotesque (`--uw-font-display`). Its letter widths change with font size, so its fallback is tuned for bold headings at 48px and is within about 4% from 24px to 80px.
- **Mono:** JetBrains Mono (`--uw-font-mono`)

Each font is split by script with `unicode-range`, so browsers download only what a page uses. English text needs three files, about 195 KB in total. Latin Extended, Vietnamese, Cyrillic, Greek and symbols load on demand. So do the italics of Inter and JetBrains Mono. Bricolage Grotesque has no italic.

Font sizes from `2xl` through `6xl` use fluid viewport clamping (`clamp(...)`) so they scale smoothly between mobile and desktop.

### 3. Spacing & Radius

- **Space:** 4px grid (`1` = 0.25rem, `2` = 0.5rem, up to `48` = 12rem, plus `px` and `0-5`).
- **Radius:** `none`, `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `full`.

### 4. Elevation & Shadows

Shadows (`sm`, `md`, `lg`) are dynamically tinted in OKLCH using the neutral scale's hue. Light mode gets soft multi layer shadows, dark mode gets deeper black based ones with higher opacity.

### 5. Motion

- **Durations:** `instant` (0ms), `fast` (120ms), `normal` (200ms), `slow` (320ms), `slower` (500ms).
- **Easings:** `standard`, `emphasized`, `decelerate`, `accelerate`.

---

## Runtime Theme API

The theme runtime manages theme preferences and syncs changes across browser tabs:

```ts
import {
  getPalette,
  getPreference,
  palettes,
  setPalette,
  setTheme,
  resolve,
  subscribe,
  readToken,
} from "@unwreck/core/theme";

// Get user preference: 'light' | 'dark' | 'system'
const pref = getPreference();

// Set preference (stored in localStorage under 'uw-theme')
setTheme("dark");

// Resolve current theme against system preference: 'light' | 'dark'
const activeTheme = resolve();

// Subscribe to changes (this tab, other tabs and system OS switches)
const unsubscribe = subscribe((newTheme, newPalette) => {
  console.log("Now showing:", newTheme, newPalette);
});

// Get or set the palette (stored in localStorage under 'uw-palette')
const palette = getPalette();
setPalette("unlit");

// For a theme picker: { name, light, dark, brand }. `light` and `dark` are the display
// names of the two modes, and `brand` holds a swatch color for each.
const options = palettes;

// Read computed CSS variable from the DOM
const primaryColor = readToken("brand-solid");
```

---

## Development & Build

This repository is a monorepo managed with `pnpm`.

```bash
# Install dependencies
pnpm install

# Run contrast test suite (verifies WCAG AA/AAA invariants)
pnpm test

# Generate token files and bundle packages
pnpm run build
```

---

## Releasing

1. Run `pnpm changeset` in each pull request that changes the package.
2. Run `pnpm version:packages` to bump the version and write the changelog, then merge that change to `main`.
3. Start the **Release** workflow on GitHub. It runs `pnpm run verify` and publishes to npm with provenance.

The workflow has no npm token. npm trusts it through the package's **Trusted publishing** settings: GitHub Actions, `ejdhindsa`, `unwreck-core`, `release.yml`, with `npm publish` allowed.

---

## NPM Registry

This is a real published npm package, not something you have to clone and build yourself.

Package page: [@unwreck/core on npm](https://www.npmjs.com/package/@unwreck/core)

Check there for the current version and the full list of exported subpaths (`/css`, `/palettes/*`, `/tailwind`, `/reset`, `/fonts.css`, `/theme`, `/vite`, `/tokens.json`). If you're consuming this in another unwreck project, pin to a specific version instead of `latest` for now. Early releases might still shift step values as I tune the contrast solver.

---

## License

The code is MIT licensed. The bundled fonts are licensed separately under the [SIL Open Font License 1.1](https://openfontlicense.org).
