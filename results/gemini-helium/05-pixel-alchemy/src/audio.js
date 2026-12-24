// Procedural Web Audio synthesizer — zero external audio files!
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.noiseBuf = null;
    this.lastSizzle = 0;
  }

  unlock() {
    if (this.muted) return;
    if (typeof window === 'undefined') return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      try {
        this.ctx = new AC();
        this._makeNoise();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _makeNoise() {
    if (!this.ctx) return;
    const sr = this.ctx.sampleRate;
    const len = sr * 1.0;
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playCast(spellId) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    let f0 = 420, f1 = 190, dur = 0.11, type = 'triangle', vol = 0.08;
    if (spellId === 'spark') { f0 = 780; f1 = 280; dur = 0.08; type = 'sawtooth'; vol = 0.05; }
    else if (spellId === 'firebolt' || spellId === 'lava_drop') { f0 = 280; f1 = 90; dur = 0.16; type = 'sawtooth'; vol = 0.08; }
    else if (spellId === 'bomb') { f0 = 160; f1 = 72; dur = 0.18; type = 'square'; vol = 0.06; }
    else if (spellId === 'ice_shard') { f0 = 1120; f1 = 560; dur = 0.12; type = 'sine'; vol = 0.06; }
    else if (spellId === 'lightning') { f0 = 1300; f1 = 110; dur = 0.19; type = 'sawtooth'; vol = 0.11; }
    else if (spellId === 'water_jet' || spellId === 'oil_flask') { f0 = 320; f1 = 520; dur = 0.1; type = 'sine'; vol = 0.05; }
    else if (spellId === 'teleport') { f0 = 300; f1 = 960; dur = 0.16; type = 'sine'; vol = 0.08; }

    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  playExplosion(radius = 18) {
    if (this.muted || !this.ctx || !this.noiseBuf || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const scale = Math.max(0.4, Math.min(1.5, radius / 20));
    // Noise burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(480 * scale, t);
    filt.frequency.exponentialRampToValueAtTime(65, t + 0.45 * scale);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18 * scale, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.48 * scale);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.5 * scale);

    // Sub thump
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(32, t + 0.25);
    og.gain.setValueAtTime(0.16 * scale, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(og);
    og.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.28);
  }

  playSizzle() {
    if (this.muted || !this.ctx || !this.noiseBuf || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - this.lastSizzle < 0.14) return;
    this.lastSizzle = now;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.value = 2600;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.028, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.1);
  }

  playImpact(speed = 90) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const vol = Math.min(0.12, (speed / 240) * 0.1);
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(135, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.09);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  playHit(isPlayer = false) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isPlayer ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(isPlayer ? 190 : 320, t);
    osc.frequency.exponentialRampToValueAtTime(isPlayer ? 80 : 120, t + 0.08);
    g.gain.setValueAtTime(0.07, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  playPickup() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const freqs = [523, 659, 784];
    freqs.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t + i * 0.045);
      g.gain.setValueAtTime(0.06, t + i * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.045 + 0.14);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t + i * 0.045);
      osc.stop(t + i * 0.045 + 0.15);
    });
  }
}
