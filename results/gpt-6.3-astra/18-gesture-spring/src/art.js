// The prints share a 900 × 660 coordinate system. Each negative has its own seed.
function paint(canvas, entry, width = 1500) {
  canvas.width = width;
  canvas.height = (width * 11) / 15;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  c.scale(width / 900, width / 900);
  const { id, scene: s, light } = entry;
  let seed = id * 3117 + 564321;
  function r(a = 0, b = 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return a + ((b - a) * seed) / 4294967296;
  }
  const pick = (a) => a[Math.floor(r(0, a.length))],
    { sin, cos, PI, abs } = Math;
  // sky, horizon, distant ridge, midground, foreground, snow, water, sunlight
  const colors = {
    jade: '479ab4 b6dcd7 70acba 327593 103e51 fff4dc 378ba3 ff6540',
    sea: '238fc0 99d9e4 70acbd 347b98 144a59 fff5d6 088da0 ffd566',
    peach: 'ba8ba8 ffd397 db9080 9b6072 4d3e5a ffebc1 c58883 fff4bd',
    blue: '368cc3 bfe6eb 7da9bc 42647d 132f42 fff9e9 279bb0 ffdb86',
    rose: '867ab0 ffae85 c07988 725779 342e51 ffe2aa af727e ffe290',
    night: '091d41 42708b 426384 233656 08172e 98bfcb 214966 ffe8aa',
    sun: 'db6443 ffc349 e4883b a64932 402737 ffda90 c67035 fff6aa',
    rust: '367f9d fdd99a d3804b a44232 481e30 ffda98 358492 ffd07a',
    pink: '579ebe f5dbce 979db7 655e7e 382f46 fff5ce 81b7c5 fff9d8',
    mist: '7f9d9d e0e0c4 95afa5 537875 153c40 f6efcf 649997 fff1bd',
    violet: '312e6a ed8d91 9e6d9d 493f77 1b1b45 fcbf92 46417c fff5d0',
    aqua: '109fc0 bff1e3 6cbdbd 348697 174e4c fff6d2 09acac ffea99',
    gold: 'd99664 ffdf8b d1915e 915253 322a3c fff0bb b97355 fff89e',
    mint: '4598a1 f4e7aa 92b597 477772 163b43 fff4c5 42a8a2 ffee99',
  };
  const [sky, haze, far, mid, ink, cream, sea, sun] = colors[light].split(' ').map((x) => '#' + x);
  const night = light === 'night' || s === 'aurora',
    warm = ['rose', 'sun', 'peach', 'gold', 'violet'].includes(light);
  function gradient(y, h, ...colors) {
    const g = c.createLinearGradient(0, y, 0, h);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  }
  function box(x, y, w, h, f) {
    c.fillStyle = f;
    c.fillRect(x, y, w, h);
  }
  function oval(x, y, w, h, f, rot = 0) {
    c.beginPath();
    c.ellipse(x, y, w, h, rot, 0, 2 * PI);
    c.fillStyle = f;
    c.fill();
  }
  function path(a) {
    c.beginPath();
    c.moveTo(a[0], a[1]);
    for (let i = 2; i < a.length; i += 2) c.lineTo(a[i], a[i + 1]);
  }
  function poly(a, f) {
    path(a);
    c.fillStyle = f;
    c.fill();
  }
  function line(a, f, w = 2) {
    path(a);
    c.lineWidth = w;
    c.strokeStyle = f;
    c.stroke();
  }
  function rough(p, n = 5, d = 11) {
    for (let j = 0; j < n; j++) {
      let a = p.slice(0, 2);
      for (let i = 2; i < p.length; i += 2)
        a.push((p[i - 2] + p[i]) / 2, (p[i - 1] + p[i + 1]) / 2 + r(-d, d), p[i], p[i + 1]);
      p = a;
      d *= 0.55;
    }
    return p;
  }
  function land(p, col, d = 9, n = 5) {
    poly([-25, 700, ...rough(p, n, d), 925, 700], col);
  }
  function at(x, y, z, fn) {
    c.save();
    c.translate(x, y);
    c.scale(z, z);
    fn();
    c.restore();
  }
  function cloud(x, y, w, h) {
    let f = warm ? '#ffdeae' : '#fff8df';
    c.save();
    c.globalAlpha = r(0.58, 0.93);
    let a = [x - w * 0.58, y];
    for (let i = -0.5; i <= 0.5; i += 0.042) {
      let k = Math.max(0.01, 1 - abs(i) * 2),
        b = h * k ** 0.63 * r(0.35, 0.93);
      oval(x + w * i, y - b * 0.45, w * r(0.03, 0.11), b * 0.55, f);
      a.push(x + w * i, y - b * 0.45);
    }
    poly([...a, x + w * 0.65, y], f);
    c.globalAlpha = 0.6;
    for (let j = 0; j < 7; j++) oval(x + r(-0.6, 0.6) * w, y + r(0, 15), w * r(0.08, 0.32), r(0.4, 3.4), f);
    c.restore();
  }
  function birds(x, y, z = 1, num = 5) {
    for (let i = 0; i < num; i++)
      at(x + i * 25 * z, y + r(-23, 17) * z, r(0.4, 1.2) * z, () => {
        c.rotate(r(-0.38, 0.38));
        poly([-13, -4, -5, -4, 0, 0, 5, -4, 13, -5, 6, -2, 0, 3, -6, -2], ink);
      });
  }
  function pine(x, y, h, f = ink) {
    box(x - h * 0.012, y - h * 0.8, h * 0.024, h * 0.8, f);
    const a = [];
    for (let j = 0; j < 2; j++) {
      let b = [];
      for (let i = 0; i <= 28; i++) {
        const t = i / 28;
        b.push(x + h * (j ? 1 : -1) * (0.006 + t * r(0.06, 0.19)), y - h + h * (t * 0.86 + 0.1 * t * r()));
      }
      a.push(j ? b.reduce((v, k, i) => (i % 2 ? v : [k, b[i + 1], ...v]), []) : b);
    }
    poly(a.flat(), f);
  }
  function shrub(x, y, w, h, f) {
    oval(x, y, w * 0.93, h * 0.82, f);
    for (let i = 0; i < 29; i++) {
      let a = r(0, PI * 2);
      oval(x + cos(a) * w * 0.86, y + sin(a) * h * 0.76, r(0.05, 0.29) * w, h * r(0.08, 0.37), f);
    }
  }
  function mtn(x, y, w, h, f = mid, snow = true) {
    const edge = rough(
      [
        x - w,
        y + h,
        x - w * 0.47,
        y + h * 0.49,
        x - w * 0.25,
        y + h * 0.34,
        x,
        y,
        x + w * 0.29,
        y + h * 0.28,
        x + w * 0.52,
        y + h * 0.59,
        x + w,
        y + h,
      ],
      5,
      h * 0.071
    );
    poly([...edge, x + w, y + h + 180, x - w, y + h + 180], f);
    c.save();
    c.clip();
    for (let i = 0; i < 35; i++) {
      const a = r(-1, 1),
        q = x + w * a,
        u = y + h * abs(a);
      poly(
        [q, u - h * 0.17, q + w * r(-0.18, 0.03), u + h * 0.49, q + w * r(0.1, 0.36), u + h * 0.6],
        i % 2 ? '#faf1ce21' : '#11153124'
      );
    }
    if (snow) {
      poly(
        [
          x - w,
          y - h,
          x + w,
          y - h,
          x + w,
          y + h * 0.68,
          ...rough(
            [
              x + w * 0.48,
              y + h * 0.45,
              x + w * 0.18,
              y + h * 0.29,
              x + w * 0.28,
              y + h * 0.56,
              x - w * 0.04,
              y + h * 0.21,
              x - w * 0.13,
              y + h * 0.42,
              x - w * 0.13,
              y + h * 0.2,
              x - w * 0.64,
              y + h * 0.67,
            ],
            4,
            h * 0.05
          ),
          x - w,
          y + h * 0.75,
        ],
        cream
      );
      poly(
        [
          x,
          y,
          ...rough(
            [
              x - w * 0.08,
              y + h * 0.23,
              x - w * 0.2,
              y + h * 0.4,
              x,
              y + h * 0.29,
              x + w * 0.04,
              y + h * 0.54,
              x + w * 0.13,
              y + h * 0.4,
              x + w * 0.55,
              y + h * 0.71,
            ],
            4,
            h * 0.04
          ),
          x + w,
          y + h,
          x + w,
          0,
          x,
          y - 55,
        ],
        f + '8f'
      );
    }
    c.restore();
  }
  function ripples(y, base = sea, x = 300) {
    box(0, y, 900, 660 - y, gradient(y, 730, haze, base, base, ink));
    for (let i = 0; i < 1190; i++) {
      let a = r(0, 900),
        b = r(y, 665),
        t = (b - y) / (665 - y);
      box(a, b, r(2, 53) * (t + 0.3), r(0.35, 2.9), pick([ink + '29', cream + '5a', base + '88']));
      if (i % 4 === 0) box(x + r(-125, 125) * (t + 0.3), b, r(1, 43), r(0.8, 3.2), cream + 'b0');
    }
  }
  function sail(x, y, z = 1) {
    at(x, y, z, () => {
      line([0, 0, 0, -69], ink, 1.7);
      poly([-3, -67, -31, -7, -3, -9], cream);
      poly([3, -53, 19, -10, 3, -9], '#ffe3b3');
      poly([-35, -5, 30, -5, 19, 2, -26, 2], ink);
      for (let i = 0; i < 14; i++) box(r(-18, 8), r(4, 53), r(4, 23), 2, cream + '82');
    });
  }
  function house(x, y, w, h, wall, roof, lit = false) {
    box(x, y, w, h, wall);
    box(x + w * 0.72, y, w * 0.28, h, '#391e2d40');
    poly([x - w * 0.07, y, x + w * 0.13, y - w * 0.19, x + w * 0.77, y - w * 0.19, x + w * 1.06, y], roof);
    poly([x + w * 0.7, y, x + w * 0.83, y - w * 0.18, x + w * 1.06, y], ink + '70');
    box(x, y, w, w * 0.04, '#1b203754');
    for (let j = y + w * 0.13; j < y + h - w * 0.15; j += w * 0.36)
      for (let i = 0; i < 3; i++) {
        let a = x + (0.12 + i * 0.31) * w;
        box(a, j, w * 0.094, w * 0.186, lit && r() > 0.35 ? '#ffca61' : ink);
        box(a - 2, j + w * 0.186, w * 0.13, w * 0.022, cream);
      }
  }
  function grass(y, f = ink, count = 750) {
    for (let i = 0; i < count; i++) {
      let x = r(-4, 904),
        b = r(y, 680),
        h = r(5, 68);
      poly([x - 3, b, x + r(-22, 22), b - h, x + 3, b], f);
    }
  }
  function flowers(y, f) {
    for (let i = 0; i < 420; i++) {
      let x = r(0, 900),
        b = r(y, 685),
        h = r(5, 55);
      line([x, b, x - 7, b - h], ink + '88', 1);
      oval(x - 7, b - h, r(1, 5), r(2, 6), pick(f));
    }
  }
  function fillTown(y, top, shade, lit) {
    for (let x = -4; x < 905;) {
      let w = r(10, 55),
        h = r(18, top);
      box(x, y - h, w, h, shade);
      box(x + w * 0.2, y - h - 7, w * 0.6, 9, shade);
      if (r() < 0.38) line([x + w * 0.3, y - h, x + w * 0.3, y - h - r(9, 36)], shade, 2);
      if (lit)
        for (let a = x + 4; a < x + w - 4; a += 7)
          for (let b = y - h + 6; b < y - 4; b += 11)
            if (r() < 0.42) box(a, b, 3, 5, pick(['#ffcb71', cream, '#dda178']));
      x += w - 1;
    }
  }
  // Light and atmosphere
  box(0, 0, 900, 660, gradient(0, 405, sky, haze));
  let [sx, sy, sr] = {
    fuji: [676, 145, 65],
    balloon: [328, 272, 76],
    paris: [292, 296, 76],
    savanna: [239, 302, 112],
    dune: [305, 246, 92],
  }[s] || [r(180, 720), r(110, 260), r(44, 88)];
  if (night || light === 'violet') {
    for (let i = 0; i < 580; i++) oval(r(0, 900), r(0, 350), r(0.3, 1.7), r(0.3, 1.6), cream + 'bf');
  }
  if (!['sea', 'blue', 'aqua', 'mist'].includes(light) && !night) oval(sx, sy, sr, sr, sun);
  if (!night) {
    for (let i = 0; i < 38; i++) oval(r(0, 900), r(24, 328), r(22, 152), r(0.4, 3.4), '#fff7e639');
    // Reverse a few sight lines so the repeat visits have a different approach.
    if ([19, 27, 35, 38, 43, 44, 48, 51, 55, 57].includes(id)) {
      c.translate(900, 0);
      c.scale(-1, 1);
    }
    if (s === 'fuji') {
      cloud(126, 160, 317, 65);
      cloud(762, 262, 388, 44);
      cloud(350, 93, 137, 14);
    } else for (let i = 0; i < 8; i++) cloud(r(0, 920), r(88, 299), r(90, 436), r(12, warm ? 40 : 146));
  }
  for (let k = 0; k < 3; k++)
    land(
      [
        -28,
        320 + 32 * k,
        180,
        r(255, 346) + k * 42,
        390,
        r(270, 370) + k * 22,
        630,
        r(262, 371) + k * 31,
        929,
        274 + k * 44,
      ],
      [far + '77', far, mid][k],
      31
    );
  // Reverse a few sight lines so the repeat visits have a different approach.
  if ([19, 27, 35, 38, 43, 44, 48, 51, 55, 57].includes(id)) {
    c.translate(900, 0);
    c.scale(-1, 1);
  }
  if (s === 'fuji') {
    const mountain = rough(
      [-60, 382, 150, 313, 261, 248, 386, 134, 423, 135, 453, 132, 585, 246, 702, 312, 952, 388],
      5,
      4
    );
    poly(mountain, gradient(130, 380, '#22456a', '#366992', '#699eb2'));
    c.save();
    c.clip();
    const ice = rough(
      [
        158, 309, 307, 225, 285, 253, 352, 206, 330, 242, 398, 184, 374, 254, 426, 191, 446, 234, 457, 198, 519,
        251, 486, 207, 632, 287,
      ],
      4,
      8
    );
    poly(
      [130, 77, 660, 77, ...ice.reverse().reduce((a, t, i, v) => (i % 2 ? [...a, t, v[i - 1]] : a), [])],
      cream
    );
    for (let i = 0; i < 94; i++) {
      let x = r(250, 575),
        t = x - 420,
        y = 132 + abs(t) * 0.82;
      poly(
        [x, y, x + t * r(0.29, 1.3), y + r(31, 145), x + r(2, 19), y + 22],
        t > -10 ? '#2049776b' : '#fbe9ce50'
      );
    }
    poly(
      [426, 133, 475, 134, 774, 316, 555, 258, 485, 231, 465, 192, 480, 231, 440, 186, 423, 212],
      '#284b7e56'
    );
    c.restore();
    land([-22, 316, 160, 341, 344, 366, 585, 337, 724, 342, 928, 297], '#397f91', 14);
    land([-22, 352, 290, 376, 579, 366, 767, 360, 928, 317], '#175567', 8);
    for (let i = 0; i < 130; i++)
      box(r(0, 900), r(371, 382), r(2, 18), r(1, 6), pick([cream, '#b77354', '#93b7ba']));
    ripples(385, sea, 415);
    poly([165, 386, 720, 386, 413, 562], mid + '31');
    for (let i = 0; i < 150; i++) {
      let y = r(392, 558);
      box(408 + r(-1, 1) * (570 - y), y, r(4, 54), r(0.3, 2), cream + '37');
    }
    sail(316, 440, 0.57);
    at(642, 512, 1, () => {
      for (let x of [-66, 66]) {
        line([x, 0, x * 0.89, -176], '#7f2824', 17);
        line([x - 4, 0, x * 0.89 - 4, -176], '#e34321', 9);
        box(x - 11, -30, 22, 31, '#1a3037');
        box(x - 10, 2, 18, 91, '#84332d6b');
      }
      box(-95, -139, 190, 12, '#cd3923');
      box(-102, -174, 204, 15, '#e8461c');
      box(-11, -161, 22, 26, '#91261a');
      box(-8, -160, 16, 24, ink);
      poly([-128, -194, -95, -187, 95, -187, 128, -194, 114, -175, -114, -175], ink);
      line([-119, -178, 119, -178], '#c33623', 5);
      for (let i = 0; i < 42; i++) box(r(-90, 88), r(4, 107), r(2, 21), 2, sea);
    });
    birds(490, 95, 0.74, 4);
    for (let i = 0; i < 48; i++) pine(r(764, 935), r(462, 580), r(55, 170), '#133d43');
    land([-20, 463, 116, 520, 360, 649, 590, 605, 900, 492], ink, 14);
    for (let j = 0; j < 10; j++) {
      let y = r(258, 600),
        x = r(4, 172) * (y / 480);
      line([-22, y + 62, x, y], ink, 12);
      for (let i = 0; i < 5; i++) shrub(x - i * 29, y + i * 10, r(22, 47), r(12, 23), ink);
    }
    for (let i = 0; i < 55; i++)
      shrub(r(728, 954), r(533, 675), 32, 15, pick(['#ad361d', '#ed6330', ink, '#8d3019']));
  } else if (['riviera', 'dome', 'beacon', 'coast', 'mill'].includes(s)) {
    const white = s === 'dome' || s === 'mill',
      cliff = s === 'coast';
    if (id % 2 === 0 && !white) {
      c.translate(900, 0);
      c.scale(-1, 1);
    }
    if (s === 'riviera') {
      land([-20, 293, 117, 339, 180, 392, 290, 410, 434, 334, 655, 162, 754, 172, 925, 34], mid, 17);
      land([-20, 341, 145, 408, 391, 410, 628, 284, 825, 118, 925, 130], '#235c65', 18);
    }
    ripples(404, white ? '#14649a' : sea, 217);
    sail(137, 476, 0.87);
    sail(289, 438, 0.44);
    sail(62, 421, 0.25);
    const base = cliff ? 282 : 389;
    land(
      [base, 555, base + 79, cliff ? 201 : 378, 689, cliff ? 203 : 321, 848, 272, 929, 147],
      cliff ? '#f7dbb3' : '#735341',
      12
    );
    for (let i = 0; i < 90; i++) {
      let x = r(base, 921),
        y = r(cliff ? 244 : 394, 595),
        w = r(8, 61);
      poly(
        [x, y, x + w * 0.68, y - r(24, 126), x + w, y - 52, x + w * 1.1, y + 22, x + 6, y + 28],
        pick(
          cliff ? ['#debb9a', '#f3d5ac', '#b69b8a', '#ffebbb'] : ['#425357', '#8d6953', '#d99868', '#563e39']
        )
      );
    }
    for (let i = 0; i < 56; i++)
      shrub(r(449, 942), r(309, 453), r(12, 70), r(15, 56), pick(['#274f3f', '#3d6948', '#8d9942']));
    if (white || s === 'riviera') {
      const walls = white
        ? ['#fffbdc', '#fff7e3', '#f4e1cf']
        : ['#fbdf98', '#fcab62', '#fff2ca', '#e8784b', '#fecb6a', '#e4785b', '#f9dcbe'];
      for (let k = 0; k < 6; k++) {
        for (let x = 492 - k * 31; x < 945;) {
          let w = r(28, 65) + k * 6,
            y = 408 - (x - 370) * 0.47 + k * 38 - r(23, 113);
          if (r() < 0.22) oval(x, y, 8, 66, '#1a493f');
          house(
            x,
            y,
            w,
            w * r(0.97, 1.88),
            pick(walls),
            white ? pick(['#edf5e5', '#166abb']) : pick(['#b64a2c', '#944232'])
          );
          if (r() < 0.33) shrub(x + w, y + w * 1.2, 33, 15, '#3b6631');
          x += w + r(-2, 8);
        }
      }
      if (white || id === 1) {
        const x = white ? 504 : 713,
          y = white ? 391 : 258,
          w = white ? 83 : 39;
        box(x - w, y, w * 2, 214, '#fff4d5');
        oval(x, y, w, w * 1.17, white ? '#165db3' : '#f59132');
        c.save();
        c.clip();
        for (let i = -3; i <= 4; i++) oval(x + w * i * 0.45, y, 5, w, white ? '#2d86c7' : '#fddb5d');
        c.restore();
        box(x - w, y, w * 2, 93, '#fff4d5');
        box(x + w * 0.32, y, w * 0.68, 94, '#b1c8d2');
        box(x - 4, y - 1.17 * w - 20, 8, 23, ink);
        box(x - 11, y - 1.17 * w - 14, 22, 4, ink);
        for (let i = -1; i <= 1; i++) {
          let a = x + i * w * 0.6;
          box(a - 5, y + 12, 10, 32, '#334768');
          oval(a, y + 12, 5, 7, '#334768');
        }
      }
    }
    if (cliff) {
      poly(
        [base + 48, 230, ...rough([base + 95, 173, 539, 231, 896, 108, 930, 132], 4, 13), 930, 231, 566, 285],
        '#658c36'
      );
      for (let i = 0; i < 83; i++) {
        let x = r(340, 960);
        poly([x, 249, x + r(6, 27), 236, x + r(-67, 41), r(345, 470)], '#553b3929');
      }
      land([374, 620, 602, 508, 924, 339], '#487539', 13);
    }
    if (s === 'beacon' || s === 'mill') {
      let x = 654;
      poly([x - 58, 408, x - 29, 171, x + 29, 171, x + 58, 408], '#ffefcd');
      for (let j = 0; j < 3; j++) box(x - 6, 202 + j * 64, 12, 22, ink);
      if (s === 'mill') {
        poly([x - 57, 180, x, 83, x + 57, 180], '#8a553e');
        for (let j = 0; j < 10; j++)
          at(x, 199, 1, () => {
            c.rotate((j * PI) / 5);
            line([0, 0, 0, -157], ink);
            poly([0, -48, 0, -145, 33, -135], '#fffbd5');
          });
      } else {
        poly([x - 43, 304, x - 38, 251, x + 38, 251, x + 43, 304], '#e1482a');
        box(x - 43, 161, 86, 16, ink);
        box(x - 24, 115, 48, 48, cream);
        for (let a = -25; a <= 25; a += 12) box(x + a, 113, 4, 49, ink);
        poly([x - 41, 118, x, 82, x + 41, 118], '#da4028');
        line([x, 97, x, 62], ink, 4);
      }
    }
    for (let i = 0; i < 92; i++) {
      let x = r(338, 970);
      shrub(
        x,
        r(589, 693) - (x - 370) * 0.2,
        r(22, 66),
        r(14, 46),
        pick(['#103d36', '#265535', '#577333', '#729138'])
      );
    }
    if (white || s === 'riviera')
      for (let i = 0; i < 245; i++)
        oval(r(706, 933), r(496, 677), r(1, 12), r(2, 11), pick(['#b82750', '#ec4667', '#ff9e8c']));
    birds(106, 174, 0.93, 4);
  } else if (s === 'balloon') {
    for (let j = 0; j < 4; j++)
      land(
        [
          -40,
          r(352, 402) + j * 44,
          280,
          r(361, 421) + j * 52,
          610,
          r(350, 403) + j * 41,
          921,
          r(290, 409) + j * 57,
        ],
        ['#db8870', '#be6460', '#964b52', '#743b4e'][j],
        24
      );
    for (let i = 0; i < 110; i++) {
      let x = r(-50, 930),
        y = r(448, 636),
        z = (y - 360) / 135;
      at(x, y, z, () => {
        let h = r(24, 95),
          w = r(12, 38);
        poly([-w, 0, -5, -h, 3, -h, w, 0], '#e09264');
        poly([-5, -h, 4, -h, w, 0, -4, 4, 5, -14], '#92444a');
        poly([-9, -h + 2, 1, -h - 12, 10, -h + 5, -12, -h + 6], '#7d3d46');
        box(-2, -h * 0.62, 4, 6, '#633341');
      });
    }
    function balloon(x, y, z, cols) {
      at(x, y, z, () => {
        const shape = () => {
          c.beginPath();
          c.moveTo(-14, 110);
          c.bezierCurveTo(-30, 80, -92, 31, -84, -24);
          c.bezierCurveTo(-75, -114, 76, -114, 84, -24);
          c.bezierCurveTo(92, 31, 30, 80, 14, 110);
          c.closePath();
        };
        shape();
        c.fillStyle = cols[0];
        c.fill();
        c.save();
        c.clip();
        for (let i = -4; i < 5; i++) {
          let a = i / 5,
            b = (i + 1) / 5;
          c.beginPath();
          c.moveTo(a * 36, -98);
          c.bezierCurveTo(a * 125, -48, a * 86, 32, a * 13, 112);
          c.lineTo(b * 13, 112);
          c.bezierCurveTo(b * 86, 32, b * 125, -48, b * 36, -98);
          c.fillStyle = cols[abs(i) % cols.length];
          c.fill();
        }
        for (let a of [30, 39, 76]) line([-90, a, 0, a + 11, 90, a], cols[2], 5);
        const g = c.createLinearGradient(-85, 0, 85, 0);
        g.addColorStop(0, '#ffbb5666');
        g.addColorStop(0.42, '#fed77800');
        g.addColorStop(1, '#4220409c');
        box(-90, -100, 189, 217, g);
        c.restore();
        line([-12, 108, -8, 129, 8, 129, 13, 108], ink, 2);
        box(-10, 122, 20, 16, ink);
        box(-15, 103, 30, 8, ink);
      });
    }
    const colors = [
      ['#d85029', '#ffb634', '#9c2830', '#ffe193'],
      ['#9c3841', '#f9983b', '#fce8b1', '#883449'],
      ['#584264', '#ffd894', '#ba4e45', '#e8844b'],
    ];
    for (let i = 0; i < 19; i++) balloon(r(14, 890), r(88, 344), r(0.04, 0.21), pick(colors));
    balloon(195, 235, 0.53, colors[2]);
    balloon(765, 319, 0.32, colors[1]);
    balloon(547, 166, 1.14, colors[0]);
    land([-20, 532, 225, 594, 385, 606, 775, 535, 924, 452], ink, 22);
  } else if (['alps', 'snow', 'lake', 'aurora', 'hills', 'field', 'falls', 'rice'].includes(s)) {
    if (night) {
      for (let j = 0; j < 2; j++) {
        c.save();
        c.globalCompositeOperation = 'screen';
        for (let x = -5; x < 904; x += 2) {
          let y = 177 + sin(x * 0.009 + j * 3) * 74 + cos(x * 0.019) * 18 + j * 44,
            h = r(86, 220);
          let g = gradient(y - h, y + 38, '#23ddde00', '#1adcb02b', j ? '#59f4a54c' : '#3ae7b690', '#26d9da00');
          poly([x + 66, y - h, x + 69, y - h, x + 2, y + 38, x, y + 38], g);
        }
        c.restore();
      }
    }
    const plain = ['hills', 'field', 'rice'].includes(s),
      winter = s === 'snow' || night;
    if (!plain) {
      for (let x = -45; x < 1090; x += 176) mtn(x, r(152, 245), 268, 256, far);
      mtn(id % 2 ? 282 : 642, s === 'alps' ? 51 : 126, 336, 343, mid);
      mtn(id % 2 ? 720 : 157, r(119, 205), 285, 287, mid);
    }
    for (let j = 0; j < 3; j++) {
      let col = (
        winter ? [mid, '#173858', ink] : plain ? [far, '#507d63', '#2b5d4e'] : ['#367373', '#1e5152', '#143d3a']
      )[j];
      const edge = (x) => 352 + j * 42 + sin(x / 161 + j * 4) * 48 + (j === 1 ? -25 : 18);
      for (let x = -10; x < 917; x += 4) {
        let y = edge(x);
        box(x, y, 6, 355, col);
        if (!plain) pine(x, y + 7, r(10, 64), col);
      }
    }
    if (night || s === 'lake') {
      ripples(419, night ? '#164465' : '#0f8a96', 440);
      for (let i = 0; i < 232; i++) {
        let x = r(0, 900);
        box(x, r(421, 612), r(3, 45), r(1, 4), night ? '#54f2bb42' : '#56ebcc70');
      }
      if (!night) sail(454, 501, 0.54);
    } else {
      let slope = winter ? '#e6edee' : plain ? '#99b34f' : '#8db542';
      land([-22, 363, 207, 422, 493, 470, 779, 421, 937, 358], slope, 7);
      land([-24, 507, 418, 502, 719, 416, 925, 396], winter ? '#99c6d4' : '#568836', 8);
      land(
        [-25, 478, 256, 468, 647, 550, 922, 474],
        winter ? cream : gradient(456, 670, '#9fb539', '#2e6329'),
        8
      );
    }
    if (s === 'falls') {
      const w = id === 38 ? 90 : 205,
        x0 = id === 38 ? 308 : 445;
      land([-20, 263, 222, 342, x0, 314, 618, 273, 925, 361], mid, 34);
      for (let j = 0; j < 130; j++) {
        let x = r(0, 900),
          y = 335 + r(-19, 82);
        poly(
          [x, y, x + r(6, 44), y - r(32, 84), x + r(32, 82), 578, x - 17, 623],
          pick([ink, mid, '#26494c', '#27544d'])
        );
      }
      for (let i = 0; i < 280; i++) {
        let x = r(x0 - w * 0.5, x0 + w * 0.5);
        box(x, 305 + r(-29, 41), r(1, 9), r(217, 296), '#eef9e9a6');
      }
      for (let i = 0; i < 80; i++) oval(r(231, 646), r(552, 608), r(16, 63), r(6, 43), '#ebf7eb44');
    }
    if (s === 'rice' || s === 'field') {
      for (let j = 0; j < 11; j++) {
        let x = 320 + j * 38;
        land(
          [-20, 390 + j * 18, x, 411 + 19 * j, x + 255, 370 + 21 * j, 925, 339 + j * 29],
          s === 'rice' ? '#95ac36' : '#806994',
          9
        );
        land(
          [-20, 401 + j * 19, x, 427 + 19 * j, x + 255, 388 + 21 * j, 925, 352 + j * 29],
          s === 'rice' ? '#386335' : '#4a345e',
          8
        );
      }
    }
    if (night) land([-21, 474, 246, 513, 472, 539, 582, 636, 828, 608, 924, 534], ink, 7);
    if (!['lake', 'falls', 'rice'].includes(s)) {
      for (let i = 0; i < 3; i++) {
        let z = [0.64, 1, 0.4][i],
          x = (night ? 242 : 554) + [102, 0, -90][i];
        house(
          x,
          (night ? 492 : 467) - z * 57,
          95 * z,
          70 * z,
          night ? '#be3d28' : '#77422b',
          winter ? cream : '#432a22',
          winter
        );
      }
    }
    if (!plain) {
      for (let k = 0; k < 2; k++)
        for (let i = 0; i < 28; i++) {
          let a = r(0, 169);
          pine(k ? 913 - a : a - 16, r(535, 710), r(112, 407) - a * 0.87, ink);
        }
    }
    if (id === 19 || id === 44) {
      for (let j = 0; j < 7; j++) pine(59 + j * 72, 548 + r(-14, 44), r(73, 193), ink);
      line([916, 637, 701, 580, 622, 535, 680, 504, 656, 471], cream, 16);
    }
    if (id === 55) {
      for (let j = 0; j < 23; j++) {
        let x = r(555, 948);
        pine(x, 550, r(164, 450), ink);
      }
      for (let j = 0; j < 4; j++) house(j * 54 + 473, 464, 63, 75, '#753431', cream, true);
    }
    if (id === 27 || id === 57) {
      for (let j = 0; j < 136; j++) {
        let x = r(0, 915),
          y = r(523, 688),
          h = r(20, 108);
        line([x, y, x + 18, y - h], ink, 3);
        for (let k = 0; k < 10; k++)
          oval(x + 20 - k, y - h + k * 5, r(3, 9), r(3, 7), pick(['#8e509f', '#e4a0c8', '#bc80cb']));
      }
    }
    if (id === 33) {
      line([578, 546, 547, 196], ink, 23);
      for (let j = 0; j < 40; j++) {
        let x = r(-155, 165),
          y = r(133, 336);
        line([555, 411, 561 + x * 0.8, y + 132, 542 + x, y], ink, r(2, 6));
        shrub(542 + x, y, 32, 16, cream);
      }
    }
    if (s === 'snow')
      for (let i = 0; i < 660; i++) oval(r(0, 900), r(0, 660), r(0.8, 3.2), r(1, 4), '#fffdfaaf');
    if (!winter) {
      grass(594, ink + 'ae');
      flowers(576, s === 'field' || id === 27 ? ['#bf99f1', '#946ed5'] : ['#fff5b5', '#ffc349', '#ffe8ae']);
      birds(524, 93, 0.73, 3);
    }
  } else if (['dune', 'mesa', 'savanna', 'pyramid'].includes(s)) {
    if (s === 'mesa') {
      for (let j = 0; j < 4; j++) {
        const x = [184, 285, 571, 775][j],
          y = [123, 188, 186, 79][j],
          w = [86, 27, 35, 110][j];
        poly(
          rough(
            [
              x - w * 1.7,
              454,
              x - w,
              307,
              x - w * 0.89,
              y + 35,
              x - w * 0.78,
              y,
              x + w * 0.77,
              y,
              x + w * 0.9,
              y + 30,
              x + w,
              323,
              x + w * 1.6,
              440,
            ],
            3,
            7
          ),
          night ? mid : '#b1462a'
        );
        poly(
          [
            x - w * 0.3,
            y,
            x + w * 0.7,
            y,
            x + w * 0.98,
            340,
            x + w * 1.6,
            442,
            x - w * 0.5,
            451,
            x - w * 0.18,
            377,
          ],
          ink + 'af'
        );
      }
    }
    if (s === 'pyramid')
      for (let [x, y, h] of [
        [661, 251, 187],
        [423, 120, 313],
        [101, 298, 130],
      ]) {
        poly([x, y, x + h * 1.1, y + h, x - h * 1.21, y + h], '#d6883f');
        poly([x, y, x + h * 1.1, y + h, x - h * 0.26, y + h], '#6a3632');
      }
    for (let i = 0; i < 5; i++) {
      let y = 400 + 54 * i,
        x = r(184, 722);
      land(
        [-25, y, x - 162, y + 18, x, y - 38, 926, y + 18],
        night ? ink : [mid, '#da7835', '#ef9339', '#a34529', ink][i],
        7
      );
      poly([x, y - 38, x - 115, y + 35, 926, y + 48, 926, y + 18], ink + '50');
    }
    if (s === 'savanna') {
      line([731, 546, 687, 339, 619, 280], ink, 18);
      line([689, 352, 754, 248], ink, 12);
      for (let i = 0; i < 35; i++) {
        let x = r(512, 882);
        shrub(x, 236 + abs(x - 717) * 0.35 + r(-18, 27), 66, 24, ink);
      }
    }
    if (id === 22)
      for (let j = 0; j < 32; j++) {
        let x = r(0, 940),
          y = r(222, 498);
        poly([x - 34, 555, x - 19, y, x + 19, y - 21, x + 34, 558], '#d7704a');
        poly([x - 9, 555, x + 8, y - 14, x + 19, y - 21, x + 34, 558], '#843249');
      }
    if (s === 'mesa') poly([427, 443, 455, 443, 693, 660, 101, 660], ink);
    else
      for (let i = 0; i < 5; i++)
        at(129 + 111 * i, 526 + sin(i) * 16, r(0.59, 1), () => {
          oval(0, -50, 29, 14, ink);
          oval(5, -63, 14, 11, ink);
          const h = s === 'savanna' ? 124 : 81;
          line([18, -51, 34, -h, 47, -h], ink, 9);
          for (let k = 0; k < 4; k++) line([k * 11 - 17, -51, k * 14 - 19 + r(-9, 5), 0], ink, 4);
        });
    grass(620);
    if (!night) birds(255, 173, 0.8);
  } else if (['palm', 'karst', 'salt', 'boats'].includes(s)) {
    ripples(363, sea, sx);
    if (s === 'salt') {
      box(0, 363, 904, 300, gradient(363, 717, haze, sky));
      oval(sx, 726 - sy, sr, sr, sun);
      for (let j = 0; j < 540; j++) box(r(0, 900), r(372, 648), r(4, 61), r(0.5, 2), cream + '55');
    }
    if (s === 'karst') {
      for (let j = 0; j < 11; j++) {
        let x = r(-21, 914),
          w = r(39, 134),
          y = r(382, 495),
          h = r(121, 361);
        let f = [mid, '#246461', ink][j % 3];
        poly(
          rough(
            [x - w, y, x - w * 0.65, y - h * 0.65, x - w * 0.5, y - h, x + w * 0.57, y - h * 0.94, x + w, y],
            4,
            14
          ),
          f
        );
        for (let i = 0; i < 48; i++) {
          let t = r(-0.48, 0.55);
          shrub(x + w * t, y - h + abs(t) * 50, r(12, 31), r(3, 24), f);
        }
        for (let i = 0; i < 18; i++) {
          let t = r(-0.7, 0.6);
          poly([x + w * t, y, x + w * t + 12, y - h * r(0.33, 0.93), x + w * t + 21, y], ink + '38');
        }
      }
    }
    if (s === 'palm') {
      land([-10, 480, 218, 555, 577, 585, 935, 553], '#ffda95', 8);
      for (let j = 0; j < 3; j++)
        at([24, 166, 851][j], 594, [1, 0.75, 0.88][j], () => {
          if (j !== 2) c.scale(-1, 1);
          c.beginPath();
          c.moveTo(0, 0);
          c.quadraticCurveTo(42, -180, -149, -399);
          c.strokeStyle = ink;
          c.lineWidth = 24;
          c.stroke();
          for (let i = -3; i <= 3; i++)
            at(-149, -399, 1, () => {
              c.rotate(i * 0.68);
              for (let a = 0; a < 210; a += 4)
                poly(
                  [
                    a,
                    -a * 0.19 + (a * a) / 344,
                    a + 22,
                    -a * 0.19 + (a * a) / 344 + sin((PI * a) / 210) * r(26, 68),
                    a + 10,
                    -a * 0.19 + (a * a) / 344,
                  ],
                  ink
                );
            });
        });
    }
    if (s !== 'salt') {
      for (let i = 0; i < (s === 'boats' ? 9 : 2); i++) sail(r(140, 759), r(421, 552), r(0.39, 1.65));
      birds(335, 137);
    } else
      for (let i = 0; i < 11; i++)
        at(r(120, 758), r(414, 575), r(0.36, 1), () => {
          line([0, 0, 0, -33, -13, -51, -3, -71, 6, -71], ink, 3);
          oval(-5, -35, 19, 9, '#db616a');
        });
  } else {
    fillTown(428, 92, far, false);
    fillTown(467, s === 'city' ? 224 : 97, mid, night);
    if (s === 'paris') {
      at(564, 458, 1, () => {
        const edge = (t) => 10 + t ** 3 * 116;
        for (let j = -1; j <= 1; j += 2)
          for (let i = 0; i < 32; i++) {
            let a = edge(i / 32),
              b = edge((i + 1) / 32),
              y = -366 + i * 11;
            line([a * j, y, b * j, y + 12], ink, 6);
            line([0.47 * a * j, y, 0.47 * b * j, y + 12], ink, 4);
            line([a * j, y, 0.47 * b * j, y + 12], ink, 2);
            line([0.47 * a * j, y, b * j, y + 12], ink, 2);
          }
        line([0, -407, 0, -347], ink, 5);
        box(-13, -363, 26, 19, ink);
        box(-50, -127, 100, 13, ink);
        box(-91, -69, 182, 15, ink);
        c.beginPath();
        c.arc(0, 12, 70, PI, 2 * PI);
        c.strokeStyle = ink;
        c.lineWidth = 15;
        c.stroke();
      });
    }
    if (id === 39) {
      for (let j = 0; j < 6; j++) {
        const x = 185 + j * 97,
          h = [109, 171, 242, 181, 138, 89][j];
        c.beginPath();
        c.moveTo(x, 438);
        c.quadraticCurveTo(x + 15, 368, x - 70, 438 - h);
        c.quadraticCurveTo(x + 78, 438 - h * 0.83, x + 125, 438);
        c.fillStyle = cream;
        c.fill();
        poly([x, 438, x + 37, 438 - h * 0.54, x + 125, 438], far);
      }
    } else if (s === 'tower' || s === 'city') {
      box(544, 188, 48, 285, ink);
      box(553, 148, 30, 92, ink);
      box(563, 76, 8, 126, ink);
      if (s === 'tower') {
        box(524, 148, 88, 43, ink);
        box(525, 155, 88, 5, '#ffa14d');
      }
    }
    if (['pagoda', 'temple', 'abbey'].includes(s)) {
      if (s === 'abbey') {
        land([-30, 461, 294, 415, 442, 272, 651, 438, 932, 459], ink, 9);
        for (let j = 0; j < 14; j++) {
          let x = 306 + j * 21,
            y = 194 + abs(x - 445) * 1.38;
          box(x, y, 36, 425 - y, mid);
          poly([x - 4, y, x + 18, y - (j === 7 ? 137 : 43), x + 39, y], ink);
          box(x + 7, y + 15, 5, 15, cream);
        }
      } else if (s === 'temple') {
        for (let i = 0; i < 10; i++)
          at(i * 100 + 21, 469, i === 4 ? 1.1 : r(0.18, 0.76), () => {
            poly(
              [
                -102, 0, -94, -61, -61, -95, -40, -167, -10, -199, 0, -356, 13, -194, 44, -168, 61, -90, 90,
                -58, 95, 0,
              ],
              ink
            );
            for (let j = 0; j < 12; j++) box(-84 + j * 5, -9 - j * 14, 168 - j * 10, 6, '#eca940');
          });
      } else
        for (let i = 0; i < 5; i++)
          at(167 + i * 154, 465, [0.26, 0.42, 1, 0.66, 0.36][i], () => {
            line([0, 0, 0, -393], ink, 7);
            for (let j = 0; j < 5; j++) {
              let y = -72 - j * 64,
                w = 173 - j * 27;
              box(-w * 0.6, y, w * 1.2, 77, s === 'pagoda' ? '#a13624' : mid);
              for (let l = -3; l <= 3; l++) box((l * w) / 6 - 5, y + 26, 10, 37, ink);
              poly(
                [
                  -w,
                  y - 8,
                  -w * 0.7,
                  y,
                  -w * 0.12,
                  y - 44,
                  0,
                  y - 73,
                  w * 0.16,
                  y - 42,
                  w * 0.7,
                  y,
                  w,
                  y - 8,
                  w * 0.92,
                  y + 14,
                  -w * 0.92,
                  y + 14,
                ],
                ink
              );
              line([-w, y - 8, -w * 0.63, y, w * 0.71, y, w, y - 8], cream, 4);
            }
          });
    }
    if (s === 'canal')
      for (let x = 0; x < 900; x += 76)
        house(x, r(148, 242), 74, 315, pick(['#803831', '#22475c', '#c16649', '#be8148']), ink);
    if (s !== 'canal') fillTown(472, 46, ink, true);
    ripples(472, sea, 284);
    if (s === 'bridge') {
      for (let x of [222, 684]) {
        box(x, 121, 20, 405, '#b23720');
        box(x + 50, 121, 20, 405, '#b23720');
        for (let j = 0; j < 6; j++) box(x, 149 + j * 62, 55, 16, '#922a18');
      }
      for (let start of [-209, 253, 715])
        for (let i = 0; i < 462; i += 9) {
          let x = i + start,
            y = 136 + sin((i * PI) / 462) * 190;
          line([x, y, x, 408], '#9c3420', 2);
          line([x, y, x + 9, 136 + sin(((i + 9) * PI) / 462) * 190], '#b23820', 8);
        }
      box(0, 398, 900, 22, '#982912');
    }
    if (['canal', 'paris'].includes(s)) {
      for (let x = -20; x < 923; x += 274) {
        box(x, 471, 22, 76, ink);
        c.beginPath();
        c.moveTo(x, 536);
        c.quadraticCurveTo(x + 135, 419, x + 274, 536);
        c.lineWidth = 17;
        c.strokeStyle = ink;
        c.stroke();
      }
      box(0, 462, 900, 24, ink);
      for (let x = 0; x < 900; x += 11) box(x, 448, 2, 17, ink);
      box(0, 448, 904, 3, ink);
      for (let i = 0; i < 2; i++) {
        let x = [93, 812][i];
        box(x, 264, 9, 376, ink);
        poly([x - 11, 265, x - 19, 209, x + 28, 209, x + 21, 265], ink);
        box(x - 8, 216, 26, 39, '#ffdd87');
        poly([x - 26, 209, x + 3, 180, x + 35, 209], ink);
      }
    }
    for (let i = 0; i < 80; i++) {
      let x = r(0, 900);
      shrub(x, 679 - abs(460 - x) * 0.26 + r(-39, 48), r(21, 58), r(17, 63), ink);
    }
    if (s === 'pagoda' || s === 'paris') {
      for (let i = 0; i < 84; i++) {
        let x = r(-50, 340),
          y = 134 - x * 0.47 + r(-69, 61);
        shrub(x, y, r(16, 44), r(8, 24), s === 'paris' ? ink : pick(['#f59891', '#fac4b3', '#9e4142']));
      }
    }
    birds(240, 169, 1.23);
  }
  if (id === 20 || id === 36) {
    for (let j = 0; j < 19; j++) {
      const x = 45 * j + r(-15, 15),
        y = 52 + 66 * sin(x / 284);
      line([x, y, x + 46, 52 + 66 * sin((x + 46) / 284)], ink, 2);
      box(x, y, 2, 22, ink);
      oval(x, y + 27, 14, 21, pick(['#e65130', '#ffd471', '#ef9135']));
      box(x - 6, y + 46, 13, 5, ink);
    }
  }
  if (id === 12 || id === 21 || id === 31 || id === 46) {
    for (let i = 0; i < 997; i++) {
      let x = r(0, 950),
        y = r(0, 675);
      line([x, y, x - 7, y + 17], '#d6edff56', r(0.5, 1.2));
    }
  }
  // Grain is added in linear screen space, together with a subtle printed vignette.
  c.resetTransform();
  const im = c.getImageData(0, 0, width, canvas.height),
    p = im.data;
  for (let i = 0; i < p.length; i += 4) {
    let x = ((i / 4) % width) / width - 0.5,
      y = i / p.length - 0.48;
    let k = (r() + r() - 1) * 34 - (x * x + y * y) * 24 + 4;
    if (r() < 0.003) k += r(12, 49);
    for (let j = i; j < i + 3; j++) p[j] += k;
  }
  c.putImageData(im, 0, 0);
}
