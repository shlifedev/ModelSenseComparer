/* 01-audio.js — Procedural Web Audio synthesizer (zero external assets) */
'use strict';

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.unlocked = false;
    this.chainCount = 0;
    this.lastPlaceMs = 0;
  }

  unlock() {
    if (this.unlocked || typeof window === 'undefined') return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      this.unlocked = true;
    } catch (_) {}
  }

  _ok() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return false;
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone(freq, endFreq, dur, type, gainPeak, delay = 0) {
    if (!this._ok()) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noise(dur, freq, q, gainPeak, delay = 0) {
    if (!this._ok()) return;
    const t = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(freq, t);
    filt.Q.setValueAtTime(q, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.ctx.destination);
    src.start(t);
  }

  playBeltPlace() {
    if (!this._ok()) return;
    const now = performance.now();
    if (now - this.lastPlaceMs < 240) this.chainCount = Math.min(12, this.chainCount + 1);
    else this.chainCount = 0;
    this.lastPlaceMs = now;
    const base = 240 + this.chainCount * 22;
    this._tone(base, base * 0.72, 0.055, 'triangle', 0.07);
    this._noise(0.03, 1800, 2.5, 0.025);
  }

  playMachinePlace() {
    this._tone(130, 58, 0.11, 'sine', 0.12);
    this._tone(260, 140, 0.06, 'triangle', 0.05);
    this._noise(0.06, 900, 1.4, 0.04);
  }

  playRemove() {
    this._tone(310, 140, 0.08, 'sawtooth', 0.045);
    this._noise(0.05, 1300, 1.8, 0.03);
  }

  playRotate() {
    this._tone(520, 660, 0.04, 'triangle', 0.05);
  }

  playPipette() {
    this._tone(680, 920, 0.05, 'sine', 0.045);
  }

  playStamp() {
    this._tone(220, 220, 0.12, 'triangle', 0.06, 0);
    this._tone(330, 330, 0.14, 'triangle', 0.055, 0.04);
    this._tone(440, 440, 0.16, 'sine', 0.05, 0.08);
  }

  playClick() {
    this._tone(480, 380, 0.03, 'sine', 0.035);
  }

  playError() {
    this._tone(180, 120, 0.12, 'sawtooth', 0.05);
  }

  playResearchDone() {
    this._tone(523.25, 523.25, 0.18, 'sine', 0.065, 0);
    this._tone(659.25, 659.25, 0.18, 'sine', 0.065, 0.09);
    this._tone(783.99, 783.99, 0.28, 'sine', 0.075, 0.18);
    this._tone(1046.5, 1046.5, 0.36, 'triangle', 0.05, 0.27);
  }

  playRocketLaunch() {
    if (!this._ok()) return;
    this._noise(2.8, 190, 0.7, 0.18, 0);
    this._noise(2.4, 520, 0.9, 0.08, 0.2);
    this._tone(68, 32, 2.2, 'sawtooth', 0.09, 0);
    this._tone(523.25, 1046.5, 1.4, 'triangle', 0.04, 0.8);
  }
}

const SFX = new SoundEngine();
