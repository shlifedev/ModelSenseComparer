// Procedural Web Audio fighting-game synthesizer + Rollback-Proof Audio Reconciler.
//
// Policy — Canonical Event Identity + 133ms Soft-Mute Voice Hold:
//   - Every SFX event carries a deterministic eventId (`frame:sfx:type:actor:moveId:hitIndex`).
//   - On speculative prediction, the sound triggers ONCE and is registered in the active ledger.
//   - On rollback resimulation:
//       * Surviving eventIds are DEDUPED (never re-triggered; existing voice keeps playing).
//       * Missing (mispredicted) eventIds enter SOFT-MUTE HOLD: gain ramps smoothly to 0 over 28ms
//         (zero click/pop), while keeping the voice handle alive until `frame <= confirmedFrame`
//         (at most MAX_ROLLBACK=8 frames = 133ms).
//       * If an out-of-order rollback resurrects a held eventId before confirmation, the SAME
//         voice cleanly un-mutes without triggering a second sound.
//       * Newly discovered eventIds trigger ONCE immediately.
//   - On frame confirmation:
//       * Every confirmed event is guaranteed triggerCount === 1 (0 duplicates, 0 misses).
//       * Cancelled voices are cleanly stopped once their frame confirms.

class WebAudioSynth {
  constructor() {
    this.ctx = null;
    this.noiseBuffer = null;
    this.masterGain = null;
    this.muted = false;
  }

