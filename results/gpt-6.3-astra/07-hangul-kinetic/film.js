function Film(canvas) {
  const g = canvas.getContext('2d', { alpha: false });
  const { TAU, seed, mix, clamp, disc, path, glint, line, arc, plate } = Print;
  const { sin, cos, PI, max, min, abs, pow } = Math;
  const smooth = (t) => t * t * (3 - 2 * t),
    ramp = (a, b, v) => clamp((v - a) / (b - a)),
    ease = (a, b, v) => smooth(ramp(a, b, v));
  const fract = (n) => n - Math.floor(n);
  let W, H, P, S, B, T, sky, land, dayLand, grain, matrix;
  const luna = Print.moon();
  const rand = seed(92551);
  const particles = Array.from({ length: 280 }, (_, i) => ({
    x: rand(),
    y: rand(),
    vel: rand(),
    s: rand(),
    a: rand(),
    twist: rand(),
    ch: [...'ㅂㅏㅁㄹㄷㅈㅅㅇㅜㅌㄴㅣㅎㅗ'][i % 14],
  }));
  function resize() {
    P = canvas.clientWidth / canvas.clientHeight < 1.14;
    const ratio = canvas.clientWidth / canvas.clientHeight;
    W = Math.round(max(P ? 900 : 1600, ratio * (P ? 1260 : 820)));
    H = Math.round(W / ratio);
    S = min(2, devicePixelRatio || 1, 2500 / max(canvas.clientWidth, canvas.clientHeight));
    canvas.width = Math.round(canvas.clientWidth * S);
    canvas.height = Math.round(canvas.clientHeight * S);
    const density = clamp(canvas.width / W - 0.5) + 0.8;
    matrix = [canvas.width / W, 0, 0, canvas.height / H, 0, 0];
    sky = plate(W, H, density, (c) => Print.starPlate(c, W, H));
    land = plate(W, 740, density, (c) => Print.terrain(c, W, 740, false, P));
    dayLand = grain = shore = null;
    panels = [];
  }
  function fill(color, x = 0, y = 0, w = W, h = H) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }
  function moon(x, y, r) {
    g.drawImage(luna, x - r, y - r, 2 * r, 2 * r);
  }
  function stars() {
    g.drawImage(sky, 0, 0, W, H);
    for (let i = 0; i < 34; i++) {
      const p = particles[i + 153],
        x = p.x * W,
        y = p.y * H;
      glint(g, x, y, (2 + 5 * p.vel) * (0.71 + 0.28 * sin(p.s * 65 + T * 2.57)), i % 6 ? paper : red);
    }
  }
  function glyph(ch, x, y, size, col, angle = 0) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    Bam.draw(g, ch, -size * 0.5, -size * 0.5, size, col);
    g.restore();
  }
  // The red seal is a square-cut, stacked spelling of the title's last syllable.
  function seal(x, y, h) {
    g.save();
    g.translate(x, y);
    g.rotate(-0.045);
    g.scale(h / 100, h / 100);
    path(g, 'M1 1L75 0L76 98L3 100Z', red);
    path(g, 'M6 6L69 5L71 93L8 94Z', paper, 2.4);
    path(g, 'M14 15V50H40V13M14 31H40M53 12V54M53 31H65M16 64H59V84H16Z', paper, 6);
    const R = seed(218);
    for (let i = 0; i < 94; i++) fill(R() > 0.65 ? paper : red, R() * 75, R() * 99, R() * 2.3, 1.4);
    g.restore();
  }
  function sceneRain(power, busy = 1) {
    // The prominent drops keep the same trajectory over paper and over the moon.
    const tracers = P
      ? [
          [0.153, 0.159, 48],
          [0.475, 0.233, 53],
          [0.898, 0.343, 36],
          [0.682, 0.602, 46],
        ]
      : [
          [0.519, 0.146, 41],
          [0.733, 0.255, 51],
          [0.937, 0.386, 45],
          [0.588, 0.326, 35],
          [0.049, 0.287, 38],
        ];
    for (let i = 0; i < tracers.length; i++) {
      const [ux, uy, h] = tracers[i],
        p = particles[96 + i];
      const dy = fract(uy + 0.115 + T * (0.102 + 0.055 * p.vel)) - 0.115;
      const x = W * ux - 44 * (dy - uy),
        y = dy * H;
      const col = Math.hypot(x - mx, y - my) < mr ? ink : i % 2 ? paper : red;
      const gap = (P ? 0.295 - dy : 0.43 - dy) * 10;
      const f = clamp(B < 5 ? gap : max(0.27, gap)) * (1 - ease(6.25, 7.4, B));
      if (f === 0) continue;
      const s = h * f;
      glyph('ㅂㅏㅁㅅㄹ'[i], x, y, s, col, 0.36 * sin(i + T * 1.85) - 0.38);
      const len = (88 + p.s * 42) * f;
      line(g, col, 1.05, x + 2, y - s * 0.59, x + len * 0.121, y - s * 0.59 - len);
      disc(g, x + len * 0.13, y - s * 0.59 - len - 6, 1.7, col);
    }
    const n = P ? 65 : 80;
    for (let i = 0; i < n; i++) {
      const p = particles[i],
        v = fract(p.y + T * (0.035 + 0.063 * p.vel) * busy);
      const y = v * H * 1.2 - H * 0.12;
      const x = (p.x + (P ? 0.135 : 0.084) * (0.7 - v) + 0.007 * sin(T + p.s * 55)) * W;
      const margin = P
        ? max(abs(x / W - 0.5) * 2, abs(y / H - 0.42) * 2.8)
        : max((x / W - 0.54) * 3.58, (0.12 - x / W) * 9, (0.15 - y / H) * 7, (y / H - 0.58) * 8);
      const f = power * clamp(0.1 + margin);
      if (f < 0.12 || (B > 7.45 && (P ? y / H > 0.16 && y / H < 0.62 : y / H > 0.31 && y / H < 0.55)))
        continue;
      const onMoon = Math.hypot(x - mx, y - my) < mr;
      const col = onMoon ? ink : i % 4 === 2 ? red : paper;
      const size = (8 + pow(p.s, 2) * 33) * f;
      const l = (18 + 94 * p.vel) * f;
      if (i % 4 !== 0) {
        line(g, col, 0.44 + p.s * 0.55, x + 2, y - size * 0.6 - 5, x + l * 0.22, y - size * 0.6 - l);
        disc(g, x + l * 0.24, y - size * 0.6 - l - 6, p.a * 1.4, col);
      }
      if (size > 7 && i % 3 !== 0)
        glyph(p.ch, x, y, size, col, p.a * 1.52 - 0.9 + sin(T * 1.2 + i * 6.1) * 0.25);
      else disc(g, x, y, p.vel * 2.5 * f, col);
    }
  }
  let mx, my, mr;
  function night() {
    const k = ease(2, 6, B),
      z = ease(12, 16, B),
      dx = W * 0.5;
    mx = P ? W * (0.696 + 0.055 * k) : dx + 407 + k * 67;
    my = P ? H * mix(0.18, 0.133, k) : H * mix(0.341, 0.202, k);
    mr = (P ? min(H * 0.137, 210) : 212) * (1 - k * 0.61);
    fill(ink);
    stars();
    moon(mx, my, mr);
    Print.cloud(g, mx + mr - 26 - 3 * T, my + mr * 0.35, mr * 0.0056, ink);
    Print.cloud(g, mx - mr + T * 1.8, my + mr * 0.68, mr * 0.0038, ink);
    sceneRain(1);
    const yy = H * (P ? 0.728 : 0.684) + k * 55 - z * 62;
    g.drawImage(land, 0, yy - 740 * (P ? 0.43 : 0.49), W, 740);
    fill(ink, 0, yy + 301, W, max(0, H - yy - 301));
  }
  function factor(ch) {
    return ch === ' ' ? 0.41 : ch === ',' ? 0.33 : 1;
  }
  function layout(str, x, y, size, align = 0.5, squash = 0.92, step = 1) {
    const out = [];
    let cursor = x - [...str].reduce((a, c) => a + factor(c), 0) * step * size * align;
    for (const ch of str) {
      if (ch !== ' ') {
        const left = cursor + (step - squash) * 0.5 * size,
          top = y - size * 0.5;
        for (const part of Bam.glyph(ch)) {
          out.push({
            part,
            x: left + part.x * 0.01 * size * squash,
            y: top + part.y * 0.01 * size,
            size,
            squash,
            ch,
          });
        }
      }
      cursor += factor(ch) * size * step;
    }
    return out;
  }
  function put(o, color, x = o.x, y = o.y, size = o.size, angle = 0, stretch = 1, width = o.squash) {
    if (size < 0.04) return;
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.scale(size * 0.01 * width, size * 0.01 * stretch);
    g.translate(-o.part.x, -o.part.y);
    g.fillStyle = color;
    g.fill(o.part.path);
    g.restore();
  }
  function cover() {
    const x = P ? W * 0.082 : W * 0.5 - 653;
    const h = P ? min(W * 0.17, H * 0.103) : 165;
    const y = P ? H * 0.384 : H * 0.26;
    const parts = layout('낱자로', x, y, h, 0, 0.95, 1.017).concat(
      layout('내리는 밤', x, y + h * 1.2, h, 0, 0.95, 1.017),
    );
    parts.forEach((o, i) => {
      const p = particles[70 + i],
        t = ramp(2 + p.a * 0.61, 3.89 + p.a * 0.54, B);
      put(
        o,
        paper,
        o.x + t * 110 * sin(i * 442),
        o.y - 65 * sin(t * PI) + H * t * t,
        h * (1 - 0.76 * t),
        t * (p.s * 4 - 2),
      );
    });
    const q = 1 - ease(1.98, 2.56, B);
    if (q > 0) seal(x + 4.57 * h, y + 1.22 * h, h * 0.342 * q);
  }
  const center = () => W * 0.5;
  // The bottom consonant hits first and catches the two pen groups above.
  function drop(o, index, beat, dist, color, side = 0) {
    const p = particles[index + 47],
      dt = B - beat;
    const progress = ramp(-1.59, 0, dt);
    if (progress <= 0) return;
    const bounce = dt < 0 ? 0 : pow(1 - ramp(0, 0.63, dt), 2) * Math.abs(sin(dt * 9.98));
    const height = dist * (1 - progress * progress) + o.size * 0.22 * bounce;
    const dx = (1 - progress) * (side + (p.a - 0.5) * 235);
    const angle = (1 - progress) * (p.twist - 0.5) * 2.5 + sin(dt * 16) * 0.12 * bounce;
    const x = o.x + dx,
      y = o.y - height;
    if (dt < 0) {
      const d = -dt * 168;
      line(g, color, 1, x, y - o.size * 0.42, x + dx * 0.28, y - o.size * 0.42 - d);
      disc(g, x + dx * 0.29, y - o.size * 0.42 - d - 7, 1.9, color);
    }
    if (dt >= 0 && dt < 1) {
      for (let n = -4; n <= 4; n++) {
        const u = particles[128 + n * 2 + index];
        const f = ramp(0, 0.87, dt);
        const a = o.x + n * o.size * (0.08 + 0.11 * f),
          b = o.y + o.size * 0.14 - o.size * u.a * 0.37 * 4 * f * (1 - f);
        disc(g, a, b, 3.4 * (1 - f), color);
      }
    }
    put(o, color, x, y, o.size, angle, 1 - bounce * 0.18);
  }
  function falling() {
    const l = P
      ? [
          ...layout('밤은', W * 0.18, H * 0.235, 158, 0),
          ...layout('낱자로', W * 0.29, H * 0.386, 158, 0),
          ...layout('내린다', W * 0.15, H * 0.54, 158, 0),
        ]
      : layout(Bam.lines[0], center(), H * 0.435, 150);
    const big = layout('밤', center(), H * 0.412, P ? 369 : 342);
    const pull = ease(7, 9, B);
    for (let i = 0; i < l.length; i++) {
      const o = l[i],
        p = particles[i];
      const col = i < 3 ? red : paper;
      if (B > 14.8) {
        const q = ramp(14.8, 16 + p.s * 0.35, B);
        put(o, col, o.x - 80 * q, o.y + H * q * q, o.size, q * (p.a - 0.5) * 2);
      } else if (i < 3) {
        const a = big[i];
        drop(
          {
            ...o,
            x: mix(a.x, o.x, pull),
            y: mix(a.y, o.y, pull) - sin(pull * PI) * 74,
            size: mix(a.size, o.size, pull),
          },
          i,
          [5, 6, 4][i],
          H * 0.94,
          col,
          160,
        );
      } else {
        const group = P ? o.y / H : o.x / W;
        const time = group < (P ? 0.3 : 0.3) ? 9 : group < (P ? 0.45 : 0.6) ? 10 : 11.5;
        drop(o, i, time + (o.part.slot === 2 ? -0.5 : o.part.slot === 1 ? 0.25 : 0), H * 0.98, col);
      }
    }
  }
  let panels = [];
  function block(index) {
    const width = P ? W : W / 3,
      height = P ? H / 3 : H;
    const unit = width / (P ? 900 : 533),
      w = width / unit,
      h = height / unit;
    const x = P ? 0 : index * width,
      y = P ? index * height : 0;
    const size = (P ? 1.29 : 1) * [80, 80, 71][index];
    const str = ['지붕에 ㅂ,', '창틀에 ㅏ,', '네 어깨에 ㅁ'][index];
    const target = P ? h * 0.264 : h * 0.265;
    const parts = layout(str, w * 0.5, target, size, 0.5, 0.927, 0.99);
    const single = parts.find((o) => 'ㅂㅏㅁ'.includes(o.ch));
    const tx = single.x,
      ty = target + size * 0.57;
    return { x, y, width, height, unit, w, h, size, parts, single, tx, ty, target };
  }
  function carving(i, b) {
    const { w, h, tx, ty } = b;
    return plate(w, h, 1.45, (c) => {
      const R = seed(1324 + i * 47);
      if (i === 0) {
        c.drawImage(luna, tx - (P ? 520 : 437), ty + (P ? 3 : 49), 450, 450);
        Print.cloud(c, tx - 424, ty + 139, 0.81, ink);
        const z = P ? 1.72 : 1.94;
        Print.roof(c, tx + 161 * z, ty + 82 * z, z, true, false, 93);
      }
      if (i === 1) Print.windowFrame(c, tx, ty, P ? 1.43 : 1.2);
      if (i === 2) {
        const k = P ? 0.9 : 1.19;
        const v = ty + 258 * k;
        disc(c, tx - 177 * k, v - 14 * k, 228 * k, paper);
        for (let j = 0; j < 5200; j++) {
          const a = R() * TAU,
            r = 228 * k * R() ** 0.23;
          c.fillStyle = ink;
          c.fillRect(tx - 177 * k + r * sin(a), v - 14 * k + r * cos(a), R() * 2, R() * 1.4);
        }
        Print.cloud(c, tx + 60, v - 56, 0.89, ink);
        Print.shoulder(c, tx, v, k);
      }
    });
  }
  function triptych() {
    for (let i = 0; i < 3; i++) {
      const b = block(i);
      const { x, y, width, height, unit, w, h, parts, single, tx, ty, target, size } = b;
      const open = ease(14.91 + i * 0.23, 16.41 + i * 0.23, B);
      const close = ease(31.6 + i * 0.14, 33 + i * 0.17, B);
      if (open === 0 || close === 1) continue;
      g.save();
      g.translate(x, y);
      g.scale(unit, unit);
      g.beginPath();
      if (P) g.rect(w * close, 0, w * (open - close) + 0.55, h + 0.6);
      else g.rect(0, h * close, w + 0.6, h * (open - close) + 0.55);
      g.clip();
      fill(ink, 0, 0, w + 1, h + 1);
      g.drawImage(
        sky,
        (x / W) * sky.width,
        (y / H) * sky.height,
        (width / W) * sky.width,
        (height / H) * sky.height,
        0,
        0,
        w,
        h,
      );
      const start = 16 + 4 * i;
      const focus = ease(start - 1, start + 1.6, B);
      if (!panels[i]) panels[i] = carving(i, b);
      const dy = (1 - focus) * h * 0.151;
      g.drawImage(panels[i], 0, dy, w, h);
      for (let k = 0; k < 16; k++) {
        const p = particles[k + i * 16],
          v = fract(p.y + T * p.vel * 0.139);
        const xx = (p.x - 0.09 * v) * w,
          yy = v * h;
        const col = k % 4 === 0 ? red : paper;
        if (abs(yy - target) > size * 0.78) {
          line(g, col, 0.74, xx, yy, xx + 5, yy - 38 * p.s);
          if (k % 5 === 1) glyph(p.ch, xx, yy, 18 + p.vel * 9, col, p.twist * 2 + T * 0.3);
        }
      }
      const mark = i === 2 ? ty + (P ? 0.9 : 1.19) * 258 : ty;
      const beat = start + 2;
      const motion = ramp(beat - 1.86, beat, B),
        lift = ease(beat + 0.32, beat + 1.57, B),
        dy0 = mark - ty;
      const settling = lift * dy0;
      const sy = target + dy0 - (1 - motion * motion) * (mark + size * 2) - settling;
      for (let j = 0; j < parts.length; j++) {
        const o = parts[j];
        if (o === single) {
          const free = 1 - motion;
          const exit = ease(31.55, 32.44, B);
          glyph(
            o.ch,
            tx + free * 61,
            sy + size * 0.08 * (1 - lift),
            size * (1.21 + free * 0.88) * (1 - exit),
            red,
            -free * 1.3 + sin(PI * lift) * 0.12,
          );
          continue;
        }
        const q = ease(start + 0.11 * j, start + 1.4 + j * 0.11, B);
        if (q) {
          const yy = o.y + sin(q * PI) * size * 0.29;
          put(o, paper, o.x + (tx - o.x) * (1 - q), yy, size * q, (q - 1) * 0.6);
        }
      }
      if (B > beat && B < beat + 2.1) {
        const f = ramp(beat, beat + 2.1, B);
        for (let n = 0; n < 40; n++) {
          const p = particles[n + 23],
            u = f * (0.26 + p.s);
          const dx = (p.twist - 0.5) * 267 * u;
          disc(g, tx + dx, mark - 168 * u * (1 - u) * p.a * 3, 3 * (1 - f), red);
        }
        arc(g, red, 1, tx, mark, 122 * f, 21 * f, PI * f, TAU - PI * f);
      }
      if (i > 0) {
        if (P) line(g, paper, 1, 39, 0, w - 39, 0);
        else line(g, paper, 1.42, 0, 56, 0, h - 90);
        glint(g, P ? 44 : 1, P ? 0 : 58, 9, red);
      }
      g.restore();
    }
  }
  function morph(x, y, d, progress) {
    // Reuse the pen contours. Move the top crossbar down, then past the
    // posts in the opposite direction. The same four marks survive each bend.
    const first = ease(33.34, 34, progress);
    const second = ease(34.45, 35, progress) - ease(35.58, 36.31, progress);
    const pull = ease(36.7, 39.1, progress);
    const x1 = 18 + second * 14,
      x2 = 82 - second * 14;
    const w = 12.3 - pull * 2;
    const h = 81;
    const mid = mix(19, 47, first) - second * 28;
    const uprights = Bam.pen('ㅂ', [x1, 19, x2, h], w, 0);
    const cross = Bam.pen('ㅍ', [18 - 4 * second, mid, 82 + second * 3, h], w, 0);
    g.save();
    g.translate(x, y);
    g.scale(d * 0.01, d * 0.01 * (1 - 0.36 * pull));
    g.translate(-50, -50);
    g.fillStyle = ink;
    for (const p of [uprights[0], uprights[1], cross[2], cross[3]]) g.fill(p);
    g.restore();
  }
  function orbits(cx, cy, r, delta) {
    const z = ease(32, 35, B),
      suck = ease(46.5, 49, B);
    for (let i = 0; i < 14; i++) {
      const a = i * 1.66 + B * 0.045;
      const scale = (r + 75 + i * 51) * (1 - suck * 0.6);
      arc(
        g,
        i % 3 === 1 ? paper : red,
        i % 3 === 1 ? 0.9 : 1.32,
        cx,
        cy,
        scale,
        scale * (P ? 1.37 : 0.74),
        a,
        a + 3.5 + 0.5 * cos(i),
        i * 0.62,
      );
    }
    for (let i = 0; i < 216; i++) {
      const p = particles[i];
      const a = p.a * TAU + delta * (0.25 + p.twist * 0.22);
      const l = (r + 50 + p.vel ** 2 * 820) * (0.43 + 0.57 * z) * (1 - suck * 0.67);
      const x = cx + (P ? 0.83 : 1.28) * l * cos(a),
        y = cy + (P ? 1.37 : 0.89) * l * sin(a);
      if (x < -100 || x > W + 100 || y < -100 || y > H + 100) continue;
      const col = i % 5 === 0 ? red : paper;
      const size = (11 + 56 * p.s ** 3) * (0.6 + z * 0.4);
      if (i % 6 === 0) glint(g, x, y, size * 0.35, col);
      else if (i % 5) glyph(p.ch, x, y, size, col, a + 0.8 * PI);
      else disc(g, x, y, size * 0.08, col);
      if (i % 4 === 1)
        arc(
          g,
          col,
          0.95,
          cx,
          cy,
          (P ? 0.83 : 1.28) * l,
          (P ? 1.37 : 0.89) * l,
          a - 0.06 - p.s * 0.16,
          a - 0.047,
        );
    }
  }
  function voices() {
    fill(ink);
    stars();
    const exit = ease(47.4, 50, B),
      z = ease(36, 43.87, B);
    const cx = center(),
      cy = mix(H * 0.5, H * 0.606, exit);
    const maxr = P ? min(W * 0.51, 518) : 523;
    const r = mix(mix(203, maxr, z), P ? 186 : 143, exit) * ease(31.8, 33.1, B);
    const pulse = 9 * (1 - fract(B)) ** 3 * (1 - z) * ease(32, 33, B);
    if (B > 32) orbits(cx, cy, r, B - 32);
    moon(cx, cy, r + pulse);
    const drift = ease(36.5, 39, B);
    const anchors = P ? [0.292, 0.437, 0.579, 0.722] : [0.392, 0.59];
    const full = P ? ['흩어진', '것들은', '서로를', '부르고'] : ['흩어진 것들은', '서로를 부르고'];
    const tone = P ? min(H * 0.101, 144) : 133;
    const parts = full.flatMap((row, i) =>
      layout(row, cx, H * 0.5 + (anchors[i] - 0.5) * (P ? min(H, 1377) : 885), tone),
    );
    const goal = parts.find((o) => o.ch === '부');
    if (B < 39.11) {
      morph(mix(cx, goal.x, drift), mix(cy, goal.y, drift), mix(305, tone * 0.916, drift), B);
    }
    if (B < 36.3) return;
    for (let i = 0; i < parts.length; i++) {
      const o = parts[i],
        p = particles[i + 68];
      if (o === goal && B < 39.11) continue;
      const n = parts.length;
      const arrival = i / n;
      const end =
        o === goal
          ? 39
          : 39.44 + Math.floor(arrival * 4) + (o.part.slot === 0 ? 0 : o.part.slot === 1 ? 0.4 : 0.82);
      const spiral = ease(end - 3.32, end, B);
      const phi = p.a * TAU + (1 - spiral) * 3.44;
      const distance = 400 + 300 * p.twist;
      const free = 1 - spiral;
      const x = mix(o.x, cx + (P ? 0.7 : 1.19) * distance * cos(phi), free);
      const y = mix(o.y, cy + (P ? 1.2 : 0.68) * distance * sin(phi), free);
      const radius = Math.hypot(x - cx, y - cy);
      let color = radius < r - 9 ? ink : paper;
      if (free > 0 && free < 1) {
        const thread = new Path2D();
        thread.moveTo(o.x, o.y);
        thread.quadraticCurveTo(cx + distance * free * sin(phi), cy, x, y);
        path(g, thread, color, 0.5);
        disc(g, o.x, o.y, 2.4 * free, color);
      }
      const leave = ease(47.21 + p.s * 0.65, 48.92 + p.s * 0.73, B);
      const dest = mix(x, cx + (x - cx) * 1.75 + 116 * (p.a - 0.5), leave);
      const yy = mix(y, cy, leave) - sin(leave * PI) * p.vel * 180;
      put(
        o,
        color,
        dest,
        yy,
        o.size * (1 - leave) * mix(1, 0.31, free),
        free * (p.twist * 5 - 2.5) + leave * 3,
        1 - 0.91 * leave,
      );
    }
  }
  // Carved banks framing the last light. At their feet every live pen mark
  // is reflected from the same frame in independent horizontal ribbons.
  let shore;
  function banks() {
    return plate(W, 412, 1.23, (c) => {
      const R = seed(892);
      for (const side of [-1, 1]) {
        c.save();
        if (side === 1) {
          c.translate(W, 0);
          c.scale(-1, 1);
        }
        for (let i = 0; i < 3; i++) {
          const n = W * (0.403 - i * 0.073),
            heights = [],
            p = new Path2D();
          for (let x = 0; x < n; x++) {
            const u = x / n,
              depth = Math.pow(1 - u, 2.16);
            let rise = (150 + 52 * sin(6 * u + i * 31) + 60 * cos(u * 17 - i * 3)) * depth;
            rise += 100 * depth * (1 - i * 0.45) * (1 + side * 0.3);
            for (let j = 0; j < 5; j++)
              rise += Math.sin(3.71 ** j * 0.038 * x + i * 8 + side * 3) * 22 * 0.45 ** j * (1 - u);
            heights.push(412 - rise - R() * 4);
            p.lineTo(x, heights[x]);
          }
          p.lineTo(n, 412);
          p.lineTo(0, 412);
          p.closePath();
          path(c, p, ink);
          for (let k = 0; k < n * 31; k++) {
            const x = Math.floor(R() * n),
              y = heights[x] + R() ** 2 * 125;
            const size = R() ** 2 * 1.5 + 0.42;
            c.fillStyle = paper;
            c.fillRect(x, y, size, size);
            if (k % 11 === 0) line(c, paper, 0.7, x, y, x + R() * 9, y + R() * 10);
            if (k % 227 === 0) line(c, paper, 0.66, x, 410 - R() * 4, x + R() * 45, 410 - R() * 4);
          }
        }
        c.restore();
      }
    });
  }
  function reflection(y) {
    const scale = canvas.height / H;
    const source = Math.floor(y * scale);
    const fade = ease(48, 51.7, B);
    let k = 0;
    while (k < canvas.height - source) {
      const p = particles[k % 279],
        z = k / scale / (H - y);
      const band = Math.max(1, Math.floor((1.39 + p.s * 5.3) * scale));
      const shift =
        (sin((k * 0.34) / scale + T * 4) * 9 +
          cos((k * 0.173) / scale + T * 2) * 13 +
          sin(T * 3 + (k * 0.93) / scale) * 17) *
        (0.16 + z ** 1.9 * 1.65);
      const stretch = 1.38;
      const a = source - k * stretch;
      if (z < 0.99 && a > band && p.vel > z * 0.76) {
        g.drawImage(canvas, 0, a - band, canvas.width, band, shift, (source + k) / scale, W, band / scale);
      }
      k += band;
    }
    for (let j = 0; j < 276; j++) {
      const p = particles[j],
        u = p.y ** 1.87,
        wx = (p.x - 0.5) * W;
      const x = W * 0.5 + wx + 22 * sin(T * p.a * 4 + j * 88),
        v = y + u * (H - y);
      const w = 4 + p.vel ** 3 * 94,
        weight = 0.63 + p.s * 1.2;
      const col = abs(wx) < (0.156 - 0.075 * u) * W ? red : j % 4 === 0 ? paper : ink;
      fill(col, x - w * 0.5, v, w * fade, weight * 1.2);
    }
    line(g, paper, 0.8, 0, y, W, y);
  }
  function water() {
    const start = ease(48, 50, B),
      sun = ease(51, 60, B);
    const horizon = H * 0.606;
    if (B >= 50) {
      fill(ink);
      stars();
    }
    if (start > 0) {
      fill(ink, 0, horizon, W, H - horizon);
      if (!shore) shore = banks();
      g.drawImage(shore, 0, horizon - 412 * start, W, 412 * start);
    }
    if (B >= 50) {
      const r = (P ? 186 : 143) + sun * 53;
      moon(center(), horizon + r * sun * 0.37, r);
      Print.cloud(g, center() - 168 + 16 * sin(T * 0.5), horizon - 31, 0.86, ink);
      Print.cloud(g, center() + 162 - 23 * sin(T * 0.31), horizon - 82, 0.83, ink);
    }
    const a = P ? min(H * 0.105, 147) : 136;
    const y1 = H * (P ? 0.177 : 0.197),
      y2 = H * (P ? 0.361 : 0.379);
    const l1 = layout('부르다 보면', W * (P ? 0.49 : 0.399), y1, a);
    const l2 = layout('말이 된다', W * (P ? 0.516 : 0.59), y2, a);
    const last = endingLayout();
    for (const [i, o] of l1.concat(l2).entries()) {
      const p = particles[47 + i],
        upper = i < l1.length,
        j = upper ? i : i - l1.length;
      const end = (upper ? 51 : 55) + Math.floor(j * 0.297);
      const v = ease(end - 2.21, end, B);
      const gap = 1 - v;
      const echo = ramp(end, end + 0.94, B);
      const shift = ease(61.83 + p.s * 0.43, 64.65 + p.s * 0.62, B);
      if (v <= 0) continue;
      const x = o.x + gap * (upper ? -1 : 1) * (116 + 150 * p.a) * sin(PI * v);
      const y = mix(horizon, o.y, v) - sin(v * PI) * 75;
      const anchor = last[j];
      if (!upper && anchor && j < 8) {
        put(
          o,
          paper,
          mix(x, anchor.x, shift),
          mix(y, anchor.y, shift),
          mix(a, anchor.size, shift),
          gap * (p.a - 0.5) * 1.8,
          v,
        );
      } else {
        put(
          o,
          paper,
          x,
          mix(y, horizon, shift),
          a * (1 - shift),
          gap * (p.a - 0.5) * 1.8 + shift * PI * 0.5,
          v * (1 - shift),
        );
      }
      if (echo < 1 && v === 1) {
        const u = clamp(echo);
        arc(g, red, 1.5, o.x, horizon, u * 166, u * 17, u * PI, TAU - u * PI);
      }
    }
    reflection(horizon);
  }
  function endingLayout() {
    return layout('말이 되면,', P ? W * 0.486 : W * 0.5 - 332, P ? H * 0.374 : H * 0.203, P ? 128 : 118);
  }
  function flock(rise) {
    for (let j = 0; j < 19; j++) {
      const p = particles[j + 44];
      const f = ramp(65 + j * 0.18, 75 + j * 0.27, B);
      if (!f) continue;
      const span = P ? W * 0.92 : 571;
      const x =
        W * 0.53 +
        mix(0.185, -0.085, rise) * span +
        (p.x - 0.4) * span * (0.2 + 0.8 * f) +
        f * (P ? -22 : 210);
      const y = H * mix(0.603, P ? 0.053 : 0.115, f) + p.y * (P ? 121 : 127) * f + sin(j) * 8;
      const angle = (p.s - 0.45) * 1.2;
      const flap = (0.25 + 0.66 * sin(B * 4.7 + j * 4)) * 0.63;
      const size = (P ? 25 : 26) * (p.s * 0.76 + 0.62);
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      g.scale(size * 0.01, -size * 0.01 * (1.07 + flap));
      g.translate(-50, -50);
      g.fillStyle = ink;
      g.fill(Bam.glyph('ㅅ')[0].path);
      g.restore();
    }
  }
  function daylightPlates() {
    if (!dayLand) {
      dayLand = plate(W, 740, 1.48, (c) => Print.terrain(c, W, 740, true, P));
      grain = plate(W, H, 1, (c) => {
        const R = seed(987);
        for (let i = 0; i < W * H * 0.006; i++) {
          c.fillStyle = R() > 0.88 ? red : ink;
          c.fillRect(R() * W, R() * H, 0.28 + R() ** 3 * 1.13, R() * 0.93);
        }
      });
    }
  }
  function dawn() {
    const change = ease(63.3, 67, B),
      rise = ease(64, 73, B);
    const arch = Math.hypot(H, W * 0.51) * change;
    const sx = mix(center(), P ? W * 0.638 : W * 0.5 + 381, rise);
    const sy = mix(H * 0.686, H * (P ? 0.18 : 0.341), rise);
    const sr = mix(P ? 236 : 196, P ? min(H * 0.126, 219) : 229, rise);
    daylightPlates();
    const sentence = endingLayout();
    const remainder = (col) => {
      for (let i = 8; i < sentence.length; i++) {
        const o = sentence[i];
        const f = ease(62.85 + i * 0.093, 64.91 + i * 0.102, B);
        put(
          o,
          col,
          mix(center(), o.x, f),
          mix(H * 0.606, o.y, f) - 61 * sin(f * PI),
          o.size * f,
          (1 - f) * 2,
        );
      }
    };
    if (B < 67) remainder(paper);
    g.save();
    g.beginPath();
    g.arc(center(), H * 0.939, arch, 0, TAU);
    g.clip();
    fill(paper);
    g.drawImage(grain, 0, 0, W, H);
    moon(sx, sy, sr);
    Print.cloud(g, sx + sr - 42 + (1 - rise) * 75, sy + sr * 0.56, sr * 0.0058, paper);
    Print.cloud(g, sx - sr + 12, sy + sr * 0.755, sr * 0.0037, paper);
    const base = H * (P ? 0.779 : 0.74);
    g.drawImage(dayLand, 0, base - 740 * (P ? 0.43 : 0.49) + (1 - change) * 156, W, 740);
    fill(ink, 0, base + 300, W, max(0, H - base - 299));
    for (const o of sentence.slice(0, 8)) put(o, ink);
    remainder(ink);
    if (B > 65) flock(rise);
    const h = P ? min(257, H * 0.162) : 255,
      cy = H * (P ? 0.543 : 0.481);
    const title = layout('아침', P ? W * 0.479 : W * 0.5 - 339, cy, h, 0.5, 0.97, 1.072);
    for (let i = 0; i < title.length; i++) {
      const o = title[i],
        p = particles[i + 214];
      const q = ease(66.29 + i * 0.78, 69 + i * 0.75, B);
      if (!q) continue;
      const a = mix(sx, o.x, q),
        b = mix(sy, o.y, q) - sin(PI * q) * (P ? 70 : 171 + p.s * 103);
      const col = i === 0 && q < 0.73 ? paper : ink;
      put(o, col, a, b, h * q, (1 - q) * (p.s * 5 - 2), 0.6 + 0.4 * q);
    }
    const sealSize = ease(72.19, 73, B);
    if (sealSize) seal((P ? W * 0.479 : W * 0.5 - 339) + h * 1.128, cy + h * 0.11, sealSize * 67);
    g.restore();
  }

  function paint(t) {
    T = t;
    B = t / 0.75;
    g.setTransform(...matrix);
    if (B < 17) {
      night();
      if (B < 4.5) cover();
      if (B >= 2.35) falling();
    } else if (B < 31.7) {
      fill(ink);
      stars();
    } else if (B < 50) voices();
    if (B >= 14.91 && B < 33.4) triptych();
    if (B >= 48 && B < 67) water();
    if (B >= 63.3) dawn();
  }
  // Pre-etch the expensive panoramas during the opening pause. Seeking
  // before this runs uses exactly the same lazy plate constructors.
  function prepare() {
    if (!shore) shore = banks();
    daylightPlates();
    for (let i = 0; i < 3; i++) if (!panels[i]) panels[i] = carving(i, block(i));
  }
  return { paint, resize, prepare };
}
