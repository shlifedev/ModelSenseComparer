/* 계기판 장식: 바늘 계기 3개, 기록지, 모듈이 하나씩 켜지는 전환 */
(() => {
  const meter = (label, marks, ly = 52) => {
    const P = (r, a) => { const t = (a - 90) * Math.PI / 180; return `${(60 + r * Math.cos(t)).toFixed(1)} ${(66 + r * Math.sin(t)).toFixed(1)}`; };
    let s = `<path d="M${P(48, -48)}A48 48 0 0 1 ${P(48, 48)}" fill="none" stroke="#1a1c18" stroke-width="1.4"/><path d="M${P(45, 26)}A45 45 0 0 1 ${P(45, 48)}" fill="none" stroke="#c4281a" stroke-width="4"/>`;
    for (let i = 0; i <= 20; i++) { const a = -48 + i * 4.8; s += `<path d="M${P(48, a)}L${P(i % 5 ? 52 : 55, a)}" stroke="#1a1c18" stroke-width="${i % 5 ? .8 : 1.6}"/>`; }
    marks.forEach((m, i) => { const a = -48 + i * 96 / (marks.length - 1), t = (a - 90) * Math.PI / 180; s += `<text x="${60 + 37 * Math.cos(t)}" y="${69 + 37 * Math.sin(t)}" text-anchor="middle" font-size="7.4" fill="#1a1c18" font-weight="700">${m}</text>`; });
    return `<div class="meter"><svg viewBox="0 0 120 78">${s}<text x="60" y="${ly}" text-anchor="middle" font-size="8.4" font-weight="700" fill="#1a1c18">${label}</text><g class="needle"><path d="M60 66L59 16L60 12L61 16Z" fill="#c4281a" stroke="#c4281a" stroke-width=".8"/></g><path d="M34 78A26 20 0 0 1 86 78Z" fill="#23251f"/><circle cx="60" cy="68" r="3" fill="#8b897d"/></svg></div>`;
  };
  let cv, ctx, off = 0;
  function chart() {
    if (!cv || !cv.offsetParent) return;
    const d = Math.min(2, devicePixelRatio || 1), w = cv.width = cv.clientWidth * d, h = cv.height = cv.clientHeight * d;
    ctx.fillStyle = '#f6f3df'; ctx.fillRect(0, 0, w, h); const gx = 14 * d; ctx.lineWidth = d * .7;
    for (let x = w - (off * 3 * d) % gx; x > 0; x -= gx) { ctx.strokeStyle = '#a9cdb0'; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let i = 0; i <= 10; i++) { ctx.strokeStyle = i % 5 ? '#a9cdb0' : '#5f9a6c'; ctx.beginPath(); ctx.moveTo(0, h * i / 10); ctx.lineTo(w, h * i / 10); ctx.stroke(); }
    ctx.fillStyle = '#23301f'; ctx.font = `700 ${11 * d}px "Moru Plex"`; ctx.fillText('전체 속도 MB/s', 8 * d, 15 * d); ['140', '70', '0'].forEach((t, i) => ctx.fillText(t, w - 40 * d, Math.max(12 * d, h * i / 2 - 4 * d)));
    ctx.strokeStyle = '#c4281a'; ctx.lineWidth = 1.8 * d; ctx.lineJoin = 'round'; ctx.beginPath();
    const H = S.hist, step = 3 * d; let px = 0, py = 0;
    for (let i = 0; i < H.length; i++) { const x = w - 46 * d - i * step; if (x < 0) break; const y = h - Math.min(1, H[H.length - 1 - i] / 140) * h * .94 - 2 * d; if (!i) { px = x; py = y; ctx.moveTo(x, y); } else ctx.lineTo(x, y); }
    ctx.stroke(); ctx.fillStyle = '#23251f'; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 14 * d, py - 5 * d); ctx.lineTo(px + 14 * d, py + 5 * d); ctx.fill(); ctx.fillRect(px + 13 * d, py - 1.5 * d, w, 3 * d);
  }
  /* 계정을 바꿔도 고른 게임은 그대로라 select가 다시 불리지 않는다. 그래서 목록이 바뀔 때도 바늘을 맞춘다. */
  function aim() {
    const g = byId[S.sel], v = S.acct === 'full' ? [g.hours / 200, g.size / 80, g.ach[0] / g.ach[1]] : [0, 0, 0];
    requestAnimationFrame(() => requestAnimationFrame(() => $$('.deco-detail .needle').forEach((n, i) => n.style.setProperty('--a', (-48 + 96 * Math.min(1.05, v[i])) + 'deg'))));
  }
  Theme.add(1, {
    name: '계기판', fonts: ['500 16px "Moru Plex"', '700 16px "Moru Plex"', '400 16px "Moru Dot"', '400 16px "Moru Seg"'],
    enter() {
      $('.deco-detail').innerHTML = meter('시간', ['0', '50', '100', '150', '200']) + meter('GB', ['0', '20', '40', '60', '80']) + meter('업적 %', ['0', '25', '50', '75', '100']);
      $('.deco-queue').innerHTML = '<canvas></canvas>'; cv = $('.deco-queue canvas'); ctx = cv.getContext('2d');
      $$('.deco-empty').forEach(e => { e.innerHTML = meter('신호 없음', ['', '', '', '', '100'], 40); });
    },
    leave() { cv = null; $('.deco-detail').innerHTML = $('.deco-queue').innerHTML = ''; $$('.deco-empty').forEach(e => { e.innerHTML = ''; }); },
    select: aim,
    view() { chart(); }, tick() { off++; chart(); }, list() { chart(); aim(); },
    /* 전환: 화면이 꺼지고 모듈이 제멋대로 딸깍딸깍 들어온다 */
    arrive() {
      const cols = innerWidth < 700 ? 4 : 8, rows = innerWidth < 700 ? 8 : 5, W = innerWidth / cols, H = innerHeight / rows;
      const cells = Array.from({ length: cols * rows }, (_, i) => i).sort(() => Math.random() - .5), n = 12, fr = []; let d = 'M0 0h0v0z';
      fr.push({ clipPath: `path("${d}")`, easing: 'step-end', offset: 0 }, { clipPath: `path("${d}")`, easing: 'step-end', offset: .22 });
      for (let k = 0; k < n; k++) {
        cells.slice(Math.floor(k * cells.length / n), Math.floor((k + 1) * cells.length / n)).forEach(c => { d += `M${Math.floor(c % cols * W)} ${Math.floor(Math.floor(c / cols) * H)}h${Math.ceil(W) + 1}v${Math.ceil(H) + 1}h${-Math.ceil(W) - 1}z`; });
        fr.push({ clipPath: `path("${d}")`, easing: 'step-end', offset: .26 + .74 * (k + 1) / n });
      }
      VT.a('new(root)', fr, { duration: 1050 });
      VT.a('old(root)', [{ filter: 'brightness(1)', easing: 'step-end' }, { filter: 'brightness(.2) contrast(2)', easing: 'step-end', offset: .08 }, { filter: 'brightness(.75)', easing: 'step-end', offset: .13 }, { filter: 'brightness(.08) grayscale(1)', easing: 'step-end', offset: .2 }, { filter: 'brightness(.08) grayscale(1)' }], { duration: 1050 });
      VT.picked(1000, 'steps(7)');
    },
  });
})();
