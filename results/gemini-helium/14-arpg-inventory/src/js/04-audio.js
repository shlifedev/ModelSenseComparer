(function (global) {
  'use strict';

  const KILN = (global.KILN = global.KILN || {});

  let ctx = null;
  let muted = false;
  let holdOsc = null;
  let holdGain = null;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function noiseBurst(c, dur, cutoff, q, vol, startAt = c.currentTime) {
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoff;
    filter.Q.value = q;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, startAt);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);
    src.connect(filter).connect(gain).connect(c.destination);
    src.start(startAt);
  }

  function tone(c, freq, endFreq, dur, type, vol, startAt = c.currentTime) {
    const osc = c.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startAt);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startAt + dur);
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, startAt);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(startAt);
    osc.stop(startAt + dur + 0.02);
  }

  function weightFactor(item) {
    if (!item) return 1;
    const area = (item.w || 1) * (item.h || 1);
    if (area >= 6) return 0.68;
    if (area >= 4) return 0.85;
    if (area >= 2) return 1.05;
    return 1.3;
  }

  const audio = {
    isMuted() {
      return muted;
    },
    setMuted(m) {
      muted = Boolean(m);
      if (muted) audio.stopHold();
    },
    toggle() {
      audio.setMuted(!muted);
      return muted;
    },
    tick() {
      const c = ensureCtx();
      if (!c) return;
      noiseBurst(c, 0.035, 1650, 4.5, 0.045);
    },
    pickup(item) {
      const c = ensureCtx();
      if (!c) return;
      const w = weightFactor(item);
      if (item && item.isGem) {
        tone(c, 1180, 1420, 0.09, 'sine', 0.06);
        tone(c, 2240, 2100, 0.12, 'triangle', 0.03);
      } else {
        tone(c, 340 * w, 520 * w, 0.075, 'triangle', 0.065);
        noiseBurst(c, 0.045, 920 * w, 2.2, 0.05);
      }
    },
    place(item) {
      const c = ensureCtx();
      if (!c) return;
      const w = weightFactor(item);
      const t = c.currentTime;
      if (item && item.isGem) {
        tone(c, 1480, 1340, 0.13, 'sine', 0.065, t);
        tone(c, 2960, 2600, 0.1, 'sine', 0.025, t);
      } else if (item && item.category === 'weapon') {
        tone(c, 420 * w, 260 * w, 0.09, 'triangle', 0.075, t);
        tone(c, 980 * w, 860 * w, 0.14, 'sine', 0.032, t);
        noiseBurst(c, 0.05, 1200 * w, 3.0, 0.045, t);
      } else {
        // Stoneware / clay tray settle
        tone(c, 230 * w, 130 * w, 0.085, 'sine', 0.09, t);
        noiseBurst(c, 0.055, 680 * w, 1.8, 0.06, t);
      }
    },
    swap() {
      const c = ensureCtx();
      if (!c) return;
      const t = c.currentTime;
      tone(c, 310, 220, 0.06, 'triangle', 0.055, t);
      tone(c, 460, 580, 0.08, 'triangle', 0.055, t + 0.055);
    },
    rotate() {
      const c = ensureCtx();
      if (!c) return;
      noiseBurst(c, 0.04, 2100, 5.0, 0.065);
      tone(c, 620, 740, 0.045, 'sine', 0.04);
    },
    invalid() {
      const c = ensureCtx();
      if (!c) return;
      const t = c.currentTime;
      tone(c, 155, 105, 0.11, 'sine', 0.09, t);
      tone(c, 140, 95, 0.11, 'triangle', 0.05, t + 0.04);
    },
    socket() {
      const c = ensureCtx();
      if (!c) return;
      const t = c.currentTime;
      tone(c, 880, 880, 0.22, 'sine', 0.07, t);
      tone(c, 1320, 1320, 0.18, 'triangle', 0.045, t + 0.04);
    },
    sortCascade(count = 8) {
      const c = ensureCtx();
      if (!c) return;
      const n = Math.min(10, Math.max(3, count));
      const base = c.currentTime;
      for (let i = 0; i < n; i++) {
        const at = base + i * 0.042;
        tone(c, 360 + i * 48, 320 + i * 48, 0.06, 'triangle', 0.036, at);
        noiseBurst(c, 0.03, 1200 + i * 110, 4.0, 0.028, at);
      }
    },
    updateHold(progress) {
      const c = ensureCtx();
      if (!c) return;
      if (!holdOsc) {
        holdOsc = c.createOscillator();
        holdGain = c.createGain();
        holdOsc.type = 'sawtooth';
        const lp = c.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 640;
        holdOsc.connect(lp).connect(holdGain).connect(c.destination);
        holdGain.gain.setValueAtTime(0.001, c.currentTime);
        holdOsc.start();
      }
      holdOsc.frequency.setTargetAtTime(160 + progress * 420, c.currentTime, 0.03);
      holdGain.gain.setTargetAtTime(0.032 + progress * 0.035, c.currentTime, 0.03);
    },
    stopHold() {
      if (holdOsc && ctx) {
        try {
          holdGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.02);
          holdOsc.stop(ctx.currentTime + 0.06);
        } catch {}
      }
      holdOsc = null;
      holdGain = null;
    },
    salvage() {
      audio.stopHold();
      const c = ensureCtx();
      if (!c) return;
      const t = c.currentTime;
      noiseBurst(c, 0.24, 2400, 1.4, 0.12, t);
      tone(c, 740, 190, 0.18, 'triangle', 0.08, t);
      tone(c, 1280, 960, 0.12, 'sine', 0.05, t + 0.05);
    },
    undo() {
      const c = ensureCtx();
      if (!c) return;
      const t = c.currentTime;
      tone(c, 420, 640, 0.11, 'sine', 0.055, t);
      tone(c, 640, 840, 0.13, 'sine', 0.045, t + 0.06);
    },
    searchPing() {
      const c = ensureCtx();
      if (!c) return;
      tone(c, 540, 500, 0.06, 'sine', 0.04);
    },
    setActivated() {
      const c = ensureCtx();
      if (!c) return;
      const t = c.currentTime;
      tone(c, 523, 523, 0.24, 'triangle', 0.06, t);
      tone(c, 659, 659, 0.26, 'triangle', 0.05, t + 0.07);
      tone(c, 784, 784, 0.34, 'sine', 0.065, t + 0.14);
    },
  };

  KILN.audio = audio;
})(window);
