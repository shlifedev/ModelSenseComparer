// 소리는 전부 WebAudio로 만든다. 박자 시간표(cue)를 지나칠 때 한 번씩 울린다.
import { BEAT } from './scene/cuts.js';

const clampN = (x, a, b) => Math.max(a, Math.min(b, x));
export class Audio {
  constructor() { this.ctx = null; this.muted = false; this.lastPad = 0; }
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      try { this.ctx = new AC(); } catch { return; }
      const c = this.ctx; this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.8;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5;
      this.master.connect(comp); comp.connect(c.destination);
      // 울림: 감쇠하는 잡음을 임펄스로 쓴다
      const len = c.sampleRate * 2.6, ir = c.createBuffer(2, len, c.sampleRate);
      for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
      this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.34; this.rev.connect(rg); rg.connect(this.master);
      this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const n = this.noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
      this.bus = this.#bus();
    }
    if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume();
  }
  #bus() { const g = this.ctx.createGain(); g.connect(this.master); g.connect(this.rev); return g; }
  setMuted(m) { this.muted = m; if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.03); }
  pause() { this.ctx?.suspend(); }
  resume() { if (this.ctx && !document.hidden) this.ctx.resume(); }
  // 건너뛰면 울리던 소리를 거두고 새 버스로 갈아 끼운다
  cut(fade = 0.15) {
    if (!this.ctx) return; const old = this.bus; old.gain.setTargetAtTime(0, this.ctx.currentTime, fade / 3); setTimeout(() => old.disconnect(), 900); this.bus = this.#bus();
  }
  get ok() { return this.ctx && this.ctx.state === 'running' && !this.muted; }
  env(g, v, a, d, t0) { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d); }
  tone(f, v, d, { type = 'sine', a = 0.004, to = null, at = 0 } = {}) {
    if (!this.ok) return; const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + a + d); this.env(g, v, a, d, t); o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + a + d + 0.05);
  }
  hiss(v, d, { f = 1200, q = 0.8, type = 'bandpass', a = 0.005, to = null, at = 0 } = {}) {
    if (!this.ok) return; const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + a + d); this.env(g, v, a, d, t);
    s.connect(b); b.connect(g); g.connect(this.bus); s.start(t, Math.random()); s.stop(t + a + d + 0.05);
  }
  pad(speed = 1) { if (!this.ok) return; const n = this.ctx.currentTime; if (n - this.lastPad < 0.055) return; this.lastPad = n; const r = Math.random(); this.tone(96 + r * 26, 0.30 * clampN(speed, 0.5, 1.2), 0.10, { to: 52 }); this.hiss(0.11, 0.05, { f: 700 + r * 500, q: 0.6 }); }
  paper() { this.hiss(0.16, 0.42, { f: 2600, to: 900, q: 0.5, a: 0.05 }); this.hiss(0.07, 0.2, { f: 5200, q: 0.8, a: 0.02, at: 0.1 }); }
  land(g) { this.hiss(0.2, 0.16, { f: 420, q: 0.5 }); this.tone(g >= 5 ? 58 : g === 4 ? 66 : 74, 0.26, 0.5, { to: 44 }); }
  seal(i, top) { this.tone(170, 0.5, 0.13, { to: 60 }); this.hiss(0.24, 0.05, { f: 1700 }); if (top) this.pluck([293.7, 329.6, 392, 440, 587.3][i % 5], 0.22); }
  pluck(f, v = 0.25, at = 0) { this.tone(f, v, 1.1, { type: 'triangle', a: 0.003, at }); this.tone(f * 2.005, v * 0.35, 0.6, { a: 0.002, at }); this.hiss(v * 0.4, 0.02, { f: f * 5, at }); }
  gong(v = 0.5, f = 82) { for (const [k, g, d] of [[1, 1, 4], [1.51, 0.5, 3], [2.13, 0.42, 2.4], [2.92, 0.3, 1.8], [4.07, 0.2, 1.1], [5.6, 0.12, 0.7]]) this.tone(f * k, v * g * 0.5, d, { a: 0.012 }); this.hiss(v * 0.14, 0.9, { f: 900, a: 0.03 }); }
  // 범종: 살짝 어긋난 두 음이 맥놀이를 만든다
  bell(v = 0.6) { for (const [f, g, d] of [[64, 1, 7], [65.0, 0.9, 7], [168, 0.55, 5], [169.1, 0.5, 5], [360, 0.26, 2.6], [477, 0.17, 1.8], [702, 0.09, 1.1]]) this.tone(f, v * g * 0.36, d, { a: 0.01 }); this.hiss(v * 0.12, 0.10, { f: 380 }); }
  roar() {
    if (!this.ok) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), o2 = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), g = c.createGain(), f = c.createBiquadFilter();
    o.type = 'sawtooth'; o2.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(124, t + 0.35); o.frequency.exponentialRampToValueAtTime(46, t + 1.3); o2.frequency.setValueAtTime(73, t); o2.frequency.linearRampToValueAtTime(131, t + 0.35); o2.frequency.exponentialRampToValueAtTime(44, t + 1.3);
    l.frequency.value = 31; lg.gain.value = 0.35; const am = c.createGain(); am.gain.value = 0.65; l.connect(lg); lg.connect(am.gain); f.type = 'bandpass'; f.frequency.setValueAtTime(340, t); f.frequency.linearRampToValueAtTime(880, t + 0.4); f.frequency.exponentialRampToValueAtTime(240, t + 1.3); f.Q.value = 0.9; this.env(g, 0.95, 0.09, 1.2, t);
    o.connect(am); o2.connect(am); am.connect(f); f.connect(g); g.connect(this.bus); for (const x of [o, o2, l]) { x.start(t); x.stop(t + 1.5); } this.hiss(0.4, 1.0, { f: 620, to: 260, a: 0.1, q: 0.5 });
  }
  deok(v = 0.5) { this.tone(128, v, 0.22, { to: 66 }); this.hiss(v * 0.45, 0.05, { f: 2100 }); }
  kung(v = 0.6) { this.tone(92, v, 0.34, { to: 48 }); }
  drone(f, v, d) { this.tone(f, v, d, { a: d * 0.35 }); this.tone(f * 1.498, v * 0.4, d, { a: d * 0.4 }); }
}

