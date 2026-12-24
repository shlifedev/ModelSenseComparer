/*
 * Procedural WebAudio nocturnal score for 「낱자로 내리는 밤」
 * Tempo: 72 BPM -> 1 beat = 5/6 s (0.833333s), 18 bars x 4 beats = 72 beats = 60.000s exact.
 * Harmonic arc:
 *   Bars 1–3   (0.00–10.00s):  Rain droplets (D pentatonic minor: D F G A C) + quiet D2 breath
 *   Bars 4–7.5 (10.00–22.50s): Roof / window / shoulder chimes + warm fifth bass (D2–A2) + morph shimmer
 *   Bars 7.5–11(22.50–33.33s): Calling-and-answering intervals + gentle nocturnal heartbeat pulse
 *   Bars 11–14 (33.33–46.67s): Arpeggiated gathering chords rising into suspended anticipation (Bb->C->D)
 *   Bars 15–18 (46.67–60.00s): Sunrise resolution on Beat 56 (46.667s) — radiant Dadd9 / F# morning chord!
 */

export const BPM = 72;
export const BEAT_SEC = 60 / BPM; // 5/6 s = 0.833333...
export const DURATION = 60.0;

export function beatToSec(beat) {
  return beat * BEAT_SEC;
}

const NOTE_HZ = {
  D2: 73.416, A2: 110.00, Bb2: 116.54, C3: 130.81, D3: 146.83, E3: 164.81,
  F3: 174.61, Fs3: 185.00, G3: 196.00, A3: 220.00, Bb3: 233.08, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00,
  A4: 440.00, C5: 523.25, D5: 587.33, E5: 659.25, Fs5: 739.99, A5: 880.00,
};

