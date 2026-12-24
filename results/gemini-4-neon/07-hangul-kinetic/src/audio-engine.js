// Deterministic WebAudio procedural soundtrack for "낱자로 내리는 밤"
// 80 BPM | 0.75s per beat | 3.0s per bar | 20 bars = 60.0s exact
// Synthesizes:
//   - Felt piano (soft hammer noise + warm lowpassed harmonics)
//   - Night raindrop kalimba/celesta plucks (beat-synced to falling jamo & morphs)
//   - Bowed cello nocturnal drone
//   - Dawn harmonic shimmer pad (blooms at Bar 17 / 51.0s "아침")
//   - Algorithmic stereo hall convolver reverb (zero external audio files)

export const BPM = 80;
export const BEAT_SEC = 60 / BPM;     // 0.75s
export const BAR_SEC = BEAT_SEC * 4;  // 3.0s
export const DURATION = 60.0;         // 20 bars
const SUBDIV = 4;                     // 16th-note resolution
const STEP_SEC = BEAT_SEC / SUBDIV;   // 0.1875s
const TOTAL_STEPS = Math.round(DURATION / STEP_SEC); // 320 steps

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// 20-bar chord progression: nocturnal D minor 9 -> suspended breath -> radiant D major 9 dawn!
const BAR_CHORDS = [
  // Act I: 밤은 낱자로 내린다 (0-12s)
  { root: 38, notes: [50, 57, 60, 64, 65], mood: 'night' }, // Bar 0: Dm9
  { root: 46, notes: [46, 53, 57, 60, 62], mood: 'night' }, // Bar 1: Bbmaj9
  { root: 43, notes: [43, 50, 53, 57, 58], mood: 'night' }, // Bar 2: Gm9
  { root: 45, notes: [45, 52, 55, 57, 62], mood: 'night' }, // Bar 3: A7sus4
  // Act II: 지붕에 ㅂ, 창틀에 ㅏ, 네 어깨에 ㅁ (12-24s)
  { root: 38, notes: [50, 57, 62, 65, 69], mood: 'scene' }, // Bar 4: Dm(add9)
  { root: 41, notes: [48, 53, 57, 60, 64], mood: 'scene' }, // Bar 5: Fmaj7
  { root: 46, notes: [46, 53, 57, 62, 65], mood: 'scene' }, // Bar 6: Bbmaj7
  { root: 45, notes: [45, 52, 55, 60, 62], mood: 'scene' }, // Bar 7: Am7(11)
  // Act III: 흩어진 것들은 서로를 부르고 (24-36s)
  { root: 43, notes: [43, 50, 55, 58, 62], mood: 'call' },  // Bar 8: Gm9 (morphs!)
  { root: 48, notes: [48, 55, 58, 62, 64], mood: 'call' },  // Bar 9: C9
  { root: 41, notes: [48, 53, 57, 60, 64], mood: 'call' },  // Bar 10: Fmaj7
  { root: 45, notes: [45, 52, 57, 61, 64], mood: 'call' },  // Bar 11: A7
  // Act IV: 부르다 보면 말이 된다 (36-48s)
  { root: 46, notes: [46, 53, 57, 62, 65], mood: 'word' },  // Bar 12: Bbmaj7
  { root: 48, notes: [48, 55, 60, 62, 64], mood: 'word' },  // Bar 13: Cadd9
  { root: 38, notes: [50, 57, 60, 64, 65], mood: 'word' },  // Bar 14: Dm9
  { root: 43, notes: [43, 50, 55, 58, 62], mood: 'word' },  // Bar 15: Gm9
  // Act V: 말이 되면, 아침 (48-60s)
  { root: 45, notes: [45, 52, 57, 62, 64], mood: 'breath' },// Bar 16: Asus4 (comma pause!)
  { root: 38, notes: [50, 57, 61, 64, 66], mood: 'dawn' },  // Bar 17 (51s!): Dmaj9 RADIANT DAWN
  { root: 43, notes: [43, 50, 57, 59, 66], mood: 'dawn' },  // Bar 18: Gmaj9
  { root: 38, notes: [50, 57, 62, 64, 66], mood: 'dawn' },  // Bar 19: Dadd9 (final peace)
];