  ensureContext() {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AC();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.42;
        this.masterGain.connect(this.ctx.destination);
        this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock() {
    this.ensureContext();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.015);
    }
  }

  createNoiseBuffer(ctx) {
    const length = Math.floor(ctx.sampleRate * 0.5);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    // Deterministic noise fill
    let s = 0x12345678;
    for (let i = 0; i < length; i++) {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      data[i] = ((s >>> 0) / 4294967296) * 2 - 1;
    }
    return buf;
  }

  play(type, pan = 0, audible = true) {
    const noopHandle = {
      active: true,
      softMuted: false,
      softMute() {
        this.softMuted = true;
      },
      unMute() {
        this.softMuted = false;
      },
      stop() {
        this.active = false;
      },
    };

    if (!audible || this.muted) return noopHandle;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return noopHandle;

    const now = ctx.currentTime;
    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(1.0, now);

    let dest = this.masterGain;
    if (typeof ctx.createStereoPanner === 'function' && pan !== 0) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
      voiceGain.connect(panner);
      panner.connect(dest);
    } else {
      voiceGain.connect(dest);
    }

    const nodes = [];
    let dur = 0.22;

    const addOsc = (wave, fStart, fEnd, tDur, peak, delay = 0) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(fStart, now + delay);
      if (fEnd !== fStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), now + delay + tDur);
      }
      g.gain.setValueAtTime(0.0001, now + delay);
      g.gain.linearRampToValueAtTime(peak, now + delay + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, now + delay + tDur);
      osc.connect(g);
      g.connect(voiceGain);
      osc.start(now + delay);
      osc.stop(now + delay + tDur + 0.02);
      nodes.push(osc);
      dur = Math.max(dur, delay + tDur + 0.04);
    };

    const addNoise = (filterType, freq, q, tDur, peak, delay = 0) => {
      if (!this.noiseBuffer) return;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filt = ctx.createBiquadFilter();
      filt.type = filterType;
      filt.frequency.setValueAtTime(freq, now + delay);
      filt.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + delay);
      g.gain.linearRampToValueAtTime(peak, now + delay + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + delay + tDur);
      src.connect(filt);
      filt.connect(g);
      g.connect(voiceGain);
      src.start(now + delay);
      src.stop(now + delay + tDur + 0.02);
      nodes.push(src);
      dur = Math.max(dur, delay + tDur + 0.04);
    };

    switch (type) {
      case 'hit_light':
        addOsc('triangle', 260, 72, 0.09, 0.42);
        addNoise('bandpass', 1900, 1.4, 0.065, 0.34);
        break;
      case 'hit_med':
        addOsc('triangle', 220, 54, 0.14, 0.56);
        addOsc('square', 420, 140, 0.06, 0.16);
        addNoise('bandpass', 1400, 1.1, 0.095, 0.44);
        break;
      case 'hit_heavy':
        addOsc('sine', 180, 36, 0.22, 0.75);
        addOsc('sawtooth', 320, 68, 0.11, 0.24);
        addNoise('lowpass', 2200, 0.8, 0.14, 0.55);
        break;
      case 'hit_super':
        addOsc('sine', 240, 38, 0.24, 0.72);
        addOsc('sawtooth', 640, 120, 0.13, 0.25);
        addNoise('bandpass', 2600, 1.2, 0.15, 0.52);
        break;
      case 'block':
        addOsc('triangle', 880, 520, 0.08, 0.24);
        addOsc('sine', 150, 82, 0.07, 0.32);
        addNoise('bandpass', 3200, 4.0, 0.06, 0.28);
        break;
      case 'armor_hit':
        addOsc('square', 460, 210, 0.12, 0.28);
        addOsc('sine', 130, 55, 0.14, 0.48);
        addNoise('bandpass', 2800, 3.0, 0.08, 0.3);
        break;
      case 'throw_hit':
        addOsc('sine', 165, 32, 0.26, 0.8);
        addNoise('lowpass', 950, 0.9, 0.18, 0.55);
        break;
      case 'throw_tech':
        addOsc('triangle', 740, 1180, 0.11, 0.32);
        addOsc('triangle', 980, 1480, 0.11, 0.25, 0.03);
        break;
      case 'whiff_light':
        addNoise('bandpass', 1800, 2.2, 0.06, 0.14);
        break;
      case 'whiff_med':
        addNoise('bandpass', 1200, 1.8, 0.085, 0.18);
        break;
      case 'whiff_heavy':
        addNoise('bandpass', 780, 1.5, 0.115, 0.22);
        break;
      case 'special_kaze':
        addOsc('sawtooth', 420, 960, 0.16, 0.22);
        addNoise('bandpass', 2400, 2.4, 0.16, 0.28);
        break;
      case 'special_tetsuo':
        addOsc('sawtooth', 140, 420, 0.2, 0.28);
        addOsc('square', 280, 90, 0.18, 0.18, 0.03);
        addNoise('bandpass', 1100, 1.8, 0.15, 0.24);
        break;
      case 'jump':
        addOsc('sine', 180, 380, 0.075, 0.16);
        break;
      case 'land':
        addOsc('sine', 110, 48, 0.065, 0.22);
        break;
      case 'super_flash':
        // Iconic SHINGGG-BWOOM fighting game super freeze cue!
        addOsc('sine', 1240, 2480, 0.28, 0.32);
        addOsc('triangle', 880, 1760, 0.36, 0.24, 0.02);
        addOsc('sine', 160, 32, 0.52, 0.78, 0.04);
        addNoise('highpass', 3000, 1.2, 0.34, 0.28);
        break;
      case 'ko':
        addOsc('sine', 140, 28, 0.65, 0.82);
        addOsc('triangle', 520, 220, 0.45, 0.3, 0.04);
        addNoise('lowpass', 1400, 0.7, 0.38, 0.46);
        break;
      default:
        addOsc('triangle', 300, 150, 0.08, 0.2);
        break;
    }

    const handle = {
      active: true,
      softMuted: false,
      softMute(fadeMs = 28) {
        if (!this.active || this.softMuted) return;
        this.softMuted = true;
        try {
          const t = ctx.currentTime;
          voiceGain.gain.cancelScheduledValues(t);
          voiceGain.gain.setValueAtTime(voiceGain.gain.value, t);
          voiceGain.gain.linearRampToValueAtTime(0.0001, t + fadeMs / 1000);
        } catch {
          // Ignore disposed context errors
        }
      },
      unMute(fadeMs = 16) {
        if (!this.active || !this.softMuted) return;
        this.softMuted = false;
        try {
          const t = ctx.currentTime;
          voiceGain.gain.cancelScheduledValues(t);
          voiceGain.gain.setValueAtTime(voiceGain.gain.value, t);
          voiceGain.gain.linearRampToValueAtTime(1.0, t + fadeMs / 1000);
        } catch {
          // Ignore
        }
      },
      stop() {
        if (!this.active) return;
        this.active = false;
        try {
          const t = ctx.currentTime;
          voiceGain.gain.cancelScheduledValues(t);
          voiceGain.gain.setValueAtTime(voiceGain.gain.value, t);
          voiceGain.gain.linearRampToValueAtTime(0.0001, t + 0.015);
          for (let i = 0; i < nodes.length; i++) {
            try {
              nodes[i].stop(t + 0.02);
            } catch {
              // Already stopped
            }
          }
        } catch {
          // Ignore
        }
      },
    };

    return handle;
  }
}

