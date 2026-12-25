import { Engine } from './gl/engine.js';
import { Audio, cuesFor } from './audio.js';
import { Director, CUT_DUR } from './core/director.js';
import { RULES, makePlan, newPity, odds } from './core/gacha.js';
import { randomSeed } from './core/rng.js';
import { BY_ID, POOL, ROSTER } from './core/roster.js';
import { runVerify } from './core/verify.js';
import { bake } from './art/kit.js';
import { CHARS } from './art/index.js';
import { PAPER } from './art/props.js';
import { charJobs, clamp, prop, relief } from './scene/common.js';
import { InkMask, PY, TRAY, drawPage, drawRitual, gradeHint, viewOf } from './scene/ritual.js';
import { CUTS, CUT_ASSETS, cutTexts } from './scene/cuts.js';

const $ = (s) => document.querySelector(s);
const Q = new URLSearchParams(location.search);
const FORCES = ['3', '4', '5', '5fake', 'ten'];
const force = FORCES.includes(Q.get('force')) ? Q.get('force') : null;
const demo = Q.get('demo') === '1';
const seedQ = Q.has('seed') ? Number(Q.get('seed')) >>> 0 : null;

/* ---------- 저장 ---------- */
const KEY = 'mukbi.v1';
const store = (() => {
  const s = { pity: newPity(), owned: [], total: 0 };
  try { const j = JSON.parse(localStorage.getItem(KEY)); if (j && Number.isInteger(j.pity?.since5) && Number.isInteger(j.pity?.since4) && j.pity.since5 >= 0 && j.pity.since5 < 90 && j.pity.since4 >= 0 && j.pity.since4 < 10) { s.pity = { since5: j.pity.since5, since4: j.pity.since4 }; s.owned = (j.owned ?? []).filter((x) => BY_ID[x]); s.total = j.total | 0; } } catch { /* 저장소를 못 쓰면 이번 방문 동안만 기억한다 */ }
  return s;
})();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* 위와 같다 */ } };

/* ---------- 실행 상태 ---------- */
let E = null;
const audio = new Audio();
const freshVis = () => ({ pad: 0, padX: 0, padY: PY, peel: 0, palm: 0, fromX: TRAY.one[0], fromY: TRAY.one[1] });
const R = { d: null, mask: null, vis: freshVis(), time: 0, down: false, press: false, px: 0, py: 0, grab: null, vx: 0, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches };
let speed = 1, cues = [], cueI = 0, jobs = [], hintT = 0, idleT = 0, autoHeld = false, opts = {}, gen = 0;
let hold = false; const demoRun = { on: demo, i: -1, wait: 0 };

/** 소환 시작. 이 함수가 끝나면 결과, 천장 카운트, 보유 목록이 모두 확정되고 저장까지 끝나 있다. */
function begin(count, o = {}) {
  const seed = o.seed ?? seedQ ?? randomSeed(), f = o.force ?? null, sandbox = !!f || !!o.sandbox;
  const plan = makePlan({ count, seed, force: f, pity: sandbox && !f ? newPity() : store.pity, owned: o.sandbox ? [] : store.owned });
  if (!sandbox) { store.pity = { ...plan.pityAfter }; store.owned = [...plan.ownedAfter]; store.total += count; save(); }
  opts = { count, ...o }; gen++;
  const from = o.from ?? TRAY[count > 1 ? 'ten' : 'one'];
  R.vis = { ...freshVis(), fromX: from[0], fromY: from[1] };
  R.mask.reset(); R.maskSlot = 0; R.grab = null; R.press = false;
  const ids = new Set(); for (const r of plan.results) { if (r.decoy) relief(E, r.decoy); (r.rarity === 5 ? CUT_ASSETS[r.id] : count > 1 && r.rarity === 3 ? [] : [r.id]).forEach((x) => ids.add(x)); if (r.rarity === 5) jobs.push(() => cutTexts(E, r.id)); }
  jobs.unshift(...charJobs(E, ids));
  closeSheets(); audio.cut(0.05);
  R.d = new Director(plan, { onBeat }); R.d.speed = speed;
  if (o.jump) while (R.d.beat.type !== o.jump && !R.d.done) { if (R.d.beat.gate) R.d.feed(1); else R.d.tick(R.d.beat.dur - R.d.t + 1e-6); }
  syncUI();
}

