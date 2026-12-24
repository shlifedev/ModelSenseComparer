(function (root) {
  'use strict';

  const RBF = (root.RBF = root.RBF || {});
  const { nextRand } = RBF;

  // Bidirectional fake UDP network carrying ONLY input packets (with GGPO redundant history!)
  function createFakeNetwork(opts) {
    const o = opts || {};
    return {
      latencyMs: o.latencyMs !== undefined ? o.latencyMs : 120,
      jitterMs: o.jitterMs !== undefined ? o.jitterMs : 30,
      lossPct: o.lossPct !== undefined ? o.lossPct : 5,
      seed: (o.seed >>> 0) || 0x2468ace1,
      nowMs: 0,
      queues: [[], []], // queues[targetSlot] holds in-flight packets arriving at targetSlot
      stats: {
        sent: 0,
        delivered: 0,
        dropped: 0,
        lastDelayMs: [0, 0],
        smoothedDelayMs: [o.latencyMs !== undefined ? o.latencyMs : 120, o.latencyMs !== undefined ? o.latencyMs : 120],
        inFlightMax: 0,
      },
    };
  }

  function setParams(net, latencyMs, jitterMs, lossPct) {
    net.latencyMs = Math.max(0, Math.min(200, latencyMs));
    net.jitterMs = Math.max(0, Math.min(100, jitterMs));
    net.lossPct = Math.max(0, Math.min(15, lossPct));
  }

  function sendPacket(net, fromSlot, packet) {
    const toSlot = 1 - fromSlot;
    net.stats.sent++;

    // Loss roll (0..9999 vs lossPct*100)
    net.seed = nextRand(net.seed);
    const lossRoll = net.seed % 10000;
    if (lossRoll < Math.round(net.lossPct * 100)) {
      net.stats.dropped++;
      return false;
    }

    // Jitter in [-jitterMs, +jitterMs]
    net.seed = nextRand(net.seed);
    const jRange = Math.max(0, net.jitterMs);
    const jOffset = jRange > 0 ? (net.seed % (jRange * 2 + 1)) - jRange : 0;
    const delayMs = Math.max(0, net.latencyMs + jOffset);
    net.stats.lastDelayMs[toSlot] = delayMs;
    net.stats.smoothedDelayMs[toSlot] = net.stats.smoothedDelayMs[toSlot] * 0.85 + delayMs * 0.15;

    // Deep-copy packet payload (pure input values only — no sim state!)
    const copy = {
      fromSlot,
      latestFrame: packet.latestFrame,
      startFrame: packet.startFrame,
      inputs: packet.inputs.slice(),
      sentAtMs: net.nowMs,
      arriveAtMs: net.nowMs + delayMs,
      delayMs,
    };

    const q = net.queues[toSlot];
    q.push(copy);
    if (q.length > net.stats.inFlightMax) net.stats.inFlightMax = q.length;
    return true;
  }

  function advanceAndReceive(net, targetSlot, nowMs) {
    net.nowMs = nowMs;
    const q = net.queues[targetSlot];
    const ready = [];
    const remaining = [];
    for (let i = 0; i < q.length; i++) {
      if (q[i].arriveAtMs <= nowMs) {
        ready.push(q[i]);
        net.stats.delivered++;
      } else {
        remaining.push(q[i]);
      }
    }
    net.queues[targetSlot] = remaining;
    // Sort by arrival then frame for determinism
    ready.sort((a, b) => a.arriveAtMs - b.arriveAtMs || a.latestFrame - b.latestFrame);
    return ready;
  }

  function resetStats(net) {
    net.queues = [[], []];
    net.stats.sent = 0;
    net.stats.delivered = 0;
    net.stats.dropped = 0;
    net.stats.inFlightMax = 0;
  }

  RBF.Net = {
    createFakeNetwork,
    setParams,
    sendPacket,
    advanceAndReceive,
    resetStats,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { Net: RBF.Net };
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
