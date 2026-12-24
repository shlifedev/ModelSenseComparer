// GGPO-style deterministic Rollback Netcode Client (60Hz fixed step, input-only packets, max 8-frame rollback).
//
// High-Latency Overflow Policy (when latency + jitter exceeds 8-frame rollback window):
//   1. Adaptive Input Delay (0..6 frames) estimated from live RTT/2 + jitter EWMA with hysteresis,
//      keeping expected unconfirmed horizon inside 6 frames so 2 frames of rollback headroom absorb loss spikes.
//   2. Smooth Micro-Pacing (GGPO Time-Sync, 50..61.5Hz) that softly stretches simulation intervals
//      as unconfirmed frames approach MAX_ROLLBACK=8, avoiding sudden frozen-screen stutters while
//      still enforcing the hard <=8-frame rollback safety cap.
//   3. Redundant Input Payloads (last 24 local frames per packet) + unacked heartbeat resends so
//      packet loss and out-of-order delivery recover cleanly without deadlocks.

import {
  SIM_STEP_MS,
  MAX_ROLLBACK,
  SNAPSHOT_RING_SIZE,
  REDUNDANT_INPUT_COUNT,
  clampInt,
} from '../core/constants.js';
import { hashSimState } from '../core/hash.js';
import { createInitialSimState, cloneSimState } from '../sim/fighter.js';
import { stepSimulation } from '../sim/simulation.js';

export class RollbackClient {
  constructor(options) {
    this.id = options.id; // 0 (Client A) or 1 (Client B)
    this.name = this.id === 0 ? 'Client A (P1)' : 'Client B (P2)';
    this.localPlayer = this.id;
    this.remotePlayer = 1 - this.id;
    this.network = options.network;
    this.p1Char = options.p1Char || 'kaze';
    this.p2Char = options.p2Char || 'tetsuo';
    this.seed = options.seed ?? 0x51a7f00d;
    this.simOptions = options.simOptions || {};
    this.adaptiveDelayEnabled = options.adaptiveDelay !== false;
    this.fixedInputDelay = options.fixedInputDelay ?? null;

    // Presentation / Verifier hooks
    this.onEventsPredicted = options.onEventsPredicted || null;
    this.onRollback = options.onRollback || null;
    this.onFrameConfirmed = options.onFrameConfirmed || null;

    this.reset();
  }

  reset(newOpts = {}) {
    if (newOpts.p1Char) this.p1Char = newOpts.p1Char;
    if (newOpts.p2Char) this.p2Char = newOpts.p2Char;
    if (newOpts.seed !== undefined) this.seed = newOpts.seed;

    this.state = createInitialSimState(this.p1Char, this.p2Char, this.seed);
    this.snapshots = new Array(SNAPSHOT_RING_SIZE).fill(null);

    this.localInputs = new Map();
    this.remoteConfirmed = new Map();
    this.remotePredicted = new Map();
    this.frameEvents = new Map();
    this.frameHashes = new Map();

    this.confirmedRemoteContig = -1;
    this.confirmedFrame = -1;
    this.lastConfirmedRemoteInput = 0;
    this.latestSentFrame = -1;
    this.remoteAckFrame = -1;
    this.remoteLatestFrame = -1;
    this.remoteAdvantage = 0;
    this.lastPeerSentAt = 0;
    this.lastPacketSendTime = -999;

    // Adaptive delay & RTT/jitter telemetry
    this.inputDelay = this.fixedInputDelay !== null ? this.fixedInputDelay : 0;
    this.rttEstimateMs = 0;
    this.jitterEstimateMs = 0;
    this.lastDelayChangeFrame = -100;
    this.effectiveHz = 60;
    this.accumulatorMs = 0;
    this.lastTickMs = 0;

    // Rollback telemetry
    this.totalRollbacks = 0;
    this.maxRollbackDepth = 0;
    this.lastRollbackDepth = 0;
    this.pendingGraphRollbackDepth = 0;
    this.stalledTicks = 0;
    this.rollbackHistory = []; // Array of { frame, depth, inputDelay, unconfirmed }
    this.lastConfirmedHash = hashSimState(this.state);
  }

