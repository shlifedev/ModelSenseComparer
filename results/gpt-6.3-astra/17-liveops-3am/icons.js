'use strict';
const glyphs = {
  pulse: 'M2 12h5l3-9 4 18 3-9h5',
  history: 'M3 11a9 9 0 1 1 2 7M3 4v7h6M12 7v5l3 2',
  book: 'M6 3h13v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm-2 16a2 2 0 0 1 2-2h13M9 7h6M9 11h4',
  search: 'M17 10.5a6.8 6.8 0 1 1-13.6 0 6.8 6.8 0 1 1 13.6 0ZM16 16l5 5',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M21 13a9 9 0 0 1-10-10A9.1 9.1 0 1 0 21 13Z',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 4.8 2.4Q12 12.5 12 14m0 3v.1',
  link: 'M9 15l6-6M10 6l2-2a5.6 5.6 0 0 1 8 8l-2 2M6 10l-2 2a5.6 5.6 0 0 0 8 8l2-2',
  file: 'M6 2h9l5 5v13q0 2-2 2H6q-2 0-2-2V4q0-2 2-2ZM14 2v6h6M8 12h8M8 16h6',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  down: 'M6 9l6 6 6-6',
  right: 'M9 6l6 6-6 6',
  close: 'M5 5l14 14M5 19 19 5',
  warning:
    'M10.3 4 2 18.5A1.7 1.7 0 0 0 3.5 21h17a1.7 1.7 0 0 0 1.5-2.5L13.7 4a2 2 0 0 0-3.4 0ZM12 9v5m0 3v.1',
  ok: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM7.5 12l3 3 6-6',
  check: 'M4 12l5 5L20 6',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2',
  expand: 'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5',
  shrink: 'M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6',
  layers: 'm12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
  flag: 'M5 22V3c4-4 10 4 15 0v11c-5 4-11-4-15 0',
  box: 'm12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
  bell: 'M4 16c2-3 1.5-4.5 2-8a6 6 0 0 1 12 0c.5 3.5 0 5 2 8a1 1 0 0 1-1 1.5H5A1 1 0 0 1 4 16Zm6 4a2.5 2.5 0 0 0 4 0',
  reset: 'M3 11a9 9 0 1 1 2 7M3 4v7h7',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v6m0-10v.2',
  correlation:
    'M9 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM21 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM9 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM9 7l6 4M9 17l6-4',
  drag: 'M2 12h20M6 8l-4 4 4 4M18 8l4 4-4 4',
  cursor: 'M4 3l6 18 2-8 8-3zM13 13l7 7',
  mouse: 'M5 9a7 7 0 1 1 14 0v6a7 7 0 1 1-14 0zM12 6v4',
  server: 'M3 3h18v7H3zM3 14h18v7H3zM6 6.5h.1M6 17.5h.1',
  offline: 'M2 2l20 20M4 6l-2 2m5-3a16 16 0 0 1 15 3M6 12q1-2 4-2m4 0 4 2m-9 4q3-3 6 0m-3 4v.1',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  play: 'M6 4v16l14-8z',
  pause: 'M7 5v14m10 0V5',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  eye: 'M2 12q10-16 20 0-10 16-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  upRight: 'M6 18 18 6M7 6h11v11',
  note: 'M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4',
  bars: 'M4 20V9m6 11V3m6 17V7m6 13v-6',
  radio:
    'M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM7 7a7 7 0 0 0 0 10m10-10a7 7 0 0 1 0 10M4 4a11 11 0 0 0 0 16M20 4a11 11 0 0 1 0 16',
};
const icon = (key, n = 18) =>
  `<svg aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${glyphs[key]}"/></svg>`;
const $ = (id) => document.getElementById(id);
document.querySelectorAll('[data-icon]').forEach((e) => (e.outerHTML = icon(e.dataset.icon)));
