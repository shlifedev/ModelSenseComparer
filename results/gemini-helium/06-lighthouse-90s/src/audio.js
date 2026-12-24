/* Pure WebAudio procedural synthesizer for storm ambiance, foley & 80 BPM orchestral score.
 * Zero external audio files. Synced tightly to Timeline.DURATION (90.0s, 30 bars, D minor -> D major lift).
 * Seek/pause/speed safe: rebuilds scheduled musical events cleanly from any film time t.
 */
(function (root) {
  'use strict';

  const T = root.LH.Timeline;

  // Deterministic PRNG solely for noise/reverb buffers
  function makeRng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function midiHz(m) {
    return 440.0 * Math.pow(2.0, (m - 69.0) / 12.0);
  }

  class LighthouseAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.reverb = null;
      this.noiseBuf = null;
      this.brownBuf = null;
      this.muted = false;
      this.active = false;
      this.activeNodes = [];
      this.bedNodes = null;
      this.startWallTime = 0;
      this.startFilmTime = 0;
      this.playbackRate = 1.0;
    }

    ensureContext() {
      if (this.ctx) return this.ctx;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      const ctx = new AC();
      this.ctx = ctx;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 18;
      comp.ratio.value = 4.5;
      comp.attack.value = 0.006;
      comp.release.value = 0.18;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0.0 : 0.78;
      master.connect(comp);
      comp.connect(ctx.destination);
      this.master = master;

      // Procedural cavernous coastal reverb IR (2.8s stereo damped noise)
      const irLen = Math.floor(ctx.sampleRate * 2.8);
      const irBuf = ctx.createBuffer(2, irLen, ctx.sampleRate);
      const rng = makeRng(18990317);
      for (let ch = 0; ch < 2; ch++) {
        const data = irBuf.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < irLen; i++) {
          const env = Math.pow(1.0 - i / irLen, 2.35);
          const w = (rng() * 2 - 1) * env;
          lp = lp * 0.62 + w * 0.38;
          data[i] = lp;
        }
      }
      const reverb = ctx.createConvolver();
      reverb.buffer = irBuf;
      const revGain = ctx.createGain();
      revGain.gain.value = 0.38;
      reverb.connect(revGain);
      revGain.connect(master);
      this.reverb = reverb;

      // Reusable 6s pink-ish noise buffer (rain & wind)
      const nLen = Math.floor(ctx.sampleRate * 6.0);
      const nBuf = ctx.createBuffer(2, nLen, ctx.sampleRate);
      const nRng = makeRng(42071);
      for (let ch = 0; ch < 2; ch++) {
        const out = nBuf.getChannelData(ch);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < nLen; i++) {
          const white = nRng() * 2 - 1;
          b0 = 0.997 * b0 + white * 0.029;
          b1 = 0.985 * b1 + white * 0.032;
          b2 = 0.950 * b2 + white * 0.048;
          out[i] = (b0 + b1 + b2 + white * 0.18) * 1.1;
        }
      }
      this.noiseBuf = nBuf;

      // Reusable 6s deep brown noise buffer (ocean surf & thunder)
      const bBuf = ctx.createBuffer(2, nLen, ctx.sampleRate);
      const bRng = makeRng(99123);
      for (let ch = 0; ch < 2; ch++) {
        const out = bBuf.getChannelData(ch);
        let last = 0;
        for (let i = 0; i < nLen; i++) {
          const white = bRng() * 2 - 1;
          last = (last + 0.02 * white) / 1.02;
          out[i] = last * 3.1;
        }
      }
      this.brownBuf = bBuf;

      return ctx;
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.master && this.ctx) {
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setTargetAtTime(this.muted ? 0.0 : 0.78, now, 0.03);
      }
    }

    stop() {
      this.active = false;
      for (const n of this.activeNodes) {
        try { if (n.stop) n.stop(); } catch (_) {}
        try { if (n.disconnect) n.disconnect(); } catch (_) {}
      }
      this.activeNodes = [];
      if (this.bedNodes) {
        for (const n of this.bedNodes.all) {
          try { if (n.stop) n.stop(); } catch (_) {}
          try { if (n.disconnect) n.disconnect(); } catch (_) {}
        }
        this.bedNodes = null;
      }
    }

    // Start (or restart cleanly after seek / rate change) from filmTime with playbackRate
    start(filmTime, playbackRate) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      this.stop();
      this.active = true;
      this.playbackRate = Math.max(0.25, Math.min(2.0, playbackRate || 1.0));
      this.startFilmTime = T.clamp(filmTime, 0, T.DURATION);
      this.startWallTime = ctx.currentTime + 0.03;

      // 1. Continuous storm bed (surf + wind + rain), dynamically modulated every frame via update()
      const surfSrc = ctx.createBufferSource();
      surfSrc.buffer = this.brownBuf;
      surfSrc.loop = true;
      const surfLP = ctx.createBiquadFilter();
      surfLP.type = 'lowpass';
      surfLP.frequency.value = 180;
      const surfGain = ctx.createGain();
      surfGain.gain.value = 0.25;
      surfSrc.connect(surfLP); surfLP.connect(surfGain); surfGain.connect(this.master);

      const windSrc = ctx.createBufferSource();
      windSrc.buffer = this.noiseBuf;
      windSrc.loop = true;
      const windBP = ctx.createBiquadFilter();
      windBP.type = 'bandpass';
      windBP.frequency.value = 420;
      windBP.Q.value = 2.6;
      const windGain = ctx.createGain();
      windGain.gain.value = 0.14;
      windSrc.connect(windBP); windBP.connect(windGain);
      windGain.connect(this.master); windGain.connect(this.reverb);

      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = this.noiseBuf;
      rainSrc.loop = true;
      const rainHP = ctx.createBiquadFilter();
      rainHP.type = 'highpass';
      rainHP.frequency.value = 1750;
      const rainGain = ctx.createGain();
      rainGain.gain.value = 0.12;
      rainSrc.connect(rainHP); rainHP.connect(rainGain); rainGain.connect(this.master);

      surfSrc.start(this.startWallTime, (filmTime * 0.73) % 5.5);
      windSrc.start(this.startWallTime, (filmTime * 1.13) % 5.5);
      rainSrc.start(this.startWallTime, (filmTime * 1.67) % 5.5);
      this.bedNodes = {
        surfLP, surfGain, windBP, windGain, rainHP, rainGain,
        all: [surfSrc, surfLP, surfGain, windSrc, windBP, windGain, rainSrc, rainHP, rainGain]
      };

      // 2. Schedule deterministic score & foley events from filmTime to 90.0s!
      this.scheduleEvents(filmTime);
    }

    at(filmSec) {
      return this.startWallTime + (filmSec - this.startFilmTime) / this.playbackRate;
    }

    dur(filmSec) {
      return filmSec / this.playbackRate;
    }

    track(node) {
      this.activeNodes.push(node);
      return node;
    }

    playPadChord(startT, endT, notes, gainLevel, cutoffStart, cutoffEnd, waveType, wet) {
      if (endT <= this.startFilmTime + 0.05) return;
      const t0 = Math.max(this.at(startT), this.startWallTime);
      const t1 = this.at(endT);
      const ctx = this.ctx;
      const lp = this.track(ctx.createBiquadFilter());
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(cutoffStart, t0);
      lp.frequency.exponentialRampToValueAtTime(Math.max(cutoffEnd, 40), t1);
      lp.Q.value = 0.85;

      const env = this.track(ctx.createGain());
      env.gain.setValueAtTime(0.0001, t0);
      const atk = Math.min(this.dur(1.4), (t1 - t0) * 0.35);
      env.gain.linearRampToValueAtTime(gainLevel, t0 + atk);
      env.gain.setValueAtTime(gainLevel, Math.max(t0 + atk, t1 - this.dur(0.9)));
      env.gain.exponentialRampToValueAtTime(0.0001, t1);

      lp.connect(env);
      env.connect(this.master);
      if (wet) env.connect(this.reverb);

      for (const n of notes) {
        for (const det of [-6, 6]) {
          const osc = this.track(ctx.createOscillator());
          osc.type = waveType || 'sawtooth';
          osc.frequency.value = midiHz(n);
          osc.detune.value = det;
          const og = this.track(ctx.createGain());
          og.gain.value = 1.0 / (notes.length * 2.0);
          osc.connect(og); og.connect(lp);
          osc.start(t0);
          osc.stop(t1 + 0.08);
        }
      }
    }

    playBell(filmT, midi, vol, decaySec) {
      if (filmT < this.startFilmTime - 0.02) return;
      const ctx = this.ctx;
      const t0 = this.at(filmT);
      const dur = this.dur(decaySec || 3.4);
      const carrier = this.track(ctx.createOscillator());
      const mod = this.track(ctx.createOscillator());
      const modG = this.track(ctx.createGain());
      const env = this.track(ctx.createGain());
      const f = midiHz(midi);
      carrier.type = 'sine';
      carrier.frequency.value = f;
      mod.type = 'sine';
      mod.frequency.value = f * 2.01;
      modG.gain.setValueAtTime(f * 0.45, t0);
      modG.gain.exponentialRampToValueAtTime(0.01, t0 + dur * 0.55);
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(vol, t0 + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      mod.connect(modG); modG.connect(carrier.frequency);
      carrier.connect(env); env.connect(this.master); env.connect(this.reverb);
      carrier.start(t0); mod.start(t0);
      carrier.stop(t0 + dur + 0.05); mod.stop(t0 + dur + 0.05);
    }

    playTimpani(filmT, midi, vol, decaySec) {
      if (filmT < this.startFilmTime - 0.02) return;
      const ctx = this.ctx;
      const t0 = this.at(filmT);
      const dur = this.dur(decaySec || 0.72);
      const osc = this.track(ctx.createOscillator());
      const env = this.track(ctx.createGain());
      const baseHz = midiHz(midi);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseHz * 1.48, t0);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 0.85, t0 + Math.min(0.18, dur));
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(vol, t0 + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(env); env.connect(this.master); env.connect(this.reverb);
      osc.start(t0); osc.stop(t0 + dur + 0.05);
    }

    playTick(filmT, vol, pitchHz) {
      if (filmT < this.startFilmTime - 0.01) return;
      const ctx = this.ctx;
      const t0 = this.at(filmT);
      const src = this.track(ctx.createBufferSource());
      src.buffer = this.noiseBuf;
      const bp = this.track(ctx.createBiquadFilter());
      bp.type = 'bandpass';
      bp.frequency.value = pitchHz || 2200;
      bp.Q.value = 6.5;
      const env = this.track(ctx.createGain());
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(vol, t0 + 0.003);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.045);
      src.connect(bp); bp.connect(env); env.connect(this.master);
      src.start(t0, (filmT * 0.91) % 4.0);
      src.stop(t0 + 0.06);
    }

    playThunder(filmT, power) {
      if (filmT < this.startFilmTime - 0.1) return;
      const ctx = this.ctx;
      const t0 = this.at(filmT);
      const dur = this.dur(3.2 + power * 1.4);
      const src = this.track(ctx.createBufferSource());
      src.buffer = this.brownBuf;
      const lp = this.track(ctx.createBiquadFilter());
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(240 + power * 200, t0);
      lp.frequency.exponentialRampToValueAtTime(65, t0 + dur);
      const env = this.track(ctx.createGain());
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(0.55 * power, t0 + 0.08);
      env.gain.exponentialRampToValueAtTime(0.18 * power, t0 + dur * 0.38);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(lp); lp.connect(env); env.connect(this.master); env.connect(this.reverb);
      src.start(t0, (filmT * 0.47) % 3.0);
      src.stop(t0 + dur + 0.08);
    }

    playFoghorn(filmT, durSec, baseHz, vol) {
      if (filmT + durSec < this.startFilmTime) return;
      const ctx = this.ctx;
      const t0 = Math.max(this.at(filmT), this.startWallTime);
      const t1 = this.at(filmT + durSec);
      const lp = this.track(ctx.createBiquadFilter());
      lp.type = 'lowpass';
      lp.frequency.value = 340;
      const env = this.track(ctx.createGain());
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(vol, t0 + this.dur(0.35));
      env.gain.setValueAtTime(vol * 0.9, Math.max(t0 + this.dur(0.35), t1 - this.dur(0.8)));
      env.gain.exponentialRampToValueAtTime(0.0001, t1);
      lp.connect(env); env.connect(this.master); env.connect(this.reverb);
      for (const ratio of [1.0, 1.5, 2.0]) {
        const osc = this.track(ctx.createOscillator());
        osc.type = 'sawtooth';
        osc.frequency.value = baseHz * ratio;
        osc.detune.value = ratio === 1.5 ? -8 : 0;
        const g = this.track(ctx.createGain());
        g.gain.value = ratio === 1.0 ? 0.55 : (ratio === 1.5 ? 0.25 : 0.14);
        osc.connect(g); g.connect(lp);
        osc.start(t0); osc.stop(t1 + 0.08);
      }
    }

    scheduleEvents() {
      // === ACT 1: 고립 (0 - 18s, Bars 0-6) — Stark D minor drone & lonely glass notes ===
      this.playPadChord(0.0, 18.5, [38, 45], 0.16, 130, 190, 'sawtooth', true);
      this.playBell(1.5, 74, 0.08, 3.6);
      this.playBell(6.0, 69, 0.07, 3.8);
      this.playBell(10.5, 65, 0.08, 4.0);
      this.playBell(15.0, 64, 0.07, 3.8);

      // === ACT 2: 불안 (18 - 34.5s, Bars 6-11.5) — Minor-2nd tension & muted pulse ===
      this.playPadChord(18.0, 35.0, [38, 45, 51], 0.20, 160, 360, 'sawtooth', true);
      for (let t = 18.0; t < 34.5; t += 1.5) {
        this.playTimpani(t, 38, 0.14 + 0.04 * ((t - 18) / 16.5), 0.65);
      }
      this.playBell(20.25, 75, 0.09, 2.8);
      this.playBell(24.0, 74, 0.08, 2.6);
      this.playBell(28.5, 69, 0.08, 3.2);
      this.playBell(32.25, 70, 0.09, 2.8);

      // === ACT 3: 결심 (34.5 - 50.25s, Bars 11.5-16.75) — Climb, resolve, rising clockwork & luftpause! ===
      this.playPadChord(34.5, 42.0, [38, 45, 50, 53], 0.23, 220, 480, 'sawtooth', true);
      this.playPadChord(42.0, 50.35, [33, 45, 52, 57], 0.29, 320, 1180, 'sawtooth', true); // A7sus build!

      // Window lamp climb chimes synced to Shot 5 window heights!
      this.playBell(36.0, 62, 0.11, 2.5);
      this.playBell(37.5, 65, 0.12, 2.5);
      this.playBell(39.0, 69, 0.13, 2.6);
      this.playBell(40.5, 74, 0.15, 3.0);

      // Building heartbeat timpani stopping abruptly at luftpause (50.25s)!
      for (let t = 34.5; t < 49.5; t += 0.75) {
        const intensity = (t - 34.5) / 15.0;
        const accent = (Math.round((t - 34.5) / 0.75) % 4 === 0) ? 1.25 : 0.72;
        this.playTimpani(t, 38 + (t > 45 ? 7 : 0), (0.14 + 0.18 * intensity) * accent, 0.52);
      }

      // Metallic clockwork gear ticks awakening inside the lantern room (Shot 6)!
      for (let t = 44.25; t < 50.2; t += 0.375) {
        const ramp = T.smoothstep(44.25, 49.5, t);
        this.playTick(t, 0.08 + 0.12 * ramp, t > 47.6 ? 2600 : 1850);
      }

      // === ACT 4: 점화 CLIMAX (51.0 - 69.0s, Bars 17-23) — Massive D major/add9 golden ignition! ===
      this.playTimpani(51.0, 38, 0.55, 1.8);
      this.playTimpani(51.0, 26, 0.48, 2.2);
      this.playPadChord(51.0, 60.5, [38, 45, 50, 54, 57, 62], 0.42, 320, 2600, 'sawtooth', true);
      this.playPadChord(60.0, 69.5, [43, 50, 55, 59, 62], 0.38, 1800, 1450, 'sawtooth', true); // Gmaj warmth!
      // Hero soaring bell/brass melody on beat
      const heroMel = [
        [51.0, 74, 0.18, 4.0],
        [54.0, 81, 0.16, 3.6],
        [57.0, 78, 0.16, 3.8],
        [60.0, 76, 0.15, 3.4],
        [63.0, 74, 0.16, 3.8],
        [66.0, 78, 0.15, 3.6]
      ];
      for (const [mt, midi, v, d] of heroMel) this.playBell(mt, midi, v, d);
      // Driving pulse beneath beams sweeping waves
      for (let t = 51.0; t < 69.0; t += 1.5) {
        this.playTimpani(t, t < 60 ? 38 : 43, 0.22, 0.8);
      }

      // === ACT 5: 응답 (69.0 - 90.0s, Bars 23-30) — Emotional ship horn + 3 answering signal tones! ===
      this.playPadChord(69.0, 79.8, [38, 45, 50, 54, 57], 0.32, 1300, 880, 'sawtooth', true);
      // Distant soulful ship horn answering across the dark sea!
      this.playFoghorn(73.5, 4.4, 73.42, 0.22); // low D2 ship horn
      // Three luminous signal chimes locked to shipAnswerPulses!
      this.playBell(74.25, 78, 0.17, 2.2);
      this.playBell(75.75, 81, 0.17, 2.2);
      this.playBell(77.25, 86, 0.21, 4.2);

      // Final warm open Dadd9 resolution fading gently into the night sea
      this.playPadChord(79.5, 89.8, [38, 45, 52, 54, 57], 0.28, 1050, 260, 'sawtooth', true);
      this.playBell(81.0, 74, 0.12, 4.5);
      this.playBell(85.5, 69, 0.10, 4.5);

      // Thunder rolls delayed realistically after each lightning event!
      for (const ev of T.LIGHTNING_EVENTS) {
        this.playThunder(ev.t + ev.delay, ev.power);
      }
    }

    // Per-frame modulation of continuous storm surf, wind & rain ambiance
    update(filmTime) {
      if (!this.active || !this.bedNodes || !this.ctx) return;
      const now = this.ctx.currentTime;
      const storm = T.getStormIntensity(filmTime);
      const cam = T.getCameraState(filmTime);
      const inside = cam.interiorMode; // Shot 6 lantern room muffles outdoor wind & highlights rain on glass!
      const closeGlass = cam.shot.id === 3 ? 0.45 : 0.0;
      const muffle = 1.0 - Math.max(inside * 0.58, closeGlass * 0.25);
      const pauseDrop = (filmTime > T.WORLD.pauseStart && filmTime < T.WORLD.ignitionTime)
        ? 0.22 : 1.0;

      // Surf surges smoothly every ~6s matching ocean beat swell
      const surfCycle = 0.65 + 0.35 * Math.pow(Math.max(Math.sin(filmTime * 1.0471975), 0.0), 2.0);
      const fadeEnd = 1.0 - 0.85 * T.smoothstep(87.5, 90.0, filmTime);

      this.bedNodes.surfGain.gain.setTargetAtTime(0.28 * storm * surfCycle * muffle * pauseDrop * fadeEnd, now, 0.06);
      this.bedNodes.surfLP.frequency.setTargetAtTime(140 + 180 * surfCycle * muffle, now, 0.08);
      this.bedNodes.windGain.gain.setTargetAtTime(0.16 * storm * muffle * pauseDrop * fadeEnd, now, 0.06);
      this.bedNodes.windBP.frequency.setTargetAtTime(310 + 260 * Math.sin(filmTime * 0.28) + 120 * storm, now, 0.12);
      // Rain patter gets crisper on glass panes during Shots 3 & 6
      this.bedNodes.rainGain.gain.setTargetAtTime((0.10 + 0.06 * inside + 0.04 * closeGlass) * cam.rainLevel * pauseDrop * fadeEnd, now, 0.06);
      this.bedNodes.rainHP.frequency.setTargetAtTime(1600 + 800 * Math.max(inside, closeGlass), now, 0.08);
    }
  }

  root.LH = root.LH || {};
  root.LH.Audio = LighthouseAudio;
})(window);
