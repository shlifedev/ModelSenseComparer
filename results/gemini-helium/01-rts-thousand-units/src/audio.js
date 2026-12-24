// Procedural Web Audio synthesizer with polyphony throttling (zero external files).
import { PROJ_BULLET, PROJ_RAIL, PROJ_AUTO, PROJ_SHELL, PROJ_MORTAR, PROJ_TURRET } from './sim/defs.js';

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.comp = null;
    this.noiseBuf = null;
    this.muted = false;
    this.lastPlayed = new Map();
    this.volume = 0.28;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -16;
      this.comp.knee.value = 18;
      this.comp.ratio.value = 6;
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.comp.connect(this.master);
      this.master.connect(this.ctx.destination);

      // Shared white noise buffer for gunfire & explosions
      const len = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, len, len);
      const data = buf.getChannelData(0);
      let s = 1234567;
      for (let i = 0; i < len; i++) {
        s = (Math.imul(s, 1664525) + 1013904223) | 0;
        data[i] = ((s >>> 8) / 0x800000) - 1;
      }
      this.noiseBuf = buf;
    } catch (_) {
      this.ctx = null;
    }
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.master) this.master.gain.value = this.muted ? 0 : this.volume;
  }

  _canPlay(key, minMs) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return false;
    const now = performance.now();
    const prev = this.lastPlayed.get(key) || 0;
    if (now - prev < minMs) return false;
    this.lastPlayed.set(key, now);
    return true;
  }

  _tone(freq0, freq1, dur, type, gainVal, delay = 0) {
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq1), t + dur);
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.comp);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noise(dur, filterFreq, gainVal, filterType = 'lowpass', delay = 0) {
    if (!this.noiseBuf) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(filterFreq, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(60, filterFreq * 0.25), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.comp);
    src.start(t, Math.random() * 0.5, dur + 0.02);
  }

  playShot(projType, distScale = 1) {
    const vol = Math.max(0.05, Math.min(1, distScale));
    if (projType === PROJ_BULLET) {
      if (!this._canPlay('bullet', 68)) return;
      this._noise(0.045, 2200, 0.08 * vol, 'bandpass');
    } else if (projType === PROJ_RAIL) {
      if (!this._canPlay('rail', 95)) return;
      this._tone(1320, 180, 0.14, 'sawtooth', 0.07 * vol);
      this._tone(660, 110, 0.12, 'triangle', 0.05 * vol);
    } else if (projType === PROJ_AUTO) {
      if (!this._canPlay('auto', 75)) return;
      this._noise(0.06, 1200, 0.1 * vol, 'bandpass');
      this._tone(240, 80, 0.05, 'square', 0.04 * vol);
    } else if (projType === PROJ_SHELL) {
      if (!this._canPlay('shell', 110)) return;
      this._noise(0.16, 620, 0.18 * vol, 'lowpass');
      this._tone(145, 38, 0.18, 'triangle', 0.16 * vol);
    } else if (projType === PROJ_MORTAR) {
      if (!this._canPlay('mortar', 180)) return;
      this._noise(0.22, 480, 0.16 * vol, 'lowpass');
      this._tone(110, 42, 0.25, 'sine', 0.14 * vol);
    } else if (projType === PROJ_TURRET) {
      if (!this._canPlay('turret', 100)) return;
      this._noise(0.08, 1600, 0.11 * vol, 'bandpass');
      this._tone(360, 110, 0.08, 'sawtooth', 0.05 * vol);
    }
  }

  playBlast(big = false, distScale = 1) {
    const vol = Math.max(0.06, Math.min(1, distScale));
    if (!this._canPlay(big ? 'bigblast' : 'blast', big ? 130 : 95)) return;
    this._noise(big ? 0.36 : 0.2, big ? 420 : 680, (big ? 0.26 : 0.16) * vol, 'lowpass');
    this._tone(big ? 92 : 120, 26, big ? 0.34 : 0.18, 'sine', (big ? 0.24 : 0.12) * vol);
  }

  playDeath(heavy = false, distScale = 1) {
    const vol = Math.max(0.05, Math.min(1, distScale));
    if (!this._canPlay('death', heavy ? 120 : 80)) return;
    if (heavy) {
      this._noise(0.32, 520, 0.22 * vol, 'lowpass');
      this._tone(130, 32, 0.28, 'sawtooth', 0.12 * vol);
    } else {
      this._noise(0.08, 900, 0.08 * vol, 'bandpass');
    }
  }

  playSelect() {
    if (!this._canPlay('select', 45)) return;
    this._tone(520, 740, 0.045, 'sine', 0.08);
  }

  playOrder(attack = false) {
    if (!this._canPlay('order', 55)) return;
    if (attack) {
      this._tone(380, 260, 0.06, 'sawtooth', 0.07);
      this._tone(520, 340, 0.08, 'triangle', 0.06, 0.04);
    } else {
      this._tone(640, 880, 0.05, 'sine', 0.07);
    }
  }

  playError() {
    if (!this._canPlay('err', 140)) return;
    this._tone(190, 140, 0.11, 'square', 0.08);
  }

  playBuildDone() {
    if (!this._canPlay('bdone', 250)) return;
    this._tone(440, 440, 0.09, 'triangle', 0.09, 0);
    this._tone(554, 554, 0.09, 'triangle', 0.09, 0.08);
    this._tone(659, 659, 0.16, 'triangle', 0.1, 0.16);
  }

  playAlert() {
    if (!this._canPlay('alert', 2200)) return;
    this._tone(740, 520, 0.12, 'triangle', 0.1, 0);
    this._tone(740, 520, 0.14, 'triangle', 0.1, 0.15);
  }
}
