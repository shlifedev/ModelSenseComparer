(function (App) {
  'use strict';

  /**
   * Procedural WebAudio Impact & Foley Synthesizer.
   * Zero external sound files. Every tonal difference (Heavy vs Snappy vs Overcooked)
   * emerges strictly from the numeric config parameters: impactAudio, subBass, pitchVar, hitstop.
   */
  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.compressor = null;
      this.noiseBuffer = null;
      this.muted = false;
      this.volume = 0.72;
      this.budgetEnabled = true;

      // Voice pool telemetry
      this.activeVoices = 0;
      this.coalescedCount = 0;
      this.lastHitTimeByPan = new Map();
      this.lastHitFrameByPan = new Map();
      this.lastSwingTime = 0;
    }

    ensureContext() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return this.ctx;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -10;
        this.compressor.knee.value = 14;
        this.compressor.ratio.value = 6;
        this.compressor.attack.value = 0.002;
        this.compressor.release.value = 0.09;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : this.volume;

        this.compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        // Pre-bake 1.2s white noise buffer (zero external assets)
        const sampleRate = this.ctx.sampleRate;
        const length = Math.floor(sampleRate * 1.2);
        const buf = this.ctx.createBuffer(1, length, sampleRate);
        const data = buf.getChannelData(0);
        let seed = 0x13579bdf;
        for (let i = 0; i < length; i++) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          data[i] = (seed / 0xffffffff) * 2 - 1;
        }
        this.noiseBuffer = buf;
      } catch (_) {
        this.ctx = null;
      }
      return this.ctx;
    }

    unlock() {
      const ctx = this.ensureContext();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    }

    isSuspended() {
      return !this.ctx || this.ctx.state === 'suspended';
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.01);
      }
    }

    setVolume(vol) {
      this.volume = Math.max(0, Math.min(1, vol));
      if (this.masterGain && this.ctx && !this.muted) {
        this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.01);
      }
    }

    createPanNode(panValue) {
      if (!this.ctx) return null;
      if (typeof this.ctx.createStereoPanner === 'function') {
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = Math.max(-1, Math.min(1, panValue || 0));
        panner.connect(this.compressor);
        return panner;
      }
      return this.compressor;
    }

    trackVoice(durationSec) {
      this.activeVoices++;
      setTimeout(() => {
        this.activeVoices = Math.max(0, this.activeVoices - 1);
      }, Math.ceil(durationSec * 1000) + 35);
    }

    /**
     * Swing whoosh triggered during active frame start.
     */
    playSwing(cfg, moveWeight, comboIndex, pan) {
      if (this.muted) return;
      const layerGain = App.Config.getEffectiveValue(cfg, 'impactAudio');
      const subGain = App.Config.getEffectiveValue(cfg, 'subBass');
      if (layerGain <= 0.01 && subGain <= 0.01) return;

      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== 'running') return;

      const now = ctx.currentTime;
      if (this.budgetEnabled && now - this.lastSwingTime < 0.04) return;
      this.lastSwingTime = now;

      const maxVoices = App.Config.VFX_BUDGET_POLICY.caps.maxAudioVoices;
      if (this.budgetEnabled && this.activeVoices >= maxVoices) {
        this.coalescedCount++;
        return;
      }

      const pitchVar = App.Config.getEffectiveValue(cfg, 'pitchVar');
      const weightRatio = Math.min(2.0, subGain / (layerGain + 0.35));
      const pitchMul = Math.pow(2, ((comboIndex * 0.45 * pitchVar) / 12));

      const dest = this.createPanNode(pan);
      const dur = 0.08 + Math.min(0.14, weightRatio * 0.065) * moveWeight;

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      const startFreq = Math.max(220, (1350 - weightRatio * 480) * pitchMul);
      const endFreq = Math.max(120, (420 - weightRatio * 140) * pitchMul);
      filter.frequency.setValueAtTime(startFreq, now);
      filter.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
      filter.Q.value = 1.6 + (1 - Math.min(1, weightRatio * 0.5)) * 1.4;

      const gain = ctx.createGain();
      const peak = Math.min(0.24, (layerGain * 0.14 + subGain * 0.04) * (0.75 + moveWeight * 0.25));
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + dur * 0.28);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);

      src.start(now, Math.random() * 0.6, dur + 0.02);
      this.trackVoice(dur);
    }

    /**
     * Dash burst whoosh.
     */
    playDash(cfg, pan) {
      if (this.muted) return;
      const layerGain = App.Config.getEffectiveValue(cfg, 'impactAudio');
      const subGain = App.Config.getEffectiveValue(cfg, 'subBass');
      if (layerGain <= 0.01 && subGain <= 0.01) return;

      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const dest = this.createPanNode(pan);

      const dur = 0.12;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(900, now);
      filter.frequency.exponentialRampToValueAtTime(2800, now + dur);

      const gain = ctx.createGain();
      const peak = Math.min(0.22, layerGain * 0.14 + 0.03);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      src.start(now, Math.random() * 0.5, dur + 0.02);
      this.trackVoice(dur);
    }

    /**
     * Multi-layer Impact Synthesizer.
     * Returns { triggered, pitchSt, coalesced } for the frame timeline.
     */
    playImpact(opts) {
      const {
        cfg,
        moveWeight = 1.0,
        comboIndex = 0,
        hitCount = 1,
        enemyKind = 'light',
        blocked = false,
        guardBroken = false,
        pan = 0,
        rngVal = 0.5,
        simFrame = -1,
      } = opts;

      const layerGain = App.Config.getEffectiveValue(cfg, 'impactAudio');
      const subGain = App.Config.getEffectiveValue(cfg, 'subBass');
      const pitchVar = App.Config.getEffectiveValue(cfg, 'pitchVar');
      const hitstopFrames = App.Config.getEffectiveValue(cfg, 'hitstop');

      // Nothing enabled -> silent (true 0% anatomy behavior)
      if (layerGain <= 0.001 && subGain <= 0.001) {
        return { triggered: false, pitchSt: 0, coalesced: false };
      }

      // Compute deterministic pitch delta for timeline display even if audio muted/suspended
      const comboStepSt = comboIndex * (pitchVar * 0.58);
      const randSt = (rngVal * 2 - 1) * (pitchVar * 0.32);
      const weightDarkeningSt = -Math.min(5.0, subGain * 2.2) + (enemyKind === 'heavy' ? -1.5 : enemyKind === 'light' ? 0.8 : 0);
      const totalSt = comboStepSt + randSt + (pitchVar > 0 ? weightDarkeningSt * 0.35 : 0);

      if (this.muted) {
        return { triggered: true, pitchSt: totalSt, coalesced: false };
      }

      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== 'running') {
        return { triggered: true, pitchSt: totalSt, coalesced: false };
      }

      const now = ctx.currentTime;
      const panKey = Math.round((pan || 0) * 10);
      const lastT = this.lastHitTimeByPan.has(panKey) ? this.lastHitTimeByPan.get(panKey) : -1;
      const lastF = this.lastHitFrameByPan.has(panKey) ? this.lastHitFrameByPan.get(panKey) : -99;
      const maxVoices = App.Config.VFX_BUDGET_POLICY.caps.maxAudioVoices;

      if (this.budgetEnabled) {
        const sameBurst = simFrame >= 0 ? Math.abs(simFrame - lastF) <= 1 : true;
        if (lastT >= 0 && now - lastT < 0.016 && sameBurst) {
          this.coalescedCount++;
          return { triggered: true, pitchSt: totalSt, coalesced: true };
        }
        if (this.activeVoices >= maxVoices) {
          this.coalescedCount++;
          return { triggered: true, pitchSt: totalSt, coalesced: true };
        }
      }
      this.lastHitTimeByPan.set(panKey, now);
      if (simFrame >= 0) this.lastHitFrameByPan.set(panKey, simFrame);

      const dest = this.createPanNode(pan);
      // Smoothly thicken chord for multi-hits without blowing speakers
      const crowdScale = 1 + Math.min(0.45, Math.log2(Math.max(1, hitCount)) * 0.14);
      const pitchRatio = Math.pow(2, totalSt / 12);

      // Purely parameter-derived tonal character:
      // High subBass + long hitstop => warm, deep, thunderous decay
      // Low subBass + high pitchVar + short hitstop => razor-crisp, bright, snappy tick-shing
      const weightRatio = Math.min(2.2, subGain / (layerGain + 0.35));
      const brightness = Math.max(0.25, Math.min(2.2, 1.35 - weightRatio * 0.45 + (pitchVar / 8) * 0.65));
      const hitstopTailSec = Math.min(0.18, hitstopFrames * 0.011);

      let maxDur = 0.09;

      // ---- SPECIAL: Shield Block Clang ----
      if (blocked && layerGain > 0.01) {
        const clangDur = 0.14 + hitstopTailSec * 0.5;
        maxDur = Math.max(maxDur, clangDur);
        const freqs = [920, 1520, 2290];
        for (let i = 0; i < freqs.length; i++) {
          const osc = ctx.createOscillator();
          osc.type = i === 0 ? 'triangle' : 'sine';
          const f = freqs[i] * pitchRatio * (0.72 + brightness * 0.32);
          osc.frequency.setValueAtTime(f, now);
          osc.frequency.exponentialRampToValueAtTime(f * 0.92, now + clangDur);

          const g = ctx.createGain();
          const amp = Math.min(0.26, layerGain * (0.16 / (i + 1)) * crowdScale);
          g.gain.setValueAtTime(amp, now);
          g.gain.exponentialRampToValueAtTime(0.0001, now + clangDur * (1 - i * 0.18));

          osc.connect(g);
          g.connect(dest);
          osc.start(now);
          osc.stop(now + clangDur + 0.02);
        }
        // Short metallic snap
        const snap = ctx.createBufferSource();
        snap.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 2600 * brightness;
        const sg = ctx.createGain();
        sg.gain.setValueAtTime(Math.min(0.28, layerGain * 0.2), now);
        sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
        snap.connect(hp);
        hp.connect(sg);
        sg.connect(dest);
        snap.start(now, Math.random() * 0.5, 0.04);
        this.trackVoice(clangDur);
        return { triggered: true, pitchSt: totalSt, coalesced: false };
      }

      // ---- LAYER 1: Transient Crack / Slash Edge ----
      if (layerGain > 0.01) {
        const crackDur = 0.028 + (1 - Math.min(1, weightRatio * 0.4)) * 0.022 + hitstopTailSec * 0.25;
        maxDur = Math.max(maxDur, crackDur);

        const noise = ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(Math.min(7200, 2100 * brightness * pitchRatio), now);
        bp.frequency.exponentialRampToValueAtTime(Math.max(400, 760 * brightness), now + crackDur);
        bp.Q.value = 1.1 + brightness * 0.65;

        const g1 = ctx.createGain();
        const peak1 = Math.min(0.55, layerGain * 0.34 * crowdScale * (0.78 + moveWeight * 0.22));
        g1.gain.setValueAtTime(peak1, now);
        g1.gain.exponentialRampToValueAtTime(0.0001, now + crackDur);

        noise.connect(bp);
        bp.connect(g1);
        g1.connect(dest);
        noise.start(now, Math.random() * 0.7, crackDur + 0.02);

        // ---- LAYER 2: Metallic Slice / Crisp Harmonic Ping ----
        // Bright & shimmering when subBass is low and pitchVar is high (Snappy);
        // Darker & denser crunch when subBass is high (Heavy).
        const sliceDur = 0.055 + (1.3 - Math.min(1, weightRatio * 0.5)) * 0.05 + (guardBroken ? 0.1 : 0);
        maxDur = Math.max(maxDur, sliceDur);

        const sliceOsc = ctx.createOscillator();
        sliceOsc.type = brightness > 1.1 ? 'triangle' : 'sawtooth';
        const baseSliceHz = (brightness > 1.1 ? 1180 : 540) * pitchRatio * (guardBroken ? 1.45 : 1.0);
        sliceOsc.frequency.setValueAtTime(Math.min(5200, baseSliceHz), now);
        sliceOsc.frequency.exponentialRampToValueAtTime(Math.max(140, baseSliceHz * 0.42), now + sliceDur);

        const sliceFilter = ctx.createBiquadFilter();
        sliceFilter.type = 'lowpass';
        sliceFilter.frequency.value = Math.min(8500, 2400 * brightness + 800);

        const g2 = ctx.createGain();
        const peak2 = Math.min(0.32, layerGain * (0.12 + brightness * 0.07) * crowdScale);
        g2.gain.setValueAtTime(peak2, now);
        g2.gain.exponentialRampToValueAtTime(0.0001, now + sliceDur);

        sliceOsc.connect(sliceFilter);
        sliceFilter.connect(g2);
        g2.connect(dest);
        sliceOsc.start(now);
        sliceOsc.stop(now + sliceDur + 0.02);

        // ---- LAYER 3: Mid Impact Punch / Thwack ----
        const midDur = 0.065 + hitstopTailSec * 0.65;
        maxDur = Math.max(maxDur, midDur);
        const midOsc = ctx.createOscillator();
        midOsc.type = 'sine';
        const midStart = Math.max(115, (285 - weightRatio * 68) * pitchRatio);
        const midEnd = Math.max(48, (105 - weightRatio * 28));
        midOsc.frequency.setValueAtTime(midStart, now);
        midOsc.frequency.exponentialRampToValueAtTime(midEnd, now + midDur);

        const g3 = ctx.createGain();
        const peak3 = Math.min(0.45, layerGain * 0.25 * (0.8 + moveWeight * 0.2));
        g3.gain.setValueAtTime(peak3, now);
        g3.gain.exponentialRampToValueAtTime(0.0001, now + midDur);

        midOsc.connect(g3);
        g3.connect(dest);
        midOsc.start(now);
        midOsc.stop(now + midDur + 0.02);
      }

      // ---- LAYER 4: Sub-Bass Chest Thump (Driven directly by subBass!) ----
      if (subGain > 0.01) {
        const subDur = 0.1 + subGain * 0.085 + hitstopTailSec * 0.95;
        maxDur = Math.max(maxDur, subDur);

        const subOsc = ctx.createOscillator();
        subOsc.type = 'sine';
        const subStart = Math.max(68, (118 - subGain * 14) * (enemyKind === 'heavy' ? 0.88 : 1.0));
        const subEnd = Math.max(32, 46 - subGain * 5);
        subOsc.frequency.setValueAtTime(subStart, now);
        subOsc.frequency.exponentialRampToValueAtTime(subEnd, now + subDur);

        const subFilter = ctx.createBiquadFilter();
        subFilter.type = 'lowpass';
        subFilter.frequency.value = 180 + subGain * 40;

        const g4 = ctx.createGain();
        const peak4 = Math.min(0.68, subGain * 0.34 * crowdScale * (0.78 + moveWeight * 0.25));
        g4.gain.setValueAtTime(0.001, now);
        g4.gain.linearRampToValueAtTime(peak4, now + 0.006);
        g4.gain.exponentialRampToValueAtTime(0.0001, now + subDur);

        subOsc.connect(subFilter);
        subFilter.connect(g4);
        g4.connect(dest);
        subOsc.start(now);
        subOsc.stop(now + subDur + 0.02);

        // Low-passed crunchy roar layer synced to hitstop for heavy tactile texture
        if (subGain > 0.45) {
          const roarDur = 0.075 + hitstopTailSec * 0.8;
          const roar = ctx.createBufferSource();
          roar.buffer = this.noiseBuffer;
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(480, now);
          lp.frequency.exponentialRampToValueAtTime(140, now + roarDur);
          const rg = ctx.createGain();
          rg.gain.setValueAtTime(Math.min(0.32, (subGain - 0.35) * 0.2), now);
          rg.gain.exponentialRampToValueAtTime(0.0001, now + roarDur);
          roar.connect(lp);
          lp.connect(rg);
          rg.connect(dest);
          roar.start(now, Math.random() * 0.5, roarDur + 0.02);
        }
      }

      // ---- Guard Break Glass/Iron Shatter Accent ----
      if (guardBroken && layerGain > 0.01) {
        const shatterDur = 0.22;
        maxDur = Math.max(maxDur, shatterDur);
        const freqs = [1480, 2110, 2940];
        for (let i = 0; i < freqs.length; i++) {
          const o = ctx.createOscillator();
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(freqs[i], now + i * 0.012);
          o.frequency.exponentialRampToValueAtTime(freqs[i] * 0.55, now + shatterDur);
          const g = ctx.createGain();
          g.gain.setValueAtTime(Math.min(0.16, layerGain * 0.1), now + i * 0.012);
          g.gain.exponentialRampToValueAtTime(0.0001, now + shatterDur);
          o.connect(g);
          g.connect(dest);
          o.start(now + i * 0.012);
          o.stop(now + shatterDur + 0.02);
        }
      }

      this.trackVoice(maxDur);
      return { triggered: true, pitchSt: totalSt, coalesced: false };
    }
  }

  App.AudioEngine = AudioEngine;
})(window.HitFeelLab = window.HitFeelLab || {});
