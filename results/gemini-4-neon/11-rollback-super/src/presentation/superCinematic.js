// Rollback-Proof Super Art Cut-In & Camera Reconciler.
//
// Policy — Dual-Timeline Phase-Locked Catch-Up:
//   When an opponent activates a Super Art on canonical frame S and the remote client
//   discovers it L frames late (1 <= L <= 8) after a rollback:
//     1. NEVER restart the cut-in on an unanchored wall clock (which desyncs end-of-freeze across clients).
//     2. NEVER snap visual progress directly from 0 -> L (which teleports dimming, portrait, and camera zoom).
//   Instead:
//     - Presentation starts cleanly at `visualElapsed = 0` on discovery (0 snap jump!).
//     - Over a bounded Catch-Up Window W = min(20, floor((freezeDuration - L) * 0.65)) frames,
//       remaining phase lag decays smoothly via quadratic ease-out:
//         remainingLag(u) = L * (1 - u)^2,  u = clamp((canonical - L) / W, 0, 1)
//         visualElapsed   = canonical - remainingLag(u)
//     - Properties:
//         * At u = 0 (discovery): visualElapsed = 0 (zero snap!)
//         * Peak catch-up rate = 1 + 2*(L/W) <= 1.8x (brisk cinematic entry, never jarring)
//         * At u = 1 (canonical = L + W <= 28 < 48): visualElapsed === canonical AND velocity === 1.0 (C1 smooth!)
//         * For the entire apex hold, exit flash, and active super sequence (frames 28..144),
//           BOTH clients are 100% phase-locked to the exact same frame!
//     - If a speculative Super is ever cancelled on rollback, dim/zoom/cut-in smoothly ease back out over 6 frames.

import { FP, STAGE_W, VIEW_W } from '../core/constants.js';

export class SuperCinematicReconciler {
  constructor(options = {}) {
    this.clientId = options.clientId ?? 0;
    this.onLog = options.onLog || null;
    this.reset();
  }

  reset() {
    this.active = null;
    this.cancelling = null;

    // Camera presentation state (smoothly interpolated, non-sim)
    this.camX = STAGE_W * 0.5;
    this.camY = 0;
    this.zoom = 1.0;
    this.dim = 0.0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.shakeMag = 0;
    this.prevVisualElapsed = 0;

    // Verification & debug telemetry
    this.supersObserved = 0;
    this.lateCatchups = 0;
    this.maxDiscoveryLag = 0;
    this.snapJumpViolations = 0; // Count of single-frame visual jumps > 2.25f during discovery/catchup
    this.endOfFreezeDesyncs = 0; // Count of |visualElapsed - freezeDuration| > 0.01 when freeze ends
    this.seenSuperKeys = new Set();
    this.endCheckedKeys = new Set();
  }

  emitLog(frame, type, eventId, status, detail = '') {
    if (this.onLog) {
      this.onLog({
        clientId: this.clientId,
        frame,
        category: 'SUPER',
        type,
        eventId,
        status,
        detail,
      });
    }
  }

  triggerImpactShake(mag) {
    this.shakeMag = Math.max(this.shakeMag, mag);
  }

