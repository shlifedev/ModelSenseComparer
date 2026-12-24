(function (root) {
  'use strict';

  const RBF = (root.RBF = root.RBF || {});
  const { FPS } = RBF.C;

  // Rollback-Safe Presentation Layer (one instance per client!)
  // Implements the 3 core policies described in NOTES.md:
  //   1. Audio deduplication by deterministic eventKey + smooth cancel fade-out + zero-dup confirmed stream
  //   2. VFX lifecycle (PREDICTED -> CONFIRMED | CANCELLED) with smooth 6-frame ghost dissolve on cancel
  //   3. Dual-Clock Super Cut-In Catch-Up Convergence (never restarts from 0 out-of-sync, never hard-snaps!)
  function createPresentation(clientSlot, audioEngine, opts) {
    const o = opts || {};
    const liveAudioEnabled = o.liveAudio !== false;

    const p = {
      slot: clientSlot,
      audioEngine: audioEngine || null,
      liveAudioEnabled,
      // Key -> event tracking record
      events: new Map(), // eventKey -> record
      playedAudioKeys: new Set(), // keys already played through speakers (never play twice!)
      confirmedAudioKeys: new Set(), // strictly confirmed audio keys
      confirmedAudioList: [], // ordered confirmed audio events (for ?verify=1 audit)
      // Active visual effects tied to deterministic eventKey
      vfx: [], // array of vfx instances
      // Secondary cosmetic motion (scarf / cape trail points) — purely visual!
      trails: [[], []],
      // Event log for Debug panel (newest first, capped)
      eventLog: [],
      // Telemetry counters
      stats: {
        predicted: 0,
        confirmed: 0,
        cancelled: 0,
        audioDuplicatesBlocked: 0,
        audioPlayedSpeculative: 0,
        audioPlayedLateConfirm: 0,
        superActivations: 0,
        superLateCaughtUp: 0,
        superCancelled: 0,
      },
      // Dual-Clock Super Cut-In State
      superVis: {
        active: false,
        key: '',
        owner: -1,
        startFrame: -1,
        duration: 0,
        simAge: 0,
        visualAge: 0, // smoothed presentation clock that catches up to simAge!
        lagAtTrigger: 0,
        convergeTotalFrames: 0,
        convergeElapsed: 0,
        fadeIn: 0, // 0..1 smooth entry so late confirm never pops opaque black
        cancelling: false,
        cancelFade: 0, // 0..1 fade-out if predicted super gets rolled back!
        maxDesyncSeen: 0,
        caughtUp: true,
      },
      // Track active rollback visual indicator
      rollbackFlash: 0,
      // Subtle ambient dust motes
      motes: Array.from({ length: 18 }, (_, i) => ({
        x: (i * 57) % 960,
        y: (i * 39) % 440,
        spd: 0.2 + (i % 5) * 0.08,
        sz: 1.5 + (i % 3) * 0.9,
      })),
    };

    return p;
  }

  function pushLog(p, entry) {
    p.eventLog.unshift(entry);
    if (p.eventLog.length > 48) p.eventLog.length = 48;
  }

  function vfxDurationFrames(vfxType) {
    switch (vfxType) {
      case 'spark_light': return 14;
      case 'spark_med': return 18;
      case 'spark_heavy': return 26;
      case 'slash_cyan': return 24;
      case 'flame_burst': return 28;
      case 'block_ring': return 18;
      case 'shockwave': return 32;
      case 'super_burst': return 44;
      case 'ko_burst': return 56;
      case 'dust': return 16;
      default: return 18;
    }
  }

  function triggerLiveAudio(p, soundId, key, offsetSec, isLateConfirm) {
    if (!soundId) return;
    if (p.playedAudioKeys.has(key)) {
      p.stats.audioDuplicatesBlocked++;
      return;
    }
    p.playedAudioKeys.add(key);
    if (isLateConfirm) p.stats.audioPlayedLateConfirm++;
    else p.stats.audioPlayedSpeculative++;

    if (p.liveAudioEnabled && p.audioEngine) {
      p.audioEngine.play(soundId, key, offsetSec || 0);
    }
  }

  function spawnOrKeepVfx(p, ev, status) {
    if (!ev.vfxType || ev.vfxType === 'super_cutin') return;
    const existing = p.vfx.find((v) => v.key === ev.key);
    if (existing) {
      existing.status = status;
      existing.pendingCheck = false;
      existing.cancelling = false;
      existing.cancelFade = 0;
      return;
    }
    p.vfx.push({
      key: ev.key,
      originFrame: ev.frame,
      type: ev.vfxType,
      x: ev.x,
      y: ev.y,
      facing: ev.facing,
      intensity: ev.intensity || 1,
      age: 0,
      maxAge: vfxDurationFrames(ev.vfxType),
      status, // PREDICTED | CONFIRMED | CANCELLED
      pendingCheck: false,
      cancelling: false,
      cancelFade: 0, // 0..1 smooth dissolve when cancelled
    });
  }

  function activateSuperCutIn(p, ev, currentSimFrame) {
    const sv = p.superVis;
    if (sv.active && sv.key === ev.key) {
      // Already playing this exact Super (confirmed or re-simmed): keep running seamlessly!
      sv.cancelling = false;
      sv.cancelFade = 0;
      sv.pendingCheck = false;
      return;
    }

    const lagFrames = Math.max(0, currentSimFrame - ev.frame);
    sv.active = true;
    sv.key = ev.key;
    sv.owner = ev.actor;
    sv.startFrame = ev.frame;
    sv.duration = ev.superDuration || 144;
    sv.simAge = lagFrames;
    sv.lagAtTrigger = lagFrames;
    sv.cancelling = false;
    sv.cancelFade = 0;
    sv.pendingCheck = false;

    if (lagFrames === 0) {
      // On-time / predicted locally: exact 1:1 lockstep!
      sv.visualAge = 0;
      sv.convergeTotalFrames = 0;
      sv.convergeElapsed = 0;
      sv.fadeIn = 0.28;
      sv.caughtUp = true;
    } else {
      // Late-confirmed opponent Super!
      // Dual-Clock Catch-Up Convergence:
      // Start smoothly near 0 (no abrupt mid-frame jump!), fade in softly over ~3 frames,
      // and ease-out accelerate over K <= 24 frames (well inside the 58f superfreeze!)
      // so visualAge converges EXACTLY to canonical simAge before the flash ends!
      sv.visualAge = Math.min(1.5, lagFrames * 0.2);
      sv.convergeTotalFrames = Math.min(26, Math.max(12, lagFrames * 3 + 6));
      sv.convergeElapsed = 0;
      sv.fadeIn = 0.12;
      sv.caughtUp = false;
      p.stats.superLateCaughtUp++;
      if (lagFrames > sv.maxDesyncSeen) sv.maxDesyncSeen = lagFrames;
    }
    p.stats.superActivations++;
  }

  // Called by rollback session right before re-simulating [fromFrame .. targetFrame)
  function onRollback(p, fromFrame, _targetFrame, depth) {
    p.rollbackFlash = Math.min(1, 0.35 + depth * 0.08);
    // Mark all VFX & events originated >= fromFrame for verification during re-simulation
    for (let i = 0; i < p.vfx.length; i++) {
      const v = p.vfx[i];
      if (v.originFrame >= fromFrame && !v.cancelling) {
        v.pendingCheck = true;
      }
    }
    for (const [k, rec] of p.events) {
      if (rec.frame >= fromFrame && rec.status !== 'CANCELLED') {
        rec.pendingCheck = true;
      }
    }
    if (p.superVis.active && p.superVis.startFrame >= fromFrame && !p.superVis.cancelling) {
      p.superVis.pendingCheck = true;
    }
  }

  // Called after each frame's simulation (both initial speculation AND rollback re-simulation)
  function onSimEvents(p, events, frame, isResim, lastConfirmedFrame, currentSimFrame) {
    const status = frame <= lastConfirmedFrame ? 'CONFIRMED' : 'PREDICTED';

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      const existing = p.events.get(ev.key);

      if (existing) {
        existing.pendingCheck = false;
        if (existing.status === 'CANCELLED') {
          existing.status = status;
        } else if (status === 'CONFIRMED' && existing.status === 'PREDICTED') {
          existing.status = 'CONFIRMED';
        }
        spawnOrKeepVfx(p, ev, existing.status);
        if (ev.kind === 'super_start') {
          activateSuperCutIn(p, ev, currentSimFrame !== undefined ? currentSimFrame : frame);
        }
        // Sound already played for this key? Block duplicate!
        if (ev.soundId && p.playedAudioKeys.has(ev.key) && isResim) {
          p.stats.audioDuplicatesBlocked++;
        }
        continue;
      }

      // Brand new event!
      const rec = {
        key: ev.key,
        frame: ev.frame,
        kind: ev.kind,
        soundId: ev.soundId,
        vfxType: ev.vfxType,
        actor: ev.actor,
        label: ev.label || ev.kind,
        status,
        pendingCheck: false,
      };
      p.events.set(ev.key, rec);
      if (status === 'PREDICTED') p.stats.predicted++;
      else p.stats.confirmed++;

      spawnOrKeepVfx(p, ev, status);

      if (ev.kind === 'super_start') {
        activateSuperCutIn(p, ev, currentSimFrame !== undefined ? currentSimFrame : frame);
      }

      if (ev.soundId) {
        // Compute time offset if this is a late-discovered long sound during re-sim
        const ageFrames = Math.max(0, (currentSimFrame !== undefined ? currentSimFrame : frame) - ev.frame);
        const offsetSec = ageFrames > 2 && ev.soundId.startsWith('super_') ? ageFrames / FPS : 0;
        triggerLiveAudio(p, ev.soundId, ev.key, offsetSec, isResim);
      }

      if (ev.kind !== 'whiff' || ev.actor === p.slot) {
        pushLog(p, {
          frame: ev.frame,
          client: p.slot === 0 ? 'P1' : 'P2',
          kind: ev.kind,
          label: ev.label || ev.kind,
          key: ev.key,
          status,
          resim: isResim,
          hasSfx: !!ev.soundId,
          hasVfx: !!ev.vfxType,
        });
      }
    }
  }

  // Finalize rollback sweep: anything still marked pendingCheck was a false prediction -> CANCEL smoothly!
  function finalizeRollbackCheck(p, fromFrame) {
    for (const [k, rec] of p.events) {
      if (rec.frame >= fromFrame && rec.pendingCheck) {
        rec.pendingCheck = false;
        rec.status = 'CANCELLED';
        p.stats.cancelled++;
        // Fade out any still-playing sound for this cancelled event
        if (rec.soundId && p.audioEngine) {
          p.audioEngine.cancelSound(k);
        }
        pushLog(p, {
          frame: rec.frame,
          client: p.slot === 0 ? 'P1' : 'P2',
          kind: rec.kind,
          label: `${rec.label} (롤백 취소)`,
          key: k,
          status: 'CANCELLED',
          resim: true,
          hasSfx: !!rec.soundId,
          hasVfx: !!rec.vfxType,
        });
      }
    }

    for (let i = 0; i < p.vfx.length; i++) {
      const v = p.vfx[i];
      if (v.originFrame >= fromFrame && v.pendingCheck) {
        v.pendingCheck = false;
        v.status = 'CANCELLED';
        v.cancelling = true; // smooth 6-frame ghost dissolve!
      }
    }

    if (p.superVis.active && p.superVis.startFrame >= fromFrame && p.superVis.pendingCheck) {
      p.superVis.pendingCheck = false;
      p.superVis.cancelling = true; // smooth 8-frame crossfade out!
      p.stats.superCancelled++;
    }
  }

  // Called strictly once per newly confirmed canonical frame (in ascending frame order!)
  function onConfirmedFrame(p, frame, _hash, events) {
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      const rec = p.events.get(ev.key);
      if (rec && rec.status === 'PREDICTED') {
        rec.status = 'CONFIRMED';
        p.stats.confirmed++;
        pushLog(p, {
          frame: ev.frame,
          client: p.slot === 0 ? 'P1' : 'P2',
          kind: ev.kind,
          label: ev.label || ev.kind,
          key: ev.key,
          status: 'CONFIRMED',
          resim: false,
          hasSfx: !!ev.soundId,
          hasVfx: !!ev.vfxType,
        });
      }

      // Mark VFX confirmed
      const vf = p.vfx.find((v) => v.key === ev.key);
      if (vf && !vf.cancelling) vf.status = 'CONFIRMED';

      // Canonical confirmed audio stream: strictly 0 duplicates and 0 omissions!
      if (ev.soundId && !p.confirmedAudioKeys.has(ev.key)) {
        p.confirmedAudioKeys.add(ev.key);
        p.confirmedAudioList.push({
          key: ev.key,
          frame: ev.frame,
          soundId: ev.soundId,
          kind: ev.kind,
        });
        // If speculative pass missed it (e.g. prediction mismatch), trigger right now!
        if (!p.playedAudioKeys.has(ev.key)) {
          triggerLiveAudio(p, ev.soundId, ev.key, 0, true);
        }
      }
    }

    // Prune old event records safely behind rollback horizon
    if (frame % 60 === 0 && p.events.size > 320) {
      const keepMin = frame - 240;
      for (const [k, rec] of p.events) {
        if (rec.frame < keepMin) p.events.delete(k);
      }
    }
    if (frame % 60 === 0 && p.playedAudioKeys.size > 480) {
      const keepMin = frame - 240;
      for (const k of p.playedAudioKeys) {
        const fNum = parseInt(k, 10);
        if (fNum < keepMin) p.playedAudioKeys.delete(k);
      }
    }
  }

  // Advance visual animations once per display tick (60Hz)
  function stepPresentation(p, simState) {
    if (p.rollbackFlash > 0) p.rollbackFlash = Math.max(0, p.rollbackFlash - 0.06);

    // Update ambient dust motes
    for (let i = 0; i < p.motes.length; i++) {
      const m = p.motes[i];
      m.x += m.spd;
      m.y -= m.spd * 0.25;
      if (m.x > 960) m.x = 0;
      if (m.y < 30) m.y = 440;
    }

    // Update VFX (including smooth 6-frame ghost dissolve on cancelled effects!)
    const alive = [];
    for (let i = 0; i < p.vfx.length; i++) {
      const v = p.vfx[i];
      v.age++;
      if (v.cancelling) {
        v.cancelFade += 1 / 6; // smooth 100ms dissolve!
        if (v.cancelFade >= 1) continue;
      } else if (v.age >= v.maxAge) {
        continue;
      }
      alive.push(v);
    }
    p.vfx = alive;

    // Update secondary scarf/cape trails purely visually from current rendered pose
    for (let s = 0; s < 2; s++) {
      const f = simState.fighters[s];
      const px = f.x / 256;
      const py = f.y / 256;
      const anchorX = px - f.facing * (f.fighterId === 'kaze' ? 12 : 18);
      const anchorY = py - (f.fighterId === 'kaze' ? 96 : 108);
      const trail = p.trails[s];
      trail.unshift({ x: anchorX, y: anchorY });
      if (trail.length > (f.fighterId === 'kaze' ? 9 : 7)) trail.pop();
      for (let j = 1; j < trail.length; j++) {
        trail[j].x -= f.facing * 2.2;
        trail[j].y += Math.sin(simState.frame * 0.25 + j * 0.7 + s * 2) * 1.1;
      }
    }

    // Update Dual-Clock Super Cut-In Convergence!
    const sv = p.superVis;
    if (sv.active) {
      if (sv.cancelling) {
        sv.cancelFade += 1 / 8; // smooth 133ms crossfade out
        if (sv.cancelFade >= 1) {
          sv.active = false;
          sv.cancelling = false;
          sv.cancelFade = 0;
          sv.caughtUp = true;
        }
        return;
      }

      const simAge = Math.max(0, simState.frame - sv.startFrame);
      sv.simAge = simAge;
      if (sv.fadeIn < 1) sv.fadeIn = Math.min(1, sv.fadeIn + 0.3);

      if (simAge >= sv.duration || simState.phase === 'ko' || simState.phase === 'round_over') {
        sv.cancelling = true;
        sv.cancelFade = 0;
        return;
      }

      if (!sv.caughtUp && sv.convergeTotalFrames > 0) {
        sv.convergeElapsed++;
        const t = Math.min(1, sv.convergeElapsed / sv.convergeTotalFrames);
        // Smooth cubic ease-out catch-up: visualAge converges smoothly to exact canonical simAge!
        const eased = 1 - Math.pow(1 - t, 3);
        const startRatio = Math.min(1.5, sv.lagAtTrigger * 0.2);
        sv.visualAge = startRatio + (simAge - startRatio) * eased;
        if (t >= 1 || Math.abs(sv.visualAge - simAge) < 0.05) {
          sv.visualAge = simAge;
          sv.caughtUp = true;
        }
      } else {
        sv.visualAge = simAge;
        sv.caughtUp = true;
      }
    }
  }

  // Convenience helper to attach presentation listeners directly to a Rollback client session
  function attachToClient(p, client) {
    let activeRollbackFrom = -1;
    client.onRollback = (from, target, depth) => {
      activeRollbackFrom = from;
      onRollback(p, from, target, depth);
    };
    client.onSimEvents = (events, frame, isResim, lastConfirmedFrame) => {
      // During forward step, client.frame has already incremented past `frame`, so latest sim frame is client.frame - 1.
      // During rollback re-sim, client.frame is `target` (one past the latest simulated frame), so client.frame - 1 is exact!
      const currentSimFrame = Math.max(frame, client.frame - 1);
      onSimEvents(p, events, frame, isResim, lastConfirmedFrame, currentSimFrame);
      if (isResim && frame === client.frame - 1 && activeRollbackFrom !== -1) {
        finalizeRollbackCheck(p, activeRollbackFrom);
        activeRollbackFrom = -1;
      }
    };
    client.onConfirmedFrame = (frame, hash, events) => {
      onConfirmedFrame(p, frame, hash, events);
    };
  }

  RBF.Presentation = {
    createPresentation,
    attachToClient,
    onRollback,
    onSimEvents,
    finalizeRollbackCheck,
    onConfirmedFrame,
    stepPresentation,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { Presentation: RBF.Presentation };
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
