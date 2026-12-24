// Procedural WebAudio sound effects (zero external audio files).
// Unlocked cleanly on first user pointer/keyboard gesture, with mute toggle.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.dragPitchStep = 0;
    this.lastDragTime = 0;
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone(freq, freqEnd, duration, type = 'triangle', gainPeak = 0.08, delay = 0) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gainPeak, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.01);
  }

  playBeltPlace() {
    this.unlock();
    const now = performance.now();
    if (now - this.lastDragTime < 220) {
      this.dragPitchStep = Math.min(12, this.dragPitchStep + 1);
    } else {
      this.dragPitchStep = 0;
    }
    this.lastDragTime = now;
    const base = 340 * Math.pow(1.045, this.dragPitchStep);
    this._tone(base, base * 0.72, 0.055, 'triangle', 0.065);
  }

  playPlaceHeavy() {
    this.unlock();
    this._tone(150, 58, 0.11, 'sawtooth', 0.07);
    this._tone(310, 180, 0.06, 'triangle', 0.045, 0.01);
  }

  playDelete() {
    this.unlock();
    this._tone(240, 110, 0.075, 'square', 0.045);
  }

  playRotate() {
    this.unlock();
    this._tone(520, 680, 0.04, 'sine', 0.05);
  }

  playPipette() {
    this.unlock();
    this._tone(660, 880, 0.055, 'sine', 0.055);
  }

  playBlueprint() {
    this.unlock();
    this._tone(420, 630, 0.09, 'triangle', 0.065);
    this._tone(630, 920, 0.11, 'sine', 0.05, 0.04);
  }

  playError() {
    this.unlock();
    this._tone(160, 120, 0.12, 'sawtooth', 0.055);
  }

  playTechComplete() {
    this.unlock();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this._tone(f, f, 0.28, 'triangle', 0.075, i * 0.085);
    });
  }

  playRocketLaunch() {
    this.unlock();
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    // Synthesized rocket roar using filtered noise buffer
    const dur = 3.6;
    const sr = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, Math.floor(sr * dur), sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const t0 = this.ctx.currentTime;
    filter.frequency.setValueAtTime(140, t0);
    filter.frequency.exponentialRampToValueAtTime(900, t0 + 1.4);
    filter.frequency.exponentialRampToValueAtTime(220, t0 + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(0.2, t0 + 0.6);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.05);

    // Heroic brass-like fanfare chord
    [261.63, 329.63, 392.0, 523.25].forEach((f, i) => {
      this._tone(f, f, 1.4, 'triangle', 0.06, 0.5 + i * 0.12);
    });
  }
}
