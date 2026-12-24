'use strict';
const $ = (s) => document.getElementById(s);
const canvas = $('stage'),
  ctx = canvas.getContext('2d', { alpha: false }),
  back = document.createElement('canvas'),
  bg = back.getContext('2d', { alpha: false });
const states = {
  off: ['전력망 미연결', '#ce91ff'],
  power: ['전력 부족', '#ce91ff'],
  jam: ['출력 막힘', '#ff675a'],
  lack: ['재료 부족', '#ffbe42'],
  run: ['가동 중', '#60e7ac'],
  done: ['완료', '#6ee7df'],
  idle: ['대기 중', '#96a6bb'],
};
const camera = { x: 0.35, y: -0.22, z: 1 };
let W,
  H,
  unit,
  baseUnit,
  ox,
  oy,
  terrain = '',
  seen = [],
  visibleWires = [],
  frameCount = 0,
  renderTime = 0;
function resize() {
  W = canvas.width = back.width = innerWidth;
  H = canvas.height = back.height = innerHeight;
  baseUnit = Math.max(25, Math.min(86, Math.round(Math.min((H - 155) / 11.7, W / 22.3))));
  terrain = '';
  project();
}
function project() {
  unit = Math.round(baseUnit * camera.z);
  ox = Math.round(W * 0.5 - camera.x * unit);
  oy = Math.round((H - 64) * 0.5 - camera.y * unit + (H < 820 ? 10 : 0));
  $('zoom').textContent = Math.round(camera.z * 100) + '%';
}
function atScreen(x, y) {
  return { x: (x - ox) / unit, y: (y - oy) / unit };
}
function viewZoom(a, x = W / 2, y = (H - 64) / 2) {
  const p = atScreen(x, y);
  camera.z = Math.max(0.42, Math.min(2.3, camera.z * a));
  project();
  let q = atScreen(x, y);
  camera.x += p.x - q.x;
  camera.y += p.y - q.y;
  project();
}
function background() {
  const tag = ox + ',' + oy + ',' + unit;
  if (terrain === tag) return;
  terrain = tag;
  const left = Math.floor(-ox / unit) - 1,
    top = Math.floor(-oy / unit) - 1,
    right = Math.ceil((W - ox) / unit) + 1,
    bottom = Math.ceil((H - oy) / unit) + 1;
  const ids = new Set();
  bg.imageSmoothingEnabled = false;
  for (let y = top; y < bottom; y++)
    for (let x = left; x < right; x++) {
      const u = ox + x * unit,
        v = oy + y * unit;
      bg.drawImage(ground(x, y), u, v, unit, unit);
      let b = w.at(x, y);
      if (b) ids.add(b);
    }
  seen = Array.from(ids);
  visibleWires = w.wires.filter(
    ([a, b]) =>
      Math.min(cx(a), cx(b)) < right &&
      Math.max(cx(a), cx(b)) > left &&
      Math.min(cy(a), cy(b)) < bottom &&
      Math.max(cy(a), cy(b)) > top,
  );
  for (let y = top; y < bottom; y++)
    for (let x = left; x < right; x++) {
      const u = ox + x * unit,
        v = oy + y * unit;
      let i = ore(x, y);
      if (i) bg.drawImage(orePatch(x, y, i), u - unit * 0.34, v - unit * 0.34, unit * 1.68, unit * 1.68);
      if (!(x % 4 || y % 4)) {
        px(bg, u - 3, v, 7, 1, '#53616c80');
        px(bg, u, v - 3, 1, 7, '#53616c80');
      }
    }
  for (const b of seen) {
    const n = size(b),
      x = b.x * unit + ox,
      y = b.y * unit + oy,
      off = tracks(b.t) ? 2 : unit * 0.11;
    px(bg, x + off, y + off + 2, unit * n - 1, unit * n, '#090e18a1');
    if (b.t === 'miner' && !ore(b.x, b.y))
      for (let k = 0; k < 4; k++)
        bg.drawImage(
          orePatch(b.x + k, b.y, b.r),
          x + ((k % 2) - 0.35) * unit,
          y + ((k >> 1) - 0.35) * unit,
          unit * 1.7,
          unit * 1.7,
        );
  }
  let shade = bg.createRadialGradient(W * 0.5, H * 0.46, H * 0.24, W * 0.5, H * 0.46, Math.hypot(W, H) * 0.54);
  shade.addColorStop(0, '#060c1600');
  shade.addColorStop(1, '#05091268');
  bg.fillStyle = shade;
  bg.fillRect(0, 0, W, H);
}
function arrow(c, x, y, d, col = '#ffe070', small = false) {
  c.save();
  c.translate(x, y);
  c.rotate((d * Math.PI) / 2);
  if (small) c.scale(0.72, 0.72);
  poly(
    c,
    [
      [-4, -6],
      [5, 0],
      [-4, 7],
    ],
    ink,
  );
  poly(
    c,
    [
      [-3, -4],
      [3, 0],
      [-3, 5],
    ],
    col,
  );
  c.restore();
}
function frameBox(c, x, y, n, m, col, fill = false, dash = false) {
  c.save();
  c.strokeStyle = col;
  c.lineWidth = (2 * 32) / unit;
  if (dash) c.setLineDash([4, 3]);
  if (fill) {
    c.fillStyle = col + '25';
    c.fillRect(x, y, n, m);
  }
  c.strokeRect(x + 0.6, y + 0.6, n - 1.2, m - 1.2);
  c.restore();
}
function showPower(c) {
  c.beginPath();
  for (let b of w.power)
    if (
      cx(b) > -ox / unit - 7 &&
      cx(b) < (W - ox) / unit + 7 &&
      cy(b) > -oy / unit - 7 &&
      cy(b) < (H - oy) / unit + 7
    ) {
      c.moveTo(cx(b) * 32 + 192, cy(b) * 32);
      c.arc(cx(b) * 32, cy(b) * 32, 192, 0, Math.PI * 2);
    }
  c.fillStyle = '#46e4c31b';
  c.fill();
  c.strokeStyle = '#59eacb48';
  c.lineWidth = 1;
  c.stroke();
}
function building(c, b, anim, ghost = false) {
  const x = b.x * tile,
    y = b.y * tile,
    n = size(b) * tile,
    t = b.t;
  const running = !ghost && b.on && b.state === 'run',
    f = running ? Math.floor(anim / 3) % 8 : 0;
  if (tracks(t)) {
    c.drawImage(belt(b.d, b.bend || 0, 0), x, y);
    if (t !== 'belt') c.drawImage(special(t, b.d, t === 'tunnel' && !b.entry), x, y);
    return;
  }
  if (n === 32) {
    c.drawImage(cube(t), x, y);
    if (t === 'arm') {
      const p = b.p < 0 ? -b.p / 5 : b.p / 13;
      armDraw(c, x, y, ghost ? 0.53 : p, b.d, b.hand);
      arrow(c, x + 16 + DX[b.d] * 11, y + 16 + DY[b.d] * 11, b.d, '#ffd053', true);
    }
    if (t === 'pole' && b.on) glow(c, x + 16, y + 6, 15, '#6ccfff47');
  } else {
    c.drawImage(machine(t, t === 'rocket' && w.launched ? -1 : f), x, y, n, n);
    if (t === 'miner' || t === 'furnace' || t === 'assembler') {
      const [u, v] = output(b);
      arrow(c, (u + 0.5) * 32 - DX[b.d] * 17, (v + 0.5) * 32 - DY[b.d] * 17, b.d);
    }
    if (t === 'miner' || t === 'assembler') {
      px(c, x + 43, y + 41, 16, 16, ink);
      px(c, x + 44, y + 42, 14, 14, deep);
      c.drawImage(item(b.r || 5), x + 45, y + 43, 12, 12);
    }
    if (t === 'furnace' && running) {
      glow(c, x + 32, y + 27, 35, '#ff961052');
      glow(c, x + 32, y + 47, 23, '#ff5f0044');
      for (let k = 0; k < 6; k++) {
        let v = (anim * 0.42 + k * 7) % 29;
        px(c, x + 30 + Math.sin(v + k * 5) * 9, y + 23 - v, 1, 2, k % 2 ? '#ffba31' : '#ffed9d');
      }
    }
    if (!ghost) {
      const s = status(b, w),
        col = states[s][1];
      px(c, x + 3, y + 4, 9, 5, ink);
      px(c, x + 4, y + 5, 7, 3, col);
      glow(c, x + 7, y + 6, 10, col + '66');
    }
  }
}
function smoke(c, b, anim) {
  for (let j = 0; j < 2; j++)
    for (let k = 0; k < 5; k++) {
      let p = (anim * 0.012 + k * 0.2 + j * 0.1) % 1;
      let x = b.x * 32 + 15 + 33 * j + Math.sin(p * 8 + j) * 2 + 9 * p,
        y = b.y * 32 + 5 - p * 27;
      c.globalAlpha = (1 - p) * 0.5;
      disc(c, Math.round(x), Math.round(y), Math.round(2 + p * 5), '#9eabba');
    }
  c.globalAlpha = 1;
}
function jammed(b) {
  return b.slots.some((l) => l.some((s) => s.wait > 6 && s.i));
}
function draw(anim) {
  const c = ctx;
  background();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.imageSmoothingEnabled = false;
  c.drawImage(back, 0, 0);
  c.setTransform(unit / 32, 0, 0, unit / 32, ox, oy);
  if (powerView || tool === 'pole' || tool === 'gen') showPower(c);
  const t = (anim % PULSE) / PULSE;
  for (let b of seen) if (tracks(b.t)) c.drawImage(belt(b.d, b.bend, Math.floor(t * 8)), b.x * 32, b.y * 32);
  for (let b of seen)
    if (tracks(b.t)) {
      for (let lane of b.slots)
        for (let s of lane)
          if (s.i && !s.hidden) {
            const prev = s.was && !s.was.hidden ? s.was : s;
            let x = prev.x + (s.x - prev.x) * t,
              y = prev.y + (s.y - prev.y) * t;
            c.drawImage(item(s.i), x * 32 - 6, y * 32 - 6, 12, 12);
          }
      if (b.t !== 'belt') c.drawImage(special(b.t, b.d, b.t === 'tunnel' && !b.entry), b.x * 32, b.y * 32);
    }
  for (let b of seen) if (!tracks(b.t) && b.t !== 'arm') building(c, b, anim);
  for (let b of seen) if (b.t === 'arm') building(c, b, anim);
  for (let [a, b] of visibleWires) {
    const x = cx(a) * 32,
      y = cy(a) * 32 - (a.t === 'gen' ? 18 : 11),
      u = cx(b) * 32,
      v = cy(b) * 32 - 11;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo((x + u) / 2, (y + v) / 2 + Math.min(29, dist(a, b) * 4), u, v);
    c.strokeStyle = '#0b111ae6';
    c.lineWidth = 1.65;
    c.stroke();
    c.strokeStyle = '#bd85569e';
    c.lineWidth = 0.55;
    c.stroke();
  }
  for (let b of seen) {
    if (b.t === 'furnace' && b.on && b.state === 'run') smoke(c, b, anim);
    const bad = tracks(b.t) ? (jammed(b) ? 'jam' : '') : status(b, w);
    if ((overlay && (bad === 'jam' || bad === 'lack' || bad === 'off' || bad === 'power')) || !b.on) {
      const col = states[bad][1];
      let x = b.x * 32,
        y = b.y * 32,
        n = size(b) * 32;
      frameBox(c, x, y, n, n, col, true);
      disc(c, x + n - 4, y + 3, 6, ink);
      disc(c, x + n - 4, y + 3, 5, col);
      px(c, x + n - 5, y, 2, 4, deep);
      px(c, x + n - 5, y + 5, 2, 1, deep);
    }
  }
  if (selected) {
    const b = selected;
    frameBox(c, b.x * 32, b.y * 32, size(b) * 32, size(b) * 32, '#ffca4a');
    if (b.pair) {
      frameBox(c, b.pair.x * 32, b.pair.y * 32, 32, 32, '#ffca4a');
      c.beginPath();
      c.moveTo(cx(b) * 32, cy(b) * 32);
      c.lineTo(cx(b.pair) * 32, cy(b.pair) * 32);
      c.setLineDash([6, 4]);
      c.strokeStyle = '#ffc947';
      c.lineWidth = 2;
      c.stroke();
      c.setLineDash([]);
    }
  }
  if (pointer && !modalOpen) ghosts(c);
  if (launchAt) fly(c);
  frameCount++;
}
function ghosts(c) {
  if (drag?.mode === 'pan') return;
  const { x, y } = pointer,
    b = w.at(x, y);
  if (drag?.mode === 'copy') {
    const r = area(drag.start, pointer);
    frameBox(c, r.x * 32, r.y * 32, r.w * 32, r.h * 32, '#65caff', true, true);
    return;
  }
  if (tool === 'erase' || !tool || tool === 'copy') {
    const color = tool === 'erase' ? '#ff7360' : '#a3c3dc';
    if (b) frameBox(c, b.x * 32, b.y * 32, size(b) * 32, size(b) * 32, color, !!tool);
    else frameBox(c, x * 32, y * 32, 32, 32, color + '77', false);
    if (drag?.mode === 'erase')
      for (let a of drag.set) frameBox(c, a.x * 32, a.y * 32, size(a) * 32, size(a) * 32, color, true);
    return;
  }
  const list = preview(),
    good = list.every((s) => allowed(s));
  if (tool === 'gen' || tool === 'pole') {
    let s = list[0];
    c.beginPath();
    c.arc(cx(s) * 32, cy(s) * 32, 192, 0, Math.PI * 2);
    c.fillStyle = '#64fdce20';
    c.fill();
    c.strokeStyle = '#55dabe';
    c.lineWidth = 1;
    c.stroke();
  }
  for (let s of list) {
    c.globalAlpha = 0.78;
    building(c, s, 0, true);
    c.globalAlpha = 1;
    frameBox(c, s.x * 32, s.y * 32, size(s) * 32, size(s) * 32, good ? '#6df5b1' : '#fa6d60', true);
  }
}
function fly(c) {
  const { x, y, start } = launchAt;
  let t = (performance.now() - start) / 1000;
  const height = t * t * 53;
  if (t < 2)
    for (let i = 0; i < 26; i++) {
      const q = Math.max(0, t - i * 0.038),
        dx = (i % 2 ? 1 : -1) * q * (18 + (i % 9));
      c.globalAlpha = Math.max(0, (1 - q) * 0.8);
      if (q > 0)
        disc(
          c,
          Math.round(x * 32 + 51 + dx),
          Math.round(y * 32 + 75 - 7 * q - 8 * Math.sin(i)),
          Math.floor(4 + 12 * q),
          '#b4c3cb',
        );
    }
  c.globalAlpha = 1;
  c.save();
  c.translate(x * 32, y * 32 - height);
  c.scale(1.5, 1.5);
  glow(c, 34, 48, 38, '#ff9918');
  poly(
    c,
    [
      [27, 46],
      [34, 68 + Math.round(Math.sin(t * 60) * 6)],
      [41, 46],
    ],
    red[2],
  );
  poly(
    c,
    [
      [29, 45],
      [34, 62],
      [39, 45],
    ],
    gold[3],
  );
  rocketArt(c);
  c.restore();
}
const mini = $('mini');
let mapUnit = 1,
  mapX = 0,
  mapY = 0,
  issues = { lack: [], jam: [], power: [] };
