export const themeInitScript = `(function () {
  var storedTheme = null;
  try {
    storedTheme = localStorage.getItem('uw-theme');
  } catch (error) {}

  var isSystemDark = matchMedia('(prefers-color-scheme: dark)').matches;
  var isDarkMode = storedTheme === 'dark' || (storedTheme !== 'light' && isSystemDark);

  document.documentElement.dataset.theme = isDarkMode ? 'dark' : 'light';
})();`
