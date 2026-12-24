// out/src/engine/audio.js
// Pure-code Web Audio API retro sound synthesizer (zero external audio files).
(function (root) {
  'use strict';

  const School = (root.School = root.School || {});

  let audioCtx = null;
  let muted = false;
  let lastPlayAt = {};

  function getContext() {
    if (muted) return null;
    if (!audioCtx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      try {
        audioCtx = new AC();
      } catch (_) {
        return null;
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      try { audioCtx.resume(); } catch (_) {}
    }
    return audioCtx;
  }

  function tone(ctx, freq, startOffset, duration, type, volume, endFreq) {
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume || 0.12, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function play(name) {
    if (muted) return;
    const key = String(name || 'star');
    const nowMs = Date.now();
    // Rate-limit identical sound triggers so rapid collisions don't clip
    if (lastPlayAt[key] && nowMs - lastPlayAt[key] < 55) return;
    lastPlayAt[key] = nowMs;

    const ctx = getContext();
    if (!ctx) return;

    try {
      if (key === 'star') {
        tone(ctx, 784, 0, 0.09, 'triangle', 0.13);
        tone(ctx, 1046.5, 0.06, 0.14, 'sine', 0.12);
      } else if (key === 'bonus' || key === 'levelup') {
        tone(ctx, 523.25, 0, 0.09, 'triangle', 0.12);
        tone(ctx, 659.25, 0.07, 0.09, 'triangle', 0.12);
        tone(ctx, 783.99, 0.14, 0.12, 'triangle', 0.12);
        tone(ctx, 1046.5, 0.21, 0.2, 'sine', 0.13);
      } else if (key === 'hit') {
        tone(ctx, 190, 0, 0.18, 'sawtooth', 0.14, 65);
        tone(ctx, 120, 0.03, 0.16, 'triangle', 0.12, 48);
      } else if (key === 'dash') {
        tone(ctx, 320, 0, 0.09, 'sine', 0.08, 620);
      } else if (key === 'gameover') {
        tone(ctx, 392, 0, 0.15, 'triangle', 0.12);
        tone(ctx, 349.23, 0.15, 0.15, 'triangle', 0.12);
        tone(ctx, 311.13, 0.30, 0.16, 'triangle', 0.12);
        tone(ctx, 261.63, 0.46, 0.32, 'sine', 0.13);
      } else if (key === 'pass') {
        tone(ctx, 587.33, 0, 0.1, 'sine', 0.11);
        tone(ctx, 739.99, 0.09, 0.1, 'sine', 0.11);
        tone(ctx, 880, 0.18, 0.22, 'triangle', 0.13);
      } else {
        tone(ctx, 520, 0, 0.08, 'sine', 0.09, 640);
      }
    } catch (_) {}
  }

  function setMuted(val) {
    muted = !!val;
  }

  function isMuted() {
    return muted;
  }

  School.audio = {
    play,
    setMuted,
    isMuted
  };
})(typeof self !== 'undefined' ? self : window);
