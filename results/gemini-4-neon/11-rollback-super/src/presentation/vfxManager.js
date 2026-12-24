// Rollback-Proof VFX Lifecycle Manager.
//
// Policy — Canonical VFX Anchors + 6-Frame Graceful Dissolve + Late Catch-Up Blend:
//   - Every VFX instance is keyed by its deterministic simulation eventId.
//   - Surviving effects on rollback continue smoothly without restarting or flickering.
//   - Cancelled (mispredicted) effects transition to `DISSOLVING` and ease out over 6 frames (~100ms)
//     (cubic opacity fade + gentle contraction) so they NEVER stay orphaned AND NEVER snap-vanish abruptly!
//   - Late-discovered effects (on rollback) initialize with a smooth catch-up age blend so
//     their opening impact flash still reads crisply while converging to real simulation time.

import { createPRNG } from '../core/prng.js';

const DISSOLVE_FRAMES = 6;

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function buildSparks(id, count, speedScale) {
  const rng = createPRNG(hashStr(id));
  const list = [];
  for (let i = 0; i < count; i++) {
    const angle = rng.nextFloat() * Math.PI * 2;
    const speed = (2.2 + rng.nextFloat() * 6.5) * speedScale;
    const len = 8 + rng.nextFloat() * 18;
    const width = 1.5 + rng.nextFloat() * 2.5;
    list.push({ angle, speed, len, width });
  }
  return list;
}

export class VFXManager {
  constructor(options = {}) {
    this.clientId = options.clientId ?? 0;
    this.onLog = options.onLog || null;
    this.reset();
  }

  reset() {
    this.effects = new Map(); // eventId -> effect object
    this.predictedCount = 0;
    this.confirmedCount = 0;
    this.dissolvedCount = 0;
    this.dedupedCount = 0;
    this.lateDiscoveryCount = 0;
    this.phantomLeaks = 0;
  }

  emitLog(frame, type, eventId, status, detail = '') {
    if (this.onLog) {
      this.onLog({
        clientId: this.clientId,
        frame,
        category: 'VFX',
        type,
        eventId,
        status,
        detail,
      });
    }
  }

  spawnEffect(ev, discoveryLag = 0) {
    const count =
      ev.type === 'spark_super' || ev.type === 'ko_burst'
        ? 18
        : ev.type === 'spark_heavy' || ev.type === 'super_flash_ring'
          ? 14
          : 10;
    const speedScale = ev.intensity || 1.0;
    const duration = ev.duration || 16;

    // Catch-up blend: late-discovered VFX starts slightly ahead instead of skipping or freezing
    const initialAge = discoveryLag > 0 ? Math.min(duration * 0.35, discoveryLag * 0.45) : 0;

    const ef = {
      id: ev.eventId,
      frame: ev.frame,
      type: ev.type,
      actor: ev.actor,
      x: ev.x ?? 480,
      y: ev.y ?? 64,
      facing: ev.facing ?? 1,
      charId: ev.charId || 'kaze',
      intensity: speedScale,
      duration,
      state: 'PREDICTED', // 'PREDICTED' | 'CONFIRMED' | 'DISSOLVING'
      visualAge: initialAge,
      discoveryLag,
      dissolveAge: 0,
      dissolveDuration: DISSOLVE_FRAMES,
      sparks: buildSparks(ev.eventId, count, speedScale),
    };
    this.effects.set(ev.eventId, ef);
    this.predictedCount++;
    if (discoveryLag > 0) this.lateDiscoveryCount++;
    this.emitLog(
      ev.frame,
      ev.type,
      ev.eventId,
      'PREDICTED',
      discoveryLag > 0 ? `late catch-up Δ${discoveryLag}f` : 'spawned'
    );
    return ef;
  }