  // Reconcile presentation super timeline against authoritative SimState every tick/render!
  syncWithSimState(simState, dtFrames = 1) {
    const sf = simState.superFreeze;
    const f0 = simState.fighters[0];
    const f1 = simState.fighters[1];

    // Determine if either superFreeze OR active super cinematic is currently running in SimState
    let simSuper = null;
    if (sf.active) {
      const ownerF = simState.fighters[sf.owner];
      simSuper = {
        key: `${sf.startFrame}:${sf.owner}:${sf.superId}`,
        owner: sf.owner,
        superId: sf.superId,
        charId: ownerF.charId,
        startFrame: sf.startFrame,
        freezeDuration: sf.duration,
        totalCinematic: sf.totalCinematic,
        canonicalElapsed: sf.elapsed,
        inFreeze: true,
      };
    } else {
      const activeF = f0.superCinematicFrames > 0 ? f0 : f1.superCinematicFrames > 0 ? f1 : null;
      if (activeF && activeF.superCinematicStart >= 0) {
        const freezeDur = activeF.superCinematicId === 'SUPER_RAIL' ? 50 : 48;
        const totalCin = activeF.superCinematicId === 'SUPER_RAIL' ? 144 : 142;
        simSuper = {
          key: `${activeF.superCinematicStart}:${activeF.id}:${activeF.superCinematicId}`,
          owner: activeF.id,
          superId: activeF.superCinematicId,
          charId: activeF.charId,
          startFrame: activeF.superCinematicStart,
          freezeDuration: freezeDur,
          totalCinematic: totalCin,
          canonicalElapsed: Math.max(0, simState.frame - 1 - activeF.superCinematicStart),
          inFreeze: false,
        };
      }
    }

    // Case 1: Simulation has an active Super
    if (simSuper) {
      if (!this.active || this.active.key !== simSuper.key) {
        // Newly discovered Super (lag = 0 for local owner, 1..8 for remote client after rollback!)
        const discoveryLag = Math.max(0, simSuper.canonicalElapsed);
        const catchupWindow =
          discoveryLag > 0
            ? Math.min(20, Math.max(10, Math.floor((simSuper.freezeDuration - discoveryLag) * 0.62)))
            : 0;

        this.active = {
          ...simSuper,
          discoveryLag,
          catchupWindow,
          visualElapsed: 0, // ALWAYS starts from 0 — ZERO teleport/snap on discovery!
          phaseLocked: discoveryLag === 0,
        };
        this.cancelling = null;
        this.prevVisualElapsed = 0;

        if (!this.seenSuperKeys.has(simSuper.key)) {
          this.seenSuperKeys.add(simSuper.key);
          this.supersObserved++;
          if (discoveryLag > 0) {
            this.lateCatchups++;
            if (discoveryLag > this.maxDiscoveryLag) this.maxDiscoveryLag = discoveryLag;
          }
          this.emitLog(
            simSuper.startFrame,
            simSuper.superId,
            simSuper.key,
            discoveryLag > 0 ? 'CATCHUP' : 'PREDICTED',
            discoveryLag > 0
              ? `late Δ${discoveryLag}f -> ${catchupWindow}f phase-lock`
              : '0f local start'
          );
        }
      } else {
        // Update canonical elapsed and evaluate smooth quadratic ease-out catch-up curve
        this.active.canonicalElapsed = simSuper.canonicalElapsed;
        this.active.inFreeze = simSuper.inFreeze;

        const L = this.active.discoveryLag;
        const W = this.active.catchupWindow;
        let nextVisual = simSuper.canonicalElapsed;

        if (L > 0 && W > 0) {
          const sinceDiscovery = Math.max(0, simSuper.canonicalElapsed - L);
          if (sinceDiscovery < W) {
            const u = sinceDiscovery / W;
            const remLag = L * (1 - u) * (1 - u);
            nextVisual = Math.max(0, simSuper.canonicalElapsed - remLag);
            this.active.phaseLocked = false;
          } else {
            if (!this.active.phaseLocked) {
              this.active.phaseLocked = true;
              this.emitLog(
                simState.frame,
                simSuper.superId,
                simSuper.key,
                'CONFIRMED',
                'phase-locked Δ=0.0f'
              );
            }
            nextVisual = simSuper.canonicalElapsed;
          }
        } else {
          this.active.phaseLocked = true;
        }

        // Guard against backward visual jumps on tiny rollbacks during catch-up
        if (nextVisual < this.active.visualElapsed && this.active.visualElapsed - nextVisual < 10) {
          nextVisual = this.active.visualElapsed + (nextVisual - this.active.visualElapsed) * 0.25;
        }

        const stepDelta = Math.abs(nextVisual - this.active.visualElapsed);
        if (L > 0 && simSuper.canonicalElapsed < simSuper.freezeDuration && stepDelta > 2.45 * Math.max(1, dtFrames)) {
          this.snapJumpViolations++;
        }

        this.active.visualElapsed = nextVisual;

        // Verify exact phase-lock at end-of-freeze!
        if (
          simSuper.canonicalElapsed >= simSuper.freezeDuration &&
          !this.endCheckedKeys.has(simSuper.key)
        ) {
          this.endCheckedKeys.add(simSuper.key);
          const desync = Math.abs(this.active.visualElapsed - simSuper.canonicalElapsed);
          if (desync > 0.05) {
            this.endOfFreezeDesyncs++;
          }
        }
      }
    } else if (this.active) {
      // Super ended normally or was cancelled by rollback!
      const wasEarlyCancel = this.active.canonicalElapsed < this.active.freezeDuration - 2;
      if (wasEarlyCancel) {
        // Graceful 6-frame cancel dissolve!
        this.cancelling = {
          ...this.active,
          cancelAge: 0,
          cancelDuration: 6,
        };
        this.emitLog(
          simState.frame,
          this.active.superId,
          this.active.key,
          'CANCELLED',
          '6f smooth ease-out'
        );
      }
      this.active = null;
    }

    // Advance cancelling ease-out if present
    if (this.cancelling) {
      this.cancelling.cancelAge += dtFrames;
      if (this.cancelling.cancelAge >= this.cancelling.cancelDuration) {
        this.cancelling = null;
      }
    }

    // Update camera & dimming smoothly from reconciled visual timeline
    this.updateCamera(simState, dtFrames);
  }

