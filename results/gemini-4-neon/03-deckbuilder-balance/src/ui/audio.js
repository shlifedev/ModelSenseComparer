// Procedural Web Audio Synthesizer for tactile card game sound effects.
// Zero external audio files or network requests.

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureCtx() {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone(freq, duration, type = 'triangle', gainVal = 0.08, endFreq = null) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playNoise(duration, filterFreq = 1400, gainVal = 0.06) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  cardHover() {
    this.playTone(540, 0.035, 'sine', 0.022, 620);
  }

  cardDraw() {
    this.playNoise(0.065, 2200, 0.035);
    this.playTone(320, 0.04, 'triangle', 0.02, 460);
  }

  beatTick(beat) {
    // Musical 4-beat arpeggio: C5 -> E5 -> G5 -> C6 chord!
    const freqs = { 1: 523.25, 2: 659.25, 3: 783.99, 4: 1046.5 };
    const f = freqs[beat] || 523.25;
    this.playTone(f, 0.09, 'triangle', 0.055);
    if (beat === 4) {
      this.playTone(523.25, 0.24, 'sine', 0.05);
      this.playTone(783.99, 0.24, 'triangle', 0.045);
      this.playTone(1046.5, 0.28, 'triangle', 0.06);
    }
  }

  hit(heavy = false) {
    this.playNoise(heavy ? 0.16 : 0.1, heavy ? 700 : 1200, heavy ? 0.12 : 0.08);
    this.playTone(heavy ? 130 : 190, heavy ? 0.18 : 0.11, 'sawtooth', heavy ? 0.11 : 0.07, 42);
  }

  block() {
    this.playTone(440, 0.11, 'triangle', 0.07, 587);
    this.playTone(880, 0.14, 'sine', 0.045, 660);
  }

  buff() {
    this.playTone(440, 0.1, 'sine', 0.05, 554);
    setTimeout(() => this.playTone(659, 0.14, 'triangle', 0.055, 880), 55);
  }

  debuff() {
    this.playTone(310, 0.15, 'sawtooth', 0.045, 165);
  }

  gold() {
    this.playTone(1174, 0.07, 'sine', 0.05);
    setTimeout(() => this.playTone(1568, 0.12, 'sine', 0.055), 55);
  }

  victory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, 0.25, 'triangle', 0.07), i * 95);
    });
  }

  defeat() {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, 0.28, 'sawtooth', 0.05), i * 130);
    });
  }
}

export const sound = new SoundEngine();
