// 100% procedural Web Audio synthesizer: real-time speed-reactive stereo wind,
// rope tension & winch hum, and tactile action foley (zero external audio files).

import { STATES } from './config.js';

export class ProceduralAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.initialized = false;
    this.master = null;
    this.windLowGain = null;
    this.windLowFilter = null;
    this.windHighGain = null;
    this.windHighFilter = null;
    this.windPanner = null;
    this.reelGain = null;
    this.reelOsc = null;
    this.noiseBuffer = null;
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.72;
      this.master.connect(this.ctx.destination);

      // Generate 3-second seamless pink/white noise buffer in code
      const sampleRate = this.ctx.sampleRate;
      const len = sampleRate * 3;
      this.noiseBuffer = this.ctx.createBuffer(2, len, sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = this.noiseBuffer.getChannelData(ch);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
          b6 = white * 0.115926;
          data[i] = Math.max(-1, Math.min(1, pink * 0.75 + white * 0.25));
        }
      }

      // Layer 1: Deep Wind Rush (Lowpass filtered)
      const windLowSrc = this.ctx.createBufferSource();
      windLowSrc.buffer = this.noiseBuffer;
      windLowSrc.loop = true;
      this.windLowFilter = this.ctx.createBiquadFilter();
      this.windLowFilter.type = 'lowpass';
      this.windLowFilter.frequency.value = 160;
      this.windLowFilter.Q.value = 1.2;
      this.windLowGain = this.ctx.createGain();
      this.windLowGain.gain.value = 0.02;

      // Layer 2: Aero Whistle (Resonant Bandpass sweeping with speed & dive)
      const windHighSrc = this.ctx.createBufferSource();
      windHighSrc.buffer = this.noiseBuffer;
      windHighSrc.loop = true;
      windHighSrc.playbackRate.value = 1.08;
      this.windHighFilter = this.ctx.createBiquadFilter();
      this.windHighFilter.type = 'bandpass';
      this.windHighFilter.frequency.value = 480;
      this.windHighFilter.Q.value = 2.6;
      this.windHighGain = this.ctx.createGain();
      this.windHighGain.gain.value = 0.005;

      // Stereo panner for subtle turn ear-rush
      this.windPanner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      if (this.windPanner) {
        windLowSrc.connect(this.windLowFilter).connect(this.windLowGain).connect(this.windPanner);
        windHighSrc.connect(this.windHighFilter).connect(this.windHighGain).connect(this.windPanner);
        this.windPanner.connect(this.master);
      } else {
        windLowSrc.connect(this.windLowFilter).connect(this.windLowGain).connect(this.master);
        windHighSrc.connect(this.windHighFilter).connect(this.windHighGain).connect(this.master);
      }
      windLowSrc.start();
      windHighSrc.start();

      // Continuous subtle rope tension / reel winch hum
      this.reelOsc = this.ctx.createOscillator();
      this.reelOsc.type = 'triangle';
      this.reelOsc.frequency.value = 140;
      const reelFilter = this.ctx.createBiquadFilter();
      reelFilter.type = 'bandpass';
      reelFilter.frequency.value = 420;
      reelFilter.Q.value = 2.2;
      this.reelGain = this.ctx.createGain();
      this.reelGain.gain.value = 0;
      this.reelOsc.connect(reelFilter).connect(this.reelGain).connect(this.master);
      this.reelOsc.start();

      this.initialized = true;
    } catch {
      // Ignore audio init restrictions until gesture
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.03);
    }
    return this.muted;
  }

  update(player, camRoll = 0) {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const speed = player.speed;
    const speedNorm = Math.min(1.4, speed / 48);
    const altFactor = Math.min(1, Math.max(0, player.y / 140));
    const isDiving = player.state === STATES.DIVE ? 1 : 0;

    // Modulate real-time wind bass & resonant whistle continuously by airspeed & altitude
    const lowFreq = 110 + speedNorm * 460 + isDiving * 240;
    const lowVol = Math.min(0.62, 0.025 + altFactor * 0.04 + Math.pow(speedNorm, 1.35) * 0.36 + isDiving * 0.14);

    const highFreq = 380 + speedNorm * 1650 + isDiving * 680;
    const highQ = 1.8 + speedNorm * 3.8 + isDiving * 2.2;
    const highVol = Math.min(0.32, 0.004 + Math.pow(Math.max(0, speedNorm - 0.14), 1.65) * 0.21 + isDiving * 0.09);

    this.windLowFilter.frequency.setTargetAtTime(lowFreq, now, 0.06);
    this.windLowGain.gain.setTargetAtTime(lowVol, now, 0.06);
    this.windHighFilter.frequency.setTargetAtTime(highFreq, now, 0.05);
    this.windHighFilter.Q.setTargetAtTime(highQ, now, 0.08);
    this.windHighGain.gain.setTargetAtTime(highVol, now, 0.06);

    if (this.windPanner) {
      this.windPanner.pan.setTargetAtTime(Math.max(-0.45, Math.min(0.45, camRoll * 2.4)), now, 0.08);
    }

    // Rope tension / reel-in winch sound
    if (player.ropeActive && player.ropeTaut) {
      const tensNorm = Math.min(1, player.tension / 65);
      const targetGain = player.reeling ? 0.11 : tensNorm * 0.045;
      const targetFreq = player.reeling ? (240 + speed * 5.2) : (105 + tensNorm * 130);
      this.reelGain.gain.setTargetAtTime(targetGain, now, 0.04);
      this.reelOsc.frequency.setTargetAtTime(targetFreq, now, 0.04);
    } else {
      this.reelGain.gain.setTargetAtTime(0, now, 0.05);
    }
  }

  handleEvent(ev) {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running' || this.muted) return;
    switch (ev.type) {
      case 'grappleAttach': this._playGrappleLatch(); break;
      case 'grappleMiss': this._playDryClick(); break;
      case 'grappleRelease': this._playWhoosh(0.14, 520, 260, 0.12); break;
      case 'swingLaunch': this._playWhoosh(0.22, 340, 1180, 0.24); break;
      case 'ropeWrap': this._playWrapTwang(); break;
      case 'airDash': this._playAirDash(); break;
      case 'wallKick': this._playWallKick(); break;
      case 'wallRunStart': this._playStep(true); break;
      case 'diveStart': this._playWhoosh(0.22, 950, 280, 0.18); break;
      case 'rollStart': this._playRoll(); break;
      case 'land': this._playLand(ev.impact || 6); break;
      case 'jump': this._playJump(); break;
      case 'checkpoint': this._playCheckpoint(ev.index || 0); break;
      case 'courseFinish': this._playFinish(); break;
    }
  }

  playFootstep(onWall = false) {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running' || this.muted) return;
    this._playStep(onWall);
  }

  _playGrappleLatch() {
    const now = this.ctx.currentTime;
    // Fast zip sweep + metallic anchor thwack
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(1650, now + 0.055);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.11);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 1400;
    osc.connect(flt).connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.14);

    // Metallic clink at impact
    const clink = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    clink.type = 'triangle';
    clink.frequency.setValueAtTime(2100, now + 0.045);
    clink.frequency.exponentialRampToValueAtTime(880, now + 0.13);
    cg.gain.setValueAtTime(0.14, now + 0.045);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    clink.connect(cg).connect(this.master);
    clink.start(now + 0.045);
    clink.stop(now + 0.15);
  }

  _playDryClick() {
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.04);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  _playWrapTwang() {
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.09);
    g.gain.setValueAtTime(0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  _playWhoosh(dur, fStart, fEnd, vol) {
    if (!this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.Q.value = 1.6;
    flt.frequency.setValueAtTime(fStart, now);
    flt.frequency.exponentialRampToValueAtTime(fEnd, now + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(flt).connect(g).connect(this.master);
    src.start(now, Math.random() * 1.5, dur + 0.05);
  }

  _playAirDash() {
    this._playWhoosh(0.24, 1800, 320, 0.32);
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(190, now);
    sub.frequency.exponentialRampToValueAtTime(52, now + 0.18);
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    sub.connect(g).connect(this.master);
    sub.start(now);
    sub.stop(now + 0.21);
  }

  _playWallKick() {
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.12);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.14);
    this._playWhoosh(0.14, 700, 1400, 0.14);
  }

  _playStep(onWall) {
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(onWall ? 220 : 140, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.055);
    g.gain.setValueAtTime(onWall ? 0.08 : 0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  _playLand(impact) {
    const now = this.ctx.currentTime;
    const vol = Math.min(0.28, 0.06 + impact * 0.012);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  _playRoll() {
    this._playLand(10);
    this._playWhoosh(0.28, 320, 680, 0.18);
  }

  _playJump() {
    this._playWhoosh(0.12, 320, 820, 0.11);
  }

  _playCheckpoint(idx) {
    const now = this.ctx.currentTime;
    const baseFreq = 523.25 * Math.pow(1.06, idx % 12);
    [baseFreq, baseFreq * 1.25].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      g.gain.setValueAtTime(0.14, now + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.28);
      osc.connect(g).connect(this.master);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.30);
    });
  }

  _playFinish() {
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      g.gain.setValueAtTime(0.16, now + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.45);
      osc.connect(g).connect(this.master);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.48);
    });
  }
}