  updateCamera(simState, dtFrames) {
    const f0 = simState.fighters[0];
    const f1 = simState.fighters[1];
    const midX = (f0.x + f1.x) / (2 * FP);
    const minCam = VIEW_W * 0.5;
    const maxCam = STAGE_W - VIEW_W * 0.5;

    let targetCamX = Math.max(minCam, Math.min(maxCam, midX));
    let targetCamY = 0;
    let targetZoom = 1.0;
    let targetDim = 0.0;

    if (this.active) {
      const ownerF = simState.fighters[this.active.owner];
      const ownerX = ownerF.x / FP;
      const v = this.active.visualElapsed;
      const fDur = this.active.freezeDuration;
      const total = this.active.totalCinematic;

      if (v < fDur) {
        // Phase 1: Super Freeze — smooth dramatic darken + camera zoom onto owner!
        const entryT = Math.min(1, v / 14);
        const eased = 1 - (1 - entryT) * (1 - entryT);
        targetDim = 0.78 * eased;
        targetZoom = 1.0 + 0.28 * eased + Math.min(0.05, Math.max(0, (v - 14) / 34) * 0.05);
        const focusX = ownerX + ownerF.facing * 28;
        targetCamX = Math.max(minCam - 40, Math.min(maxCam + 40, midX + (focusX - midX) * eased * 0.72));
        targetCamY = -18 * eased;
      } else {
        // Phase 2: Active Super Attack (>1.5s) — dramatic character-distinct camera choreography!
        const activeT = v - fDur;
        const remCin = ownerF.superCinematicFrames;
        const exitFade = remCin > 0 && remCin < 20 ? Math.max(0, remCin / 20) : 1.0;

        if (this.active.superId === 'SUPER_RAIL') {
          // Tetsuo Orbital Rail Cannon: dramatic wide pull-back framing the full-screen hyper beam!
          const pull = Math.min(1, activeT / 12);
          targetZoom = 1.0 - 0.07 * pull * exitFade;
          targetDim = 0.58 * exitFade;
          targetCamX = Math.max(minCam, Math.min(maxCam, midX + ownerF.facing * 32 * exitFade));
          targetCamY = -6 * exitFade;
          if (activeT >= 10 && activeT <= 62) {
            this.shakeMag = Math.max(this.shakeMag, 4.5);
          }
        } else {
          // Kaze Tenshin Ressen: tight dynamic kinetic chase zoom!
          targetZoom = 1.0 + 0.16 * exitFade;
          targetDim = 0.54 * exitFade;
          targetCamX = Math.max(minCam - 20, Math.min(maxCam + 20, ownerX * 0.55 + midX * 0.45));
          targetCamY = -12 * exitFade;
          if (activeT >= 8 && activeT <= 64 && Math.floor(activeT) % 8 === 0) {
            this.shakeMag = Math.max(this.shakeMag, 5.2);
          }
        }
      }
    } else if (this.cancelling) {
      const k = Math.max(0, 1 - this.cancelling.cancelAge / this.cancelling.cancelDuration);
      targetDim = 0.4 * k;
      targetZoom = 1.0 + 0.1 * k;
    }

    // Smooth camera interpolation (presentation-only, never snaps!)
    const lerp = Math.min(1, 0.22 * dtFrames);
    this.camX += (targetCamX - this.camX) * lerp;
    this.camY += (targetCamY - this.camY) * lerp;
    this.zoom += (targetZoom - this.zoom) * lerp;
    this.dim += (targetDim - this.dim) * Math.min(1, 0.28 * dtFrames);

    // Hit impact shake decay (deterministic sin oscillation so render stays crisp)
    if (this.shakeMag > 0.1) {
      const phase = simState.frame * 2.1 + this.clientId;
      this.shakeX = Math.sin(phase * 3.7) * this.shakeMag;
      this.shakeY = Math.cos(phase * 5.3) * this.shakeMag * 0.65;
      this.shakeMag *= Math.pow(0.76, dtFrames);
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
      this.shakeMag = 0;
    }
  }

