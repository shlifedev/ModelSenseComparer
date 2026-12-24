(function (HFL) {
  'use strict';

  /**
   * 100% Procedural Web Audio hit synthesizer.
   * Zero external audio assets. All sonic differences between presets
   * (e.g., 묵직함 vs 경쾌함 vs 밋밋함 vs 과함) come STRICTLY from numeric parameters:
   *  - sfxLayers (0..100%): mix level & layer count (click -> body -> tail/ring)
   *  - subPunch (0..100%): deep 44-105Hz sine sub-drop + low chest thump
   *  - toneBrightness (0..100%): lowpass/bandpass cutoff, transient sharpness, decay length
   *  - pitchVariation (0..12 semitones): combo ascending climb + micro random detune
   */
  class HitAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.compressor = null;
      this.noiseBuffer = null;
      this.muted = false;
      this.unlocked = false;
      this.lastHitAt = 0;
      this.lastWhooshAt = 0;
      this.activeVoices = 0;
      this.maxVoices = 8;
      this.lastEvent = null;
    }

    init() {
      if (this.ctx) return true;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try {
        this.ctx = new AC();
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 6;
        this.compressor.attack.value = 0.003;
        this.compressor.release.value = 0.14;

        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.42;

        this.compressor.connect(this.master);
        this.master.connect(this.ctx.destination);

        // Pre-generate 0.8s white noise buffer once
        const len = Math.floor(this.ctx.sampleRate * 0.8);
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        let seed = 0x1337beef;
        for (let i = 0; i < len; i++) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          data[i] = (seed / 4294967295) * 2 - 1;
        }
        return true;
      } catch (_err) {
        return false;
      }
    }

    unlock() {
      if (!this.init()) return false;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.unlocked = this.ctx.state === 'running';
      return this.unlocked;
    }

    setMuted(muted) {
      this.muted = !!muted;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx.currentTime, 0.015);
      }
    }

    isReady() {
      return !!(this.ctx && this.ctx.state === 'running' && !this.muted);
    }

    /** Compute deterministic synthesis descriptor (also used by telemetry/verification) */
    describeHit(params, opts) {
      const layers = HFL.eff(params, 'sfxLayers') / 100;
      const sub = HFL.eff(params, 'subPunch') / 100;
      const bright = HFL.eff(params, 'toneBrightness') / 100;
      const pitchVar = HFL.eff(params, 'pitchVariation');

      const weight = opts.weight || 1.0;
      const comboStep = opts.comboStep || 0;
      const hitCount = Math.min(opts.hitCount || 1, 12);
      const isGuard = !!opts.isGuard;
      const isGuardBreak = !!opts.isGuardBreak;
      const randVal = opts.rand !== undefined ? opts.rand : 0; // [-1, 1]

      // Semitone shift: ascending combo climb + random micro-detune
      const comboClimb = (pitchVar / 12) * Math.min(comboStep, 4) * 2.2;
      const randDetune = randVal * (pitchVar * 0.35);
      const totalSemitones = comboClimb + randDetune + (isGuard ? 5 : 0) + (isGuardBreak ? -2 : 0);
      const pitchMult = Math.pow(2, totalSemitones / 12);

      // Brightness maps filter cutoff & envelope decay cleanly:
      // Low brightness (0.16, 묵직함): ~640Hz dark, ~240ms heavy tail
      // High brightness (0.90, 경쾌함): ~4380Hz bright crisp, ~75ms snappy tail
      const cutoffHz = Math.round(420 * Math.pow(13.5, bright));
      const baseDecaySec = 0.065 + (1 - bright) * 0.195 + (weight - 1) * 0.065 + sub * 0.07;
      const bodyDecaySec = Math.max(0.055, Math.min(0.42, baseDecaySec));

      // Sub bass drop frequency
      const subStartHz = Math.round((86 + bright * 42) * pitchMult * (weight > 1.8 ? 0.85 : 1));
      const subEndHz = Math.max(32, Math.round((36 + bright * 28) * (isGuard ? 1.5 : 1)));

      return {
        layers,
        sub,
        bright,
        pitchVar,
        pitchMult,
        totalSemitones,
        cutoffHz,
        bodyDecaySec,
        subStartHz,
        subEndHz,
        isGuard,
        isGuardBreak,
        weight,
        hitCount
      };
    }

    playWhoosh(params, opts) {
      if (!this.isReady()) return;
      const layers = HFL.eff(params, 'sfxLayers') / 100;
      if (layers < 0.22) return;
      const now = this.ctx.currentTime;
      if (now - this.lastWhooshAt < 0.045 || this.activeVoices >= this.maxVoices) return;
      this.lastWhooshAt = now;

      const bright = HFL.eff(params, 'toneBrightness') / 100;
      const sub = HFL.eff(params, 'subPunch') / 100;
      const weight = opts.weight || 1.0;
      const dur = 0.08 + (1 - bright) * 0.11 + weight * 0.03;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      const startF = (260 + bright * 1450) * (opts.isDash ? 1.45 : 1);
      const endF = Math.max(140, startF * (opts.isDash ? 0.45 : 0.35 + bright * 0.55));
      filter.frequency.setValueAtTime(startF, now);
      filter.frequency.exponentialRampToValueAtTime(endF, now + dur);
      filter.Q.value = 1.1 + bright * 1.4;

      const gain = this.ctx.createGain();
      const peak = (0.04 + layers * 0.09) * (0.8 + sub * 0.2);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + dur * 0.28);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.compressor);

      this._trackVoice(dur);
      src.start(now, Math.random() * 0.3, dur + 0.02);
    }

    playHit(params, opts) {
      const desc = this.describeHit(params, opts);
      this.lastEvent = desc;

      if (!this.isReady() || desc.layers <= 0.01) return desc;
      const now = this.ctx.currentTime;

      // Rate-limit stacked hits in 80-enemy brawls so audio stays clean & punchy
      if (now - this.lastHitAt < 0.032) return desc;
      if (this.activeVoices >= this.maxVoices) return desc;
      this.lastHitAt = now;

      const crowdGain = 1 + Math.min(desc.hitCount - 1, 6) * 0.05;
      const mix = desc.layers * crowdGain;
      const outGain = this.ctx.createGain();
      outGain.gain.value = 1.0;

      // Gentle overdrive waveshaper when both layers & sub are pushed past healthy bounds (e.g. 과함)
      let dest = this.compressor;
      if (desc.layers > 0.94 && (desc.sub > 0.94 || desc.bright > 0.94)) {
        const shaper = this.ctx.createWaveShaper();
        const curve = new Float32Array(256);
        for (let i = 0; i < 256; i++) {
          const x = (i / 127.5) - 1;
          curve[i] = Math.tanh(x * 3.1);
        }
        shaper.curve = curve;
        outGain.connect(shaper);
        shaper.connect(this.compressor);
        dest = outGain;
      } else {
        outGain.connect(this.compressor);
        dest = outGain;
      }

      // Layer 1: Dry transient click (always present whenever sfxLayers > 0)
      {
        const dur = desc.isGuard ? 0.035 : 0.026 + (1 - desc.bright) * 0.018;
        const osc = this.ctx.createOscillator();
        osc.type = desc.bright > 0.55 ? 'triangle' : 'sine';
        const f0 = (desc.isGuard ? 2100 : 480 + desc.bright * 1850) * desc.pitchMult;
        osc.frequency.setValueAtTime(Math.min(7200, f0), now);
        osc.frequency.exponentialRampToValueAtTime(Math.max(120, f0 * 0.34), now + dur);

        const g = this.ctx.createGain();
        const peak = 0.14 + mix * 0.24;
        g.gain.setValueAtTime(peak, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        osc.connect(g);
        g.connect(dest);
        osc.start(now);
        osc.stop(now + dur + 0.01);
        this._trackVoice(dur + 0.02);
      }

      // Layer 2: Mid-body meaty crunch / snappy crack (active above sfxLayers 20%)
      if (desc.layers > 0.2) {
        const layerAmt = Math.min(1, (desc.layers - 0.2) / 0.6);
        const dur = desc.bodyDecaySec * (desc.isGuard ? 0.68 : 1);
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;

        const filt = this.ctx.createBiquadFilter();
        filt.type = desc.bright > 0.68 ? 'bandpass' : 'lowpass';
        filt.frequency.setValueAtTime(Math.min(8200, desc.cutoffHz * (desc.isGuard ? 1.5 : 1)), now);
        filt.frequency.exponentialRampToValueAtTime(Math.max(140, desc.cutoffHz * 0.25), now + dur);
        filt.Q.value = desc.bright > 0.68 ? 1.8 : 0.9;

        const g = this.ctx.createGain();
        const peak = (0.14 + desc.weight * 0.08) * layerAmt * (desc.layers > 0.95 ? 1.25 : 1);
        g.gain.setValueAtTime(peak, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        src.connect(filt);
        filt.connect(g);
        g.connect(dest);
        src.start(now, Math.random() * 0.25, dur + 0.02);
        this._trackVoice(dur + 0.02);
      }

      // Layer 3: Sub-bass punch drop (44-105Hz) — huge differentiator for 묵직함 vs 경쾌함!
      if (desc.sub > 0.03) {
        const dur = 0.08 + desc.sub * 0.22 + (1 - desc.bright) * 0.1 + (desc.weight > 1.8 ? 0.09 : 0);
        const osc = this.ctx.createOscillator();
        osc.type = desc.sub > 0.78 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(desc.subStartHz, now);
        osc.frequency.exponentialRampToValueAtTime(desc.subEndHz, now + dur * 0.72);

        const g = this.ctx.createGain();
        const peak = desc.sub * (0.28 + desc.weight * 0.11) * (desc.isGuard ? 0.48 : 1);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(peak, now + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        osc.connect(g);
        g.connect(dest);
        osc.start(now);
        osc.stop(now + dur + 0.02);
        this._trackVoice(dur + 0.02);
      }

      // Layer 4: High harmonic metallic ping (prominent on bright crisp hits & shield guards/breaks)
      if ((desc.bright > 0.52 || desc.isGuard || desc.isGuardBreak) && desc.layers > 0.35) {
        const ringDur = desc.isGuardBreak ? 0.34 : desc.isGuard ? 0.18 : 0.065 + desc.bright * 0.05;
        const osc = this.ctx.createOscillator();
        osc.type = desc.isGuardBreak ? 'sawtooth' : 'sine';
        const baseF = (desc.isGuard ? 1540 : desc.isGuardBreak ? 1120 : 1280 + desc.bright * 1450) * desc.pitchMult;
        osc.frequency.setValueAtTime(Math.min(7600, baseF), now);
        osc.frequency.exponentialRampToValueAtTime(Math.max(240, baseF * (desc.isGuardBreak ? 0.32 : 0.96)), now + ringDur);

        const g = this.ctx.createGain();
        const brightAmt = desc.isGuard ? 0.22 : desc.isGuardBreak ? 0.2 : (desc.bright - 0.45) * 0.22;
        g.gain.setValueAtTime(Math.max(0.001, brightAmt * desc.layers), now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + ringDur);

        osc.connect(g);
        g.connect(dest);
        osc.start(now);
        osc.stop(now + ringDur + 0.01);
        this._trackVoice(ringDur + 0.02);
      }

      return desc;
    }

    _trackVoice(durSec) {
      this.activeVoices++;
      setTimeout(() => {
        this.activeVoices = Math.max(0, this.activeVoices - 1);
      }, Math.ceil(durSec * 1000));
    }
  }

  HFL.HitAudio = HitAudio;
})((window.HFL = window.HFL || {}));