// Deterministic step score generator (returns events to trigger at a given 16th-note step)
function getEventsForStep(step) {
  const events = [];
  const bar = Math.floor(step / 16);
  const stepInBar = step % 16;
  const beatInBar = Math.floor(stepInBar / 4);
  const subInBeat = stepInBar % 4;
  if (bar < 0 || bar >= BAR_CHORDS.length) return events;

  const chord = BAR_CHORDS[bar];
  const isDawn = bar >= 17;

  // 1. Warm bowed cello drone on bar downbeats
  if (stepInBar === 0) {
    events.push({
      type: 'drone',
      midi: chord.root,
      dur: bar === 19 ? 3.4 : 3.05,
      vel: bar === 16 ? 0.14 : isDawn ? 0.24 : 0.20,
      bright: isDawn,
    });
  }

  // 2. Felt piano chord voicings
  if (stepInBar === 0) {
    // Rich rolled felt-piano chord on downbeat
    const vel = bar === 16 ? 0.20 : bar === 17 ? 0.34 : 0.25;
    chord.notes.forEach((m, idx) => {
      events.push({
        type: 'piano',
        midi: m,
        delay: idx * 0.032,
        dur: bar === 19 ? 4.2 : 2.8,
        vel: vel * (idx === 0 ? 1.05 : 0.85),
        bright: isDawn,
      });
    });
  } else if (stepInBar === 8 && bar !== 16 && bar !== 19) {
    // Gentle mid-bar felt piano echo on Beat 3
    events.push({
      type: 'piano',
      midi: chord.notes[1] + 12,
      delay: 0,
      dur: 1.7,
      vel: isDawn ? 0.18 : 0.14,
      bright: isDawn,
    });
    if (bar >= 12) {
      events.push({
        type: 'piano',
        midi: chord.notes[3] + 12,
        delay: 0.04,
        dur: 1.5,
        vel: 0.13,
        bright: isDawn,
      });
    }
  }

  // 3. Key choreographed beat hits!
  // Beat 1 (0.75s): ㅁ -> ㅂ opening growth
  if (step === 4) {
    events.push({ type: 'pluck', midi: 69, vel: 0.26, dur: 1.1 });
    events.push({ type: 'pluck', midi: 74, delay: 0.06, vel: 0.22, dur: 1.2 });
  }
  // Beat 3-5 (2.25s-3.75s): 밤 shattering into falling jamo
  if (step >= 12 && step <= 20 && step % 2 === 0) {
    const rainNotes = [77, 74, 72, 69, 65];
    events.push({
      type: 'pluck',
      midi: rainNotes[(step / 2) % rainNotes.length],
      vel: 0.20,
      dur: 0.9,
    });
  }

  // Act II Signature 3-Place Landings:
  // Beat 16 (12.0s): 지붕에 ㅂ
  if (step === 64) {
    events.push({ type: 'pluck', midi: 76, vel: 0.30, dur: 1.4 });
    events.push({ type: 'pluck', midi: 81, delay: 0.025, vel: 0.24, dur: 1.4 });
  }
  // Beat 18 (13.5s): 창틀에 ㅏ
  if (step === 72) {
    events.push({ type: 'pluck', midi: 72, vel: 0.28, dur: 1.5 });
    events.push({ type: 'pluck', midi: 77, delay: 0.025, vel: 0.24, dur: 1.5 });
  }
  // Beat 20 (15.0s): 네 어깨에 ㅁ
  if (step === 80) {
    events.push({ type: 'pluck', midi: 69, vel: 0.26, dur: 1.8 });
    events.push({ type: 'pluck', midi: 74, delay: 0.03, vel: 0.24, dur: 1.8 });
  }

  // Act II->III Jamo Cascade (21.75s - 24.0s, steps 116..127)
  if (step >= 116 && step <= 126 && step % 2 === 0) {
    const fallScale = [81, 79, 77, 74, 72, 69];
    events.push({
      type: 'pluck',
      midi: fallScale[((step - 116) / 2) % fallScale.length],
      vel: 0.17,
      dur: 0.85,
    });
  }

  // Act III Signature Morph Beats:
  // Beat 32 (24.0s: ㅁ->ㅂ), Beat 33 (24.75s: ㅂ->ㅍ), Beat 34 (25.5s: ㅍ->ㅂ), Beat 35 (26.25s: assembly)
  if (step === 128) events.push({ type: 'bell', midi: 74, vel: 0.26, dur: 1.2 });
  if (step === 132) events.push({ type: 'bell', midi: 77, vel: 0.28, dur: 1.2 });
  if (step === 136) events.push({ type: 'bell', midi: 81, vel: 0.30, dur: 1.3 });
  if (step === 140) events.push({ type: 'bell', midi: 79, vel: 0.24, dur: 1.4 });

  // Act IV Word-Lock Pulse (36.0s, 36.75s, 37.5s, 39.0s)
  if (step === 192 || step === 196 || step === 200 || step === 208) {
    const idx = Math.floor((step - 192) / 4);
    const wordScale = [74, 77, 79, 81, 86];
    events.push({ type: 'pluck', midi: wordScale[idx % wordScale.length], vel: 0.24, dur: 1.3 });
  }

  // Act IV->V Bridge (46.5s - 47.25s: 된다 -> 되면,)
  if (step === 248) events.push({ type: 'bell', midi: 76, vel: 0.22, dur: 1.5 });
  if (step === 252) events.push({ type: 'pluck', midi: 74, vel: 0.20, dur: 1.8 });

  // Act V DAWN BLOOM (51.0s = step 272!)
  if (step === 272) {
    events.push({ type: 'dawnPad', notes: [62, 66, 69, 73, 76], dur: 8.8, vel: 0.22 });
    [74, 78, 81, 85, 86].forEach((m, i) => {
      events.push({ type: 'bell', midi: m, delay: i * 0.085, vel: 0.24 - i * 0.02, dur: 2.8 });
    });
  }
  // Gentle morning shimmer echo at Bar 18 (54.0s) and Bar 19 (57.0s)
  if (step === 288) {
    events.push({ type: 'bell', midi: 81, vel: 0.16, dur: 2.6 });
    events.push({ type: 'bell', midi: 86, delay: 0.14, vel: 0.14, dur: 2.8 });
  }
  if (step === 304) {
    events.push({ type: 'bell', midi: 78, vel: 0.15, dur: 3.0 });
    events.push({ type: 'bell', midi: 81, delay: 0.18, vel: 0.13, dur: 3.2 });
  }

  // 4. Ambient raindrop arpeggio texture (bars 1..15, pausing at comma bar 16!)
  if (bar >= 1 && bar <= 15 && subInBeat === 2 && (beatInBar === 1 || beatInBar === 3)) {
    const nIdx = (bar * 3 + beatInBar) % chord.notes.length;
    events.push({
      type: 'pluck',
      midi: chord.notes[nIdx] + 12,
      vel: 0.11,
      dur: 0.9,
    });
  }

  // Subtle soft pulse heartbeat on quarter beats during Act III-IV
  if (bar >= 8 && bar <= 15 && subInBeat === 0 && beatInBar === 2) {
    events.push({
      type: 'pulse',
      midi: chord.root,
      vel: 0.16,
      dur: 0.32,
    });
  }

  return events;
}

