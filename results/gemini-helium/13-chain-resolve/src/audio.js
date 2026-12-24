// Ear-safe procedural Web Audio synthesizer.
// Ascending pentatonic ladder smoothly folds into a warm upper register so even
// 30-90+ chain steps sound richer and wider without piercing highs or clipping.

const SCALE_SEMITONES = [0, 2, 4, 7, 9, 11]; // Luminous F-Lydian / C-Maj pentatonic flavor
const ROOT_HZ = 261.63; // C4

export function createAudioEngine() {
  let ctx = null;
  let mixBus = null;
  let masterGain = null;
  let muted = false;
  let lastWaveBucket = -1;
  let voicesInBucket = 0;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
        const lowpass = ctx.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.frequency.value = 2350; // Soft roll-off prevents shrill ear fatigue
        lowpass.Q.value = 0.65;

        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -19;
        comp.knee.value = 18;
        comp.ratio.value = 7;
        comp.attack.value = 0.004;
        comp.release.value = 0.16;

        masterGain = ctx.createGain();
        masterGain.gain.value = 0.48;

        mixBus = ctx.createGain();
        mixBus.gain.value = 0.85;

        mixBus.connect(lowpass);
        lowpass.connect(comp);
        comp.connect(masterGain);
        masterGain.connect(ctx.destination);
      } catch (_err) {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function stepToFreq(stepIndex) {
    const s = Math.max(0, stepIndex - 1);
    let degree;
    if (s < 18) {
      degree = s;
    } else {
      // Soft octave-folded harmonic ceiling: oscillates gracefully around degrees 14..19
      // (E5..A5, ~660-880 Hz max!) instead of climbing into harsh >2kHz whistles.
      const overflow = s - 18;
      degree = 14 + (overflow % 5) + Math.min(2, Math.floor(overflow / 16) * 0.5);
    }
    const oct = Math.floor(degree / SCALE_SEMITONES.length);
    const semi = SCALE_SEMITONES[Math.floor(degree) % SCALE_SEMITONES.length] + oct * 12;
    const rawHz = ROOT_HZ * Math.pow(2, semi / 12);
    // Hard safety cap at 940 Hz for fundamentals
    return Math.min(940, rawHz);
  }

  function playNote(family, stepIndex, waveSize = 1, waveIndex = 0) {
    const ac = ensureContext();
    if (!ac || !mixBus) return;

    // Limit simultaneous melodic voices inside the same wave to max 3
    if (waveIndex !== lastWaveBucket) {
      lastWaveBucket = waveIndex;
      voicesInBucket = 0;
    }
    if (voicesInBucket >= 3) return;
    voicesInBucket += 1;

    const now = ac.currentTime;
    const freq = stepToFreq(stepIndex);
    const highWarmth = stepIndex > 22 ? 0.82 : 1;
    const gainScale = (0.14 * highWarmth) / Math.sqrt(Math.max(1, Math.min(4, waveSize)));

    const osc = ac.createOscillator();
    const filt = ac.createBiquadFilter();
    const env = ac.createGain();

    filt.type = 'lowpass';
    env.gain.setValueAtTime(0.0001, now);

    if (family === 'ignis') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq * 0.995, now);
      osc.frequency.exponentialRampToValueAtTime(freq, now + 0.025);
      filt.frequency.setValueAtTime(1450, now);
      filt.frequency.exponentialRampToValueAtTime(480, now + 0.22);
      env.gain.linearRampToValueAtTime(gainScale * 1.05, now + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    } else if (family === 'volt') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      filt.frequency.setValueAtTime(2100, now);
      env.gain.linearRampToValueAtTime(gainScale * 0.92, now + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      // Warm soft fifth harmonic
      const over = ac.createOscillator();
      const overGain = ac.createGain();
      over.type = 'sine';
      over.frequency.setValueAtTime(freq * 1.5, now);
      overGain.gain.setValueAtTime(gainScale * 0.16, now);
      overGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      over.connect(overGain);
      overGain.connect(mixBus);
      over.start(now);
      over.stop(now + 0.16);
    } else if (family === 'echo') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      filt.frequency.setValueAtTime(1800, now);
      env.gain.linearRampToValueAtTime(gainScale * 0.95, now + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      // Gentle delayed glass chime echo
      const sub = ac.createOscillator();
      const subGain = ac.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(freq * 0.5, now);
      subGain.gain.setValueAtTime(0.0001, now);
      subGain.gain.linearRampToValueAtTime(gainScale * 0.24, now + 0.045);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
      sub.connect(subGain);
      subGain.connect(mixBus);
      sub.start(now);
      sub.stop(now + 0.35);
    } else {
      // prism
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      filt.frequency.setValueAtTime(2000, now);
      env.gain.linearRampToValueAtTime(gainScale * 0.88, now + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    }

    // Past step 20, add a velvety low-octave undertone so energy feels bigger, not shriller!
    if (stepIndex >= 20 && voicesInBucket === 1) {
      const sub = ac.createOscillator();
      const subGain = ac.createGain();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(freq * 0.25, now);
      subGain.gain.setValueAtTime(0.0001, now);
      subGain.gain.linearRampToValueAtTime(0.045, now + 0.015);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      sub.connect(subGain);
      subGain.connect(mixBus);
      sub.start(now);
      sub.stop(now + 0.28);
    }

    osc.connect(filt);
    filt.connect(env);
    env.connect(mixBus);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  function playHold(durationSec = 0.95) {
    const ac = ensureContext();
    if (!ac || !mixBus) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const filt = ac.createBiquadFilter();
    const env = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(98, now);
    osc.frequency.exponentialRampToValueAtTime(196, now + Math.max(0.18, durationSec * 0.92));
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(180, now);
    filt.frequency.exponentialRampToValueAtTime(640, now + Math.max(0.18, durationSec * 0.92));
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.12, now + durationSec * 0.55);
    env.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.22, durationSec));
    osc.connect(filt);
    filt.connect(env);
    env.connect(mixBus);
    osc.start(now);
    osc.stop(now + Math.max(0.25, durationSec + 0.05));
  }

  function playBurst(tier = 0) {
    const ac = ensureContext();
    if (!ac || !mixBus) return;
    const now = ac.currentTime;
    // Warm sub thump
    const kick = ac.createOscillator();
    const kEnv = ac.createGain();
    kick.type = 'sine';
    kick.frequency.setValueAtTime(118, now);
    kick.frequency.exponentialRampToValueAtTime(46, now + 0.34);
    kEnv.gain.setValueAtTime(0.0001, now);
    kEnv.gain.linearRampToValueAtTime(0.28, now + 0.008);
    kEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
    kick.connect(kEnv);
    kEnv.connect(mixBus);
    kick.start(now);
    kick.stop(now + 0.56);

    // Lush major-9th warm chord bloom
    const notes = tier >= 3 ? [130.81, 196.0, 261.63, 329.63, 392.0, 493.88, 587.33] : [130.81, 196.0, 261.63, 329.63, 493.88];
    const perGain = 0.24 / notes.length;
    notes.forEach((hz, idx) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = idx < 2 ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(hz, now + idx * 0.018);
      g.gain.setValueAtTime(0.0001, now + idx * 0.018);
      g.gain.linearRampToValueAtTime(perGain, now + idx * 0.018 + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);
      o.connect(g);
      g.connect(mixBus);
      o.start(now + idx * 0.018);
      o.stop(now + 1.42);
    });
  }

  function playRoundClear() {
    const ac = ensureContext();
    if (!ac || !mixBus) return;
    const now = ac.currentTime;
    [392.0, 493.88, 587.33, 783.99].forEach((hz, i) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'sine';
      const t = now + i * 0.075;
      o.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      o.connect(g);
      g.connect(mixBus);
      o.start(t);
      o.stop(t + 0.6);
    });
  }

  function playRewind() {
    const ac = ensureContext();
    if (!ac || !mixBus) return;
    const now = ac.currentTime;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(640, now);
    o.frequency.exponentialRampToValueAtTime(220, now + 0.28);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.1, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    o.connect(g);
    g.connect(mixBus);
    o.start(now);
    o.stop(now + 0.32);
  }

  function playUiTick(pitch = 440) {
    const ac = ensureContext();
    if (!ac || !mixBus) return;
    const now = ac.currentTime;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(pitch, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.05, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    o.connect(g);
    g.connect(mixBus);
    o.start(now);
    o.stop(now + 0.075);
  }

  function unlock() {
    ensureContext();
  }

  function setMuted(next) {
    muted = Boolean(next);
    if (masterGain && ctx) {
      masterGain.gain.setValueAtTime(muted ? 0 : 0.48, ctx.currentTime);
    }
    return muted;
  }

  return {
    unlock,
    setMuted,
    isMuted: () => muted,
    playNote,
    playHold,
    playBurst,
    playRoundClear,
    playRewind,
    playUiTick,
  };
}
