// Procedural Web Audio Synthesizer (zero external audio files, safe in headless/file:// mode)

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.noiseBuffer = null;
    this.lastPlayed = new Map();
    this.camX = 0;
    this.camY = 0;
  }

  unlock() {
    if (this.muted || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
        this._buildNoiseBuffer();
      } catch {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _buildNoiseBuffer() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;
  }

  setListener(x, y) {
    this.camX = x;
    this.camY = y;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  play(name, wx = null, wy = null) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Rate-limit frequent CA sounds so chain reactions sound crisp, never distorted
    const minGap = (name === 'fire' || name === 'steam' || name === 'acid') ? 0.085
      : name === 'dig' ? 0.06
      : name === 'boom' ? 0.07
      : 0.035;
    const prev = this.lastPlayed.get(name) || 0;
    if (now - prev < minGap) return;
    this.lastPlayed.set(name, now);

    // Distance attenuation relative to camera center
    let vol = 0.22;
    if (wx !== null && wy !== null) {
      const dist = Math.hypot(wx - this.camX, wy - this.camY);
      if (dist > 360) return;
      vol *= Math.max(0.12, 1 - dist / 360);
    }

    try {
      switch (name) {
        case 'spark':
          this._tone(now, 'triangle', 680, 260, 0.075, vol * 0.7);
          break;
        case 'firebolt':
          this._noise(now, 'bandpass', 520, 0.16, vol * 0.9);
          this._tone(now, 'sawtooth', 220, 95, 0.14, vol * 0.6);
          break;
        case 'bounce':
          this._tone(now, 'sine', 420, 620, 0.05, vol * 0.5);
          break;
        case 'bomb':
          this._tone(now, 'sine', 190, 90, 0.11, vol * 0.75);
          break;
        case 'boom':
          this._noise(now, 'lowpass', 360, 0.36, vol * 1.45);
          this._tone(now, 'sine', 125, 32, 0.32, vol * 1.25);
          break;
        case 'dig':
          this._noise(now, 'bandpass', 1400, 0.055, vol * 0.55);
          break;
        case 'ice':
          this._tone(now, 'sine', 1280, 1780, 0.09, vol * 0.55);
          break;
        case 'lightning':
          this._noise(now, 'highpass', 1100, 0.18, vol * 1.15);
          this._tone(now, 'sawtooth', 920, 140, 0.16, vol * 0.75);
          break;
        case 'acid':
          this._noise(now, 'bandpass', 2200, 0.11, vol * 0.55);
          break;
        case 'steam':
          this._noise(now, 'highpass', 2600, 0.13, vol * 0.45);
          break;
        case 'fire':
          this._noise(now, 'bandpass', 950, 0.09, vol * 0.4);
          break;
        case 'splash':
          this._noise(now, 'bandpass', 720, 0.12, vol * 0.65);
          break;
        case 'hit':
          this._tone(now, 'square', 240, 110, 0.07, vol * 0.65);
          break;
        case 'hurt':
          this._tone(now, 'sawtooth', 190, 75, 0.18, vol * 0.9);
          break;
        case 'gold':
          this._tone(now, 'sine', 880, 1320, 0.1, vol * 0.65);
          break;
        case 'pickup':
          this._tone(now, 'triangle', 520, 1040, 0.18, vol * 0.75);
          break;
        case 'click':
          this._tone(now, 'sine', 640, 820, 0.04, 0.12);
          break;
        case 'bossRoar':
          this._tone(now, 'sawtooth', 95, 42, 0.55, vol * 1.3);
          this._noise(now, 'lowpass', 280, 0.5, vol * 0.9);
          break;
        default:
          break;
      }
    } catch {
      // Ignore audio scheduling errors in restricted contexts
    }
  }

  _tone(now, type, f0, f1, dur, vol) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);
    gain.gain.setValueAtTime(Math.max(0.001, vol), now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  _noise(now, filterType, freq, dur, vol) {
    if (!this.noiseBuffer) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.001, vol), now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now, Math.random() * 0.5, dur + 0.02);
  }
}
