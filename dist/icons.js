const glyphs = {
  today: 'M5 3h13q2 0 2 2v14q0 2-2 2H6q-2 0-2-2V5q0-2 2-2M8 3v18m4-13h4m-4 4h3',
  history: 'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2',
  favorites: 'M12 2l3 6.5 7 1-5 5 1.2 7L12 18l-6.2 3.5 1.2-7-5-5 7-1Z',
  settings:
    'm10 2-.8 2.3-2 .9L5 4.4 2.5 8.6 4.4 10v4l-1.9 1.4L5 19.6l2.2-.8 2 .9L10 22h4l.8-2.3 2-.9 2.2.8 2.5-4.2-1.9-1.4v-4l1.9-1.4L19 4.4l-2.2.8-2-.9L14 2ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  sun: 'M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M21 14A9.3 9.3 0 0 1 10 3a9.3 9.3 0 1 0 11 11Z',
  system: 'M2 4h20v14H2ZM8 21h8m-4-3v3',
  add: 'M5 12h14M12 5v14',
  calendar:
    'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7.5 3v4m9-4v4M3 10h18m-13 5h1m4 0h1',
  scan: 'M3 8V4h4m10 0h4v4M3 16v4h4m10 0h4v-4M7 8v8m3-8v8m4-8v8m3-8v8',
  next: 'm9 6 6 6-6 6',
  prev: 'm15 6-6 6 6 6',
  fire: 'M13 2c1 6-6 7-4 12-2 0-3-2-3-4-5 8 1 12 6 12 8 0 11-9 1-20Z',
  lock: 'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
};
function icon(name, size = 20) {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${glyphs[name]}"/></svg>`;
}
