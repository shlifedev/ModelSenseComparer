// Deterministic Playback Controller for ChainRecords.
// Drives both real-time rAF presentation AND deterministic virtual-clock verification (?verify=1).
// Supports 1x, 2x, 4x, Instant (live mid-playback switching), queued next move, and non-mutating Rewind/Replay.

import { bn, bnAdd, bnOne, bnScale, bnClone } from '../engine/bignum.js';
import { CELL_COUNT } from '../engine/catalog.js';
import { computeTurnYield } from '../engine/rules.js';
import { scheduleEventDag } from './scheduler.js';

export const SPEED_MULTIPLIERS = {
  '1x': 1,
  '2x': 2,
  '4x': 4,
  instant: Infinity,
};

export function createChainRecord(resolution, solveMs = 0) {
  const schedule = scheduleEventDag(resolution.events);
  return {
    prevState: resolution.prevState,
    nextState: resolution.nextState,
    events: resolution.events,
    summary: resolution.summary,
    schedule,
    solveMs,
  };
}

export class ChainPlayer {
  constructor(callbacks = {}) {
    this.callbacks = callbacks; // { onWave, onUpdate, onComplete, onQueueChange }
    this.speedMode = '1x';
    this.record = null;
    this.isReplay = false;
    this.isPlaying = false;
    this.isPaused = false;
    this.elapsedMs = 0;
    this.nextWaveIdx = 0;
    this.queuedCell = null;
    this.display = null;
  }

  getSpeedMultiplier() {
    return SPEED_MULTIPLIERS[this.speedMode] || 1;
  }

  setSpeed(mode) {
    if (!(mode in SPEED_MULTIPLIERS)) return;
    this.speedMode = mode;
    if (this.isPlaying && mode === 'instant') {
      this.flushInstant();
    }
  }

  queueMove(cell) {
    if (!this.isPlaying || this.isReplay) return false;
    if (this.queuedCell === cell) {
      this.queuedCell = null;
    } else {
      this.queuedCell = cell;
    }
    if (this.callbacks.onQueueChange) {
      this.callbacks.onQueueChange(this.queuedCell);
    }
    return true;
  }

  clearQueue() {
    if (this.queuedCell !== null) {
      this.queuedCell = null;
      if (this.callbacks.onQueueChange) {
        this.callbacks.onQueueChange(null);
      }
    }
  }

  _initDisplayFromState(state) {
    return {
      round: state.round,
      turnsLeft: state.turnsLeft,
      phase: state.phase,
      shards: state.shards,
      targetScore: bnClone(state.targetScore),
      roundScore: bnClone(state.roundScore),
      base: bn(20 + state.round * 5),
      mult: bnOne(),
      exp: 1.0,
      finalMult: bnOne(),
      projectedTurnScore: bn(20 + state.round * 5),
      cellHeat: new Array(CELL_COUNT).fill(0),
      cellCharges: new Array(CELL_COUNT).fill(0),
      cellChargeMax: new Array(CELL_COUNT).fill(0),
      firedEvents: 0,
      totalEvents: this.record ? this.record.events.length : 0,
      activeWaveIndex: -1,
      activeWavePhase: 'idle',
      activeWaveEvents: [],
      feed: [],
      contribByEffect: new Map(),
    };
  }

  start(record, { isReplay = false } = {}) {
    this.record = record;
    this.isReplay = isReplay;
    this.isPlaying = true;
    this.isPaused = false;
    this.elapsedMs = 0;
    this.nextWaveIdx = 0;
    if (isReplay) {
      this.queuedCell = null;
    }
    this.display = this._initDisplayFromState(record.prevState);

    if (this.speedMode === 'instant') {
      this.flushInstant();
      return;
    }
    // Fire wave 0 immediately at t = 0 so there is zero dead frame on click
    this._fireDueWaves();
    if (this.callbacks.onUpdate) {
      this.callbacks.onUpdate(this.getSnapshot());
    }
  }

  pause() {
    if (!this.isPlaying) return;
    this.isPaused = true;
  }

  resume() {
    if (!this.isPlaying) return;
    this.isPaused = false;
  }

