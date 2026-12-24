// 10,000-Frame Deterministic Rollback Verification Harness (?verify=1).
// Runs three coupled timelines on identical random fighting-game inputs:
//   1. Reference Simulation (0ms latency, 0% loss, 0 rollback)
//   2. Client A (120ms latency, 30ms jitter, 5% packet loss, max 8f rollback)
//   3. Client B (120ms latency, 30ms jitter, 5% packet loss, max 8f rollback)
//
// Verifies:
//   - All 10,000 confirmed frames match exact state hash across Reference, Client A, and Client B
//   - Confirmed SFX events have 0 duplicates and 0 misses vs Reference on both clients
//   - Rollbacks exercised within <= 8-frame bound
//   - VFX cancellations dissolve cleanly with 0 phantom leaks
//   - Super Art cut-in phase-lock has 0 snap jumps and 0 end-of-freeze desyncs
//
// Populates `window.__verify = { done: true, checks: [{ name, pass, measured, expected }] }`
// and renders an interactive verification results table on screen.

import {
  SIM_STEP_MS,
  MAX_ROLLBACK,
  IN_LEFT,
  IN_RIGHT,
  IN_UP,
  IN_DOWN,
  IN_L,
  IN_M,
  IN_H,
  cleanSOCD,
} from '../core/constants.js';
import { createPRNG } from '../core/prng.js';
import { hashSimState } from '../core/hash.js';
import { createInitialSimState } from '../sim/fighter.js';
import { stepSimulation } from '../sim/simulation.js';
import { FakeNetwork } from '../net/fakeNetwork.js';
import { RollbackClient } from '../net/rollbackClient.js';
import { AudioReconciler } from '../presentation/audioEngine.js';
import { VFXManager } from '../presentation/vfxManager.js';
import { SuperCinematicReconciler } from '../presentation/superCinematic.js';

// Generate realistic stochastic fighting-game input tape (10,000 frames)
// Includes random holds, neutral gaps, attacks, throws, motion specials (236/623/214), and 236236+H supers!
export function generateRandomInputTape(totalFrames = 10000, seed = 0x5011bacc) {
  const rng = createPRNG(seed);
  const p1 = new Uint8Array(totalFrames);
  const p2 = new Uint8Array(totalFrames);

  const fillTape = (arr, biasDirForward) => {
    const fwd = biasDirForward ? IN_RIGHT : IN_LEFT;
    const back = biasDirForward ? IN_LEFT : IN_RIGHT;
    let f = 0;
    while (f < totalFrames) {
      const roll = rng.nextFloat();
      if (roll < 0.08 && f + 9 < totalFrames) {
        // Super 236236 + H attempt (works facing either way half the time)
        const dFwd = rng.nextFloat() < 0.7 ? fwd : back;
        const seq = [
          IN_DOWN,
          IN_DOWN | dFwd,
          dFwd,
          0,
          IN_DOWN,
          IN_DOWN | dFwd,
          dFwd | IN_H,
          0,
        ];
        for (let k = 0; k < seq.length && f < totalFrames; k++) arr[f++] = cleanSOCD(seq[k]);
      } else if (roll < 0.2 && f + 5 < totalFrames) {
        // Random 236 / 623 / 214 motion + random button
        const dFwd = rng.nextFloat() < 0.65 ? fwd : back;
        const dBack = dFwd === fwd ? back : fwd;
        const btn = rng.nextFloat() < 0.33 ? IN_L : rng.nextFloat() < 0.66 ? IN_M : IN_H;
        const mType = rng.nextInt(0, 2);
        const seq =
          mType === 0
            ? [IN_DOWN, IN_DOWN | dFwd, dFwd | btn, 0]
            : mType === 1
              ? [dFwd, IN_DOWN, IN_DOWN | dFwd | btn, 0]
              : [IN_DOWN, IN_DOWN | dBack, dBack | btn, 0];
        for (let k = 0; k < seq.length && f < totalFrames; k++) arr[f++] = cleanSOCD(seq[k]);
      } else {
        // Random directional hold + occasional attack / throw press on first frame
        const holdLen = rng.nextInt(2, 11);
        const dirPick = rng.nextInt(0, 8);
        let dirBits = 0;
        if (dirPick === 1) dirBits = fwd;
        else if (dirPick === 2) dirBits = fwd; // slight forward bias to encourage combat interactions!
        else if (dirPick === 3) dirBits = back;
        else if (dirPick === 4) dirBits = IN_DOWN;
        else if (dirPick === 5) dirBits = IN_DOWN | back;
        else if (dirPick === 6) dirBits = IN_UP | fwd;
        else if (dirPick === 7) dirBits = IN_UP | back;
        else if (dirPick === 8) dirBits = IN_DOWN | fwd;

        let atkBits = 0;
        const aRoll = rng.nextFloat();
        if (aRoll < 0.14) atkBits = IN_L;
        else if (aRoll < 0.28) atkBits = IN_M;
        else if (aRoll < 0.42) atkBits = IN_H;
        else if (aRoll < 0.5) atkBits = IN_L | IN_M; // Throw!

        for (let k = 0; k < holdLen && f < totalFrames; k++) {
          arr[f++] = cleanSOCD(dirBits | (k === 0 ? atkBits : 0));
        }
      }
    }
  };

  fillTape(p1, true);
  fillTape(p2, false);
  return { p1, p2 };
}

