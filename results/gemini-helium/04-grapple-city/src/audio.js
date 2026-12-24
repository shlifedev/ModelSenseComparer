// Real-time Web Audio synthesizer — zero external audio files!
// Continuous dual-band speed-reactive wind + metallic grapple/reel/wrap/movement foley.

import { clamp } from './rng.js';

export function createAudioEngine() {
  let ctx = null;
  let master = null;
  let windLowFilter = null;
  let windLowGain = null;
  let windHighFilter = null;
  let windHighGain = null;
  let reelOsc = null;
  let reelGain = null;
  let noiseBuf = null;
  let muted = false;
  let initialized = false;

  function init() {
    if (initialized) {
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.65;
      master.connect(ctx.destination);

      // Build reusable 2s white noise buffer
      const sr = ctx.sampleRate;
      noiseBuf = ctx.createBuffer(1, sr * 2, sr);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

      // Low rushing air body (120..560 Hz)
      const windSrc1 = ctx.createBufferSource();
      windSrc1.buffer = noiseBuf;
      windSrc1.loop = true;
      windLowFilter = ctx.createBiquadFilter();
      windLowFilter.type = 'bandpass';
      windLowFilter.frequency.value = 180;
      windLowFilter.Q.value = 0.85;
      windLowGain = ctx.createGain();
      windLowGain.gain.value = 0.0;
      windSrc1.connect(windLowFilter);
      windLowFilter.connect(windLowGain);
      windLowGain.connect(master);
      windSrc1.start();

      // High whistle / ear rush (850..2900 Hz)
      const windSrc2 = ctx.createBufferSource();
      windSrc2.buffer = noiseBuf;
      windSrc2.loop = true;
      windHighFilter = ctx.createBiquadFilter();
      windHighFilter.type = 'bandpass';
      windHighFilter.frequency.value = 1100;
      windHighFilter.Q.value = 2.4;
      windHighGain = ctx.createGain();
      windHighGain.gain.value = 0.0;
      windSrc2.connect(windHighFilter);
      windHighFilter.connect(windHighGain);
      windHighGain.connect(master);
      windSrc2.start();

      // Subtle hydraulic winch whine while reeling
      reelOsc = ctx.createOscillator();
      reelOsc.type = 'triangle';
      reelOsc.frequency.value = 220;
      const reelFilter = ctx.createBiquadFilter();
      reelFilter.type = 'bandpass';
      reelFilter.frequency.value = 600;
      reelGain = ctx.createGain();
      reelGain.gain.value = 0;
      reelOsc.connect(reelFilter);
      reelFilter.connect(reelGain);
      reelGain.connect(master);
      reelOsc.start();

      initialized = true;
    } catch {
      // Ignore audio errors in restricted headless contexts
    }
  }

  function setMuted(m) {
    muted = m;
    if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.65, ctx.currentTime, 0.04);
  }

  function updateWind(speed, altitude, isReeling, isDiving) {
    if (!initialized || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const spNorm = clamp(speed / 62, 0, 1.25);
    const altBoost = clamp(altitude / 220, 0, 0.35);

    const lowFreq = 130 + spNorm * 420 + (isDiving ? 140 : 0);
    const lowAmp = clamp(0.015 + spNorm * spNorm * 0.24 + altBoost * 0.04, 0, 0.34);
    windLowFilter.frequency.setTargetAtTime(lowFreq, now, 0.06);
    windLowGain.gain.setTargetAtTime(lowAmp, now, 0.06);

    const highFreq = 820 + spNorm * 1950 + (isDiving ? 520 : 0);
    const highAmp = clamp(Math.max(0, spNorm - 0.12) * 0.13 + (isDiving ? 0.07 : 0), 0, 0.22);
    windHighFilter.frequency.setTargetAtTime(highFreq, now, 0.05);
    windHighGain.gain.setTargetAtTime(highAmp, now, 0.06);

    if (isReeling) {
      reelOsc.frequency.setTargetAtTime(280 + spNorm * 460, now, 0.04);
      reelGain.gain.setTargetAtTime(0.065, now, 0.04);
    } else {
      reelGain.gain.setTargetAtTime(0, now, 0.05);
    }
  }

  function playBurstNoise(freq, Q, dur, amp, freqEnd = null) {
    if (!initialized || !ctx || muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(freq, now);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, now + dur);
    f.Q.value = Q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(amp, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  function playTone(freqStart, freqEnd, dur, amp, type = 'triangle') {
    if (!initialized || !ctx || muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(amp, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function playEvent(ev) {
    if (!initialized || !ctx || muted) return;
    switch (ev.type) {
      case 'attach':
        playBurstNoise(2400, 1.5, 0.09, 0.28, 720);
        playTone(540, 1480, 0.07, 0.16, 'square');
        playTone(170, 90, 0.11, 0.22, 'triangle');
        break;
      case 'wrap':
        playBurstNoise(1800, 3.0, 0.06, 0.14, 900);
        playTone(980, 560, 0.05, 0.08, 'sine');
        break;
      case 'release':
        playBurstNoise(1200, 1.1, 0.16, 0.14, 380);
        break;
      case 'dash':
        playTone(210, 62, 0.2, 0.28, 'sine');
        playBurstNoise(2200, 0.8, 0.24, 0.25, 320);
        break;
      case 'wallenter':
      case 'wallstep':
        playBurstNoise(620, 2.0, 0.05, 0.09, 280);
        break;
      case 'wallkick':
        playTone(180, 390, 0.11, 0.16, 'triangle');
        playBurstNoise(900, 1.4, 0.1, 0.16, 350);
        break;
      case 'land':
        playTone(125, 52, 0.12, clamp((ev.speed || 6) / 24, 0.06, 0.26), 'sine');
        break;
      case 'roll':
        playBurstNoise(420, 1.2, 0.28, 0.22, 160);
        playTone(150, 60, 0.18, 0.22, 'triangle');
        break;
      case 'miss':
        playTone(240, 150, 0.08, 0.07, 'sine');
        break;
      case 'checkpoint':
        playTone(587.3, 587.3, 0.14, 0.16, 'sine');
        setTimeout(() => playTone(880, 880, 0.22, 0.18, 'sine'), 75);
        break;
      case 'finish':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          setTimeout(() => playTone(f, f, 0.36, 0.18, 'triangle'), idx * 80);
        });
        break;
    }
  }

  return {
    init,
    setMuted,
    isMuted: () => muted,
    updateWind,
    playEvent,
  };
}