  saveSnapshot(frame, state) {
    this.snapshots[frame % SNAPSHOT_RING_SIZE] = {
      frame,
      state: cloneSimState(state),
    };
  }

  loadSnapshot(frame) {
    const slot = this.snapshots[frame % SNAPSHOT_RING_SIZE];
    if (!slot || slot.frame !== frame) {
      throw new Error(
        `[${this.name}] Missing snapshot for rollback frame ${frame} (slot has ${slot ? slot.frame : 'null'}, localFrame=${this.state.frame}, confirmed=${this.confirmedFrame})`
      );
    }
    return cloneSimState(slot.state);
  }

  getUnconfirmedDepth() {
    return Math.max(0, this.state.frame - (this.confirmedFrame + 1));
  }

  // Smoothly adapt input delay from measured network RTT + jitter (or known FakeNetwork config hint during warmup)
  updateAdaptiveDelay() {
    if (this.fixedInputDelay !== null) {
      this.inputDelay = this.fixedInputDelay;
      return;
    }
    if (!this.adaptiveDelayEnabled) {
      this.inputDelay = 0;
      return;
    }
    const localFrame = this.state.frame;
    // Allow quick initial adaptation on frame 0..10 using RTT estimate once packets arrive, then apply 45f hysteresis
    if (localFrame > 10 && localFrame - this.lastDelayChangeFrame < 45) return;

    const oneWayMs = this.rttEstimateMs > 0 ? this.rttEstimateMs * 0.5 : (this.network ? this.network.latencyMs : 0);
    const jitterMs = this.rttEstimateMs > 0 ? this.jitterEstimateMs : (this.network ? this.network.jitterMs * 0.6 : 0);
    const lossBonus = this.network && this.network.lossPct >= 8 ? 1.0 : this.network && this.network.lossPct >= 4 ? 0.5 : 0;

    const effectiveFrames = (oneWayMs + jitterMs * 0.85) / SIM_STEP_MS + lossBonus;

    // Keep expected unconfirmed frames <= ~5.5 so MAX_ROLLBACK=8 retains 2.5 frames of burst headroom!
    let targetDelay = 0;
    if (effectiveFrames > 5.2) {
      targetDelay = clampInt(Math.ceil(effectiveFrames - 5.2), 0, 6);
    } else if (effectiveFrames > 2.8) {
      targetDelay = 1;
    }

    if (localFrame <= 4) {
      // Initial warmup jump so high-latency sessions start smoothly without immediate stall
      if (targetDelay !== this.inputDelay) {
        this.inputDelay = targetDelay;
        this.lastDelayChangeFrame = localFrame;
      }
      return;
    }

    if (targetDelay > this.inputDelay) {
      this.inputDelay++;
      this.lastDelayChangeFrame = localFrame;
    } else if (targetDelay < this.inputDelay && effectiveFrames < 5.2 + this.inputDelay - 1.2) {
      // Hysteresis before stepping down to prevent oscillation
      this.inputDelay--;
      this.lastDelayChangeFrame = localFrame;
    }
  }

  // Compute current simulation step interval in ms (Smooth Micro-Pacing / GGPO Time-Sync)
  getStepIntervalMs() {
    const unconfirmed = this.getUnconfirmedDepth();
    const localAdv = this.state.frame - (this.remoteLatestFrame + 1);
    const advDiff = localAdv - this.remoteAdvantage;

    let stepMs = SIM_STEP_MS; // 16.6667 ms (60 Hz)

    // Smooth dilation as unconfirmed horizon approaches MAX_ROLLBACK (8)
    if (unconfirmed >= MAX_ROLLBACK - 1) {
      stepMs = SIM_STEP_MS * 1.18; // ~50.8 Hz soft slow-down
    } else if (unconfirmed >= MAX_ROLLBACK - 2) {
      stepMs = SIM_STEP_MS * 1.08; // ~55.5 Hz gentle ease
    } else if (advDiff > 1.5) {
      // Time-sync: slightly slow down the client running further ahead
      stepMs = SIM_STEP_MS * 1.035; // ~58 Hz
    } else if (advDiff < -1.5 && unconfirmed <= 3) {
      // Gently catch up if behind peer
      stepMs = SIM_STEP_MS * 0.975; // ~61.5 Hz
    }

    this.effectiveHz = 1000 / stepMs;
    return stepMs;
  }

