// Procedural Web Audio API synthesizer — zero external audio assets.
// Maps the Phase Resonance gauge (-3..+3) onto a warm harmonic scale.

const PHASE_FREQ = {
  '-3': 196.0, // G3
  '-2': 246.94, // B3
  '-1': 293.66, // D4
  '0': 392.0, // G4
  '1': 493.88, // B4
  '2': 587.33, // D5
  '3': 783.99, // G5
};

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    try {
      this.muted = localStorage.getItem('rs_muted') === '1';
    } catch {
      this.muted = false;
    }
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    try {
      localStorage.setItem('rs_muted', this.muted ? '1' : '0');
    } catch {
      // ignore
    }
    if (!this.muted) this.unlock();
    return this.muted;
  }

  _ready() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return false;
    return true;
  }

  _tone({ freq = 440, type = 'sine', dur = 0.14, gain = 0.08, endFreq = null, delay = 0 }) {
    if (!this._ready()) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + Math.min(0.015, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise({ dur = 0.07, gain = 0.04, freq = 1400, q = 1.2, delay = 0 }) {
    if (!this._ready()) return;
    const sr = this.ctx.sampleRate;
    const len = Math.max(1, Math.floor(sr * dur));
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = this.ctx.createGain();
    const t0 = this.ctx.currentTime + delay;
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start(t0);
  }

  click() {
    this._tone({ freq: 620, endFreq: 480, type: 'triangle', dur: 0.05, gain: 0.04 });
  }

  cardHover() {
    this._noise({ dur: 0.03, gain: 0.015, freq: 2400, q: 1.8 });
  }

  cardDraw() {
    this._noise({ dur: 0.06, gain: 0.026, freq: 1650, q: 1.0 });
    this._tone({ freq: 380, endFreq: 520, type: 'sine', dur: 0.06, gain: 0.018 });
  }

  cardPlay(cardType = 'attack') {
    if (cardType === 'attack') {
      this._noise({ dur: 0.08, gain: 0.045, freq: 1200, q: 0.9 });
      this._tone({ freq: 210, endFreq: 90, type: 'triangle', dur: 0.12, gain: 0.07 });
    } else if (cardType === 'skill') {
      this._tone({ freq: 440, endFreq: 587, type: 'sine', dur: 0.14, gain: 0.05 });
    } else {
      this._tone({ freq: 294, type: 'triangle', dur: 0.25, gain: 0.06 });
      this._tone({ freq: 440, type: 'sine', dur: 0.3, gain: 0.05, delay: 0.04 });
      this._tone({ freq: 587, type: 'sine', dur: 0.35, gain: 0.05, delay: 0.08 });
    }
  }

  hit(amount = 6) {
    const scale = Math.min(1.6, 0.7 + amount / 18);
    this._tone({ freq: 165 / Math.min(1.3, scale * 0.8), endFreq: 48, type: 'sine', dur: 0.14 * scale, gain: 0.11 * Math.min(1.2, scale) });
    this._noise({ dur: 0.07 * scale, gain: 0.05 * Math.min(1.2, scale), freq: 900, q: 0.8 });
  }

  block() {
    this._tone({ freq: 520, endFreq: 460, type: 'triangle', dur: 0.11, gain: 0.05 });
    this._tone({ freq: 780, endFreq: 720, type: 'sine', dur: 0.09, gain: 0.03 });
  }

  phaseShift(toPhase = 0) {
    const f = PHASE_FREQ[String(Math.max(-3, Math.min(3, toPhase)))] || 392;
    this._tone({ freq: f, type: 'sine', dur: 0.22, gain: 0.055 });
    this._tone({ freq: f * 2, type: 'sine', dur: 0.11, gain: 0.02 });
  }

  chord() {
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((f, i) => {
      this._tone({ freq: f, type: 'sine', dur: 0.48, gain: 0.06, delay: i * 0.035 });
      this._tone({ freq: f * 2, type: 'triangle', dur: 0.22, gain: 0.018, delay: i * 0.035 });
    });
  }

  shatter() {
    this._noise({ dur: 0.24, gain: 0.08, freq: 2800, q: 0.7 });
    this._tone({ freq: 140, endFreq: 42, type: 'sawtooth', dur: 0.28, gain: 0.07 });
    [987, 1318, 1760, 1175].forEach((f, i) => {
      this._tone({ freq: f, endFreq: f * 0.7, type: 'triangle', dur: 0.2, gain: 0.04, delay: i * 0.025 });
    });
  }

  heal() {
    [392, 523.25, 659.25].forEach((f, i) => {
      this._tone({ freq: f, type: 'sine', dur: 0.28, gain: 0.045, delay: i * 0.06 });
    });
  }

  gold() {
    this._tone({ freq: 987, type: 'sine', dur: 0.09, gain: 0.04 });
    this._tone({ freq: 1318, type: 'sine', dur: 0.16, gain: 0.045, delay: 0.05 });
  }

  victory() {
    [392, 493.88, 587.33, 783.99].forEach((f, i) => {
      this._tone({ freq: f, type: 'triangle', dur: 0.42, gain: 0.065, delay: i * 0.11 });
    });
  }

  defeat() {
    [293.66, 261.63, 220.0, 164.81].forEach((f, i) => {
      this._tone({ freq: f, type: 'sine', dur: 0.55, gain: 0.065, delay: i * 0.16 });
    });
  }
}
