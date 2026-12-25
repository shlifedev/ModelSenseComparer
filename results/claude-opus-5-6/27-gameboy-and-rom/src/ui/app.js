// 화면을 하나로 엮는다
(function (root) {
  'use strict';
  const GB = root.GB, UI = root.UI, { $, el } = UI;
  const q = new URLSearchParams(location.search), mode = q.has('verify') ? 'verify' : q.has('demo') ? 'demo' : 'play';
  document.querySelector(`[data-mode=${mode}]`).setAttribute('aria-current', 'page');
  if (mode === 'verify') { UI.runVerify(); return; }

  const app = (root.app = {});
  app.sound = new UI.Sound(); app.paletteName = UI.store.get('palette') || 'moss';
  if (!UI.palettes[app.paletteName]) app.paletteName = 'moss';
  app.lut = UI.lut(app.paletteName);

  // ---- 첫 입력에서 소리를 켠다(브라우저가 그 전에는 막는다)
  let woke = false;
  const wake = () => { if (woke) return; woke = true; $('begin').hidden = true; app.sound.start().catch(() => UI.toast('소리를 켜지 못했어요')); };
  addEventListener('pointerdown', wake, { once: true });
  app.input = new UI.Input({ onFirst: wake, onPadConnect: (p) => UI.toast(`게임패드 연결: ${p.id.slice(0, 28)}`) });

  app.s = new UI.Session({
    sound: app.sound, persist: mode === 'play', tape: null,
    onStop: (why) => {
      if (why === '끝') { UI.toast('데모가 끝났어요'); setPauseUi(); return; }
      setPauseUi(); $('dbgWhy').textContent = `${why}에서 멈췄어요`; showTab('debug'); app.draw(); app.dbg.anchor = null; app.dbg.update(true);
    },
    onFrame: () => app.view.note(),
  });

  // ---- ROM 고르기
  function use(rom, opt) {
    try { app.s.load(rom, opt); } catch (e) { UI.toast(e.message); return false; }
    app.s.main = opt.main || null; app.dbg.rebuild(); app.setPaused(false); slots(); return true;
  }
  const builtin = (k) => use(UI.data.roms[k], { name: k, symText: UI.data.syms[k], main: UI.data.mains[k], key: k === 'game' ? 'multtae' : undefined });
  app.runBuilt = (k, r) => {
    if (!use(r.rom, { name: 'asm:' + k, symText: r.sym, lines: r.lines })) return;
    const o = [...$('rom').options].find((x) => x.value === 'asm') || $('rom').appendChild(el('option', { value: 'asm' }));
    o.textContent = `방금 빌드: ${UI.names[k]}`; $('rom').value = 'asm'; app.built = [k, r]; UI.toast('빌드한 ROM을 돌려요');
  };
  $('rom').append(...Object.keys(UI.data.roms).map((k) => el('option', { value: k, textContent: UI.names[k] })));
  $('rom').onchange = () => { const v = $('rom').value; if (v === 'asm') app.runBuilt(...app.built); else if (v === 'file') use(app.opened.rom, { name: app.opened.name }); else builtin(v); $('rom').blur(); };
  const openFile = async (f) => {
    const rom = new Uint8Array(await f.arrayBuffer()); if (!use(rom, { name: f.name })) return;
    app.opened = { rom, name: f.name }; const o = [...$('rom').options].find((x) => x.value === 'file') || $('rom').appendChild(el('option', { value: 'file' })); o.textContent = f.name; $('rom').value = 'file';
  };
  $('open').onclick = () => $('file').click();
  $('file').onchange = () => { if ($('file').files[0]) openFile($('file').files[0]); $('file').value = ''; };
  addEventListener('dragover', (e) => e.preventDefault());
  addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer.files[0]) openFile(e.dataTransfer.files[0]); });

  // ---- 화면
  const cv = $('screen');
  app.draw = () => UI.paint(cv, app.s.m.ppu.front, app.lut);
  const fit = () => { // 도트가 고르게 보이도록 기기 픽셀의 정수배로만 키운다
    const w = $('screenbox').clientWidth - 14, d = devicePixelRatio || 1; cv.style.width = Math.max(1, Math.min(Math.floor(w * d / 160), Math.floor(480 * d / 160))) * 160 / d + 'px';
  };
  new ResizeObserver(fit).observe($('screenbox')); fit();
  $('palette').value = app.paletteName;
  $('palette').onchange = () => { app.paletteName = $('palette').value; app.lut = UI.lut(app.paletteName); UI.store.set('palette', app.paletteName); app.draw(); slots(); };

  // ---- 재생 단추
  function setPauseUi() { $('pause').textContent = app.s.paused ? '계속' : '멈춤'; app.dbg?.update(true); }
  app.setPaused = (v) => { app.s.paused = v; if (v) app.sound.flush?.(); else { $('dbgWhy').textContent = '멈추면 지금 자리를 보여 줘요'; app.dbg.anchor = null; } setPauseUi(); };
  $('pause').onclick = () => app.setPaused(!app.s.paused);
  $('reset').onclick = () => { const s = app.s; s.load(s.rom, { name: s.name, symText: '', lines: s.lines, key: s.key, keep: 1 }); s.syms = app.symCache; if (app.demo) app.demo(); app.setPaused(false); };
  const setSpeed = (v) => { app.s.speed = v; app.s.m.apu.muted = v > 2 ? [true, true, true, true] : app.s.muted; app.s.m.apu.dirty = 1; app.sound.flush?.(); };
  $('fast').onclick = () => { const on = app.s.speed === 1; setSpeed(on ? 2 : 1); $('fast').setAttribute('aria-pressed', on); };
  const rw = $('rewind');
  rw.onpointerdown = (e) => { rw.setPointerCapture(e.pointerId); app.s.holdRewind = true; }; rw.onpointerup = rw.onpointercancel = () => { app.s.holdRewind = false; };
  rw.onkeydown = (e) => { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); app.s.holdRewind = true; } }; rw.onkeyup = rw.onblur = () => { app.s.holdRewind = false; };
  const scrub = $('scrub');
  scrub.oninput = () => { if (!app.s.paused) app.setPaused(true); app.s.seek(+scrub.value); app.draw(); app.dbg.update(true); };
  $('volume').oninput = () => { app.sound.setVolume($('volume').value / 100); UI.store.set('volume', $('volume').value); };
  $('volume').value = UI.store.get('volume') ?? 60; app.sound.setVolume($('volume').value / 100);

  // ---- 상태 저장 칸
  function slots() {
    $('slots').replaceChildren(...[0, 1, 2, 3].map((i) => {
      const v = app.s.readSlot(i), c = el('canvas', { width: 160, height: 144 });
      if (v) { try { const m = new GB.Machine(app.s.rom); m.loadState(UI.fromB64(v.s)); UI.paint(c, m.ppu.front, app.lut); } catch { /* 형식이 바뀐 옛 저장 */ } }
      const t = v ? new Date(v.t).toLocaleString('ko', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) : '빈 칸';
      return el('div', { className: 'slot' }, c, el('span', { textContent: t }), el('div', {},
        el('button', { textContent: '저장', ariaLabel: `${i + 1}번 칸에 저장`, onclick: () => { UI.toast(app.s.saveSlot(i) ? `${i + 1}번 칸에 저장했어요` : '브라우저 저장소가 막혀 있어 저장하지 못했어요'); slots(); } }),
        el('button', { textContent: '열기', ariaLabel: `${i + 1}번 칸 불러오기`, disabled: !v, onclick: () => { try { app.s.loadSlot(i); app.draw(); app.dbg.update(true); UI.toast(`${i + 1}번 칸을 불러왔어요`); } catch (e) { UI.toast(e.message); } } })));
    }));
  }

  // ---- 탭
  let tab = 'debug';
  function showTab(t) { tab = t; for (const b of document.querySelectorAll('[data-tab]')) { const on = b.dataset.tab === t; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $('tab-' + b.dataset.tab).hidden = !on; } refresh(true); }
  app.showTab = showTab;
  const tabs = [...document.querySelectorAll('[data-tab]')];
  tabs.forEach((b, i) => { b.onclick = () => showTab(b.dataset.tab); b.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); const n = tabs[(i + d + tabs.length) % tabs.length]; showTab(n.dataset.tab); n.focus(); } }; });
  const refresh = (force) => { if (!app.s.m) return; if (tab === 'debug') app.dbg.update(force); else if (tab === 'tiles') app.view.tiles(); else if (tab === 'raster') app.view.raster(); else if (tab === 'sound') app.view.sound(); };

  app.view = new UI.Viewers(app); app.dbg = new UI.Debugger(app); app.asm = new UI.AsmPanel(app);
  const load0 = app.s.load.bind(app.s);
  app.s.load = (rom, o) => { load0(rom, o); if (!o.keep) app.symCache = app.s.syms; };

  // ---- 데모: 녹화한 입력을 전원 켜기부터 재생한다
  if (mode === 'demo') {
    $('demoBar').hidden = false; $('rom').disabled = $('open').disabled = true; $('fast').hidden = true;
    app.s.tape = GB.unpackTape(UI.data.demo.keys);
    const labels = [['←', 2], ['→', 1], ['↑', 4], ['↓', 8], ['A', 16], ['B', 32], ['START', 128]], bs = labels.map(([t]) => el('b', { textContent: t })); $('demoKeys').append(...bs);
    const mmss = (f) => { const s = Math.floor(f * UI.FRAME_MS / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
    app.demoUi = () => { const k = app.s.tape[app.s.at - 1] || 0; bs.forEach((b, i) => b.classList.toggle('on', !!(k & labels[i][1]))); $('demoInfo').textContent = `${mmss(app.s.at)} / ${mmss(app.s.tape.length)}`; };
    app.demo = () => { app.s.at = 0; };
    for (const b of $('demoSpeed').children) b.onclick = () => { setSpeed(+b.dataset.s); for (const o of $('demoSpeed').children) o.setAttribute('aria-pressed', o === b); };
    $('demoAgain').onclick = () => $('reset').click();
  }

  builtin('game'); $('rom').value = 'game';
  if (mode === 'play') $('begin').hidden = false;
  $('begin').onclick = wake;
  showTab(mode === 'demo' ? 'raster' : 'tiles');

  // ---- 실행 루프
  let last = performance.now(), slow = 0;
  function loop(now) {
    const dt = now - last; last = now;
    app.input.pollPad(); if (app.input.pad) wake();
    app.s.tick(dt, app.input); app.draw();
    if (document.activeElement !== scrub || !app.s.paused) { scrub.max = Math.max(0, app.s.ring.length - 1); scrub.value = app.s.view < 0 ? scrub.max : app.s.view; }
    $('scrubOut').textContent = app.s.back > 0.01 ? `${app.s.back.toFixed(1)}초 전` : '지금';
    app.demoUi?.();
    if (now - slow > 100) { slow = now; if (!app.s.paused) refresh(false); }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  addEventListener('pagehide', () => app.s.flushBattery());
  document.addEventListener('visibilitychange', () => { if (document.hidden) app.s.flushBattery(); last = performance.now(); });
})(globalThis);