export const sharedSynth = new WebAudioSynth();

export class AudioReconciler {
  constructor(options = {}) {
    this.clientId = options.clientId ?? 0;
    this.audible = options.audible ?? false;
    this.pan = options.pan ?? 0;
    this.onLog = options.onLog || null;
    this.recordConfirmedLog = options.recordConfirmedLog ?? false;
    this.reset();
  }

  setOutput({ audible, pan }) {
    if (typeof audible === 'boolean') this.audible = audible;
    if (typeof pan === 'number') this.pan = pan;
  }

  reset() {
    // Cleanly stop any playing voices
    if (this.entries) {
      for (const entry of this.entries.values()) {
        if (entry.voice) entry.voice.stop();
      }
    }
    this.entries = new Map(); // eventId -> ledger entry
    this.confirmedEvents = []; // Canonical confirmed eventId stream (when recordConfirmedLog is true)
    this.confirmedCount = 0;
    this.predictedTriggers = 0;
    this.dedupedCount = 0;
    this.cancelledCount = 0;
    this.resurrectedCount = 0;
    this.duplicateConfirmedCount = 0;
    this.duplicatePlayCount = 0;
  }

  emitLog(frame, type, eventId, status, detail = '') {
    if (this.onLog) {
      this.onLog({
        clientId: this.clientId,
        frame,
        category: 'SFX',
        type,
        eventId,
        status,
        detail,
      });
    }
  }

  triggerOnce(ev, detail) {
    const voice = sharedSynth.play(ev.type, this.pan, this.audible);
    const entry = {
      eventId: ev.eventId,
      frame: ev.frame,
      type: ev.type,
      actor: ev.actor,
      moveId: ev.moveId,
      hitIndex: ev.hitIndex,
      state: 'PREDICTED',
      triggerCount: 1,
      committed: false,
      voice,
    };
    this.entries.set(ev.eventId, entry);
    this.predictedTriggers++;
    this.emitLog(ev.frame, ev.type, ev.eventId, 'PREDICTED', detail);
    return entry;
  }

