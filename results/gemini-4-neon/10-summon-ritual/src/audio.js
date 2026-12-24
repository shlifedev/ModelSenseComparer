// 100% Procedural Web Audio API sound engine for Nocturne Carillon.
// Zero audio files, zero external network requests.
// Handles autoplay unlocking, mute toggle, background tab suspension, and clean stop-on-skip.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this.tensionNodes = null;
    this.activeVoices = new Set();
  }

  _ensureContext() {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.55;
        this.masterGain.connect(this.ctx.destination);
      } catch (_e) {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock() {
    this._ensureContext();
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.muted) {
      this.stopTension();
      this.stopAllVoices();
    }
    if (this.masterGain && this.ctx) {
      try {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.55, this.ctx.currentTime, 0.02);
      } catch (_e) {}
    }
  }

  handleVisibilityChange(hidden) {
    if (!this.ctx) return;
    if (hidden) {
      this.stopTension();
      if (this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else if (!this.muted && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  stopAllVoices() {
    this.stopTension();
    for (const stopFn of this.activeVoices) {
      try { stopFn(); } catch (_e) {}
    }
    this.activeVoices.clear();
  }

  _registerVoice(node, stopAt) {
    const cancel = () => {
      try { node.stop(); } catch (_e) {}
      try { node.disconnect(); } catch (_e) {}
    };
    this.activeVoices.add(cancel);
    node.onended = () => {
      this.activeVoices.delete(cancel);
    };
    if (stopAt !== undefined) {
      node.stop(stopAt);
    }
  }

  _tone(freq, startOffset, duration, type = 'sine', peakGain = 0.14, endFreq = null) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + Math.min(0.025, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    this._registerVoice(osc, now + duration + 0.02);
  }

  _noiseBurst(startOffset, duration, filterFreq = 2200, q = 1.4, peakGain = 0.14, filterType = 'bandpass') {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const now = ctx.currentTime + startOffset;
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(q, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + Math.min(0.015, duration * 0.15));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    this._registerVoice(src, now + duration + 0.02);
  }

  // --- First 1-Second Subtle Tell & Tension Drag ---

  playGrabTell(rarity) {
    const ctx = this._ensureContext();
    if (!ctx) return;

    // Metallic chain clink shared across all rarities
    this._noiseBurst(0, 0.08, 3600, 3.5, 0.06);
    this._tone(220, 0, 0.55, 'triangle', 0.08);

    // Subtle rarity overtone tells in the opening second!
    if (rarity === 4) {
      // 4★ tell: faint perfect fifth (E4 = 329.6Hz) overtone shimmer
      this._tone(329.63, 0.06, 0.72, 'sine', 0.055);
    } else if (rarity === 5) {
      // 5★ tell: crystalline high glass-harp octave + major 9th (A5 880Hz + B5 987.8Hz)
      this._tone(880, 0.04, 0.95, 'sine', 0.045);
      this._tone(987.77, 0.12, 1.05, 'sine', 0.038);
      this._tone(659.25, 0.08, 0.85, 'sine', 0.035);
    }

    this._startTensionDrone(rarity);
  }

  _startTensionDrone(rarity) {
    this.stopTension();
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(rarity === 5 ? 440 : rarity === 4 ? 330 : 220, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.12);

    osc.connect(filter);
    overtone.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    overtone.start(now);

    this.tensionNodes = { osc, overtone, filter, gain, rarity };
  }

  updateTension(progress) {
    if (!this.tensionNodes || !this.ctx) return;
    const now = this.ctx.currentTime;
    const p = Math.max(0, Math.min(1, progress));
    this.tensionNodes.osc.frequency.setTargetAtTime(110 + p * 75, now, 0.03);
    this.tensionNodes.filter.frequency.setTargetAtTime(340 + p * 980, now, 0.03);
    this.tensionNodes.gain.gain.setTargetAtTime(0.035 + p * 0.065, now, 0.03);
  }

  stopTension() {
    if (!this.tensionNodes) return;
    const { osc, overtone, gain } = this.tensionNodes;
    this.tensionNodes = null;
    try {
      if (this.ctx) {
        const now = this.ctx.currentTime;
        gain.gain.setTargetAtTime(0.0001, now, 0.03);
        osc.stop(now + 0.08);
        overtone.stop(now + 0.08);
      } else {
        osc.stop();
        overtone.stop();
      }
    } catch (_e) {}
  }

  // --- Astral Bell Impact (Authentic Inharmonic Temple Bell Partials) ---

  playBellStrike(rarity) {
    this.stopTension();
    const ctx = this._ensureContext();
    if (!ctx) return;

    const baseFreq = rarity === 5 ? 196.0 : rarity === 4 ? 220.0 : 261.63;
    // Authentic bronze bell partial ratios
    const partials = [
      { ratio: 0.5, gain: 0.14, dur: 2.3 },
      { ratio: 1.0, gain: 0.22, dur: 2.5 },
      { ratio: 2.0, gain: 0.12, dur: 1.8 },
      { ratio: 2.756, gain: 0.085, dur: 1.3 },
      { ratio: 4.07, gain: 0.055, dur: 0.9 },
      { ratio: 5.404, gain: 0.03, dur: 0.65 }
    ];

    // Heavy mechanical strike transient
    this._noiseBurst(0, 0.11, 1400, 1.0, 0.18, 'lowpass');
    this._tone(95, 0, 0.35, 'sine', 0.22, 42);

    for (const p of partials) {
      this._tone(baseFreq * p.ratio, 0, p.dur, 'sine', p.gain);
    }

    // Mid-stage rarity harmonic blooms
    if (rarity === 4) {
      [440, 523.25, 659.25, 783.99].forEach((f, i) => {
        this._tone(f, 0.18 + i * 0.09, 1.15, 'triangle', 0.055);
      });
    } else if (rarity === 5) {
      [293.66, 392.0, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => {
        this._tone(f, 0.12 + i * 0.07, 1.85, 'sine', 0.06);
      });
    }
  }

  playCleaveShatter(rarity) {
    this._noiseBurst(0, 0.26, 3200, 1.2, 0.16, 'highpass');
    this._tone(160, 0, 0.28, 'sine', 0.16, 52);
    const sparkleNotes = rarity === 5
      ? [1046.5, 1318.5, 1568, 2093, 2349.3]
      : rarity === 4
      ? [783.99, 987.77, 1174.66, 1568]
      : [659.25, 783.99, 1046.5];
    sparkleNotes.forEach((f, idx) => {
      this._tone(f, 0.03 + idx * 0.045, 0.48, 'sine', 0.05);
    });
  }

  // --- Fakeout Silence & Golden Reversal ---

  playFakeoutSilence() {
    this.stopAllVoices();
    // Tiny crystalline fracture tick right into dead silence
    this._noiseBurst(0, 0.035, 5200, 4.0, 0.08);
  }

  playFakeoutReversal() {
    this._noiseBurst(0, 0.35, 2400, 0.9, 0.22, 'bandpass');
    this._tone(110, 0, 0.8, 'sawtooth', 0.14, 55);
    // Soaring golden major-9th cathedral bloom
    [261.63, 329.63, 392.0, 493.88, 587.33, 783.99, 1046.5].forEach((f, i) => {
      this._tone(f, 0.04 + i * 0.04, 1.9, i < 3 ? 'triangle' : 'sine', 0.068);
    });
  }

  // --- 10-Pull Carillon Cascade & 10th-Slot Finale ---

  playTenChime(slotIndex, rarity) {
    const scale3 = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    if (rarity === 3) {
      const f = scale3[slotIndex % scale3.length];
      this._tone(f, 0, 0.32, 'sine', 0.09);
      this._tone(f * 2.756, 0, 0.16, 'sine', 0.035);
    } else if (rarity === 4) {
      // Richer amethyst hesitation chord
      this._tone(293.66, 0, 0.95, 'triangle', 0.1);
      this._tone(440, 0.06, 0.95, 'sine', 0.085);
      this._tone(659.25, 0.14, 1.05, 'sine', 0.075);
      this._tone(880, 0.22, 0.9, 'sine', 0.05);
    } else {
      this.playFakeoutReversal();
    }
  }

  playTenFinalConvergence() {
    this.stopAllVoices();
    // Hushed heartbeat + rising celestial gathering harmonics
    this._tone(65.4, 0, 0.45, 'sine', 0.18, 48);
    this._tone(65.4, 0.52, 0.45, 'sine', 0.2, 48);
    const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this._tone(f, 0.25 + i * 0.16, 1.2, 'sine', 0.042 + i * 0.004);
    });
  }

  playTenFinalShatter() {
    this.playFakeoutReversal();
  }

  // --- Distinct 5★ Character Cutscene Musical Cues ---

  playCinematicCue(characterId, beat) {
    if (characterId === 'solaris') {
      if (beat === 'open') {
        // Monumental deep solar organ fifths
        this._tone(130.81, 0, 2.6, 'sawtooth', 0.07);
        this._tone(196.0, 0.15, 2.5, 'triangle', 0.08);
        this._tone(523.25, 0.4, 2.0, 'sine', 0.045);
      } else if (beat === 'pillar') {
        this._noiseBurst(0, 0.5, 900, 0.8, 0.14, 'lowpass');
        this._tone(98.0, 0, 2.2, 'triangle', 0.14);
        this._tone(392.0, 0.05, 2.2, 'sine', 0.09);
        this._tone(587.33, 0.12, 2.0, 'sine', 0.07);
      } else if (beat.startsWith('ray_')) {
        const idx = Number(beat.split('_')[1]) || 0;
        const bellNotes = [523.25, 587.33, 659.25, 783.99, 987.77, 1046.5];
        const f = bellNotes[idx % bellNotes.length];
        this._tone(f, 0, 0.9, 'sine', 0.08);
        this._tone(f * 2.75, 0, 0.45, 'sine', 0.03);
      } else if (beat === 'reveal') {
        [130.81, 261.63, 329.63, 392.0, 523.25, 659.25, 783.99].forEach((f, i) => {
          this._tone(f, i * 0.035, 2.4, i < 2 ? 'triangle' : 'sine', 0.065);
        });
      }
    } else if (characterId === 'nereid') {
      if (beat === 'open') {
        // Underwater submerge woosh + whale-like harmonic swell
        this._noiseBurst(0, 0.75, 420, 1.5, 0.14, 'lowpass');
        this._tone(146.83, 0.1, 2.4, 'sine', 0.1, 123.47);
        this._tone(293.66, 0.3, 2.1, 'sine', 0.06, 329.63);
      } else if (beat === 'surge') {
        // Flowing aquatic pentatonic harp glissando
        const harp = [329.63, 392.0, 440.0, 523.25, 659.25, 783.99, 987.77, 1174.66];
        harp.forEach((f, i) => {
          this._tone(f, i * 0.11, 1.35, 'sine', 0.055);
        });
      } else if (beat === 'harp') {
        [659.25, 880.0, 1046.5, 1318.5, 1568.0].forEach((f, i) => {
          this._tone(f, i * 0.18, 1.2, 'triangle', 0.05);
        });
      } else if (beat === 'reveal') {
        [196.0, 293.66, 392.0, 493.88, 659.25, 987.77].forEach((f, i) => {
          this._tone(f, i * 0.05, 2.3, 'sine', 0.065);
        });
      }
    } else if (characterId === 'vesper') {
      if (beat.startsWith('tick_')) {
        // Sharp mechanical clockwork tick-tock!
        const idx = Number(beat.split('_')[1]) || 0;
        const high = idx % 2 === 0;
        this._noiseBurst(0, 0.035, high ? 4200 : 2800, 5.0, 0.15);
        this._tone(high ? 1150 : 820, 0, 0.06, 'square', 0.06);
      } else if (beat === 'snap') {
        // Sudden midnight snap & time-freeze drop!
        this._noiseBurst(0, 0.18, 3000, 1.5, 0.2, 'highpass');
        this._tone(180, 0, 0.65, 'sawtooth', 0.15, 42);
      } else if (beat.startsWith('slash_')) {
        // Ferocious metallic blade cleave!
        this._noiseBurst(0, 0.22, 4800, 0.8, 0.22, 'bandpass');
        this._tone(960, 0, 0.26, 'sawtooth', 0.08, 220);
        this._tone(120, 0, 0.22, 'sine', 0.18, 45);
      } else if (beat === 'reveal') {
        // Heavy crimson power chord + steel ring
        this._tone(73.42, 0, 2.3, 'sawtooth', 0.1);
        this._tone(110.0, 0.02, 2.2, 'sawtooth', 0.085);
        this._tone(146.83, 0.04, 2.2, 'triangle', 0.09);
        this._tone(880, 0.05, 1.4, 'sine', 0.05);
      }
    }
  }

  playResultChime(rarity) {
    if (rarity === 5) {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this._tone(f, i * 0.05, 1.0, 'sine', 0.055));
    } else if (rarity === 4) {
      [440, 554.37, 659.25].forEach((f, i) => this._tone(f, i * 0.05, 0.75, 'sine', 0.055));
    } else {
      this._tone(523.25, 0, 0.45, 'sine', 0.055);
      this._tone(659.25, 0.06, 0.45, 'sine', 0.045);
    }
  }
}
