// Procedural Web Audio sound engine (zero external assets).
const AudioFX = (() => {
  let ctx = null;
  let muted = false;
  let torchGain = null;
  let chargeOsc = null;
  let chargeGain = null;
  let unlocked = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (!unlocked && ctx) {
      unlocked = true;
      setupAmbient();
    }
    return ctx;
  }

  function setupAmbient() {
    if (!ctx) return;
    // Soft low torch crackle bed (filtered noise)
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const crackle = Math.random() < 0.0007 ? (Math.random() * 2 - 1) * 0.9 : 0;
      data[i] = (Math.random() * 2 - 1) * 0.045 + crackle;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 0.8;

    torchGain = ctx.createGain();
    torchGain.gain.value = muted ? 0 : 0.16;

    src.connect(filter);
    filter.connect(torchGain);
    torchGain.connect(ctx.destination);
    src.start();

    // Subtle receptor charge hum
    chargeOsc = ctx.createOscillator();
    chargeOsc.type = 'triangle';
    chargeOsc.frequency.value = 220;
    chargeGain = ctx.createGain();
    chargeGain.gain.value = 0;
    chargeOsc.connect(chargeGain);
    chargeGain.connect(ctx.destination);
    chargeOsc.start();
  }

  function unlock() {
    ensureContext();
  }

  function setMuted(m) {
    muted = m;
    if (torchGain && ctx) {
      torchGain.gain.setTargetAtTime(muted ? 0 : 0.16, ctx.currentTime, 0.08);
    }
    if (chargeGain && ctx && muted) {
      chargeGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    }
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function playTone(freq, dur, vol = 0.12, type = 'sine', slideTo = null) {
    const c = ensureContext();
    if (!c) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t + dur);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function playStep() {
    const c = ensureContext();
    if (!c) return;
    const t = c.currentTime;
    const len = Math.floor(c.sampleRate * 0.045);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 180 + Math.random() * 60;
    const g = c.createGain();
    g.gain.value = 0.09;
    src.connect(f);
    f.connect(g);
    g.connect(c.destination);
    src.start(t);
  }

  function playPickup() {
    playTone(440, 0.14, 0.10, 'sine', 660);
    playTone(660, 0.18, 0.06, 'triangle', 880);
  }

  function playDrop() {
    playTone(420, 0.14, 0.09, 'sine', 260);
  }

  function playDoorOpen() {
    playTone(130, 0.45, 0.14, 'sawtooth', 85);
    setTimeout(() => playTone(392, 0.45, 0.10, 'sine'), 80);
    setTimeout(() => playTone(587.3, 0.65, 0.10, 'sine'), 170);
  }

  function playFreeze() {
    playTone(1175, 0.16, 0.045, 'sine', 1568);
  }

  function playHit() {
    playTone(165, 0.32, 0.16, 'sawtooth', 62);
  }

  function playVictory() {
    const notes = [261.6, 329.6, 392.0, 523.25, 659.25];
    notes.forEach((n, i) => {
      setTimeout(() => playTone(n, 0.75, 0.10, 'triangle'), i * 110);
    });
  }

  function playDrawTick(isLight) {
    playTone(isLight ? 720 : 210, 0.035, 0.02, 'sine');
  }

  function setChargeLevel(level) {
    if (!ctx || !chargeGain || !chargeOsc || muted) return;
    const t = ctx.currentTime;
    const clamped = Math.max(0, Math.min(1, level));
    chargeGain.gain.setTargetAtTime(clamped * 0.04, t, 0.06);
    chargeOsc.frequency.setTargetAtTime(220 + clamped * 260, t, 0.06);
  }

  return {
    unlock,
    setMuted,
    isMuted,
    playStep,
    playPickup,
    playDrop,
    playDoorOpen,
    playFreeze,
    playHit,
    playVictory,
    playDrawTick,
    setChargeLevel,
  };
})();