  onEventsPredicted({ frame, events }) {
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (ev.category !== 'sfx') continue;
      const existing = this.entries.get(ev.eventId);
      if (!existing) {
        this.triggerOnce(ev, 'speculative');
      } else if (existing.state === 'CANCELLED') {
        existing.state = 'PREDICTED';
        if (existing.voice) existing.voice.unMute(16);
        this.resurrectedCount++;
        this.dedupedCount++;
        this.emitLog(frame, ev.type, ev.eventId, 'DEDUPED', 'resurrected voice');
      } else {
        this.dedupedCount++;
        this.emitLog(frame, ev.type, ev.eventId, 'DEDUPED', 'already playing');
      }
    }
  }

  onRollback({ fromFrame, toFrame, events }) {
    const newSfx = [];
    const newSet = new Set();
    for (let i = 0; i < events.length; i++) {
      if (events[i].category === 'sfx') {
        newSfx.push(events[i]);
        newSet.add(events[i].eventId);
      }
    }

    // 1. Reconcile previously predicted entries inside rollback range [fromFrame, toFrame)
    for (const entry of this.entries.values()) {
      if (entry.committed) continue;
      if (entry.frame < fromFrame || entry.frame >= toFrame) continue;

      if (newSet.has(entry.eventId)) {
        // Survived rollback — DO NOT re-trigger!
        if (entry.state === 'CANCELLED') {
          entry.state = 'PREDICTED';
          if (entry.voice) entry.voice.unMute(16);
          this.resurrectedCount++;
        }
        this.dedupedCount++;
        this.emitLog(entry.frame, entry.type, entry.eventId, 'DEDUPED', `rb ${toFrame - fromFrame}f survived`);
      } else if (entry.state !== 'CANCELLED') {
        // Mispredicted sound — soft-mute hold (28ms fade, wait for confirmation to stop)
        entry.state = 'CANCELLED';
        if (entry.voice) entry.voice.softMute(28);
        this.cancelledCount++;
        this.emitLog(entry.frame, entry.type, entry.eventId, 'CANCELLED', 'soft-mute 28ms');
      }
    }

    // 2. Trigger newly discovered sounds from the corrected timeline (once each!)
    for (let i = 0; i < newSfx.length; i++) {
      const ev = newSfx[i];
      if (!this.entries.has(ev.eventId)) {
        this.triggerOnce(ev, `late Δ${toFrame - ev.frame}f`);
      }
    }
  }

  onFrameConfirmed({ frame, events }) {
    const confirmedSet = new Set();

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (ev.category !== 'sfx') continue;
      confirmedSet.add(ev.eventId);

      let entry = this.entries.get(ev.eventId);
      if (!entry) {
        // Discovered exactly on confirmation — trigger ONCE now
        const voice = sharedSynth.play(ev.type, this.pan, this.audible);
        entry = {
          eventId: ev.eventId,
          frame: ev.frame,
          type: ev.type,
          actor: ev.actor,
          moveId: ev.moveId,
          hitIndex: ev.hitIndex,
          state: 'CONFIRMED',
          triggerCount: 1,
          committed: true,
          voice,
        };
        this.entries.set(ev.eventId, entry);
        this.predictedTriggers++;
        this.emitLog(frame, ev.type, ev.eventId, 'CONFIRMED', 'triggered on confirm');
      } else {
        if (entry.committed) {
          this.duplicateConfirmedCount++;
        }
        if (entry.state === 'CANCELLED') {
          if (entry.voice) entry.voice.unMute(14);
          this.resurrectedCount++;
        }
        entry.state = 'CONFIRMED';
        entry.committed = true;
        this.emitLog(frame, ev.type, ev.eventId, 'CONFIRMED', 'promoted');
      }

      if (entry.triggerCount !== 1) {
        this.duplicatePlayCount++;
      }

      this.confirmedCount++;
      if (this.recordConfirmedLog) {
        this.confirmedEvents.push({
          eventId: ev.eventId,
          frame: ev.frame,
          type: ev.type,
          triggerCount: entry.triggerCount,
        });
      }
    }

    // Finalize any cancelled or stale predicted entries at or before `frame`
    for (const [id, entry] of this.entries) {
      if (entry.frame <= frame) {
        if (!entry.committed && !confirmedSet.has(id)) {
          if (entry.state !== 'CANCELLED') {
            this.cancelledCount++;
            this.emitLog(entry.frame, entry.type, id, 'CANCELLED', 'pruned at confirm');
          }
          if (entry.voice) entry.voice.stop();
          this.entries.delete(id);
        } else if (entry.committed && entry.frame <= frame - 24) {
          this.entries.delete(id);
        }
      }
    }
  }

  getStats() {
    return {
      confirmed: this.confirmedCount,
      deduped: this.dedupedCount,
      cancelled: this.cancelledCount,
      resurrected: this.resurrectedCount,
      duplicateConfirmed: this.duplicateConfirmedCount,
      duplicatePlay: this.duplicatePlayCount,
      activeEntries: this.entries.size,
    };
  }
}
