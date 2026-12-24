/* ============================================================================
 * audio.js — Pure Web Audio API Procedural Scale-Reactive Soundscape.
 * Zero audio files, zero network requests. Smoothly morphs continuously with
 * log-scale camL (wrapping modulo 25.0 so audio loops seamlessly too!).
 *
 * Layers:
 *   1. Pixel Chiptune Micro-Arp (0.0 - 1.8 & subtle return near 24.4 - 25.0)
 *   2. Cozy Room Hum & Muffled Window Rain (1.4 - 3.2)
 *   3. Open-Air Rain & Distant Night City Wash (2.6 - 6.6)
 *   4. Stratosphere Air / Wind Sweep (5.8 - 8.4)
 *   5. Deep Cosmic Harmonic Drone + Einstein-Ring Crystal Shimmer (7.5 - 25.0)
 *   6. Scroll Velocity Airy Whoosh (modulates smoothly when user scrubs)
 * ============================================================================ */
(function (root) {
  'use strict';

  const Z = (root.ZoomApp = root.ZoomApp || {});
  const { clamp, smoothstep, mod, LOG_SPAN } = Z;

  function createNoiseBuffer(ctx, seconds) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      // Gentle pink-ish noise
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 2.4 + white * 0.25;
    }
    return buf;
  }

  class Soundscape {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.enabled = false;
      this.unlocked = false;
      this.nodes = null;
      this.lastArpStep = -1;
      this.smoothVel = 0;
    }

    init() {
      if (this.unlocked) return true;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try {
        const ctx = new AC();
        this.ctx = ctx;
        const master = ctx.createGain();
        master.gain.value = 0.0001;
        master.connect(ctx.destination);
        this.master = master;

        const noiseBuf = createNoiseBuffer(ctx, 4.0);

        // 1. Rain / Room / City filtered noise channel
        const rainSrc = ctx.createBufferSource();
        rainSrc.buffer = noiseBuf;
        rainSrc.loop = true;
        const rainFilter = ctx.createBiquadFilter();
        rainFilter.type = 'bandpass';
        rainFilter.frequency.value = 1100;
        rainFilter.Q.value = 0.65;
        const rainGain = ctx.createGain();
        rainGain.gain.value = 0.0;
        rainSrc.connect(rainFilter);
        rainFilter.connect(rainGain);
        rainGain.connect(master);
        rainSrc.start();

        // 2. Low urban hum / room warmth channel
        const cityOsc = ctx.createOscillator();
        cityOsc.type = 'sawtooth';
        cityOsc.frequency.value = 55;
        const cityFilter = ctx.createBiquadFilter();
        cityFilter.type = 'lowpass';
        cityFilter.frequency.value = 140;
        const cityGain = ctx.createGain();
        cityGain.gain.value = 0.0;
        cityOsc.connect(cityFilter);
        cityFilter.connect(cityGain);
        cityGain.connect(master);
        cityOsc.start();

        // 3. Stratospheric wind & velocity whoosh channel
        const windSrc = ctx.createBufferSource();
        windSrc.buffer = noiseBuf;
        windSrc.loop = true;
        const windFilter = ctx.createBiquadFilter();
        windFilter.type = 'bandpass';
        windFilter.frequency.value = 420;
        windFilter.Q.value = 1.8;
        const windGain = ctx.createGain();
        windGain.gain.value = 0.0;
        windSrc.connect(windFilter);
        windFilter.connect(windGain);
        windGain.connect(master);
        windSrc.start();

        // 4. Deep Cosmic Harmonic Pad (warm A1 + E2 + B2 + C#3 shimmer)
        const padFilter = ctx.createBiquadFilter();
        padFilter.type = 'lowpass';
        padFilter.frequency.value = 340;
        const padGain = ctx.createGain();
        padGain.gain.value = 0.0;
        padFilter.connect(padGain);
        padGain.connect(master);

        const padFreqs = [55, 82.41, 123.47, 164.81];
        const padOscs = padFreqs.map((f, idx) => {
          const o = ctx.createOscillator();
          o.type = idx % 2 === 0 ? 'sine' : 'triangle';
          o.frequency.value = f;
          o.detune.value = (idx - 1.5) * 4.5;
          const g = ctx.createGain();
          g.gain.value = idx === 0 ? 0.28 : 0.14;
          o.connect(g);
          g.connect(padFilter);
          o.start();
          return o;
        });

        // 5. Pixel / Crystal Chiptune Arp bus (discrete gentle notes triggered by time!)
        const arpFilter = ctx.createBiquadFilter();
        arpFilter.type = 'lowpass';
        arpFilter.frequency.value = 1400;
        const arpGain = ctx.createGain();
        arpGain.gain.value = 0.16;
        arpFilter.connect(arpGain);
        arpGain.connect(master);

        this.nodes = {
          rainFilter, rainGain,
          cityFilter, cityGain,
          windFilter, windGain,
          padFilter, padGain, padOscs,
          arpFilter, arpGain,
        };
        this.unlocked = true;
        return true;
      } catch (err) {
        return false;
      }
    }

    setEnabled(on) {
      this.enabled = !!on;
      if (this.enabled) {
        if (!this.unlocked) this.init();
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      }
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.enabled ? 0.36 : 0.0001, this.ctx.currentTime, 0.12);
      }
    }

    toggle() {
      this.setEnabled(!this.enabled);
      return this.enabled;
    }

    update(t, camL, velocity) {
      if (!this.enabled || !this.unlocked || !this.nodes || !this.ctx) return;
      if (this.ctx.state !== 'running') return;

      const now = this.ctx.currentTime;
      const n = this.nodes;
      const L = mod(camL, LOG_SPAN);

      // Compute smooth wrapped weights for each acoustic zone:
      // Rain: room (muffled) -> open city (bright) -> fade out above clouds
      const rainIn = smoothstep(1.25, 2.55, L);
      const rainOut = smoothstep(7.4, 5.2, L);
      const rainAmt = rainIn * rainOut;
      const rainFreq = 580 + smoothstep(2.3, 4.4, L) * 1650;
      n.rainGain.gain.setTargetAtTime(rainAmt * 0.28, now, 0.14);
      n.rainFilter.frequency.setTargetAtTime(rainFreq, now, 0.14);

      // City / Room warm low rumble
      const cityAmt = smoothstep(1.4, 2.6, L) * smoothstep(6.6, 4.2, L);
      n.cityGain.gain.setTargetAtTime(cityAmt * 0.14, now, 0.18);
      n.cityFilter.frequency.setTargetAtTime(95 + cityAmt * 85, now, 0.18);

      // Wind + scrub velocity airy whoosh
      this.smoothVel += (Math.min(2.5, Math.abs(velocity || 0)) - this.smoothVel) * 0.12;
      const cloudWind = smoothstep(5.4, 6.7, L) * smoothstep(8.6, 7.2, L);
      const windAmt = cloudWind * 0.16 + clamp((this.smoothVel - 0.35) * 0.08, 0, 0.16);
      n.windGain.gain.setTargetAtTime(windAmt, now, 0.10);
      n.windFilter.frequency.setTargetAtTime(360 + cloudWind * 320 + this.smoothVel * 220, now, 0.10);

      // Deep Cosmic Harmonic Pad (rises smoothly out of clouds and wraps seamlessly into Pixel Eye!)
      const cosmicWrap = L < 1.6 ? smoothstep(1.6, 0.0, L) * 0.7 : 0;
      const padAmt = Math.max(smoothstep(6.9, 10.2, L), cosmicWrap);
      const crystalBoost = smoothstep(22.0, 24.6, L);
      n.padGain.gain.setTargetAtTime(padAmt * 0.38, now, 0.22);
      n.padFilter.frequency.setTargetAtTime(220 + smoothstep(13.0, 23.0, L) * 420 + crystalBoost * 480, now, 0.24);

      // Gentle Pixel / Crystal Arpeggio (around Eye 0..1.7 AND Einstein-Ring return 24.0..25.0!)
      const arpAmt = Math.max(smoothstep(1.85, 0.1, L), smoothstep(23.7, 24.8, L));
      n.arpFilter.frequency.setTargetAtTime(650 + arpAmt * 1850, now, 0.16);
      if (arpAmt > 0.08) {
        const step = Math.floor(t * 2.5);
        if (step !== this.lastArpStep) {
          this.lastArpStep = step;
          // Nostalgic indie A-minor9 pentatonic tones
          const notes = [440, 523.25, 659.25, 783.99, 659.25, 587.33, 523.25, 659.25];
          const freq = notes[((step % notes.length) + notes.length) % notes.length];
          this.triggerArpNote(freq, arpAmt * (L > 20 ? 0.09 : 0.14), L > 20 ? 'sine' : 'triangle');
        }
      }
    }

    triggerArpNote(freq, gainPeak, type) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainPeak), now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
      osc.connect(g);
      g.connect(this.nodes.arpFilter);
      osc.start(now);
      osc.stop(now + 0.72);
    }
  }

  Z.Soundscape = Soundscape;
})(window);