  // Poll FakeNetwork for remote packets, update RTT/jitter, run rollback if mispredicted, and commit confirmed frames.
  receivePackets(nowMs) {
    if (!this.network) return 0;
    const packets = this.network.poll(this.id, nowMs);
    if (packets.length === 0) return 0;

    let earliestMismatch = Infinity;

    for (let i = 0; i < packets.length; i++) {
      const pkt = packets[i].payload;
      this.lastPeerSentAt = pkt.sentAt;

      // Update RTT & jitter EWMA from echoed timestamp
      if (pkt.echoSentAt > 0) {
        const sampleRtt = Math.max(0, nowMs - pkt.echoSentAt);
        if (this.rttEstimateMs === 0) {
          this.rttEstimateMs = sampleRtt;
        } else {
          const diff = Math.abs(sampleRtt - this.rttEstimateMs);
          this.jitterEstimateMs = this.jitterEstimateMs * 0.8 + diff * 0.2;
          this.rttEstimateMs = this.rttEstimateMs * 0.8 + sampleRtt * 0.2;
        }
      }

      if (pkt.ackFrame > this.remoteAckFrame) this.remoteAckFrame = pkt.ackFrame;
      if (pkt.latestFrame > this.remoteLatestFrame) this.remoteLatestFrame = pkt.latestFrame;
      this.remoteAdvantage = pkt.advantage;

      const inputs = pkt.inputs;
      for (let j = 0; j < inputs.length; j++) {
        const { frame, bits } = inputs[j];
        if (!this.remoteConfirmed.has(frame)) {
          this.remoteConfirmed.set(frame, bits);
          // Did we already simulate this frame with a wrong prediction?
          if (frame < this.state.frame) {
            const pred = this.remotePredicted.get(frame);
            if (pred !== bits && frame < earliestMismatch) {
              earliestMismatch = frame;
            }
          }
        }
      }
    }

    // Advance contiguous confirmed remote frontier
    while (this.remoteConfirmed.has(this.confirmedRemoteContig + 1)) {
      this.confirmedRemoteContig++;
      this.lastConfirmedRemoteInput = this.remoteConfirmed.get(this.confirmedRemoteContig);
    }

    let rollbackDepth = 0;

    // Execute rollback if any already-simulated frame had a misprediction!
    if (earliestMismatch < this.state.frame) {
      const targetFrame = this.state.frame;
      rollbackDepth = targetFrame - earliestMismatch;
      this.totalRollbacks++;
      this.lastRollbackDepth = rollbackDepth;
      if (rollbackDepth > this.pendingGraphRollbackDepth) this.pendingGraphRollbackDepth = rollbackDepth;
      if (rollbackDepth > this.maxRollbackDepth) this.maxRollbackDepth = rollbackDepth;

      // Restore authoritative snapshot at earliestMismatch and resimulate up to targetFrame - 1
      this.state = this.loadSnapshot(earliestMismatch);
      const resimEvents = [];

      for (let f = earliestMismatch; f < targetFrame; f++) {
        this.saveSnapshot(f, this.state);
        const localBits = this.localInputs.get(f) ?? 0;
        const remoteBits = this.remoteConfirmed.has(f)
          ? this.remoteConfirmed.get(f)
          : this.predictRemoteForFrame(f);
        this.remotePredicted.set(f, remoteBits);

        const p1Bits = this.localPlayer === 0 ? localBits : remoteBits;
        const p2Bits = this.localPlayer === 0 ? remoteBits : localBits;
        const res = stepSimulation(this.state, p1Bits, p2Bits, this.simOptions);
        this.frameEvents.set(f, res.events);
        this.frameHashes.set(f, hashSimState(this.state));
        for (let e = 0; e < res.events.length; e++) {
          resimEvents.push(res.events[e]);
        }
      }

      if (this.onRollback) {
        this.onRollback({
          clientId: this.id,
          fromFrame: earliestMismatch,
          toFrame: targetFrame,
          depth: rollbackDepth,
          events: resimEvents,
          state: this.state,
        });
      }
    }

    this.commitConfirmedFrames();
    return rollbackDepth;
  }

