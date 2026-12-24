'use strict';

// All sprites and landscapes are drawn on the same integer grid.
const CampArt = (() => {
  const W = 360,
    H = 260,
    tau = Math.PI * 2,
    round = Math.round;
  let ctx, seed;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const range = (low, high) => low + Math.floor(random() * (high - low + 1));
  const pick = (a) => a[range(0, a.length - 1)];
  function rect(x, y, w, h, col) {
    ctx.fillStyle = col;
    ctx.fillRect(round(x), round(y), round(w), round(h));
  }
  function line(x, y, x1, y1, col, w = 1) {
    const n = Math.max(Math.abs(x1 - x), Math.abs(y1 - y), 1);
    for (let i = 0; i <= n; i++) rect(x + ((x1 - x) * i) / n, y + ((y1 - y) * i) / n, w, w, col);
  }
  function oval(x, y, rx, ry, col) {
    for (let i = -ry; i <= ry; i++) {
      const dx = round(rx * Math.sqrt(1 - (i / ry) ** 2));
      rect(x - dx, y + i, dx * 2 + 1, 1, col);
    }
  }
  function poly(points, col) {
    const ys = points.map((p) => p[1]);
    for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
      const x = [];
      points.forEach(([a, b], i) => {
        const [c, d] = points[(i + 1) % points.length];
        if ((b <= y && d > y) || (d <= y && b > y)) x.push(round(a + ((y - b) * (c - a)) / (d - b)));
      });
      x.sort((a, b) => a - b);
      for (let j = 0; j < x.length; j += 2) rect(x[j], y, x[j + 1] - x[j] + 1, 1, col);
    }
  }
  function glow(x, y, r, col, amount = 1, ratio = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ratio);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, col);
    g.addColorStop(1, col + '00');
    ctx.globalAlpha = amount;
    rect(-r, -r, 2 * r, 2 * r, g);
    ctx.restore();
  }
  function grad(y, to, colors) {
    const g = ctx.createLinearGradient(0, y, 0, to);
    colors.forEach(([t, c]) => g.addColorStop(t, c));
    rect(0, y, W, to - y, g);
  }
  const ink = '#140f25';
  const colors = {
    '.': null,
    '#': ink,
    O: '#f58138',
    D: '#bb4427',
    Y: '#ffbd59',
    L: '#ffe09d',
    W: '#fff5d5',
    P: '#f88478',
    R: '#d73129',
    A: '#fc5533',
    B: '#7a3639',
    T: '#69363b',
    U: '#da703b',
    G: '#3fbb87',
    g: '#0c786d',
    c: '#8cffe2',
    V: '#9674e7',
    v: '#583ea1',
    M: '#d8b6ff',
    b: '#4b68bc',
    l: '#c0fc5d',
    z: '#78c836',
    a: '#fff57a',
    F: '#fffef9',
  };
  function sprite(rows, x, y, s = 1, custom = colors) {
    rows.forEach((row, j) =>
      [...row].forEach((key, i) => {
        if (custom[key]) rect(x + i * s, y + j * s, s, s, custom[key]);
      }),
    );
  }
  const icons = {
    flame: [
      '..........Y.........',
      '.........YOY........',
      '.........YAYY.......',
      '........YAAAY.......',
      '........YAAAOY......',
      '.......YAAYYAOY.....',
      '....Y.YAAAYYAAO.....',
      '...YOYAAAY.LYAO..Y..',
      '...YAAAOY..LYAO.YO..',
      '..YAAAOY...LYAAOAOY.',
      '..YAAOY....LLOAAAAY.',
      '.YAAAOY....LLYAAAAY.',
      '.YAAOY...WL.LLYAAAO.',
      '.OAAOY.LLWWW.LYAAAO.',
      '.OAAAYLLWWWWLLYAARO.',
      '..RAAYLLWWWWWLYAAR..',
      '..RRAAYLWWWWLYAAR... ',
      '....RAAYLLLLYAAR....',
      '.....RAAYYYYAAR.....',
      '.......RRRRRR.......',
    ].map((r) =>
      r
        .replace('Y..LY', 'YLLLY')
        .replace('...LY', 'LLLLY')
        .replace('....LL', 'LLLLLL')
        .replace('...WL.LL', 'LLLWWLLL')
        .replace('Y.LL', 'YLLL'),
    ),
    moon: [
      '.........LYY........',
      '.......LLWY.........',
      '.....LLWWY..........',
      '....LWWWY......L....',
      '...LWWWY......LWL...',
      '..LWWWLY.......L....',
      '..LWWLLY............',
      '.LWWWLLY............',
      '.LWWLLLY.........L..',
      '.LWWLLLYY........L..',
      '.LWWLLLLY.......LWY.',
      '.LLWLLLLLYY...LLWLY.',
      '..LLLLLLLLLYYYLWWY..',
      '..YLLLLLLLLLLWLLLY..',
      '...YLLLLLLLLLLLLY...',
      '....YYLLLLLLLLYY....',
      '.....OYYYYYYYYO.....',
      '.......OOOOOO.......',
    ],
    star: [
      '.....M..............',
      '....MWM.......M.....',
      '.....M.......MFM....',
      '..............M.....',
      '.......MM...........',
      '.......WW...........',
      '......MFFM..........',
      '......MFFM..........',
      '.....MFFFFM.........',
      '...MMFFFFFFMM.......',
      '.MMFFFWWWWFFFMM.....',
      '...VVWWLLWWVV.....M.',
      '.....VWWWWV......MFM',
      '......VWWV........M.',
      '......VWWV..........',
      '...M...VV...........',
      '..MFM..VV...........',
      '...M................',
    ],
    bug: [
      '...........c........',
      '....c......c...c....',
      '.....c........c.....',
      '....................',
      '........gggg........',
      '.......gGGGGg.......',
      '..ccc..gGGGGg..ccc..',
      '.cFFFcgGGGGGGgcFFFc.',
      '.cFFccgzzzzzzgccFFc.',
      '..cccczllllllzcccc..',
      '....czlaaaaaalzc....',
      '.....zlaaFFaalz.....',
      '.....zlaaFFaalz.....',
      '......zlaaaalz......',
      '.......zzzzzz.......',
      '..l..............l..',
      '......l......l......',
      '.....l........l.....',
    ],
    camp: [
      '....G...............',
      '...GcG.........Y....',
      '..GGGGG.......YLY...',
      '....G..........Y....',
      '..GGGGG.....Y.......',
      '.GGGGGGG...YOY......',
      '...ggg...LYYOOY.....',
      '..ggggg.LLYYOAOY....',
      '.ggggggLLYYOOAAOY...',
      'ggggggLLYYOOOAAAAY..',
      '...BBLLYYYOBBOAAAOY.',
      '...BLLYYYO###BOAAAY.',
      '...LLYYYO#####BAAAOY',
      '..LYYYYY#######BAAAO',
      '.OOOOOOY#######BOOOO',
      '.DDDDDDD########DDDD',
    ],
    cat: [
      '...###..........###...',
      '..#YYO#........#OYY#..',
      '..#YLYO########OYYO#..',
      '..#YPPYOODYYDOOYPPY#..',
      '..#YOYYOODYYDOOYYOY#..',
      '.#YYYYYYODYYDOYYYYYY#.',
      '.#YYYYYYYYWWYYYYYYYY#.',
      '#OODYOYYYYWWYYYYOYDOO#',
      '#YYYYY##YWWWWY##YYYYY#',
      '#YYYYY##WWWWWW##YYYYY#',
      '#OODYPWWWW##WWWWPYDOO#',
      '#YWWPPWWW#WW#WWWPPWWY#',
      '.#WWWWWWWWWWWWWWWWWW#.',
      '..#LWWWWWWWWWWWWWWL#..',
      '...##LLLLLLLLLLLL##...',
      '.....#AAAAAAAAAA#.....',
      '.....#RRRAAAAARR#.....',
      '.........#RR#.........',
    ],
  };
  function icon(canvas, key) {
    ctx = canvas.getContext('2d');
    const rows = icons[key];
    canvas.width = key === 'cat' ? 22 : 20;
    canvas.height = rows.length;
    sprite(rows, 0, 0);
  }
  const skies = {
    보라: ['#100f3a', '#262369', '#4945ad', '#9462cd', '#f08abb', '#ffb67e'],
    새벽: ['#101445', '#254383', '#487ecd', '#95a1e8', '#ff989e', '#ffd480'],
    청록: ['#091737', '#133561', '#16638c', '#379ca7', '#70d3bd', '#ffd593'],
    노을: ['#26154b', '#562774', '#ac417f', '#e66187', '#ff8765', '#ffce79'],
  };
  function cloud(x, y, w, h, c, bright) {
    let height = 0;
    for (let i = 0; i < w; i += 2) {
      height = height * 0.73 + random() * 0.55;
      const a = round(h * (0.7 + 0.5 * Math.cos(i * 0.18)) * height * Math.sin((i / w) * Math.PI));
      if (a > 0) rect(x + i, y - a, 2, a, c);
      if (a > 2 && random() > 0.65) rect(x + i, y - a, range(1, 4), 1, bright);
    }
    for (let i = 0; i < w / 4; i++) rect(x + range(-10, w), y + range(0, 3), range(2, 12), 1, c);
  }
  function sky(opt) {
    const pal = skies[opt.sky];
    grad(
      0,
      141,
      pal.map((col, i) => [[0, 0.27, 0.53, 0.75, 0.88, 1][i], col]),
    );
    glow(215, 129, 113, pal[5], 0.35, 0.53);
    seed = 231;
    for (let i = 0; i < 1400; i++) {
      const x = range(0, W),
        y = range(0, 124);
      rect(x, y, 1, 1, i % 3 ? '#ffdeff09' : '#22004c0a');
    }
    for (const p of [
      [28, 66, 51, 5],
      [132, 91, 58, 4],
      [250, 60, 115, 10],
      [215, 74, 61, 5],
      [64, 86, 37, 5],
      [-14, 90, 75, 13],
      [284, 88, 57, 11],
      [137, 110, 96, 5],
    ]) {
      cloud(...p, '#ffc4f22b', '#ffd8f444');
    }
    for (let i = 0; i < 50; i++) rect(range(0, 355), range(90, 122), range(4, 50), 1, '#ffd1d733');
    moon(opt.moon);
  }
  const mx = 95,
    my = 46;
  function moon(shape) {
    if (shape === '없음') return;
    glow(mx, my, 56, '#ffc4a4', 0.16);
    glow(mx, my, 32, '#ffe798', 0.18);
    glow(mx, my, 24, '#fff975', 0.25);
    for (let j = -18; j <= 18; j++)
      for (let i = -18; i <= 18; i++) {
        const d = Math.hypot(i, j);
        if (
          d > 18.4 ||
          (shape === '초승달' && Math.hypot(i - 8, j + 6) < 16.6) ||
          (shape === '반달' && i > 0)
        )
          continue;
        rect(mx + i, my + j, 1, 1, d > 17.7 ? '#ffce72' : j > 12 ? '#ffe189' : '#fff4b1');
      }
    if (shape === '보름달') {
      oval(mx - 8, my + 6, 3, 2, '#ffe89b');
      oval(mx - 3, my + 10, 2, 2, '#ffe89b');
      oval(mx + 11, my - 5, 2, 2, '#ffe89b');
    }
  }
  function mountain(path, tone, light, shadow, base) {
    let offset = 0;
    for (let i = 1; i < path.length; i++) {
      const [x, y] = path[i - 1],
        [u, v] = path[i];
      for (let a = x; a < u; a++) {
        offset = 0.73 * offset + (random() - 0.5) * 2.2;
        const b = round(y + ((v - y) * (a - x)) / (u - x) + offset);
        rect(a, b, 1, base - b, tone);
        if (y > v) {
          const l = range(3, 8) + (a - x) * 0.18;
          line(a, b, a - l, b + l, light);
          if (random() > 0.78) line(a, b + 1, a - l - 1, b + l + 3, shadow);
        } else if (random() > 0.28) line(a, b, a + range(1, 5), b + range(2, 8), shadow);
      }
    }
  }
  function pine(x, y, h, w, col, top, side) {
    const t = y - h;
    rect(x - Math.floor(w * 0.09), t + 1, Math.max(1, round(w * 0.18)), h, col);
    if (h < 19) {
      for (let i = 2; i <= 5; i++) {
        const ww = round((w * i) / 5);
        poly(
          [
            [x, (t + (i - 2) * h * 0.17) | 0],
            [x + ww, (t + i * h * 0.18) | 0],
            [x - ww, (t + i * h * 0.18) | 0],
          ],
          col,
        );
      }
      return;
    }
    const n = Math.floor(h / 11) + 5;
    for (let i = 0; i < n; i++) {
      const p = i / n;
      const sy = t + p * h * 0.83;
      const spread = w * (0.09 + p * 0.96) * (i % 3 === 0 ? 1.05 : 0.87);
      for (const d of [-1, 1]) {
        const len = spread * (0.84 + random() * 0.35);
        const depth = Math.min(h * 0.15, spread * 0.81 + 2);
        const fall = depth * (random() * 0.48 + 0.44);
        for (let j = 0; j <= len; j++) {
          const xx = x + j * d,
            yy = sy + fall * Math.pow(j / len, 0.73) + range(0, 2);
          const f = 1 - j / len;
          const height = round(depth * f * (0.5 + random() * 0.7) + range(1, 3));
          rect(xx, yy, 1, height, col);
          if (top && d === side && random() > 0.36) rect(xx, yy, 1, range(1, 3), top);
          if (h > 65 && random() > 0.56) {
            line(xx, yy + 1, xx + d * 2, yy + range(1, 6), col);
            if (d === side && top) rect(xx, yy, 2, 1, top);
          }
        }
      }
    }
  }
  function landscape(opt) {
    seed = 453;
    mountain(
      [
        [0, 90],
        [60, 101],
        [96, 94],
        [138, 114],
        [174, 99],
        [186, 103],
        [214, 82],
        [226, 90],
        [238, 89],
        [270, 100],
        [320, 69],
        [360, 86],
      ],
      '#7554ad',
      '#c483cc',
      '#704fa4',
      142,
    );
    mountain(
      [
        [0, 96],
        [57, 75],
        [101, 108],
        [121, 105],
        [148, 112],
        [179, 129],
        [219, 112],
        [237, 110],
        [284, 85],
        [327, 102],
        [360, 92],
      ],
      '#493d8a',
      '#855eb7',
      '#483779',
      142,
    );
    for (let i = 0; i < W; i++) {
      const y = round(127 + 7 * Math.sin((i - 83) / 46) + Math.sin(i / 7));
      rect(i, y, 1, 143 - y, '#3c3378');
      if (random() > 0.55) pine(i, y + 1, range(3, 9), 1, '#3c3378');
    }
    for (let i = 0; i < W; i += 2) {
      const h = round(10 + 4 * Math.cos(i / 18) + Math.abs(190 - i) * 0.03);
      pine(i, 146, Math.min(18, h + range(-4, 5)), 2, '#252559');
    }
    const horizon = 141;
    grad(horizon, 190, [
      [0, '#bf75ae'],
      [0.1, '#8a5caf'],
      [0.48, '#514395'],
      [1, '#292963'],
    ]);
    glow(150, 142, 93, '#ffb294', 0.46, 0.2);
    for (let i = 0; i < 570; i++) {
      const y = range(142, 188),
        x = range(0, W);
      rect(x, y, range(1, 14), 1, pick(['#f4acda55', '#3c297d66', '#42358585', '#f989b633']));
    }
    for (let i = 0; i < 74; i++) rect(range(118, 202), range(141, 162), range(2, 11), 1, '#ffd0ae57');
    if (opt.moon !== '없음')
      for (let i = 0; i < 54; i++) rect(mx + range(-3, 66), range(141, 177), range(1, 8), 1, '#ffea9e70');
    for (const s of [1, -1]) {
      const edge = s === 1 ? 0 : W - 1;
      const width = s === 1 ? 154 : 129;
      for (let i = 0; i < width; i++) {
        const x = edge + s * i,
          h = round((width - i) * 0.21) + range(1, 5);
        if (i % 2 === 0) pine(x, 151, h + range(1, h), Math.ceil(h * 0.15), '#1b2053');
        rect(x, 150, 1, round(h * 0.6 * random()) + 1, '#262361aa');
        if (i % 4 === 0) rect(x, range(150, 158), range(3, 13), 1, '#675099aa');
      }
      for (let layer = 0; layer < 2; layer++) {
        const count = layer ? 5 : 10;
        for (let k = count; k >= 0; k--) {
          const h = round((1 - k / (count + 2)) * 110) + range(-3, 18) + layer * 24;
          const x = edge + s * (k * (layer ? 12 : 10) + range(0, 9));
          pine(
            x,
            171 + layer * 9,
            h,
            round(h * 0.19),
            layer ? '#111639' : '#171d49',
            layer ? '#272965' : '#2d2865',
            s,
          );
        }
      }
      const w = s === 1 ? 127 : 112;
      for (let i = 0; i < w; i++) {
        const x = edge + s * i,
          y = round(163 - (w - i) * 0.09 + Math.sin(i * 0.16) + random() * 2);
        rect(x, y, 1, 168 - y, '#111639');
        if (random() > 0.8) rect(x, 169 + range(0, 4), range(1, 12), 1, '#201d50');
      }
    }
    pine(13, 207, 207, 47, '#0c0e29', '#171943', 1);
    pine(-4, 195, 155, 41, '#080c21', '#111635', 1);
    pine(347, 204, 192, 40, '#0c0e29', '#171943', -1);
    pine(317, 190, 115, 27, '#111132', '#1a1b43', -1);
    pine(369, 205, 235, 52, '#080c21', '#111635', -1);
  }
  function bush(x, y, r, light, med, dark) {
    for (let j = 0; j < 5; j++) {
      const a = x + range(-r, r),
        b = y - range(0, r),
        c = range(4, r);
      oval(a, b, c, c - 2, med);
      oval(a, b + 4, c, c - 3, dark);
      for (let i = 0; i < r * 2; i++) {
        const xx = range(-c, c),
          yy = round(Math.sqrt(c * c - xx * xx));
        rect(a + xx, b - yy + range(-1, 4), range(1, 4), range(1, 3), pick([med, med, light]));
      }
    }
  }
  function clearing() {
    seed = 3001;
    for (let i = 0; i < 360; i++) {
      const y = round(182 - Math.abs(180 - i) * 0.07 + 2 * Math.sin(i * 0.053) + random() * 2);
      rect(i, y, 1, H - y, '#161633');
      rect(i, y, 1, range(2, 5), '#393061');
      if (random() > 0.53) line(i, y, i + 1, y - range(1, 5), '#302957');
    }
    for (let i = 0; i < 17; i++) {
      const x = i * 22;
      if (x < 111 || x > 255) bush(x, 184, range(7, 15), '#353167', '#24234f', '#121537');
    }
    oval(173, 211, 140, 28, '#29203f');
    oval(186, 214, 101, 22, '#382440');
    for (let i = 0; i < 2000; i++) {
      const x = range(0, W),
        y = range(185, 248);
      const mid = Math.hypot(x - 183, 4 * (y - 211));
      const c =
        mid < 93
          ? pick(['#4a2943', '#271d37', '#603345', '#31203c'])
          : pick(['#211e43', '#34305b', '#0f122e', '#181631']);
      rect(x, y, range(1, 9), 1, c);
      if (mid > 111 && random() > 0.75) line(x, y, x + range(-2, 2), y - range(1, 4), c);
    }
    for (let i = 0; i < 70; i++) {
      const x = range(0, W),
        y = range(190, 255);
      if (Math.hypot(x - 170, (y - 210) * 4) > 120) {
        line(x, y, x + 2, y - 4, '#433866');
        line(x, y, x - 1, y - 3, '#41336a');
        if (i % 5 === 0) rect(x + 2, y - 5, 2, 2, '#a785bc');
      }
    }
  }
  const tents = {
    주황: ['#fff1a3', '#ffd466', '#ffa037', '#f77728', '#cd4520', '#9b301e'],
    민트: ['#e4ffcd', '#8decc2', '#4cc5aa', '#269099', '#1a5778', '#203b59'],
    분홍: ['#ffecce', '#ffb6be', '#ff8296', '#ed5583', '#b43162', '#75274e'],
    파랑: ['#dcffff', '#93d5ff', '#669cff', '#4266da', '#3143a5', '#25275f'],
  };
  function tent(color) {
    const [rim, hi, lit, shade, low, hem] = tents[color],
      dark = '#441e34';
    glow(95, 164, 102, '#fc531b', 0.18);
    oval(92, 203, 76, 11, '#120e29');
    line(109, 123, 171, 208, '#e89c5a');
    line(109, 123, 54, 211, '#eb9e59');
    line(59, 132, 12, 197, '#bd7460');
    rect(169, 205, 4, 5, ink);
    rect(53, 208, 4, 5, ink);
    poly(
      [
        [107, 123],
        [156, 206],
        [61, 208],
      ],
      ink,
    );
    poly(
      [
        [108, 123],
        [154, 204],
        [65, 206],
      ],
      lit,
    );
    poly(
      [
        [106, 129],
        [149, 202],
        [81, 205],
      ],
      hi,
    );
    poly(
      [
        [109, 136],
        [140, 205],
        [81, 205],
      ],
      '#ffcb56',
    );
    poly(
      [
        [110, 142],
        [139, 204],
        [84, 206],
      ],
      '#a04227',
    );
    poly(
      [
        [109, 148],
        [136, 203],
        [91, 204],
      ],
      '#622435',
    );
    poly(
      [
        [109, 148],
        [115, 188],
        [131, 203],
        [95, 203],
      ],
      '#401d30',
    );
    poly(
      [
        [90, 199],
        [123, 195],
        [138, 204],
        [82, 205],
      ],
      '#db6441',
    );
    rect(99, 192, 19, 6, '#8a3d3e');
    rect(100, 191, 16, 4, '#ffb56f');
    rect(102, 190, 13, 2, '#ffe192');
    rect(119, 195, 11, 5, '#5b3865');
    rect(120, 194, 8, 2, '#9b6183');
    poly(
      [
        [109, 140],
        [107, 170],
        [101, 190],
        [93, 205],
        [76, 205],
      ],
      low,
    );
    poly(
      [
        [109, 140],
        [101, 175],
        [89, 202],
        [75, 204],
      ],
      hi,
    );
    poly(
      [
        [109, 150],
        [118, 173],
        [141, 202],
        [146, 203],
        [131, 169],
      ],
      shade,
    );
    poly(
      [
        [109, 146],
        [126, 170],
        [147, 202],
        [141, 201],
        [121, 172],
      ],
      rim,
    );
    poly(
      [
        [56, 130],
        [109, 122],
        [70, 208],
        [18, 199],
      ],
      dark,
    );
    poly(
      [
        [57, 131],
        [108, 123],
        [69, 205],
        [20, 198],
      ],
      low,
    );
    poly(
      [
        [59, 132],
        [106, 125],
        [66, 198],
        [24, 193],
      ],
      shade,
    );
    poly(
      [
        [60, 132],
        [106, 125],
        [72, 180],
        [31, 192],
      ],
      lit,
    );
    poly(
      [
        [59, 134],
        [107, 125],
        [84, 154],
        [41, 166],
      ],
      hi,
    );
    poly(
      [
        [59, 132],
        [108, 124],
        [89, 139],
        [52, 144],
      ],
      rim,
    );
    poly(
      [
        [57, 130],
        [110, 122],
        [103, 128],
        [55, 134],
      ],
      lit,
    );
    line(56, 130, 108, 122, rim, 2);
    line(78, 129, 43, 199, shade);
    line(80, 129, 46, 198, lit);
    line(21, 195, 66, 202, hem, 2);
    line(21, 198, 66, 205, dark, 2);
    line(107, 123, 66, 205, hem, 4);
    line(109, 124, 70, 205, rim, 3);
    line(109, 124, 151, 205, low, 4);
    line(109, 124, 152, 204, rim, 2);
    line(108, 122, 110, 119, '#884234', 2);
    line(109, 118, 112, 124, '#faab49', 2);
    line(66, 205, 70, 199, dark, 2);
    rect(62, 204, 11, 4, '#311832');
    rect(148, 204, 9, 3, '#311832');
    line(73, 206, 151, 205, '#f08447');
    line(75, 207, 143, 206, '#812b27');
    // Lantern by the entrance
    rect(82, 190, 4, 4, ink);
    rect(79, 194, 10, 10, '#611f2a');
    rect(80, 195, 8, 7, '#ff8a27');
    rect(81, 195, 6, 6, '#ffef80');
    rect(82, 195, 4, 5, '#fffddf');
    rect(80, 192, 8, 2, ink);
    rect(78, 202, 12, 3, '#381527');
    rect(79, 202, 10, 1, '#eb5f24');
    glow(84, 198, 26, '#ff8120', 0.55);
    glow(84, 198, 10, '#ffdb50', 0.4);
    // String lights
    for (let i = 0; i <= 109; i++) {
      const y = round(79 + (43 * i) / 109 + 24 * Math.sin((Math.PI * i) / 109));
      rect(i, y, 1, 2, ink);
      if (i % 13 === 6) {
        rect(i, y + 1, 2, 4, ink);
        glow(i + 1, y + 6, 13, '#ff9c18', 0.46);
        glow(i + 1, y + 6, 6, '#ffee53', 0.6);
        rect(i - 1, y + 5, 4, 3, '#ffce3b');
        rect(i, y + 4, 2, 5, '#ffeb6c');
        rect(i, y + 5, 2, 3, '#fffbd2');
      }
    }
  }
  function foreground() {
    seed = 728;
    for (let i = 0; i < 26; i++) {
      const x = range(0, W),
        y = round(265 - 47 * Math.pow(Math.abs(x - 180) / 180, 3)) + range(-6, 3);
      bush(x, y, range(6, 14), '#28245a', '#18183e', '#0a0d28');
    }
    for (let i = 0; i < 120; i++) {
      const x = range(0, W),
        y = round(259 - 51 * Math.pow(Math.abs(x - 180) / 180, 3)) + range(-10, 10);
      const c = pick(['#090a21', '#0b0e28', '#151438', '#11102c']);
      const d = range(3, 11);
      line(x, y, x - 3, y - d, c, 2);
      line(x, y, x + 4, y - d + 1, c, 2);
      line(x, y, x, y - d - 4, c, 2);
      if (i % 10 === 0) {
        rect(x - 4, y - d - 1, 4, 3, '#9a5995');
        rect(x - 4, y - d - 1, 2, 2, '#ffad93');
      }
    }
    for (const [x, y, r] of [
      [36, 231, 6],
      [46, 235, 4],
      [314, 225, 4],
    ]) {
      rect(x - 1, y, 3, r, '#ec976b');
      oval(x, y, r, r - 2, '#c63539');
      rect(x - r, y, r * 2 + 1, 2, '#782539');
      rect(x - 2, y - r + 3, 2, 2, '#ffd087');
      rect(x + 2, y - 1, 1, 1, '#ffd087');
    }
  }
  function cat(t) {
    const x = 231,
      y = 178;
    oval(x + 14, y + 34, 24, 4, '#1d142c');
    const wave = round(2 * Math.sin(t * 2));
    for (const [r, c] of [
      [4, ink],
      [2, '#f79334'],
    ]) {
      for (let i = 0; i < 19; i++) {
        const u = round((i * i) / 42);
        oval(
          x + 16 + i,
          y + 31 - u + round((wave * i) / 18),
          r,
          r,
          c === ink ? ink : i > 15 ? '#ffe6ae' : i % 6 < 2 ? '#c94d29' : c,
        );
      }
    }
    sprite(
      [
        '.....#########........',
        '....#LYYYYYYYY#.......',
        '....#LLLWWWWYYO#......',
        '....#PPPPWWWOYYO#.....',
        '....#ARRRRAAYYYY#.....',
        '...#AARRAAAYYYOYO#....',
        '...#ARR#LLYYODDOO#....',
        '...#RA#WWLYYYYYYYO#...',
        '...#A#WWWLYOYYYDDO#...',
        '...##LWWWWLYYYOYYO#...',
        '...#LLWWWWLYYOYYYD#...',
        '...#LLWWWWLYYOOYYD#...',
        '...#YLWWWWLYYYYYYO#...',
        '...#YLY#WWLYOYYYYO#...',
        '...#LLY#WWLYOLLLYO#...',
        '..#WLLW#WWL#WWWLL#....',
        '..#WWWW#WWW#WWWW#.....',
        '...#############......',
      ],
      x,
      y + 16,
    );
    const blink = (t + 1) % 4 < 0.19;
    const head = [
      '...##..........##.....',
      '..#LY#........#OO#....',
      '..#LYY#......#OYY#....',
      '..#LPLY######YYPY#....',
      '..#LPPLYODOOYOPPY#....',
      '..#LYYLYYOYDOYYYO#....',
      '.#LLYYLYYYYYYYYYYO#...',
      '.#LYYLYYYYYYYYYYDO#...',
      '#LLYLWWLYYYYYYDDOO#...',
      '#LYYWWWLYYYYYYYYYYO#..',
      '#LY##WWWW##YYYYYYYO#..',
      '#LW##WWWW##WYYYDDDO#..',
      '#LWWWW#WWWWWWYYYYO#...',
      '#WPPW#W#WWPPWWWWLO#...',
      '.#WLWWWWWWWWWWLLL#....',
      '..##WLLWWWWLLLLL#.....',
      '....###LLLLLL###......',
      '.......######.........',
    ];
    if (blink) head[10] = '#LYYYWWWWYYYYYYYYYO#..';
    sprite(head, x - 1, y + (Math.sin(t * 2) > 0.7 ? 0 : 1));
  }
  function campfire(n, t) {
    const x = 190,
      y = 213;
    seed = 1234;
    oval(x, y + 2, 29, 6, '#26172a');
    if (n > 0) {
      glow(x, y - 3, 63 + n * 13, '#fa5418', 0.38 + n * 0.06, 0.45);
      glow(x, y - 4, 29 + n * 6, '#ff9b23', 0.4, 0.37);
    }
    for (let i = 0; i < 12; i++) {
      const a = (tau * i) / 12,
        u = round(x + Math.cos(a) * 20),
        v = round(y + Math.sin(a) * 6);
      oval(u, v, 4, 3, '#251934');
      oval(u, v - 1, 4, 2, '#704053');
      rect(u - 2, v - 3, 4, 1, n ? '#ff9858' : '#97605f');
    }
    for (const d of [-1, 1]) {
      line(x - 13 * d - 4, y - 9, x + 10 * d - 4, y - 1, '#311226', 7);
      line(x - 13 * d - 3, y - 9, x + 10 * d - 3, y - 1, '#93312a', 4);
      line(x - 13 * d - 3, y - 9, x + 10 * d - 3, y - 1, '#f87427', 2);
      oval(x + 11 * d, y + 1, 4, 4, '#2c1121');
      oval(x + 11 * d, y + 1, 3, 3, '#d76331');
      oval(x + 11 * d, y + 1, 2, 2, '#833029');
      rect(x + 11 * d, y + 1, 1, 1, '#ffad52');
    }
    if (n === 0) return;
    const h = 9 + n * 10,
      tick = Math.floor(t * 9);
    seed = 28 + tick;
    glow(x, y - h / 2, 30 + n * 9, '#ff6117', 0.44 + 0.06 * Math.sin(t * 6));
    glow(x, y - h / 2, 19 + n * 3, '#ffa212', 0.48);
    for (let i = 0; i < 7 + n; i++) {
      const p = (t * (0.3 + ((0.13 * i) % 0.34)) + i * 0.426) % 1;
      const u = x + round(Math.sin(i * 7 + t * 3) * 7 + Math.sin(p * 5) * 5);
      rect(u, y - 13 - p * (h + 14), (i % 2) + 1, 2, p > 0.72 ? '#f85b33' : '#ffe052');
    }
    for (let f = 0; f < 3; f++) {
      const high = round(h * [1, 0.77, 0.43][f] + Math.sin(tick * 1.7) * 2);
      for (let i = 0; i < high; i++) {
        const p = i / high;
        const r = round((6 + n * 2.1 - f * 2.5) * (1 - p) * (0.75 + 0.6 * Math.sin(p * 6)) + 0.7);
        const u = round(x + (1 + 4 * p) * Math.sin(tick * 0.83 - i * 0.32) * p);
        const c = ['#ff5019', '#ffb019', '#fff789'][f];
        rect(u - r, y - i - 3 - f, 2 * r + 1, 1, c);
        if (p < 0.67) {
          const d = round((1 - p * 1.3) * (10 + n * 1.6 - f * 3));
          if (d > 0) rect(x - d, y - i - 3 - f, 2 * d + 1, 1, c);
        }
        if (f < 2 && i < high * 0.65) {
          const k = round((high * 0.65 - i) / 4);
          const a = round(x + (9 + n - f * 3) * (f === 1 ? 1 : -1) + Math.sin(tick + i * 0.26) * 2);
          if (k > 0) rect(a - k, y - 5 - i, k * 2, 1, c);
        }
      }
    }
    oval(x, y - 6, 5, 3, '#fffad4');
  }
  const starPoints = [];
  seed = 31;
  for (const [x, y] of [
    [40, 40],
    [58, 67],
    [137, 28],
    [173, 70],
    [202, 40],
    [263, 31],
    [285, 63],
    [243, 73],
    [154, 53],
    [75, 16],
    [224, 18],
  ])
    starPoints.push([x, y]);
  while (starPoints.length < 200) {
    const x = range(36, 320),
      y = range(6, 89);
    if (
      Math.hypot(x - mx, y - my) > 25 &&
      (y < 72 || (x > 100 && x < 190)) &&
      !starPoints.some(([u, v]) => Math.hypot(u - x, v - y) < 4)
    )
      starPoints.push([x, y]);
  }
  function sparkle(x, y, c, r) {
    glow(x, y, r * 3 + 1, c, 0.25);
    rect(x - r, y, r * 2 + 1, 1, c);
    rect(x, y - r - 1, 1, r * 2 + 3, c);
    if (r > 1) rect(x - 1, y - 1, 3, 3, c + '9a');
    rect(x, y, 1, 1, '#fffde5');
  }
  function stars(n, t) {
    for (let i = 0; i < n; i++) {
      const [x, y] = starPoints[i],
        b = Math.sin(t * 1.7 + i * 53);
      if (i < 8 || i % 26 === 0) {
        sparkle(x, y, i % 3 === 0 ? '#ffdd87' : '#fff4ce', b > 0.5 ? 2 : 1);
      } else {
        if (i % 5 === 1) glow(x, y, 4, '#96cfff', 0.42);
        rect(
          x,
          y,
          i % 5 === 1 ? 2 : 1,
          i % 5 === 1 ? 2 : 1,
          b > 0.2 ? '#fff7ce' : b < -0.4 ? '#afb5ff' : '#f8d5fe',
        );
      }
    }
    const time = (t + 1.1) % 9;
    if (n > 0 && time < 1.7) {
      const x = round(290 - time * 87),
        y = round(-7 + time * 42);
      ctx.globalAlpha = Math.sin((time / 1.7) * Math.PI);
      for (let j = 0; j < 42; j++) {
        ctx.globalAlpha = Math.sin((time / 1.7) * Math.PI) * (1 - j / 42);
        rect(x + j, y - round(j * 0.48), 1, 2, '#c2bbff');
        rect(x + j, y - round(j * 0.48), 1, 1, '#ffffff');
      }
      ctx.globalAlpha = 1;
      sparkle(x, y, '#fff9d5', 1);
    }
  }
  function bugs(n, t) {
    seed = 128;
    for (let i = 0; i < n; i++) {
      const x = round(range(9, 351) + 6 * Math.sin(i + t * 0.75)),
        y = round(range(145, 234) + 5 * Math.cos(i + t * 1.4));
      glow(x, y, 6 + 3 * Math.sin(t * 2 + i), '#bfef39', 0.55);
      rect(x - 1, y, 3, 1, '#e3ff6a');
      rect(x, y - 1, 1, 3, '#ebff6b');
    }
  }
  function snow(n, t) {
    seed = 114;
    for (let i = 0; i < n; i++) {
      const x = round(range(0, W) + 7 * Math.cos(i + t * 0.8)),
        y = round((range(0, H) + t * range(10, 24)) % H);
      const r = i % 3 === 0 ? 2 : 1;
      rect(x, y, r, r, i % 4 ? '#ffffffaa' : '#fff9fa');
    }
  }
  function create(canvas, animate = true) {
    canvas.width = W;
    canvas.height = H;
    const base = document.createElement('canvas');
    base.width = W;
    base.height = H;
    const main = canvas.getContext('2d');
    let opt,
      time = 0,
      last = 0,
      heartUntil = 0,
      frame;
    let moving = animate && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    function draw() {
      ctx = main;
      ctx.drawImage(base, 0, 0);
      stars(opt.stars, time);
      for (let i = 0; i < 9; i++) {
        const x = 175 + round(Math.cos(time * 0.65 + i) * 18) + i * 5;
        rect(x, 145 + i * 4, 5 + (i % 4), 1, '#ffc4df75');
      }
      cat(time);
      campfire(opt.fire, time);
      bugs(opt.glow, time);
      snow(opt.snow, time);
      if (heartUntil > time) {
        const y = round(151 + 10 * (heartUntil - time));
        glow(240, y + 4, 12, '#ff8097', 0.38);
        sprite(['.PP..PP.', 'PWWPPPPP', 'PWPPPPPP', 'APPPPPPA', '.APPPPA.', '..APPA..', '...AA...'], 237, y);
      }
    }
    function update(options) {
      opt = options;
      heartUntil = 0;
      ctx = base.getContext('2d');
      sky(opt);
      landscape(opt);
      clearing();
      tent(opt.tent);
      foreground();
      draw();
    }
    function loop(ms) {
      if (!moving) return;
      if (ms - last > 80) {
        time += Math.min(0.12, (ms - last) / 1000);
        draw();
        last = ms;
      }
      frame = requestAnimationFrame(loop);
    }
    if (moving) frame = requestAnimationFrame(loop);
    return {
      update,
      celebrate() {
        if (moving) {
          heartUntil = time + 1.5;
          draw();
        }
      },
      get moving() {
        return moving;
      },
      toggle() {
        moving = !moving;
        if (moving) frame = requestAnimationFrame(loop);
        else cancelAnimationFrame(frame);
      },
      png() {
        if (heartUntil > time) {
          heartUntil = 0;
          draw();
        }
        const exportCanvas = document.createElement('canvas');
        exportCanvas.width = W * 4;
        exportCanvas.height = H * 4;
        const c = exportCanvas.getContext('2d');
        c.imageSmoothingEnabled = false;
        c.drawImage(canvas, 0, 0, W * 4, H * 4);
        return exportCanvas.toDataURL('image/png');
      },
    };
  }
  return { create, icon };
})();
