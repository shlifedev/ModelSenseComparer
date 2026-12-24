// Pure WebAudio procedural synthesizer & 80 BPM beat-synced cinematic score/SFX engine.
// Zero external audio files — all waveforms, noise buffers, reverb IR, score, and SFX are generated in code.
const AudioEngine = (() => {
  const BEAT = Timeline.BEAT; // 0.75s (80 BPM)
  const BAR  = Timeline.BAR;  // 3.00s (4/4)

  function midiToFreq(m) {
    return 440.0 * Math.pow(2.0, (m - 69.0) / 12.0);
  }

  // Deterministic PRNG for procedural noise buffers and cathedral reverb impulse response
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Build complete deterministic 90-second beat-synced score & SFX event list
  function buildScoreEvents() {
    const events = [];
    const add = (time, type, params) => events.push({ time, type, ...params });

    // =========================================================================
    // 1. MUSICAL SCORE (80 BPM, 30 Bars: D minor -> Phrygian dread -> Rising resolve -> D Major/Lydian Climax -> Peaceful Resolve)
    // =========================================================================

    // --- ACT I: 고립 (Isolation, Bars 1–7, 0.0–21.0s) ---
    // Deep bowed dark cello drone on D1/D2 across bars 1-7
    for (let bar = 0; bar < 7; bar++) {
      const t0 = bar * BAR;
      add(t0, 'celloDrone', { midi: 38, dur: BAR * 1.05, gain: 0.22 }); // D2
      if (bar % 2 === 0) {
        add(t0, 'celloDrone', { midi: 26, dur: BAR * 2.0, gain: 0.18 }); // D1 sub
      }
    }
    // Sparse mournful felt-piano / chime drops in D minor
    const act1Motif = [
      [0.75, 62, 0.14], [2.25, 65, 0.12], // Bar 1: D4, F4
      [3.75, 69, 0.13], [5.25, 64, 0.11], // Bar 2: A4, E4
      [6.75, 62, 0.13], [8.25, 60, 0.11], // Bar 3: D4, C4
      [9.75, 67, 0.12], [11.25, 65, 0.10],// Bar 4: G4, F4
      [12.75, 62, 0.14],[14.25, 69, 0.13],// Bar 5: D4, A4
      [16.50, 65, 0.12],[18.00, 64, 0.12],// Bar 6-7: F4, E4
      [19.50, 62, 0.11],                  // Bar 7: D4
    ];
    for (const [t, midi, gain] of act1Motif) {
      add(t, 'piano', { midi, dur: 2.8, gain });
    }

    // --- ACT II: 불안 (Unease / Dread, Bars 8–10, 21.0–30.0s) ---
    // Ominous war-drum / timpani heartbeat on beats 1 & 3 + pulsing minor/Phrygian ostinato
    const dreadChords = [
      { t: 21.0, notes: [38, 45, 53, 58] }, // Dm(b6)
      { t: 24.0, notes: [39, 46, 53, 58] }, // Eb/D tension
      { t: 27.0, notes: [37, 45, 52, 57] }, // A/C# suspense
    ];
    for (const ch of dreadChords) {
      add(ch.t, 'stringPad', { notes: ch.notes, dur: 3.1, gain: 0.13, bright: 0.35 });
    }
    for (let b = 28; b < 40; b++) { // beats 28..39 -> 21.0..30.0s
      const t = b * BEAT;
      if (b % 2 === 0) {
        add(t, 'timpani', { midi: (b % 4 === 0) ? 38 : 39, gain: (b % 4 === 0) ? 0.30 : 0.20 });
      }
      // Subtle anxious 8th-note cello ostinato
      const ostNote = (b >= 32 && b < 36) ? 51 : 50; // Eb3 tension -> D3
      add(t, 'pluckedBass', { midi: ostNote, dur: 0.32, gain: 0.11 });
      add(t + BEAT * 0.5, 'pluckedBass', { midi: ostNote + 3, dur: 0.28, gain: 0.08 });
    }

    // --- ACT III: 결심 (Resolve, Bars 11–15, 30.0–45.0s) ---
    // Steady purposeful climbing pulse + warm resonant chime aligned with each ascending stair window!
    const resolveChords = [
      { t: 30.0, notes: [34, 46, 53, 57, 62] }, // Bbmaj7
      { t: 33.0, notes: [36, 48, 55, 60, 64] }, // C add9
      { t: 36.0, notes: [38, 50, 57, 62, 65] }, // Dm9
      { t: 39.0, notes: [34, 46, 53, 60, 65] }, // Bb add9 (inside watchroom)
      { t: 42.0, notes: [33, 45, 52, 57, 64] }, // A7sus4 (switch thrown! driving!)
    ];
    for (const ch of resolveChords) {
      add(ch.t, 'stringPad', { notes: ch.notes, dur: 3.2, gain: 0.16, bright: 0.50 });
    }
    // Climbing stair-window bell motif synced EXACTLY to visual stair windows (30.75, 33.00, 35.25, 37.50)
    const climbNotes = [
      [30.75, 62, 0.20], // D4 (Window 1)
      [33.00, 64, 0.22], // E4 (Window 2)
      [35.25, 65, 0.24], // F4 (Window 3)
      [37.50, 69, 0.26], // A4 (Window 4)
    ];
    for (const [t, midi, gain] of climbNotes) {
      add(t, 'piano', { midi, dur: 2.6, gain });
      add(t, 'bell',  { midi: midi + 12, dur: 2.2, gain: gain * 0.55 });
    }
    // Determined bass & timpani pulse climbing from 30.0s -> 45.0s
    for (let b = 40; b < 60; b++) { // 30.0..45.0s
      const t = b * BEAT;
      const barIdx = Math.floor((b - 40) / 4);
      const roots = [34, 36, 38, 34, 33];
      const root = roots[Math.min(4, barIdx)];
      add(t, 'pluckedBass', { midi: root + 12, dur: 0.45, gain: 0.15 });
      if (b % 2 === 0 || b >= 56) {
        add(t, 'timpani', { midi: root, gain: b >= 56 ? 0.34 : 0.22 });
      }
      if (b >= 56) {
        // Urgent 8th-note drive after switch throw at 42.0s!
        add(t + BEAT * 0.5, 'timpani', { midi: 33, gain: 0.22 });
      }
    }

    // --- ACT IV: 점화 (Ignition Buildup & CLIMAX! Bars 16–21, 45.0–63.0s) ---
    // Bar 16 (45.0–48.0s): Massive harmonic swell + 3 beat-synced filament surge tones -> 48.0s EXPLOSION!
    add(45.0, 'stringPad', { notes: [33, 45, 52, 57, 61, 67], dur: 3.1, gain: 0.24, bright: 0.85 }); // A7 rising!
    add(45.0, 'timpani', { midi: 33, gain: 0.32 });
    add(45.75, 'filamentSurge', { freq: 220, gain: 0.22 }); // Surge 1
    add(45.75, 'timpani', { midi: 33, gain: 0.34 });
    add(46.50, 'filamentSurge', { freq: 293.66, gain: 0.26 }); // Surge 2 (D4)
    add(46.50, 'timpani', { midi: 33, gain: 0.38 });
    add(47.25, 'filamentSurge', { freq: 440.0, gain: 0.32 }); // Surge 3 (A4 — right at ?t=47.3!)
    add(47.25, 'timpani', { midi: 33, gain: 0.42 });
    add(47.625, 'timpani', { midi: 33, gain: 0.36 });

    // t = 48.0s (Bar 17 exact downbeat): BLAZING IGNITION CLIMAX! D MAJOR ADD9!
    add(48.0, 'ignitionImpact', { gain: 0.65 });
    const climaxChords = [
      { t: 48.0, notes: [38, 45, 50, 54, 57, 64, 66] }, // Dmaj(add9) — BLAZING TRIUMPH!
      { t: 51.0, notes: [38, 50, 54, 57, 62, 66, 69] }, // D major wide pullback (Shot 07!)
      { t: 54.0, notes: [37, 45, 52, 57, 61, 64, 69] }, // A/C# (beam sweeps past camera!)
      { t: 57.0, notes: [35, 47, 54, 57, 62, 66] },     // Bm7
      { t: 60.0, notes: [31, 43, 50, 54, 59, 62, 66] }, // Gmaj7 (second grand beam sweep!)
    ];
    for (const ch of climaxChords) {
      add(ch.t, 'brassPad', { notes: ch.notes, dur: 3.35, gain: 0.24, bright: 1.0 });
      add(ch.t, 'celloDrone', { midi: ch.notes[0], dur: 3.2, gain: 0.26 });
    }
    // Soaring radiant Fresnel crystalline bell & heroic melody across Bars 17–21 (48..63s)
    const heroMelody = [
      [48.00, 74, 0.24], [48.75, 78, 0.20], [49.50, 81, 0.22], [50.25, 76, 0.18], // D5 F#5 A5 E5
      [51.00, 74, 0.26], [52.50, 78, 0.24], [53.25, 81, 0.22],
      [54.00, 76, 0.26], [55.50, 73, 0.22], [56.25, 76, 0.20],
      [57.00, 74, 0.24], [58.50, 71, 0.22], [59.25, 74, 0.20],
      [60.00, 78, 0.26], [61.50, 76, 0.22], [62.25, 74, 0.20],
    ];
    for (const [t, midi, gain] of heroMelody) {
      add(t, 'bell',  { midi, dur: 2.8, gain });
      add(t, 'piano', { midi: midi - 12, dur: 2.6, gain: gain * 0.9 });
    }
    // Driving triumphant cinematic percussion bars 17-21
    for (let b = 64; b < 84; b++) { // 48.0..63.0s
      const t = b * BEAT;
      if (b % 4 === 0) add(t, 'timpani', { midi: 38, gain: 0.36 });
      else if (b % 4 === 2) add(t, 'timpani', { midi: 33, gain: 0.24 });
      add(t, 'pluckedBass', { midi: 50, dur: 0.42, gain: 0.13 });
    }

    // --- ACT V: 응답 (Response & Resolution, Bars 22–30, 63.0–90.0s) ---
    // Bars 22–24 (63–72s): Expectant open sea shimmer -> t=66.0s Beam discovers the ship!
    add(63.0, 'stringPad', { notes: [31, 43, 50, 54, 59], dur: 3.2, gain: 0.17, bright: 0.60 }); // Gmaj7
    add(66.0, 'brassPad',  { notes: [33, 45, 52, 57, 62, 66], dur: 3.4, gain: 0.22, bright: 0.85 }); // A13sus4 -> DISCOVERY!
    add(66.0, 'bell',      { midi: 78, dur: 3.4, gain: 0.26 }); // F#5 discovery chime
    add(66.0, 'timpani',   { midi: 33, gain: 0.28 });
    add(69.0, 'stringPad', { notes: [35, 47, 54, 59, 62], dur: 3.2, gain: 0.18, bright: 0.62 }); // Bm7

    // Bars 25–27 (72–81s): THE SIGNAL RESPONSE! Aldis lamp flashes at 73.5, 75.0, 76.5 + Deep Distant Foghorn!
    add(72.0, 'stringPad', { notes: [31, 43, 50, 57, 62], dur: 3.2, gain: 0.17, bright: 0.65 }); // G add9
    add(75.0, 'stringPad', { notes: [33, 45, 52, 57, 64], dur: 3.2, gain: 0.19, bright: 0.72 }); // A add9
    add(78.0, 'brassPad',  { notes: [38, 45, 50, 54, 57, 62, 66], dur: 3.4, gain: 0.22, bright: 0.85 }); // D Major warm reunion!

    // Signal lamp answering pings synced strictly to SIGNAL_PULSES!
    add(73.50, 'signalChime', { midi: 81, dur: 1.6, gain: 0.28 }); // A5 (Pulse 1)
    add(75.00, 'signalChime', { midi: 81, dur: 1.6, gain: 0.28 }); // A5 (Pulse 2)
    add(76.50, 'signalChime', { midi: 86, dur: 3.2, gain: 0.34 }); // D6 (Pulse 3 - emphatic long answer!)
    add(76.50, 'foghorn',     { dur: 3.8, gain: 0.34 });           // Deep distant ship foghorn answering across the sea!

    // Bars 28–30 (81–90s): Grand wide peaceful resolution, opening motif transformed from D minor -> D major!
    add(81.0, 'stringPad', { notes: [31, 43, 50, 54, 59, 62], dur: 3.2, gain: 0.18, bright: 0.68 }); // Gmaj7
    add(84.0, 'stringPad', { notes: [33, 45, 52, 57, 61, 64], dur: 3.2, gain: 0.17, bright: 0.66 }); // A6
    add(87.0, 'stringPad', { notes: [38, 45, 50, 54, 57, 64], dur: 3.6, gain: 0.16, bright: 0.58 }); // Final Dmaj9
    add(83.25, 'signalChime', { midi: 81, dur: 1.8, gain: 0.16 }); // Distant farewell blink 1
    add(86.25, 'signalChime', { midi: 86, dur: 2.2, gain: 0.14 }); // Distant farewell blink 2
    // Transformed opening piano motif in radiant major
    add(81.75, 'piano', { midi: 62, dur: 3.2, gain: 0.16 }); // D4
    add(83.25, 'piano', { midi: 66, dur: 3.2, gain: 0.15 }); // F#4 (major!)
    add(84.75, 'piano', { midi: 69, dur: 3.2, gain: 0.16 }); // A4
    add(86.25, 'piano', { midi: 76, dur: 3.4, gain: 0.14 }); // E5
    add(87.00, 'piano', { midi: 74, dur: 3.8, gain: 0.15 }); // D5 (home)

    // =========================================================================
    // 2. BEAT-SYNCED PROCEDURAL SFX EVENTS
    // =========================================================================
    // Thunder rumbles delayed realistically 0.35-0.65s after each lightning bolt
    for (const ev of Timeline.LIGHTNING_EVENTS) {
      add(ev.time + 0.02, 'lightningCrack', { gain: 0.22 * ev.intensity });
      add(ev.time + 0.38, 'thunder', { gain: 0.42 * ev.intensity, dur: 3.2 + ev.intensity * 1.4 });
    }
    // Master brass knife-switch metallic clunk + electric arc crackle at 42.0s!
    add(42.00, 'switchClunk', { gain: 0.55 });
    add(42.04, 'electricArc', { dur: 1.8, gain: 0.36 });
    // Sweeping golden beam acoustic air-shimmer passes (54s, 60s, 66s, 78s, 84s)
    for (const bt of [54.0, 60.0, 66.0, 78.0, 84.0]) {
      add(bt - 0.5, 'beamWhoosh', { dur: 1.4, gain: bt < 62 ? 0.22 : 0.14 });
    }

    events.sort((a, b) => a.time - b.time);
    return events;
  }

  function create() {
    const events = buildScoreEvents();
    let ctx = null;
    let masterGain = null;
    let reverbSend = null;
    let eventBus = null;
    let muted = false;
    let initialized = false;

    // Continuous ambient nodes
    let surfGain = null, surfFilter = null;
    let rainGain = null, rainFilter = null;
    let windGain = null, windFilter = null;
    let gearGain = null, gearOsc = null;
    let arcGain = null, arcOsc1 = null, arcOsc2 = null;

    let noiseBufWhite = null;
    let noiseBufBrown = null;

    let lastScheduledT = -1;
    let isPlayingAudio = false;

    function createNoiseBuffers(audioCtx) {
      const sr = audioCtx.sampleRate;
      const len = sr * 4;
      const rand = mulberry32(421973);

      // Stereo white/pink rain noise
      const wBuf = audioCtx.createBuffer(2, len, sr);
      // Stereo brown surf/thunder noise
      const bBuf = audioCtx.createBuffer(2, len, sr);

      for (let ch = 0; ch < 2; ch++) {
        const wd = wBuf.getChannelData(ch);
        const bd = bBuf.getChannelData(ch);
        let b0 = 0, b1 = 0, b2 = 0, brown = 0;
        for (let i = 0; i < len; i++) {
          const w = rand() * 2 - 1;
          // Pinkish filtering for natural rain hiss
          b0 = 0.997 * b0 + w * 0.029;
          b1 = 0.985 * b1 + w * 0.032;
          b2 = 0.950 * b2 + w * 0.048;
          wd[i] = Math3D.clamp((b0 + b1 + b2 + w * 0.18) * 1.4, -1, 1);

          // Smooth brown noise for ocean surf & thunder body
          brown = (brown + 0.03 * w) / 1.03;
          bd[i] = Math3D.clamp(brown * 4.2, -1, 1);
        }
      }
      noiseBufWhite = wBuf;
      noiseBufBrown = bBuf;
    }

    function createReverbIR(audioCtx) {
      const sr = audioCtx.sampleRate;
      const dur = 2.6;
      const len = Math.floor(sr * dur);
      const ir = audioCtx.createBuffer(2, len, sr);
      const rand = mulberry32(99123);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          const env = Math.pow(1.0 - i / len, 2.4) * (1.0 - Math.exp(-i / (sr * 0.015)));
          d[i] = (rand() * 2 - 1) * env * 0.45;
        }
      }
      return ir;
    }

    function ensureInit() {
      if (initialized) {
        if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
        return true;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      try {
        ctx = new AudioCtx();
        createNoiseBuffers(ctx);

        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 18;
        comp.ratio.value = 4.5;
        comp.attack.value = 0.008;
        comp.release.value = 0.22;

        masterGain = ctx.createGain();
        masterGain.gain.value = muted ? 0.0 : 0.85;
        masterGain.connect(comp);
        comp.connect(ctx.destination);

        // Cathedral / coastal sea-cavern reverb bus
        const conv = ctx.createConvolver();
        conv.buffer = createReverbIR(ctx);
        const revLP = ctx.createBiquadFilter();
        revLP.type = 'lowpass';
        revLP.frequency.value = 2800;
        reverbSend = ctx.createGain();
        reverbSend.gain.value = 0.46;
        reverbSend.connect(conv);
        conv.connect(revLP);
        revLP.connect(masterGain);

        eventBus = ctx.createGain();
        eventBus.gain.value = 1.0;
        eventBus.connect(masterGain);

        // Continuous looping storm ambience layers
        // 1. Ocean Surf
        const surfSrc = ctx.createBufferSource();
        surfSrc.buffer = noiseBufBrown;
        surfSrc.loop = true;
        surfFilter = ctx.createBiquadFilter();
        surfFilter.type = 'lowpass';
        surfFilter.frequency.value = 340;
        surfFilter.Q.value = 0.8;
        surfGain = ctx.createGain();
        surfGain.gain.value = 0.0;
        surfSrc.connect(surfFilter);
        surfFilter.connect(surfGain);
        surfGain.connect(masterGain);
        surfSrc.start();

        // 2. Storm Rain
        const rainSrc = ctx.createBufferSource();
        rainSrc.buffer = noiseBufWhite;
        rainSrc.loop = true;
        rainFilter = ctx.createBiquadFilter();
        rainFilter.type = 'bandpass';
        rainFilter.frequency.value = 1800;
        rainFilter.Q.value = 0.65;
        rainGain = ctx.createGain();
        rainGain.gain.value = 0.0;
        rainSrc.connect(rainFilter);
        rainFilter.connect(rainGain);
        rainGain.connect(masterGain);
        rainSrc.start();

        // 3. Howling Coastal Wind
        const windSrc = ctx.createBufferSource();
        windSrc.buffer = noiseBufWhite;
        windSrc.loop = true;
        windFilter = ctx.createBiquadFilter();
        windFilter.type = 'bandpass';
        windFilter.frequency.value = 420;
        windFilter.Q.value = 6.5;
        windGain = ctx.createGain();
        windGain.gain.value = 0.0;
        windSrc.connect(windFilter);
        windFilter.connect(windGain);
        windGain.connect(reverbSend);
        windGain.connect(masterGain);
        windSrc.start();

        // 4. Mechanical Brass Clockwork Gear Whirr (active t >= 42s)
        gearOsc = ctx.createOscillator();
        gearOsc.type = 'sawtooth';
        gearOsc.frequency.value = 52;
        const gearBP = ctx.createBiquadFilter();
        gearBP.type = 'bandpass';
        gearBP.frequency.value = 280;
        gearBP.Q.value = 3.0;
        gearGain = ctx.createGain();
        gearGain.gain.value = 0.0;
        gearOsc.connect(gearBP);
        gearBP.connect(gearGain);
        gearGain.connect(masterGain);
        gearOsc.start();

        // 5. Electric Carbon-Arc Hum (120Hz + 240Hz, swells 45..48s+)
        arcOsc1 = ctx.createOscillator();
        arcOsc1.type = 'triangle';
        arcOsc1.frequency.value = 120;
        arcOsc2 = ctx.createOscillator();
        arcOsc2.type = 'sawtooth';
        arcOsc2.frequency.value = 240;
        const arcLP = ctx.createBiquadFilter();
        arcLP.type = 'lowpass';
        arcLP.frequency.value = 560;
        arcGain = ctx.createGain();
        arcGain.gain.value = 0.0;
        arcOsc1.connect(arcLP);
        arcOsc2.connect(arcLP);
        arcLP.connect(arcGain);
        arcGain.connect(masterGain);
        arcOsc1.start();
        arcOsc2.start();

        initialized = true;
        return true;
      } catch (_) {
        return false;
      }
    }

    function resetEventBus() {
      if (!initialized || !ctx) return;
      const now = ctx.currentTime;
      const oldBus = eventBus;
      if (oldBus) {
        oldBus.gain.cancelScheduledValues(now);
        oldBus.gain.setTargetAtTime(0.0, now, 0.03);
        setTimeout(() => { try { oldBus.disconnect(); } catch (_) {} }, 250);
      }
      eventBus = ctx.createGain();
      eventBus.gain.value = 1.0;
      eventBus.connect(masterGain);
    }

    // Trigger individual synthesized musical or SFX voice at exact AudioContext timestamp when
    function triggerEvent(ev, when, rate) {
      const dur = Math.max(0.06, (ev.dur || 1.0) / Math.max(0.25, rate));
      const bus = eventBus;

      if (ev.type === 'celloDrone') {
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        osc1.type = 'sawtooth';
        osc2.type = 'triangle';
        const f = midiToFreq(ev.midi);
        osc1.frequency.setValueAtTime(f, when);
        osc2.frequency.setValueAtTime(f * 1.003, when);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(f * 3.8, when);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(ev.gain, when + Math.min(0.65, dur * 0.25));
        g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
        osc1.connect(lp); osc2.connect(lp); lp.connect(g);
        g.connect(bus); g.connect(reverbSend);
        osc1.start(when); osc2.start(when);
        osc1.stop(when + dur + 0.05); osc2.stop(when + dur + 0.05);

      } else if (ev.type === 'piano') {
        // Warm melancholic felt-piano tone (fundamental + soft 2nd harmonic with fast woody attack)
        const f = midiToFreq(ev.midi);
        const o1 = ctx.createOscillator();
        const o2 = ctx.createOscillator();
        o1.type = 'triangle';
        o2.type = 'sine';
        o1.frequency.setValueAtTime(f, when);
        o2.frequency.setValueAtTime(f * 2.0, when);
        const g2 = ctx.createGain();
        g2.gain.value = 0.22;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(f * 5.0, when);
        lp.frequency.exponentialRampToValueAtTime(Math.max(240, f * 1.4), when + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(ev.gain, when + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
        o1.connect(lp); o2.connect(g2); g2.connect(lp);
        lp.connect(g); g.connect(bus); g.connect(reverbSend);
        o1.start(when); o2.start(when);
        o1.stop(when + dur + 0.05); o2.stop(when + dur + 0.05);

      } else if (ev.type === 'bell' || ev.type === 'signalChime') {
        // Crystalline FM harmonic glass/lighthouse bell or Aldis signal ping
        const f = midiToFreq(ev.midi);
        const car = ctx.createOscillator();
        const mod = ctx.createOscillator();
        const modG = ctx.createGain();
        car.type = 'sine';
        mod.type = 'sine';
        car.frequency.setValueAtTime(f, when);
        mod.frequency.setValueAtTime(f * (ev.type === 'signalChime' ? 2.0 : 2.756), when);
        modG.gain.setValueAtTime(f * (ev.type === 'signalChime' ? 0.55 : 0.9), when);
        modG.gain.exponentialRampToValueAtTime(1.0, when + dur * 0.45);
        mod.connect(modG);
        modG.connect(car.frequency);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(ev.gain, when + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
        car.connect(g); g.connect(bus); g.connect(reverbSend);
        car.start(when); mod.start(when);
        car.stop(when + dur + 0.05); mod.stop(when + dur + 0.05);

      } else if (ev.type === 'stringPad' || ev.type === 'brassPad') {
        const isBrass = ev.type === 'brassPad';
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        const startCut = isBrass ? 420 : 320;
        const peakCut  = isBrass ? (2600 * (ev.bright || 1)) : (1500 * (ev.bright || 0.6));
        lp.frequency.setValueAtTime(startCut, when);
        lp.frequency.exponentialRampToValueAtTime(Math.max(400, peakCut), when + Math.min(0.85, dur * 0.35));
        lp.frequency.exponentialRampToValueAtTime(520, when + dur);
        lp.Q.value = isBrass ? 1.4 : 0.7;

        const g = ctx.createGain();
        const perNote = ev.gain / Math.max(2, ev.notes.length * 0.65);
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(perNote, when + Math.min(0.45, dur * 0.22));
        g.gain.setValueAtTime(perNote * 0.85, when + dur * 0.72);
        g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
        lp.connect(g); g.connect(bus); g.connect(reverbSend);

        for (let i = 0; i < ev.notes.length; i++) {
          const f = midiToFreq(ev.notes[i]);
          for (const det of [-0.0035, 0.0035]) {
            const o = ctx.createOscillator();
            o.type = isBrass ? 'sawtooth' : 'sawtooth';
            o.frequency.setValueAtTime(f * (1 + det), when);
            o.connect(lp);
            o.start(when);
            o.stop(when + dur + 0.06);
          }
        }

      } else if (ev.type === 'pluckedBass') {
        const f = midiToFreq(ev.midi);
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(f, when);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(f * 6.0, when);
        lp.frequency.exponentialRampToValueAtTime(f * 1.5, when + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(ev.gain, when + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
        o.connect(lp); lp.connect(g); g.connect(bus);
        o.start(when); o.stop(when + dur + 0.03);

      } else if (ev.type === 'timpani') {
        const f = midiToFreq(ev.midi);
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(f * 1.38, when);
        o.frequency.exponentialRampToValueAtTime(f, when + 0.09);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(ev.gain, when + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, when + 0.72);
        o.connect(g); g.connect(bus); g.connect(reverbSend);
        o.start(when); o.stop(when + 0.78);

      } else if (ev.type === 'filamentSurge') {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(ev.freq * 0.88, when);
        o.frequency.exponentialRampToValueAtTime(ev.freq * 1.15, when + 0.45);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(ev.freq * 2.2, when);
        bp.Q.value = 3.5;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(ev.gain, when + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0001, when + 0.55);
        o.connect(bp); bp.connect(g); g.connect(bus); g.connect(reverbSend);
        o.start(when); o.stop(when + 0.6);

      } else if (ev.type === 'ignitionImpact') {
        // Massive cinematic sub-boom + soaring filtered white-noise flash
        const sub = ctx.createOscillator();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(110, when);
        sub.frequency.exponentialRampToValueAtTime(36.7, when + 0.65);
        const sg = ctx.createGain();
        sg.gain.setValueAtTime(0.0001, when);
        sg.gain.linearRampToValueAtTime(ev.gain, when + 0.015);
        sg.gain.exponentialRampToValueAtTime(0.0001, when + 2.4);
        sub.connect(sg); sg.connect(bus); sg.connect(reverbSend);
        sub.start(when); sub.stop(when + 2.5);

        const ns = ctx.createBufferSource();
        ns.buffer = noiseBufWhite;
        const lp = ctx.createBiquadFilter();
        lp.type = 'bandpass';
        lp.frequency.setValueAtTime(3200, when);
        lp.frequency.exponentialRampToValueAtTime(380, when + 1.8);
        lp.Q.value = 0.9;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, when);
        ng.gain.linearRampToValueAtTime(ev.gain * 0.48, when + 0.03);
        ng.gain.exponentialRampToValueAtTime(0.0001, when + 1.9);
        ns.connect(lp); lp.connect(ng); ng.connect(bus); ng.connect(reverbSend);
        ns.start(when); ns.stop(when + 2.0);

      } else if (ev.type === 'foghorn') {
        // Majestic distant deep ship foghorn (layered A1 + E2 brassy horn filtered by ocean distance!)
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(480, when);
        lp.frequency.linearRampToValueAtTime(640, when + 0.8);
        lp.frequency.linearRampToValueAtTime(360, when + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(ev.gain, when + 0.55);
        g.gain.setValueAtTime(ev.gain * 0.9, when + dur * 0.68);
        g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
        lp.connect(g); g.connect(bus); g.connect(reverbSend);
        for (const f of [55.0, 55.4, 82.4, 110.0]) {
          const o = ctx.createOscillator();
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(f, when);
          o.connect(lp);
          o.start(when);
          o.stop(when + dur + 0.08);
        }

      } else if (ev.type === 'lightningCrack') {
        const ns = ctx.createBufferSource();
        ns.buffer = noiseBufWhite;
        const hp = ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.setValueAtTime(2200, when);
        hp.Q.value = 0.8;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(ev.gain, when + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, when + 0.22);
        ns.connect(hp); hp.connect(g); g.connect(bus); g.connect(reverbSend);
        ns.start(when); ns.stop(when + 0.25);

      } else if (ev.type === 'thunder') {
        const ns = ctx.createBufferSource();
        ns.buffer = noiseBufBrown;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(220, when);
        lp.frequency.exponentialRampToValueAtTime(55, when + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(ev.gain, when + 0.08);
        g.gain.exponentialRampToValueAtTime(ev.gain * 0.45, when + dur * 0.35);
        g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
        ns.connect(lp); lp.connect(g); g.connect(bus); g.connect(reverbSend);
        ns.start(when); ns.stop(when + dur + 0.08);

      } else if (ev.type === 'switchClunk') {
        // Heavy cast-iron / brass knife-switch metallic slam!
        const ns = ctx.createBufferSource();
        ns.buffer = noiseBufWhite;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(980, when);
        bp.Q.value = 4.2;
        const g = ctx.createGain();
        g.gain.setValueAtTime(ev.gain, when);
        g.gain.exponentialRampToValueAtTime(0.0001, when + 0.14);
        ns.connect(bp); bp.connect(g); g.connect(bus);
        ns.start(when); ns.stop(when + 0.16);

        const thud = ctx.createOscillator();
        thud.type = 'triangle';
        thud.frequency.setValueAtTime(165, when);
        thud.frequency.exponentialRampToValueAtTime(48, when + 0.12);
        const tg = ctx.createGain();
        tg.gain.setValueAtTime(ev.gain * 0.9, when);
        tg.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
        thud.connect(tg); tg.connect(bus);
        thud.start(when); thud.stop(when + 0.18);

      } else if (ev.type === 'electricArc') {
        const ns = ctx.createBufferSource();
        ns.buffer = noiseBufWhite;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(3400, when);
        bp.Q.value = 2.8;
        const g = ctx.createGain();
        g.gain.setValueAtTime(ev.gain, when);
        g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
        ns.connect(bp); bp.connect(g); g.connect(bus);
        ns.start(when); ns.stop(when + dur + 0.05);

      } else if (ev.type === 'beamWhoosh') {
        const ns = ctx.createBufferSource();
        ns.buffer = noiseBufWhite;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(260, when);
        bp.frequency.exponentialRampToValueAtTime(880, when + dur * 0.5);
        bp.frequency.exponentialRampToValueAtTime(220, when + dur);
        bp.Q.value = 2.6;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(ev.gain, when + dur * 0.45);
        g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
        ns.connect(bp); bp.connect(g); g.connect(bus); g.connect(reverbSend);
        ns.start(when); ns.stop(when + dur + 0.05);
      }
    }

    function update(t, playing, playbackRate, frameState) {
      if (!initialized || !ctx) return;

      const now = ctx.currentTime;
      const rate = Math3D.clamp(playbackRate || 1.0, 0.25, 2.0);

      if (!playing) {
        if (isPlayingAudio) {
          isPlayingAudio = false;
          resetEventBus();
        }
        // Smoothly silence continuous ambiences while paused
        surfGain.gain.setTargetAtTime(0.0, now, 0.06);
        rainGain.gain.setTargetAtTime(0.0, now, 0.06);
        windGain.gain.setTargetAtTime(0.0, now, 0.06);
        gearGain.gain.setTargetAtTime(0.0, now, 0.06);
        arcGain.gain.setTargetAtTime(0.0, now, 0.06);
        return;
      }

      if (!isPlayingAudio) {
        isPlayingAudio = true;
        lastScheduledT = t - 0.02;
      }

      // Detect seek jump (forward or backward) -> clean flush & resync!
      if (t < lastScheduledT - 0.15 || t > lastScheduledT + 0.65) {
        resetEventBus();
        lastScheduledT = t - 0.02;
      }

      // Modulate continuous ambient storm & mechanical layers purely from frameState(t)
      const interior = frameState.camera.shot.interior;
      const fade = frameState.camera.fade;
      const storm = frameState.storm;
      const rain = frameState.rainIntensity;
      const waveBreath = 0.72 + 0.28 * Math.sin(t * 0.68);

      // Ocean surf
      const surfVol = (interior ? 0.11 : 0.34) * storm * waveBreath * fade;
      surfGain.gain.setTargetAtTime(surfVol, now, 0.08);
      surfFilter.frequency.setTargetAtTime(interior ? 190 : (280 + 240 * waveBreath), now, 0.08);

      // Storm rain (crisp glass tapping inside lantern room, roaring sheet outside)
      const rainVol = (interior ? 0.09 : 0.18) * rain * fade;
      rainGain.gain.setTargetAtTime(rainVol, now, 0.08);
      rainFilter.frequency.setTargetAtTime(interior ? 2450 : 1700, now, 0.08);
      rainFilter.Q.setTargetAtTime(interior ? 2.2 : 0.65, now, 0.08);

      // Coastal wind howling (strongest during Isolation/Unease)
      const windEnv = (1.0 - 0.6 * Math3D.smoothstep(52.0, 86.0, t)) * (interior ? 0.35 : 1.0);
      windGain.gain.setTargetAtTime(0.11 * windEnv * fade, now, 0.10);
      windFilter.frequency.setTargetAtTime(340 + 180 * (0.5 + 0.5 * Math.sin(t * 0.41 + 0.9)), now, 0.10);

      // Mechanical brass gear whirr (active after t=42.0s)
      const gearSpeed = Math3D.smoothstep(42.05, 48.0, t);
      const gearVol = gearSpeed * (interior ? 0.14 : 0.015) * fade;
      gearGain.gain.setTargetAtTime(gearVol, now, 0.08);
      gearOsc.frequency.setTargetAtTime((42 + 26 * gearSpeed) * rate, now, 0.08);

      // Electric carbon-arc warm hum (swells at pre-ignition 45..48s, settles softly)
      const arcLevel = frameState.lighthouse.filamentHeat * (interior ? 0.12 : 0.025) * fade;
      arcGain.gain.setTargetAtTime(arcLevel, now, 0.08);

      // Lookahead event scheduler
      const horizonT = Math.min(Timeline.DURATION, t + 0.18 * rate);
      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        if (ev.time <= lastScheduledT) continue;
        if (ev.time > horizonT) break;
        const dt = Math.max(0.0, (ev.time - t) / rate);
        triggerEvent(ev, now + dt, rate);
      }
      lastScheduledT = horizonT;
    }

    function onSeek(t) {
      resetEventBus();
      lastScheduledT = t - 0.02;
    }

    function setMuted(m) {
      muted = !!m;
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(muted ? 0.0 : 0.85, ctx.currentTime, 0.03);
      }
    }

    return {
      unlock: ensureInit,
      update,
      onSeek,
      setMuted,
      isMuted: () => muted,
      getEventCount: () => events.length,
    };
  }

  return { create };
})();
