// Continuous Procedural Web Audio Soundscape (100% code-synthesized, zero external audio files)
// Seamlessly morphs across all 24 decades of scale in a closed musical loop:
//   Pixel Eye/Game (8-bit D-major pentatonic lullaby)
//   -> Desk/Room (muffled game speakers + cozy window rain patter + warm room hum)
//   -> Rainy Window & City (open stereo rainfall + distant nocturnal urban wash)
//   -> Storm Clouds (sweeping stratospheric wind + deep distant storm rumble)
//   -> Planet / Star System / Nebula / Galaxy (cathedral cosmic harmonic drone + crystalline star chimes)
//   -> RGB Subpixel -> Pixel Eye (cosmic chimes quantize cleanly back into the 8-bit lullaby!)
(function (global) {
  'use strict';

  const OZ = (global.OneTakeZoom = global.OneTakeZoom || {});
  const M = OZ.Math;

  // Shared D-major pentatonic harmonic palette linking the 8-bit pixel game AND the cosmos!
  const MELODY_HZ = [
    293.66, 369.99, 440.00, 587.33,
    493.88, 440.00, 369.99, 329.63,
    293.66, 440.00, 587.33, 659.25,
    587.33, 493.88, 440.00, 369.99,
  ];

  class SoundscapeEngine {
    constructor() {
      this.ctx = null;
      this.enabled = false;
      this.initialized = false;
      this.masterGain = null;
      this.nodes = {};
      this.lastStepIndex = -1;
    }

    init() {
      if (this.initialized) return true;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return false;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = 0.0001;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Create reusable 3-second pink-ish noise buffer for rain, city wash, and high-altitude wind
      const sr = ctx.sampleRate;
      const len = sr * 3;
      const noiseBuf = ctx.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch++) {
        const out = noiseBuf.getChannelData(ch);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        const rng = M.mulberry32(7001 + ch * 313);
        for (let i = 0; i < len; i++) {
          const white = rng() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.085;
          b6 = white * 0.115926;
        }
      }

      // --- Layer A: Rain & City Ambience (Noise -> variable lowpass + bandpass) ---
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = noiseBuf;
      rainSrc.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'lowpass';
      rainFilter.frequency.value = 900;
      rainFilter.Q.value = 0.7;
      const rainGain = ctx.createGain();
      rainGain.gain.value = 0.0001;
      rainSrc.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      rainSrc.start();

      // --- Layer B: Stratospheric Storm Wind & City Rumble (Noise -> resonant bandpass) ---
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = noiseBuf;
      windSrc.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 320;
      windFilter.Q.value = 2.6;
      const windGain = ctx.createGain();
      windGain.gain.value = 0.0001;
      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(master);
      windSrc.start();

      // --- Layer C: Cosmic Cathedral Chord Drone (D2 + A2 + D3 + F#3 warm detuned pad) ---
      const droneFilter = ctx.createBiquadFilter();
      droneFilter.type = 'lowpass';
      droneFilter.frequency.value = 340;
      droneFilter.Q.value = 1.2;
      const droneGain = ctx.createGain();
      droneGain.gain.value = 0.0001;
      droneFilter.connect(droneGain);
      droneGain.connect(master);

      const chordFreqs = [73.42, 110.0, 146.83, 185.0, 220.0]; // D2, A2, D3, F#3, A3
      const droneOscs = chordFreqs.map((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx < 2 ? 'sine' : 'triangle';
        osc.frequency.value = freq;
        osc.detune.value = (idx - 2) * 4.5;
        const g = ctx.createGain();
        g.gain.value = idx === 0 ? 0.28 : idx < 3 ? 0.18 : 0.10;
        osc.connect(g);
        g.connect(droneFilter);
        osc.start();
        return osc;
      });

      // --- Layer D: Pixel Game Chiptune & Subpixel Crystal Voice ---
      const chipOsc = ctx.createOscillator();
      chipOsc.type = 'triangle';
      chipOsc.frequency.value = 293.66;
      const chipSubOsc = ctx.createOscillator();
      chipSubOsc.type = 'square';
      chipSubOsc.frequency.value = 587.33;
      const chipSubMix = ctx.createGain();
      chipSubMix.gain.value = 0.14;
      const chipFilter = ctx.createBiquadFilter();
      chipFilter.type = 'lowpass';
      chipFilter.frequency.value = 1800;
      const chipEnv = ctx.createGain();
      chipEnv.gain.value = 0.0001;
      const chipBusGain = ctx.createGain();
      chipBusGain.gain.value = 0.0001;

      chipOsc.connect(chipFilter);
      chipSubOsc.connect(chipSubMix);
      chipSubMix.connect(chipFilter);
      chipFilter.connect(chipEnv);
      chipEnv.connect(chipBusGain);
      chipBusGain.connect(master);
      chipOsc.start();
      chipSubOsc.start();

      // --- Layer E: High Cosmic / Subpixel Shimmer Harmonic Sine ---
      const shimmerOsc = ctx.createOscillator();
      shimmerOsc.type = 'sine';
      shimmerOsc.frequency.value = 880;
      const shimmerGain = ctx.createGain();
      shimmerGain.gain.value = 0.0001;
      shimmerOsc.connect(shimmerGain);
      shimmerGain.connect(master);
      shimmerOsc.start();

      this.nodes = {
        rainFilter, rainGain,
        windFilter, windGain,
        droneFilter, droneGain, droneOscs,
        chipOsc, chipSubOsc, chipFilter, chipEnv, chipBusGain,
        shimmerOsc, shimmerGain,
      };
      this.initialized = true;
      return true;
    }

    setEnabled(on) {
      this.enabled = !!on;
      if (this.enabled) {
        if (!this.initialized) this.init();
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      }
      if (this.initialized && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.setTargetAtTime(this.enabled ? 0.38 : 0.0001, now, 0.12);
      }
    }

    toggle() {
      this.setEnabled(!this.enabled);
      return this.enabled;
    }

    // Helper: smooth Gaussian bell around anchor log-scale L on the modular ring [0, 24)
    bell(u, centerL, width) {
      const d = M.wrapSigned(u - centerL, OZ.U_TOTAL);
      return Math.exp(-(d * d) / (2 * width * width));
    }

    update(t, u, isPaused) {
      if (!this.initialized || !this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const n = this.nodes;
      const tau = 0.08;

      // Soften gently when frozen (e.g., paused), keep full richness during playback/scrubbing
      const activeMul = isPaused ? 0.45 : 1.0;

      // 1. Pixel Game / Eye / Subpixel Chiptune Voice (peaks around L=0.0..1.4 & L=23.2..24.0)
      const pixelW = Math.max(this.bell(u, 0.4, 1.35), this.bell(u, 23.4, 0.95));
      // Muffle filter smoothly as camera pulls out of the monitor into the room (L=1.0 -> L=2.6)
      const roomMuffle = M.smoothstep(1.1, 2.5, M.mod(u, OZ.U_TOTAL));
      const chipCutoff = M.lerp(2400, 460, roomMuffle * (u < 6 ? 1 : 0));
      n.chipFilter.frequency.setTargetAtTime(chipCutoff, now, tau);
      n.chipBusGain.gain.setTargetAtTime(pixelW * 0.22 * activeMul, now, tau);

      // Step the chiptune lullaby cleanly on a periodic 360-step grid (4 notes/sec over 90s!)
      const totalSteps = 360;
      const stepFloat = M.loopPhase(t) * totalSteps;
      const stepIdx = Math.floor(stepFloat);
      const stepFrac = stepFloat - stepIdx;
      const noteHz = MELODY_HZ[stepIdx % MELODY_HZ.length];
      if (stepIdx !== this.lastStepIndex) {
        this.lastStepIndex = stepIdx;
        n.chipOsc.frequency.setTargetAtTime(noteHz, now, 0.012);
        n.chipSubOsc.frequency.setTargetAtTime(noteHz * 2, now, 0.012);
      }
      const env = Math.sin(Math.min(1, stepFrac * 1.4) * Math.PI) * Math.exp(-stepFrac * 1.8);
      n.chipEnv.gain.setTargetAtTime(0.25 + 0.75 * env, now, 0.02);

      // 2. Rain & Nocturnal City Ambience (Desk u=1.8 -> Window u=2.65 -> Tower u=3.95 -> City u=5.55)
      const rainRoomW = this.bell(u, 2.0, 0.85);
      const rainOutW = this.bell(u, 4.1, 1.45);
      const rainTotal = Math.min(1.0, rainRoomW * 0.45 + rainOutW * 0.85);
      // Opening window filter: muffled 550Hz inside room -> crisp 3000Hz rainy air outside -> warm 1100Hz over city!
      const rainFreq = u < 2.55
        ? M.lerp(500, 2900, M.smoothstep(1.95, 2.65, u))
        : M.lerp(2900, 850, M.smoothstep(3.8, 6.2, u));
      n.rainFilter.frequency.setTargetAtTime(rainFreq, now, tau);
      n.rainGain.gain.setTargetAtTime(rainTotal * 0.34 * activeMul, now, tau);

      // 3. Stratospheric Storm Wind & Urban Low Rumble (City u=5.2 -> Clouds u=7.25 -> Upper Atmosphere u=8.8)
      const windW = this.bell(u, 6.9, 1.45) + this.bell(u, 4.9, 0.9) * 0.35;
      const windFreq = M.lerp(180, 620, 0.5 + 0.5 * M.pSin(t, 4, 0.5));
      n.windFilter.frequency.setTargetAtTime(windFreq, now, 0.15);
      n.windGain.gain.setTargetAtTime(Math.min(1, windW) * 0.30 * activeMul, now, tau);

      // 4. Deep Cosmic Cathedral Chord Drone (Planet u=8.8 -> Star System -> Nebula -> Galaxy -> Cosmic Web u=22.4)
      const cosmicW = M.smoothstep(7.4, 9.6, u) * (1 - M.smoothstep(22.2, 23.6, u));
      const droneFreq = 220 + 480 * (0.5 + 0.5 * M.pSin(t, 3, 1.2)) + (u > 15 && u < 21 ? 260 : 0);
      n.droneFilter.frequency.setTargetAtTime(droneFreq, now, 0.18);
      n.droneGain.gain.setTargetAtTime(cosmicW * 0.38 * activeMul, now, tau);

      // 5. Ethereal Crystalline Star/Subpixel Shimmer (Orbital Space, Galaxy & Final Link u=21..23.8!)
      const shimW = Math.max(this.bell(u, 9.4, 1.2) * 0.5, this.bell(u, 19.2, 2.2) * 0.65, this.bell(u, 22.8, 1.2) * 0.85);
      const shimNote = MELODY_HZ[(Math.floor(stepFloat * 0.5)) % MELODY_HZ.length] * 2;
      n.shimmerOsc.frequency.setTargetAtTime(shimNote, now, 0.08);
      n.shimmerGain.gain.setTargetAtTime(shimW * 0.075 * activeMul, now, tau);
    }
  }

  OZ.Audio = new SoundscapeEngine();
})(window);
