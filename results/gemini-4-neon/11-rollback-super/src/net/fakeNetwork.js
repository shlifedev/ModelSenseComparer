// Configurable bidirectional Fake Network simulator between Client A (0) and Client B (1).
// Simulates one-way latency (0~200ms), random jitter (allowing out-of-order arrival),
// and packet loss (0~15%), using a deterministic seedable PRNG.

import { createPRNG } from '../core/prng.js';

export class FakeNetwork {
  constructor(options = {}) {
    this.latencyMs = options.latencyMs ?? 0;
    this.jitterMs = options.jitterMs ?? 0;
    this.lossPct = options.lossPct ?? 0;
    this.prng = createPRNG(options.seed ?? 0xc0ffee42);

    this.queues = [[], []]; // queues[to]: in-flight packets addressed to `to`
    this.seq = 1;

    // Telemetry & visual pulse feed
    this.sentCount = 0;
    this.deliveredCount = 0;
    this.droppedCount = 0;
    this.outOfOrderCount = 0;
    this.lastDeliveredSeq = [0, 0];
    this.visualPulses = []; // Recent in-flight & dropped packets for UI link visualizer
  }

  configure({ latencyMs, jitterMs, lossPct }) {
    if (typeof latencyMs === 'number') this.latencyMs = Math.max(0, Math.min(200, latencyMs));
    if (typeof jitterMs === 'number') this.jitterMs = Math.max(0, Math.min(80, jitterMs));
    if (typeof lossPct === 'number') this.lossPct = Math.max(0, Math.min(15, lossPct));
  }

  reset(seed = 0xc0ffee42) {
    this.prng = createPRNG(seed);
    this.queues = [[], []];
    this.seq = 1;
    this.sentCount = 0;
    this.deliveredCount = 0;
    this.droppedCount = 0;
    this.outOfOrderCount = 0;
    this.lastDeliveredSeq = [0, 0];
    this.visualPulses = [];
  }

  send(from, to, payload, nowMs) {
    this.sentCount++;
    const seq = this.seq++;

    // Roll packet loss
    const dropped = this.lossPct > 0 && this.prng.nextFloat() * 100 < this.lossPct;
    // Triangular-ish jitter centered around 0 in [-jitterMs, +jitterMs]
    const jitter =
      this.jitterMs > 0
        ? ((this.prng.nextFloat() + this.prng.nextFloat()) - 1) * this.jitterMs
        : 0;
    const transitMs = Math.max(0, this.latencyMs + jitter);
    const deliverAt = nowMs + transitMs;

    // Record compact visual pulse (bounded array)
    if (this.visualPulses.length > 64) {
      this.visualPulses.splice(0, this.visualPulses.length - 48);
    }
    this.visualPulses.push({
      from,
      to,
      sentAt: nowMs,
      deliverAt: dropped ? nowMs + Math.max(40, transitMs * 0.55) : Math.max(nowMs + 28, deliverAt),
      dropped,
    });

    if (dropped) {
      this.droppedCount++;
      return false;
    }

    // Clone payload inputs lightly so caller cannot mutate in-flight packet
    const packet = {
      seq,
      from,
      to,
      sentAt: nowMs,
      deliverAt,
      payload: {
        ackFrame: payload.ackFrame,
        latestFrame: payload.latestFrame,
        advantage: payload.advantage,
        echoSentAt: payload.echoSentAt,
        sentAt: nowMs,
        inputs: payload.inputs.slice(),
      },
    };
    this.queues[to].push(packet);
    return true;
  }

  poll(to, nowMs) {
    const q = this.queues[to];
    if (q.length === 0) return [];
    const ready = [];
    const remaining = [];
    for (let i = 0; i < q.length; i++) {
      if (q[i].deliverAt <= nowMs) {
        ready.push(q[i]);
      } else {
        remaining.push(q[i]);
      }
    }
    this.queues[to] = remaining;

    if (ready.length > 1) {
      ready.sort((a, b) => a.deliverAt - b.deliverAt || a.seq - b.seq);
    }

    for (let i = 0; i < ready.length; i++) {
      this.deliveredCount++;
      if (ready[i].seq < this.lastDeliveredSeq[to]) {
        this.outOfOrderCount++;
      } else {
        this.lastDeliveredSeq[to] = ready[i].seq;
      }
    }
    return ready;
  }

  getVisualPulses(nowMs) {
    // Prune expired pulses
    const active = [];
    for (let i = 0; i < this.visualPulses.length; i++) {
      const p = this.visualPulses[i];
      const endT = p.dropped ? p.deliverAt + 220 : p.deliverAt + 30;
      if (nowMs <= endT) {
        active.push(p);
      }
    }
    this.visualPulses = active;
    return active;
  }

  getStats() {
    return {
      latencyMs: this.latencyMs,
      jitterMs: this.jitterMs,
      lossPct: this.lossPct,
      sent: this.sentCount,
      delivered: this.deliveredCount,
      dropped: this.droppedCount,
      outOfOrder: this.outOfOrderCount,
      inFlightAtoB: this.queues[1].length,
      inFlightBtoA: this.queues[0].length,
    };
  }
}
