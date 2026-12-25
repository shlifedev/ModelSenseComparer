/* 대화 판: 설정, 자투리 바구니, 말 조립 */
const Sheet = {
  open(html, name) { const s = $('#sheet'); Sheet.back = V.at; s.hidden = false; s.innerHTML = `<div class="dlg" role="dialog" aria-modal="true" aria-label="${name}"><h2>${name}<button class="btn" data-nav data-close>닫기</button></h2>${html}</div>`; $('[data-close]', s).onclick = Sheet.close; if (ringOn()) { const t = $$('[data-nav]', s)[1] || $('[data-nav]', s); Nav.go({ type: 'el', el: t }); } else $('[data-close]', s).focus({ preventScroll: true }); Sfx.play('back'); drawBar(); },
  close() { const s = $('#sheet'); if (s.hidden) return; s.hidden = true; s.innerHTML = ''; V.at = Sheet.back && Sheet.back.type !== 'el' ? Sheet.back : ringOn() ? Nav.home(V.mode === 'tall' ? V.pane : 'bag') : null; if (document.activeElement) document.activeElement.blur(); Act.setAt(V.at, { force: true, quiet: true }); drawBar(); },
  settings() {
    const seg = (k, opts) => `<div class="row" data-k="${k}">${opts.map(([v, t]) => `<button class="btn" data-nav data-v="${v}" aria-pressed="${String(V[k]) === String(v)}">${t}</button>`).join('')}</div>`;
    Sheet.open(`<h3>글자 크기</h3>${seg('text', [[0, '보통'], [1, '크게'], [2, '아주 크게']])}<h3>소리</h3>${seg('vol', [[0, '끄기'], [0.3, '작게'], [0.6, '보통'], [1, '크게']])}<h3>움직임</h3>${seg('calm', [[false, '전부 보기'], [true, '줄이기']])}<h3>패드 단추 모양</h3>${seg('padPref', [['auto', '자동'], ['xbox', 'A B X Y'], ['ps', '✕ ○ □ △'], ['nin', '닌텐도 배치']])}
      <h3>천 등급 읽는 법</h3><p>색 말고도 테두리 박음질 모양과 왼쪽 매듭 수로 알아볼 수 있어요.</p><div class="legend" style="margin-top:.4rem">${Object.keys(RARITY).map((r) => `<div>${swatch(r)}<b>${RARITY[r].name}</b><span>${RARITY[r].alias} 등급, ${RARITY[r].stitch}, ${RARITY[r].rank === 5 ? '이어진 고리' : '매듭 ' + RARITY[r].rank + '개'}</span></div>`).join('')}</div>
      <h3>그 밖에</h3><div class="row"><button class="btn" data-nav id="sDemo">시연 보기</button><button class="btn" data-nav id="sPad">패드 흉내 ${V.padEmu ? '끄기' : '켜기'}</button><button class="btn" data-nav id="sReset">처음 상태로</button></div>`, '설정');
    $$('#sheet [data-k] button').forEach((b) => { b.onclick = () => { const k = b.parentNode.dataset.k, v = b.dataset.v; V[k] = k === 'calm' ? v === 'true' : k === 'padPref' ? v : +v; $$('button', b.parentNode).forEach((x) => x.setAttribute('aria-pressed', x === b)); applyPrefs(); if (k === 'text') { layout(); drawGround(); render(); barSig = ''; } drawBar(); drawFocus(); Sfx.play('button'); save(); }; });
    $('#sDemo').onclick = () => { Sheet.close(); Demo.start(); }; $('#sPad').onclick = () => { Sheet.close(); Pad.emulate(!V.padEmu); };
    $('#sReset').onclick = (e) => { const b = e.currentTarget; if (!b._sure) { b._sure = 1; b.textContent = '한 번 더 누르면 처음으로 돌아가요'; return; } const v = { text: V.text }; S = buildWorld(); Hist.past = []; Hist.future = []; for (const el of els.values()) el.remove(); els.clear(); V.sel.clear(); V.subject = null; Sheet.back = null; save(); Sheet.close(); Act.refresh(); };
  },
  basket() {
    const ids = idsIn(S, 'trash').sort((a, b) => (S.loc[b].n || 0) - (S.loc[a].n || 0));
    Sheet.open(ids.length ? `<p>버린 물건은 여기 남아 있어요. 누르면 보따리로 돌아와요.</p><div class="scraps" style="margin-top:.7rem">${ids.map((id) => `<button data-nav data-id="${id}"><span class="a">${itemSVG(S, id, 0, { noSock: true })}</span><span>${ITEMS[id].name}</span></button>`).join('')}</div>${ids.length > 1 ? '<div class="row" style="margin-top:.8rem"><button class="btn" data-nav id="allBack">모두 되찾기</button></div>' : ''}` : '<p>비어 있어요. 물건을 여기로 끌어다 놓으면 버려지고, 언제든 되찾을 수 있어요.</p>', '자투리 바구니');
    $$('#sheet [data-id]').forEach((b) => { b.onclick = () => { Sheet.close(); Act.restore([b.dataset.id]); }; }); const a = $('#allBack'); if (a) a.onclick = () => { Sheet.close(); Act.restore(ids); };
  },
  words() {
    const pick = []; const draw = () => { $('#wSay').textContent = pick.length ? pick.join(' ') : '아래 말을 이어 붙여 보세요'; Act.search(pick.join(' ')); $('#q').value = pick.join(' '); $('#wN').textContent = V.hits ? `${V.hits.size}개 찾았어요` : ''; $$('#sheet [data-w]').forEach((b) => b.setAttribute('aria-pressed', pick.includes(b.dataset.w))); };
    Sheet.open(`<p style="font-weight:700;font-size:var(--f2)"><span id="wSay"></span> <span class="sub" id="wN"></span></p>${Object.keys(PHRASES).map((g) => `<h3>${g}</h3><div class="row">${PHRASES[g].map((w) => `<button class="btn" data-nav data-w="${w}" aria-pressed="false">${w}</button>`).join('')}</div>`).join('')}<div class="row" style="margin-top:.9rem"><button class="btn" data-nav id="wGo">보러 가기</button><button class="btn" data-nav id="wX">비우기</button></div>`, '말 조립');
    $$('#sheet [data-w]').forEach((b) => { b.onclick = () => { const w = b.dataset.w, i = pick.indexOf(w); if (i >= 0) pick.splice(i, 1); else if (PHRASES['얼마나'].includes(w)) { const old = pick.findIndex((x) => PHRASES['얼마나'].includes(x)); if (old >= 0) pick.splice(old, 1); let at = -1; pick.forEach((x, k) => { if (PHRASES['어떤 솜씨'].includes(x)) at = k; }); at >= 0 ? pick.splice(at + 1, 0, w) : pick.push(w); } else if (PHRASES['어떤 솜씨'].includes(w)) pick.unshift(w); else pick.push(w); draw(); Sfx.play('button'); }; });
    $('#wGo').onclick = () => { Sheet.close(); hitI = -1; nextHit(); }; $('#wX').onclick = () => { pick.length = 0; draw(); }; draw();
  },
};
function applyPrefs() { const calm = V.calm || matchMedia('(prefers-reduced-motion: reduce)').matches; Fx.setCalm(calm); document.documentElement.classList.toggle('calm', calm); Sfx.setVol(V.vol); if (V.padPref !== 'auto') V.padKind = V.padPref; }