// 박자 종류별 시간표: [시각, 소리]
export function cuesFor(beat, plan, hint) {
  const r = plan.results[beat.slot], list = [], at = (t, f) => list.push([t, f]);
  const seals = (n, t0 = 0.15) => { for (let i = 0; i < n; i++) at(t0 + i * 0.17, (a) => a.seal(i, n >= 4)); };
  switch (beat.type) {
    case 'lay': at(0.02, (a) => a.paper()); at(0.5, (a) => a.land(hint)); break;
    case 'move': at(0, (a) => a.hiss(0.07, 0.2, { f: 1500, to: 700, a: 0.04 })); if (beat.slot === 4) { const rest = Math.max(...plan.results.slice(4).map((x) => x.rarity)); if (rest >= 4) at(0.1, (a) => a.pluck(rest === 5 ? 587.3 : 440, 0.16)); } break;
    case 'pop3': at(0, (a) => { a.seal(0, false); a.pluck([293.7, 329.6, 392, 440, 493.9][beat.slot % 5], 0.12); }); break;
    case 'pop4': at(0, (a) => { a.gong(0.42, 110); a.hiss(0.3, 0.3, { f: 900, to: 3000 }); }); [392, 440, 587.3].forEach((f, i) => at(0.1 + i * 0.11, (a) => a.pluck(f, 0.24))); break;
    case 'seal': seals(r.fake ? 4 : r.rarity); break;
    case 'break': at(0.85, (a) => a.hiss(0.16, 0.3, { f: 3000, to: 500 })); at(1.4, (a) => a.drone(49, 0.4, 2.6)); for (let i = 0; i < 6; i++) at(1.5 + i * 0.21, (a) => a.tone(900 - i * 60, 0.06, 0.12, { to: 420 })); at(2.9, (a) => { a.hiss(0.5, 0.6, { f: 300, to: 120, q: 0.4 }); }); at(3.42, (a) => { a.gong(0.9, 73); a.seal(4, true); a.kung(0.9); }); break;
    case 'page': if (r.rarity === 4) { at(0.3, (a) => { a.gong(0.5, 98); }); [392, 440, 587.3, 784].forEach((f, i) => at(0.36 + i * 0.12, (a) => a.pluck(f, 0.24))); } else [293.7, 392, 440].forEach((f, i) => at(0.1 + i * 0.13, (a) => a.pluck(f, 0.2))); break;
    case 'hush': at(0.5, (a) => a.hiss(0.14, 0.4, { f: 2600, to: 400 })); at(1.0, (a) => { a.drone(41, 0.42, 2.4); a.hiss(0.12, 2, { f: 240, to: 900, a: 1.2 }); }); break;
    case 'carve': at(0, (a) => a.drone(55, 0.5, 2.4)); for (let i = 0; i < 9; i++) at(0.1 + i * 0.2, (a) => a.hiss(0.18 + i * 0.02, 0.06, { f: 2200 + (i % 3) * 500, q: 2 })); at(1.9, (a) => a.gong(0.9, 73)); break;
    case 'cut':
      if (r.id === 'seori') { at(0.35, (a) => a.drone(38, 0.42, 1.6)); at(1.15, (a) => a.hiss(0.2, 0.6, { f: 380, a: 0.2 })); for (let t = 1.92; t < 4.25; t += 0.2) at(t, (a) => { a.kung(0.35 + (t - 1.9) * 0.18); if (t > 2.6) a.hiss(0.12, 0.07, { f: 520 }); }); at(4.3, (a) => a.cut(0.04)); for (let i = 0; i < 3; i++) at(4.92 + i * 0.12, (a) => a.hiss(0.5, 0.16, { f: 3600, to: 800, q: 0.7 })); at(5.72, (a) => a.roar()); at(7.02, (a) => a.cut(0.05)); at(7.15, (a) => { a.gong(0.9, 65); a.hiss(0.16, 2.6, { f: 700, to: 300, a: 0.5 }); }); at(8.35, (a) => { a.pluck(196, 0.3); a.pluck(293.7, 0.24, 0.16); }); }
      if (r.id === 'yeoul') { at(0.1, (a) => { a.hiss(0.35, 1.2, { f: 1200, to: 180, a: 0.05, q: 0.4 }); a.drone(49, 0.3, 6); }); for (let i = 0; i < 9; i++) at(0.5 + i * 0.62, (a) => a.tone(520 + (i * 137) % 400, 0.04, 0.14, { to: 1100 })); at(6.3, (a) => a.bell(0.85)); at(7.9, (a) => a.bell(0.6)); at(9.7, (a) => a.bell(0.95)); [[8.4, 293.7], [8.9, 349.2], [9.5, 440], [10.4, 523.3], [11.0, 587.3]].forEach(([t, f]) => at(t, (a) => a.tone(f, 0.10, 2.4, { a: 0.4 }))); }
      if (r.id === 'bari') { for (let b = 0; b * BEAT < 11.7; b++) { const t = b * BEAT; if (t > 5.3 && t < 6.3) continue; at(t, (a) => a.kung(0.5)); at(t + BEAT * 0.34, (a) => a.deok(0.22)); at(t + BEAT * 0.67, (a) => a.deok(b % 2 ? 0.42 : 0.24)); if (t < 5.3 || t > 6.4) at(t, (a) => a.pluck([293.7, 349.2, 392, 440, 523.3, 440, 392, 349.2][b % 8], 0.15)); } at(6.0, (a) => a.hiss(0.10, 0.4, { f: 6000, a: 0.3 })); at(6.44, (a) => { a.gong(0.8, 131); for (let i = 0; i < 7; i++) a.tone(2100 + i * 170, 0.05, 0.5, { at: i * 0.03 }); }); }
      break;
    default:
  }
  return list.sort((a, b) => a[0] - b[0]);
}
