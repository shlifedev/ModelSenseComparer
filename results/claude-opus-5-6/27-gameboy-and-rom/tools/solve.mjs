// 게임을 처음부터 끝까지 깨는 입력을 찾아 녹화한다.
//   node tools/solve.mjs            → game/demo.json
// 게임 규칙을 따로 흉내 내지 않는다. 에뮬레이터 안의 실제 게임 코드(UpdateTide~UpdateAir)를
// 프레임 단위로 불러 상태 공간을 탐색하고, 찾은 입력을 전원 켜기부터 다시 재생해 엔딩까지 가는지 확인한다.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, EMU_FILES, loadScripts } from '../src/node.mjs';

const { GB } = loadScripts(EMU_FILES);
const rom = new Uint8Array(fs.readFileSync(path.join(ROOT, 'roms/multtae.gb')));
export const sym = {};
for (const l of fs.readFileSync(path.join(ROOT, 'roms/multtae.sym'), 'utf8').split('\n')) {
  const m = l.match(/^\w+:(\w+) (\S+)/); if (m) sym[m[2]] = parseInt(m[1], 16);
}
const K = { R: 1, L: 2, U: 4, D: 8, A: 16, B: 32, START: 128 };
const WEIGHT = +(process.env.WEIGHT || 2);
const LIMIT = +(process.env.LIMIT || 60000);
const STEP = +(process.env.STEP || 8);

// ---- 게임 로직만 돌리는 기계
class Logic {
  constructor(real) {
    this.m = new GB.Machine(rom);
    this.m.loadState(real.saveState());
    this.m.cpu.ime = 0; this.m.write(0xffff, 0); this.m.write(0xff40, 0);
    this.m.tick = () => {};           // 규칙만 보면 되니 PPU, 타이머, 소리는 멈춰 둔다(최종 확인은 온전한 기계로)
    this.wram = this.m.wram; this.hram = this.m.hram;
  }
  save() { const s = new Uint8Array(0x2000 + 0x7f); s.set(this.wram.subarray(0, 0x2000)); s.set(this.hram.subarray(0, 0x7f), 0x2000); return s; }
  load(s) { this.wram.set(s.subarray(0, 0x2000)); this.hram.set(s.subarray(0x2000)); }
  h(name) { return this.hram[sym[name] - 0xff80]; }
  w(name) { return this.wram[sym[name] - 0xc000]; }
  setH(name, v) { this.hram[sym[name] - 0xff80] = v; }
  frame(keys) {                       // ReadKeys가 keys를 읽은 뒤의 한 프레임
    const c = this.m.cpu;
    this.setH('hNew', keys & ~this.h('hKeys')); this.setH('hKeys', keys);
    this.setH('hFrame', (this.h('hFrame') + 1) & 255); this.setH('hQueue', 0);
    c.pc = sym['PlayStage.run']; c.sp = 0xdffc; c.halted = 0;
    for (let n = 0; c.pc !== sym.UpdateSparks; n++) { c.step(); if (n > 20000) throw new Error('로직이 끝나지 않아요'); }
  }
}

// ---- 목표까지의 칸 거리(벽만 막힌 것으로 본다)
function distances(map, tx, ty) {
  const d = new Float32Array(1024).fill(1e9), q = [ty * 32 + tx]; d[q[0]] = 0;
  for (let i = 0; i < q.length; i++) for (const o of [1, -1, 32, -32]) {
    const n = q[i] + o; if (n < 0 || n > 1023 || map[n] === 1 || d[n] < 1e9) continue;
    d[n] = d[q[i]] + 1; q.push(n);
  }
  return d;
}
class Heap {
  constructor() { this.a = []; }
  push(k, v) { const a = this.a; let i = a.length; a.push([k, v]); while (i) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() { const a = this.a, r = a[0], l = a.pop(); if (a.length) { a[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[i][0] <= a[c][0]) break;[a[c], a[i]] = [a[i], a[c]]; i = c; } } return r; }
  get size() { return this.a.length; }
}