/* 심사용 시연: 가짜 바늘 커서가 진짜 입력 길을 그대로 탄다 */
const Demo = {
  on: false, pad: false, run: 0,
  poke(e) { if (Demo.on && !(e && e.target && e.target.closest && e.target.closest('#demo'))) Demo.stop(); },
  async start() {
    const me = ++Demo.run; if (!V.demo && !V.nosave) Demo.keep = JSON.stringify(S); /* 하던 보따리는 시연이 끝나면 돌려준다 */ V.demo = true; Demo.on = true; Pointer.press = null; if (V.held) Act.cancel(); if (V.padEmu) { V.padEmu = false; $('#btnPad').setAttribute('aria-pressed', false); }
    S = buildWorld(); Hist.past = []; Hist.future = []; for (const el of els.values()) el.remove(); els.clear(); V.sel.clear(); V.subject = null; V.at = null; V.multi = false; V.pane = 'bag'; $('#q').value = ''; Act.search(''); V.dev = 'x'; setDev('mouse'); app.classList.add('demo'); relayout(); layout(); Act.refresh();
    const box = $('#demo'); box.hidden = false; const steps = Demo.steps();
    box.innerHTML = `<svg class="cur" viewBox="0 0 48 48"><path d="M3 3L15 8L40 38C43 42 40 45 36 42L8 15Z" fill="#fff" stroke="#17212d" stroke-width="2.6" stroke-linejoin="round"/><path d="M33 32L37.500 37" stroke="#17212d" stroke-width="3" stroke-linecap="round"/><path d="M36 35C46 30 44 20 47 14" fill="none" stroke="#b3263f" stroke-width="2.6"/></svg><div class="cap"><b></b><span></span><div class="dots">${steps.map(() => '<i></i>').join('')}</div><div class="row"></div></div>`;
    Demo.x = VW() / 2; Demo.y = VH() * 0.55; Demo.put();
    const alive = () => { if (Demo.run !== me) throw 'stop'; }; Demo.alive = alive;
    try { await Demo.w(700); for (let i = 0; i < steps.length; i++) { alive(); const [t, d, f] = steps[i]; $('.cap b', box).textContent = t; $('.cap span', box).textContent = d; $$('.dots i', box).forEach((e, k) => e.classList.toggle('on', k <= i)); box.dataset.step = i; Demo.lift(); await Demo.w(750); await f(); await Demo.w(900); }
      alive(); Demo.pad = false; Pad.draw(); $('.cur', box).style.display = 'none'; $('.cap b', box).textContent = '이제 직접 만져 보세요'; $('.cap span', box).textContent = '마우스, 키보드, 패드, 손가락 모두 돼요. P를 누르면 키보드가 패드가 돼요.'; $('.cap .row', box).innerHTML = '<button class="btn" id="dAgain">시연 다시 보기</button><button class="btn" id="dGo">직접 하기</button>'; box.dataset.step = 'end'; $('#dAgain').onclick = () => Demo.start(); $('#dGo').onclick = () => Demo.stop();
    } catch (e) { if (e !== 'stop') { console.error(e); Demo.stop(); } }
  },
  stop() { Demo.run++; Demo.on = false; Demo.pad = false; V.demo = false; emu.buttons.forEach((_, i) => { emu.buttons[i] = { pressed: false, value: 0 }; }); $('#demo').hidden = true; app.classList.remove('demo'); relayout(); Hold.stop(); if (V.held) Act.cancel(); Pointer.press = Pointer.lasso = null; V.lasso = false; $('#lasso').hidden = true; if (V.query) { $('#q').value = ''; Act.search(''); } Pad.draw(); if (Demo.keep) { S = JSON.parse(Demo.keep); Demo.keep = null; Hist.past = []; Hist.future = []; V.sel.clear(); V.subject = null; V.at = null; Act.refresh(); toast('하던 보따리로 돌아왔어요'); } else toast('여기서부터 직접 이어서 해 보세요'); },
  lift() { const c = $('#demo .cap'); c.style.maxHeight = ''; },
  async w(ms) { await wait(ms); Demo.alive(); },
  put() { const c = $('#demo .cur'); if (c) c.style.transform = `translate(${Demo.x}px,${Demo.y}px)`; },
  async to(x, y, ms) {
    const x0 = Demo.x, y0 = Demo.y, d = Math.hypot(x - x0, y - y0); ms = ms || clamp(d * 1.5 / Math.max(1, rem() / 16), 280, 900); const t0 = performance.now();
    for (;;) { await new Promise((r) => { const k = setTimeout(r, 40); requestAnimationFrame(() => { clearTimeout(k); r(); }); }); Demo.alive(); const t = clamp((performance.now() - t0) / ms, 0, 1), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; Demo.x = lerp(x0, x, e); Demo.y = lerp(y0, y, e) - Math.sin(t * Math.PI) * d * 0.05; Demo.put(); Pointer.move(Demo.x, Demo.y); if (t >= 1) return; }
  },
  async see(c) { if (V.mode !== 'tall') return; const p = paneOf(c); if (V.pane === p) return; const b = $(`.panes [data-pane=${p}]`).getBoundingClientRect(); if (V.held) { await Demo.to(mid(b).x, mid(b).y); await Demo.w(420); Act.pane(p, true); } else { await Demo.to(mid(b).x, mid(b).y); await Demo.click(() => Act.pane(p)); } await Demo.w(250); },
  async click(f) { $('#demo .cur').classList.add('down'); await Demo.w(110); f && f(); $('#demo .cur').classList.remove('down'); await Demo.w(120); },
  async over(id) { await Demo.see(S.loc[id].c); const e = els.get(id); if (e.scrollIntoViewIfNeeded) e.scrollIntoViewIfNeeded(); const m = mid(e.getBoundingClientRect()); await Demo.to(m.x, m.y); },
  down(o) { $('#demo .cur').classList.add('down'); Pointer.down(Demo.x, Demo.y, { button: 0, ...o }); }, up() { $('#demo .cur').classList.remove('down'); Pointer.up(Demo.x, Demo.y); },
  async cell(c, x, y) { const h = V.held, g = gridEl(c).getBoundingClientRect(); await Demo.to(g.left + (x + h.gx) * V.c, g.top + (y + h.gy) * V.c); },
  async btn(sel) { const b = $(sel); if (!b) return; const m = mid(b.getBoundingClientRect()); await Demo.to(m.x, m.y); await Demo.click(() => b.click()); },
  async tap(i, ms = 90) { emu.buttons[i] = { pressed: true, value: 1 }; Pad.draw(); await Demo.w(ms); emu.buttons[i] = { pressed: false, value: 0 }; Pad.draw(); await Demo.w(210); },
  /* 진짜 포커스 규칙 그대로 길을 찾아, 방향 단추로 걸어간다 */
  async walk(id) {
    const a = V.at, c = a.c, z = gridSize(c), hit = (x, y) => itemAt({ type: 'grid', c, x, y }), seen = new Set([a.x + ',' + a.y]), q = [{ x: a.x, y: a.y, p: [] }];
    while (q.length) {
      const n = q.shift(), cur = hit(n.x, n.y); if (cur === id) { for (const k of n.p) await Demo.tap(k, 60); return; }
      const l = cur && S.loc[cur], [w, h] = cur ? dims(cur, l.r) : [1, 1], bx = cur ? l.x : n.x, by = cur ? l.y : n.y;
      for (const [k, x, y] of [[12, n.x, by - 1], [13, n.x, by + h], [14, bx - 1, n.y], [15, bx + w, n.y]]) { if (x < 0 || y < 0 || x >= z.cols || y >= z.rows || seen.has(x + ',' + y)) continue; seen.add(x + ',' + y); q.push({ x, y, p: [...n.p, k] }); }
    }
  },
  steps() {
    const D = Demo, freeSpot = (id) => { const h = V.held, g = occOf(S, 'bag', new Set(h.ids)), o = h.from[id]; let b = null; for (let y = 0; y + h.H <= 8; y++) for (let x = 0; x + h.W <= 10; x++) if (isFree(g, x, y, h.W, h.H)) { const d = Math.hypot(x - o.x, y - o.y); if (d > 1.5 && (!b || d < b.d)) b = { x, y, d }; } return b || o; };
    return [
      ['집어서 옮겨요', '놓일 자리가 초록 테두리로 먼저 보이고, 온 길은 실로 남아요.', async () => { await D.over('b_dagger'); await D.w(500); D.down(); await D.w(120); await D.to(D.x + V.c, D.y - V.c * 0.4); const p = freeSpot('b_dagger'); await D.cell('bag', p.x, p.y); await D.w(500); D.up(); }],
      ['든 채로 돌려요', 'R, 마우스 휠, 오른쪽 단추, 두 번째 손가락 모두 돼요.', async () => { await D.over('b_sword'); D.down(); await D.to(D.x + V.c * 0.8, D.y); await D.w(300); Act.rotate(); await D.w(500); const p = freeSpot('b_sword'); await D.cell('bag', p.x, p.y); await D.w(350); D.up(); }],
      ['겹치면 바꿔요', '밀려날 물건이 어디로 갈지 점선으로 미리 보여 줘요.', async () => { await D.over('b_ring'); D.down(); await D.to(D.x + V.c * 0.6, D.y - V.c * 0.3); const l = S.loc.b_ringF; await D.cell('bag', l.x, l.y); await D.w(1100); D.up(); }],
      ['여러 개를 한꺼번에', '빈칸에서 끌어 둘러싸면 모이고, 하나를 끌면 다 따라와요.', async () => { const four = ['g_ruby', 'g_pearl', 'g_jade']; for (const id of four) { await D.over(id); D.down({ ctrl: true }); await D.w(70); D.up(); await D.w(120); } D.down(); await D.to(D.x + V.c * 0.7, D.y + V.c * 0.5); await D.see(stashId()); await D.w(300); const o = occOf(S, stashId()), h = V.held; let p = nearestFree(o, 'g_ruby', 0, null) || { x: 0, y: 0 }; await D.cell(stashId(), p.x, p.y); await D.w(700); D.up(); }],
      ['끼기 전에 결론부터', '반지는 두 칸을 모두 따져서 어느 쪽과 바꿀지도 말해 줘요.', async () => { await D.see('bag'); await D.over('b_ring'); await D.w(2600); await D.btn('[data-side=ringL]'); await D.w(1800); await D.btn('[data-side=ringR]'); await D.w(900); }],
      ['까다로운 비교도 정확하게', '양손 무기는 방패를 내려놓는 손해까지, 장갑은 한벌 효과가 풀리는 것까지 셈해요.', async () => { await D.over('b_great'); await D.w(2600); await D.over('b_gloves'); await D.w(2600); }],
      ['말하듯 찾아요', '화염 저항 20 이상 반지', async () => { await D.btn('.find'); $('#q').blur(); for (const ch of '화염 저항 20 이상 반지') { $('#q').value += ch; Act.search($('#q').value); await D.w(75); } await D.w(900); await D.btn('#hNext'); await D.w(1300); $('#q').value = ''; Act.search(''); }],
      ['가지런히', '저마다 실을 끌고 가서, 어디로 갔는지 눈으로 따라갈 수 있어요.', async () => { await D.see('bag'); await D.btn('[data-sort=bag]'); await D.w(1900); }],
      ['버려도 되찾아요', '되돌리기로 바로 돌아오고, 바구니에서 꺼낼 수도 있어요.', async () => { const id = 'b_helm'; await D.over(id); await D.w(250); await D.click(() => Act.discard([id])); await D.w(900); await D.btn('#btnUndo'); await D.w(700); }],
      ['패드로 바꿔 쥐어요', '누르는 순간 아래 안내가 바뀌고, 포커스는 보이는 배치대로 움직여요.', async () => { await D.see('bag'); $('#demo .cur').style.opacity = 0; D.pad = true; Pad.draw(); await D.w(400); await D.tap(5); await D.tap(4); for (const k of [15, 13, 15, 13, 14]) { await D.tap(k); await D.w(90); } await D.w(300); await D.walk('set_dew_boots'); await D.w(1500); await D.tap(0); await D.w(300); await D.tap(4); await D.w(1300); await D.tap(0); await D.w(900); }],
      ['꾹 누르면 실로 풀려요', '테두리 박음질이 한 땀씩 뜯기고 실이 돼요. 떼면 멈춰요.', async () => { await D.tap(5); await D.walk('b_axe'); await D.w(400); await D.tap(2, 1350); await D.w(900); }],
    ];
  },
};
