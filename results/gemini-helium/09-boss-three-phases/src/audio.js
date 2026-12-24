(function (S) {
  'use strict';

  const C = S.CONFIG;
  const U = S.utils;

  // Musical frequencies (D minor / Dorian -> D major on victory)
  const NOTE = {
    D2: 73.42, E2: 82.41, F2: 87.31, G2: 98.00, A2: 110.00, Bb2: 116.54, C3: 130.81,
    D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, Bb3: 233.08, C4: 261.63,
    D4: 293.66, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, A4: 440.00, Bb4: 466.16, C5: 523.25,
    D5: 587.33, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.00, Bb5: 932.33, C6: 1046.50,
    D6: 1174.66,
  };

  // Chord progression: Dm -> Bb -> Gm -> A7 (4 bars)
  const CHORDS = [
    { root: NOTE.D2,  tones: [NOTE.D3, NOTE.F3, NOTE.A3, NOTE.D4], bell: [NOTE.D5, NOTE.A4, NOTE.F4, NOTE.A4] },
    { root: NOTE.Bb2, tones: [NOTE.Bb3, NOTE.D4, NOTE.F4, NOTE.Bb4], bell: [NOTE.F5, NOTE.D5, NOTE.Bb4, NOTE.D5] },
    { root: NOTE.G2,  tones: [NOTE.G3, NOTE.Bb3, NOTE.D4, NOTE.G4], bell: [NOTE.G5, NOTE.D5, NOTE.Bb4, NOTE.G4] },
    { root: NOTE.A2,  tones: [NOTE.A3, NOTE.E4, NOTE.A4, NOTE.C5], bell: [NOTE.E5, NOTE.A4, NOTE.G4, NOTE.E4] },
  ];

  const PARRY_SCALE = [NOTE.D5, NOTE.F5, NOTE.A5, NOTE.C6, NOTE.D6];

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.musicBus = null;
      this.sfxBus = null;
      this.windFilter = null;
      this.windGain = null;
      this.noiseBuf = null;
      this.reverbNode = null;
      this.muted = U.storeGet('muted', false);
      this.volume = U.storeGet('volume', 0.72);
      this.unlocked = false;

      // Bar-synced music state
      this.bpm = C.BPM;
      this.beatDur = 60 / this.bpm;            // 0.5s
      this.barDur = this.beatDur * C.BEATS_PER_BAR; // 2.0s
      this.activePhase = 1;
      this.queuedPhase = null;
      this.musicStarted = false;
      this.musicPaused = false;
      this.virtualTime = 0;
      this.nextStepTime = 0;
      this.stepIndex = 0; // 16th notes (16 per bar)
      this.currentBar = 0;
      this.currentBeat = 0;
      this.lastTransitionBarDeltaMs = 0;
      this.transitionLog = [];
      this.onBarBoundary = null;
      this._lastTrackedBar = -1;
      this._audioClockBase = 0;
      this._virtualAtUnlock = 0;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        this.unlocked = this.ctx.state === 'running';
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
      } catch (_) {
        return;
      }

      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;

      // Soft dynamics compressor so layered boss peaks never clip harshly
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 14;
      comp.ratio.value = 4;
      comp.attack.value = 0.005;
      comp.release.value = 0.14;

      this.master.connect(comp);
      comp.connect(this.ctx.destination);

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.44;
      this.musicBus.connect(this.master);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.85;
      this.sfxBus.connect(this.master);

      // Build procedural noise buffer (2s)
      const sr = this.ctx.sampleRate;
      const len = sr * 2;
      this.noiseBuf = this.ctx.createBuffer(1, len, sr);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      // Build lightweight procedural convolution reverb (cathedral tail)
      this.reverbNode = this._buildReverb(2.1, 2.4);
      const revGain = this.ctx.createGain();
      revGain.gain.value = 0.24;
      this.reverbNode.connect(revGain);
      revGain.connect(this.master);

      // Continuous filtered wind bed (scales with phase!)
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = this.noiseBuf;
      windSrc.loop = true;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 280;
      this.windFilter.Q.value = 1.6;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.04;
      windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.musicBus);
      windSrc.start();

      this._audioClockBase = this.ctx.currentTime;
      this._virtualAtUnlock = this.virtualTime;
      // Align nextStepTime to current virtual step
      const stepDur = this.beatDur / 4;
      this.nextStepTime = this.ctx.currentTime + (stepDur - (this.virtualTime % stepDur));
      this.unlocked = this.ctx.state === 'running';
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().then(() => { this.unlocked = true; }).catch(() => {});
      }
      this.musicStarted = true;
    }

    _buildReverb(seconds, decay) {
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * seconds);
      const buf = this.ctx.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          const env = Math.pow(1 - i / len, decay);
          d[i] = (Math.random() * 2 - 1) * env * 0.5;
        }
      }
      const conv = this.ctx.createConvolver();
      conv.buffer = buf;
      return conv;
    }

    setMuted(m) {
      this.muted = !!m;
      U.storeSet('muted', this.muted);
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    queuePhase(phase) {
      if (phase === this.activePhase && this.queuedPhase === null) return;
      this.queuedPhase = phase;
    }

    forcePhaseImmediate(phase) {
      this.activePhase = phase;
      this.queuedPhase = null;
      this._applyWindProfile(phase);
    }

    resetMusic(phase) {
      this.activePhase = phase || 1;
      this.queuedPhase = null;
      this.musicPaused = false;
      this._applyWindProfile(this.activePhase);
    }

    setPaused(paused) {
      this.musicPaused = !!paused;
      if (this.musicBus && this.ctx) {
        this.musicBus.gain.setTargetAtTime(paused ? 0.14 : 0.44, this.ctx.currentTime, 0.08);
      }
    }

    _applyWindProfile(phase) {
      if (!this.windFilter || !this.windGain || !this.ctx) return;
      const t = this.ctx.currentTime;
      if (phase === 1) {
        this.windFilter.frequency.setTargetAtTime(260, t, 0.35);
        this.windGain.gain.setTargetAtTime(0.045, t, 0.35);
      } else if (phase === 2) {
        this.windFilter.frequency.setTargetAtTime(760, t, 0.25);
        this.windGain.gain.setTargetAtTime(0.16, t, 0.25);
      } else {
        this.windFilter.frequency.setTargetAtTime(420, t, 0.3);
        this.windGain.gain.setTargetAtTime(0.08, t, 0.3);
      }
    }

    getTimeToNextBar() {
      const mod = this.virtualTime % this.barDur;
      return mod < 0.001 ? 0 : this.barDur - mod;
    }

    // Called every animation frame with real (unscaled) dt
    update(realDt) {
      this.virtualTime += realDt;
      const prevBar = this.currentBar;
      this.currentBar = Math.floor(this.virtualTime / this.barDur);
      this.currentBeat = Math.floor((this.virtualTime % this.barDur) / this.beatDur);

      // Virtual software bar-boundary check (works identically even when AudioContext is suspended!)
      if (this.currentBar !== prevBar && this.currentBar !== this._lastTrackedBar) {
        this._lastTrackedBar = this.currentBar;
        const barTime = this.currentBar * this.barDur;
        const deltaMs = Math.abs(this.virtualTime - barTime) * 1000;
        if (this.queuedPhase !== null) {
          const from = this.activePhase;
          this.activePhase = this.queuedPhase;
          this.queuedPhase = null;
          this.lastTransitionBarDeltaMs = Math.round(deltaMs * 10) / 10;
          this.transitionLog.push({
            from,
            to: this.activePhase,
            bar: this.currentBar,
            deltaMs: this.lastTransitionBarDeltaMs,
            t: Math.round(this.virtualTime * 1000) / 1000,
          });
          this._applyWindProfile(this.activePhase);
          if (this.ctx && this.unlocked) this._playBarTransitionCue(this.ctx.currentTime, this.activePhase);
        }
        if (this.onBarBoundary) this.onBarBoundary(this.currentBar, this.activePhase);
      }

      // Real WebAudio lookahead scheduler
      if (!this.ctx || !this.musicStarted || this.ctx.state !== 'running') return;
      const stepDur = this.beatDur / 4; // 0.125s (16th note)
      const lookahead = 0.12;
      if (this.nextStepTime < this.ctx.currentTime - 0.3) {
        this.nextStepTime = this.ctx.currentTime + 0.02;
      }
      while (this.nextStepTime < this.ctx.currentTime + lookahead) {
        if (!this.musicPaused && !this.muted) {
          this._scheduleStep(this.stepIndex, this.nextStepTime);
        }
        this.stepIndex = (this.stepIndex + 1) % 64; // 4-bar phrase loop
        this.nextStepTime += stepDur;
      }
    }

    _playBarTransitionCue(t, phase) {
      if (phase === 2) {
        this._bell(t, NOTE.D4, 0.35, 2.0);
        this._timpani(t, NOTE.D2, 0.55);
      } else if (phase === 3) {
        this._tubularBell(t, NOTE.D3, 0.5, 3.2);
        this._brassChord(t, [NOTE.D3, NOTE.A3, NOTE.D4], 0.25, 1.8);
      }
    }

    _scheduleStep(step, t) {
      const bar = Math.floor(step / 16) % 4;
      const s = step % 16; // 0..15 sixteenth note inside bar
      const chord = CHORDS[bar];
      const p = this.activePhase;

      if (p === 1) {
        // PHASE I: Solemn Cathedral Pulse (cello drone, half-time timpani, sparse glass bell)
        if (s === 0) {
          this._celloDrone(t, chord.root, this.barDur * 1.02, 0.26);
          this._timpani(t, chord.root, 0.34);
          this._bell(t, chord.bell[0], 0.13, 1.6);
        }
        if (s === 8) {
          this._timpani(t, chord.root * 1.5, 0.22);
          this._bell(t, chord.bell[1], 0.11, 1.3);
        }
        if (s === 12) this._bell(t, chord.bell[2], 0.09, 1.1);
        if (s === 14 && (bar === 1 || bar === 3)) this._timpani(t, chord.root, 0.16);
      } else if (p === 2) {
        // PHASE II: Abyssal Free-Fall (driving breakbeat drums, urgent 16th string ostinato, anvil hits)
        if (s === 0 || s === 6 || s === 10) this._kick(t, 0.36);
        if (s === 4 || s === 12) { this._snare(t, 0.22); this._anvil(t, 0.10); }
        if (s % 2 === 0) this._hihat(t, s % 4 === 2 ? 0.08 : 0.045);
        // Driving 16th string ostinato
        const ost = chord.tones[s % chord.tones.length];
        if (s % 2 === 0 || (bar === 3 && s >= 12)) {
          this._stringStab(t, ost * (s % 4 === 0 ? 1 : 2), 0.12, 0.12);
        }
        if (s === 0) this._brassChord(t, [chord.root * 2, chord.tones[1]], 0.13, this.barDur * 0.85);
      } else if (p === 3) {
        // PHASE III: Eclipse Clockface Apocalypse (organ/brass + choir formant + tubular bell + ticking watch!)
        if (s === 0) {
          this._tubularBell(t, chord.root * 2, 0.24, 2.5);
          this._choirPad(t, chord.tones, this.barDur * 0.98, 0.18);
          this._brassChord(t, [chord.root, chord.root * 2, chord.tones[2]], 0.20, this.barDur * 0.9);
          this._kick(t, 0.42);
        }
        if (s === 8) { this._kick(t, 0.36); this._brassChord(t, chord.tones.slice(0, 3), 0.12, 0.8); }
        if (s === 4 || s === 12) this._snare(t, 0.25);
        if (s === 14) { this._kick(t, 0.26); this._snare(t, 0.14); }
        // Frantic clock ticks
        this._clockTick(t, s % 4 === 0 ? 0.095 : 0.055, s % 4 === 0 ? 2200 : 3200);
        // Bass pulse
        if (s % 2 === 0) {
          this._stringStab(t, chord.root * (s % 4 === 0 ? 2 : 1), 0.15, 0.11);
        }
      }
    }

    // ---- Instruments ----
    _celloDrone(t, freq, dur, amp) {
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth'; osc.frequency.setValueAtTime(freq, t);
      osc2.type = 'triangle'; osc2.frequency.setValueAtTime(freq * 1.003, t);
      filt.type = 'lowpass'; filt.frequency.setValueAtTime(280, t);
      filt.frequency.linearRampToValueAtTime(420, t + dur * 0.5);
      filt.frequency.linearRampToValueAtTime(220, t + dur);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(amp, t + 0.18);
      gain.gain.setTargetAtTime(0.001, t + dur * 0.72, 0.18);
      osc.connect(filt); osc2.connect(filt); filt.connect(gain); gain.connect(this.musicBus);
      osc.start(t); osc2.start(t); osc.stop(t + dur + 0.1); osc2.stop(t + dur + 0.1);
    }

    _timpani(t, freq, amp) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 1.45, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.75, t + 0.28);
      gain.gain.setValueAtTime(amp, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain); gain.connect(this.musicBus); gain.connect(this.reverbNode);
      osc.start(t); osc.stop(t + 0.5);
    }

    _kick(t, amp) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      gain.gain.setValueAtTime(amp, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain); gain.connect(this.musicBus);
      osc.start(t); osc.stop(t + 0.2);
    }

    _snare(t, amp) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass'; filt.frequency.value = 1800; filt.Q.value = 0.9;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(amp, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      src.connect(filt); filt.connect(gain); gain.connect(this.musicBus);
      src.start(t); src.stop(t + 0.15);
    }

    _hihat(t, amp) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'highpass'; filt.frequency.value = 6500;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(amp, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
      src.connect(filt); filt.connect(gain); gain.connect(this.musicBus);
      src.start(t); src.stop(t + 0.055);
    }

    _clockTick(t, amp, freq) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.45, t + 0.02);
      gain.gain.setValueAtTime(amp, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.028);
      osc.connect(gain); gain.connect(this.musicBus);
      osc.start(t); osc.stop(t + 0.035);
    }

    _stringStab(t, freq, amp, dur) {
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(1600, t);
      filt.frequency.exponentialRampToValueAtTime(420, t + dur);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(amp, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(filt); filt.connect(gain); gain.connect(this.musicBus);
      osc.start(t); osc.stop(t + dur + 0.02);
    }

    _bell(t, freq, amp, dur) {
      const o1 = this.ctx.createOscillator();
      const o2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o1.type = 'sine'; o1.frequency.setValueAtTime(freq, t);
      o2.type = 'triangle'; o2.frequency.setValueAtTime(freq * 2.0, t);
      const g2 = this.ctx.createGain(); g2.gain.value = 0.25;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(amp, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o1.connect(g); o2.connect(g2); g2.connect(g);
      g.connect(this.musicBus); g.connect(this.reverbNode);
      o1.start(t); o2.start(t); o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
    }

    _tubularBell(t, freq, amp, dur) {
      const ratios = [1, 2.0, 2.756, 4.07];
      const amps = [1, 0.45, 0.3, 0.18];
      ratios.forEach((r, idx) => {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = idx === 0 ? 'sine' : 'triangle';
        o.frequency.setValueAtTime(freq * r, t);
        g.gain.setValueAtTime(amp * amps[idx], t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur / (1 + idx * 0.45));
        o.connect(g); g.connect(this.musicBus); g.connect(this.reverbNode);
        o.start(t); o.stop(t + dur + 0.08);
      });
    }

    _anvil(t, amp) {
      const o = this.ctx.createOscillator();
      const o2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'square'; o.frequency.setValueAtTime(980, t);
      o2.type = 'triangle'; o2.frequency.setValueAtTime(1470, t);
      g.gain.setValueAtTime(amp, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 1280; bp.Q.value = 6;
      o.connect(bp); o2.connect(bp); bp.connect(g); g.connect(this.musicBus);
      o.start(t); o2.start(t); o.stop(t + 0.25); o2.stop(t + 0.25);
    }

    _brassChord(t, freqs, amp, dur) {
      freqs.forEach((f, i) => {
        const o = this.ctx.createOscillator();
        const filt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(f * (i % 2 === 0 ? 1 : 1.002), t);
        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(260, t);
        filt.frequency.linearRampToValueAtTime(1100, t + 0.14);
        filt.frequency.exponentialRampToValueAtTime(380, t + dur);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(amp / freqs.length, t + 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(filt); filt.connect(g); g.connect(this.musicBus);
        o.start(t); o.stop(t + dur + 0.05);
      });
    }

    _choirPad(t, freqs, dur, amp) {
      const f1 = this.ctx.createBiquadFilter();
      const f2 = this.ctx.createBiquadFilter();
      f1.type = 'bandpass'; f1.frequency.value = 720; f1.Q.value = 4.5;
      f2.type = 'bandpass'; f2.frequency.value = 1220; f2.Q.value = 5.0;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(amp, t + 0.42);
      g.gain.setTargetAtTime(0.001, t + dur * 0.72, 0.25);
      freqs.forEach((f) => {
        const o = this.ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(f, t);
        o.connect(f1); o.connect(f2);
        o.start(t); o.stop(t + dur + 0.15);
      });
      f1.connect(g); f2.connect(g); g.connect(this.musicBus); g.connect(this.reverbNode);
    }

    // ---- Combat SFX ----
    _ready() { return this.ctx && !this.muted && this.ctx.state === 'running'; }

    sfxSlash(comboStep) {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      const base = comboStep === 3 ? 420 : comboStep === 2 ? 780 : 1020;
      bp.frequency.setValueAtTime(base * 1.9, t);
      bp.frequency.exponentialRampToValueAtTime(base * 0.55, t + 0.14);
      bp.Q.value = 1.6;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(comboStep === 3 ? 0.34 : 0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (comboStep === 3 ? 0.20 : 0.13));
      src.connect(bp); bp.connect(g); g.connect(this.sfxBus);
      src.start(t); src.stop(t + 0.22);
    }

    sfxHit(heavy) {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(heavy ? 185 : 240, t);
      o.frequency.exponentialRampToValueAtTime(heavy ? 52 : 76, t + (heavy ? 0.16 : 0.08));
      g.gain.setValueAtTime(heavy ? 0.42 : 0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.18 : 0.09));
      o.connect(g); g.connect(this.sfxBus);
      o.start(t); o.stop(t + 0.2);

      // crisp armor click
      const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf;
      const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = heavy ? 1200 : 2200;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(heavy ? 0.25 : 0.14, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      s.connect(hp); hp.connect(ng); ng.connect(this.sfxBus);
      s.start(t); s.stop(t + 0.07);
    }

    // THE #1 SIGNATURE SOUND: Sekiro-grade cathedral blade parry!
    sfxParry(chainCount, isJust) {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const idx = Math.min(PARRY_SCALE.length - 1, Math.max(0, (chainCount || 1) - 1));
      const root = PARRY_SCALE[idx];

      // 1. Sub-bass pressure drop
      const sub = this.ctx.createOscillator();
      const subG = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(160, t);
      sub.frequency.exponentialRampToValueAtTime(38, t + 0.26);
      subG.gain.setValueAtTime(isJust ? 0.58 : 0.44, t);
      subG.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
      sub.connect(subG); subG.connect(this.sfxBus);
      sub.start(t); sub.stop(t + 0.32);

      // 2. FM metallic blade-ring clang
      const car = this.ctx.createOscillator();
      const mod = this.ctx.createOscillator();
      const modG = this.ctx.createGain();
      const ringG = this.ctx.createGain();
      car.type = 'sine'; car.frequency.setValueAtTime(root * 2, t);
      mod.type = 'triangle'; mod.frequency.setValueAtTime(root * 3.17, t);
      modG.gain.setValueAtTime(root * 2.4, t);
      modG.gain.exponentialRampToValueAtTime(20, t + 0.28);
      ringG.gain.setValueAtTime(0.38, t);
      ringG.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
      mod.connect(modG); modG.connect(car.frequency);
      car.connect(ringG); ringG.connect(this.sfxBus); ringG.connect(this.reverbNode);
      car.start(t); mod.start(t); car.stop(t + 0.9); mod.stop(t + 0.9);

      // 3. Pure crystalline harmonic shimmer
      [root, root * 1.5, root * 2.98].forEach((f, i) => {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = i === 0 ? 'triangle' : 'sine';
        o.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(i === 0 ? 0.28 : 0.14, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.72 + i * 0.2);
        o.connect(g); g.connect(this.sfxBus); g.connect(this.reverbNode);
        o.start(t); o.stop(t + 1.15);
      });

      // 4. Crisp white-steel transient snap
      const n = this.ctx.createBufferSource(); n.buffer = this.noiseBuf;
      const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3200;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.38, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      n.connect(hp); hp.connect(ng); ng.connect(this.sfxBus);
      n.start(t); n.stop(t + 0.07);
    }

    sfxTelegraphParry() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(NOTE.A5, t);
      o.frequency.exponentialRampToValueAtTime(NOTE.D6, t + 0.09);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      o.connect(g); g.connect(this.sfxBus); g.connect(this.reverbNode);
      o.start(t); o.stop(t + 0.25);
    }

    sfxTelegraphUnblock() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      [NOTE.D3, NOTE.E3 - 5].forEach((f) => {
        const o = this.ctx.createOscillator();
        const filt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t);
        filt.type = 'lowpass'; filt.frequency.setValueAtTime(640, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.16, t + 0.05);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
        o.connect(filt); filt.connect(g); g.connect(this.sfxBus);
        o.start(t); o.stop(t + 0.42);
      });
    }

    sfxDodge(isPerfect) {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const n = this.ctx.createBufferSource(); n.buffer = this.noiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(isPerfect ? 1800 : 950, t);
      bp.frequency.exponentialRampToValueAtTime(340, t + 0.16);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(isPerfect ? 0.26 : 0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      n.connect(bp); bp.connect(g); g.connect(this.sfxBus);
      n.start(t); n.stop(t + 0.2);
      if (isPerfect) this._bell(t, NOTE.A5, 0.22, 0.65);
    }

    sfxJump(isBounce) {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(isBounce ? 180 : 120, t);
      o.frequency.exponentialRampToValueAtTime(isBounce ? 360 : 210, t + 0.11);
      g.gain.setValueAtTime(isBounce ? 0.22 : 0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      o.connect(g); g.connect(this.sfxBus);
      o.start(t); o.stop(t + 0.14);
    }

    sfxPlayerHurt() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(160, t);
      o.frequency.exponentialRampToValueAtTime(48, t + 0.22);
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      o.connect(g); g.connect(this.sfxBus);
      o.start(t); o.stop(t + 0.26);
    }

    sfxShatter() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const n = this.ctx.createBufferSource(); n.buffer = this.noiseBuf;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2200, t);
      lp.frequency.exponentialRampToValueAtTime(140, t + 1.1);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.5, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.25);
      n.connect(lp); lp.connect(g); g.connect(this.sfxBus); g.connect(this.reverbNode);
      n.start(t); n.stop(t + 1.3);
      this._tubularBell(t, NOTE.D2 * 2, 0.4, 2.2);
    }

    sfxGravityShift() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      this._tubularBell(t, NOTE.A3, 0.34, 1.9);
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(260, t);
      o.frequency.exponentialRampToValueAtTime(74, t + 0.65);
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
      o.connect(g); g.connect(this.sfxBus);
      o.start(t); o.stop(t + 0.75);
    }

    sfxUltimate() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      this._tubularBell(t, NOTE.D4, 0.38, 2.4);
      [0, 0.14, 0.28, 0.42, 0.56].forEach((off, i) => {
        const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf;
        const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400 + i * 480;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.28, t + off);
        g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.14);
        s.connect(bp); bp.connect(g); g.connect(this.sfxBus);
        s.start(t + off); s.stop(t + off + 0.16);
        this._bell(t + off, PARRY_SCALE[i % PARRY_SCALE.length], 0.18, 0.65);
      });
    }

    sfxStaggerBreak() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      this._tubularBell(t, NOTE.A3, 0.42, 2.2);
      this._timpani(t, NOTE.D2, 0.55);
    }

    // THE FINAL BLOW: Radiant D-major Picardy Third cathedral rupture!
    sfxFinalBlow() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      this.sfxShatter();
      const sub = this.ctx.createOscillator();
      const subG = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(110, t);
      sub.frequency.exponentialRampToValueAtTime(28, t + 1.4);
      subG.gain.setValueAtTime(0.75, t);
      subG.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
      sub.connect(subG); subG.connect(this.sfxBus);
      sub.start(t); sub.stop(t + 1.65);

      // Radiant D major cathedral resolution!
      [NOTE.D3, NOTE.Fs4, NOTE.A4, NOTE.D5, NOTE.A5].forEach((f, i) => {
        this._tubularBell(t + 0.08 + i * 0.06, f, 0.24, 3.8);
      });
      this._choirPad(t + 0.25, [NOTE.D3, NOTE.Fs4, NOTE.A4, NOTE.D4], 3.8, 0.26);
    }

    snapshot() {
      return {
        bpm: this.bpm,
        bar: this.currentBar,
        beat: this.currentBeat + 1,
        activePhase: this.activePhase,
        queuedPhase: this.queuedPhase,
        nextBarMs: Math.round(this.getTimeToNextBar() * 1000),
        lastDeltaMs: this.lastTransitionBarDeltaMs,
        unlocked: this.unlocked,
        muted: this.muted,
        transitionLog: this.transitionLog.slice(-4),
      };
    }
  }

  S.AudioEngine = AudioEngine;
})(window.Solvex = window.Solvex || {});