function leg(L, start, log) {         // 다음 등불(모두 모았으면 문)까지
  L.load(start.s);
  const map = L.wram.slice(sym.wMap - 0xc000, sym.wMap - 0xc000 + 1024);
  const want = L.w('wDoorOpen') ? 5 : 4, have = L.w('wPearls');
  const targets = []; map.forEach((t, i) => { if (t === want) targets.push(i); });
  const ds = targets.map((t) => distances(map, t & 31, t >> 5));
  const heur = () => {
    const x = L.hram[sym.hPx + 1 - 0xff80], y = L.hram[sym.hPy + 1 - 0xff80];
    let b = 1e9;
    for (const d of ds) for (const [ox, oy] of [[4, 4], [11, 4], [4, 13], [11, 13]]) b = Math.min(b, d[((y + oy) >> 3) * 32 + ((x + ox) >> 3)]);
    return b * 8 / 1.2;
  };
  const key = () => {
    const h = L.hram, at = (n, o = 0) => h[sym[n] + o - 0xff80];
    const vy = (at('hVy', 1) << 24 >> 24) + at('hVy') / 256, vx = (at('hVx', 1) << 24 >> 24) + at('hVx') / 256;
    return [at('hPx', 1) >> 2, at('hPy', 1) >> 2, Math.round(vy), Math.round(vx), at('hWater', 1) >> 4, at('hTide'), at('hGround') ? 1 : 0, L.w('wAir'), at('hKeys') & 48].join();
  };
  const heap = new Heap(), seen = new Set(); let n = 0;
  heap.push(heur(), { s: start.s, t: 0, prev: null, keys: 0 });
  const hearts = L.w('wHearts');
  while (heap.size) {
    const [, node] = heap.pop(); if (process.env.TRACE && n % 500 === 0) { L.load(node.s); log(`      ${n}: t=${node.t} h=${heur() | 0} (${L.hram[sym.hPx + 1 - 0xff80]},${L.hram[sym.hPy + 1 - 0xff80]}) 수위 ${L.hram[sym.hWater + 1 - 0xff80]} 숨 ${L.w('wAir')} 대기 ${heap.size}`); }
    if (++n > LIMIT) { log(`    못 찾음: 남은 칸 ${targets.map((t) => `(${t & 31},${t >> 5})`).join(' ')}`); return null; }
    L.load(node.s);
    const water = L.h('hInWater'), ground = L.h('hGround');
    const acts = [K.R, K.L, 0, K.R | K.A, K.L | K.A, K.A, K.B, K.B | K.R, K.B | K.L];
    if (water) acts.push(K.U, K.U | K.R, K.U | K.L, K.D, K.D | K.R, K.D | K.L);
    else if (ground === 2) acts.push(K.D | K.A);
    for (const k of acts) {
      L.load(node.s); let bad = false, done = 0;
      for (let f = 0; f < STEP && !done; f++) {
        L.frame(k);
        if (L.w('wHearts') < hearts) { bad = true; break; }
        if (want === 5 ? L.w('wEnter') : L.w('wPearls') > have) done = f + 1;
      }
      if (bad) continue;
      const next = { s: null, t: node.t + (done || STEP), prev: node, keys: k, len: done || STEP };
      if (done) {
        next.s = L.save(); const keys = [];
        for (let p = next; p.prev; p = p.prev) keys.unshift(...Array(p.len).fill(p.keys));
        log(`    ${want === 5 ? '문' : `등불 ${have + 1}`}: ${keys.length}프레임, 노드 ${n}, 위치 (${L.hram[sym.hPx + 1 - 0xff80] >> 3},${L.hram[sym.hPy + 1 - 0xff80] >> 3}), 수위 ${L.hram[sym.hWater + 1 - 0xff80]}, 숨 ${L.w('wAir')}`);
        return { s: next.s, keys };
      }
      const id = key(); if (seen.has(id)) continue; seen.add(id);
      const h = heur(); if (h > 1e6) continue;
      next.s = L.save(); heap.push(next.t + h * WEIGHT, next);
    }
  }
  return null;
}

