(function (root) {
  'use strict';

  const RBF = (root.RBF = root.RBF || {});

  // Procedural Web Audio synthesizer with per-eventKey deduplication and smooth cancel fade-out.
  // Zero external audio files — 100% synthesized in code, safe when AudioContext is locked/unavailable.
  function createAudioEngine() {
    let ctx = null;
    let masterGain = null;
    let noiseBuf = null;
    let muted = false;
    let volume = 0.55;
    // Active sound nodes keyed by eventKey so cancelled predicted sounds can fade cleanly
    const activeNodes = new Map();

    function ensureContext() {
      if (muted) return null;
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) {
        try {
          ctx = new AC();
          masterGain = ctx.createGain();
          masterGain.gain.value = volume;
          masterGain.connect(ctx.destination);
          // Shared white noise buffer (1 second)
          const sr = ctx.sampleRate;
          noiseBuf = ctx.createBuffer(1, sr, sr);
          const data = noiseBuf.getChannelData(0);
          let seed = 0x1234567;
          for (let i = 0; i < sr; i++) {
            seed ^= seed << 13;
            seed ^= seed >>> 17;
            seed ^= seed << 5;
            data[i] = ((seed >>> 0) / 0xffffffff) * 2 - 1;
          }
        } catch (_err) {
          ctx = null;
          return null;
        }
      }
      if (ctx.state === 'suspended') {
        try {
          ctx.resume().catch(() => {});
        } catch (_err) {}
      }
      return ctx;
    }

    function unlock() {
      ensureContext();
    }

    function setMuted(m) {
      muted = !!m;
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.02);
      }
    }

    function setVolume(v) {
      volume = Math.max(0, Math.min(1, v));
      if (masterGain && ctx && !muted) {
        masterGain.gain.setTargetAtTime(volume, ctx.currentTime, 0.02);
      }
    }

    function trackNode(key, gainNode, stopTimeSec) {
      if (!key) return;
      activeNodes.set(key, { gainNode, stopTimeSec });
      // Lazy prune finished handles
      if (activeNodes.size > 64 && ctx) {
        const now = ctx.currentTime;
        for (const [k, v] of activeNodes) {
          if (v.stopTimeSec < now) activeNodes.delete(k);
        }
      }
    }

    // Smoothly fade out a cancelled speculative sound (avoids harsh clicks/pops!)
    function cancelSound(key) {
      const entry = activeNodes.get(key);
      if (!entry || !ctx) return false;
      activeNodes.delete(key);
      try {
        const now = ctx.currentTime;
        const g = entry.gainNode.gain;
        g.cancelScheduledValues(now);
        g.setValueAtTime(Math.max(0.0001, g.value), now);
        g.exponentialRampToValueAtTime(0.0001, now + 0.035);
      } catch (_err) {}
      return true;
    }

    function makeEnv(ac, peak, attack, dur, offsetSec) {
      const g = ac.createGain();
      const t0 = ac.currentTime;
      const effDur = Math.max(0.03, dur - (offsetSec || 0));
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(Math.max(0.0002, peak), t0 + Math.min(attack, effDur * 0.3));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + effDur);
      g.connect(masterGain);
      return { g, t0, end: t0 + effDur + 0.02 };
    }

    function playTone(ac, dest, type, fStart, fEnd, t0, dur) {
      const osc = ac.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, fStart), t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), t0 + dur);
      osc.connect(dest);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    }

    function playNoise(ac, dest, filterType, freqStart, freqEnd, q, t0, dur) {
      if (!noiseBuf) return;
      const src = ac.createBufferSource();
      src.buffer = noiseBuf;
      const flt = ac.createBiquadFilter();
      flt.type = filterType;
      flt.Q.value = q || 1.2;
      flt.frequency.setValueAtTime(Math.max(80, freqStart), t0);
      flt.frequency.exponentialRampToValueAtTime(Math.max(80, freqEnd), t0 + dur);
      src.connect(flt);
      flt.connect(dest);
      src.start(t0);
      src.stop(t0 + dur + 0.03);
    }

    // Play synthesized SFX by id; supports optional offsetSec for time-aligned late-confirmed sounds
    function play(soundId, eventKey, offsetSec) {
      if (!soundId || muted) return;
      const ac = ensureContext();
      if (!ac || ac.state !== 'running') return;
      const off = Math.max(0, offsetSec || 0);

      switch (soundId) {
        case 'hit_light': {
          const { g, t0, end } = makeEnv(ac, 0.34, 0.004, 0.11, off);
          playTone(ac, g, 'triangle', 220, 62, t0, 0.09);
          playNoise(ac, g, 'bandpass', 1800, 620, 1.5, t0, 0.07);
          trackNode(eventKey, g, end);
          break;
        }
        case 'hit_med': {
          const { g, t0, end } = makeEnv(ac, 0.44, 0.005, 0.16, off);
          playTone(ac, g, 'sawtooth', 180, 48, t0, 0.14);
          playNoise(ac, g, 'lowpass', 2400, 420, 1.2, t0, 0.11);
          trackNode(eventKey, g, end);
          break;
        }
        case 'hit_heavy':
        case 'hit_slam': {
          const { g, t0, end } = makeEnv(ac, 0.56, 0.005, 0.28, off);
          playTone(ac, g, 'sawtooth', 150, 34, t0, 0.24);
          playTone(ac, g, 'sine', 96, 28, t0, 0.26);
          playNoise(ac, g, 'lowpass', 3000, 220, 0.9, t0, 0.2);
          trackNode(eventKey, g, end);
          break;
        }
        case 'hit_slash': {
          const { g, t0, end } = makeEnv(ac, 0.42, 0.004, 0.18, off);
          playTone(ac, g, 'square', 640, 120, t0, 0.12);
          playNoise(ac, g, 'bandpass', 3800, 750, 2.2, t0, 0.15);
          trackNode(eventKey, g, end);
          break;
        }
        case 'hit_grab': {
          const { g, t0, end } = makeEnv(ac, 0.36, 0.006, 0.15, off);
          playTone(ac, g, 'triangle', 140, 260, t0, 0.08);
          playNoise(ac, g, 'bandpass', 900, 400, 1.5, t0, 0.1);
          trackNode(eventKey, g, end);
          break;
        }
        case 'hit_super': {
          const { g, t0, end } = makeEnv(ac, 0.55, 0.005, 0.24, off);
          playTone(ac, g, 'sawtooth', 260, 42, t0, 0.2);
          playTone(ac, g, 'square', 520, 90, t0, 0.14);
          playNoise(ac, g, 'bandpass', 2800, 380, 1.2, t0, 0.19);
          trackNode(eventKey, g, end);
          break;
        }
        case 'block': {
          const { g, t0, end } = makeEnv(ac, 0.32, 0.003, 0.1, off);
          playTone(ac, g, 'square', 820, 410, t0, 0.07);
          playNoise(ac, g, 'highpass', 1800, 1200, 2.0, t0, 0.06);
          trackNode(eventKey, g, end);
          break;
        }
        case 'armor': {
          const { g, t0, end } = makeEnv(ac, 0.38, 0.004, 0.18, off);
          playTone(ac, g, 'triangle', 320, 110, t0, 0.16);
          playTone(ac, g, 'square', 490, 220, t0, 0.12);
          trackNode(eventKey, g, end);
          break;
        }
        case 'tech': {
          const { g, t0, end } = makeEnv(ac, 0.4, 0.004, 0.22, off);
          playTone(ac, g, 'triangle', 660, 1320, t0, 0.1);
          playTone(ac, g, 'sine', 990, 660, t0 + 0.04, 0.16);
          trackNode(eventKey, g, end);
          break;
        }
        case 'whiff_light': {
          const { g, t0, end } = makeEnv(ac, 0.1, 0.008, 0.09, off);
          playNoise(ac, g, 'bandpass', 1500, 600, 1.4, t0, 0.08);
          trackNode(eventKey, g, end);
          break;
        }
        case 'whiff_med': {
          const { g, t0, end } = makeEnv(ac, 0.14, 0.01, 0.13, off);
          playNoise(ac, g, 'bandpass', 1100, 360, 1.3, t0, 0.12);
          trackNode(eventKey, g, end);
          break;
        }
        case 'whiff_heavy': {
          const { g, t0, end } = makeEnv(ac, 0.18, 0.012, 0.18, off);
          playNoise(ac, g, 'lowpass', 950, 200, 1.1, t0, 0.16);
          trackNode(eventKey, g, end);
          break;
        }
        case 'jump':
        case 'dash': {
          const { g, t0, end } = makeEnv(ac, 0.12, 0.006, 0.11, off);
          playTone(ac, g, 'sine', 120, 210, t0, 0.08);
          playNoise(ac, g, 'bandpass', 800, 1600, 1.2, t0, 0.09);
          trackNode(eventKey, g, end);
          break;
        }
        case 'special_wind':
        case 'special_rising': {
          const { g, t0, end } = makeEnv(ac, 0.28, 0.012, 0.28, off);
          playTone(ac, g, 'triangle', 260, soundId === 'special_rising' ? 780 : 480, t0, 0.22);
          playNoise(ac, g, 'bandpass', 1200, 3600, 2.5, t0, 0.24);
          trackNode(eventKey, g, end);
          break;
        }
        case 'special_magma':
        case 'special_charge':
        case 'special_grab': {
          const { g, t0, end } = makeEnv(ac, 0.34, 0.01, 0.32, off);
          playTone(ac, g, 'sawtooth', 120, 48, t0, 0.28);
          playNoise(ac, g, 'lowpass', 720, 180, 1.5, t0, 0.26);
          trackNode(eventKey, g, end);
          break;
        }
        case 'super_kaze':
        case 'super_kraig': {
          const isKaze = soundId === 'super_kaze';
          const { g, t0, end } = makeEnv(ac, 0.52, 0.015, 0.92, off);
          playTone(ac, g, 'sawtooth', isKaze ? 220 : 110, isKaze ? 880 : 55, t0, 0.35);
          playTone(ac, g, 'sine', isKaze ? 523 : 196, isKaze ? 1046 : 392, t0 + 0.08, 0.72);
          playTone(ac, g, 'triangle', isKaze ? 659 : 147, isKaze ? 1318 : 73, t0 + 0.08, 0.76);
          playNoise(ac, g, 'bandpass', isKaze ? 2600 : 900, 260, 1.6, t0, 0.6);
          trackNode(eventKey, g, end);
          break;
        }
        case 'super_flash_end': {
          const { g, t0, end } = makeEnv(ac, 0.42, 0.005, 0.34, off);
          playTone(ac, g, 'sawtooth', 440, 88, t0, 0.24);
          playNoise(ac, g, 'bandpass', 2400, 500, 1.8, t0, 0.26);
          trackNode(eventKey, g, end);
          break;
        }
        case 'super_finish': {
          const { g, t0, end } = makeEnv(ac, 0.65, 0.006, 0.68, off);
          playTone(ac, g, 'sawtooth', 160, 28, t0, 0.52);
          playTone(ac, g, 'sine', 92, 24, t0, 0.62);
          playNoise(ac, g, 'lowpass', 3600, 180, 0.7, t0, 0.54);
          trackNode(eventKey, g, end);
          break;
        }
        case 'ko': {
          const { g, t0, end } = makeEnv(ac, 0.55, 0.008, 1.15, off);
          playTone(ac, g, 'sine', 196, 130, t0, 1.0);
          playTone(ac, g, 'triangle', 392, 260, t0, 0.85);
          playTone(ac, g, 'sawtooth', 98, 32, t0, 0.7);
          playNoise(ac, g, 'lowpass', 1800, 140, 1.1, t0, 0.4);
          trackNode(eventKey, g, end);
          break;
        }
        case 'round_start': {
          const { g, t0, end } = makeEnv(ac, 0.26, 0.008, 0.45, off);
          playTone(ac, g, 'triangle', 440, 660, t0, 0.16);
          playTone(ac, g, 'sine', 660, 880, t0 + 0.12, 0.3);
          trackNode(eventKey, g, end);
          break;
        }
      }
    }

    return {
      unlock,
      play,
      cancelSound,
      setMuted,
      setVolume,
      isMuted: () => muted,
      getVolume: () => volume,
    };
  }

  RBF.Audio = { createAudioEngine };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { Audio: RBF.Audio };
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
