// Procedural Web Audio API Sound Engine for 『솔트워크 (SALTWORK)』
// Synthesizes ceramic stoneware clinks, brass vernier clicks, crystalline gem chimes,
// porcelain tile domino cascades, and rising kiln-crush dismantle sweeps with ZERO external files.

export class SaltworkAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this._dismantleOsc = null;
    this._dismantleGain = null;
  }

  _ensureCtx() {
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

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.muted) this.stopDismantleCharge();
  }

  _tone(freq, endFreq, dur, type = 'triangle', gainPeak = 0.08, delay = 0) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  // Brass vernier click when moving focus or hovering
  playTick(pitchBoost = 0) {
    this._tone(680 + pitchBoost * 80, 320, 0.032, 'triangle', 0.035);
  }

  // Weight-sensitive stoneware pickup
  playPickup(item) {
    if (!item) { this._tone(420, 560, 0.07, 'triangle', 0.07); return; }
    if (item.kind === 'gem') {
      this._tone(1180, 1520, 0.09, 'sine', 0.065);
      this._tone(1760, 2020, 0.07, 'sine', 0.035, 0.02);
      return;
    }
    const area = (item.w || 1) * (item.h || 1);
    const base = Math.max(190, 520 - area * 38);
    this._tone(base, base * 1.32, 0.085, 'triangle', 0.08);
    this._tone(base * 2.1, base * 2.4, 0.045, 'sine', 0.035, 0.015);
  }

  // Weighted ceramic settle on limestone
  playDrop(item) {
    const area = item ? (item.w || 1) * (item.h || 1) : 2;
    const base = Math.max(120, 310 - area * 22);
    this._tone(base * 1.4, base * 0.72, 0.11, 'triangle', 0.095);
    this._tone(base * 2.7, base * 1.9, 0.05, 'sine', 0.03, 0.012);
  }

  // Brass ratchet rotation (two quick clicks)
  playRotate() {
    this._tone(540, 720, 0.045, 'square', 0.035, 0);
    this._tone(740, 960, 0.055, 'triangle', 0.055, 0.045);
  }

  // Crisp brass buckle / armor equip latch
  playEquip() {
    this._tone(260, 180, 0.08, 'triangle', 0.085, 0);
    this._tone(620, 880, 0.11, 'sine', 0.065, 0.04);
    this._tone(930, 1240, 0.12, 'sine', 0.04, 0.08);
  }

  // Swap double-clink
  playSwap() {
    this._tone(340, 260, 0.07, 'triangle', 0.075, 0);
    this._tone(480, 660, 0.08, 'triangle', 0.065, 0.055);
  }

  // Crystalline gem socketing chord
  playSocket() {
    this._tone(784, 784, 0.22, 'sine', 0.065, 0);
    this._tone(1175, 1175, 0.24, 'sine', 0.05, 0.04);
    this._tone(1568, 1568, 0.28, 'sine', 0.045, 0.08);
  }

  // Porcelain tile cascading domino shimmer for Auto-Sort
  playSortCascade(count = 8) {
    const steps = Math.min(10, Math.max(4, count));
    const scale = [392, 440, 494, 587, 659, 784, 880, 988, 1175, 1318];
    for (let i = 0; i < steps; i++) {
      this._tone(scale[i], scale[i] * 1.04, 0.07, 'triangle', 0.042, i * 0.032);
    }
  }

  // Undo reverse chime
  playUndo() {
    this._tone(440, 660, 0.09, 'sine', 0.065, 0);
    this._tone(660, 990, 0.13, 'sine', 0.055, 0.055);
  }

  // Soft discard swoosh
  playDiscard() {
    this._tone(360, 140, 0.12, 'triangle', 0.065);
  }

  // Dull wood-thock for blocked drop
  playInvalid() {
    this._tone(160, 98, 0.11, 'sawtooth', 0.05);
    this._tone(130, 88, 0.09, 'triangle', 0.05, 0.06);
  }

  // Hold-to-dismantle rising kiln-grinder sweep
  updateDismantleCharge(progress) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    if (!this._dismantleOsc) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, ctx.currentTime);
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.032, ctx.currentTime + 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      this._dismantleOsc = osc;
      this._dismantleGain = gain;
    }
    const freq = 140 + progress * 440;
    this._dismantleOsc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.03);
  }

  stopDismantleCharge() {
    if (this._dismantleOsc) {
      try {
        if (this._dismantleGain && this.ctx) {
          this._dismantleGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.02);
        }
        this._dismantleOsc.stop(this.ctx ? this.ctx.currentTime + 0.04 : 0);
      } catch {
        // ignore
      }
      this._dismantleOsc = null;
      this._dismantleGain = null;
    }
  }

  playDismantleComplete() {
    this.stopDismantleCharge();
    this._tone(580, 120, 0.18, 'sawtooth', 0.065, 0);
    this._tone(980, 1480, 0.14, 'sine', 0.055, 0.05);
    this._tone(1320, 1760, 0.16, 'sine', 0.04, 0.09);
  }
}
