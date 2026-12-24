// Procedural Web Audio API sound effects synthesizer (zero external audio files!).
// Voice-limited and rate-limited so 1,000-unit battles sound punchy without clipping or lag.

import {
  PROJ_BULLET, PROJ_LANCE, PROJ_FLAME, PROJ_RAIL, PROJ_SHELL, PROJ_TURRET,
} from '../sim/constants.js';

export class ProceduralAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.volume = 0.28;
    this.lastPlayed = new Map();
    this.noiseBuf = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      // Pre-generate 0.5s deterministic white noise buffer for gunfire & explosions
      const len = this.ctx.sampleRate >> 1;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = this.noiseBuf.getChannelData(0);
      let s = 0x13579bdf;
      for (let i = 0; i < len; i++) {
        s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
        ch[i] = ((s >>> 0) / 4294967295) * 2 - 1;
      }
    } catch (_) {
      this.ctx = null;
    }
  }

  _canPlay(key, minGapMs) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return false;
    const now = this.ctx.currentTime * 1000;
    const prev = this.lastPlayed.get(key) || -1e9;
    if (now - prev < minGapMs) return false;
    this.lastPlayed.set(key, now);
    return true;
  }

  playUI(kind) {
    if (!this._canPlay('ui_' + kind, 40)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.connect(g);
    g.connect(ctx.destination);
    if (kind === 'cmd') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(620, t);
      osc.frequency.exponentialRampToValueAtTime(920, t + 0.055);
      g.gain.setValueAtTime(this.volume * 0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      osc.start(t); osc.stop(t + 0.07);
    } else if (kind === 'alert') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.setValueAtTime(390, t + 0.08);
      g.gain.setValueAtTime(this.volume * 0.35, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.start(t); osc.stop(t + 0.19);
    } else if (kind === 'ready') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523, t);
      osc.frequency.setValueAtTime(784, t + 0.07);
      g.gain.setValueAtTime(this.volume * 0.3, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.start(t); osc.stop(t + 0.17);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(480, t);
      g.gain.setValueAtTime(this.volume * 0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
      osc.start(t); osc.stop(t + 0.045);
    }
  }

  ingestSimEvents(events, cam, viewW, viewH) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const halfW = (viewW * 0.55) / cam.zoom;
    const halfH = (viewH * 0.55) / cam.zoom;
    let played = 0;

    for (let i = 0; i < events.length && played < 4; i++) {
      const ev = events[i];
      const wx = ev.x / 256;
      const wy = ev.y / 256;
      if (Math.abs(wx - cam.x) > halfW || Math.abs(wy - cam.y) > halfH) {
        if (ev.type === 'alert' && ev.team === 0) {
          this.playUI('alert');
          played++;
        }
        continue;
      }
      if (ev.type === 'fire') {
        this._playWeapon(ev.style);
        played++;
      } else if (ev.type === 'explode') {
        this._playExplosion(!!ev.big);
        played++;
      } else if (ev.type === 'train' && ev.team === 0) {
        this.playUI('ready');
        played++;
      }
    }
  }

  _playWeapon(style) {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    if (style === PROJ_BULLET || style === PROJ_TURRET) {
      if (!this._canPlay('bullet', 65) || !this.noiseBuf) return;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = style === PROJ_TURRET ? 1100 : 1800;
      const g = ctx.createGain();
      g.gain.setValueAtTime(this.volume * 0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
      src.connect(flt); flt.connect(g); g.connect(ctx.destination);
      src.start(t); src.stop(t + 0.05);
    } else if (style === PROJ_LANCE) {
      if (!this._canPlay('lance', 75)) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1250, t);
      osc.frequency.exponentialRampToValueAtTime(280, t + 0.08);
      g.gain.setValueAtTime(this.volume * 0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.09);
    } else if (style === PROJ_FLAME) {
      if (!this._canPlay('flame', 110) || !this.noiseBuf) return;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(900, t);
      flt.frequency.exponentialRampToValueAtTime(300, t + 0.14);
      const g = ctx.createGain();
      g.gain.setValueAtTime(this.volume * 0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      src.connect(flt); flt.connect(g); g.connect(ctx.destination);
      src.start(t); src.stop(t + 0.16);
    } else if (style === PROJ_RAIL) {
      if (!this._canPlay('rail', 110)) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(540, t);
      osc.frequency.exponentialRampToValueAtTime(65, t + 0.14);
      g.gain.setValueAtTime(this.volume * 0.38, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.16);
    } else if (style === PROJ_SHELL) {
      if (!this._canPlay('shell', 130)) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, t);
      osc.frequency.exponentialRampToValueAtTime(36, t + 0.18);
      g.gain.setValueAtTime(this.volume * 0.45, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.21);
    }
  }

  _playExplosion(big) {
    if (!this._canPlay(big ? 'bigboom' : 'boom', big ? 120 : 95) || !this.noiseBuf) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(big ? 420 : 620, t);
    flt.frequency.exponentialRampToValueAtTime(60, t + (big ? 0.4 : 0.2));
    const g = ctx.createGain();
    g.gain.setValueAtTime(this.volume * (big ? 0.55 : 0.3), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (big ? 0.42 : 0.22));
    src.connect(flt); flt.connect(g); g.connect(ctx.destination);
    src.start(t); src.stop(t + (big ? 0.44 : 0.23));
  }
}
