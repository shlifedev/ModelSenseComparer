// Generic Causal DAG Scheduler & Tempo Engine.
// Computes sequential vs simultaneous playback EXCLUSIVELY from each event's `deps` array.
// Zero game-rule logic here.

// Step-by-step tempo curve (1x speed, in milliseconds per causal wave):
// Phase 1 (Opening, waves 0..5): crisp, deliberate one-beat-at-a-time clarity
export const OPENING_WAVE_MS = [620, 550, 485, 430, 380, 340];

// Phase 2 (Acceleration, waves 6..15): progressive rhythmic ramp-up
export const ACCEL_WAVE_MS = [305, 275, 250, 228, 208, 192, 178, 165, 154, 145];

// Phase 3 (Hyper-cascade, waves 16+): asymptotic electric rush, readable floor ~104ms
export function hyperWaveMs(waveIndex) {
  const k = Math.max(0, waveIndex - 16);
  return Math.max(104, Math.round(100 + 48 * Math.exp(-k * 0.12)));
}

export const TEMPO_SPEC = {
  openingMs: OPENING_WAVE_MS,
  accelMs: ACCEL_WAVE_MS,
  hyperFloorMs: 104,
  impactHitstopMs: 160,
  breathMs: { short: 380, medium: 640, epic: 940 },
  detonateMs: { short: 740, medium: 1150, epic: 1680 },
  epilogueMs: 780,
};

export function scheduleEventDag(events) {
  const byId = new Map();
  for (let i = 0; i < events.length; i++) {
    byId.set(events[i].id, events[i]);
  }

  // Compute topological wave depth purely from `deps`
  const waveOf = new Map();
  const visiting = new Set();

  function computeWave(id) {
    if (waveOf.has(id)) return waveOf.get(id);
    if (visiting.has(id)) {
      throw new Error(`Cycle detected in event DAG at ${id}`);
    }
    visiting.add(id);
    const ev = byId.get(id);
    let w = 0;
    if (ev && ev.deps && ev.deps.length > 0) {
      for (let i = 0; i < ev.deps.length; i++) {
        const depId = ev.deps[i];
        if (byId.has(depId)) {
          const dw = computeWave(depId) + 1;
          if (dw > w) w = dw;
        }
      }
    }
    visiting.delete(id);
    waveOf.set(id, w);
    return w;
  }

  let maxWave = 0;
  for (let i = 0; i < events.length; i++) {
    const w = computeWave(events[i].id);
    if (w > maxWave) maxWave = w;
  }

  // Group events into causal waves (events in same wave are mutually independent -> simultaneous!)
  const grouped = Array.from({ length: events.length > 0 ? maxWave + 1 : 0 }, () => []);
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    grouped[waveOf.get(ev.id)].push(ev);
  }

  // Ensure canonical seq order within each simultaneous wave
  for (let w = 0; w < grouped.length; w++) {
    grouped[w].sort((a, b) => a.seq - b.seq);
  }

  const totalEvents = events.length;
  const scaleBucket = totalEvents >= 35 ? 'epic' : totalEvents >= 15 ? 'medium' : 'short';

  const waves = [];
  const eventTiming = new Map();
  let cursorMs = 0;
  let parallelWaveCount = 0;
  let maxConcurrency = 0;
  let pitchStep = 0;

  for (let w = 0; w < grouped.length; w++) {
    const waveEvents = grouped[w];
    if (waveEvents.length === 0) continue;

    const kinds = new Set(waveEvents.map((e) => e.kind));
    let phase = 'opening';
    let durationMs = 0;

    if (kinds.has('BREATH')) {
      phase = 'breath';
      durationMs = TEMPO_SPEC.breathMs[scaleBucket];
    } else if (kinds.has('DETONATE')) {
      phase = 'detonate';
      durationMs = TEMPO_SPEC.detonateMs[scaleBucket];
    } else if (kinds.has('ROUND_CLEAR') || kinds.has('RUN_OVER')) {
      phase = 'epilogue';
      durationMs = TEMPO_SPEC.epilogueMs;
    } else {
      if (w < OPENING_WAVE_MS.length) {
        phase = 'opening';
        durationMs = OPENING_WAVE_MS[w];
      } else if (w < OPENING_WAVE_MS.length + ACCEL_WAVE_MS.length) {
        phase = 'accel';
        durationMs = ACCEL_WAVE_MS[w - OPENING_WAVE_MS.length];
      } else {
        phase = 'hyper';
        durationMs = hyperWaveMs(w);
      }

      // Micro hit-stop accent on major convergence eruptions (Fusion / Supernova)
      if (kinds.has('FUSION') || kinds.has('SUPERNOVA')) {
        durationMs += TEMPO_SPEC.impactHitstopMs;
      }
    }

    if (waveEvents.length > 1) parallelWaveCount += 1;
    if (waveEvents.length > maxConcurrency) maxConcurrency = waveEvents.length;

    const startMs = cursorMs;
    const endMs = startMs + durationMs;

    waves.push({
      waveIndex: w,
      events: waveEvents,
      startMs,
      durationMs,
      endMs,
      phase,
      pitchStep,
      isParallel: waveEvents.length > 1,
    });

    for (let i = 0; i < waveEvents.length; i++) {
      eventTiming.set(waveEvents[i].id, {
        waveIndex: w,
        startMs,
        endMs,
        durationMs,
        phase,
      });
    }

    if (phase === 'opening' || phase === 'accel' || phase === 'hyper') {
      pitchStep += 1;
    }
    cursorMs = endMs;
  }

  return {
    waves,
    eventTiming,
    totalDurationMs: cursorMs,
    waveCount: waves.length,
    parallelWaveCount,
    maxConcurrency,
    criticalPathLength: waves.length,
    scaleBucket,
  };
}

// Formal verifier helper: checks that the schedule obeys BOTH causal sequentiality and independence concurrency.
export function validateDagSchedule(events, schedule) {
  let causalViolations = 0;
  let edgeCount = 0;

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    const tEv = schedule.eventTiming.get(ev.id);
    if (!tEv) return { ok: false, causalViolations: 1, edgeCount: 0, simultaneousCount: 0 };
    for (let j = 0; j < ev.deps.length; j++) {
      edgeCount += 1;
      const tDep = schedule.eventTiming.get(ev.deps[j]);
      if (!tDep || tEv.startMs < tDep.endMs) {
        causalViolations += 1;
      }
    }
  }

  let simultaneousPairs = 0;
  for (let w = 0; w < schedule.waves.length; w++) {
    const k = schedule.waves[w].events.length;
    if (k > 1) {
      simultaneousPairs += (k * (k - 1)) / 2;
    }
  }

  return {
    ok: causalViolations === 0,
    causalViolations,
    edgeCount,
    parallelWaves: schedule.parallelWaveCount,
    maxConcurrency: schedule.maxConcurrency,
    simultaneousPairs,
  };
}
