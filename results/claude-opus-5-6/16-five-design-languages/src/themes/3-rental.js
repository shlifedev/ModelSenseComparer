/* 대여점 장식: 돌아가는 상자, 테이프 릴, 문이 열리는 전환 */
(() => {
  const reel = (cx, cls, r) => `<circle cx="${cx}" cy="50" r="${r.toFixed(1)}" fill="#5a3b22"/><circle cx="${cx}" cy="50" r="${(r * .82).toFixed(1)}" fill="none" stroke="#6d4a2c" stroke-width="1"/><g class="reel ${cls}"><circle cx="${cx}" cy="50" r="13" fill="#f7ecd2"/>${[0, 60, 120, 180, 240, 300].map(a => `<rect x="${cx - 1.8}" y="38.5" width="3.6" height="6" fill="#1d1a18" transform="rotate(${a} ${cx} 50)"/>`).join('')}<circle cx="${cx}" cy="50" r="4.6" fill="#1d1a18"/></g>`;
  function tape(j) {
    const p = j.p / 100, R = q => Math.sqrt(17 * 17 + q * (44 * 44 - 17 * 17)), a = R(1 - p), b = R(p), y = 95;
    return `<svg viewBox="0 0 340 104" preserveAspectRatio="xMidYMid meet"><rect x="2" y="1" width="336" height="102" rx="8" fill="#0f0d0b"/><clipPath id="tw"><rect x="10" y="5" width="320" height="94" rx="4"/></clipPath><g clip-path="url(#tw)">
      <path d="M${92 - a} 50Q${92 - a} ${y} 60 ${y}H280Q${248 + b} ${y} ${248 + b} 50" fill="none" stroke="#5a3b22" stroke-width="2.4"/>${reel(92, 'a', a)}${reel(248, 'b', b)}</g><path d="M14 8L120 8L60 98L14 98Z" fill="#fff" opacity=".07"/>
      ${j.s === 'error' ? '<path d="M150 98C120 60 190 70 160 40S210 30 176 14S140 60 204 74S150 88 190 99" fill="none" stroke="#8a5c36" stroke-width="5"/><path d="M150 98C120 60 190 70 160 40S210 30 176 14S140 60 204 74S150 88 190 99" fill="none" stroke="#c98f5c" stroke-width="1.4"/>' : ''}</svg>`;
  }
  const paint = () => S.queue.forEach(j => { const d = $(`[data-job="${j.id}"] .deco-job`); if (d) d.innerHTML = tape(j); });
  /* 받는 동안에는 릴 굵기만 바꾼다. 다시 그리면 회전이 끊긴다 */
  function grow() { S.queue.forEach(j => { const d = $(`[data-job="${j.id}"] .deco-job svg`); if (!d) return; const p = j.p / 100, R = q => Math.sqrt(289 + q * 1647), a = R(1 - p), b = R(p), c = $$('g[clip-path] > circle', d); [[0, a], [1, a * .82], [2, b], [3, b * .82]].forEach(([i, r]) => c[i] && c[i].setAttribute('r', r.toFixed(1))); $('g[clip-path] > path', d).setAttribute('d', `M${92 - a} 50Q${92 - a} 95 60 95H280Q${248 + b} 95 ${248 + b} 50`); }); }
  function shelf() {
    const w = listEl.clientWidth; if (!w) return;
    S.shown.forEach((id, i) => { cards[id].classList.toggle('out', S.shown.length > 8 ? i % 9 === 3 : S.shown.length < 4); cards[id].style.setProperty('--len', Math.max(5, byId[id].name.length)); });
    const wrap = listEl.getBoundingClientRect(), cw = parseFloat(getComputedStyle(listEl).getPropertyValue('--px')) || $('.game', listEl)?.offsetHeight * .7 || 200;
    S.shown.forEach(id => { const li = cards[id]; li.classList.toggle('flip', li.offsetLeft + li.offsetWidth + cw > wrap.width + 10 && li.offsetLeft > cw * .8); });
  }
  /* 손에 든 상자: 끌면 돌고, 놓으면 용수철처럼 돌아온다 */
  let ry = -24, rx = 4, vy = 0, vx = 0, ty = -24, tx = 4, raf = 0, drag = null, box;
  function loop() {
    if (!drag) { vy += (ty - ry) * .045; vx += (tx - rx) * .045; vy *= .88; vx *= .88; ry += vy; rx += vx; }
    box.style.setProperty('--ry', ry.toFixed(2) + 'deg'); box.style.setProperty('--rx', rx.toFixed(2) + 'deg');
    raf = drag || Math.abs(vy) + Math.abs(vx) + Math.abs(ty - ry) > .02 ? requestAnimationFrame(loop) : 0;
  }
  const wake = () => { if (!raf && box) { if (calm()) { ry = ty; rx = tx; } raf = requestAnimationFrame(loop); } };
  const down = e => { drag = { x: e.clientX, y: e.clientY, ry, rx }; box.setPointerCapture(e.pointerId); wake(); };
  const move = e => { if (drag) { const n = drag.ry + (e.clientX - drag.x) * .6; vy = n - ry; ry = n; rx = Math.max(-30, Math.min(30, drag.rx - (e.clientY - drag.y) * .25)); } else if (e.pointerType === 'mouse') { const r = box.getBoundingClientRect(); ty = -24 + ((e.clientX - r.left) / r.width - .5) * 34; tx = 4 - ((e.clientY - r.top) / r.height - .5) * 16; wake(); } };
  const up = () => { if (drag) { drag = null; ty = -24; tx = 4; ry = ((ry + 180) % 360 + 360) % 360 - 180; wake(); } };
  const out = () => { if (!drag) { ty = -24; tx = 4; wake(); } };
  const EV = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up, pointerleave: out };
  const shelfEmpty = `<svg viewBox="0 0 300 150"><path d="M30 150L52 24L74 28L56 150Z" fill="#c9713f"/><path d="M52 24L74 28L73 38L50 33Z" fill="#f7ecd2"/><path d="M188 150V104H262V150Z" fill="#35302c"/><rect x="198" y="112" width="54" height="12" fill="#f7ecd2"/><circle cx="212" cy="136" r="7" fill="#f7ecd2"/><circle cx="238" cy="136" r="7" fill="#f7ecd2"/><path d="M112 150Q104 118 132 116Q126 96 146 92L150 80L158 92Q172 96 166 116Q176 130 168 150Z" fill="#e8c27a"/><circle cx="141" cy="105" r="2.4" fill="#231509"/><circle cx="154" cy="105" r="2.4" fill="#231509"/><path d="M144 112Q148 116 152 112" stroke="#231509" stroke-width="2" fill="none"/></svg>`;
  Theme.add(3, {
    name: '대여점', fonts: ['400 16px "Moru Sign"', '400 16px "Moru Pen"', '400 16px "Moru Shop"'],
    enter() { box = $('.box'); const s = document.createElement('span'); s.className = 'side'; box.append(s); Object.entries(EV).forEach(([k, f]) => box.addEventListener(k, f)); $$('.deco-empty').forEach(e => { e.innerHTML = shelfEmpty; }); wake(); },
    leave() { cancelAnimationFrame(raf); raf = 0; $$('.side', box).forEach(e => e.remove()); Object.entries(EV).forEach(([k, f]) => box.removeEventListener(k, f)); box.removeAttribute('data-name'); $$('.deco-job,.deco-empty').forEach(e => { e.innerHTML = ''; }); GAMES.forEach(g => cards[g.id].classList.remove('out', 'flip')); },
    list() { shelf(); },
    select(id, from) { box.dataset.name = byId[id].name; if (id !== from && S.view === 'detail' && !calm()) { ry = ((ry % 360) + 360) % 360 - 360 - 24; vy = 14; wake(); } },
    view(v, was) { if (libShown()) shelf(); if (v === 'detail' && was !== 'detail' && !calm()) { ry = -96; vy = 0; wake(); } }, queue() { paint(); }, tick() { grow(); },
    /* 전환: 앞 화면이 가게 문처럼 열리고 안쪽 형광등이 켜진다 */
    arrive() {
      const sp = 'cubic-bezier(.5,0,.2,1)';
      VT.a('old(root)', [{ transform: 'perspective(1600px) rotateY(0)', transformOrigin: '0 50%', filter: 'brightness(1)', zIndex: 2 }, { transform: 'perspective(1600px) rotateY(9deg)', transformOrigin: '0 50%', filter: 'brightness(.9)', offset: .16, zIndex: 2 }, { transform: 'perspective(1600px) rotateY(-108deg)', transformOrigin: '0 50%', filter: 'brightness(.25)', zIndex: 2 }], { duration: 1150, easing: sp });
      VT.a('new(root)', [{ filter: 'brightness(.12)' }, { filter: 'brightness(.12)', offset: .42, easing: 'step-end' }, { filter: 'brightness(1.35)', offset: .48, easing: 'step-end' }, { filter: 'brightness(.3)', offset: .54, easing: 'step-end' }, { filter: 'brightness(1.2)', offset: .7 }, { filter: 'brightness(1)' }], { duration: 1250 });
      VT.picked(1150, 'cubic-bezier(.3,1.4,.5,1)');
    },
  });
})();
