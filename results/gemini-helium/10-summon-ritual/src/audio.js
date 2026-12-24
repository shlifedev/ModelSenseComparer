/* audio.js — Procedural Web Audio synthesizer for kiln foley, bells, chimes & 5★ soundscapes */
(function (MK) {
  'use strict';

  let ctx = null;
  let noiseBuf = null;
  let masterGain = null;
  let muted = false;
  let bellowsNode = null;
  let bellowsFilter = null;
  let bellowsGain = null;
  let activeNodes = new Set();

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') {
        try { ctx.resume(); } catch (_) {}
      }
      return ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.72;
      masterGain.connect(ctx.destination);

      // 2-second pink-ish noise buffer
      const sr = ctx.sampleRate;
      noiseBuf = ctx.createBuffer(1, sr * 2, sr);
      const data = noiseBuf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.16) * 2.1));
      }
      return ctx;
    } catch (_) {
      return null;
    }
  }

  function track(node, endTime) {
    activeNodes.add(node);
    const cleanup = () => activeNodes.delete(node);
    if ('onended' in node) node.onended = cleanup;
    else setTimeout(cleanup, Math.max(50, (endTime - (ctx ? ctx.currentTime : 0)) * 1000 + 80));
  }

  function setMuted(m) {
    muted = Boolean(m);
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, ctx.currentTime, 0.02);
    }
  }

  function isMuted() {
    return muted;
  }

  function stopAll() {
    stopBellows();
    for (const node of Array.from(activeNodes)) {
      try {
        if (node.stop) node.stop();
        if (node.disconnect) node.disconnect();
      } catch (_) {}
    }
    activeNodes.clear();
  }

  function playTone(freq, duration, opts) {
    const c = ensureContext();
    if (!c || muted) return;
    const o = opts || {};
    const now = c.currentTime + (o.delay || 0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (o.endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.endFreq), now + duration);
    }
    const vol = o.gain !== undefined ? o.gain : 0.12;
    const atk = o.attack !== undefined ? o.attack : 0.012;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(atk + 0.02, duration));
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.05);
    track(osc, now + duration + 0.06);
  }

  function playNoise(duration, opts) {
    const c = ensureContext();
    if (!c || !noiseBuf || muted) return;
    const o = opts || {};
    const now = c.currentTime + (o.delay || 0);
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const filter = c.createBiquadFilter();
    filter.type = o.filter || 'bandpass';
    filter.frequency.setValueAtTime(o.freq || 800, now);
    if (o.endFreq) filter.frequency.exponentialRampToValueAtTime(Math.max(60, o.endFreq), now + duration);
    filter.Q.value = o.Q || 1.2;
    const g = c.createGain();
    const vol = o.gain !== undefined ? o.gain : 0.12;
    const atk = o.attack !== undefined ? o.attack : 0.01;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(atk + 0.02, duration));
    src.connect(filter);
    filter.connect(g);
    g.connect(masterGain);
    src.start(now, Math.random() * 0.8);
    src.stop(now + duration + 0.05);
    track(src, now + duration + 0.06);
  }

  /** Continuous bellows airflow sound controlled by pull progress (0..1). */
  function updateBellows(progress, active) {
    const c = ensureContext();
    if (!c || !noiseBuf) return;
    if (!active || muted) {
      stopBellows();
      return;
    }
    if (!bellowsNode) {
      bellowsNode = c.createBufferSource();
      bellowsNode.buffer = noiseBuf;
      bellowsNode.loop = true;
      bellowsFilter = c.createBiquadFilter();
      bellowsFilter.type = 'bandpass';
      bellowsFilter.Q.value = 1.6;
      bellowsGain = c.createGain();
      bellowsGain.gain.value = 0.0001;
      bellowsNode.connect(bellowsFilter);
      bellowsFilter.connect(bellowsGain);
      bellowsGain.connect(masterGain);
      bellowsNode.start();
    }
    const now = c.currentTime;
    const p = Math.max(0, Math.min(1, progress));
    bellowsFilter.frequency.setTargetAtTime(220 + p * 740, now, 0.05);
    bellowsGain.gain.setTargetAtTime(0.03 + p * 0.14, now, 0.05);
  }

  function stopBellows() {
    if (bellowsGain && ctx) {
      try {
        bellowsGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04);
      } catch (_) {}
    }
    if (bellowsNode) {
      const n = bellowsNode;
      bellowsNode = null;
      bellowsFilter = null;
      bellowsGain = null;
      setTimeout(() => {
        try { n.stop(); n.disconnect(); } catch (_) {}
      }, 140);
    }
  }

  /** Korean bronze temple bell (Beomjong) synthesis with subtle inharmonic beating. */
  function playTempleBell(baseFreq, duration, gain) {
    const vol = gain !== undefined ? gain : 0.14;
    const partials = [
      { mult: 1.0, amp: 1.0, dec: 1.0 },
      { mult: 1.006, amp: 0.48, dec: 0.96 }, // beating pair
      { mult: 2.0, amp: 0.42, dec: 0.65 },
      { mult: 2.756, amp: 0.24, dec: 0.45 },
      { mult: 4.07, amp: 0.12, dec: 0.28 },
    ];
    for (const p of partials) {
      playTone(baseFreq * p.mult, duration * p.dec, {
        type: 'sine',
        gain: vol * p.amp,
        attack: 0.006,
      });
    }
    playNoise(0.14, { filter: 'bandpass', freq: baseFreq * 5.2, Q: 3, gain: vol * 0.35 });
  }

  /** Subtle 1-second omen cue during bellows pull. */
  function playOmenTell(tier) {
    if (tier === 3) {
      playNoise(0.12, { filter: 'lowpass', freq: 520, gain: 0.06 });
    } else if (tier === 4) {
      // Soft distant celadon fifth
      playTone(587.33, 0.55, { type: 'triangle', gain: 0.045, attack: 0.03 });
      playTone(880.0, 0.72, { type: 'sine', gain: 0.035, delay: 0.08, attack: 0.04 });
    } else if (tier === 5) {
      // Barely-audible crystalline shimmer + sub breath
      playTone(1318.5, 0.95, { type: 'sine', gain: 0.038, attack: 0.015 });
      playTone(1975.5, 1.15, { type: 'sine', gain: 0.022, delay: 0.06, attack: 0.02 });
      playTone(73.4, 0.85, { type: 'sine', gain: 0.055, attack: 0.12 });
    }
  }

  function playIgnite(tier) {
    stopBellows();
    playNoise(0.65, { filter: 'lowpass', freq: 340, endFreq: 1600, gain: 0.2 });
    playTone(92, 0.55, { type: 'sine', endFreq: 54, gain: 0.14, attack: 0.02 });
    if (tier >= 4) playTone(440, 0.5, { type: 'triangle', gain: 0.05, delay: 0.12 });
    if (tier === 5) playTempleBell(146.8, 2.2, 0.08);
  }

  function playCrack(rarity, opts) {
    const o = opts || {};
    const fast = Boolean(o.fast);
    // Ceramic snap
    playNoise(fast ? 0.09 : 0.18, { filter: 'highpass', freq: 1400, gain: fast ? 0.09 : 0.16 });
    playNoise(0.14, { filter: 'bandpass', freq: 2400, endFreq: 900, Q: 2.5, gain: 0.11 });

    if (rarity === 3) {
      playTone(520, fast ? 0.16 : 0.28, { type: 'triangle', endFreq: 420, gain: 0.07 });
    } else if (rarity === 4) {
      // Crisp jade chord + glass shimmer
      const notes = [587.33, 880, 1174.66];
      notes.forEach((f, i) => playTone(f, 0.9, { type: 'sine', gain: 0.065, delay: i * 0.045 }));
      playTone(146.8, 0.55, { type: 'triangle', endFreq: 110, gain: 0.09 });
    } else {
      // 5★ molten kintsugi shatter + temple bell
      playTempleBell(130.8, 3.8, 0.14);
      playNoise(0.45, { filter: 'bandpass', freq: 3800, endFreq: 700, Q: 1.4, gain: 0.18 });
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        playTone(f, 1.4, { type: 'sine', gain: 0.052, delay: i * 0.055 });
      });
    }
  }

  function playFakeoutFlip() {
    // Vacuum drop + razor fissure + upward pitch bend + massive gong
    playNoise(0.24, { filter: 'highpass', freq: 2600, endFreq: 5200, gain: 0.2 });
    playTone(220, 0.42, { type: 'sawtooth', endFreq: 1320, gain: 0.055, attack: 0.02 });
    playTempleBell(110, 4.4, 0.18);
    [554.37, 739.99, 1108.73, 1479.98].forEach((f, i) => {
      playTone(f, 1.6, { type: 'triangle', gain: 0.05, delay: 0.18 + i * 0.06 });
    });
  }

  function playTenFinalePre() {
    playTone(65.4, 1.6, { type: 'sine', endFreq: 55, gain: 0.12, attack: 0.2 });
    playTone(392, 1.4, { type: 'sine', gain: 0.04, delay: 0.25, attack: 0.15 });
  }

  function playCharacterCinematic(charId) {
    if (charId === 'baekseol') {
      // Crisp cobalt ink slashes, bamboo wind, icy koto pentatonic
      playNoise(1.4, { filter: 'bandpass', freq: 2600, endFreq: 680, Q: 2.2, gain: 0.08 });
      playNoise(0.22, { filter: 'highpass', freq: 3400, gain: 0.14, delay: 0.12 });
      const seq = [
        [293.66, 0.18], [440, 0.45], [523.25, 0.8], [659.25, 1.2],
        [587.33, 2.2], [880, 2.9], [783.99, 3.6], [1046.5, 4.1],
      ];
      seq.forEach(([f, d]) => playTone(f, 1.25, { type: 'triangle', gain: 0.06, delay: d, attack: 0.005 }));
      // Sword unsheath ring
      playTone(2349, 1.1, { type: 'sine', endFreq: 1975, gain: 0.045, delay: 3.1 });
      playNoise(0.25, { filter: 'bandpass', freq: 4400, Q: 4, gain: 0.12, delay: 3.1 });
      // Final seal stamp + frozen bell
      playTempleBell(293.66, 3.6, 0.11);
    } else if (charId === 'jujakryeon') {
      // Roaring furnace sub-rumble, war drum booms, phoenix rising brassy fifths
      playNoise(2.2, { filter: 'lowpass', freq: 380, endFreq: 1200, gain: 0.16, attack: 0.3 });
      [0.15, 0.95, 1.85, 3.9, 6.4].forEach((d, idx) => {
        playTone(idx === 4 ? 72 : 84, 0.55, { type: 'sine', endFreq: 38, gain: 0.18, delay: d, attack: 0.008 });
        playNoise(0.22, { filter: 'lowpass', freq: 650, gain: 0.12, delay: d });
      });
      [196, 293.66, 392, 466.16, 587.33].forEach((f, i) => {
        playTone(f, 2.0, { type: 'sawtooth', gain: 0.028, delay: 1.9 + i * 0.28, attack: 0.18 });
      });
      playTempleBell(146.83, 4.0, 0.13);
    } else if (charId === 'yunhoeok') {
      // 6/8 celestial clockwork music box + opal drone + ring lock detents
      const ticks = [0, 0.32, 0.64, 0.96, 1.28, 1.6];
      ticks.forEach((d) => playNoise(0.03, { filter: 'highpass', freq: 4200, gain: 0.055, delay: d }));
      const arp = [311.13, 392, 466.16, 622.25, 783.99, 932.33, 622.25, 1244.5];
      arp.forEach((f, i) => playTone(f, 1.6, { type: 'sine', gain: 0.055, delay: 0.25 + i * 0.42, attack: 0.01 }));
      // Soft ethereal chord bed
      [155.56, 233.08, 311.13].forEach((f) => playTone(f, 4.8, { type: 'sine', gain: 0.036, delay: 2.0, attack: 0.6 }));
      // Three interlocking ring click-locks
      [6.8, 7.18, 7.56].forEach((d, i) => {
        playTone(980 + i * 240, 0.22, { type: 'triangle', gain: 0.075, delay: d, attack: 0.004 });
      });
      playTempleBell(233.08, 3.6, 0.09);
    }
  }

  function playUiTap(pitch) {
    playTone(pitch || 620, 0.09, { type: 'sine', endFreq: (pitch || 620) * 0.78, gain: 0.045, attack: 0.004 });
  }

  MK.Audio = {
    unlock: ensureContext,
    setMuted,
    isMuted,
    stopAll,
    updateBellows,
    stopBellows,
    playOmenTell,
    playIgnite,
    playCrack,
    playFakeoutFlip,
    playTenFinalePre,
    playCharacterCinematic,
    playUiTap,
    playTempleBell,
    playTone,
  };
})(window.MK = window.MK || {});