function minimap() {
  const c = mini.getContext('2d'),
    a = mini.width / 2,
    b = mini.height / 2;
  mapUnit = Math.min(9, (unit * mini.width) / (W * 1.75));
  mapX = camera.x;
  mapY = camera.y;
  if (overlay) {
    let x0 = Infinity,
      x1 = -Infinity,
      y0 = Infinity,
      y1 = -Infinity;
    issues = { lack: [], jam: [], power: [] };
    for (let m of w.list) {
      x0 = Math.min(m.x, x0);
      x1 = Math.max(m.x + size(m), x1);
      y0 = Math.min(m.y, y0);
      y1 = Math.max(m.y + size(m), y1);
      let s = tracks(m.t) ? (jammed(m) ? 'jam' : '') : status(m, w);
      if (s === 'off') s = 'power';
      if (issues[s]) issues[s].push(m);
    }
    if (w.list.length) {
      mapX = (x1 + x0) * 0.5;
      mapY = (y1 + y0) * 0.5;
      mapUnit = Math.min(mapUnit, (2 * a) / (x1 - x0 + 10), (2 * b) / (y1 - y0 + 10));
    }
  }
  const z = mapUnit;
  c.fillStyle = '#19242e';
  c.fillRect(0, 0, a * 2, b * 2);
  const left = mapX - a / z,
    top = mapY - b / z;
  if (z > 2)
    for (let y = 0; y <= (b * 2) / z; y++)
      for (let x = 0; x <= (a * 2) / z; x++) {
        let u = Math.floor(left + x),
          v = Math.floor(top + y),
          o = ore(u, v);
        let h = hash(u >> 1, v >> 1);
        px(
          c,
          x * z,
          y * z,
          Math.ceil(z),
          Math.ceil(z),
          o ? (o === 1 ? '#497ea9' : '#b96938') : h < 0.2 ? '#26343d' : h < 0.6 ? '#1d2933' : '#212d38',
        );
      }
  for (let m of w.list) {
    const x = (m.x - left) * z,
      y = (m.y - top) * z,
      n = Math.max(1, size(m) * z);
    if (x < -n || x > 2 * a || y < -n || y > 2 * b) continue;
    let col = tracks(m.t) ? '#909dab' : m.t === 'pole' ? '#8aaadc' : m.t === 'gen' ? '#54d5b1' : '#e9ad44';
    px(c, x, y, n, n, overlay ? '#526575' : col);
  }
  if (overlay)
    for (let k in issues) {
      $('count-' + k).textContent = issues[k].length;
      for (let m of issues[k]) {
        let n = Math.max(4, size(m) * z);
        px(c, (cx(m) - left) * z - n / 2, (cy(m) - top) * z - n / 2, n, n, states[k][1]);
      }
    }
  let vw = (W / unit) * z,
    vh = ((H - 66) / unit) * z,
    l = (camera.x - left) * z - vw / 2,
    u = (camera.y - top) * z - vh / 2;
  c.lineWidth = 2;
  c.strokeStyle = '#e7f1f8cb';
  c.strokeRect(l, u, vw, vh);
  c.fillStyle = '#e0f6ff09';
  c.fillRect(l, u, vw, vh);
}
