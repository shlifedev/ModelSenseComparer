(function (root) {
  'use strict';

  const RBF = (root.RBF = root.RBF || {});
  const { C, Sim, Net } = RBF;
  const { MAX_ROLLBACK, MAX_INPUT_DELAY, PACKET_HISTORY_LEN, FPS } = C;

  // GGPO-style single client session with:
  // - Strict rollback cap <= MAX_ROLLBACK (8 frames)
  // - Adaptive input delay (0..4f) to stay comfortable under high latency
  // - Smooth time-dilation pacing when approaching the 8-frame cap
  // - Exact confirmed-frame state hash & confirmed-event emission stream
  function createClientSession(slot, opts) {
    const o = opts || {};
    const simState = Sim.createInitialState(o.simOpts);
    const snapBuffer = new Array(MAX_ROLLBACK + 8);
    // Keep snapshots indexed by frame % snapBuffer.length
    snapBuffer[0] = Sim.saveState(simState);

    return {
      slot,
      simState,
      snapBuffer,
      snapFrames: new Array(snapBuffer.length).fill(-1),
      frame: 0, // next frame to simulate
      lastConfirmedFrame: -1, // highest frame where BOTH players' real inputs are known & verified
      lastLocalScheduled: -1,
      localInputs: new Map(), // frame -> immutable bitmask
      remoteInputs: new Map(), // frame -> confirmed real bitmask
      remotePredicted: new Map(), // frame -> predicted bitmask used during speculation
      lastKnownRemoteFrame: -1,
      lastKnownRemoteInput: 0,
      inputDelay: o.initialDelay !== undefined ? o.initialDelay : 0,
      adaptiveDelayEnabled: o.adaptiveDelay !== false,
      delayAdjustCooldown: 0,
      // Telemetry & history
      rollbackHistory: new Array(160).fill(0),
      rollbackCount: 0,
      totalRolledFrames: 0,
      maxRollbackDepth: 0,
      lastRollbackDepth: 0,
      lastRollbackAtFrame: -999,
      lastConfirmedHash: '',
      confirmedHashes: new Map(), // frame -> hash (rolling window for exact common-frame comparison)
      speedScale: 1.0,
      heldFrames: 0,
      // Event hooks (attached by presentation / verify harness)
      onSimEvents: null,
      onRollback: null,
      onConfirmedFrame: null,
      // Record of confirmed audio event keys for zero-dup check
      confirmedEventFrames: new Map(), // frame -> array of canonical events
      // Pending dirty re-simulation frame
      dirtyFromFrame: -1,
      // Remember emitted speculative frames for clean confirmation checks
      speculativeEventsByFrame: new Map(),
      // Track latest packet RTT estimate
      estOneWayFrames: 0,
      lastPacketFrame: -1,
    };
  }

  function storeSnap(c, frame, state) {
    const idx = frame % c.snapBuffer.length;
    c.snapBuffer[idx] = Sim.saveState(state);
    c.snapFrames[idx] = frame;
  }

  function getSnap(c, frame) {
    const idx = frame % c.snapBuffer.length;
    if (c.snapFrames[idx] === frame) return c.snapBuffer[idx];
    return null;
  }

  function pruneMaps(c) {
    const keepMin = c.lastConfirmedFrame - 48;
    if (keepMin <= 0) return;
    if (c.lastConfirmedFrame % 30 !== 0) return;
    for (const k of c.localInputs.keys()) {
      if (k < keepMin) c.localInputs.delete(k);
    }
    for (const k of c.remoteInputs.keys()) {
      if (k < keepMin) c.remoteInputs.delete(k);
    }
    for (const k of c.remotePredicted.keys()) {
      if (k < keepMin) c.remotePredicted.delete(k);
    }
    for (const k of c.speculativeEventsByFrame.keys()) {
      if (k < keepMin) c.speculativeEventsByFrame.delete(k);
    }
    for (const k of c.confirmedEventFrames.keys()) {
      if (k < keepMin) c.confirmedEventFrames.delete(k);
    }
    for (const k of c.confirmedHashes.keys()) {
      if (k < keepMin) c.confirmedHashes.delete(k);
    }
  }

  // Schedule local input at an explicit canonical frame (used by both live play and verify)
  function setLocalInput(c, targetFrame, mask) {
    if (targetFrame < c.frame) return false;
    if (c.localInputs.has(targetFrame)) return false; // immutable once scheduled/sent!
    c.localInputs.set(targetFrame, mask | 0);
    if (targetFrame > c.lastLocalScheduled) c.lastLocalScheduled = targetFrame;
    return true;
  }

  // Schedule live keyboard/AI sample with adaptive input delay (fills any gaps without overwriting sent frames!)
  function sampleLiveLocalInput(c, mask) {
    const target = c.frame + c.inputDelay;
    // Ensure every frame up to target has an immutable local input
    const prevKnown = c.lastLocalScheduled >= 0 ? c.localInputs.get(c.lastLocalScheduled) || 0 : 0;
    for (let f = Math.max(c.frame, c.lastLocalScheduled + 1); f < target; f++) {
      c.localInputs.set(f, prevKnown);
      c.lastLocalScheduled = f;
    }
    if (!c.localInputs.has(target)) {
      c.localInputs.set(target, mask | 0);
      if (target > c.lastLocalScheduled) c.lastLocalScheduled = target;
    }
  }

  // Build redundant UDP input packet containing last PACKET_HISTORY_LEN frames
  function buildOutgoingPacket(c) {
    if (c.lastLocalScheduled < 0) return null;
    const latest = c.lastLocalScheduled;
    const start = Math.max(0, latest - PACKET_HISTORY_LEN + 1);
    const inputs = [];
    for (let f = start; f <= latest; f++) {
      inputs.push(c.localInputs.has(f) ? c.localInputs.get(f) : 0);
    }
    return {
      fromSlot: c.slot,
      latestFrame: latest,
      startFrame: start,
      inputs,
    };
  }

  // Ingest incoming packets from remote peer; flag dirtyFromFrame if any prediction was wrong!
  function receivePackets(c, packets) {
    let minMispred = -1;
    for (let i = 0; i < packets.length; i++) {
      const pkt = packets[i];
      if (pkt.latestFrame > c.lastPacketFrame) {
        c.lastPacketFrame = pkt.latestFrame;
        c.estOneWayFrames = pkt.delayMs * (FPS / 1000);
      }
      for (let j = 0; j < pkt.inputs.length; j++) {
        const f = pkt.startFrame + j;
        const realInp = pkt.inputs[j] | 0;
        if (c.remoteInputs.has(f)) continue;
        c.remoteInputs.set(f, realInp);
        if (f > c.lastKnownRemoteFrame) {
          c.lastKnownRemoteFrame = f;
          c.lastKnownRemoteInput = realInp;
        }
        // Check against prediction if we already simulated frame f!
        if (f < c.frame && c.remotePredicted.has(f)) {
          const pred = c.remotePredicted.get(f);
          if (pred !== realInp) {
            if (minMispred === -1 || f < minMispred) minMispred = f;
          }
        }
      }
    }
    if (minMispred !== -1) {
      if (c.dirtyFromFrame === -1 || minMispred < c.dirtyFromFrame) {
        c.dirtyFromFrame = minMispred;
      }
    }
  }

  // Choose adaptive input delay & smooth time dilation scale based on network telemetry + unconfirmed lead
  function updateAdaptivePacing(c, net) {
    const lead = c.frame - 1 - c.lastConfirmedFrame;
    const smoothMs = net.stats.smoothedDelayMs[c.slot];
    const estFrames = smoothMs * (FPS / 1000);

    // 1. Adaptive Input Delay (0..4f) to keep rollback depths centered safely inside 0..8f
    if (c.adaptiveDelayEnabled) {
      if (c.delayAdjustCooldown > 0) {
        c.delayAdjustCooldown--;
      } else {
        let desired = 0;
        if (estFrames >= 10) desired = 4;
        else if (estFrames >= 7) desired = 3;
        else if (estFrames >= 4.5) desired = 2;
        else if (estFrames >= 2.2) desired = 1;
        else desired = 0;

        if (desired !== c.inputDelay) {
          c.inputDelay += desired > c.inputDelay ? 1 : -1;
          c.delayAdjustCooldown = 45; // smooth gradual adjustment (0.75s)
        }
      }
    }

    // 2. Smooth Time Dilation when unconfirmed remote gap gets close to MAX_ROLLBACK (8f)
    // Instead of hard stuttering stops, gently slow down between 5..7f ahead!
    if (lead >= MAX_ROLLBACK) {
      c.speedScale = 0.0; // hard safety ceiling strictly keeps rollback <= 8
    } else if (lead >= 7) {
      c.speedScale = 0.55;
    } else if (lead >= 6) {
      c.speedScale = 0.78;
    } else if (lead >= 5) {
      c.speedScale = 0.9;
    } else {
      c.speedScale = 1.0;
    }
  }

  // Get inputs pair for simulating frame `f`
  function getInputsForFrame(c, f) {
    const localInp = c.localInputs.has(f) ? c.localInputs.get(f) : (c.lastLocalScheduled >= 0 ? c.localInputs.get(c.lastLocalScheduled) || 0 : 0);
    let remoteInp;
    if (c.remoteInputs.has(f)) {
      remoteInp = c.remoteInputs.get(f);
    } else {
      // Predict: repeat last known confirmed remote input (classic GGPO prediction!)
      remoteInp = c.lastKnownRemoteInput;
      c.remotePredicted.set(f, remoteInp);
    }
    if (c.slot === 0) return [localInp, remoteInp];
    return [remoteInp, localInp];
  }

  // Perform rollback re-simulation if dirtyFromFrame is set (strictly capped at MAX_ROLLBACK)
  function processRollback(c) {
    let depth = 0;
    if (c.dirtyFromFrame !== -1 && c.dirtyFromFrame < c.frame) {
      const target = c.frame;
      const from = Math.max(c.lastConfirmedFrame + 1, c.dirtyFromFrame);
      const rawDepth = target - from;
      if (rawDepth > 0) {
        const snap = getSnap(c, from);
        if (snap) {
          depth = rawDepth;
          // Restore snapshot before frame `from`
          Sim.loadState(c.simState, snap);
          if (c.onRollback) c.onRollback(from, target, depth);

          // Re-simulate [from .. target-1] silently against audio double-triggers!
          for (let f = from; f < target; f++) {
            storeSnap(c, f, c.simState);
            const [i0, i1] = getInputsForFrame(c, f);
            const events = [];
            Sim.simStep(c.simState, i0, i1, events);
            c.speculativeEventsByFrame.set(f, events);
            if (c.onSimEvents) {
              c.onSimEvents(events, f, true, c.lastConfirmedFrame);
            }
          }
          storeSnap(c, target, c.simState);

          c.rollbackCount++;
          c.totalRolledFrames += depth;
          c.lastRollbackDepth = depth;
          c.lastRollbackAtFrame = c.frame;
          if (depth > c.maxRollbackDepth) c.maxRollbackDepth = depth;
        }
      }
      c.dirtyFromFrame = -1;
    }

    c.rollbackHistory.shift();
    c.rollbackHistory.push(depth);
    return depth;
  }

  // Advance confirmed frontier for all frames where BOTH local and real remote inputs exist & are re-simulated cleanly
  function advanceConfirmed(c) {
    let nextConfirm = c.lastConfirmedFrame + 1;
    while (
      nextConfirm < c.frame &&
      c.localInputs.has(nextConfirm) &&
      c.remoteInputs.has(nextConfirm)
    ) {
      // Snapshot BEFORE simulating nextConfirm, and state AFTER nextConfirm is in snap[nextConfirm + 1]!
      const afterSnap = getSnap(c, nextConfirm + 1);
      if (!afterSnap) break;
      const hash = Sim.hashState(afterSnap);
      c.lastConfirmedFrame = nextConfirm;
      c.lastConfirmedHash = hash;
      c.confirmedHashes.set(nextConfirm, hash);
      const evs = c.speculativeEventsByFrame.get(nextConfirm) || [];
      c.confirmedEventFrames.set(nextConfirm, evs);
      if (c.onConfirmedFrame) {
        c.onConfirmedFrame(nextConfirm, hash, evs, afterSnap);
      }
      nextConfirm++;
    }
    pruneMaps(c);
  }

  // Returns true if client can advance one new simulation frame without exceeding MAX_ROLLBACK
  function canAdvanceFrame(c) {
    const lead = c.frame - 1 - c.lastConfirmedFrame;
    if (lead >= MAX_ROLLBACK) return false;
    return true;
  }

  // Execute one full client tick: receive -> rollback -> confirm -> optionally step 1 new frame
  function stepClientTick(c, net, advanceNewFrame) {
    // 1. Always rollback & confirm any newly arrived real inputs FIRST
    const depth = processRollback(c);
    advanceConfirmed(c);

    // 2. Step one new simulation frame if permitted and within MAX_ROLLBACK cap
    let stepped = false;
    if (advanceNewFrame && canAdvanceFrame(c)) {
      const f = c.frame;
      storeSnap(c, f, c.simState);
      const [i0, i1] = getInputsForFrame(c, f);
      const events = [];
      Sim.simStep(c.simState, i0, i1, events);
      c.speculativeEventsByFrame.set(f, events);
      c.frame++;
      storeSnap(c, c.frame, c.simState);
      if (c.onSimEvents) {
        c.onSimEvents(events, f, false, c.lastConfirmedFrame);
      }
      // If remote input was already known for f, it may immediately confirm!
      advanceConfirmed(c);
      stepped = true;
    } else if (advanceNewFrame) {
      c.heldFrames++;
    }

    if (net) updateAdaptivePacing(c, net);
    return { depth, stepped };
  }

  RBF.Rollback = {
    createClientSession,
    setLocalInput,
    sampleLiveLocalInput,
    buildOutgoingPacket,
    receivePackets,
    updateAdaptivePacing,
    stepClientTick,
    processRollback,
    advanceConfirmed,
    canAdvanceFrame,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { Rollback: RBF.Rollback };
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
