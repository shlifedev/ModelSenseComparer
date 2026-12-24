// Procedural Web Audio Synthesizer:
// Zero external audio files! Synthesizes crisp velocity- & material-mapped impacts:
// wood clacks, domino clicks, ceramic/glass clinks, metal pings, bullet ricochets,
// heavy crate thuds, and cannon booms with polyphony/rate limiting so 3,000 bodies never clip!

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.master = null;
    this.noiseBuf = null;
    this.lastPlayTime = 0;
    this.activeVoices = 0;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.28;
      this.master.connect(this.ctx.destination);

      // Reusable short filtered noise burst buffer
      const sr = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, Math.floor(sr * 0.25), sr);
      const ch = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) {
        // Deterministic pseudo-random texture
        const x = Math.sin(i * 12.9898) * 43758.5453;
        ch[i] = (x - Math.floor(x)) * 2 - 1;
      }
    } catch {
      this.ctx = null;
    }
  }

  setEnabled(on) {
    this.enabled = !!on;
    if (this.master) this.master.gain.value = this.enabled ? 0.28 : 0.0;
  }

  playCannon() {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.34);
    g.gain.setValueAtTime(0.65, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.4);

    if (this.noiseBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(950, now);
      filt.frequency.exponentialRampToValueAtTime(140, now + 0.24);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.35, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      src.connect(filt);
      filt.connect(ng);
      ng.connect(this.master);
      src.start(now);
      src.stop(now + 0.26);
    }
  }

  playImpact(evt) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - this.lastPlayTime < 0.022 || this.activeVoices > 12) return;
    this.lastPlayTime = now;

    const imp = Math.min(evt.impulse, 80);
    const vol = Math.min(0.45, Math.max(0.025, Math.log1p(imp * 0.45) * 0.14));
    const matA = evt.bodyA.material || 'matte';
    const matB = evt.bodyB.material || 'matte';
    const key = evt.isCCD || evt.bodyA.isBullet || evt.bodyB.isBullet
      ? 'ricochet'
      : (matA === 'domino' || matB === 'domino'
        ? 'domino'
        : (matA === 'metal' || matB === 'metal' || matA === 'brass' || matB === 'brass'
          ? 'metal'
          : (matA === 'wood' || matB === 'wood' || matA === 'crate' || matB === 'crate'
            ? 'wood'
            : (matA === 'glass' || matB === 'glass' || matA === 'ceramic' || matB === 'ceramic'
              ? 'ceramic'
              : 'stone'))));

    const pitchVar = 0.88 + ((Math.abs(evt.x * 3.7 + evt.y * 5.3 + evt.z * 2.1) % 1) * 0.26);
    this.activeVoices++;

    if (key === 'ricochet') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(2200 * pitchVar, now);
      osc.frequency.exponentialRampToValueAtTime(640 * pitchVar, now + 0.11);
      g.gain.setValueAtTime(vol * 0.72, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(g);
      g.connect(this.master);
      osc.onended = () => { this.activeVoices--; };
      osc.start(now);
      osc.stop(now + 0.13);
    } else if (key === 'domino') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(760 * pitchVar, now);
      osc.frequency.exponentialRampToValueAtTime(280 * pitchVar, now + 0.045);
      g.gain.setValueAtTime(vol * 0.8, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(g);
      g.connect(this.master);
      osc.onended = () => { this.activeVoices--; };
      osc.start(now);
      osc.stop(now + 0.055);
    } else if (key === 'metal') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(980 * pitchVar, now);
      g.gain.setValueAtTime(vol * 0.55, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(g);
      g.connect(this.master);
      osc.onended = () => { this.activeVoices--; };
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (key === 'ceramic') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1420 * pitchVar, now);
      osc.frequency.exponentialRampToValueAtTime(890 * pitchVar, now + 0.065);
      g.gain.setValueAtTime(vol * 0.42, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(g);
      g.connect(this.master);
      osc.onended = () => { this.activeVoices--; };
      osc.start(now);
      osc.stop(now + 0.08);
    } else {
      // Filtered wood / stone thud
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = key === 'wood' ? 'triangle' : 'sine';
      const f0 = (key === 'wood' ? 240 : 120) * pitchVar;
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.42, now + 0.085);
      g.gain.setValueAtTime(vol * 0.9, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      osc.connect(g);
      g.connect(this.master);
      osc.onended = () => { this.activeVoices--; };
      osc.start(now);
      osc.stop(now + 0.1);
    }
  }
}