  predictRemoteForFrame(frame) {
    // Repeat most recent confirmed remote input at or before `frame`
    for (let f = Math.min(frame - 1, this.confirmedRemoteContig); f >= 0; f--) {
      if (this.remoteConfirmed.has(f)) return this.remoteConfirmed.get(f);
    }
    return this.lastConfirmedRemoteInput;
  }

  commitConfirmedFrames() {
    const maxConfirmable = Math.min(this.state.frame - 1, this.confirmedRemoteContig);
    while (this.confirmedFrame < maxConfirmable) {
      const cf = this.confirmedFrame + 1;
      if (!this.localInputs.has(cf) || !this.remoteConfirmed.has(cf)) break;
      this.confirmedFrame = cf;
      const hash = this.frameHashes.get(cf);
      const events = this.frameEvents.get(cf) || [];
      this.lastConfirmedHash = hash;

      if (this.onFrameConfirmed) {
        this.onFrameConfirmed({
          clientId: this.id,
          frame: cf,
          hash,
          events,
        });
      }

      // Prune ancient history well behind confirmedFrame to keep O(1) memory
      const pruneFrame = cf - 48;
      if (pruneFrame >= 0) {
        this.localInputs.delete(pruneFrame);
        this.remoteConfirmed.delete(pruneFrame);
        this.remotePredicted.delete(pruneFrame);
        this.frameEvents.delete(pruneFrame);
        this.frameHashes.delete(pruneFrame);
      }
    }
  }

  sendInputPacket(nowMs) {
    if (!this.network || this.latestSentFrame < 0) return;
    const inputs = [];
    const startF = Math.max(0, this.latestSentFrame - REDUNDANT_INPUT_COUNT + 1);
    for (let f = startF; f <= this.latestSentFrame; f++) {
      if (this.localInputs.has(f)) {
        inputs.push({ frame: f, bits: this.localInputs.get(f) });
      }
    }
    const localAdv = this.state.frame - (this.remoteLatestFrame + 1);
    this.network.send(
      this.id,
      this.remotePlayer,
      {
        ackFrame: this.confirmedRemoteContig,
        latestFrame: this.latestSentFrame,
        advantage: localAdv,
        echoSentAt: this.lastPeerSentAt,
        inputs,
      },
      nowMs
    );
    this.lastPacketSendTime = nowMs;
  }

  // Stamp local input(s) for `localFrame + inputDelay` using either a raw bitmask or a deterministic tape function `(frame) => bits`.
  stampLocalInputs(inputSource, nowMs) {
    this.updateAdaptiveDelay();
    const targetFrame = Math.max(this.state.frame, this.state.frame + this.inputDelay);
    let added = false;
    while (this.latestSentFrame < targetFrame) {
      const f = this.latestSentFrame + 1;
      const bits = typeof inputSource === 'function' ? inputSource(f) : inputSource;
      this.localInputs.set(f, bits & 0x7f);
      this.latestSentFrame = f;
      added = true;
    }
    // Always transmit when new inputs were stamped OR heartbeat resend if unacked inputs exist
    if (added || (this.remoteAckFrame < this.latestSentFrame && nowMs - this.lastPacketSendTime >= SIM_STEP_MS * 0.9)) {
      this.sendInputPacket(nowMs);
    }
  }

