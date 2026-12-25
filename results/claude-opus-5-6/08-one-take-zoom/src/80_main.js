// 조작: 휠/드래그/방향키로 앞뒤 이동, 손을 떼면 자동 재생으로 복귀. 스페이스는 일시정지, M은 소리.
(async () => {
  const $ = id => document.getElementById(id), q = new URLSearchParams(location.search), msg = $('load').firstElementChild, view = $('view'); let R;
  try { R = window.__R = new Renderer(view); await R.load(s => { msg.textContent = s; }); } catch (e) { msg.textContent = '화면을 만들지 못했어요. ' + e.message; window.__err = String(e.stack || e); return; }
  if (q.get('verify') === '1') { $('load').remove();['hud', 'sound', 'rail'].forEach(i => $(i).remove()); view.style.visibility = 'hidden'; try { await runVerify(R, $('verify')); } catch (e) { window.__verify = { done: true, checks: [{ name: '검사 실행', pass: false, measured: String(e.message), expected: '끝까지 실행' }] }; $('verify').textContent = '검사가 중단됐어요. ' + e.message; console.error(e); } return; }
  const tq = q.get('t'), frozen = tq !== null && tq.trim() !== '' && isFinite(+tq);
  let u = frozen ? mod(+tq, DUR) : 0, w = u, rate = frozen ? 0 : 1, pending = 0, paused = frozen, lastInput = -1e9, moved = -1e9, dirty = true, last = 0, quality = 1, slow = 0, seen = 0, snd = null, sndOn = false;
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2) * quality; R.resize(Math.round(innerWidth * d), Math.round(innerHeight * d)); dirty = true; };
  size(); addEventListener('resize', size); const now = () => performance.now(), wake = () => { moved = now(); };
  const push = s => { pending = clamp(pending + s, -12, 12); lastInput = now(); wake(); };
  addEventListener('wheel', e => { e.preventDefault(); push(clamp(e.deltaY * (e.deltaMode === 1 ? 24 : e.deltaMode === 2 ? 400 : 1), -240, 240) * .006); }, { passive: false });
  let dragY = null, held = false; view.addEventListener('pointerdown', e => { dragY = e.clientY; held = true; view.setPointerCapture(e.pointerId); lastInput = now(); wake(); }); view.addEventListener('pointermove', e => { wake(); if (dragY === null) return; push((dragY - e.clientY) * .022); dragY = e.clientY; }); for (const k of ['pointerup', 'pointercancel']) view.addEventListener(k, () => { dragY = null; held = false; lastInput = now(); });
  const btn = $('sound'), setSound = on => { if (on && !snd) { const C = window.AudioContext || window.webkitAudioContext; if (!C) { btn.textContent = '소리를 쓸 수 없어요'; return; } snd = window.__snd = new Sound(new C()); } sndOn = on; if (on) snd.ctx.resume(); btn.textContent = on ? '소리 끄기' : '소리 켜기'; btn.setAttribute('aria-pressed', on); };
  btn.addEventListener('click', () => { setSound(!sndOn); wake(); });
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key; if (k === 'ArrowDown' || k === 'ArrowRight' || k === 'PageDown') push(.8); else if (k === 'ArrowUp' || k === 'ArrowLeft' || k === 'PageUp') push(-.8); else if (k === ' ' && e.target !== btn) { paused = !paused; wake(); } else if (k === 'm' || k === 'M') { setSound(!sndOn); wake(); } else return; if (k !== 'm' && k !== 'M') e.preventDefault(); });
  document.addEventListener('visibilitychange', () => { last = 0; if (snd) document.hidden ? snd.ctx.suspend() : sndOn && snd.ctx.resume(); });
  view.addEventListener('webglcontextlost', e => { e.preventDefault(); location.reload(); });
  const place = $('place'), scale = $('scale'), bar = $('rail').firstElementChild; let shown = '';
  const hud = () => { const lam = R.cam.lam, p = placeAt(lam), n = (lam - LAMBDA0).toFixed(1); if (p + n !== shown) { shown = p + n; place.textContent = p; scale.innerHTML = `시작보다 10<sup>${n}</sup>배`; } bar.style.transform = `scaleX(${u / DUR})`; };
  const frame = t => {
    requestAnimationFrame(frame); const ms = last ? t - last : 16.7, dt = Math.min(ms, 100) / 1000; last = t;
    const steering = held || t - lastInput < 700 || Math.abs(pending) > .04, want = paused || steering ? 0 : 1; rate += (want - rate) * (1 - Math.exp(-dt * (want ? 1.6 : 7))); if (want === 0 && rate < .002) rate = 0;
    const s = pending * (1 - Math.exp(-dt * 7)); pending -= s; if (Math.abs(pending) < 1e-4) pending = 0;
    const du = s + dt * rate; u = mod(u + du, DUR); if (paused) w = frozen ? mod(w + s, DUR) : w; else w = mod(w + dt, DUR);
    if (snd) snd.update(zoomAt(u), sndOn && !paused);
    document.body.classList.toggle('idle', t - moved > 3200);
    if (paused && du === 0 && !dirty && R.cam) return; dirty = false; R.render(u, w); hud();
    // 느린 기기에서는 해상도를 단계적으로 낮춘다. 정지 화면에는 적용하지 않는다
    if (!paused && !document.hidden) { seen++; slow = slow * .95 + ms * .05; if (seen > 70 && slow > 27 && quality > .45) { quality *= .8; seen = 0; slow = 16; size(); } }
  };
  window.__state = () => ({ u, w, rate, paused, quality, pending }); R.render(u, w); hud(); wake(); $('load').remove(); window.__ready = true; requestAnimationFrame(frame);
})();
