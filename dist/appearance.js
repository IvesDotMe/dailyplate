const deviceDark = matchMedia('(prefers-color-scheme: dark)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const modes = { system: 'Device', light: 'Light', dark: 'Dark' };
const palettes = { pine: 'Pine', tide: 'Ocean', plum: 'Plum' };
let mode = 'system',
  palette = 'pine';
try {
  const saved = JSON.parse(localStorage.getItem('dailyplate.appearance'));
  if (Object.hasOwn(modes, saved?.mode)) mode = saved.mode;
  if (Object.hasOwn(palettes, saved?.palette)) palette = saved.palette;
} catch {}
function applyAppearance() {
  const dark = mode === 'system' ? deviceDark.matches : mode === 'dark';
  document.documentElement.dataset.mode = dark ? 'dark' : 'light';
  document.documentElement.dataset.palette = palette;
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(
    document.documentElement,
  )
    .getPropertyValue('--bg')
    .trim();
}
deviceDark.addEventListener('change', applyAppearance);
applyAppearance();
