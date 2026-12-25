/* 실과 천의 움직임. 실은 물건이 온 길을 보여 주는 표시이기도 하다. */
const Fx = (() => {
  const cv = $('#threads'), cx = cv.getContext('2d'); let threads = [], heldLine = null, running = false, calm = false, k = 1;
  const size = () => { k = Math.min(devicePixelRatio || 1, VW() > 2400 ? 1 : 2); cv.width = VW() * k; cv.height = VH() * k; };
  const curve = (a, b, sag) => { const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + sag; return [a.x, a.y, mx, my, b.x, b.y]; };
  const stroke = (q, w, c, t0, t1) => {
    const [ax, ay, mx, my, bx, by] = q, P_ = (t) => [(1 - t) * (1 - t) * ax + 2 * (1 - t) * t * mx + t * t * bx, (1 - t) * (1 - t) * ay + 2 * (1 - t) * t * my + t * t * by];
    for (const [ww, cc] of [[w + 2.4, '#17212dcc'], [w, c]]) { cx.lineWidth = ww; cx.strokeStyle = cc; cx.beginPath(); for (let i = 0; i <= 18; i++) { const [x, y] = P_(lerp(t0, t1, i / 18)); i ? cx.lineTo(x, y) : cx.moveTo(x, y); } cx.stroke(); }
  };
  function frame(now) {
    cx.setTransform(k, 0, 0, k, 0, 0); cx.clearRect(0, 0, VW(), VH()); cx.lineCap = 'round';
    const u = rem();
    threads = threads.filter((h) => now < h.t0 + h.dur + h.fade);
    for (const h of threads) {
      const t = (now - h.t0) / h.dur; if (t < 0) continue;
      const tail = clamp((now - h.t0 - h.dur) / h.fade, 0, 1); if (tail >= 1) continue;
      cx.globalAlpha = h.alpha || 1; stroke(curve(h.a, h.b, h.sag), 0.13 * u, h.c, tail, ease(clamp(t, 0, 1)));
    }
    if (heldLine) { const l = heldLine(); if (l) { cx.globalAlpha = 0.95; for (const s of l) stroke(curve(s.a, s.b, s.sag), 0.12 * u, s.c, 0, 1); } }
    cx.globalAlpha = 1;
    if (threads.length || heldLine) requestAnimationFrame(frame); else { running = false; cx.clearRect(0, 0, VW(), VH()); }
  }
  const go = () => { if (!running) { running = true; requestAnimationFrame(frame); } };
  return {
    size, setCalm: (v) => { calm = v; }, get calm() { return calm; },
    thread(a, b, c, o = {}) { if (calm && !o.keep) return; const d = Math.hypot(a.x - b.x, a.y - b.y); threads.push({ a, b, c, t0: performance.now() + (o.delay || 0), dur: o.dur || 380, fade: o.fade || 420, sag: o.sag != null ? o.sag : d * 0.18, alpha: o.alpha }); go(); },
    held(fn) { heldLine = fn; if (fn) go(); },
  };
})();
const ease = (t) => 1 - Math.pow(1 - t, 3);
let _rem = 16; const rem = () => _rem;
const mid = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

