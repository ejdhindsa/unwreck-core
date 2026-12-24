---
"@unwreck/core": minor
---

Add `getPalette()`, `setPalette()` and a `palettes` list to `@unwreck/core/theme`. The init script restores the stored palette before first paint, and `subscribe()` callbacks receive the palette as a second argument. A callback with its own second parameter must be updated.
