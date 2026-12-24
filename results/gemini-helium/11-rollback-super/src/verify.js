(function (root) {
  'use strict';

  const RBF = (root.RBF = root.RBF || {});
  const { C, Sim, Net, Rollback, Presentation, FIGHTERS, nextRand } = RBF;
  const { BTN, MAX_ROLLBACK } = C;

  // Deterministic fighting-game biased random input generator (covers movement, guards,
  // attacks, throws, specials, and super inputs across 10,000+ frames!)
  function createRandomInputStream(seed) {
    let rng = (seed >>> 0) || 0x7a2b9c1d;
    let holdMask = 0;
    let holdLeft = 0;

    return function nextInput() {
      if (holdLeft > 0) {
        holdLeft--;
        // Occasional button tap during held direction for natural cancels & specials!
        rng = nextRand(rng);
        const br = rng % 100;
        let tap = 0;
        if (br < 8) tap = BTN.LIGHT;
        else if (br < 14) tap = BTN.MEDIUM;
        else if (br < 19) tap = BTN.HEAVY;
        else if (br < 22) tap = BTN.SUPER;
        else if (br < 25) tap = BTN.THROW;
        return holdMask | tap;
      }

      rng = nextRand(rng);
      const action = rng % 100;
      rng = nextRand(rng);
      holdLeft = 2 + (rng % 14);

      if (action < 22) holdMask = BTN.RIGHT;
      else if (action < 44) holdMask = BTN.LEFT;
      else if (action < 56) holdMask = BTN.DOWN | BTN.LEFT; // crouch block
      else if (action < 68) holdMask = BTN.DOWN | BTN.RIGHT; // crouch / motion seed
      else if (action < 75) holdMask = BTN.UP | BTN.RIGHT;
      else if (action < 82) holdMask = BTN.UP | BTN.LEFT;
      else if (action < 90) holdMask = BTN.DOWN;
      else holdMask = 0;

      rng = nextRand(rng);
      const atkRoll = rng % 100;
      let atk = 0;
      if (atkRoll < 20) atk = BTN.LIGHT;
      else if (atkRoll < 38) atk = BTN.MEDIUM;
      else if (atkRoll < 52) atk = BTN.HEAVY;
      else if (atkRoll < 60) atk = BTN.THROW;
      else if (atkRoll < 70) atk = BTN.SUPER;
      return holdMask | atk;
    };
  }

  function createVerifyRunner(opts) {
    const o = opts || {};
    const totalFrames = o.totalFrames || 10000;
    const latencyMs = o.latencyMs !== undefined ? o.latencyMs : 120;
    const jitterMs = o.jitterMs !== undefined ? o.jitterMs : 30;
    const lossPct = o.lossPct !== undefined ? o.lossPct : 5;
    const simOpts = { p1Id: 'kaze', p2Id: 'kraig', autoLoop: true, startImmediately: true };

    const refState = Sim.createInitialState(simOpts);
    const refHashes = new Array(totalFrames);
    const refAudioKeys = new Set();
    const refAudioList = [];

    const net = Net.createFakeNetwork({
      latencyMs,
      jitterMs,
      lossPct,
      seed: 0xc0ffee42,
    });

    const c0 = Rollback.createClientSession(0, { simOpts, initialDelay: 0, adaptiveDelay: false });
    const c1 = Rollback.createClientSession(1, { simOpts, initialDelay: 0, adaptiveDelay: false });
    const p0 = Presentation.createPresentation(0, null, { liveAudio: false });
    const p1 = Presentation.createPresentation(1, null, { liveAudio: false });
    Presentation.attachToClient(p0, c0);
    Presentation.attachToClient(p1, c1);

    const hashes0 = new Array(totalFrames);
    const hashes1 = new Array(totalFrames);
    let hashMismatches = 0;
    let firstMismatchFrame = -1;
    let snapChecks = 0;
    let snapMismatches = 0;

    // Hook confirmed frame hash capture on top of presentation confirmation
    const origConfirm0 = c0.onConfirmedFrame;
    c0.onConfirmedFrame = (frame, hash, evs) => {
      if (frame < totalFrames) hashes0[frame] = hash;
      origConfirm0(frame, hash, evs);
    };
    const origConfirm1 = c1.onConfirmedFrame;
    c1.onConfirmedFrame = (frame, hash, evs) => {
      if (frame < totalFrames) hashes1[frame] = hash;
      origConfirm1(frame, hash, evs);
    };

    const nextP1 = createRandomInputStream(0x1111aaaa);
    const nextP2 = createRandomInputStream(0x2222bbbb);
    const p1Inputs = [];
    const p2Inputs = [];

    // Pre-generate all 10,000 frame inputs identically for REF, P1, and P2!
    for (let f = 0; f < totalFrames; f++) {
      p1Inputs.push(nextP1());
      p2Inputs.push(nextP2());
    }

    // Run ground-truth zero-latency Reference Simulation
    for (let f = 0; f < totalFrames; f++) {
      const evs = [];
      Sim.simStep(refState, p1Inputs[f], p2Inputs[f], evs);
      refHashes[f] = Sim.hashState(refState);
      for (let i = 0; i < evs.length; i++) {
        if (evs[i].soundId) {
          refAudioKeys.add(evs[i].key);
          refAudioList.push(evs[i].key);
        }
      }
      // Sample snapshot save/load determinism every 200 frames
      if (f % 200 === 0) {
        snapChecks++;
        const saved = Sim.saveState(refState);
        const restored = Sim.createInitialState(simOpts);
        Sim.loadState(restored, saved);
        if (Sim.hashState(restored) !== refHashes[f]) snapMismatches++;
      }
    }

    let nowMs = 0;
    let tickCount = 0;
    let maxTicks = totalFrames * 8; // generous ceiling for high-latency pacing
    let done = false;
    let tStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let result = null;

    function stepChunk(ticksPerChunk) {
      if (done) return result;

      for (let i = 0; i < ticksPerChunk; i++) {
        if (c0.lastConfirmedFrame >= totalFrames - 1 && c1.lastConfirmedFrame >= totalFrames - 1) {
          finish();
          return result;
        }
        if (tickCount >= maxTicks) {
          finish();
          return result;
        }

        // Schedule immutable canonical inputs for upcoming frames
        if (c0.frame < totalFrames) Rollback.setLocalInput(c0, c0.frame, p1Inputs[c0.frame]);
        if (c1.frame < totalFrames) Rollback.setLocalInput(c1, c1.frame, p2Inputs[c1.frame]);

        // Advance fake network clock by 1/60s (16.6667ms)
        nowMs += 1000 / 60;

        // Always send redundant UDP packets every tick (prevents deadlock even under cap/burst loss!)
        const pkt0 = Rollback.buildOutgoingPacket(c0);
        if (pkt0) Net.sendPacket(net, 0, pkt0);
        const pkt1 = Rollback.buildOutgoingPacket(c1);
        if (pkt1) Net.sendPacket(net, 1, pkt1);

        // Deliver arrived packets
        const recv0 = Net.advanceAndReceive(net, 0, nowMs);
        if (recv0.length > 0) Rollback.receivePackets(c0, recv0);
        const recv1 = Net.advanceAndReceive(net, 1, nowMs);
        if (recv1.length > 0) Rollback.receivePackets(c1, recv1);

        // Step both clients independently
        const can0 = c0.frame < totalFrames;
        const can1 = c1.frame < totalFrames;
        Rollback.stepClientTick(c0, net, can0);
        Rollback.stepClientTick(c1, net, can1);
        Presentation.stepPresentation(p0, c0.simState);
        Presentation.stepPresentation(p1, c1.simState);
        tickCount++;
      }
      return null;
    }

    function countDuplicates(list) {
      const seen = new Set();
      let dup = 0;
      for (let i = 0; i < list.length; i++) {
        const k = list[i].key;
        if (seen.has(k)) dup++;
        else seen.add(k);
      }
      return dup;
    }

    function countAudioDiff(refSet, clientList, maxFrame) {
      const cSet = new Set();
      for (let i = 0; i < clientList.length; i++) {
        if (clientList[i].frame <= maxFrame) cSet.add(clientList[i].key);
      }
      let missing = 0;
      let extra = 0;
      for (const k of refSet) {
        if (!cSet.has(k)) missing++;
      }
      for (const k of cSet) {
        if (!refSet.has(k)) extra++;
      }
      return { missing, extra };
    }

    function finish() {
      done = true;
      const elapsedMs = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - tStart);

      // Flush final presentation dissolve frames
      for (let i = 0; i < 30; i++) {
        Presentation.stepPresentation(p0, c0.simState);
        Presentation.stepPresentation(p1, c1.simState);
      }

      const confirmedCount = Math.min(totalFrames, c0.lastConfirmedFrame + 1, c1.lastConfirmedFrame + 1);
      for (let f = 0; f < confirmedCount; f++) {
        if (hashes0[f] !== refHashes[f] || hashes1[f] !== refHashes[f]) {
          hashMismatches++;
          if (firstMismatchFrame === -1) firstMismatchFrame = f;
        }
      }

      const dup0 = countDuplicates(p0.confirmedAudioList);
      const dup1 = countDuplicates(p1.confirmedAudioList);
      const diff0 = countAudioDiff(refAudioKeys, p0.confirmedAudioList, totalFrames - 1);
      const diff1 = countAudioDiff(refAudioKeys, p1.confirmedAudioList, totalFrames - 1);

      const maxRb0 = c0.maxRollbackDepth;
      const maxRb1 = c1.maxRollbackDepth;
      const totalRb = c0.rollbackCount + c1.rollbackCount;
      const totalCancelled = p0.stats.cancelled + p1.stats.cancelled;
      const staleVfx = p0.vfx.filter((v) => v.cancelling).length + p1.vfx.filter((v) => v.cancelling).length;
      const supers0 = p0.confirmedAudioList.filter((e) => e.kind === 'super_start').length;
      const supers1 = p1.confirmedAudioList.filter((e) => e.kind === 'super_start').length;
      const kazeSuperDur = FIGHTERS.kaze.moves.super.superDuration;
      const kraigSuperDur = FIGHTERS.kraig.moves.super.superDuration;

      const checks = [
        {
          name: '확정 프레임 상태 해시 일치 (REF == P1 == P2)',
          pass: confirmedCount === totalFrames && hashMismatches === 0,
          measured: `${confirmedCount - hashMismatches}/${totalFrames} (불일치 ${hashMismatches}건${firstMismatchFrame >= 0 ? `, 첫 프레임 ${firstMismatchFrame}` : ''})`,
          expected: `${totalFrames}/${totalFrames} (불일치 0건)`,
        },
        {
          name: '확정 소리 이벤트 중복 (P1 / P2)',
          pass: dup0 === 0 && dup1 === 0,
          measured: `P1 ${dup0}건 / P2 ${dup1}건 (중복 차단 ${p0.stats.audioDuplicatesBlocked + p1.stats.audioDuplicatesBlocked}건)`,
          expected: 'P1 0건 / P2 0건',
        },
        {
          name: '확정 소리 이벤트 누락/초과 (REF 대비)',
          pass: diff0.missing === 0 && diff0.extra === 0 && diff1.missing === 0 && diff1.extra === 0 && refAudioKeys.size > 0,
          measured: `기준 ${refAudioKeys.size}건 · P1(누락 ${diff0.missing}/초과 ${diff0.extra}) · P2(누락 ${diff1.missing}/초과 ${diff1.extra})`,
          expected: '누락 0 / 초과 0',
        },
        {
          name: '최대 롤백 깊이 상한 (<= 8f)',
          pass: maxRb0 <= MAX_ROLLBACK && maxRb1 <= MAX_ROLLBACK && totalRb > 0,
          measured: `P1 최대 ${maxRb0}f / P2 최대 ${maxRb1}f (총 롤백 ${totalRb}회)`,
          expected: `1..${MAX_ROLLBACK}f`,
        },
        {
          name: '예측 취소 이벤트 및 잔존 이펙트 정리',
          pass: totalCancelled > 0 && staleVfx === 0,
          measured: `취소 ${totalCancelled}건 · 잔존 취소 VFX ${staleVfx}건`,
          expected: '취소 > 0, 잔존 0건',
        },
        {
          name: '스냅샷 저장/복원 결정론 (200f 간격 샘플)',
          pass: snapChecks > 0 && snapMismatches === 0,
          measured: `${snapChecks - snapMismatches}/${snapChecks} 일치`,
          expected: '불일치 0건',
        },
        {
          name: '초필살기 발동 및 연출 길이 (>= 2.0초)',
          pass: supers0 >= 1 && supers1 >= 1 && kazeSuperDur >= 120 && kraigSuperDur >= 120,
          measured: `발동 P1 ${supers0}회/P2 ${supers1}회 · 카제 ${kazeSuperDur}f(${(kazeSuperDur / 60).toFixed(2)}s) / 크라이그 ${kraigSuperDur}f(${(kraigSuperDur / 60).toFixed(2)}s)`,
          expected: '발동 >= 1회, 길이 >= 120f (2.00s)',
        },
        {
          name: '초필살기 지연 수렴 (최종 컷인 어긋남 0f)',
          pass: p0.superVis.caughtUp && p1.superVis.caughtUp,
          measured: `지연 수렴 P1 ${p0.stats.superLateCaughtUp}회(최대 ${p0.superVis.maxDesyncSeen}f) / P2 ${p1.stats.superLateCaughtUp}회(최대 ${p1.superVis.maxDesyncSeen}f)`,
          expected: '수렴 완료 (어긋남 0f)',
        },
      ];

      result = {
        done: true,
        allPass: checks.every((ch) => ch.pass),
        checks,
        meta: {
          totalFrames,
          confirmedCount,
          ticks: tickCount,
          elapsedMs,
          latencyMs,
          jitterMs,
          lossPct,
          packetsSent: net.stats.sent,
          packetsDropped: net.stats.dropped,
          packetsDelivered: net.stats.delivered,
          rollbacksP1: c0.rollbackCount,
          rollbacksP2: c1.rollbackCount,
          maxRbP1: maxRb0,
          maxRbP2: maxRb1,
          refAudioCount: refAudioKeys.size,
          audioDuplicatesBlocked: p0.stats.audioDuplicatesBlocked + p1.stats.audioDuplicatesBlocked,
          cancelledEvents: totalCancelled,
          supersP1: supers0,
          supersP2: supers1,
          lateCaughtUp: p0.stats.superLateCaughtUp + p1.stats.superLateCaughtUp,
        },
      };
      return result;
    }

    return {
      stepChunk,
      getProgress: () => Math.min(1, Math.min(c0.lastConfirmedFrame + 1, c1.lastConfirmedFrame + 1) / totalFrames),
      isDone: () => done,
      getResult: () => result,
      getCurrentConfirmed: () => Math.min(c0.lastConfirmedFrame + 1, c1.lastConfirmedFrame + 1),
    };
  }

  RBF.Verify = { createVerifyRunner };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { Verify: RBF.Verify };
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