/* 바탕: 쪽물 들인 조각보. 판: 모시 올. */
function drawGround() {
  const cv = $('#ground'), k = Math.min(devicePixelRatio || 1, 2), W_ = VW(), H_ = VH(); cv.width = W_ * k; cv.height = H_ * k;
  const c = cv.getContext('2d'); c.scale(k, k); const rng = rngFrom(5), u = rem(), tones = ['#2c4b6e', '#33567c', '#27435f', '#3d6386', '#2f5a72', '#3a5279', '#49718f'];
  const cut = (x, y, w, h, d) => {
    if (d <= 0 || (w < u * 14 && h < u * 14)) {
      c.fillStyle = rng.pick(tones); c.fillRect(x, y, w, h);
      c.strokeStyle = '#ffffff30'; c.lineWidth = 0.1 * u; c.strokeRect(x, y, w, h); c.strokeStyle = '#0c1c3055'; c.strokeRect(x + 0.16 * u, y + 0.16 * u, w - 0.32 * u, h - 0.32 * u);
      c.setLineDash([0.45 * u, 0.3 * u]); c.strokeStyle = '#ffffff3c'; c.strokeRect(x + 0.42 * u, y + 0.42 * u, w - 0.84 * u, h - 0.84 * u); c.setLineDash([]); return;
    }
    const v = w > h ? rng() < 0.85 : rng() < 0.15, r = 0.3 + rng() * 0.4;
    if (v) { cut(x, y, w * r, h, d - 1); cut(x + w * r, y, w * (1 - r), h, d - 1); } else { cut(x, y, w, h * r, d - 1); cut(x, y + h * r, w, h * (1 - r), d - 1); }
  };
  cut(0, 0, W_, H_, 5);
  c.globalAlpha = 0.09; c.fillStyle = '#fff'; const st = Math.max(3, 0.18 * u); for (let y = 0; y < H_; y += st) c.fillRect(0, y, W_, st * 0.4); c.fillStyle = '#000'; for (let x = 0; x < W_; x += st) c.fillRect(x, 0, st * 0.35, H_);
}
function makeWeave() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), r = rngFrom(3);
  for (let i = 0; i < 64; i += 2) { c.fillStyle = `rgba(80,110,110,${0.03 + r() * 0.06})`; c.fillRect(0, i, 64, 1); c.fillStyle = `rgba(255,255,255,${0.1 + r() * 0.2})`; c.fillRect(i, 0, 1, 64); }
  document.documentElement.style.setProperty('--weave', `url(${cv.toDataURL()})`);
}
/* 격자 바탕: 칸 선에 맞춰 이어 붙인 조각보 */
function gridCloth(cols, rows, seed) {
  const r = rngFrom(seed), tones = ['#f7f6ee', '#e6eeea', '#dbe8e8', '#f3e8e4', '#f2ecd3', '#e2e6ef', '#edf2ea']; let s = '';
  const cut = (x, y, w, h) => {
    if (w * h <= 8 || (w <= 2 && h <= 3)) { s += `<rect x="${x * 48}" y="${y * 48}" width="${w * 48}" height="${h * 48}" fill="${r.pick(tones)}"/><rect x="${x * 48 + 3}" y="${y * 48 + 3}" width="${w * 48 - 6}" height="${h * 48 - 6}" fill="none" stroke="#7d9797" stroke-opacity=".5" stroke-dasharray="4 4"/>`; return; }
    if (w > h || (w === h && r() < 0.5)) { const k = r.int(1, w - 1); cut(x, y, k, h); cut(x + k, y, w - k, h); } else { const k = r.int(1, h - 1); cut(x, y, w, k); cut(x, y + k, w, h - k); }
  };
  cut(0, 0, cols, rows);
  let l = ''; for (let x = 1; x < cols; x++) l += `M${x * 48} 0V${rows * 48}`; for (let y = 1; y < rows; y++) l += `M0 ${y * 48}H${cols * 48}`;
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cols * 48} ${rows * 48}" preserveAspectRatio="none">${s}<path d="${l}" stroke="#7f9999" stroke-opacity=".75" stroke-width="1.3"/></svg>`)}")`;
}
/* 십자수 글자 */
function crossLogo() {
  const g = ['.....#.....', '....#.#....', '...#...#...', '.##.....##.', '.....#.....', '###########', '...........', '.#########.', '.........#.', '.#########.', '.#.........', '.#########.'],
    b = ['.........#', '.######..#', '......#..#', '......#..#', '......#..#', '.....#...#', '.....#...#', '....#....#', '...#.....#', '.##......#', '.........#', '.........#'];
  let d = ''; [g, b].forEach((m, k) => m.forEach((row, y) => [...row].forEach((v, x) => { if (v === '#') { const X = (x + k * 12.5) * 4 + 1, Y = y * 4 + 1; d += `M${X} ${Y}l3.2 3.2M${X + 3.2} ${Y}l-3.2 3.2`; } })));
  return `<svg viewBox="0 0 98 50" aria-hidden="true"><path d="${d}" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/><path d="M89 47C95 50 96 40 97 36" stroke="#ff8fa0" stroke-width="1.6" fill="none"/></svg>`;
}