function onBeat(b, d) {
  if (b.slot !== R.maskSlot) { R.mask.reset(); R.maskSlot = b.slot; }
  R.mask.last = null; idleT = 0;
  if (b.type === 'peel') R.vis.peel = 0;
  if (b.type === 'palm') R.vis.palm = 0;
  R.vis.release = 0; R.brokeReset = false;
  cues = d.skipped ? [] : cuesFor(b, d.plan, gradeHint(d.plan)); cueI = 0;
  if (R.d || d) queueMicrotask(syncUI);
}

function goTitle() { R.d = null; R.vis = freshVis(); R.mask.reset(); audio.cut(); closeSheets(); syncUI(); }
function doSkip() { if (!R.d || R.d.done) return; audio.cut(); R.press = false; R.d.skip(); syncUI(); }

/* ---------- 손 조작 ---------- */
function stroke(x, y) {
  const d = R.d, type = d.beat.type, dab = type === 'dab', v = R.vis;
  const last = R.mask.last ?? [x, y]; let dx = x - last[0], dy = y - last[1]; const dist = Math.hypot(dx, dy), step = dab ? 26 : 15;
  const n = Math.min(40, Math.floor(dist / step));
  if (!R.mask.last) { R.mask.dab(x, y - PY, dab ? 62 : 46); R.mask.last = [x, y]; audio.pad(0.9); }
  for (let i = 1; i <= n; i++) R.mask.dab(last[0] + (dx * i * step) / dist, last[1] + (dy * i * step) / dist - PY, dab ? 62 : 46);
  if (n) { R.mask.last = [last[0] + (dx * n * step) / dist, last[1] + (dy * n * step) / dist]; audio.pad(0.6 + dist / 60); if (navigator.vibrate && R.press && R.mask.hit % 5 === 0) navigator.vibrate(6); }
  v.padX = x; v.padY = y; v.pad = 1;
  if (type === 'rub') d.feed(R.mask.coverage / 0.74);
  else if (dab) {
    const r = d.plan.results[d.beat.slot], sticky = r.rarity >= 4 && d.p > 0.42 && d.p < 0.78 ? 0.3 : 1; // 4성부터는 방망이가 종이에 붙는다
    d.feed(d.p + (dist * sticky * Math.max(1, speed * 0.8)) / 250);
  }
}

const SWIPE = 250;
const hand = (e) => { const [x, y] = E.toWorld(e.clientX, e.clientY), v = viewOf(R); return [x / v.z, y / v.z + v.y]; };
function pointerDown(ev) {
  if (ev.button > 0) return; audio.unlock();
  const [x, y] = hand(ev); R.px = x; R.py = y; R.sx = x; R.sy = y; R.vx = 0;
  if (demoRun.on || !R.d) return;
  R.down = true; R.press = true; R.still = 0; R.id = ev.pointerId; R.mask.last = null; R.vis.peel0 = R.vis.peel; R.vis.release = 0;
  try { E.canvas.setPointerCapture(ev.pointerId); } catch { /* 합성 이벤트 */ }
  if (R.d.beat.type === 'hold') { R.d.feed(1); return; }
  move(x, y);
}
function move(x, y) {
  R.vx = (x - R.px) * 60; R.px = x; R.py = y; const d = R.d; if (!d || !R.press) return; const t = d.beat.type;
  if (t === 'rub' || t === 'dab') stroke(x, y);
  else if (t === 'peel') R.vis.peel = Math.max(0, clamp(R.vis.peel0 + (R.sy - y) / SWIPE));
  if (['move', 'pop3', 'lay'].includes(t)) { R.vis.padX = x; R.vis.padY = y; }
}
function pointerUp() { if (!R.down) return; R.down = false; R.press = false; R.mask.last = null; if (R.d?.beat.type === 'peel') R.vis.release = R.vis.peel > 0.34 ? 1 : -1; }