export function createVerifySession(options = {}) {
  const totalFrames = options.totalFrames ?? 10000;
  const latencyMs = options.latencyMs ?? 120;
  const jitterMs = options.jitterMs ?? 30;
  const lossPct = options.lossPct ?? 5;
  const simSeed = options.simSeed ?? 0x51a7f00d;
  const netSeed = options.netSeed ?? 0x7e571234;
  const tapeSeed = options.tapeSeed ?? 0x5011bacc;

  const { p1, p2 } = generateRandomInputTape(totalFrames, tapeSeed);

  // 1. Reference Simulation (zero latency, zero rollback)
  const refState = createInitialSimState('kaze', 'tetsuo', simSeed);
  const refHashes = new Uint32Array(totalFrames);
  const refSfxEvents = [];
  let refSuperCount = 0;

  for (let f = 0; f < totalFrames; f++) {
    const res = stepSimulation(refState, p1[f], p2[f]);
    refHashes[f] = hashSimState(refState);
    for (let i = 0; i < res.events.length; i++) {
      const ev = res.events[i];
      if (ev.category === 'sfx') refSfxEvents.push(ev.eventId);
      if (ev.category === 'super' && ev.type === 'super_start') refSuperCount++;
    }
  }

  // 2. Networked Client A + Client B with full Presentation Reconcilers
  const network = new FakeNetwork({ latencyMs, jitterMs, lossPct, seed: netSeed });

  const hashesA = new Uint32Array(totalFrames);
  const hashesB = new Uint32Array(totalFrames);
  let confirmedCountA = 0;
  let confirmedCountB = 0;

  const audioA = new AudioReconciler({ clientId: 0, audible: false, recordConfirmedLog: true });
  const audioB = new AudioReconciler({ clientId: 1, audible: false, recordConfirmedLog: true });
  const vfxA = new VFXManager({ clientId: 0 });
  const vfxB = new VFXManager({ clientId: 1 });
  const superA = new SuperCinematicReconciler({ clientId: 0 });
  const superB = new SuperCinematicReconciler({ clientId: 1 });

  const clientA = new RollbackClient({
    id: 0,
    network,
    p1Char: 'kaze',
    p2Char: 'tetsuo',
    seed: simSeed,
    onEventsPredicted(info) {
      audioA.onEventsPredicted(info);
      vfxA.onEventsPredicted(info);
    },
    onRollback(info) {
      audioA.onRollback(info);
      vfxA.onRollback(info);
    },
    onFrameConfirmed(info) {
      if (info.frame < totalFrames) {
        hashesA[info.frame] = info.hash;
        confirmedCountA++;
        audioA.onFrameConfirmed(info);
        vfxA.onFrameConfirmed(info);
      }
    },
  });

  const clientB = new RollbackClient({
    id: 1,
    network,
    p1Char: 'kaze',
    p2Char: 'tetsuo',
    seed: simSeed,
    onEventsPredicted(info) {
      audioB.onEventsPredicted(info);
      vfxB.onEventsPredicted(info);
    },
    onRollback(info) {
      audioB.onRollback(info);
      vfxB.onRollback(info);
    },
    onFrameConfirmed(info) {
      if (info.frame < totalFrames) {
        hashesB[info.frame] = info.hash;
        confirmedCountB++;
        audioB.onFrameConfirmed(info);
        vfxB.onFrameConfirmed(info);
      }
    },
  });

  const tapeFnA = (f) => (f >= 0 && f < totalFrames ? p1[f] : 0);
  const tapeFnB = (f) => (f >= 0 && f < totalFrames ? p2[f] : 0);

  let tick = 0;
  const maxTicks = totalFrames * 4 + 4000;
  const startWall = typeof performance !== 'undefined' ? performance.now() : Date.now();

  function stepBatch(batchTicks = 350) {
    let n = 0;
    while (n < batchTicks && tick < maxTicks && (confirmedCountA < totalFrames || confirmedCountB < totalFrames)) {
      const nowMs = tick * SIM_STEP_MS;

      // Drive Client A & Client B (alternate order on odd ticks for symmetry)
      if ((tick & 1) === 0) {
        clientA.stepFrame(tapeFnA, nowMs);
        clientB.stepFrame(tapeFnB, nowMs + 2.5);
      } else {
        clientB.stepFrame(tapeFnB, nowMs);
        clientA.stepFrame(tapeFnA, nowMs + 2.5);
      }

      vfxA.tickVisual(clientA.state.frame, 1);
      vfxB.tickVisual(clientB.state.frame, 1);
      superA.syncWithSimState(clientA.state, 1);
      superB.syncWithSimState(clientB.state, 1);

      tick++;
      n++;
    }

    const finished = confirmedCountA >= totalFrames && confirmedCountB >= totalFrames;
    const timedOut = tick >= maxTicks && !finished;
    const progress = Math.min(1, (confirmedCountA + confirmedCountB) / (2 * totalFrames));

    if (!finished && !timedOut) {
      return { done: false, progress };
    }

    // Drain 10 visual ticks so any final 6f VFX dissolve finishes cleanly
    for (let d = 0; d < 10; d++) {
      vfxA.tickVisual(clientA.state.frame + d, 1);
      vfxB.tickVisual(clientB.state.frame + d, 1);
    }

    const elapsedMs = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startWall);
    return {
      done: true,
      progress: 1,
      result: evaluateResults(elapsedMs),
    };
  }

  function evaluateResults(elapsedMs) {
    // 1. State hash comparison across ALL 10,000 confirmed frames
    let hashMismatches = 0;
    let firstMismatchFrame = -1;
    const checkedFrames = Math.min(totalFrames, confirmedCountA, confirmedCountB);
    for (let f = 0; f < checkedFrames; f++) {
      if (refHashes[f] !== hashesA[f] || refHashes[f] !== hashesB[f]) {
        hashMismatches++;
        if (firstMismatchFrame < 0) firstMismatchFrame = f;
      }
    }

    // 2. Confirmed SFX audit (duplicates & misses against Reference!)
    const auditSfx = (confirmedList, audioStats) => {
      const seen = new Set();
      let dupInLog = 0;
      let dupTrigger = audioStats.duplicatePlay + audioStats.duplicateConfirmed;
      for (let i = 0; i < confirmedList.length; i++) {
        const item = confirmedList[i];
        if (seen.has(item.eventId)) dupInLog++;
        seen.add(item.eventId);
        if (item.triggerCount !== 1) dupTrigger++;
      }

      let misses = 0;
      for (let i = 0; i < refSfxEvents.length; i++) {
        if (!seen.has(refSfxEvents[i])) misses++;
      }

      let extras = 0;
      const refSet = new Set(refSfxEvents);
      for (let i = 0; i < confirmedList.length; i++) {
        if (!refSet.has(confirmedList[i].eventId)) extras++;
      }

      return {
        total: confirmedList.length,
        duplicates: dupInLog + dupTrigger,
        misses,
        extras,
      };
    };

    const sfxStatsA = audioA.getStats();
    const sfxStatsB = audioB.getStats();
    const auditA = auditSfx(audioA.confirmedEvents, sfxStatsA);
    const auditB = auditSfx(audioB.confirmedEvents, sfxStatsB);

    const telA = clientA.getTelemetry();
    const telB = clientB.getTelemetry();
    const vfxStatsA = vfxA.getStats();
    const vfxStatsB = vfxB.getStats();
    const leaksA = vfxA.countPhantomLeaks(clientA.confirmedFrame);
    const leaksB = vfxB.countPhantomLeaks(clientB.confirmedFrame);
    const supStatsA = superA.getStats();
    const supStatsB = superB.getStats();

    const checks = [
      {
        name: 'confirmed_frames_10000',
        pass: confirmedCountA === totalFrames && confirmedCountB === totalFrames,
        measured: `A:${confirmedCountA}, B:${confirmedCountB} (${tick} ticks, ${elapsedMs}ms)`,
        expected: `A:${totalFrames}, B:${totalFrames}`,
      },
      {
        name: 'state_hash_match_all_frames',
        pass: checkedFrames === totalFrames && hashMismatches === 0,
        measured:
          hashMismatches === 0
            ? `${checkedFrames}/${totalFrames} matched (0 mismatches)`
            : `${hashMismatches} mismatches (first at F${firstMismatchFrame})`,
        expected: `${totalFrames}/${totalFrames} matched (0 mismatches)`,
      },
      {
        name: 'sfx_confirmed_duplicates',
        pass: auditA.duplicates === 0 && auditB.duplicates === 0,
        measured: `A:${auditA.duplicates}, B:${auditB.duplicates} (deduped A:${sfxStatsA.deduped}, B:${sfxStatsB.deduped})`,
        expected: 'A:0, B:0',
      },
      {
        name: 'sfx_confirmed_misses',
        pass: auditA.misses === 0 && auditB.misses === 0 && auditA.extras === 0 && auditB.extras === 0,
        measured: `Miss A:${auditA.misses}, B:${auditB.misses} | Extra A:${auditA.extras}, B:${auditB.extras} (Ref:${refSfxEvents.length})`,
        expected: `Miss A:0, B:0 | Extra A:0, B:0 (Ref:${refSfxEvents.length})`,
      },
      {
        name: 'rollback_exercised_within_8f',
        pass:
          telA.totalRollbacks > 0 &&
          telB.totalRollbacks > 0 &&
          telA.maxRollbackDepth <= MAX_ROLLBACK &&
          telB.maxRollbackDepth <= MAX_ROLLBACK,
        measured: `A:${telA.totalRollbacks} (max ${telA.maxRollbackDepth}f), B:${telB.totalRollbacks} (max ${telB.maxRollbackDepth}f)`,
        expected: `count > 0, max <= ${MAX_ROLLBACK}f`,
      },
      {
        name: 'vfx_zero_phantom_leaks',
        pass: leaksA === 0 && leaksB === 0,
        measured: `Leaks A:${leaksA}, B:${leaksB} (dissolved A:${vfxStatsA.dissolved}, B:${vfxStatsB.dissolved})`,
        expected: 'Leaks A:0, B:0',
      },
      {
        name: 'super_cinematic_phase_lock',
        pass:
          refSuperCount >= 2 &&
          supStatsA.snapJumpViolations === 0 &&
          supStatsB.snapJumpViolations === 0 &&
          supStatsA.endOfFreezeDesyncs === 0 &&
          supStatsB.endOfFreezeDesyncs === 0,
        measured: `Supers:${refSuperCount} | Late catch-ups A:${supStatsA.lateCatchups}, B:${supStatsB.lateCatchups} | Snaps:${supStatsA.snapJumpViolations + supStatsB.snapJumpViolations} | FreezeDesync:${supStatsA.endOfFreezeDesyncs + supStatsB.endOfFreezeDesyncs}`,
        expected: 'Supers >= 2, Snaps:0, FreezeDesync:0',
      },
    ];

    return {
      done: true,
      checks,
      meta: {
        totalFrames,
        latencyMs,
        jitterMs,
        lossPct,
        elapsedMs,
        ticks: tick,
        network: network.getStats(),
        refSfxTotal: refSfxEvents.length,
        refSuperCount,
        clientA: telA,
        clientB: telB,
        sfxA: sfxStatsA,
        sfxB: sfxStatsB,
        vfxA: vfxStatsA,
        vfxB: vfxStatsB,
        superA: supStatsA,
        superB: supStatsB,
      },
    };
  }

  return { stepBatch };
}