  _applyEventToDisplay(ev) {
    const d = this.display;
    d.firedEvents += 1;

    if (ev.kind === 'IGNITE') {
      d.turnsLeft = Math.max(0, this.record.prevState.turnsLeft - 1);
    }

    const delta = ev.delta || {};
    if (delta.baseAdd && delta.baseAdd.m !== 0) {
      d.base = bnAdd(d.base, delta.baseAdd);
    }
    if (delta.multMul && delta.multMul !== 1) {
      d.mult = bnScale(d.mult, delta.multMul);
    }
    if (delta.expAdd && delta.expAdd !== 0) {
      d.exp = Math.min(9.5, Number((d.exp + delta.expAdd).toFixed(6)));
    }
    if (delta.expMul && delta.expMul !== 1) {
      d.exp = Math.min(9.5, Number((d.exp * delta.expMul).toFixed(6)));
    }
    if (delta.finalMultMul && delta.finalMultMul !== 1) {
      d.finalMult = bnScale(d.finalMult, delta.finalMultMul);
    }

    if (ev.cell !== null && ev.cell !== undefined && ev.cell >= 0) {
      if (ev.cellHeatAfter > 0) {
        d.cellHeat[ev.cell] = ev.cellHeatAfter;
      }
      if (ev.cellChargeMax > 0) {
        d.cellCharges[ev.cell] = ev.cellChargeAfter;
        d.cellChargeMax[ev.cell] = ev.cellChargeMax;
      }
    }

    d.projectedTurnScore = computeTurnYield(d.base, d.mult, d.exp, d.finalMult);

    if (ev.kind === 'DETONATE') {
      d.roundScore = bnClone(this.record.nextState.roundScore);
    }
    if (ev.kind === 'ROUND_CLEAR' || ev.kind === 'RUN_OVER') {
      d.phase = this.record.nextState.phase;
      d.shards = this.record.nextState.shards;
    }

    // Track per-effect attribution summary for fast readability
    if (ev.kind !== 'IGNITE' && ev.kind !== 'BREATH' && ev.kind !== 'DETONATE' && ev.kind !== 'ROUND_CLEAR' && ev.kind !== 'RUN_OVER') {
      const prev = d.contribByEffect.get(ev.effectId) || {
        effectId: ev.effectId,
        effectName: ev.effectName,
        category: ev.category,
        count: 0,
        multProduct: 1,
        expAdded: 0,
        expMultiplied: 1,
        baseAdded: bn(0),
        finalMult: 1,
      };
      prev.count += 1;
      if (delta.baseAdd) prev.baseAdded = bnAdd(prev.baseAdded, delta.baseAdd);
      if (delta.multMul) prev.multProduct *= delta.multMul;
      if (delta.expAdd) prev.expAdded += delta.expAdd;
      if (delta.expMul) prev.expMultiplied *= delta.expMul;
      if (delta.finalMultMul) prev.finalMult *= delta.finalMultMul;
      d.contribByEffect.set(ev.effectId, prev);
    }

    d.feed.push(ev);
    if (d.feed.length > 40) {
      d.feed.shift();
    }
  }

  _fireDueWaves(isInstantFlush = false) {
    if (!this.record) return;
    const waves = this.record.schedule.waves;
    while (this.nextWaveIdx < waves.length && this.elapsedMs >= waves[this.nextWaveIdx].startMs) {
      const wave = waves[this.nextWaveIdx++];
      this.display.activeWaveIndex = wave.waveIndex;
      this.display.activeWavePhase = wave.phase;
      this.display.activeWaveEvents = wave.events;
      for (let i = 0; i < wave.events.length; i++) {
        this._applyEventToDisplay(wave.events[i]);
      }
      if (this.callbacks.onWave) {
        this.callbacks.onWave(wave, this.getSnapshot(), { isInstantFlush });
      }
    }
  }