// 쟁반의 종이: 끌어 올리면 손을 따라오고, 그냥 눌러도 된다
function trayDrag(btn, count) {
  let on = false, moved = false, x0 = 0, y0 = 0; const id = count > 1 ? 'ten' : 'one';
  const start = (from) => { on = false; R.grab = null; if (R.d) return; begin(count, { from }); if (R.trayPointer) { R.down = R.press = true; } };
  btn.addEventListener('pointerdown', (e) => { if (e.button > 0 || R.d) return; audio.unlock(); on = true; moved = false; [x0, y0] = E.toWorld(e.clientX, e.clientY); R.grab = id; R.px = TRAY[id][0]; R.py = TRAY[id][1]; btn.setPointerCapture(e.pointerId); });
  btn.addEventListener('pointermove', (e) => { const [x, y] = E.toWorld(e.clientX, e.clientY); if (on) { R.px = TRAY[id][0] + x - x0; R.py = TRAY[id][1] + y - y0; if (Math.hypot(x - x0, y - y0) > 8) moved = true; if (y0 - y > 92) { start([R.px, R.py]); suppress = true; } } });
  btn.addEventListener('pointerup', () => { if (!on) return; on = false; R.grab = null; if (moved && TRAY[id][1] - R.py < 30) { suppress = true; return; } suppress = true; start([R.px, R.py]); });
  btn.addEventListener('pointercancel', () => { on = false; R.grab = null; });
  let suppress = false;
  btn.addEventListener('click', () => { if (suppress) { suppress = false; return; } audio.unlock(); if (!R.d) begin(count); }); // 키보드, 보조 기기
}

// 손을 대신 움직인다: 데모와 키보드
function autopilot(dt) {
  const d = R.d, b = d.beat, v = R.vis, q = dt * speed; if (!b.gate || d.done) { if (['move', 'pop3'].includes(b.type)) v.pad = 1; return; }
  idleT += q;
  if (b.type === 'rub') { const u = idleT / 3.1; R.press = true; v.pad = 1; stroke(Math.sin(u * 27) * 96, PY - 176 + Math.min(1, u) * 352); if (u > 1.05) d.feed(1); }
  else if (b.type === 'dab') { R.press = true; const u = idleT * 15 + b.slot * 2; stroke(Math.sin(u) * 82, PY + Math.sin(u * 0.63 + 1) * 104); }
  else if (b.type === 'peel') { if (idleT > 0.35) v.peel = clamp(v.peel + q / 0.95); }
  else if (b.type === 'palm') { R.down = true; if (idleT > 0.5) v.palm = clamp(v.palm + q / 1.7); }
  else if (b.type === 'hold' && idleT > 1.5) d.feed(1);
}