// Synchronous runner (useful for Node.js CLI automated tests!)
export function runVerificationSync(options = {}) {
  const session = createVerifySession(options);
  while (true) {
    const out = session.stepBatch(100000);
    if (out.done) return out.result;
  }
}

// Browser ?verify=1 UI controller
export function startBrowserVerification(overlayEl, onExitToPlay) {
  window.__verify = { done: false, checks: [] };
  overlayEl.classList.remove('hidden');

  const progressFill = overlayEl.querySelector('#verify-progress-fill');
  const progressText = overlayEl.querySelector('#verify-progress-text');
  const tableBody = overlayEl.querySelector('#verify-table-body');
  const summaryEl = overlayEl.querySelector('#verify-summary');
  const exitBtn = overlayEl.querySelector('#verify-exit-btn');
  const rerunBtn = overlayEl.querySelector('#verify-rerun-btn');

  if (exitBtn) {
    exitBtn.onclick = () => {
      overlayEl.classList.add('hidden');
      if (onExitToPlay) onExitToPlay();
    };
  }
  if (rerunBtn) {
    rerunBtn.onclick = () => {
      startBrowserVerification(overlayEl, onExitToPlay);
    };
  }

  if (tableBody) tableBody.innerHTML = '';
  if (summaryEl) summaryEl.textContent = 'Running 10,000-frame Reference vs Client A vs Client B simulation...';

  const session = createVerifySession({
    totalFrames: 10000,
    latencyMs: 120,
    jitterMs: 30,
    lossPct: 5,
  });

  function pump() {
    const step = session.stepBatch(450);
    const pct = Math.round(step.progress * 100);
    if (progressFill) progressFill.style.width = `${pct}%`;
    if (progressText) progressText.textContent = `${pct}% (${Math.round(step.progress * 10000)} / 10000 confirmed frames)`;

    if (!step.done) {
      setTimeout(pump, 0);
      return;
    }

    const res = step.result;
    const allPass = res.checks.every((c) => c.pass);
    window.__verify = {
      done: true,
      checks: res.checks,
      meta: res.meta,
    };

    if (summaryEl) {
      summaryEl.innerHTML =
        `<span class="verify-badge ${allPass ? 'pass' : 'fail'}">${allPass ? 'ALL CHECKS PASSED' : 'VERIFICATION FAILED'}</span> ` +
        `10,000 frames @ 120ms latency / 30ms jitter / 5% loss completed in <b>${res.meta.elapsedMs}ms</b> ` +
        `(Packets sent: ${res.meta.network.sent}, dropped: ${res.meta.network.dropped}, out-of-order: ${res.meta.network.outOfOrder})`;
    }

    if (tableBody) {
      tableBody.innerHTML = res.checks
        .map(
          (c) => `
        <tr class="${c.pass ? 'row-pass' : 'row-fail'}">
          <td class="mono">${c.name}</td>
          <td><span class="verify-badge ${c.pass ? 'pass' : 'fail'}">${c.pass ? 'PASS' : 'FAIL'}</span></td>
          <td class="mono">${c.measured}</td>
          <td class="mono">${c.expected}</td>
        </tr>`
        )
        .join('');
    }
  }

  setTimeout(pump, 16);
}
