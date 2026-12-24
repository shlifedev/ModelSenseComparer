// Pixel art is drawn once at native resolution and cached. No asset downloads.
'use strict';
const Art = (() => {
  const { W, H, N, X, Y, pos } = RTS,
    P = 16;
  let rng = 1;
  function rand(n) {
    rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
    return (rng >>> 8) % n;
  }
  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  let ctx;
  function start(w, h) {
    const c = canvas(w, h);
    ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return c;
  }
  function r(x, y, w, h, c) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function box(x, y, w, h, c, edge = '#091520', d = 1) {
    r(x - d, y - d, w + 2 * d, h + 2 * d, edge);
    r(x, y, w, h, c);
  }
  function round(x, y, w, h, d, c) {
    for (let i = 0; i < d; i++) {
      r(x + d - i, y + i, w - 2 * (d - i), 1, c);
      r(x + d - i, y + h - 1 - i, w - 2 * (d - i), 1, c);
    }
    r(x, y + d, w, h - d * 2, c);
  }
  function oval(x, y, w, h, c) {
    for (let i = -h; i <= h; i++) {
      const z = Math.floor(w * Math.sqrt(1 - (i * i) / (h * h + 0.25)));
      r(x - z, y + i, z * 2 + 1, 1, c);
    }
  }
  function line(x, y, X, Y, c, d = 1) {
    const n = Math.max(1, Math.abs(X - x), Math.abs(Y - y));
    for (let i = 0; i <= n; i++) r(x + ((X - x) * i) / n, y + ((Y - y) * i) / n, d, d, c);
  }
  function glow(x, y, d, c) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, d);
    g.addColorStop(0, c);
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.fillRect(x - d, y - d, d * 2, d * 2);
  }
  function noise(x, y, n) {
    const a = Math.floor(x / n),
      b = Math.floor(y / n),
      u = x / n - a,
      v = y / n - b;
    function h(i, j) {
      let z = Math.imul(i + 89, 129763) + Math.imul(j - 51, 318113);
      z = Math.imul(z ^ (z >>> 11), 15897227);
      return (z >>> 24) / 255;
    }
    return (h(a, b) * (1 - u) + h(a + 1, b) * u) * (1 - v) + (h(a, b + 1) * (1 - u) + h(a + 1, b + 1) * u) * v;
  }
  function pine(x, y, s, t) {
    const colors = [
      ['#081d22', '#0d3532', '#165045', '#206754', '#328261', '#62a875'],
      ['#0a2429', '#103633', '#194c3d', '#246344', '#398054', '#69a462'],
      ['#071e2c', '#102f36', '#124547', '#196060', '#298080', '#61a398'],
    ][t];
    oval(x + 4, y + 1, s + 2, 4, '#091f26aa');
    r(x - 1, y - 9, 4, 10, '#152a2b');
    r(x, y - 7, 1, 7, '#785842');
    for (let j = 0; j < 3; j++) {
      const w = s - j * 2,
        h = w + 4,
        top = y - 2 - j * 6 - h;
      for (let i = 0; i < h; i++) {
        const z = Math.floor(((i + 1) * w) / h);
        r(x - z - 1, top + i, 2 * z + 3, 3, colors[0]);
        r(x - z, top + i, 2 * z + 1, 2, colors[1]);
        r(x - z, top + i, z + rand(3), 1, colors[2 + (i < h - 4 ? 1 : 0)]);
        if (i > 2 && i % 4 < 2) r(x - z, top + i, Math.max(1, z - 1), 1, colors[4]);
        if (i > 3 && i % 3 === 0) r(x + 1, top + i, z, 1, colors[2]);
        if (i % 4 === 0) r(x - z - 1, top + i, 2, 1, colors[4]);
      }
      r(x - 1, top, 1, 3, colors[5]);
    }
  }
  function rock(x, y, s, t) {
    const c = t ? ['#162932', '#324749', '#58675f', '#819078'] : ['#142832', '#304750', '#4c6669', '#708480'];
    oval(x + 1, y + 1, s + 2, Math.max(1, s >> 1), '#0a1e2688');
    round(x - s, y - s * 1.4, 2 * s + 1, s + 3, Math.max(1, s >> 1), c[0]);
    round(x - s + 1, y - s * 1.4, 2 * s - 1, s + 1, Math.max(1, s >> 1), c[1]);
    round(x - s + 1, y - s * 1.4, Math.round(s * 1.4), s, Math.max(1, s >> 2), c[2]);
    r(x - s + 2, y - s * 1.4, s, 1, c[3]);
    r(x - s + 1, y - s * 1.4 + 1, 1, s >> 1, c[3]);
  }
  function ground(a) {
    rng = a.seed || 195;
    const w = W * P,
      h = H * P,
      c = start(w, h);
    const grass = ['#193c39', '#1e4740', '#244e43', '#2c5849', '#345f4c', '#3c6651', '#466f56', '#50785b', '#58805f'];
    const earth = ['#374e43', '#44584a', '#516150', '#5c6955', '#636f59', '#72795e', '#808064'];
    const water = ['#103c53', '#10435f', '#104d69', '#13546e', '#135f78', '#176982', '#15738a', '#1e8091'];
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        const p = pos(x >> 4, y >> 4),
          t = a.land[p],
          tx = Math.min(x, w - x) / P,
          ty = y / P;
        const n = noise(x, y, 83) * 0.38 + noise(x, y, 35) * 0.34 + noise(x, y, 12) * 0.18 + noise(x, y, 5) * 0.1;
        const trail = Math.min(
          Math.abs(ty - 40 - 1.1 * Math.sin(tx * 0.3)) + (tx < 24 ? 24 - tx : 0),
          Math.abs(tx - 31 - 0.45 * (ty - 40)) + (ty < 31 ? 31 - ty : ty > 46 ? ty - 46 : 0),
          Math.abs(tx - 42 + 2 * Math.cos(ty * 0.23)) + (ty < 15 ? 15 - ty : ty > 65 ? ty - 65 : 0)
        );
        let col;
        if (t === 1)
          col =
            water[
              Math.min(7, Math.floor(noise(x, y * 3, 51) * 4 + noise(x, y, 12) * 2 + Math.max(0, tx < 62 ? 1.5 : 0)))
            ];
        else if ((trail < 0.55 + n * 3.6 && tx > 20 && t !== 3) || n > 0.77)
          col = earth[Math.max(0, Math.min(6, Math.floor(2 + n * 5 - trail * 1.5)))];
        else col = grass[Math.max(0, Math.min(8, Math.floor(n * 10) - (t === 3 ? 3 : 1) + (a.high[p] ? 1 : 0)))];
        r(x, y, 2, 2, col);
      }
    }
    for (let i = 0; i < 134000; i++) {
      const x = rand(w),
        y = rand(h),
        p = pos(x >> 4, y >> 4);
      if (a.land[p] === 1) {
        r(x, y, rand(6) + 2, 1, rand(4) ? '#043b5629' : '#56d1d73d');
        continue;
      }
      const d = rand(7);
      r(x, y, 1 + rand(5), 1 + rand(2), d < 3 ? '#0c2f382b' : '#a4bf7922');
      if (!d) {
        r(x, y - 1, 1, 2, '#92b76877');
        r(x + 2, y, 1, 1, '#97bd7377');
        r(x - 1, y + 1, 4, 1, '#0d312e55');
        if (rand(13) === 0) {
          r(x, y, 1, 1, '#f3cf68');
          r(x + 3, y - 2, 1, 1, '#df9d4d');
        }
      }
    }
    for (let p = 0; p < N; p++) {
      const x = X(p) * P,
        y = Y(p) * P;
      if (a.high[p]) {
        if (!a.high[p + W]) {
          for (let j = 0; j < 16; j += 2) {
            const h = 5 + rand(4);
            r(x + j, y + 15, 2, h, '#192e34');
            r(x + j, y + 15, 2, h - 2, rand(3) ? '#485955' : '#364c50');
            r(x + j, y + 14 - rand(2), 2, 2, '#8b9870');
          }
        }
        if (!a.high[p - 1] || !a.high[p + 1]) {
          const z = x + (!a.high[p - 1] ? 0 : 15);
          r(z, y, 2, 16, '#1b3536');
          r(z - 1, y, 1, 16, '#829361');
        }
        if (!a.high[p - W]) r(x, y, 16, 2, '#829361');
      }
      if (a.land[p] !== 1 && a.land[p] !== 2) continue;
      for (const s of [-1, 1]) {
        if (![1, 2].includes(a.land[p + s])) {
          const z = x + (s === 1 ? 16 : 0);
          for (let i = 0; i < 16; i++) {
            let l = rand(4);
            r(z - 5, y + i, 10, 1, '#182f32');
            r(z - 2, y + i, 6, 1, rand(3) ? '#556964' : '#485651');
            r(z + s * 3 - 2, y + i, 4, 1, '#8e9670');
            r(z - s * (5 + l) - 2, y + i, l + 3, 1, '#43a5a5');
            if (rand(2)) r(z - s * 9 + rand(3), y + i, 2, 1, '#81dacf');
          }
        }
        if (a.land[p + W * s] === 0) r(x, y + (s === 1 ? 14 : 0), 16, 3, '#4a8581');
      }
    }
    if (a.mode === 'stress') {
      r(0, 0, w, 23 * P, '#0d223595');
      r(0, 57 * P, w, h - 57 * P, '#0d223595');
      r(0, 23 * P, 40 * P, 34 * P, '#0d223595');
      r(88 * P, 23 * P, 40 * P, 34 * P, '#0d223595');
      for (let x = 39; x <= 88; x++)
        for (let y = 22; y <= 57; y++) {
          if (x !== 39 && x !== 88 && y !== 22 && y !== 57) continue;
          const l = x * P,
            t = y * P;
          box(l, t + 3, 15, 11, '#34485a');
          r(l, t + 3, 15, 2, '#6b8494');
          r(l + 2, t + 6, 12, 4, '#192e40');
          for (let j = 0; j < 3; j++)
            line(l + 3 + j * 4, t + 9, l + 5 + j * 4, t + 6, (x + y) % 4 ? '#50606a' : '#ffbe56', 2);
        }
    }
    if (a.land[pos(63, 40)] === 2) {
      const x = 60 * P,
        y = 37 * P;
      r(x - 5, y + 4, 138, 99, '#102b39');
      for (let i = 0; i < 8; i++)
        for (let j = 0; j < 6; j++) {
          let l = x + i * 16,
            t = y + j * 16;
          r(l, t, 16, 16, '#243947');
          r(l, t, 15, 15, '#60727b');
          r(l + 1, t + 1, 14, 14, '#435864');
          for (let k = 0; k < 3; k++) r(l + 2, t + 3 + k * 4, 11, 1, '#364a57');
          if (j === 2 && i % 2) r(l + 1, t + 15, 13, 2, '#e5c771');
        }
      for (let j of [y - 3, y + 92]) {
        box(x - 4, j, 136, 6, '#344d58');
        r(x - 4, j, 136, 2, '#9ba6a3');
        for (let i = 0; i <= 8; i++) {
          let l = x + i * 16;
          box(l - 3, j - 2, 6, 8, '#566d79');
          r(l - 2, j - 2, 4, 2, '#fdb442');
          r(l - 1, j + 2, 3, 1, '#172e3b');
        }
      }
    }
    for (let p = 0; p < N; p++) {
      const x = X(p) * P,
        y = Y(p) * P,
        t = a.land[p];
      if (t === 3) {
        pine(x + rand(8), y + rand(8) + 5, 7 + rand(5), rand(3));
        if (rand(5)) pine(x + rand(8) + 9, y + 15 + rand(4), 6 + rand(5), rand(3));
      } else if (t === 4) {
        for (let j = 0; j < 3; j++) rock(x + rand(15), y + rand(12) + 6, 4 + rand(6), rand(2));
      } else if (!t && rand(24) === 0) rock(x + rand(12), y + rand(12), 2 + rand(2), rand(2));
    }
    return c;
  }
  const ink = '#07121f',
    dark = '#112137',
    mid = '#34495d',
    lit = '#708493',
    silver = '#a3b4bf',
    white = '#e4f3e9',
    cyan = '#64fcff',
    gold = '#ffc644';
  function palette(s) {
    return s
      ? ['#592341', '#a63749', '#e5474e', '#ff7053', '#ffb67a']
      : ['#122c64', '#184caf', '#2375ef', '#42aeff', '#97e4ff'];
  }
  function crystal(x, y, h, w, t) {
    const c = t
      ? ['#733321', '#c16621', '#f39221', '#ffc347', '#fff1a0']
      : ['#124462', '#087ca6', '#08bed5', '#35f3fe', '#d1ffff'];
    for (let i = 0; i < h; i++) {
      const a = Math.min(w, Math.round(i * 0.8), h - i + 1),
        z = x + Math.floor((h - i) * 0.2);
      r(z - a - 1, y - h + i, 2 * a + 3, 2, ink);
      r(z - a, y - h + i, a * 2 + 1, 1, c[0]);
      r(z - a, y - h + i, a + 1, 1, c[i < h - w ? 2 : 1]);
      r(z, y - h + i, Math.max(1, a - 1), 1, c[i < w ? 4 : 1]);
      if (i < h - w) r(z - 1, y - h + i, 1, 1, c[3]);
      if (i < 6 + w) r(z - a, y - h + i, 1, 1, c[4]);
    }
  }
  function resource(t) {
    const c = start(64, 64);
    oval(33, 40, 27, 15, '#0b282caa');
    oval(31, 38, 24, 13, '#1b3036');
    for (let i = 0; i < 20; i++) rock(rand(38) + 12, rand(19) + 30, 2 + rand(4), 0);
    for (const [x, y, h, w] of [
      [14, 33, 15, 4],
      [23, 32, 20, 5],
      [43, 35, 20, 5],
      [32, 35, 28, 6],
      [16, 42, 15, 4],
      [25, 46, 22, 5],
      [38, 45, 17, 4],
      [48, 41, 13, 4],
      [32, 50, 12, 4],
      [20, 49, 10, 3],
    ])
      crystal(x, y, h, w, t);
    glow(32, 29, 31, t ? '#ff8c1744' : '#0df9ff44');
    return c;
  }
  function building(k, s) {
    const c = start(100, 100),
      b = palette(s),
      light = s ? '#ffac65' : cyan;
    const n = k === 6 ? 40 : k === 10 ? 17 : 24;
    oval(53, 60, n + 4, Math.floor(n * 0.67), '#05142080');
    function deck(x, y, w, h, color, d = 3) {
      round(x - 2, y - 2, w + 4, h + 8, d + 1, ink);
      round(x, y + 4, w, h, d, dark);
      round(x, y + 2, w, h, d, mid);
      round(x, y, w, h, d, color);
      r(x + d, y, w - d * 2, 1, silver);
      r(x, y + d, 1, h - d * 2, lit);
      r(x + d, y + h - 1, w - d * 2, 1, dark);
    }
    function vent(x, y, w, h) {
      box(x, y, w, h, dark, lit);
      for (let i = 0; i < h - 1; i += 2) r(x + 1, y + i, w - 2, 1, mid);
    }
    function tower(x, y, h) {
      box(x - 1, y - h, 2, h, mid);
      r(x - 1, y - h, 1, h, silver);
      r(x - 1, y - h - 2, 2, 2, '#ff7542');
      r(x - 3, y - 3, 6, 4, ink);
      r(x - 2, y - 4, 4, 3, b[2]);
    }
    function stripe(x, y, w) {
      r(x, y, w, 4, ink);
      r(x + 1, y + 1, w - 2, 1, light);
      for (let i = 4; i < w - 2; i += 5) r(x + i, y, 1, 3, mid);
    }
    function pad(x, y, w, h) {
      deck(x, y, w, h, b[0]);
      round(x + 1, y + 1, w - 2, h - 5, 2, b[2]);
      r(x + 2, y + 1, w - 4, 2, b[3]);
      r(x + 3, y + 4, w - 6, 1, b[1]);
      r(x + 2, y + 4, 1, h - 9, b[4]);
      stripe(x + 2, y + h - 5, w - 4);
    }
    function symbol(x, y) {
      for (let i = 0; i < 6; i++) {
        r(x - 6 + i, y + i, 3, 2, white);
        r(x + 4 - i, y + i, 3, 2, white);
      }
      r(x - 1, y, 3, 3, light);
    }
    if (k === 6) {
      deck(14, 35, 72, 40, mid, 9);
      deck(22, 32, 56, 41, b[1], 7);
      for (const x of [14, 72]) {
        pad(x, 31, 14, 18);
        pad(x - 2, 55, 18, 19);
        vent(x + 3, 38, 8, 5);
        r(x + 2, 60, 10, 3, b[4]);
        box(x + 1, 70, 12, 5, mid);
        r(x + 3, 71, 7, 2, gold);
      }
      deck(28, 30, 44, 33, b[2], 8);
      deck(32, 25, 36, 30, mid, 6);
      stripe(32, 57, 36);
      r(38, 61, 24, 13, ink);
      for (let i = 0; i < 4; i++) r(40, 63 + i * 2, 20, 1, lit);
      for (const x of [33, 61]) {
        r(x, 63, 6, 13, b[0]);
        r(x, 62, 6, 8, b[2]);
        r(x + 1, 71, 4, 2, light);
      }
      for (let i = 0; i < 5; i++) r(40 - i, 73 + i * 2, 20 + 2 * i, 2, i % 2 ? mid : lit);
      round(34, 21, 32, 30, 7, ink);
      round(35, 21, 30, 28, 7, b[1]);
      round(36, 20, 28, 25, 7, b[3]);
      round(37, 21, 26, 23, 6, b[2]);
      round(39, 23, 22, 19, 5, b[0]);
      round(40, 23, 20, 17, 4, dark);
      symbol(50, 28);
      for (let i = 0; i < 4; i++) {
        r(36 + i * 8, 46, 4, 2, light);
        r(26 + i * 15, 58, 2, 2, white);
      }
      tower(26, 37, 25);
      tower(69, 35, 16);
      tower(73, 35, 11);
      line(19, 21, 32, 16, lit, 2);
      r(23, 18, 6, 2, silver);
      glow(50, 57, 17, '#41daff44');
    } else if (k === 7) {
      deck(27, 35, 46, 33, mid, 5);
      pad(28, 32, 12, 31);
      pad(60, 32, 12, 31);
      deck(40, 30, 20, 23, b[2]);
      symbol(50, 35);
      stripe(39, 51, 22);
      box(41, 56, 18, 11, dark);
      for (let i = 0; i < 4; i++) r(42, 56 + i * 2, 16, 1, lit);
      tower(34, 41, 17);
      vent(62, 39, 8, 11);
      r(44, 65, 12, 2, gold);
      r(41, 69, 18, 2, lit);
    } else if (k === 8) {
      deck(26, 36, 48, 30, mid);
      pad(28, 33, 15, 29);
      pad(57, 37, 15, 26);
      for (let x of [46, 56, 66]) {
        box(x - 3, 27, 7, 17, mid);
        r(x - 2, 27, 2, 16, lit);
        box(x - 4, 26, 9, 5, silver);
        r(x - 3, 27, 7, 3, ink);
        r(x - 2, 28, 5, 1, '#ff8338');
      }
      deck(38, 41, 24, 15, b[1]);
      vent(42, 44, 16, 7);
      stripe(38, 54, 24);
      box(38, 58, 24, 10, dark);
      for (let i = 0; i < 6; i++) r(40 + i * 4, 60, 2, 6, i % 2 ? gold : '#fa8733');
      r(36, 68, 28, 2, lit);
      glow(49, 64, 15, '#ff8d2455');
    } else if (k === 9) {
      deck(29, 41, 42, 22, mid);
      for (let x of [31, 45, 59]) {
        pad(x, 34, 10, 25);
        r(x + 2, 40, 6, 3, white);
        r(x + 2, 45, 6, 8, b[1]);
      }
      stripe(34, 62, 32);
      tower(36, 39, 10);
    } else {
      deck(34, 43, 32, 19, mid, 5);
      pad(37, 43, 26, 14);
      deck(41, 36, 18, 14, b[2], 4);
      r(45, 39, 11, 2, b[4]);
      r(44, 42, 7, 4, b[0]);
      for (let y of [39, 45]) {
        const x = s ? 26 : 54;
        box(x, y, 19, 3, mid);
        r(x, y, 18, 1, silver);
        box(s ? 25 : 69, y - 1, 5, 5, dark);
        r(s ? 25 : 69, y, 5, 1, lit);
      }
      stripe(44, 51, 12);
    }
    return c;
  }
  const patterns = [
    [
      '    00000',
      '   0855550',
      '  00012320000',
      ' 054400004450',
      ' 034455553330',
      ' 0125aa552210',
      ' 002588852000',
      '  011222110',
      '  050000050',
      '  000   000',
    ],
    [
      '    00000',
      '   0344430',
      '   04222310',
      '  001666660',
      ' 0451000110',
      ' 03220110000000',
      ' 01134455555880',
      '  0012250000000',
      '   0888110',
      '   0510050',
      '  0110 0110',
      '  0000 0000',
    ],
    [
      '    000000',
      '  004555510',
      ' 0910588850',
      ' 0810111100',
      ' 0903444330000',
      ' 0803222588590',
      ' 0901222510000',
      ' 000011110',
      '   0510510',
      '  011000110',
      '  0000 0000',
    ],
    [
      '  0000 00000',
      '  0550005550',
      ' 001344433100',
      ' 0422266200450',
      ' 0421166600330',
      ' 0122222200110',
      ' 001111111100',
      '  0550005550',
      '  0000 00000',
    ],
    [
      ' 000000000000',
      ' 055555555550',
      ' 010333333310',
      ' 001444444210',
      ' 012336660000000',
      ' 012221125555550',
      ' 012211110000000',
      ' 001222222210',
      ' 010111111110',
      ' 055555555550',
      ' 000000000000',
    ],
    [
      '     00000',
      '    0555550',
      '    0566660',
      '   00111100',
      '  03444220000000',
      '  01225556666660',
      '  01144100000000',
      '   0511110',
      '   0100510',
      '  011000110',
      '  0000 0000',
    ],
  ];
  function sprite(k, s, flip, step) {
    const c = start(18, 18),
      b = palette(s);
    const colors = [ink, b[0], b[2], b[3], b[4], lit, s ? '#ffebad' : cyan, silver, gold, '#ff742f', white];
    if (flip) {
      ctx.translate(18, 0);
      ctx.scale(-1, 1);
    }
    oval(9, 14, 7, k === 4 ? 3 : 2, '#0614269c');
    const pat = patterns[k];
    pat.forEach((row, y) => {
      for (let x = 0; x < row.length; x++)
        if (row[x] !== ' ') {
          let dx = step && k !== 0 && k !== 4 && k !== 3 && y >= pat.length - 2 ? (x < 6 ? 1 : -1) : 0;
          r(x + 1 + dx, y + 15 - pat.length, 1, 1, colors[parseInt(row[x], 16)]);
        }
    });
    return c;
  }
  function portrait(k, s = 0) {
    if (k >= 6) return buildings[s][k];
    const c = start(56, 56),
      b = palette(s);
    if (k === 0 || k === 3 || k === 4) {
      ctx.drawImage(sprites[s][k][0], -6, -6, 68, 68);
      return c;
    }
    const steel = k === 5 ? [dark, mid, lit, silver, white] : b;
    round(1, 38, 53, 31, 10, ink);
    round(5, 38, 45, 24, 8, b[1]);
    for (const x of [0, 40]) {
      round(x, 40, 17, 21, 5, ink);
      round(x + 1, 41, 15, 20, 5, b[2]);
      r(x + 4, 42, 9, 2, b[4]);
      r(x + 3, 47, 11, 2, b[1]);
      r(x + 6, 51, 5, 2, white);
    }
    round(10, 7, 34, 34, 7, ink);
    round(12, 8, 30, 30, 7, steel[1]);
    round(14, 7, 28, 20, 6, steel[2]);
    r(19, 8, 17, 2, steel[4]);
    r(15, 12, 3, 6, steel[3]);
    r(23, 12, 2, 6, steel[3]);
    r(34, 12, 2, 6, steel[1]);
    round(15, 19, 32, 15, 4, ink);
    round(17, 21, 28, 10, 3, dark);
    round(20, 22, 24, 7, 2, k === 2 ? '#ff6b17' : '#008aae');
    r(23, 23, 19, 3, k === 2 ? gold : cyan);
    r(25, 23, 13, 1, white);
    r(14, 18, 30, 2, steel[3]);
    r(9, 22, 6, 11, b[1]);
    r(10, 23, 3, 6, b[3]);
    round(16, 30, 26, 14, 4, ink);
    round(17, 31, 24, 10, 4, steel[1]);
    r(18, 32, 5, 4, steel[3]);
    round(25, 33, 14, 11, 2, dark);
    for (let i = 0; i < 3; i++) r(27 + i * 4, 35, 2, 6, lit);
    if (k === 2) {
      round(8, 30, 11, 11, 2, ink);
      r(10, 32, 7, 7, gold);
    }
    if (k === 5) {
      r(11, 4, 2, 20, lit);
      r(10, 3, 4, 3, cyan);
    }
    return c;
  }
  const buildings = [[], []],
    sprites = [[], []],
    portraits = [[], []],
    ores = [resource(0), resource(1)];
  for (let s = 0; s <= 1; s++) {
    for (let k = 0; k <= 10; k++) {
      if (k >= 6) buildings[s][k] = building(k, s);
      else sprites[s][k] = [0, 1, 2, 3].map((i) => sprite(k, s, i & 1, i & 2));
      portraits[s][k] = portrait(k, s);
    }
  }
  function gem(t) {
    const c = start(20, 20);
    crystal(8, 19, 18, 6, t);
    crystal(15, 19, 10, 3, t);
    return c;
  }
  return { canvas, ground, P, sprites, buildings, portraits, ores, gems: [gem(0), gem(1)] };
})();