/* ---------- 화면 글자 ---------- */
const seals = (n) => `<span class="seals" role="img" aria-label="${n}성">${'<i></i>'.repeat(n)}</span>`;
const sheets = ['#result', '#book', '#rules'];
const closeSheets = () => sheets.forEach((s) => ($(s).hidden = true));
const ICON = (m) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>${m ? '<path d="M17 9l5 6M22 9l-5 6"/>' : '<path d="M17 9q2 3 0 6M20 6q4 6 0 12"/>'}</svg>`;

function hint(s) { const h = $('#hint'); if (h.dataset.s !== s) { h.dataset.s = s; if (s) h.textContent = s; h.classList.toggle('on', !!s); } }
const HINTS = { rub: '먹방망이로 종이를 문지르세요', dab: '손을 떼지 말고 계속 문지르세요', peel: '아래에서 위로 종이를 걷어 올리세요', palm: '비석에 손을 대고 기다리세요', hold: '화면을 누르면 다음 장으로 넘어가요' };

function plate(r, acts) {
  const p = $('#plate'); if (!r) { p.classList.remove('on'); return; }
  const c = BY_ID[r.id];
  p.innerHTML = `<div class="row"><h2>${c.name}</h2>${r.isNew ? '<span class="new">새 탁본</span>' : ''}<span class="sp"></span>${seals(c.rarity)}</div><p><b>${c.title}</b><br>${c.line}</p>${acts ? `<div class="acts">${acts}</div>` : ''}`;
  p.classList.add('on'); p.style.pointerEvents = acts ? 'auto' : 'none';
}
const againLabel = () => (FORCES.includes(opts.force) ? '한 번 더' : opts.replay ? '다시 보기' : opts.count > 1 ? '열 장 더' : '한 장 더');
function wireActs(root) {
  root.querySelector('[data-a=home]')?.addEventListener('click', () => { if (demoRun.on) { demoRun.on = false; } goTitle(); });
  root.querySelector('[data-a=again]')?.addEventListener('click', () => { audio.unlock(); const { count, force: f, sandbox, jump, replay } = opts; begin(count, { force: f, sandbox, jump, replay, from: TRAY[count > 1 ? 'ten' : 'one'] }); });
}
const ACTS = () => (demoRun.on ? '' : `<button class="sub" data-a="home">비석으로</button><button data-a="again">${againLabel()}</button>`);

const thumbs = new Map();
function thumb(id, dark) {
  const k = id + (dark ? '!' : ''); let src = thumbs.get(k);
  if (!src) {
    const ch = CHARS[id], s = 300 / Math.max(...ch.size); src = document.createElement('canvas'); src.width = ch.size[0] * s; src.height = ch.size[1] * s; const g = src.getContext('2d');
    for (const l of ch.layers) g.drawImage(bake(ch, l, s), 0, 0); if (dark) { g.globalCompositeOperation = 'source-in'; g.fillStyle = '#2b2530'; g.fillRect(0, 0, 999, 999); }
    thumbs.set(k, src);
  }
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); return c;
}

function showTen(view) {
  const el = $('#result'); el.innerHTML = `<div class="head"><h1>열 장을 떠냈어요</h1></div><div class="grid"></div><p class="meta"></p>${demoRun.on ? '' : `<div class="acts">${ACTS()}</div>`}`;
  const grid = el.querySelector('.grid');
  for (const r of view.cards) { const c = BY_ID[r.id], d = document.createElement('div'); d.className = `cell r${r.rarity}`; d.dataset.id = r.id; d.append(thumb(r.id)); d.insertAdjacentHTML('beforeend', `${r.isNew ? '<span class="new">새 탁본</span>' : ''}<div class="n"><b>${c.name}</b>${seals(r.rarity)}</div>`); grid.append(d); }
  el.querySelector('.meta').textContent = R.d.plan.force ? '심사용 결과라 확률 카운트에 넣지 않았어요.' : opts.sandbox ? '심사용 재생이라 기록을 남기지 않아요.' : `다음 5성 확정까지 ${RULES.hard5 - view.pity.since5}회 남았어요.`;
  el.hidden = false; wireActs(el);
}

function showBook() {
  const el = $('#book'); el.innerHTML = '<div class="head"><h1>탁본첩</h1><button class="x">닫기</button></div><div class="grid"></div><p class="meta">떠낸 5성을 누르면 등장 연출을 다시 볼 수 있어요.</p>';
  const grid = el.querySelector('.grid');
  for (const c of ROSTER) { const own = store.owned.includes(c.id), b = document.createElement(own && c.rarity === 5 ? 'button' : 'div'); b.className = `cell ${own ? 'r' + c.rarity : 'no'}`; b.append(thumb(c.id, !own)); b.insertAdjacentHTML('beforeend', `<div class="n"><b>${own ? c.name : `${c.rarity}성`}</b></div>`); if (own && c.rarity === 5) b.addEventListener('click', () => begin(1, { force: c.id, jump: 'cut', replay: true })); grid.append(b); }
  el.querySelector('.x').addEventListener('click', () => { closeSheets(); syncUI(); }); el.hidden = false; syncUI();
}
function showRules() {
  const el = $('#rules'), o = odds(store.pity), pc = (x) => (x * 100).toFixed(1) + '%';
  el.innerHTML = `<div class="head"><h1>소환 확률</h1><button class="x">닫기</button></div><div class="scroll"><table><tr><td>5성</td><td>0.6%</td></tr><tr><td>4성</td><td>5.1%</td></tr><tr><td>3성</td><td>94.3%</td></tr></table>
  <h2>확정 규칙</h2><p>5성이 73회 연속 안 나오면 74회째부터 확률이 한 회마다 6%p씩 오르고, 90회째는 반드시 5성이에요. 5성이 나오면 처음부터 다시 세요.</p><p>4성 이상이 9회 연속 안 나오면 10회째는 4성 이상이에요. 같은 등급 안에서는 모두 같은 확률로 나와요.</p>
  <h2>지금 상태</h2><table><tr><td>지금까지 떠낸 탁본</td><td>${store.total}장</td></tr><tr><td>마지막 5성 이후</td><td>${store.pity.since5}회</td></tr><tr><td>다음 한 장이 5성일 확률</td><td>${pc(o.p5)}</td></tr><tr><td>다음 한 장이 4성일 확률</td><td>${pc(o.p4)}</td></tr></table></div>`;
  el.querySelector('.x').addEventListener('click', () => { closeSheets(); syncUI(); }); el.hidden = false; syncUI();
}

let shown = '';
function syncUI() {
  const d = R.d, b = d?.beat, type = b?.type ?? 'idle', ten = d && d.plan.count > 1;
  const sheet = sheets.some((s) => !$(s).hidden);
  $('#barTitle').hidden = !!d || sheet || demoRun.on; $('#tray').hidden = $('#lead').hidden = !!d || sheet || demoRun.on;
  $('#barPlay').hidden = !d; $('#skip').hidden = !d || d.done; $('#speed').hidden = !d || d.done;
  const key = d ? `${gen}:${d.i}` : 'idle'; if (key === shown && !sheet) return; shown = key;
  const T = $('#ticks'); T.hidden = !ten || d.done || type === 'cut' || type === 'hold';
  if (ten) T.innerHTML = d.plan.results.map((r, i) => `<i class="${d.seen.includes(i) ? 'r' + r.rarity : ''} ${i === b.slot ? 'on' : ''}"></i>`).join('');
  const r = d ? d.plan.results[b.slot] : null, tag = $('#tag');
  if (type.startsWith('pop')) { const c = BY_ID[r.id]; tag.className = `on r${r.rarity}`; tag.innerHTML = `<b>${c.name}</b>${c.title}`; }
  else if (!['move', 'dab'].includes(type) || r.rarity >= 4) tag.className = '';
  hint(''); hintT = 0;
  if (type === 'hold') plate(r); else if (type !== 'result') plate(null);
  if (type === 'result') { $('#barPlay').hidden = true; if (ten) { plate(null); showTen(d.view()); } else { plate(d.view().cards[0], ACTS()); wireActs($('#plate')); } }
}

/* ---------- 데모 ---------- */
const PROGRAM = [{ count: 1, seed: 11, sandbox: true }, { count: 10, seed: 24, sandbox: true }, ...['seori', 'yeoul', 'bari'].map((id) => ({ count: 1, force: id, jump: 'cut' }))];
function demoTick(dt) {
  if (!R.d || R.d.done) {
    if (R.d) demoRun.wait += dt;
    if (!R.d || demoRun.wait > (R.d.plan.count > 1 ? 3.6 : 2.8)) {
      demoRun.wait = 0; demoRun.i++;
      if (demoRun.i >= PROGRAM.length) { demoRun.on = false; window.__demoDone = true; shown = ''; opts = { ...opts, replay: true }; syncUI(); return; }
      begin(PROGRAM[demoRun.i].count, PROGRAM[demoRun.i]);
    }
  } else autopilot(dt);
}

/* ---------- 매 프레임 ---------- */
let last = 0, slow = 0, frames = 0; const fpsLog = [];
function update(dt) {
  const d = R.d, v = R.vis; R.time += dt;
  if (demoRun.on) demoTick(dt); else if (d && autoHeld) autopilot(dt);
  if (!R.d) return;
  const D = R.d, type = D.beat.type;
  if (!demoRun.on && !autoHeld) {
    const showPad = ['rub', 'dab', 'move', 'pop3'].includes(type);
    if (showPad && !R.press && type === 'rub') { v.pad = Math.min(1, v.pad + dt * 4); v.padX += (0 - v.padX) * Math.min(1, dt * 3); v.padY += (PY + 60 + Math.sin(R.time * 2) * 10 - v.padY) * Math.min(1, dt * 3); }
    if (type === 'dab' && R.press) { v.pad = 1; if (D.p === R.lastP) { R.still += dt; if (R.still > 0.22) { R.mask.dab(v.padX, v.padY - PY, 62); D.feed(D.p + dt * 0.9 * speed); audio.pad(0.7); } } else R.still = 0; R.lastP = D.p; }
    if (type === 'dab' && !R.press) { v.pad = 1; v.padX += (0 - v.padX) * Math.min(1, dt * 5); v.padY += (PY + 40 - v.padY) * Math.min(1, dt * 5); }
    if (type === 'palm') v.palm = R.down ? clamp(v.palm + dt / 1.6) : Math.max(0, v.palm - dt * 0.9);
    if (type === 'peel' && !R.press && v.release) v.peel = clamp(v.peel + dt * (v.release > 0 ? 2.4 : -3));
    hintT += dt; const gate = D.beat.gate && !D.done;
    if (gate && (hintT > (type === 'dab' ? 1.3 : 0.45)) && !(type === 'rub' && D.p > 0.3) && !(type === 'dab' && R.press)) hint(HINTS[type]); else if (gate && R.press && type !== 'palm' && type !== 'peel') hint('');
  }
  if (type === 'peel' && v.peel >= 1) D.feed(1);
  if (type === 'palm' && v.palm >= 1) D.feed(1);
  // 낙관과 먹 자국은 시간표를 지나칠 때 판에 찍힌다
  const before = D.beat, t0 = D.t; D.tick(dt);
  if (D.beat === before) stamp(before, D.t, D);
  if (D.beat === before && !D.skipped) { while (cueI < cues.length && cues[cueI][0] <= D.t) { if (audio.ok && D.t - cues[cueI][0] < 0.25 * speed) cues[cueI][1](audio); cueI++; } }
}
function stamp(b, t, D) {
  const r = D.plan.results[b.slot];
  if (b.type === 'seal') { const n = r.fake ? 4 : r.rarity; while (R.mask.seals < n && t >= 0.15 + R.mask.seals * 0.17) R.mask.seal(R.mask.seals); }
  if (b.type === 'break') { if (t >= 3 && !R.brokeReset) { R.mask.reset(); R.brokeReset = true; } if (t >= 3.42) while (R.mask.seals < 5) R.mask.seal(R.mask.seals); }
}

function render() {
  const d = R.d, type = d?.beat.type; E.begin();
  if (!d) { drawRitual(E, R); E.flush(); return; }
  const r = d.plan.results[d.beat.slot];
  if (type === 'cut' || type === 'hold' || (type === 'result' && r.rarity === 5)) CUTS[r.id](E, type === 'cut' ? d.t : CUT_DUR[r.id] + d.t, R.time, R);
  else if (type === 'page' || type === 'result') drawPage(E, r, type === 'page' ? d.t : 9 + d.t, R.time, { still: type === 'result' });
  else drawRitual(E, R);
  E.flush();
}

function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden || E.lost) { last = now; return; }
  const raw = (now - last) / 1000; last = now; const dt = Math.min(raw, 0.1); // 오래 멈췄다 돌아와도 0.1초만 흐른다
  let worked = false;
  if (jobs.length && (R.d || !R.grab)) { jobs.shift()(); worked = true; }
  update(hold ? 0 : dt); render();
  frames++; fpsLog.push(raw * 1000); if (fpsLog.length > 240) fpsLog.shift();
  if (!worked && raw < 0.25) { slow = slow * 0.97 + (raw > 0.0205 ? 1 : 0) * 0.03; if (slow > 0.6 && E.quality > 0.6 && !Q.has('q')) { E.quality = Math.max(0.6, E.quality - 0.12); slow = 0; layout(); } }
  if (Q.has('fps') && frames % 15 === 0) { const s = [...fpsLog].sort((a, b) => a - b), avg = s.reduce((a, b) => a + b, 0) / s.length; $('#fps').textContent = `${(1000 / avg).toFixed(1)}fps  p95 ${s[Math.floor(s.length * 0.95)].toFixed(1)}ms\n${E.canvas.width}x${E.canvas.height}  ${E.draws} draws`; }
}

function layout() { E.resize(); const s = document.documentElement.style; s.setProperty('--s', E.scale); s.setProperty('--vh', E.vh + 'px'); }

/* ---------- 시작 ---------- */
async function verifyMode() {
  const el = document.createElement('main'); el.id = 'verify'; el.innerHTML = '<h1>소환 검증</h1><p>실제 추첨 함수로 100만 회를 돌리고 있어요.</p><progress max="1" value="0"></progress>'; document.body.append(el);
  window.__verify = { done: false, checks: [] };
  const t0 = performance.now(), res = await runVerify({ seed: seedQ ?? undefined, onProgress: (p) => (el.querySelector('progress').value = p) });
  const ext = performance.getEntriesByType('resource').filter((r) => /^(https?|wss?):/.test(r.name)).length;
  res.checks.push({ name: '외부 네트워크 요청', pass: ext === 0, measured: `${ext}건`, expected: '0건' });
  const bad = res.checks.filter((c) => !c.pass).length;
  el.innerHTML = `<h1>${bad ? `${bad}개 항목이 어긋났어요` : `${res.checks.length}개 항목이 모두 맞아요`}</h1><p>시드 ${res.seed}, ${((performance.now() - t0) / 1000).toFixed(1)}초 걸렸어요. 새로고침하면 다른 시드로 다시 검사해요.</p><table><thead><tr><th>검사</th><th>실측</th><th>기준</th><th>판정</th></tr></thead><tbody>${res.checks.map((c) => `<tr><td>${c.name}</td><td>${c.measured}</td><td>${c.expected}</td><td class="${c.pass ? 'ok' : 'no'}">${c.pass ? '통과' : '실패'}</td></tr>`).join('')}</tbody></table>`;
  window.__verify = { done: true, checks: res.checks, seed: res.seed };
}

async function main() {
  try { await Promise.race([Promise.all([document.fonts.load('40px "Song Myung"', '묵비성마을지기서리여울바'), document.fonts.load('16px "Gowun Batang"', '가')]), new Promise((r) => setTimeout(r, 1500))]); } catch { /* 글꼴이 없어도 진행 */ }
  if (Q.get('verify') === '1') return verifyMode();
  try { E = new Engine($('#gl')); } catch (err) { console.warn(err); const f = document.createElement('div'); f.id = 'fail'; f.textContent = '이 브라우저에서는 WebGL2를 켤 수 없어 연출을 보여주지 못해요. 최신 크롬이나 사파리에서 열어 주세요.'; document.body.append(f); return; }
  E.calm = R.reduced; R.mask = new InkMask();
  layout(); addEventListener('resize', layout);
  const cv = E.canvas;
  cv.addEventListener('pointerdown', pointerDown); cv.addEventListener('pointermove', (e) => { if (R.down && (R.id == null || R.id === e.pointerId)) for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) move(...hand(q)); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(n, pointerUp);
  addEventListener('blur', () => { pointerUp(); autoHeld = false; R.grab = null; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pointerUp(); autoHeld = false; R.grab = null; audio.pause(); } else { last = performance.now(); audio.resume(); } });
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => { if (e.code === 'Space' && R.d && !R.d.done && !demoRun.on && e.target.tagName !== 'BUTTON') { e.preventDefault(); if (!autoHeld) { audio.unlock(); idleT = 0; autoHeld = true; } } if (e.code === 'Escape') { if (R.d && !R.d.done && !demoRun.on) doSkip(); else if (!R.d) { closeSheets(); syncUI(); } } });
  addEventListener('keyup', (e) => { if (e.code === 'Space') { autoHeld = false; R.press = R.down = false; if (R.d?.beat.type === 'peel') R.vis.release = R.vis.peel > 0.34 ? 1 : -1; } });
  trayDrag($('#one'), 1); trayDrag($('#ten'), 10);
  $('#skip').addEventListener('click', (e) => { e.currentTarget.blur(); audio.unlock(); doSkip(); });
  $('#speed').addEventListener('click', (e) => { e.currentTarget.blur(); speed = (speed % 3) + 1; e.currentTarget.textContent = speed + '배속'; if (R.d) R.d.speed = speed; });
  document.querySelectorAll('.mute').forEach((b) => { b.innerHTML = ICON(false); b.addEventListener('click', () => { audio.unlock(); audio.setMuted(!audio.muted); document.querySelectorAll('.mute').forEach((x) => { x.innerHTML = ICON(audio.muted); x.setAttribute('aria-label', audio.muted ? '소리 켜기' : '소리 끄기'); }); }); });
  $('#bookBtn').addEventListener('click', showBook); $('#ruleBtn').addEventListener('click', showRules);
  if (Q.has('fps')) { const f = document.createElement('div'); f.id = 'fps'; document.body.append(f); }
  if (Q.has('q')) { E.quality = clamp(Number(Q.get('q')) || 1, 0.4, 1); layout(); }
  const seek = (type, t = 0, slot = null, p = 0) => { // 원하는 박자로 감아 멈춘다
    const d = R.d; for (let g = 0; g < 400 && !d.done && !(d.beat.type === type && (slot == null || d.beat.slot === slot)); g++) { if (d.beat.gate) d.feed(1); else { stamp(d.beat, d.beat.dur, d); d.tick(d.beat.dur - d.t + 1e-6); } }
    if (p) { if (type === 'rub' || type === 'dab') for (let q = 0; q < p * 60; q++) R.mask.dab(Math.sin(q * 0.9) * 96, -176 + (q / 60) * 352, type === 'dab' ? 62 : 46); if (type === 'peel') R.vis.peel = p; else if (type === 'palm') R.vis.palm = p; else d.feed(p); }
    if (t) { for (let u = 0; u < t; u += 0.02) stamp(d.beat, u, d); d.tick(t - d.t); } cueI = 1e9; hold = true;
  };
  window.__app = { R, E, audio, store, begin, POOL, fps: fpsLog, seek, set hold(v) { hold = v; }, get speed() { return speed; } }; // 점검용
  // 첫 화면이 뜬 뒤 한 프레임에 하나씩 굽는다
  jobs.push(() => prop(E, 'pad'), () => prop(E, 'palm'));
  if ((navigator.deviceMemory ?? 8) > 3) { for (const c of ROSTER) jobs.push(() => relief(E, c.rarity === 5 ? 'e:' + c.id : c.id)); jobs.push(...charJobs(E, ROSTER.map((c) => c.id)), ...charJobs(E, ['runA', 'runB', 'roarFace'])); for (const id of POOL[5]) jobs.push(() => cutTexts(E, id)); }
  if (force) begin(force === 'ten' ? 10 : 1, { force, replay: true }); else syncUI();
  last = performance.now(); requestAnimationFrame(frame); window.__ready = true;
}
main();