export class NightAudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.dryBus = null;
    this.reverbSend = null;
    this.muted = false;
    this.isPlaying = false;
    this.nextStep = 0;
    this.timelineOriginAudioTime = 0;
    this.timerId = null;
    this.activeNodes = new Set();
  }

  _ensureContext() {
    if (this.ctx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.72;

    // Gentle mastering lowpass & soft dynamics compressor
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 3;
    comp.attack.value = 0.01;
    comp.release.value = 0.25;

    this.dryBus = this.ctx.createGain();
    this.dryBus.gain.value = 0.76;

    this.reverbSend = this.ctx.createGain();
    this.reverbSend.gain.value = 0.42;

    const convolver = this.ctx.createConvolver();
    convolver.buffer = this._createReverbImpulse(2.6, 2.8);

    const reverbFilter = this.ctx.createBiquadFilter();
    reverbFilter.type = 'lowpass';
    reverbFilter.frequency.value = 2600;

    this.dryBus.connect(comp);
    this.reverbSend.connect(convolver);
    convolver.connect(reverbFilter);
    reverbFilter.connect(comp);
    comp.connect(this.master);
    this.master.connect(this.ctx.destination);
    return true;
  }

  // Deterministic stereo night-hall impulse response
  _createReverbImpulse(seconds, decay) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = this.ctx.createBuffer(2, len, rate);
    let seed = 0x51a7b3;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return (seed / 4294967296) * 2 - 1;
    };
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        const n = rand();
        lp = lp * 0.65 + n * 0.35;
        data[i] = lp * env;
      }
    }
    return buf;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.03);
    }
  }

  start(currentTimeSec) {
    if (!this._ensureContext()) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.stopAllVoices();
    this.isPlaying = true;
    const t = Math.max(0, Math.min(DURATION, currentTimeSec));
    this.timelineOriginAudioTime = this.ctx.currentTime - t;
    this.nextStep = Math.floor(t / STEP_SEC);

    // If starting midway through a bar, gently bloom the current bar's chord so seek feels warm!
    const stepFrac = t / STEP_SEC - this.nextStep;
    if (stepFrac > 0.2) {
      this.nextStep += 1;
      const bar = Math.min(BAR_CHORDS.length - 1, Math.floor(t / BAR_SEC));
      const chord = BAR_CHORDS[bar];
      this._triggerDrone(this.ctx.currentTime + 0.02, chord.root, 2.2, 0.16, bar >= 17);
      if (bar >= 17) {
        this._triggerDawnPad(this.ctx.currentTime + 0.02, [62, 66, 69, 73, 76], Math.max(1, 60 - t), 0.16);
      }
    }

    if (this.timerId) clearInterval(this.timerId);
    this._schedulerTick();
    this.timerId = setInterval(() => this._schedulerTick(), 45);
  }

  pause() {
    this.isPlaying = false;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this.stopAllVoices();
  }

  seek(newTimeSec) {
    if (this.isPlaying) {
      this.start(newTimeSec);
    }
  }

  stopAllVoices() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const voice of this.activeNodes) {
      try {
        if (voice.gain) {
          voice.gain.cancelScheduledValues(now);
          voice.gain.setValueAtTime(voice.gain.value, now);
          voice.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
        }
        if (voice.stopFn) voice.stopFn(now + 0.09);
      } catch (_) {}
    }
    this.activeNodes.clear();
  }

  _schedulerTick() {
    if (!this.isPlaying || !this.ctx) return;
    const lookahead = 0.22;
    const now = this.ctx.currentTime;

    while (this.nextStep < TOTAL_STEPS) {
      const stepTime = this.timelineOriginAudioTime + this.nextStep * STEP_SEC;
      if (stepTime > now + lookahead) break;
      if (stepTime >= now - 0.05) {
        const events = getEventsForStep(this.nextStep);
        for (const ev of events) {
          const when = Math.max(now + 0.005, stepTime + (ev.delay || 0));
          this._dispatch(ev, when);
        }
      }
      this.nextStep++;
    }
  }

  _dispatch(ev, when) {
    switch (ev.type) {
      case 'piano':
        this._triggerPiano(when, ev.midi, ev.dur, ev.vel, ev.bright);
        break;
      case 'pluck':
        this._triggerPluck(when, ev.midi, ev.dur, ev.vel);
        break;
      case 'bell':
        this._triggerBell(when, ev.midi, ev.dur, ev.vel);
        break;
      case 'drone':
        this._triggerDrone(when, ev.midi, ev.dur, ev.vel, ev.bright);
        break;
      case 'pulse':
        this._triggerPulse(when, ev.midi, ev.dur, ev.vel);
        break;
      case 'dawnPad':
        this._triggerDawnPad(when, ev.notes, ev.dur, ev.vel);
        break;
    }
  }

  _trackVoice(gainParam, stopFn, cleanupMs) {
    const rec = { gain: gainParam, stopFn };
    this.activeNodes.add(rec);
    setTimeout(() => this.activeNodes.delete(rec), cleanupMs);
  }

  // Warm felt piano: triangle + subtle 2nd harmonic sine through gentle low-pass sweep
  _triggerPiano(when, midi, dur, vel, bright) {
    const freq = midiToFreq(midi);
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, when);
    osc2.frequency.setValueAtTime(freq * 2, when);

    const g2 = this.ctx.createGain();
    g2.gain.value = bright ? 0.22 : 0.12;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(bright ? Math.min(4800, freq * 7) : Math.min(2400, freq * 4.5), when);
    filter.frequency.exponentialRampToValueAtTime(Math.max(280, freq * 1.4), when + dur);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.linearRampToValueAtTime(vel, when + 0.016);
    env.gain.exponentialRampToValueAtTime(vel * 0.35, when + Math.min(0.45, dur * 0.3));
    env.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    osc1.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(env);
    env.connect(this.dryBus);
    env.connect(this.reverbSend);

    osc1.start(when);
    osc2.start(when);
    osc1.stop(when + dur + 0.05);
    osc2.stop(when + dur + 0.05);

    this._trackVoice(env.gain, (t) => { osc1.stop(t); osc2.stop(t); }, (dur + 0.5) * 1000);
  }

  // Night raindrop marimba/kalimba pluck
  _triggerPluck(when, midi, dur, vel) {
    const freq = midiToFreq(midi);
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    osc.type = 'sine';
    overtone.type = 'sine';
    osc.frequency.setValueAtTime(freq, when);
    overtone.frequency.setValueAtTime(freq * 3.01, when);

    const otGain = this.ctx.createGain();
    otGain.gain.setValueAtTime(vel * 0.24, when);
    otGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.09);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.linearRampToValueAtTime(vel, when + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    osc.connect(env);
    overtone.connect(otGain);
    otGain.connect(env);
    env.connect(this.dryBus);
    env.connect(this.reverbSend);

    osc.start(when);
    overtone.start(when);
    osc.stop(when + dur + 0.05);
    overtone.stop(when + dur + 0.05);

    this._trackVoice(env.gain, (t) => { osc.stop(t); overtone.stop(t); }, (dur + 0.4) * 1000);
  }

  // Crystalline harmonic bell for morph snaps & dawn blossoms
  _triggerBell(when, midi, dur, vel) {
    const freq = midiToFreq(midi);
    const osc = this.ctx.createOscillator();
    const partial = this.ctx.createOscillator();
    osc.type = 'sine';
    partial.type = 'sine';
    osc.frequency.setValueAtTime(freq, when);
    partial.frequency.setValueAtTime(freq * 2.002, when);

    const pGain = this.ctx.createGain();
    pGain.gain.setValueAtTime(vel * 0.35, when);
    pGain.gain.exponentialRampToValueAtTime(0.0001, when + dur * 0.45);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.linearRampToValueAtTime(vel, when + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    osc.connect(env);
    partial.connect(pGain);
    pGain.connect(env);
    env.connect(this.dryBus);
    env.connect(this.reverbSend);

    osc.start(when);
    partial.start(when);
    osc.stop(when + dur + 0.06);
    partial.stop(when + dur + 0.06);

    this._trackVoice(env.gain, (t) => { osc.stop(t); partial.stop(t); }, (dur + 0.4) * 1000);
  }

  // Bowed low cello drone
  _triggerDrone(when, midi, dur, vel, bright) {
    const freq = midiToFreq(midi);
    const o1 = this.ctx.createOscillator();
    const o2 = this.ctx.createOscillator();
    o1.type = 'sawtooth';
    o2.type = 'triangle';
    o1.frequency.setValueAtTime(freq, when);
    o2.frequency.setValueAtTime(freq * 1.003, when);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(bright ? 360 : 210, when);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.linearRampToValueAtTime(vel, when + 0.45);
    env.gain.setValueAtTime(vel * 0.85, when + Math.max(0.5, dur - 0.55));
    env.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    o1.connect(filter);
    o2.connect(filter);
    filter.connect(env);
    env.connect(this.dryBus);
    env.connect(this.reverbSend);

    o1.start(when);
    o2.start(when);
    o1.stop(when + dur + 0.06);
    o2.stop(when + dur + 0.06);

    this._trackVoice(env.gain, (t) => { o1.stop(t); o2.stop(t); }, (dur + 0.5) * 1000);
  }

  // Soft low muffled beat pulse
  _triggerPulse(when, midi, dur, vel) {
    const freq = midiToFreq(midi);
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.4, when);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.5, when + dur);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.linearRampToValueAtTime(vel, when + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    osc.connect(env);
    env.connect(this.dryBus);

    osc.start(when);
    osc.stop(when + dur + 0.04);
    this._trackVoice(env.gain, (t) => osc.stop(t), (dur + 0.3) * 1000);
  }

  // Radiant warm morning pad at 51.0s
  _triggerDawnPad(when, notes, dur, vel) {
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, when);
    filter.frequency.exponentialRampToValueAtTime(2200, when + Math.min(3.0, dur * 0.5));
    filter.frequency.exponentialRampToValueAtTime(1100, when + dur);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.linearRampToValueAtTime(vel, when + 1.4);
    env.gain.setValueAtTime(vel * 0.85, when + Math.max(1.5, dur - 1.8));
    env.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    const oscs = [];
    for (const m of notes) {
      const f = midiToFreq(m);
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, when);
      const og = this.ctx.createGain();
      og.gain.value = 1 / notes.length;
      o.connect(og);
      og.connect(filter);
      o.start(when);
      o.stop(when + dur + 0.08);
      oscs.push(o);
    }

    filter.connect(env);
    env.connect(this.dryBus);
    env.connect(this.reverbSend);

    this._trackVoice(env.gain, (t) => oscs.forEach((o) => { try { o.stop(t); } catch (_) {} }), (dur + 0.6) * 1000);
  }
}
