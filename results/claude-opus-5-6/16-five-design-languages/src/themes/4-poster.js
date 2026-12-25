/* 포스터 장식: 글자를 띠 폭에 맞춰 늘이고 줄이는 일, 판이 엇갈려 들어오는 전환 */
(() => {
  function fit() {
    const W = listEl.clientWidth; if (!W) return;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), small = innerWidth <= 760, bh = parseFloat(getComputedStyle($('.card .name', listEl) || listEl).height) || 70;
    const left = (small ? 2.8 : 4.6) * rem, m = S.shown.map(id => { const n = $('.name', cards[id]); return [cards[id], n.offsetWidth]; });
    const free = W - left - (small ? .8 : 9.4) * rem, freeSel = W - left - bh * (small ? 2 : 2.7 * .75) - (small ? .5 : 1.6) * rem;
    m.forEach(([li, w]) => { li.style.setProperty('--sx', Math.min(2.5, free / w).toFixed(3)); li.style.setProperty('--ssx', Math.min(3.4, freeSel / w).toFixed(3)); });
  }
  /* 상세 제목은 낱말마다 한 줄씩, 줄마다 폭을 꽉 채운다 */
  function stack() {
    const h = $('#dName'); if (S.acct !== 'full') return;
    const t = byId[S.sel].name; if (!$('.w', h) || h.textContent !== t) h.innerHTML = t.split(' ').map((w, i, a) => `<span class="w" style="--i:${i}">${esc(w)}${i < a.length - 1 ? ' ' : ''}</span>`).join('');
    const W = h.clientWidth; if (!W) return; $$('.w', h).forEach(s => s.style.setProperty('--sx', Math.min(2, W / s.offsetWidth).toFixed(3)));
  }
  let bars = 0;
  Theme.add(4, {
    name: '포스터', fonts: ['400 16px "Moru Poster"', '400 16px "Moru Mono"', '700 16px "Moru Mono"'],
    enter() { },
    leave() { const h = $('#dName'); h.textContent = h.textContent; GAMES.forEach(g => { ['--sx', '--ssx'].forEach(p => cards[g.id].style.removeProperty(p)); }); },
    list() { fit(); stack(); },
    select(id, from) { stack(); if (id !== from && libShown() && cards[id].isConnected) setTimeout(() => { if (S.theme === 4 && S.sel === id && S.view === 'library') { const r = cardOf(id).getBoundingClientRect(); if (r.bottom > innerHeight || r.top < 0) cardOf(id).scrollIntoView({ block: 'nearest' }); } }, 180); },
    view() { fit(); stack(); },
    fx(el) { bars = innerWidth < 700 ? 9 : 7; el.innerHTML = Array.from({ length: bars }, (_, i) => `<i class="slab" style="top:${i * 100 / bars}%;height:${100 / bars + .3}%;background:${['#ff5a26', '#111', '#f1ebde'][i % 3]}"></i>`).join(''); },
    /* 전환: 두꺼운 색지가 줄마다 좌우로 엇갈려 지나가고, 지나간 자리에 새 판이 남는다 */
    arrive(el) {
      const D = 900, one = 460, gap = (D - one) / (bars - 1), H = innerHeight / bars, W = innerWidth, order = [...Array(bars).keys()].sort((a, b) => (a * 5) % bars - (b * 5) % bars), at = i => order.indexOf(i) * gap;
      $$('.slab', el).forEach((b, i) => { const s = i % 2 ? 1 : -1; b.animate([{ transform: `translateX(${s * 101}%)` }, { transform: 'translateX(0)', offset: .45 }, { transform: 'translateX(0)', offset: .55 }, { transform: `translateX(${-s * 101}%)` }], { duration: one, delay: at(i), fill: 'both', easing: 'cubic-bezier(.3,0,.2,1)' }); });
      const fr = [], N = 40; for (let k = 0; k <= N; k++) { const t = k / N * D; let d = 'M0 0h0v0z'; for (let i = 0; i < bars; i++) if (t >= at(i) + one / 2) d += `M0 ${Math.floor(i * H)}h${W}v${Math.ceil(H) + 1}h${-W}z`; fr.push({ clipPath: `path("${d}")`, easing: 'step-end' }); }
      VT.a('new(root)', fr, { duration: D }); VT.a('old(root)', [{ opacity: 1 }, { opacity: 1 }], { duration: D }); VT.picked(420, 'cubic-bezier(.2,0,0,1)');
    },
  });
})();