  // Attempt to advance simulation by 1 frame (60Hz step).
  // Returns { stepped: boolean, rollbackDepth: number, stalled: boolean, frame: number }
  stepFrame(inputSource, nowMs) {
    const rbDepth = this.receivePackets(nowMs);
    this.stampLocalInputs(inputSource, nowMs);

    // Hard safety cap: NEVER advance beyond MAX_ROLLBACK (8) unconfirmed frames!
    const unconfirmed = this.getUnconfirmedDepth();
    if (unconfirmed >= MAX_ROLLBACK) {
      this.stalledTicks++;
      // Keep heartbeating redundant packets so loss bursts clear promptly
      if (nowMs - this.lastPacketSendTime >= SIM_STEP_MS * 0.9) {
        this.sendInputPacket(nowMs);
      }
      this.recordHistory(rbDepth);
      return { stepped: false, rollbackDepth: rbDepth, stalled: true, frame: this.state.frame };
    }

    const f = this.state.frame;
    this.saveSnapshot(f, this.state);

    const localBits = this.localInputs.get(f) ?? 0;
    const isRemoteConfirmed = this.remoteConfirmed.has(f);
    const remoteBits = isRemoteConfirmed ? this.remoteConfirmed.get(f) : this.predictRemoteForFrame(f);
    this.remotePredicted.set(f, remoteBits);

    const p1Bits = this.localPlayer === 0 ? localBits : remoteBits;
    const p2Bits = this.localPlayer === 0 ? remoteBits : localBits;

    const res = stepSimulation(this.state, p1Bits, p2Bits, this.simOptions);
    this.frameEvents.set(f, res.events);
    this.frameHashes.set(f, hashSimState(this.state));

    if (this.onEventsPredicted && res.events.length > 0) {
      this.onEventsPredicted({
        clientId: this.id,
        frame: f,
        confirmedNow: isRemoteConfirmed && f <= this.confirmedRemoteContig,
        events: res.events,
        state: this.state,
      });
    }

    this.commitConfirmedFrames();
    this.recordHistory(rbDepth);

    return { stepped: true, rollbackDepth: rbDepth, stalled: false, frame: f };
  }

  // Real-time update called at display rate (requestAnimationFrame) with smooth micro-pacing!
  updateRealtime(nowMs, dtMs, inputSource) {
    if (this.lastTickMs === 0) this.lastTickMs = nowMs;
    const clampedDt = Math.min(dtMs, 50); // Avoid spiral of death on tab switch
    this.accumulatorMs += clampedDt;

    // Always poll arriving packets promptly even between sim ticks
    let maxRb = this.receivePackets(nowMs);
    let steps = 0;

    // Limit to at most 2 sim steps per display frame for smoothness
    while (steps < 2) {
      const interval = this.getStepIntervalMs();
      if (this.accumulatorMs < interval) break;
      this.accumulatorMs -= interval;
      const res = this.stepFrame(inputSource, nowMs);
      if (res.rollbackDepth > maxRb) maxRb = res.rollbackDepth;
      if (res.stalled) {
        // Clamp accumulator so we don't burst-jump when packet arrives!
        this.accumulatorMs = Math.min(this.accumulatorMs, interval * 0.5);
        break;
      }
      steps++;
    }

    // If no sim step ran this display frame, still heartbeat unacked inputs
    if (steps === 0 && this.remoteAckFrame < this.latestSentFrame && nowMs - this.lastPacketSendTime >= SIM_STEP_MS) {
      this.sendInputPacket(nowMs);
    }

    this.lastTickMs = nowMs;
    return { steps, rollbackDepth: maxRb };
  }

  recordHistory(depth) {
    const recordedDepth = Math.max(depth, this.pendingGraphRollbackDepth);
    this.pendingGraphRollbackDepth = 0;
    this.rollbackHistory.push({
      frame: this.state.frame,
      depth: recordedDepth,
      inputDelay: this.inputDelay,
      unconfirmed: this.getUnconfirmedDepth(),
    });
    if (this.rollbackHistory.length > 200) {
      this.rollbackHistory.shift();
    }
  }

  getTelemetry() {
    return {
      id: this.id,
      name: this.name,
      localFrame: this.state.frame,
      confirmedFrame: this.confirmedFrame,
      unconfirmed: this.getUnconfirmedDepth(),
      inputDelay: this.inputDelay,
      effectiveHz: this.effectiveHz,
      rttMs: this.rttEstimateMs,
      jitterMs: this.jitterEstimateMs,
      totalRollbacks: this.totalRollbacks,
      maxRollbackDepth: this.maxRollbackDepth,
      lastRollbackDepth: this.lastRollbackDepth,
      stalledTicks: this.stalledTicks,
      lastConfirmedHash: this.lastConfirmedHash,
    };
  }
}
