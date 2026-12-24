// Procedural Web Audio Synthesizer for AETHER CIRCUIT.
// Zero external audio files.
// Ear-safe past 30-80+ chain steps via Shepard-folded Lydian pentatonic pitch synthesis,
// warm high-shelf/lowpass master filtering, dynamic compression, and velocity ducking.

const LYDIAN_SEMITONES = [0, 2, 4, 6, 7, 9, 11]; // C Lydian: consonant even in dense parallel waves

function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Shepard-Risset Gaussian loudness envelope centered around 520 Hz (comfortable warm midrange).
// Guarantees perceived pitch climbs EVERY step (0..90+) while never screeching above ~1150 Hz!
function shepardWeight(hz) {
  if (hz < 140 || hz > 1180) return 0;
  const centerLog = Math.log2(500);
  const dist = Math.log2(hz) - centerLog;
  return Math.exp(-0.5 * (dist / 0.72) * (dist / 0.72));
}

export class AetherSynth {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.activeVoices = 0;
    this.maxVoices = 12;
  }

  ensureContext() {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
        const masterGain = this.ctx.createGain();
        masterGain.gain.value = 0.58;

        // Warm tone shaper: gently softens harsh highs above 2.6 kHz and caps ceiling at 5.2 kHz
        const highShelf = this.ctx.createBiquadFilter();
        highShelf.type = 'highshelf';
        highShelf.frequency.value = 2600;
        highShelf.gain.value = -5.5;

        const lowpass = this.ctx.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.frequency.value = 5000;
        lowpass.Q.value = 0.7;

        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 18;
        comp.ratio.value = 8;
        comp.attack.value = 0.004;
        comp.release.value = 0.14;

        masterGain.connect(highShelf);
        highShelf.connect(lowpass);
        lowpass.connect(comp);
        comp.connect(this.ctx.destination);
        this.master = masterGain;
      } catch (_) {
        return null;
      }
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.muted ? 0.0001 : 0.58, now, 0.02);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  // Compute ear-safe dual-octave Shepard frequencies for arbitrary step 0..100+
  getShepardLayers(stepIndex, intervalOffset = 0) {
    // Advance scale degree steadily every step, smoothly wrapping within a 2-octave Lydian band
    const degree = stepIndex + intervalOffset;
    const scaleIdx = ((degree % LYDIAN_SEMITONES.length) + LYDIAN_SEMITONES.length) % LYDIAN_SEMITONES.length;
    const semitone = LYDIAN_SEMITONES[scaleIdx];

    // Base pitch class climbs smoothly modulo 12 while octave layers cross-fade via Gaussian window
    const pitchClass = (semitone + Math.floor(degree / LYDIAN_SEMITONES.length) * 2) % 12;
    const baseMidi = 48 + pitchClass; // C3..B3 anchor

    const layers = [];
    for (let oct = 0; oct <= 2; oct++) {
      const hz = midiToHz(baseMidi + oct * 12);
      const w = shepardWeight(hz);
      if (w > 0.06) {
        layers.push({ hz, weight: w });
      }
    }
    return layers;
  }

  _playVoice(hz, startTime, duration, peakGain, waveType = 'sine', filterHz = 3200) {
    if (!this.ctx || !this.master || this.activeVoices >= this.maxVoices) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = waveType;
    osc.frequency.setValueAtTime(hz, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterHz, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);

    this.activeVoices += 1;
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      try {
        osc.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch (_) {}
    };

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  // Play a causal wave (handles parallel simultaneous events as a lush strummed Lydian chord!)
  playWave(wave, speedMult = 1, scoreTier = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !wave || !wave.events.length) return;
    if (!Number.isFinite(speedMult)) return;

    const now = ctx.currentTime + 0.005;

    if (wave.phase === 'breath') {
      this.playBreath(wave.durationMs / speedMult);
      return;
    }
    if (wave.phase === 'detonate') {
      this.playDetonate(scoreTier);
      return;
    }
    if (wave.phase === 'epilogue') {
      const ev = wave.events[0];
      if (ev && ev.kind === 'ROUND_CLEAR') this.playRoundClear();
      return;
    }

    const events = wave.events;
    const step = wave.pitchStep || 0;
    // Cap simultaneous audio notes per wave to 3 strummed voices for clarity & zero clipping
    const voiceCount = Math.min(3, events.length);
    // Automatically duck gain slightly as chain speed increases (step 25+ feels silky, never harsh)
    const speedDuck = speedMult >= 4 ? 0.58 : speedMult >= 2 ? 0.78 : 1.0;
    const stepDuck = Math.max(0.55, 1 - Math.min(40, step) * 0.01);
    const durScale = speedMult >= 4 ? 0.55 : speedMult >= 2 ? 0.75 : 1.0;

    for (let i = 0; i < voiceCount; i++) {
      const ev = events[i];
      const onset = now + i * (speedMult >= 4 ? 0.006 : 0.014);
      const chordOffset = i === 0 ? 0 : i === 1 ? 2 : 4; // root, 3rd, 5th in Lydian
      const layers = this.getShepardLayers(step, chordOffset);

      let waveType = 'sine';
      let dur = 0.16 * durScale;
      let baseGain = 0.14 * speedDuck * stepDuck / Math.sqrt(voiceCount);
      let filterHz = 3000;

      if (ev.kind === 'FUSION' || ev.kind === 'SUPERNOVA') {
        this._playImpactSub(onset, ev.kind === 'SUPERNOVA' ? 0.28 : 0.2);
        waveType = 'triangle';
        dur = 0.34 * durScale;
        baseGain *= 1.25;
        filterHz = 3800;
      } else if (ev.category === 'exp') {
        waveType = 'triangle';
        dur = 0.24 * durScale;
        filterHz = 2600;
      } else if (ev.category === 'mult') {
        waveType = 'triangle';
        dur = 0.18 * durScale;
        filterHz = 2800;
      } else if (ev.category === 'module') {
        waveType = 'sine';
        dur = 0.2 * durScale;
        filterHz = 3400;
      } else {
        waveType = 'sine';
        dur = 0.14 * durScale;
        filterHz = 2400;
      }

      for (let l = 0; l < layers.length; l++) {
        this._playVoice(layers[l].hz, onset, dur, baseGain * layers[l].weight, waveType, filterHz);
      }
    }
  }

  _playImpactSub(startTime, peakGain = 0.22) {
    if (!this.ctx || !this.master) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, startTime);
    osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.22);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.28);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(startTime);
    osc.stop(startTime + 0.3);
  }

  // The Breath Hold (숨 멈춤): filtered inward swell -> brief dead silence before explosion!
  playBreath(durationMs = 780) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime + 0.005;
    const swellSec = Math.max(0.18, Math.min(0.85, (durationMs * 0.82) / 1000));

    // Warm rising sine inhale that pulls tight and cuts to silence right before detonation
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + swellSec * 0.85);
    osc.frequency.exponentialRampToValueAtTime(220, now + swellSec);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(260, now);
    filter.frequency.exponentialRampToValueAtTime(880, now + swellSec * 0.8);
    filter.Q.value = 1.8;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + swellSec * 0.78);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + swellSec);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + swellSec + 0.02);
  }

  // Final Detonation: deep resonant boom + lush Lydian Maj9 chord scaling with score tier!
  playDetonate(scoreTier = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime + 0.005;

    // Deep sub-bass punch
    this._playImpactSub(now, 0.32);

    // Rich harmonic chord bloom (more lush shimmer for higher score tiers up to 1e30+)
    const chordMidis =
      scoreTier >= 5
        ? [48, 55, 62, 64, 67, 71, 74] // Full Cosmic Cmaj9#11 bloom
        : scoreTier >= 3
        ? [48, 55, 60, 64, 67, 71]     // Lush Cmaj7
        : [48, 55, 60, 64, 67];        // Warm C major

    chordMidis.forEach((m, idx) => {
      const hz = midiToHz(m);
      const delay = idx * 0.028;
      const g = Math.max(0.05, 0.14 - idx * 0.012);
      this._playVoice(hz, now + delay, 0.72 + scoreTier * 0.08, g, idx < 2 ? 'sine' : 'triangle', 3200);
    });
  }

  playInstantSnap(scoreTier = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playDetonate(scoreTier);
  }

  playRoundClear() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime + 0.01;
    const notes = [60, 64, 67, 72, 76];
    notes.forEach((m, i) => {
      this._playVoice(midiToHz(m), now + i * 0.065, 0.42, 0.11, 'triangle', 3400);
    });
  }

  playUiTick(pitch = 560) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    this._playVoice(pitch, ctx.currentTime + 0.002, 0.055, 0.06, 'sine', 2200);
  }
}
