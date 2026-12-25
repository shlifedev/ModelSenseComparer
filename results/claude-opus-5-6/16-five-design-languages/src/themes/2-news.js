/* 조간 장식: 지면 짜기(단 배치), 망점 사진, 색연필, 윤전기 전환 */
(() => {
  /* 장르 한 면(6꼭지)을 앉히는 판형. [시작 단, 폭, 모양] */
  const DUMMY = {
    12: [[[0, 6, 'lead'], [6, 3, ''], [9, 3, 'text'], [9, 3, 'brief'], [6, 3, 'text'], [0, 6, 'wide']], [[6, 6, 'lead'], [0, 3, 'text'], [3, 3, ''], [0, 3, 'brief'], [3, 3, 'text'], [6, 6, 'wide']], [[3, 6, 'lead'], [0, 3, ''], [9, 3, ''], [3, 3, 'text'], [6, 3, 'text'], [0, 3, 'text']]],
    18: [[[0, 7, 'lead'], [7, 4, ''], [11, 4, ''], [15, 3, 'text'], [15, 3, 'brief'], [0, 7, 'wide']], [[11, 7, 'lead'], [0, 3, 'text'], [3, 4, ''], [7, 4, ''], [0, 3, 'brief'], [11, 7, 'wide']]],
    6: [[[0, 6, 'lead'], [0, 2, ''], [2, 2, ''], [4, 2, 'text'], [4, 2, 'text'], [0, 6, 'wide']], [[0, 6, 'lead'], [0, 2, 'text'], [2, 2, ''], [4, 2, ''], [0, 2, 'text'], [0, 6, 'wide']]],
    2: [[[0, 2, 'lead'], [0, 1, 'brief'], [1, 1, 'brief'], [0, 1, 'brief'], [1, 1, 'brief'], [0, 2, 'wide']]],
  };
  const put = (el, r0, h) => { el.style.gridRow = `${r0 + 1} / span ${h}`; };
  function layout() {
    const w = listEl.clientWidth; if (!w || !S.shown.length) return;
    const n = w >= 1750 ? 18 : w >= 960 ? 12 : w >= 620 ? 6 : 2; listEl.style.setProperty('--cols', n);
    const plan = DUMMY[n], small = S.shown.length < 6;
    const items = S.shown.map((id, i) => {
      const c = cardOf(id); const [x, sp, kind] = small && n > 2 ? [(i * (n / 3)) % n, n / 3, ''] : plan[Math.floor(i / 6) % plan.length][i % 6];
      c.className = 'card ' + kind + (x === 0 ? ' edge' : ''); c.style.gridColumn = `${x + 1} / span ${sp}`; c.style.gridRow = 'auto'; return { id, c, x, sp };
    });
    const H = items.map(o => Math.ceil(o.c.offsetHeight / 4) + 1), T = items.map(o => cards[o.id].classList.contains('first') ? Math.ceil($('.tab', cards[o.id]).offsetHeight / 4) + 1 : 0);
    const col = Array(n).fill(0);
    items.forEach((o, i) => {
      if (i % 6 === 0 || T[i]) { const m = Math.max(...col); if (T[i]) { put($('.tab', cards[o.id]), m + (m ? 3 : 0), T[i]); col.fill(m + (m ? 3 : 0) + T[i]); } else col.fill(m); }
      const y = Math.max(...col.slice(o.x, o.x + o.sp)); put(o.c, y, H[i]); for (let k = o.x; k < o.x + o.sp; k++) col[k] = y + H[i];
    });
  }
  /* 45도 망점. 그림의 밝기를 점 크기로 바꾼다 */
  function halftone(box) {
    const img = $('img', box), w = box.clientWidth, h = box.clientHeight; if (!img || !w || !h) return;
    if (!img.complete || !img.naturalWidth) { img.decode().then(() => halftone(box)).catch(() => {}); return; }
    let c = $('canvas', box); const key = img.src.length + ':' + w; if (c && c.dataset.k === key) return;
    if (!c) { c = document.createElement('canvas'); box.append(c); } c.dataset.k = key;
    const d = Math.min(2, devicePixelRatio || 1), p = w > 260 ? 3.1 : w > 130 ? 2.5 : 1.9, sw = Math.ceil(w / p * 1.4), sh = Math.ceil(h / p * 1.4);
    const t = document.createElement('canvas'); t.width = sw; t.height = sh; const tx = t.getContext('2d', { willReadFrequently: true }); tx.drawImage(img, 0, 0, sw, sh);
    let px; try { px = tx.getImageData(0, 0, sw, sh).data; } catch (e) { c.remove(); return; }
    const L = new Float32Array(sw * sh), all = []; for (let i = 0; i < L.length; i++) { L[i] = (px[i * 4] * .3 + px[i * 4 + 1] * .59 + px[i * 4 + 2] * .11) / 255; if (i % 7 === 0) all.push(L[i]); }
    all.sort((a, b) => a - b); const lo = all[Math.floor(all.length * .03)], hi = Math.max(lo + .2, all[Math.floor(all.length * .97)]);
    c.width = w * d; c.height = h * d; const x = c.getContext('2d'); x.fillStyle = '#15130f'; x.beginPath(); const u = p * d;
    const N = Math.ceil((w + h) * d / u);
    for (let i = -N; i < N; i++) for (let j = -N; j < N; j++) {
      const X = (i + j) * u * .7071, Y = (i - j) * u * .7071; if (X < 0 || Y < 0 || X > c.width || Y > c.height) continue;
      const v = L[Math.min(sh - 1, Math.floor(Y / c.height * sh)) * sw + Math.min(sw - 1, Math.floor(X / c.width * sw))], k = 1 - Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
      const r = Math.sqrt(k) * u * .72; if (r > .25) { x.moveTo(X + r, Y); x.arc(X, Y, r, 0, 6.2832); }
    }
    x.fill();
  }
  let io;
  function photos() { io && io.disconnect(); io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); halftone(e.target); } }), { rootMargin: '500px' }); $$('.cover').forEach(c => { if (!visible(c)) return; const r = c.getBoundingClientRect(); r.bottom > 0 && r.top < innerHeight ? halftone(c) : io.observe(c); }); }
  function pencil() {
    $$('.pencil').forEach(p => p.remove()); const li = cards[S.sel]; if (!li || !li.isConnected || !libShown()) return;
    const c = cardOf(S.sel), n = document.createRange(); n.selectNodeContents($('.name', c)); const a = c.getBoundingClientRect(), r = n.getBoundingClientRect(), w = r.width + 22, h = r.height + 18;
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'pencil'); s.style.cssText = `left:${r.left - a.left - 11}px;top:${r.top - a.top - 9}px;width:${w}px;height:${h}px`;
    s.innerHTML = `<path pathLength="1" d="M${w * .62} ${h * .02}C${w * .2} ${-h * .06} ${-w * .03} ${h * .2} ${w * .01} ${h * .56}C${w * .05} ${h * 1.02} ${w * .5} ${h * 1.05} ${w * .8} ${h * .96}C${w * 1.07} ${h * .84} ${w * 1.03} ${h * .2} ${w * .74} ${h * .05}C${w * .5} ${-h * .05} ${w * .3} ${h * .01} ${w * .2} ${h * .1}"/>`; c.append(s);
  }
  function chart() {
    const cv = $('.deco-queue canvas'); if (!cv || !cv.offsetParent) return; const d = Math.min(2, devicePixelRatio || 1), w = cv.width = cv.clientWidth * d, h = cv.height = cv.clientHeight * d, x = cv.getContext('2d');
    const H = S.hist, X = i => i / (H.length - 1) * w, Y = v => h - 14 * d - Math.min(1, v / 140) * (h - 34 * d); x.strokeStyle = x.fillStyle = '#15130f';
    x.save(); x.beginPath(); x.moveTo(0, h - 14 * d); H.forEach((v, i) => x.lineTo(X(i), Y(v))); x.lineTo(w, h - 14 * d); x.clip(); x.lineWidth = d * .8; x.beginPath(); for (let i = -h; i < w; i += 5 * d) { x.moveTo(i, h); x.lineTo(i + h, 0); } x.stroke(); x.restore();
    x.lineWidth = 2 * d; x.beginPath(); H.forEach((v, i) => x[i ? 'lineTo' : 'moveTo'](X(i), Y(v))); x.stroke(); x.lineWidth = d; x.beginPath(); x.moveTo(0, h - 14 * d); x.lineTo(w, h - 14 * d); x.stroke();
    x.font = `${13 * d}px "Moru Myeongjo"`; x.fillText('최근 2분 내려받기 속도', 0, 14 * d); x.fillText('2분 전', 0, h - 1 * d); x.textAlign = 'right'; x.fillText('지금', w, h - 1 * d);
  }
  let raf; const relay = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { photos(); pencil(); }); };
  Theme.add(2, {
    name: '조간', fonts: ['400 16px "Moru Myeongjo"', '800 16px "Moru Myeongjo"', '900 16px "Moru Headline"'],
    enter() { $('.deco-queue').innerHTML = '<canvas></canvas>'; },
    leave() { io && io.disconnect(); cancelAnimationFrame(raf); $$('.pencil,.cover canvas').forEach(e => e.remove()); $('.deco-queue').innerHTML = ''; GAMES.forEach(g => { const c = cardOf(g.id); c.className = 'card'; c.style.gridColumn = c.style.gridRow = ''; $('.tab', cards[g.id]).style.gridRow = ''; }); },
    list() { layout(); photos(); pencil(); },
    select() { pencil(); $$('.d-cover canvas').forEach(c => c.remove()); relay(); },
    view() { if (libShown()) layout(); relay(); chart(); }, queue() { relay(); }, tick() { chart(); },
    fx(el) { el.innerHTML = '<div class="roller"></div>'; },
    /* 전환: 윤전기 롤러가 내려가면서 새 지면을 찍는다 */
    arrive(el) {
      const o = { duration: 1050, easing: 'cubic-bezier(.45,.05,.45,1)' };
      $('.roller', el).animate([{ transform: 'translateY(-23vh)' }, { transform: 'translateY(101vh)' }], { ...o, fill: 'both' });
      VT.a('new(root)', [{ clipPath: 'inset(0 0 111% 0)' }, { clipPath: 'inset(0 0 -13% 0)' }], o);
      VT.a('old(root)', [{ filter: 'grayscale(0)' }, { filter: 'grayscale(1)' }], o); VT.picked(900, 'ease-in-out');
    },
  });
})();
