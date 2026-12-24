// Pure causal DAG Playback Scheduler & 5-Act Tempo Curve.
// Zero DOM, zero timers, zero AudioContext.
// Parallel vs sequential scheduling is derived strictly from event.deps[].

// 1x wave durations (ms) forming a deliberate -> accelerating -> crescendo curve.
// Floor of 175ms keeps parallel waves visually readable while driving a 60+ step
// chain to ~11.5–12.5 seconds total at 1x speed!
export const WAVE_TEMPO_MS = [
  940, // Wave 0  - crystal clear opening beat
  830, // Wave 1
  730, // Wave 2
  645, // Wave 3
  565, // Wave 4  - acceleration begins
  495, // Wave 5
  440, // Wave 6
  390, // Wave 7
  345, // Wave 8
  310, // Wave 9
  280, // Wave 10
  255, // Wave 11 - crescendo rush
  232, // Wave 12
  214, // Wave 13
  198, // Wave 14
  186, // Wave 15
  178, // Wave 16+
];

export const PULSE_START_MS = 380;
export const CHAIN_HOLD_MS = 1150;  // Dramatic breath-hold before detonation
export const CHAIN_BURST_MS = 1650; // Shockwave + roll-up + chord bloom
export const TIER_SHIFT_MS = 520;   // Display tier celebration pulse
export const ROUND_CLEAR_MS = 720;  // Round cleared fanfare hold

export function getWaveDurationMs(waveIndex) {
  if (waveIndex < 0) return PULSE_START_MS;
  if (waveIndex < WAVE_TEMPO_MS.length) return WAVE_TEMPO_MS[waveIndex];
  return 172;
}

export function getEventDurationMs(ev) {
  switch (ev.type) {
    case 'pulse_start':
      return PULSE_START_MS;
    case 'node_trigger':
      return getWaveDurationMs(ev.waveIndex ?? 0);
    case 'chain_hold':
      return CHAIN_HOLD_MS;
    case 'chain_burst':
      return CHAIN_BURST_MS;
    case 'tier_shift':
      return TIER_SHIFT_MS;
    case 'round_clear':
      return ROUND_CLEAR_MS;
    default:
      return 180;
  }
}

// Compute exact start/end timeline STRICTLY from event.deps[] (topological DAG).
// Any events whose deps are satisfied at the same instant receive the exact same
// startTime and run in parallel without any UI hardcoding!
export function scheduleEvents(events) {
  const byId = new Map();
  for (const ev of events) byId.set(ev.id, ev);

  const items = [];
  const itemById = new Map();
  const inDegree = new Map();
  const children = new Map();

  for (const ev of events) {
    const validDeps = (ev.deps || []).filter((id) => byId.has(id));
    inDegree.set(ev.id, validDeps.length);
    for (const d of validDeps) {
      if (!children.has(d)) children.set(d, []);
      children.get(d).push(ev.id);
    }
  }

  // Kahn's topological sweep
  const queue = [];
  for (const ev of events) {
    if (inDegree.get(ev.id) === 0) queue.push(ev.id);
  }

  let totalDurationMs = 0;
  while (queue.length > 0) {
    const id = queue.shift();
    const ev = byId.get(id);
    const deps = (ev.deps || []).filter((d) => itemById.has(d));
    let startMs = 0;
    for (const d of deps) {
      const depItem = itemById.get(d);
      if (depItem.endMs > startMs) startMs = depItem.endMs;
    }
    const durationMs = getEventDurationMs(ev);
    const endMs = startMs + durationMs;
    if (endMs > totalDurationMs) totalDurationMs = endMs;

    const item = {
      id: ev.id,
      event: ev,
      deps,
      startMs,
      endMs,
      durationMs,
    };
    items.push(item);
    itemById.set(id, item);

    const nexts = children.get(id) || [];
    for (const nid of nexts) {
      const rem = inDegree.get(nid) - 1;
      inDegree.set(nid, rem);
      if (rem === 0) queue.push(nid);
    }
  }

  // Sort deterministically by startMs then event id
  items.sort((a, b) => a.startMs - b.startMs || a.id - b.id);

  // Build wave summary for tempo sparkline visualization
  const waveMap = new Map();
  for (const it of items) {
    if (it.event.type !== 'node_trigger') continue;
    const key = it.startMs;
    if (!waveMap.has(key)) {
      waveMap.set(key, {
        startMs: it.startMs,
        endMs: it.endMs,
        durationMs: it.durationMs,
        count: 0,
        families: [],
        waveIndex: it.event.waveIndex,
      });
    }
    const w = waveMap.get(key);
    w.count += 1;
    w.families.push(it.event.family);
    if (it.endMs > w.endMs) {
      w.endMs = it.endMs;
      w.durationMs = w.endMs - w.startMs;
    }
  }

  const waves = Array.from(waveMap.values()).sort((a, b) => a.startMs - b.startMs);
  const maxConcurrent = waves.reduce((m, w) => Math.max(m, w.count), 0);

  return {
    items,
    waves,
    maxConcurrent,
    totalDurationMs,
    holdStartMs: items.find((i) => i.event.type === 'chain_hold')?.startMs ?? totalDurationMs,
    burstStartMs: items.find((i) => i.event.type === 'chain_burst')?.startMs ?? totalDurationMs,
  };
}

