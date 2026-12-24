# @unwreck/core

## 2.0.0

### Major Changes

- 93b1e48: Write `tokens.json` in the stable DTCG 2025.10 format. Color, dimension and duration values are now objects instead of CSS strings.

### Minor Changes

- c549a21: Add `getPalette()`, `setPalette()` and a `palettes` list to `@unwreck/core/theme`. The init script restores the stored palette before first paint, and `subscribe()` callbacks receive the palette as a second argument. A callback with its own second parameter must be updated.
- 3acde0c: Add two palettes, Unburnt (copper, with seagreen on deep teal in dark) and Unlit (cool blue on charcoal, with a light mode called Unclouded). Import `@unwreck/core/palettes/unburnt` or `@unwreck/core/palettes/unlit` and set `data-palette` on `<html>`. Each palette sets its own body font: IBM Plex Sans in Unburnt and Ubuntu Mono in Unlit, both loaded by your app.

### Patch Changes

- f451591: Keep durations at zero on nested `data-theme` elements when the user prefers reduced motion.

## 1.1.0

### Minor Changes

- 62a05ae: Add `border-control`, a border token that reaches 3:1 on every surface, and darken the light focus ring to do the same.
- 5dd8267: Ship the italic styles of Inter and JetBrains Mono, so browsers no longer fake them.
- f5e182a: Ship Inter 4.1 as the sans font. Earlier versions shipped Inter Tight under the Inter name, so text now sets wider.
- 90f0241: Split fonts by script with `unicode-range`. English pages now download about 195 KB of fonts instead of 511 KB. The width axis of Bricolage Grotesque is pinned to 100.
- 860c69a: Map duration, z-index, font weight, line height and letter spacing tokens to Tailwind utilities.

### Patch Changes

- 06c6d91: Match the display font fallback to Bricolage Grotesque, so headings move less when the font loads.
- b32a3e9: Add the MIT license file and correct the motion durations in the README.
- 83b996f: Move the reset into `@layer base` so Tailwind utilities and app styles override it.
- 267d91e: Keep `*-on-solid` text at 4.5:1 or better on `*-solid-hover` by moving hover away from the text color. Disabled text in the dark theme is slightly darker.
- 1c05ad1: Emit literal Tailwind breakpoints so `sm:` to `2xl:` classes generate valid media queries.
- 5180f52: Follow the system theme at first paint when `localStorage` is blocked.
- 3977189: Notify `subscribe()` callbacks when `setTheme()` runs in the same tab.
- 062efcf: Keep the theme runtime working when `localStorage` is blocked, and return safe defaults without a DOM.
- d5ab67f: Include every emitted custom property in `TokenName`, so `cssVar()` accepts font, line height, letter spacing, z-index, breakpoint and numbered color tokens.
