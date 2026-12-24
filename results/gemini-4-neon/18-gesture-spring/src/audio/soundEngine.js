// Pure Web Audio API tactile micro-sound synthesizer (zero external files).
// Gracefully unlocks on first user gesture and never throws in headless or locked contexts.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this._unlocked = false;
    this._lastTickAt = 0;
  }

  unlock() {
    if (!this.enabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!this.ctx) {
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this._unlocked = true;
    } catch {
      // Headless or blocked audio context — fail silently
    }
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
  }

  _ready() {
    return this.enabled && this._unlocked && this.ctx && this.ctx.state === 'running';
  }

  // Crisp subtle haptic-like click for detents, pull-to-refresh threshold, reorder swaps
  tick(pitch = 920, gainLevel = 0.045) {
    const now = performance.now();
    if (now - this._lastTickAt < 35) return;
    this._lastTickAt = now;
    if (!this._ready()) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pitch, t);
      osc.frequency.exponentialRampToValueAtTime(pitch * 0.42, t + 0.018);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(gainLevel, t + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.026);
    } catch {}
  }

  // Warm soft pop when opening a photo or restoring an undone diary entry
  pop(freq = 440) {
    if (!this._ready()) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.38, t + 0.055);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.05, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.075);
    } catch {}
  }

  // Soft filtered air whoosh proportional to flick speed
  whoosh(speed = 900) {
    if (!this._ready()) return;
    try {
      const t = this.ctx.currentTime;
      const dur = 0.09;
      const sampleRate = this.ctx.sampleRate;
      const buffer = this.ctx.createBuffer(1, Math.floor(sampleRate * dur), sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.sin((i / data.length) * Math.PI);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      const norm = Math.min(1, Math.abs(speed) / 2200);
      filter.frequency.setValueAtTime(650 + norm * 900, t);
      filter.frequency.exponentialRampToValueAtTime(280, t + dur);
      filter.Q.value = 1.6;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.025 + norm * 0.03, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(t);
      src.stop(t + dur + 0.01);
    } catch {}
  }

  // Subtle muted downward chime on swipe-delete
  deleteChime() {
    if (!this._ready()) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(360, t);
      osc.frequency.exponentialRampToValueAtTime(190, t + 0.11);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.05, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.13);
    } catch {}
  }

  // Bright two-note glass chime on pull-to-refresh completion
  refreshComplete() {
    if (!this._ready()) return;
    try {
      const t = this.ctx.currentTime;
      [587.33, 880].forEach((freq, idx) => {
        const start = t + idx * 0.065;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.04, start + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(start);
        osc.stop(start + 0.17);
      });
    } catch {}
  }
}