// Virtual-clock playback runner supporting dynamic speed changes (1, 2, 4, Infinity/'instant').
// Shared identically between real browser RAF playback and ?verify=1 headless replay!
export function createPlaybackSession(schedule, callbacks = {}, initialSpeed = 1) {
  let virtualMs = 0;
  let speed = initialSpeed;
  let finished = false;
  const started = new Set();
  const completed = new Set();

  function setSpeed(newSpeed) {
    speed = newSpeed;
  }

  function flushUpTo(targetMs) {
    // 1. Start newly reached events (in topological order)
    for (const item of schedule.items) {
      if (!started.has(item.id) && targetMs >= item.startMs) {
        started.add(item.id);
        if (callbacks.onStart) callbacks.onStart(item, targetMs);
      }
    }
    // 2. Complete newly finished events (guaranteed all deps already completed)
    for (const item of schedule.items) {
      if (!completed.has(item.id) && targetMs >= item.endMs) {
        completed.add(item.id);
        if (callbacks.onComplete) callbacks.onComplete(item, targetMs);
      }
    }
  }

  function advance(realDtMs) {
    if (finished) return true;
    if (speed === 'instant' || speed === Infinity) {
      virtualMs = schedule.totalDurationMs;
      flushUpTo(virtualMs);
      finished = true;
      if (callbacks.onFinish) callbacks.onFinish(virtualMs);
      return true;
    }
    const mult = typeof speed === 'number' && speed > 0 ? speed : 1;
    virtualMs = Math.min(schedule.totalDurationMs, virtualMs + Math.max(0, realDtMs) * mult);
    flushUpTo(virtualMs);
    if (virtualMs >= schedule.totalDurationMs) {
      finished = true;
      if (callbacks.onFinish) callbacks.onFinish(virtualMs);
      return true;
    }
    return false;
  }

  function jumpToEnd() {
    if (finished) return;
    speed = 'instant';
    advance(0);
  }

  function seekTo(targetMs) {
    const clamped = Math.max(0, Math.min(schedule.totalDurationMs, targetMs));
    virtualMs = clamped;
    started.clear();
    completed.clear();
    flushUpTo(clamped);
    finished = clamped >= schedule.totalDurationMs;
  }

  return {
    setSpeed,
    advance,
    jumpToEnd,
    seekTo,
    getSpeed: () => speed,
    getVirtualMs: () => virtualMs,
    getProgress: () => (schedule.totalDurationMs > 0 ? virtualMs / schedule.totalDurationMs : 1),
    isFinished: () => finished,
    getCompletedCount: () => completed.size,
  };
}