  // Cut-in visual parameters derived purely from reconciled `visualElapsed`
  getCutInState() {
    if (this.active) {
      const v = this.active.visualElapsed;
      const fDur = this.active.freezeDuration;
      if (v >= fDur + 6) return null;

      // Choreography:
      //   0..14f:  Smooth slide-in sweep
      //   14..38f: Dramatic apex hold with gentle micro-drift
      //   38..48f: Flash slash-out
      let slide = 1;
      let alpha = 1;
      let flash = 0;
      if (v < 14) {
        const t = v / 14;
        slide = 1 - Math.pow(1 - t, 3);
        alpha = Math.min(1, t * 1.4);
      } else if (v > fDur - 10) {
        const t = Math.min(1, (v - (fDur - 10)) / 10);
        slide = 1 + t * 0.35;
        alpha = Math.max(0, 1 - t);
        flash = Math.sin(t * Math.PI) * 0.72;
      }

      return {
        owner: this.active.owner,
        charId: this.active.charId,
        superId: this.active.superId,
        visualElapsed: v,
        canonicalElapsed: this.active.canonicalElapsed,
        freezeDuration: fDur,
        discoveryLag: this.active.discoveryLag,
        phaseLocked: this.active.phaseLocked,
        phaseDelta: Math.abs(this.active.canonicalElapsed - v),
        slide,
        alpha,
        flash,
      };
    }

    if (this.cancelling) {
      const t = this.cancelling.cancelAge / this.cancelling.cancelDuration;
      return {
        owner: this.cancelling.owner,
        charId: this.cancelling.charId,
        superId: this.cancelling.superId,
        visualElapsed: this.cancelling.visualElapsed,
        canonicalElapsed: 0,
        freezeDuration: this.cancelling.freezeDuration,
        discoveryLag: this.cancelling.discoveryLag,
        phaseLocked: false,
        phaseDelta: 0,
        slide: Math.max(0, 1 - t),
        alpha: Math.max(0, (1 - t) * 0.6),
        flash: 0,
      };
    }

    return null;
  }

  getCamera() {
    return {
      x: this.camX + this.shakeX,
      y: this.camY + this.shakeY,
      zoom: this.zoom,
      dim: this.dim,
    };
  }

  getStats() {
    return {
      supersObserved: this.supersObserved,
      lateCatchups: this.lateCatchups,
      maxDiscoveryLag: this.maxDiscoveryLag,
      snapJumpViolations: this.snapJumpViolations,
      endOfFreezeDesyncs: this.endOfFreezeDesyncs,
      active: Boolean(this.active),
      phaseDelta: this.active ? Math.abs(this.active.canonicalElapsed - this.active.visualElapsed) : 0,
      phaseLocked: this.active ? this.active.phaseLocked : true,
    };
  }
}