  _finishPlayback() {
    if (!this.isPlaying || !this.record) return;
    // Guarantee exact synchronization to engine's nextState upon completion
    const ns = this.record.nextState;
    this.display.round = ns.round;
    this.display.turnsLeft = ns.turnsLeft;
    this.display.phase = ns.phase;
    this.display.shards = ns.shards;
    this.display.roundScore = bnClone(ns.roundScore);
    this.display.targetScore = bnClone(ns.targetScore);
    this.display.base = bnClone(this.record.summary.base);
    this.display.mult = bnClone(this.record.summary.mult);
    this.display.exp = this.record.summary.exp;
    this.display.finalMult = bnClone(this.record.summary.finalMult);
    this.display.projectedTurnScore = bnClone(this.record.summary.turnYield);
    this.display.activeWavePhase = 'complete';

    this.isPlaying = false;
    this.isPaused = false;
    const queued = this.isReplay ? null : this.queuedCell;
    this.queuedCell = null;

    if (this.callbacks.onUpdate) {
      this.callbacks.onUpdate(this.getSnapshot());
    }
    if (this.callbacks.onComplete) {
      this.callbacks.onComplete(this.record, { isReplay: this.isReplay, queuedCell: queued });
    }
  }

  flushInstant() {
    if (!this.isPlaying || !this.record) return;
    this.elapsedMs = this.record.schedule.totalDurationMs;
    this._fireDueWaves(true);
    this._finishPlayback();
  }

  // Deterministic virtual clock step (used by both rAF and ?verify=1!)
  tick(dtMs) {
    if (!this.isPlaying || this.isPaused || !this.record) return false;
    const mult = this.getSpeedMultiplier();
    if (!Number.isFinite(mult)) {
      this.flushInstant();
      return true;
    }

    const safeDt = Math.max(0, Math.min(dtMs, 100)); // clamp tab-switch spikes
    this.elapsedMs += safeDt * mult;
    this._fireDueWaves(false);

    if (this.elapsedMs >= this.record.schedule.totalDurationMs) {
      this._finishPlayback();
      return true;
    }

    if (this.callbacks.onUpdate) {
      this.callbacks.onUpdate(this.getSnapshot());
    }
    return false;
  }

  // Interactive Rewind Scrubber: jump cleanly to any wave index without mutating real state
  seekToWave(record, targetWaveIdx) {
    if (!record || !record.schedule.waves.length) return null;
    this.record = record;
    this.isReplay = true;
    this.isPlaying = true;
    this.isPaused = true;
    this.queuedCell = null;

    const waves = record.schedule.waves;
    const clampedIdx = Math.max(0, Math.min(waves.length - 1, targetWaveIdx));
    this.display = this._initDisplayFromState(record.prevState);

    for (let i = 0; i <= clampedIdx; i++) {
      const wave = waves[i];
      this.display.activeWaveIndex = wave.waveIndex;
      this.display.activeWavePhase = wave.phase;
      this.display.activeWaveEvents = wave.events;
      for (let j = 0; j < wave.events.length; j++) {
        this._applyEventToDisplay(wave.events[j]);
      }
    }
    this.nextWaveIdx = clampedIdx + 1;
    this.elapsedMs = waves[clampedIdx].startMs + waves[clampedIdx].durationMs * 0.5;
    const snap = this.getSnapshot();
    if (this.callbacks.onUpdate) {
      this.callbacks.onUpdate(snap);
    }
    return snap;
  }

  stopReplayAndRestore() {
    if (!this.isReplay || !this.record) return;
    this.isPlaying = false;
    this.isPaused = false;
    this.isReplay = false;
    this.queuedCell = null;
    if (this.callbacks.onComplete) {
      this.callbacks.onComplete(this.record, { isReplay: true, queuedCell: null, aborted: true });
    }
  }

  getSnapshot() {
    const totalMs = this.record ? this.record.schedule.totalDurationMs : 0;
    const progress = totalMs > 0 ? Math.max(0, Math.min(1, this.elapsedMs / totalMs)) : 1;
    return {
      isPlaying: this.isPlaying,
      isPaused: this.isPaused,
      isReplay: this.isReplay,
      speedMode: this.speedMode,
      elapsedMs: this.elapsedMs,
      totalDurationMs: totalMs,
      progress,
      queuedCell: this.queuedCell,
      display: this.display,
      record: this.record,
    };
  }
}