// ---- 진짜 기계: 게임이 키를 읽는 프레임에 맞춰 버튼을 바꾸고 전부 기록한다
export function record(log = console.log, first = 0) {   // first > 0: 그 스테이지부터(점검용, 녹화로 쓰지 않는다)
  const m = new GB.Machine(rom), tape = [];
  const slice = (k) => { m.setButtons(k); m.runFrame(); tape.push(k); };
  const wait = (n) => { for (let i = 0; i < n; i++) slice(0); };
  const tap = (k) => { for (let i = 0; i < 4; i++) slice(k); };
  const until = (pc, limit = 2000) => {  // 그 주소에 닿는 프레임까지 빈손으로
    m.breakpoints.clear(); m.breakpoints.add(pc);
    for (let i = 0; i < limit; i++) { m.setButtons(0); const f = m.frame; const r = m.runFrame(); if (r === 'break') { m.breakpoints.clear(); return; } tape.push(0); }
    throw new Error('기다리던 곳에 오지 않아요');
  };
  wait(330); tap(K.START); wait(120);
  if (first) { m.write(sym.wUnlocked, 5); m.write(sym.wCursor, first); }
  tap(K.A);
  const stages = [];
  for (let s = first; s < 5; s++) {
    until(sym['PlayStage.loop']);
    // 중단점에서 멈췄으니 이 프레임 조각의 나머지를 마저 돌리면 다음 ReadKeys부터 입력이 먹는다
    const L = new Logic(m), keys = []; let cur;
    log(`  스테이지 ${s + 1}`);
    // 멈춘 지점의 키(0)로 첫 프레임이 이미 정해져 있다
    L.setH('hFrame', (L.h('hFrame') - 1) & 255); L.frame(0); cur = { s: L.save() };
    for (;;) {
      const r = leg(L, cur, log); if (!r) throw new Error(`스테이지 ${s + 1}: 길을 찾지 못했어요`);
      keys.push(...r.keys); cur = r; L.load(cur.s); if (L.w('wEnter')) break;
    }
    m.setButtons(0); m.runFrame(); tape.push(0);
    for (let i = 0; i < keys.length; i++) {
      slice(keys[i]);
      const seen = m.hram[sym.hKeys - 0xff80];
      if (seen !== keys[i]) throw new Error(`${i}프레임: 게임이 읽은 키 ${seen}, 기대 ${keys[i]}`);
    }
    until(sym.SaveBest, 5);
    m.setButtons(0); m.runFrame(); tape.push(0);
    const time = [m.wram[sym.wTimeMin - 0xc000], m.wram[sym.wTimeSec - 0xc000]].map((x) => x.toString(16).padStart(2, '0')).join(':');
    stages.push({ frames: keys.length, time, hearts: m.wram[sym.wHearts - 0xc000] });
    log(`  → ${keys.length}프레임, 게임 안 시간 ${time}`);
  }
  until(sym.EndingScreen, 1000); m.runFrame(); tape.push(0); wait(900);
  return { tape, stages };
}
export function pack(tape) { const o = []; for (const k of tape) { if (o.length && o.at(-2) === k) o[o.length - 1]++; else o.push(k, 1); } return o; }

export function solve() {
  const t = Date.now(), r = record(console.log, +(process.env.FIRST || 0));
  if (process.env.FIRST) return;
  // 확인: 처음부터 녹화만으로 엔딩까지
  const m = new GB.Machine(rom); let ending = -1; m.breakpoints.add(sym.EndingScreen);
  for (let i = 0; i < r.tape.length; i++) { m.setButtons(r.tape[i]); if (m.runFrame() === 'break') { ending = i; m.breakpoints.clear(); m.runFrame(); } }
  if (ending < 0) throw new Error('재생이 엔딩에 닿지 않았어요');
  fs.writeFileSync(path.join(ROOT, 'game/demo.json'), JSON.stringify({ frames: r.tape.length, ending, stages: r.stages, keys: pack(r.tape) }));
  console.log(`녹화 ${r.tape.length}프레임, 엔딩은 ${ending}프레임째, 탐색 ${((Date.now() - t) / 1000).toFixed(0)}초`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.join(ROOT, 'tools/solve.mjs')) solve();