function buildScoreEvents() {
  const ev = [];
  const add = (beat, type, note, dur, gain, pan = 0) => {
    const t = beatToSec(beat);
    if (t < 0 || t > DURATION) return;
    ev.push({ beat, time: t, type, freq: NOTE_HZ[note] || 220, dur, gain, pan });
  };

  // --- Scene 1 (Beats 0..12): 밤은 낱자로 내린다 ---
  add(0.0, 'pad', 'D3', 10.5, 0.055, -0.1);
  add(0.0, 'pad', 'A3', 10.5, 0.032, 0.15);
  // Subtle opening droplet & hero '밤' landing + fracture
  add(0.5, 'drop', 'A4', 1.6, 0.06, -0.35);
  add(1.5, 'drop', 'F4', 1.8, 0.065, 0.25);
  add(2.0, 'bell', 'D4', 2.8, 0.11, 0.0);    // hero '밤' lands
  add(3.0, 'pluck', 'A4', 1.5, 0.08, -0.2);  // '밤' fractures into ㅂ ㅏ ㅁ
  add(3.25, 'pluck', 'F4', 1.3, 0.065, 0.0);
  add(3.5, 'pluck', 'D4', 1.4, 0.07, 0.25);
  // Line 1 syllables dropping into place (beats 4.0..6.5)
  const s1Notes = ['D4', 'E4', 'F4', 'A4', 'G4', 'A4', 'C5', 'D5'];
  s1Notes.forEach((n, i) => {
    add(4.0 + i * 0.35, 'pluck', n, 1.3, 0.065, -0.55 + i * 0.15);
  });
  add(6.0, 'bell', 'A4', 3.4, 0.08, 0.0);    // hold chime
  add(8.0, 'drop', 'D5', 1.8, 0.045, 0.35);
  add(9.0, 'pluck', 'C5', 1.5, 0.05, -0.3);
  add(10.0, 'drop', 'G4', 1.4, 0.045, 0.2);

  // --- Scene 2 (Beats 12..27): 지붕에 ㅂ, 창틀에 ㅏ, 네 어깨에 ㅁ ---
  add(12.0, 'pad', 'D2', 11.2, 0.075, 0.0);
  add(12.0, 'pad', 'A2', 11.2, 0.045, -0.15);
  add(12.0, 'pad', 'F3', 11.2, 0.032, 0.2);
  // Three signature architectural landings
  add(12.0, 'wood', 'D4', 0.35, 0.13, -0.45); // 지붕에 ㅂ lands on roof
  add(12.0, 'bell', 'A4', 2.4, 0.095, -0.45);
  add(14.0, 'wood', 'F4', 0.35, 0.125, 0.0);  // 창틀에 ㅏ locks in window
  add(14.0, 'bell', 'C5', 2.4, 0.095, 0.0);
  add(16.0, 'wood', 'E4', 0.35, 0.12, 0.45);  // 네 어깨에 ㅁ rests on shoulder
  add(16.0, 'bell', 'D5', 3.0, 0.10, 0.45);
  // Gentle rain ticks during hold
  [17.5, 18.5, 19.5, 20.5, 21.5].forEach((b, i) => {
    add(b, 'drop', i % 2 === 0 ? 'A4' : 'G4', 1.4, 0.045, i % 2 === 0 ? -0.3 : 0.3);
  });
  // Hero stroke morph bridge ㅁ -> ㅂ -> ㅍ -> disperse (Beats 23..27)
  add(22.5, 'shimmer', 'A3', 1.2, 0.055, 0.0);
  add(23.0, 'bell', 'D4', 1.8, 0.115, 0.0);   // hero ㅁ centers
  add(24.0, 'bell', 'G4', 1.9, 0.125, 0.0);   // ㅁ -> ㅂ morph
  add(24.0, 'pulse', 'D2', 0.45, 0.12, 0.0);
  add(25.0, 'bell', 'A4', 2.0, 0.13, 0.0);    // ㅂ -> ㅍ morph
  add(25.0, 'pulse', 'A2', 0.45, 0.10, 0.0);
  add(26.0, 'pluck', 'D5', 1.8, 0.095, -0.2); // scatter into Scene 3
  add(26.5, 'pluck', 'C5', 1.5, 0.075, 0.25);

  // --- Scene 3 (Beats 27..40): 흩어진 것들은 서로를 부르고 ---
  add(27.0, 'pad', 'Bb2', 6.5, 0.058, -0.15);
  add(27.0, 'pad', 'F3', 6.5, 0.042, 0.2);
  add(27.0, 'pad', 'C4', 6.5, 0.028, -0.1);
  // Call-and-response paired fifths/fourths
  const callPairs = [
    [27.5, 'D4', 'A4', -0.5, 0.5],
    [28.5, 'E4', 'A4', 0.45, -0.45],
    [29.5, 'F4', 'C5', -0.55, 0.4],
    [30.5, 'G4', 'D5', 0.5, -0.35],
    [31.5, 'A4', 'E5', -0.3, 0.3],
  ];
  callPairs.forEach(([b, n1, n2, p1, p2]) => {
    add(b, 'pluck', n1, 1.3, 0.075, p1);
    add(b + 0.4, 'pluck', n2, 1.5, 0.07, p2);
  });
  // Soft heartbeat pulse throughout Scene 3
  for (let b = 27; b < 40; b++) {
    add(b, 'pulse', b % 4 === 0 ? 'D2' : 'A2', 0.35, b % 4 === 0 ? 0.105 : 0.055, 0.0);
  }
  add(32.5, 'bell', 'F4', 2.8, 0.095, -0.1); // Line 3 locked readable
  add(32.5, 'bell', 'C5', 2.8, 0.085, 0.1);
  add(33.5, 'pad', 'C3', 6.8, 0.055, 0.15);
  add(33.5, 'pad', 'G3', 6.8, 0.036, -0.15);
  add(35.0, 'drop', 'D5', 1.8, 0.055, -0.3);
  add(37.0, 'drop', 'A4', 1.8, 0.055, 0.3);
  add(38.5, 'pluck', 'G4', 1.5, 0.07, -0.2);
  add(39.0, 'pluck', 'A4', 1.5, 0.075, 0.2);

  // --- Scene 4 (Beats 40..56): 부르다 보면 말이 된다 ---
  // Hero '밤' ㅂ -> '부' ㅂ morph at Beat 40 (33.33s)!
  add(40.0, 'pad', 'D3', 8.0, 0.068, 0.0);
  add(40.0, 'pad', 'A3', 8.0, 0.045, -0.2);
  add(40.0, 'pad', 'E4', 8.0, 0.025, 0.2);
  add(40.0, 'bell', 'D4', 2.4, 0.125, -0.2); // 밤-ㅂ -> 부-ㅂ opens up
  add(40.0, 'pulse', 'D2', 0.45, 0.13, 0.0);
  add(41.0, 'bell', 'A4', 2.2, 0.11, 0.2);

  // Syllables snapping on beat steps (Beats 42..45.5)
  const s4Arp = ['D4', 'F4', 'A4', 'C5', 'D4', 'G4', 'A4', 'D5', 'E5'];
  s4Arp.forEach((n, i) => {
    add(42.0 + i * 0.42, 'pluck', n, 1.6, 0.072, -0.45 + i * 0.11);
    if (i % 2 === 0) add(42.0 + i * 0.42, 'wood', 'A3', 0.18, 0.055, -0.3 + i * 0.08);
  });

  // Building harmonic tension toward dawn (Beats 48..55)
  add(48.0, 'pad', 'Bb2', 4.5, 0.068, -0.15);
  add(48.0, 'pad', 'F3', 4.5, 0.048, 0.15);
  add(48.0, 'pad', 'A3', 4.5, 0.036, 0.0);
  add(52.0, 'pad', 'C3', 3.9, 0.072, 0.0);
  add(52.0, 'pad', 'G3', 3.9, 0.052, -0.15);
  add(52.0, 'pad', 'D4', 3.9, 0.038, 0.15);

  for (let b = 40; b < 55; b++) {
    const prog = (b - 40) / 15;
    add(b, 'pulse', b % 4 === 0 ? 'D2' : 'A2', 0.36, 0.075 + prog * 0.045, 0.0);
  }
  add(53.0, 'bell', 'G4', 1.8, 0.09, -0.2);   // 되 + 면 slide together
  add(54.0, 'bell', 'A4', 1.6, 0.095, 0.2);
  // Beat 55: last raindrop comma ',' then breath!
  add(55.0, 'drop', 'E5', 1.4, 0.11, 0.0);

  // --- Scene 5 (Beats 56..72): 말이 되면, 아침 ---
  // Beat 56 (46.667s): RADIANT DAWN INVERSION — warm Dadd9 / major third F# blooms!
  add(56.0, 'pad', 'D3', 13.5, 0.088, 0.0);
  add(56.0, 'pad', 'Fs3', 13.5, 0.055, -0.2);
  add(56.0, 'pad', 'A3', 13.5, 0.055, 0.2);
  add(56.0, 'pad', 'E4', 12.0, 0.040, -0.12);
  add(56.0, 'bell', 'D4', 5.2, 0.135, -0.25);
  add(56.0, 'bell', 'Fs4', 5.2, 0.105, 0.25);
  add(56.0, 'bell', 'A4', 5.6, 0.095, 0.0);
  add(56.0, 'bell', 'D5', 6.2, 0.082, 0.15);
  add(56.0, 'shimmer', 'E5', 4.5, 0.05, 0.0);

  // Morning word '아침' rises softly
  add(57.8, 'pluck', 'Fs4', 2.8, 0.08, -0.15);
  add(58.6, 'pluck', 'A4', 3.0, 0.085, 0.15);
  add(59.4, 'bell', 'E5', 4.2, 0.08, 0.0);

  // Seal stamp quiet resonance (Beat 62)
  add(62.0, 'wood', 'D4', 0.25, 0.09, 0.35);
  add(62.0, 'bell', 'Fs5', 5.5, 0.068, 0.35);

  // Final morning exhale shimmer
  add(65.5, 'pluck', 'A4', 4.0, 0.05, -0.2);
  add(67.0, 'bell', 'D5', 4.8, 0.052, 0.0);

  ev.sort((a, b) => a.time - b.time);
  return ev;
}

