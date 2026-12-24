// Plates for the three-ink landscape. Static etching is rasterised once at
// display resolution. Every scratch and splinter has a fixed plate coordinate.
const Print = (() => {
  const TAU = 2 * Math.PI;
  const clamp = (n) => Math.max(0, Math.min(1, n)),
    mix = (a, b, t) => a + (b - a) * t;
  function seed(key) {
    let a = key | 0;
    return () => {
      a = (Math.imul(1664525, a) + 1013904223) | 0;
      return (a >>> 0) / 4294967296;
    };
  }
  const disc = (g, x, y, r, c) => {
    if (r <= 0) return;
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  };
  const path = (g, d, c, l = 0) => {
    let p = typeof d === 'string' ? new Path2D(d) : d;
    if (l) {
      g.lineWidth = l;
      g.strokeStyle = c;
      g.stroke(p);
    } else {
      g.fillStyle = c;
      g.fill(p);
    }
  };
  function line(g, c, l, x, y, a, b) {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(a, b);
    g.lineWidth = l;
    g.strokeStyle = c;
    g.stroke();
  }
  function arc(g, c, width, x, y, r, h = r, start = 0, end = TAU, angle = 0) {
    if (r <= 0 || h <= 0) return;
    g.beginPath();
    g.ellipse(x, y, r, h, angle, start, end);
    g.lineWidth = width;
    g.strokeStyle = c;
    g.stroke();
  }
  function glint(g, x, y, r, c) {
    g.save();
    g.translate(x, y);
    g.scale(r, r);
    path(g, 'M0 -1.5Q.07 -.1 1 0Q.07 .1 0 1.5Q-.07 .1 -1 0Q-.07 -.1 0 -1.5', c);
    g.restore();
  }
  function plate(w, h, s, fn) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(w * s);
    canvas.height = Math.ceil(h * s);
    const ctx = canvas.getContext('2d');
    ctx.scale(canvas.width / w, canvas.height / h);
    fn(ctx);
    return canvas;
  }
  function moon() {
    return plate(500, 500, 1.8, (g) => {
      const R = seed(551);
      disc(g, 250, 250, 247, red);
      g.fillStyle = ink;
      for (let i = 0; i < 15500; i++) {
        const a = R() * TAU,
          s = 247 * (1 - Math.pow(R(), 4.2)),
          x = 250 + s * Math.cos(a),
          y = 250 + s * Math.sin(a);
        if (
          i % 5 === 0 ||
          R() < 0.24 + 0.2 * Math.sin(x * 0.056 + Math.sin(y * 0.078) * 2) + 0.13 * Math.cos(y * 0.1)
        ) {
          const w = 0.25 + R() ** 3 * 1.6;
          g.fillRect(x, y, w, w * R());
        }
      }
      for (let i = 0; i < 3800; i++) {
        const a = R() * TAU,
          s = 246 + 3.4 * R();
        g.fillStyle = R() > 0.45 ? red : ink;
        g.fillRect(250 + s * Math.cos(a), 250 + s * Math.sin(a), 0.5 + R() * 1.7, 0.45 + R());
      }
    });
  }
  function starPlate(g, w, h) {
    const R = seed(4571);
    for (let i = 0; i < (w * h) / 500; i++) {
      const x = R() * w,
        y = R() * h,
        r = 0.32 + R() ** 4 * 1.45;
      g.fillStyle = R() < 0.95 ? paper : red;
      g.fillRect(x, y, r, r * (1 + R() * 0.5));
      if (i % 19 === 0)
        for (let j = 0; j < 10; j++) g.fillRect(x + R() * 32 - 16, y + R() * 32 - 16, R() + 0.3, R() + 0.3);
    }
  }
  // Tiled roof with separate ridge, fan of clay tiles, end caps and brackets.
  function roof(g, x, y, s, flip = false, day = false, key = 92) {
    const R = seed(key);
    g.save();
    g.translate(x, y);
    g.scale(flip ? -s : s, s);
    const pale = paper;
    const eave = (u) => 47 + 297 * u - 272 * u * u - 9 * Math.sin(Math.PI * u);
    const ridge = (u) => -53 + Math.sin(u * Math.PI) * 22 + 7 * u;
    const endX = (u) => u * 680,
      topX = (u) => 155 + u * 363;
    const E = (u) => [endX(u), eave(u)],
      T = (u) => [topX(u), ridge(u)];
    function curve(fn, a, b, n = 70) {
      const p = new Path2D();
      for (let i = 0; i <= n; i++) p.lineTo(...fn(mix(a, b, i / n)));
      return p;
    }
    // Dark interior and hanji screens.
    g.fillStyle = ink;
    g.fillRect(98, 112, 498, 305);
    for (let j = 0; j < 6; j++) {
      const xx = 128 + 70 * j,
        yy = 166 + Math.sin(j * 0.59) * 9;
      const lit = day ? paper : red;
      if (R() > 0.15) {
        g.fillStyle = lit;
        g.fillRect(xx, yy, 55, 90);
        for (let k = 0; k < 6; k++) line(g, ink, k === 3 ? 5 : 2, xx + k * 9, yy, xx + k * 9, yy + 91);
        for (let k of [6, 14, 35, 38, 54, 78, 84]) line(g, ink, 2, xx, yy + k, xx + 55, yy + k);
        for (let k = 0; k < 130; k++) g.fillRect(xx + 55 * R(), yy + 90 * R(), 0.6, 1);
      }
      line(g, pale, 0.98, xx - 8, yy - 7, xx - 8, yy + 91);
    }
    const skirt = curve(E, 0, 1);
    skirt.lineTo(586, 168);
    skirt.lineTo(580, 196);
    skirt.lineTo(103, 193);
    skirt.lineTo(94, 154);
    skirt.closePath();
    path(g, skirt, ink);
    for (let j = 0; j < 24; j++) {
      const t = (j + 1) / 25,
        xx = endX(t),
        yy = eave(t);
      const a = xx + (340 - xx) * 0.9;
      line(g, pale, 0.9, xx, yy, a * 0.4 + xx * 0.6, yy + 31);
      if (j % 4 === 2) {
        g.save();
        g.translate(xx, yy + 26);
        path(g, 'M-26 -7H26L20 3H15V14H7L3 30H-3L-7 16H-16V8H-21Z', ink);
        path(g, 'M-23 1H18M-12 8H11M-5 14H6', pale, 1.1);
        g.restore();
      }
    }
    const body = new Path2D();
    for (let j = 0; j <= 75; j++) body.lineTo(...E(j / 75));
    for (let j = 75; j >= 0; j--) body.lineTo(...T(j / 75));
    body.closePath();
    path(g, body, ink);
    for (let j = 0; j <= 50; j++) {
      const t = j / 50,
        [a, c] = T(t),
        [b, d] = E(t);
      const tile = (n, off) => [
        mix(a, b, n) + off,
        mix(c, d, n) + Math.sin(n * Math.PI) * (17 + (1 - t) * 9),
      ];
      const start = R() * 0.72;
      path(
        g,
        curve((n) => tile(n, 0), start, 0.97, 15),
        pale,
        0.65 + R() * 0.99,
      );
      if (j % 3 === 1)
        path(
          g,
          curve((n) => tile(n, -3), 0.27 + R() * 0.35, 0.93, 10),
          pale,
          0.67,
        );
      for (let k = 0; k < 13; k++) {
        const n = R(),
          [x, y] = tile(n, R() * 4 - 2);
        g.fillStyle = pale;
        g.fillRect(x, y, R() + 0.48, R() * 2);
      }
      disc(g, b, d + 2, 7, ink);
      arc(g, pale, 0.94, b, d + 2, 4.8, 4.8, 0.12, 5.1);
      disc(g, b, d + 2, 1.25, pale);
    }
    for (let d of [8, 14]) {
      path(
        g,
        curve((t) => [endX(t), eave(t) + d], 0, 1),
        pale,
        d === 8 ? 2 : 1.25,
      );
    }
    // Two upturned hip beams and the horn at each end of the ridge.
    for (const k of [0, 1]) {
      const [a, b] = T(k),
        [xx, yy] = E(k),
        sign = k ? 1 : -1;
      const hip = curve((n) => [mix(a, xx, n), mix(b, yy, n) + Math.sin(n * Math.PI) * 23], 0, 1);
      path(g, hip, ink, 14);
      path(g, hip, pale, 1.75);
      g.save();
      g.translate(a, b);
      g.scale(sign, 1);
      path(g, 'M-22 -1L-22 -10Q-1 -9 7 -29L9 -13L16 -9L10 6Z', ink);
      path(g, 'M-22 -10Q-1 -9 7 -29', pale, 1.7);
      g.restore();
    }
    const ridgePath = curve(T, 0, 1);
    path(g, ridgePath, ink, 14);
    path(g, ridgePath, pale, 1.8);
    g.translate(0, -6);
    path(g, ridgePath, pale, 1.35);
    g.restore();
  }
  function terrain(g, w, H, day, vertical) {
    const R = seed(77),
      ky = vertical ? 1.25 : 1,
      base = H * (vertical ? 0.43 : 0.49);
    const ridge = (x, k) => {
      let v = 0,
        freq = 0.009,
        amp = 24;
      for (let i = 0; i < 8; i++) {
        v += Math.sin(x * freq + k * 43 + i * 97) * amp;
        amp *= 0.54;
        freq *= 2.13;
      }
      let edge = Math.abs(x / w - 0.45) * 2;
      return base + ky * (k * 62 + v + Math.sin(x * 0.017 + k) * 10 - 111 * edge * edge);
    };
    // Mist is made of discrete ink flecks. Their density increases near the ridge.
    if (!day) {
      g.fillStyle = paper;
      for (let j = 0; j < 31 * w; j++) {
        const x = R() * w,
          d = R() ** 1.9;
        const y = ridge(x, 0) + 13 - d * (48 + 40 * R());
        const a = 0.21 + R() ** 2 * 1.5;
        g.fillRect(x, y, a * (1.1 + R() * 0.62), a);
      }
    }
    for (let k = 0; k < 3; k++) {
      const ys = [],
        p = new Path2D();
      for (let i = 0; i <= w + 1; i++) {
        const y = ridge(i, k) - R() * 2.4;
        ys.push(y);
        p.lineTo(i, y);
      }
      p.lineTo(w, H);
      p.lineTo(0, H);
      p.closePath();
      path(g, p, ink);
      for (let j = 0; j < w * (k === 0 ? 35 : 11); j++) {
        const x = Math.floor(R() * w),
          d = R() ** 2 * 95,
          y = ys[x] + d;
        const a = R() ** 2 * 1.31 + 0.4;
        g.fillStyle = paper;
        g.fillRect(x, y, a, a * 0.74);
        if (j % 9 === 0) {
          const length = R() ** 3 * 12;
          const dx = (x / w < 0.55 ? 1 : -1) * length;
          line(g, paper, 0.45 + R() * 0.57, x, y, x + dx, y + length);
        }
      }
      for (let j = 0; j < w / 4; j++) {
        const x = Math.floor(R() * w),
          y = ys[x] + 51 + R() * 90;
        if (k === 0 || R() < 0.29) {
          g.fillStyle = paper;
          g.fillRect(x, y, R() ** 3 * 38, 0.4 + R());
        }
        if (k > 0 && j % 5 === 0) {
          g.fillStyle = day ? paper : red;
          for (let z = 0; z < 5; z++) g.fillRect(x + R() * 20, y + R() * 3, R() * 3 + 1, 2 + R() * 2);
        }
      }
    }
    for (let i = 0; i < 9; i++)
      roof(g, (i * 0.146 - 0.14) * w, base + 94 + R() * 53, 0.34 + R() * 0.1, false, day, i * 64);
    roof(g, w * 0.56, base + 123, 0.54, false, day, 71);
    roof(g, w * 0.39, base + 92, 0.64, true, day, 86);
    roof(g, -140, base + 93, 0.78, false, day, 69);
    roof(g, w + 200, base + (vertical ? 87 : 45), vertical ? 0.88 : 1.07, true, day, 12);
    roof(g, -362, base + 72, 1.13, false, day, 13);
    roof(g, w * 0.36, base + 213, 0.98, false, day, 32);
    g.fillStyle = ink;
    g.fillRect(0, base + 302, w, H - base - 302);
  }
  // Long slivers between the moon and the viewer.
  function cloud(g, x, y, s, col) {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    path(
      g,
      'M-190 2L-66 -2Q-27 -3 -16 -8Q-4 -17 18 -12Q46 -10 75 -12L118 -12L43 -7Q30 -6 42 -3Q78 1 196 1Q168 5 32 5L-35 7L-16 3Z',
      col,
    );
    path(g, 'M-33 13L60 9L244 10L124 11ZM-240 -6L-99 -8L-44 -6Z', col);
    g.restore();
  }
  // Close-up of a changho window. The high frequency parts are stamped once.
  function windowFrame(g, x, y, z) {
    g.save();
    g.translate(x, y);
    g.scale(z, z);
    const R = seed(3531);
    const box = (x, y, w, h, c) => {
      g.fillStyle = c;
      g.fillRect(x, y, w, h);
    };
    box(-460, 0, 580, 800, ink);
    for (let i = 0; i < 4; i++) {
      const left = -452 + i * 138;
      box(left, 28, 128, 700, paper);
      for (let j = 0; j < 6000; j++) {
        const xx = R() * 128,
          yy = R() * 700;
        box(left + xx, yy + 28, 0.5 + R() * 2, R() * 1.8, R() < 0.5 ? red : ink);
      }
      for (let j = 0; j < 6; j++) {
        const top = 28 + j * 125;
        for (let k = 0; k < 4; k++) {
          box(left + k * 32, top, 4, 125, ink);
          box(left, top + k * 31.25, 128, 4, ink);
        }
        box(left, top, 128, 8, ink);
        for (let n = 0; n < 3; n++) {
          g.strokeStyle = ink;
          g.lineWidth = 3;
          g.strokeRect(left + n * 32 + 19, top + 19, 32, 32);
          g.strokeRect(left + n * 32 + 19, top + 81, 32, 32);
        }
      }
      box(left, 28, 128, 7, ink);
      box(left, 291, 128, 18, ink);
      box(left, 298, 128, 1.3, paper);
    }
    box(-484, 1, 618, 3, paper);
    box(-473, 12, 600, 1.3, paper);
    box(-480, 20, 610, 5, red);
    box(107, 24, 2, 708, paper);
    box(117, 24, 3, 708, paper);
    for (let i = 0; i < 420; i++) {
      box(-467 + R() * 585, 3 + R() * 13, 2 + R() * 24, 0.6, paper);
    }
    // Pine shadows leaning across the paper.
    path(
      g,
      'M-450 474Q-354 304 -215 226Q-136 196 -60 87Q-118 195 -208 233Q-349 328 -410 480Z M-193 220Q-148 171 -155 90Q-138 160 -179 220ZM-280 281Q-230 244 -132 276Q-209 249 -280 293Z M-120 162Q-42 134 34 160Q-48 127 -112 153Z',
      ink,
    );
    for (const [a, b] of [
      [-70, 107],
      [-139, 179],
      [-188, 216],
      [-147, 117],
      [-135, 270],
      [-206, 266],
      [-50, 145],
      [22, 155],
      [-285, 290],
      [-276, 261],
    ]) {
      for (let i = 0; i < 114; i++) {
        const d = R() * 3.7 - 3.4,
          r = R() * 45;
        line(g, ink, 0.8 + R() * 2, a, b, a + Math.cos(d) * r, b + Math.sin(d) * r);
      }
    }
    g.restore();
  }
  function shoulder(g, x, y, z) {
    g.save();
    g.translate(x, y);
    g.scale(z, z);
    const R = seed(1456);
    // Viewed from behind. The shoulder seam runs through (0, 0).
    const coat =
      'M-403 510L-353 121Q-348 43 -283 4L-217 -33L-211 -97L-108 -100L-98 -52Q-74 -24 0 0Q51 17 62 112L105 510Z';
    const hair =
      'M-228 -60Q-263 -85 -271 -118Q-276 -140 -271 -167C-267 -210 -227 -243 -172 -246C-95 -251 -48 -201 -50 -139Q-51 -72 -125 -49Q-209 -30 -228 -60Z';
    path(g, coat, ink);
    path(g, coat, paper, 2.2);
    path(g, 'M-222 -61L-91 -71Q-104 -36 -76 -32Q-210 9 -319 127L-333 113Q-261 36 -222 -61Z', paper);
    path(g, 'M-217 -52L-126 -54Q-188 -33 -283 63Z', ink);
    path(g, hair, ink);
    path(g, hair, paper, 1.8);
    for (let k = 0; k < 88; k++) {
      const p = new Path2D(),
        a = R(),
        t = 0.12 + R() * 0.76;
      p.moveTo(-225 + a * 95, -220 - R() * 14);
      p.bezierCurveTo(-314 + 203 * a, -171, -251 + 185 * a, -99, -164, -99 + 24 * t);
      if (k % 3 === 0) path(g, p, paper, 0.4 + 0.8 * R());
    }
    path(
      g,
      'M-132 -121Q-117 -18 -92 156L-109 141L-114 173L-145 -56L-171 234L-186 203L-200 216L-178 -106Z',
      red,
    );
    path(g, 'M-270 -121L-39 -80', paper, 5);
    disc(g, -41, -81, 10, red);
    disc(g, -155, -91, 57, ink);
    arc(g, paper, 1.5, -155, -91, 56, 55, 2.4, 6.4);
    for (let i = 0; i < 36; i++) {
      const r = R() * 41 + 10;
      arc(g, paper, 0.5 + R() * 0.8, -155, -91, r, r * 0.85, R() * 2, 3 + R() * 3, 0.7);
    }
    for (let i = 0; i < 2400; i++) {
      const a = R(),
        b = R() ** 3;
      g.fillStyle = paper;
      g.fillRect(1 + 48 * a - 72 * b, 5 + 67 * a * a + 61 * b, R() * 1.5, R() * 1.77);
    }
    path(g, 'M32 26Q-43 47 -36 238Q-51 34 32 26M-302 51Q-270 67 -302 217Q-281 92 -302 51', paper);
    g.restore();
  }
  return {
    windowFrame,
    shoulder,
    TAU,
    clamp,
    mix,
    seed,
    disc,
    path,
    line,
    arc,
    glint,
    plate,
    moon,
    starPlate,
    terrain,
    roof,
    cloud,
  };
})();
