import { paletteNames } from './source/palette-names'

export const themeInitScript = `(function () {
  var root = document.documentElement;
  var storedTheme = null;
  var storedPalette = null;
  try {
    storedTheme = localStorage.getItem('uw-theme');
    storedPalette = localStorage.getItem('uw-palette');
  } catch (error) {}

  var isSystemDark = matchMedia('(prefers-color-scheme: dark)').matches;
  var isDarkMode = storedTheme === 'dark' || (storedTheme !== 'light' && isSystemDark);

  root.dataset.theme = isDarkMode ? 'dark' : 'light';
  if (${JSON.stringify(paletteNames)}.indexOf(storedPalette) !== -1) {
    root.dataset.palette = storedPalette;
  }
})();`