export class NocturnalAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.reverb = null;
    this.events = buildScoreEvents();
    this.muted = false;
    this.playing = false;
    this.nextIdx = 0;
    this.timelineAnchor = 0;
    this.audioAnchor = 0;
    this.timer = null;
    this.activeNodes = new Set();
  }

  ensureContext() {
    if (this.ctx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    try {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.72;

      // Subtle synthesized convolution reverb (impulse generated procedurally — zero files!)
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 2.2);
      const ir = this.ctx.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch++) {
        const data = ir.getChannelData(ch);
        let seed = ch === 0 ? 1337 : 7331;
        for (let i = 0; i < len; i++) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const n = (seed / 0xffffffff) * 2 - 1;
          data[i] = n * Math.pow(1 - i / len, 2.8) * 0.45;
        }
      }
      this.reverb = this.ctx.createConvolver();
      this.reverb.buffer = ir;
      const revGain = this.ctx.createGain();
      revGain.gain.value = 0.42;

      this.dry = this.ctx.createGain();
      this.dry.gain.value = 0.85;

      this.dry.connect(this.master);
      this.reverb.connect(revGain);
      revGain.connect(this.master);
      this.master.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  setMuted(m) {
    this.muted = m;
    if (this.master && this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(m ? 0 : 0.72, now, 0.04);
    }
  }

  start(currentT) {
    if (!this.ensureContext()) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.stopVoices();
    this.playing = true;
    this.timelineAnchor = currentT;
    this.audioAnchor = this.ctx.currentTime;
    this.nextIdx = this.events.findIndex((e) => e.time >= currentT - 0.02);
    if (this.nextIdx === -1) this.nextIdx = this.events.length;
    if (!this.timer) {
      this.timer = setInterval(() => this._tick(), 30);
    }
    this._tick();
  }

  syncTime(currentT) {
    if (!this.playing || !this.ctx) return;
    this.timelineAnchor = currentT;
    this.audioAnchor = this.ctx.currentTime;
  }

  seek(newT) {
    if (!this.playing) return;
    this.start(newT);
  }

  pause() {
    this.playing = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.stopVoices();
  }

  stopVoices() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const node of this.activeNodes) {
      try {
        if (node.stop) node.stop(now + 0.03);
      } catch {
        // already stopped
      }
    }
    this.activeNodes.clear();
  }

  _tick() {
    if (!this.playing || !this.ctx) return;
    const lookAhead = 0.16;
    const curTimelineT = this.timelineAnchor + (this.ctx.currentTime - this.audioAnchor);
    while (this.nextIdx < this.events.length) {
      const ev = this.events[this.nextIdx];
      if (ev.time > curTimelineT + lookAhead) break;
      const when = Math.max(this.ctx.currentTime, this.audioAnchor + (ev.time - this.timelineAnchor));
      this._trigger(ev, when);
      this.nextIdx++;
    }
  }

  _trigger(ev, when) {
    const ctx = this.ctx;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) pan.pan.value = Math.max(-1, Math.min(1, ev.pan || 0));
    const destDry = pan || this.dry;
    if (pan) {
      pan.connect(this.dry);
      pan.connect(this.reverb);
    }

    const track = (osc) => {
      this.activeNodes.add(osc);
      osc.onended = () => this.activeNodes.delete(osc);
    };

    if (ev.type === 'pad') {
      const osc = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(ev.freq, when);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(ev.freq * 2.4, when);
      filt.frequency.exponentialRampToValueAtTime(ev.freq * 1.4, when + ev.dur);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(ev.gain, when + Math.min(1.8, ev.dur * 0.25));
      g.gain.setValueAtTime(ev.gain, when + ev.dur * 0.72);
      g.gain.exponentialRampToValueAtTime(0.0001, when + ev.dur);
      osc.connect(filt);
      filt.connect(g);
      g.connect(destDry);
      if (!pan) g.connect(this.reverb);
      osc.start(when);
      osc.stop(when + ev.dur + 0.05);
      track(osc);
      return;
    }

    if (ev.type === 'bell' || ev.type === 'shimmer') {
      // Soft glass-bell FM synthesis
      const car = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modG = ctx.createGain();
      const g = ctx.createGain();
      car.type = 'sine';
      mod.type = 'sine';
      car.frequency.setValueAtTime(ev.freq, when);
      mod.frequency.setValueAtTime(ev.freq * (ev.type === 'shimmer' ? 3.0 : 2.0), when);
      modG.gain.setValueAtTime(ev.freq * 0.35, when);
      modG.gain.exponentialRampToValueAtTime(1.0, when + ev.dur * 0.45);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(ev.gain, when + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, when + ev.dur);
      mod.connect(modG);
      modG.connect(car.frequency);
      car.connect(g);
      g.connect(destDry);
      if (!pan) g.connect(this.reverb);
      car.start(when);
      mod.start(when);
      car.stop(when + ev.dur + 0.06);
      mod.stop(when + ev.dur + 0.06);
      track(car);
      track(mod);
      return;
    }

    if (ev.type === 'pluck' || ev.type === 'drop') {
      const osc = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = ev.type === 'pluck' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(ev.freq, when);
      if (ev.type === 'drop') {
        osc.frequency.exponentialRampToValueAtTime(ev.freq * 0.992, when + ev.dur);
      }
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(ev.type === 'pluck' ? ev.freq * 4.5 : ev.freq * 3, when);
      filt.frequency.exponentialRampToValueAtTime(Math.max(180, ev.freq * 1.1), when + ev.dur * 0.7);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(ev.gain, when + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, when + ev.dur);
      osc.connect(filt);
      filt.connect(g);
      g.connect(destDry);
      if (!pan) g.connect(this.reverb);
      osc.start(when);
      osc.stop(when + ev.dur + 0.05);
      track(osc);
      return;
    }

    if (ev.type === 'wood') {
      // Quiet wooden-clack / raindrop-on-eaves resonant ping
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(ev.freq * 1.25, when);
      osc.frequency.exponentialRampToValueAtTime(ev.freq * 0.72, when + 0.08);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(ev.gain, when + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, when + ev.dur);
      osc.connect(g);
      g.connect(destDry);
      if (!pan) g.connect(this.reverb);
      osc.start(when);
      osc.stop(when + ev.dur + 0.04);
      track(osc);
      return;
    }

    if (ev.type === 'pulse') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(ev.freq * 1.35, when);
      osc.frequency.exponentialRampToValueAtTime(ev.freq * 0.65, when + 0.14);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(ev.gain, when + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, when + ev.dur);
      osc.connect(g);
      g.connect(destDry);
      if (!pan) g.connect(this.reverb);
      osc.start(when);
      osc.stop(when + ev.dur + 0.04);
      track(osc);
    }
  }
}
