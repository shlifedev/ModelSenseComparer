// Procedural WebAudio Boss Music & SFX Engine
// - 136 BPM, 4/4 time, 16 steps/measure
// - Strict measure-boundary phase transitions (only switches layers on step === 0!)
// - Zero external audio assets; 100% WebAudio synthesis + algorithmic cathedral delay-reverb
// - Safe headless fallback clock for Node simulation tests & pre-unlock visual beat sync

const BPM = 136;
const STEPS_PER_BAR = 16;
const STEP_DUR = 60 / BPM / 4; // ~0.110294s
const BAR_DUR = STEP_DUR * STEPS_PER_BAR; // ~1.7647s

function midiToFreq(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

// 8-bar D minor epic progression: Dm -> Bb -> C -> A7 | Dm -> F -> Gm -> A7
const CHORDS_MINOR = [
  { root: 38, notes: [50, 53, 57, 62] }, // Dm
  { root: 34, notes: [46, 50, 53, 58] }, // Bb
  { root: 36, notes: [48, 52, 55, 60] }, // C
  { root: 33, notes: [45, 49, 52, 55] }, // A7 (C# harmonic tension)
  { root: 38, notes: [50, 53, 57, 62] }, // Dm
  { root: 41, notes: [53, 57, 60, 65] }, // F
  { root: 43, notes: [55, 58, 62, 67] }, // Gm
  { root: 33, notes: [45, 49, 52, 57] }, // A7
];

// Victory resolution: Dmaj9 -> Gmaj7 -> Bm7 -> Aadd9
const CHORDS_VICTORY = [
  { root: 38, notes: [50, 54, 57, 61, 64] },
  { root: 43, notes: [55, 59, 62, 66] },
  { root: 47, notes: [50, 54, 59, 62] },
  { root: 45, notes: [52, 57, 61, 64] },
];

// Melodic motifs (MIDI notes, null = rest) across 16 steps per bar (4-bar cycle)
const MELODY_P1 = [
  62, null, null, 65, 69, null, 67, null, 65, null, 64, null, 62, null, null, null,
  65, null, null, 62, 58, null, 62, null, 65, null, 69, null, 67, null, null, null,
  67, null, 69, null, 72, null, 69, null, 67, null, 64, null, 60, null, null, null,
  69, null, null, 67, 64, null, 61, null, 64, null, 69, null, 73, null, null, null,
];

const MELODY_P2 = [
  74, null, 77, 74, 81, null, 79, null, 77, 76, 74, null, 72, null, 74, null,
  70, null, 74, 70, 77, null, 74, null, 70, null, 74, 77, 81, null, 79, null,
  72, null, 76, 72, 79, null, 76, null, 72, 74, 76, null, 79, null, 81, null,
  81, null, 79, 76, 73, null, 76, null, 81, null, 85, null, 81, null, null, null,
];

const MELODY_P3 = [
  74, 74, null, 77, 81, null, 86, null, 84, 81, 79, null, 77, null, 76, null,
  77, null, 81, null, 86, null, 82, null, 81, 77, 74, null, 77, null, 81, null,
  79, 82, null, 86, 84, null, 82, null, 79, null, 77, 74, 79, null, 81, null,
  85, null, 81, 76, 73, null, 76, 81, 85, null, 88, null, 86, null, null, null,
];

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.reverbSend = null;
    this.noiseBuffer = null;

    this.unlocked = false;
    this.muted = false;
    this.volume = 0.72;

    // Musical clock state
    this.bpm = BPM;
    this.activePhase = 0; // 0: title/ambient, 1: P1, 2: P2, 3: P3, 4: Victory
    this.queuedPhase = 0;
    this.bar = 0;
    this.step = 0; // 0..15
    this.beatPulse = 0; // 0..1 visual beat pulse decaying each beat
    this.nextStepTime = 0;
    this.fallbackAccum = 0;
    this.schedulerId = null;
    this.duckGain = 1.0;

    // Instrumentation audit log (proves strict step===0 measure-boundary switches)
    this.transitionLog = [];
  }

  unlock() {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this._buildGraph();
      this.nextStepTime = this.ctx.currentTime + 0.06;
      this.schedulerId = window.setInterval(() => this._schedulerTick(), 25);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
  }

  _buildGraph() {
    const ctx = this.ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.16;

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume;

    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0.56;

    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = 0.82;

    // Algorithmic cathedral stereo-ish multi-tap reverb (zero impulse files)
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.32;

    const d1 = ctx.createDelay(1.0);
    const d2 = ctx.createDelay(1.0);
    d1.delayTime.value = 0.19;
    d2.delayTime.value = 0.31;

    const fb1 = ctx.createGain();
    const fb2 = ctx.createGain();
    fb1.gain.value = 0.38;
    fb2.gain.value = 0.34;

    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 2600;

    this.reverbSend.connect(d1);
    this.reverbSend.connect(d2);
    d1.connect(damp);
    d2.connect(damp);
    damp.connect(fb1);
    damp.connect(fb2);
    fb1.connect(d2);
    fb2.connect(d1);
    damp.connect(comp);

    this.musicGain.connect(comp);
    this.musicGain.connect(this.reverbSend);
    this.sfxGain.connect(comp);
    comp.connect(this.master);
    this.master.connect(ctx.destination);

    // Pre-generate 2 seconds of white noise for percussion, wind, & slashes
    const len = ctx.sampleRate * 2;
    this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.master && this.ctx && !this.muted) {
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  // Request a phase music change; ALWAYS queued until step === 0 (measure boundary!)
  requestPhase(phase, immediateOnInit = false) {
    if (immediateOnInit && this.activePhase === 0 && this.bar === 0 && this.step === 0) {
      this.activePhase = phase;
      this.queuedPhase = phase;
      return;
    }
    this.queuedPhase = phase;
  }

  // Momentary ducking for the Final Blow impact frame silence
  duckMusic(durationSec, floorLevel = 0.04) {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, now);
    this.musicGain.gain.linearRampToValueAtTime(floorLevel, now + 0.02);
    this.musicGain.gain.setValueAtTime(floorLevel, now + durationSec);
    this.musicGain.gain.linearRampToValueAtTime(0.56, now + durationSec + 0.45);
  }

  // Called by simulation loop for smooth beatPulse & headless clock advancement
  updateVisualClock(dt) {
    this.beatPulse = Math.max(0, this.beatPulse - dt * 3.8);
    if (!this.ctx || this.ctx.state !== 'running') {
      this.fallbackAccum += dt;
      while (this.fallbackAccum >= STEP_DUR) {
        this.fallbackAccum -= STEP_DUR;
        this._advanceStepClock(null);
      }
    }
  }

  _schedulerTick() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ahead = 0.12;
    // Catch up cleanly if tab was backgrounded
    if (this.nextStepTime < this.ctx.currentTime - 0.5) {
      this.nextStepTime = this.ctx.currentTime + 0.04;
    }
    while (this.nextStepTime < this.ctx.currentTime + ahead) {
      const t = this.nextStepTime;
      this._advanceStepClock(t);
      this.nextStepTime += STEP_DUR;
    }
  }

  _advanceStepClock(audioTime) {
    // STRICT MEASURE-BOUNDARY SWITCH: only transition layers when step === 0
    if (this.step === 0 && this.queuedPhase !== this.activePhase) {
      const from = this.activePhase;
      const to = this.queuedPhase;
      this.activePhase = to;
      this.transitionLog.push({
        from,
        to,
        bar: this.bar,
        step: this.step, // Always 0!
      });
      if (audioTime !== null) {
        this._playMeasureTransitionFill(audioTime, to);
      }
    }

    if (this.step % 4 === 0) {
      this.beatPulse = this.step === 0 ? 1.0 : 0.55;
    }

    if (audioTime !== null) {
      this._scheduleMusicStep(audioTime, this.bar, this.step, this.activePhase);
    }

    this.step++;
    if (this.step >= STEPS_PER_BAR) {
      this.step = 0;
      this.bar++;
    }
  }

  _scheduleMusicStep(t, bar, step, phase) {
    const chordList = phase === 4 ? CHORDS_VICTORY : CHORDS_MINOR;
    const chord = chordList[bar % chordList.length];
    const bar4 = bar % 4;

    if (phase === 0) {
      // Title ambient: cathedral drone + clockwork tick
      if (step === 0) {
        this._synthOrganChord(t, chord.notes.slice(0, 3), BAR_DUR * 0.96, 0.08);
      }
      if (step % 4 === 0) {
        this._synthClockTick(t, step === 0 ? 0.07 : 0.035);
      }
      return;
    }

    if (phase === 4) {
      // Serene Victory Choir + Celestial Chimes
      if (step === 0) {
        this._synthChoirChord(t, chord.notes, BAR_DUR * 0.98, 0.16, 'ah');
      }
      if (step === 0 || step === 6 || step === 10) {
        const note = chord.notes[(step / 2) % chord.notes.length] + 12;
        this._synthBell(t, midiToFreq(note), 1.4, 0.09);
      }
      return;
    }

    // === PHASE 1: SANCTUM BRIDGE (Noble Cathedral Organ + Cello Bass + Timpani/Snare + Harpsichord) ===
    if (phase === 1) {
      if (step === 0) {
        this._synthOrganChord(t, chord.notes, BAR_DUR * 0.92, 0.13);
      }
      // Pulsing 8th-note cello bass ostinato
      if (step % 2 === 0) {
        const accent = step === 0 || step === 8 ? 1.0 : 0.72;
        const octaveBump = step === 14 ? 12 : 0;
        this._synthBass(t, midiToFreq(chord.root + octaveBump), STEP_DUR * 1.7, 0.22 * accent, 650);
      }
      // Noble marching drums
      if (step === 0 || step === 6 || step === 10) {
        this._synthKick(t, step === 0 ? 0.34 : 0.24, 95);
      }
      if (step === 4 || step === 12) {
        this._synthSnare(t, 0.16, 1600);
      }
      if (step % 2 === 0) {
        this._synthHat(t, step % 4 === 2 ? 0.055 : 0.025);
      }
      // Harpsichord/bell regal motif
      const melNote = MELODY_P1[bar4 * 16 + step];
      if (melNote) {
        this._synthBell(t, midiToFreq(melNote), STEP_DUR * 3.4, 0.12);
      }
      return;
    }

    // === PHASE 2: SHATTERED FREEFALL (Double-time Percussion + Cascading Arps + Soaring Strings + Wind) ===
    if (phase === 2) {
      // Driving 16th-note octave bass
      const bassOct = step % 2 === 1 ? 12 : 0;
      const bassVol = step % 4 === 0 ? 0.24 : 0.15;
      this._synthBass(t, midiToFreq(chord.root + bassOct), STEP_DUR * 0.85, bassVol, 1200);

      // Urgent breakbeat / taiko gallop
      if (step === 0 || step === 3 || step === 6 || step === 10 || step === 13) {
        this._synthKick(t, step === 0 || step === 10 ? 0.38 : 0.26, 118);
      }
      if (step === 4 || step === 12 || step === 15) {
        this._synthSnare(t, step === 15 ? 0.12 : 0.22, 2200);
      }
      this._synthHat(t, step % 2 === 0 ? 0.06 : 0.032);

      // Cascading 16th-note astral arpeggio (creates freefall velocity!)
      const arpPattern = [0, 1, 2, 3, 2, 1, 3, 2];
      const arpMidi = chord.notes[arpPattern[step % 8]] + 12;
      this._synthArp(t, midiToFreq(arpMidi), STEP_DUR * 0.9, 0.095);

      // Soaring string lead
      const melNote = MELODY_P2[bar4 * 16 + step];
      if (melNote) {
        this._synthLead(t, midiToFreq(melNote), STEP_DUR * 2.4, 0.12, 2400);
      }
      // Atmospheric rushing wind swell on bar start
      if (step === 0) {
        this._synthWindSwell(t, BAR_DUR, 0.055);
      }
      return;
    }

    // === PHASE 3: TILTED ORRERY (Full Climax: Gothic Formant Choir + Brass Theme + Double-Kick + Polyrhythm Bells) ===
    if (phase === 3) {
      // Formant choir swells on bar start + half bar vowel shift
      if (step === 0) {
        this._synthChoirChord(t, chord.notes, BAR_DUR * 0.52, 0.19, 'ah');
        this._synthOrganChord(t, chord.notes, BAR_DUR * 0.95, 0.10);
      } else if (step === 8) {
        this._synthChoirChord(t, chord.notes, BAR_DUR * 0.48, 0.17, 'oh');
      }

      // Relentless sub-bass pulse
      const oct = step % 4 === 2 ? 12 : 0;
      this._synthBass(t, midiToFreq(chord.root + oct), STEP_DUR * 0.9, step % 4 === 0 ? 0.27 : 0.18, 1500);

      // Thunderous climax drums (double-kick & taiko)
      if (step === 0 || step === 2 || step === 6 || step === 8 || step === 10 || step === 14) {
        this._synthKick(t, step % 8 === 0 ? 0.42 : 0.28, 130);
      }
      if (step === 4 || step === 12) {
        this._synthSnare(t, 0.26, 2600);
      }
      this._synthHat(t, step % 2 === 0 ? 0.07 : 0.038);

      // Polyrhythmic celestial bell ostinato (every 3 steps across bar!)
      if (step % 3 === 0) {
        const bellMidi = chord.notes[(bar + step) % chord.notes.length] + 24;
        this._synthBell(t, midiToFreq(bellMidi), STEP_DUR * 2.6, 0.085);
      }

      // Piercing heroic-tragic brass/string lead
      const melNote = MELODY_P3[bar4 * 16 + step];
      if (melNote) {
        this._synthLead(t, midiToFreq(melNote), STEP_DUR * 2.6, 0.15, 3200);
      }
    }
  }

  _playMeasureTransitionFill(t, targetPhase) {
    // Dramatic cymbal shimmer + timpani downbeat on exact measure change
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(targetPhase === 4 ? 0.12 : 0.22, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.35);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.musicGain);
    src.start(t);
    src.stop(t + 1.4);

    if (targetPhase >= 1 && targetPhase <= 3) {
      this._synthKick(t, 0.45, 110);
    }
  }

  // --- Instrument Synths ---
  _synthBass(t, freq, dur, vol, cutoff) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(freq * 0.5, t);

    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(cutoff * 1.4, t);
    flt.frequency.exponentialRampToValueAtTime(cutoff * 0.45, t + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(flt);
    sub.connect(flt);
    flt.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    sub.start(t);
    osc.stop(t + dur + 0.02);
    sub.stop(t + dur + 0.02);
  }

  _synthOrganChord(t, midiNotes, dur, vol) {
    const ctx = this.ctx;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = 1400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol / midiNotes.length, t + 0.06);
    g.gain.setValueAtTime(vol / midiNotes.length, t + dur * 0.78);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    flt.connect(g);
    g.connect(this.musicGain);

    for (const m of midiNotes) {
      const f = midiToFreq(m);
      const o1 = ctx.createOscillator();
      o1.type = 'sawtooth';
      o1.frequency.setValueAtTime(f, t);
      const o2 = ctx.createOscillator();
      o2.type = 'triangle';
      o2.frequency.setValueAtTime(f * 2, t);
      o1.connect(flt);
      o2.connect(flt);
      o1.start(t);
      o2.start(t);
      o1.stop(t + dur + 0.02);
      o2.stop(t + dur + 0.02);
    }
  }

  _synthChoirChord(t, midiNotes, dur, vol, vowel) {
    const ctx = this.ctx;
    // Dual resonant formant bandpass filters -> authentic cathedral choir aura
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.value = vowel === 'ah' ? 740 : 480;
    f1.Q.value = 4.2;

    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.value = vowel === 'ah' ? 1180 : 900;
    f2.Q.value = 5.0;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.18);
    g.gain.setValueAtTime(vol * 0.9, t + dur * 0.72);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.08);

    f1.connect(g);
    f2.connect(g);
    g.connect(this.musicGain);

    for (const m of midiNotes) {
      const freq = midiToFreq(m + 12);
      for (const det of [-5, 5]) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        osc.detune.setValueAtTime(det, t);
        osc.connect(f1);
        osc.connect(f2);
        osc.start(t);
        osc.stop(t + dur + 0.1);
      }
    }
  }

  _synthArp(t, freq, dur, vol) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _synthLead(t, freq, dur, vol, cutoff) {
    const ctx = this.ctx;
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    o1.type = 'sawtooth';
    o2.type = 'sawtooth';
    o1.frequency.setValueAtTime(freq, t);
    o2.frequency.setValueAtTime(freq, t);
    o1.detune.value = -7;
    o2.detune.value = 7;

    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.Q.value = 2.4;
    flt.frequency.setValueAtTime(cutoff * 0.6, t);
    flt.frequency.linearRampToValueAtTime(cutoff, t + 0.04);
    flt.frequency.exponentialRampToValueAtTime(cutoff * 0.4, t + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.018);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    o1.connect(flt);
    o2.connect(flt);
    flt.connect(g);
    g.connect(this.musicGain);
    o1.start(t);
    o2.start(t);
    o1.stop(t + dur + 0.02);
    o2.stop(t + dur + 0.02);
  }

  _synthBell(t, freq, dur, vol) {
    const ctx = this.ctx;
    const car = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modG = ctx.createGain();
    car.type = 'sine';
    mod.type = 'sine';
    car.frequency.setValueAtTime(freq, t);
    mod.frequency.setValueAtTime(freq * 2.0, t);
    modG.gain.setValueAtTime(freq * 1.1, t);
    modG.gain.exponentialRampToValueAtTime(1, t + dur * 0.4);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    mod.connect(modG);
    modG.connect(car.frequency);
    car.connect(g);
    g.connect(this.musicGain);
    car.start(t);
    mod.start(t);
    car.stop(t + dur + 0.02);
    mod.stop(t + dur + 0.02);
  }

  _synthKick(t, vol, startHz) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.11);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  _synthSnare(t, vol, bpHz) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = bpHz;
    flt.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.musicGain);
    src.start(t);
    src.stop(t + 0.14);
  }

  _synthHat(t, vol) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.musicGain);
    src.start(t);
    src.stop(t + 0.05);
  }

  _synthClockTick(t, vol) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1400, t);
    osc.frequency.exponentialRampToValueAtTime(320, t + 0.025);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.035);
  }

  _synthWindSwell(t, dur, vol) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(350, t);
    bp.frequency.linearRampToValueAtTime(920, t + dur * 0.5);
    bp.frequency.linearRampToValueAtTime(420, t + dur);
    bp.Q.value = 2.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.musicGain);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  // ==================== PROCEDURAL COMBAT SFX ====================

  playSlash(comboStep) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const pitch = comboStep === 'RIPOSTE' ? 1.38 : comboStep === 3 ? 0.85 : 1.0 + comboStep * 0.12;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400 * pitch, t);
    bp.frequency.exponentialRampToValueAtTime(420 * pitch, t + 0.12);
    bp.Q.value = 2.0;

    const g = ctx.createGain();
    const vol = comboStep === 'RIPOSTE' ? 0.34 : comboStep === 3 ? 0.28 : 0.17;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.16);
  }

  playHit(strength = 1) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    // Controlled dynamic range: light hit is crisp and restrained; heavy hit has punch
    const vol = Math.min(0.45, 0.16 + strength * 0.08);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(170 + strength * 24, t);
    osc.frequency.exponentialRampToValueAtTime(46, t + 0.09);

    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.10);

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  // THE STAR SOUND OF THE GAME: Layered crystalline metallic parry resonance!
  playParry(chainCount = 1) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    // Pitch ladder on consecutive chain parries: D5 -> F#5 -> A5 -> D6!
    const ladder = [74, 78, 81, 86];
    const baseFreq = midiToFreq(ladder[Math.min(chainCount - 1, ladder.length - 1)]);

    // 1. Metallic FM clang partials (sword-on-steel crispness)
    const partials = [1.0, 2.756, 5.404];
    partials.forEach((ratio, idx) => {
      const o = ctx.createOscillator();
      o.type = idx === 0 ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(baseFreq * ratio, t);
      const g = ctx.createGain();
      const peak = idx === 0 ? 0.34 : 0.16 / idx;
      const decay = idx === 0 ? 0.65 : 0.28 / idx;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.001, t + decay);
      o.connect(g);
      g.connect(this.sfxGain);
      g.connect(this.reverbSend);
      o.start(t);
      o.stop(t + decay + 0.04);
    });

    // 2. Ultra-sharp steel transient click
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 4200;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.38, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
    n.connect(hp);
    hp.connect(ng);
    ng.connect(this.sfxGain);
    n.start(t);
    n.stop(t + 0.04);

    // 3. Visceral sub-bass impact bloom
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, t);
    sub.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.42, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(t);
    sub.stop(t + 0.24);
  }

  playDodge(perfect = false) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(perfect ? 900 : 520, t);
    bp.frequency.exponentialRampToValueAtTime(perfect ? 3200 : 1400, t + 0.14);
    bp.Q.value = perfect ? 3.5 : 1.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(perfect ? 0.24 : 0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.18);

    if (perfect) {
      [880, 1320].forEach((hz, i) => {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(hz, t + i * 0.03);
        const og = ctx.createGain();
        og.gain.setValueAtTime(0.14, t + i * 0.03);
        og.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
        o.connect(og);
        og.connect(this.sfxGain);
        og.connect(this.reverbSend);
        o.start(t + i * 0.03);
        o.stop(t + 0.36);
      });
    }
  }

  playTelegraph(parryable) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    if (parryable) {
      // Bright crystalline gold glint chime
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(1174.66, t); // D6
      o.frequency.exponentialRampToValueAtTime(1760, t + 0.06); // A6
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.13, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(t);
      o.stop(t + 0.2);
    } else {
      // Menacing crimson unparryable low brass horn warning
      for (const hz of [146.83, 155.56]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(hz, t);
        const flt = ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.value = 540;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.11, t + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
        o.connect(flt);
        flt.connect(g);
        g.connect(this.sfxGain);
        o.start(t);
        o.stop(t + 0.34);
      }
    }
  }

  playPlayerHurt() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.34, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.connect(flt);
    flt.connect(g);
    g.connect(this.sfxGain);
    o.start(t);
    o.stop(t + 0.24);
  }

  playSpecial() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    // Dramatic charge sweep + colossal astral slash chord
    const sweep = ctx.createOscillator();
    sweep.type = 'sawtooth';
    sweep.frequency.setValueAtTime(220, t);
    sweep.frequency.exponentialRampToValueAtTime(880, t + 0.18);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.18, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    sweep.connect(sg);
    sg.connect(this.sfxGain);
    sweep.start(t);
    sweep.stop(t + 0.24);

    // Release blast at +0.18s
    const rt = t + 0.18;
    [587.33, 880, 1174.66].forEach((hz) => {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(hz, rt);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, rt);
      g.gain.exponentialRampToValueAtTime(0.001, rt + 0.65);
      o.connect(g);
      g.connect(this.sfxGain);
      g.connect(this.reverbSend);
      o.start(rt);
      o.stop(rt + 0.68);
    });
    this._synthKick(rt, 0.48, 120);
  }

  playPostureBreak() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    [587.33, 739.99, 880, 1174.66].forEach((hz, i) => {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(hz, t + i * 0.02);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, t + i * 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
      o.connect(g);
      g.connect(this.sfxGain);
      g.connect(this.reverbSend);
      o.start(t + i * 0.02);
      o.stop(t + 0.75);
    });
  }

  playGravityShift() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    // Deep cathedral Orrery bronze bell + rising cosmic whoosh
    [110, 220, 303.6, 594].forEach((hz, i) => {
      const o = ctx.createOscillator();
      o.type = i === 0 ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(hz, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.24 / (i + 1), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.45);
      o.connect(g);
      g.connect(this.sfxGain);
      g.connect(this.reverbSend);
      o.start(t);
      o.stop(t + 1.5);
    });
    this._synthWindSwell(t, 0.85, 0.18);
  }

  playPhaseShatter() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(100, t);
    sub.frequency.exponentialRampToValueAtTime(28, t + 0.65);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.55, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(t);
    sub.stop(t + 0.75);

    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1800, t);
    bp.frequency.exponentialRampToValueAtTime(260, t + 0.7);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.32, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
    n.connect(bp);
    bp.connect(ng);
    ng.connect(this.sfxGain);
    n.start(t);
    n.stop(t + 0.8);
  }

  playFinalBlow() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    this.duckMusic(1.3, 0.03);

    // 1. Sub-bass gravitational collapse drop
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, t);
    sub.frequency.exponentialRampToValueAtTime(24, t + 1.15);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.68, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 1.25);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(t);
    sub.stop(t + 1.3);

    // 2. Blistering astral tear + radiant cathedral chord shimmer
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2800, t);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.45, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    n.connect(hp);
    hp.connect(ng);
    ng.connect(this.sfxGain);
    n.start(t);
    n.stop(t + 0.38);

    // 3. Radiant D-major halo bloom right as slow-mo opens (+0.24s)
    const bt = t + 0.24;
    [293.66, 440, 587.33, 739.99, 1174.66].forEach((hz, i) => {
      const o = ctx.createOscillator();
      o.type = i < 2 ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(hz, bt);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, bt);
      g.gain.linearRampToValueAtTime(0.16, bt + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, bt + 2.4);
      o.connect(g);
      g.connect(this.sfxGain);
      g.connect(this.reverbSend);
      o.start(bt);
      o.stop(bt + 2.5);
    });
  }

  getClockState() {
    return {
      bpm: this.bpm,
      bar: this.bar + 1,
      beat: Math.floor(this.step / 4) + 1,
      step: this.step,
      activePhase: this.activePhase,
      queuedPhase: this.queuedPhase,
      unlocked: this.unlocked,
      muted: this.muted,
      transitionCount: this.transitionLog.length,
      lastTransition: this.transitionLog.length ? this.transitionLog[this.transitionLog.length - 1] : null,
    };
  }
}

module.exports = { AudioEngine, BPM, STEPS_PER_BAR, STEP_DUR, BAR_DUR };