  onEventsPredicted({ events }) {
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (ev.category !== 'vfx') continue;
      const existing = this.effects.get(ev.eventId);
      if (!existing) {
        this.spawnEffect(ev, 0);
      } else if (existing.state === 'DISSOLVING') {
        existing.state = 'PREDICTED';
        existing.dissolveAge = 0;
        this.dedupedCount++;
      }
    }
  }

  onRollback({ fromFrame, toFrame, events }) {
    const newVfx = [];
    const newSet = new Set();
    for (let i = 0; i < events.length; i++) {
      if (events[i].category === 'vfx') {
        newVfx.push(events[i]);
        newSet.add(events[i].eventId);
      }
    }

    // Reconcile existing unconfirmed VFX in rollback range
    for (const ef of this.effects.values()) {
      if (ef.state === 'CONFIRMED') continue;
      if (ef.frame < fromFrame || ef.frame >= toFrame) continue;

      if (newSet.has(ef.id)) {
        if (ef.state === 'DISSOLVING') {
          ef.state = 'PREDICTED';
          ef.dissolveAge = 0;
        }
        this.dedupedCount++;
      } else if (ef.state !== 'DISSOLVING') {
        // Transition to graceful 6-frame dissolve (no lingering phantom, no 1-frame snap pop!)
        ef.state = 'DISSOLVING';
        ef.dissolveAge = 0;
        this.dissolvedCount++;
        this.emitLog(ef.frame, ef.type, ef.id, 'CANCELLED', `${DISSOLVE_FRAMES}f graceful dissolve`);
      }
    }

    // Spawn newly discovered VFX from rollback timeline
    for (let i = 0; i < newVfx.length; i++) {
      const ev = newVfx[i];
      if (!this.effects.has(ev.eventId)) {
        this.spawnEffect(ev, Math.max(0, toFrame - ev.frame));
      }
    }
  }

  onFrameConfirmed({ frame, events }) {
    const confirmedSet = new Set();
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (ev.category !== 'vfx') continue;
      confirmedSet.add(ev.eventId);

      let ef = this.effects.get(ev.eventId);
      if (!ef) {
        ef = this.spawnEffect(ev, 0);
      }
      ef.state = 'CONFIRMED';
      ef.dissolveAge = 0;
      this.confirmedCount++;
      this.emitLog(frame, ev.type, ev.eventId, 'CONFIRMED', 'locked');
    }

    // Any still-PREDICTED effect at or before confirmed frame that wasn't confirmed MUST dissolve!
    for (const ef of this.effects.values()) {
      if (ef.frame <= frame && ef.state === 'PREDICTED' && !confirmedSet.has(ef.id)) {
        ef.state = 'DISSOLVING';
        ef.dissolveAge = 0;
        this.dissolvedCount++;
        this.emitLog(ef.frame, ef.type, ef.id, 'CANCELLED', 'dissolve on confirm');
      }
    }
  }

  // Advance visual timers cleanly at 60fps (even during soft pacing!)
  tickVisual(currentSimFrame, dtFrames = 1) {
    for (const [id, ef] of this.effects) {
      if (ef.state === 'DISSOLVING') {
        ef.dissolveAge += dtFrames;
        ef.visualAge += dtFrames * 0.45;
        if (ef.dissolveAge >= ef.dissolveDuration) {
          this.effects.delete(id);
        }
        continue;
      }

      // Smoothly converge visualAge toward canonical (currentSimFrame - ef.frame)
      const targetAge = Math.max(0, currentSimFrame - ef.frame);
      if (ef.visualAge < targetAge) {
        const catchup = Math.min(targetAge - ef.visualAge, dtFrames * 1.45);
        ef.visualAge += catchup;
      } else {
        ef.visualAge += dtFrames;
      }

      if (ef.visualAge >= ef.duration) {
        this.effects.delete(id);
      }
    }
  }

  getActiveEffects() {
    return Array.from(this.effects.values());
  }

  // Verification helper: count any predicted effects older than confirmedFrame that failed to dissolve
  countPhantomLeaks(confirmedFrame) {
    let leaks = 0;
    for (const ef of this.effects.values()) {
      if (ef.state === 'PREDICTED' && ef.frame <= confirmedFrame) {
        leaks++;
      }
    }
    this.phantomLeaks = leaks;
    return leaks;
  }

  getStats() {
    return {
      active: this.effects.size,
      confirmed: this.confirmedCount,
      dissolved: this.dissolvedCount,
      deduped: this.dedupedCount,
      lateDiscoveries: this.lateDiscoveryCount,
      phantomLeaks: this.phantomLeaks,
    };
  }
}
