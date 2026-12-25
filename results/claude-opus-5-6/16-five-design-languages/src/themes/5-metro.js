/* 노선도 장식: 역을 잇는 선로, 선로를 따라 달리는 열차, 화면을 훑고 지나가는 전환 */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const car = `<svg viewBox="0 0 108 40"><path d="M10 4H88Q102 6 105 24V32H3V11Q3 4 10 4Z" fill="currentColor"/><path d="M3 24H105V28H3Z" fill="#fff"/><rect x="11" y="9" width="15" height="11" rx="2" fill="#fff"/><rect x="31" y="9" width="15" height="11" rx="2" fill="#fff"/><rect x="51" y="9" width="15" height="11" rx="2" fill="#fff"/><path d="M73 9H87Q95 11 98 20H73Z" fill="#14171c"/><circle cx="24" cy="34" r="5" fill="#14171c"/><circle cx="40" cy="34" r="5" fill="#14171c"/><circle cx="70" cy="34" r="5" fill="#14171c"/><circle cx="86" cy="34" r="5" fill="#14171c"/></svg>`;
  let pts = [], full, train, run = 0, at = 0;
  function map() {
    const box = $('.deco-list'), W = listEl.clientWidth; if (!S.shown.length) { cancelAnimationFrame(run); box.innerHTML = ''; pts = []; full = train = null; return; } if (!W) return;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), cols = Math.max(2, Math.min(10, Math.floor(W / (10.6 * rem)))), cw = W / cols, jog = cols > 2 ? 1.7 * rem : 0, rh = (cols > 2 ? 18.6 : 16.6) * rem, lw = Math.max(11, .85 * rem);
    listEl.style.setProperty('--cols', cols); listEl.style.setProperty('--rh', rh + 'px');
    const oy = listEl.offsetTop; let c = 0, r = 0; pts = S.shown.map((id, i) => {
      c = i % cols; r = Math.floor(i / cols); const col = r % 2 ? cols - 1 - c : c, dy = jog && (col % 4 === 1 || col % 4 === 2) ? jog : 0, li = cards[id];
      li.style.gridColumn = col + 1; li.style.gridRow = r + 1; li.style.setProperty('--dy', dy + 'px'); return { id, r, col, x: (col + .5) * cw, y: oy + r * rh + dy + 1.6 * rem, g: byId[id].genre };
    });
    const seg = (a, b) => {
      if (a.r === b.r) { const d = b.y - a.y, s = Math.sign(b.x - a.x), m = (a.x + b.x) / 2, k = Math.abs(d) / 2; return `L${m - s * k} ${a.y}L${m + s * k} ${b.y}L${b.x} ${b.y}`; }
      const s = a.col ? 1 : -1, e = a.x + s * (cw / 2 - lw * .8), q = Math.min(2.4 * rem, cw / 2 - lw); return `L${e - s * q} ${a.y}Q${e} ${a.y} ${e} ${a.y + q}L${e} ${b.y - q}Q${e} ${b.y} ${e - s * q} ${b.y}L${b.x} ${b.y}`;
    };
    let rails = '', d = `M${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i + 1 < pts.length; i++) { const s = seg(pts[i], pts[i + 1]); d += s; rails += `<path class="rail" d="M${pts[i].x} ${pts[i].y}${s}" stroke="var(--${pts[i].g})"/>`; }
    if (pts.length === 1) rails = `<path class="rail" d="M${pts[0].x - cw * .3} ${pts[0].y}H${pts[0].x + cw * .3}" stroke="var(--${pts[0].g})"/>`;
    box.style.setProperty('--lw', lw + 'px');
    box.innerHTML = `<svg><g>${rails}</g><path class="full" d="${d}" fill="none"/><g class="train" style="color:var(--k)"><g transform="translate(-33 -46) scale(.61)">${car.replace(/<\/?svg[^>]*>/g, '')}</g></g></svg>`;
    full = $('.full', box); train = $('.train', box);
    /* 역마다 선로를 얼마나 달려야 하는지 재 둔다 */
    const t = document.createElementNS(NS, 'path'); pts[0].len = 0; for (let i = 1; i < pts.length; i++) { t.setAttribute('d', `M${pts[i - 1].x} ${pts[i - 1].y}${seg(pts[i - 1], pts[i])}`); pts[i].len = pts[i - 1].len + t.getTotalLength(); }
    cancelAnimationFrame(run); const p = pts.find(o => o.id === S.sel); train.style.display = p ? '' : 'none'; if (p) place(stop(p));
  }
  /* 열차는 역 표지를 가리지 않게 역을 조금 지나서 선다 */
  const stop = p => { const T = full.getTotalLength(), k = 58; return p.len + k < T ? p.len + k : Math.max(0, p.len - k); };
  function place(l, dir = 1) { at = l; const p = full.getPointAtLength(l), q = full.getPointAtLength(l + (dir > 0 ? 2 : -2)); let a = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI, flip = 1; if (Math.abs(a) > 91) { a += a > 0 ? -180 : 180; flip = -1; } if (Math.abs(a) > 60) a = 0; if (q.x === p.x && q.y === p.y) a = 0; train.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${a.toFixed(1)}) scale(${flip} 1)`); }
  function ride(id) {
    const p = pts.find(o => o.id === id); if (!p || !full) { if (train) train.style.display = 'none'; return; } train.style.display = '';
    cancelAnimationFrame(run); if (calm()) { place(stop(p)); return; } const a = at, b = stop(p), D = Math.min(1500, 260 + Math.abs(b - a) * .7), t0 = performance.now(); if (Math.abs(b - a) < 2) { place(b); return; }
    const go = t => { const k = Math.min(1, (t - t0) / D), e = k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2; place(a + (b - a) * e, b - a); if (k < 1) run = requestAnimationFrame(go); }; run = requestAnimationFrame(go);
  }
  const line = () => { const g = byId[S.sel]; $('#detail').dataset.genre = g.genre; };
  const trains = () => { S.queue.forEach(j => { const r = $(`[data-job="${j.id}"]`); r.dataset.genre = byId[j.id].genre; $('.deco-job', r).innerHTML = car; }); };
  const gone = `<svg viewBox="0 0 900 130" preserveAspectRatio="xMidYMid meet"><path d="M-400 88H300L340 48H560L600 88H1300" fill="none" stroke="#c9ced4" stroke-width="16" stroke-dasharray="4 26" stroke-linecap="round"/><circle cx="220" cy="88" r="17" fill="#fff" stroke="#14171c" stroke-width="7"/><circle cx="450" cy="48" r="17" fill="#fff" stroke="#14171c" stroke-width="7"/><circle cx="680" cy="88" r="17" fill="#fff" stroke="#14171c" stroke-width="7"/><g transform="translate(-14 52)" color="#14171c">${car.replace(/<\/?svg[^>]*>/g, '')}</g></svg>`;
  Theme.add(5, {
    name: '노선도', fonts: ['500 16px "Moru Line"', '800 16px "Moru Line"'],
    enter() { $$('.deco-empty').forEach(e => { e.innerHTML = gone; }); trains(); },
    leave() { cancelAnimationFrame(run); $('.deco-list').innerHTML = ''; pts = []; full = train = null; delete $('#detail').dataset.genre; $$('.deco-empty,.deco-job').forEach(e => { e.innerHTML = ''; }); GAMES.forEach(g => { const s = cards[g.id].style; s.gridColumn = s.gridRow = ''; s.removeProperty('--dy'); }); },
    list() { map(); }, select(id, from) { line(); if (libShown() && id !== from) ride(id); }, view() { if (libShown()) map(); }, queue() { trains(); },
    /* 줄 끝에서 옆으로 더 가면 선로를 따라 다음 줄로 넘어간다 */
    snake(id, dir) { const i = S.shown.indexOf(id), p = pts[i]; if (!p) return null; const fwd = p.r % 2 ? -dir : dir; return S.shown[i + fwd]; },
    fx(el) {
      const W = innerWidth, H = innerHeight, n = W < 700 ? 4 : 3, h = H / n; let d = `M${-h} ${h / 2}`; for (let i = 0; i < n; i++) { const y = h * (i + .5), R = i % 2 === 0; d += `H${R ? W + h * .3 : -h * .3}`; if (i < n - 1) d += `A${h / 2} ${h / 2} 0 0 ${R ? 1 : 0} ${R ? W + h * .3 : -h * .3} ${y + h}`; } d += `H${n % 2 ? W + h : -h}`;
      const c = getComputedStyle(document.documentElement).getPropertyValue('--' + byId[S.sel].genre) || '#1b4fa3', w = h * 1.02;
      el.innerHTML = `<svg width="${W}" height="${H}" style="position:absolute;inset:0"><mask id="fxm" maskUnits="userSpaceOnUse" x="${-h}" y="${-h}" width="${W + 2 * h}" height="${H + 2 * h}"><path class="go" pathLength="1" d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-dasharray="1 1.2" stroke-dashoffset="1"/></mask><g mask="url(#fxm)" fill="none"><path d="${d}" stroke="${c}" stroke-width="${w}"/><path d="${d}" stroke="#fff" stroke-width="${h * .06}" transform="translate(0 ${h * .28})"/><path d="${d}" stroke="#14171c" stroke-width="${h * .34}" stroke-dasharray="${h * .62} ${h * .16}" transform="translate(0 ${-h * .1})"/></g></svg>`;
    },
    /* 전환: 열차가 화면을 지그재그로 채우며 지나가고, 꼬리가 빠지면 새 노선도가 나온다 */
    arrive(el) {
      const D = 1350, ease = 'cubic-bezier(.45,.1,.55,.9)';
      $('.go', el).animate([{ strokeDashoffset: 1, easing: ease }, { strokeDashoffset: 0, offset: .5, easing: ease }, { strokeDashoffset: -1.02 }], { duration: D, fill: 'both' });
      VT.a('new(root)', [{ opacity: 0, easing: 'step-end' }, { opacity: 1, offset: .5 }, { opacity: 1 }], { duration: D }); VT.a('old(root)', [{ opacity: 1, easing: 'step-end' }, { opacity: 0, offset: .5 }, { opacity: 0 }], { duration: D }); VT.picked(1000, 'cubic-bezier(.45,0,.35,1)');
    },
  });
})();
