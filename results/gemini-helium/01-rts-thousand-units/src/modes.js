// Special judge & spectator modes: ?demo=1 auto-camera, ?stress=1 telemetry, ?verify=1 suite.
import { FP, FP_SHIFT } from './sim/fp.js';
import {
  U_RIFLE, U_RANGER, U_VANGUARD, U_TANK, U_ARTILLERY, UNIT_DEFS, CMD_ATTACK_MOVE,
} from './sim/defs.js';
import { Simulation } from './sim/sim.js';
import { createAiState, stepAI } from './sim/ai.js';
import { ReplayRecorder, ReplayPlayer } from './sim/replay.js';
import { TILE_PX } from './sprites.js';

// Smooth auto-camera for ?demo=1: follows the hottest combat zone with dwell hysteresis.
export class DemoCamera {
  constructor() {
    this.enabled = true;
    this.targetX = 64 * TILE_PX;
    this.targetY = 64 * TILE_PX;
    this.lastSwitchSec = -10;
  }

  update(sim, renderer, dt, timeSec) {
    if (!this.enabled) return;

    // Pick hottest cell in sim.battleHeat (64x64 grid of 2x2 tiles)
    let bestScore = 0;
    let bestX = this.targetX;
    let bestY = this.targetY;
    const bh = sim.battleHeat;
    for (let cy = 0; cy < 64; cy++) {
      const row = cy * 64;
      for (let cx = 0; cx < 64; cx++) {
        const s = bh[row + cx];
        if (s > bestScore) {
          bestScore = s;
          bestX = (cx * 2 + 1) * TILE_PX;
          bestY = (cy * 2 + 1) * TILE_PX;
        }
      }
    }

    // Fallback: track army centroid of units actively fighting or center bridge
    if (bestScore < 6) {
      let ax = 0, ay = 0, n = 0;
      for (let i = 0; i < sim.uCount; i++) {
        if (!sim.uAlive[i] || sim.uType[i] === 0) continue;
        if (sim.uHasTarget[i]) {
          ax += sim.uX[i]; ay += sim.uY[i]; n++;
        }
      }
      if (n > 0) {
        bestX = (ax / n / FP) * TILE_PX;
        bestY = (ay / n / FP) * TILE_PX;
        bestScore = 20;
      } else {
        bestX = 64 * TILE_PX;
        bestY = 64 * TILE_PX;
      }
    }

    if (timeSec - this.lastSwitchSec >= 2.2) {
      const dist = Math.hypot(bestX - this.targetX, bestY - this.targetY);
      if (dist > 140 || bestScore > 12) {
        this.targetX = bestX;
        this.targetY = bestY;
        this.lastSwitchSec = timeSec;
      }
    }

    const k = Math.min(1, dt * 2.2);
    renderer.camX += (this.targetX - renderer.camX) * k;
    renderer.camY += (this.targetY - renderer.camY) * k;
  }
}

// Automated ?verify=1 verification harness running inside the browser with live progress UI!
export async function runBrowserVerification(onProgress) {
  const checks = [];
  const yieldUI = () => new Promise(r => setTimeout(r, 0));

  // Check 1: 10-minute (12,000 ticks) bit-exact determinism (2 full runs, per-tick hash compare)
  onProgress('1/4 · 10분(12,000틱) 결정성 해시 비교 실행 중... (1회차)');
  await yieldUI();

  function runMatch(seed, maxTicks, record, progressPrefix) {
    const sim = new Simulation('twin_peaks', seed);
    sim.setupStandardMatch();
    sim.aiStates = [createAiState(0, 'aggressive'), createAiState(1, 'normal')];
    const rec = record ? new ReplayRecorder('twin_peaks', seed, 'demo') : null;
    const issueCmd = (team, cmd) => {
      if (rec) rec.record(sim.tick, team, cmd);
      return sim.issueCommand(team, cmd);
    };
    const hashes = new Array(maxTicks);
    const stepBatch = 400;
    return (async () => {
      for (let t = 0; t < maxTicks; t++) {
        if (sim.winner === -1) {
          stepAI(sim, sim.aiStates[0], issueCmd);
          stepAI(sim, sim.aiStates[1], issueCmd);
        }
        sim.step();
        hashes[t] = sim.hashState();
        if (t > 0 && t % stepBatch === 0) {
          onProgress(`${progressPrefix} (${t}/${maxTicks} 틱)`);
          await yieldUI();
        }
      }
      if (rec) {
        rec.totalTicks = maxTicks;
        rec.winner = sim.winner;
      }
      return { hashes, rec, winner: sim.winner };
    })();
  }

  const r1 = await runMatch(20261224, 12000, true, '1/4 · 결정성 검사 1회차');
  const r2 = await runMatch(20261224, 12000, false, '1/4 · 결정성 검사 2회차');

  let mismatches = 0;
  let firstMismatch = -1;
  for (let i = 0; i < 12000; i++) {
    if (r1.hashes[i] !== r2.hashes[i]) {
      mismatches++;
      if (firstMismatch < 0) firstMismatch = i + 1;
    }
  }
  checks.push({
    name: '10분(12,000틱) 2회 실행 해시 일치',
    pass: mismatches === 0,
    measured: mismatches === 0 ? `12,000/12,000 일치 (${r1.hashes[11999]})` : `불일치 ${mismatches}틱 (최초 ${firstMismatch}틱)`,
    expected: '12,000/12,000 일치',
  });

  // Check 2: Replay command-only JSON roundtrip + random-access seek equivalence & latency (<1s)
  onProgress('2/4 · 명령 전용 리플레이 중간 점프 및 속도 검증 중...');
  await yieldUI();
  const json = r1.rec.toJSON();
  const parsed = ReplayRecorder.fromJSON(json);
  const rp = new ReplayPlayer(parsed);
  rp.preindex(12000);
  const seekTargets = [2400, 6000, 9600, 12000];
  let allSeekOk = true;
  let maxSeekMs = 0;
  const badTicks = [];
  for (const target of seekTargets) {
    const s0 = performance.now();
    rp.seekTo(target);
    const dtMs = performance.now() - s0;
    if (dtMs > maxSeekMs) maxSeekMs = dtMs;
    const h = rp.sim.hashState();
    if (h !== r1.hashes[target - 1]) {
      allSeekOk = false;
      badTicks.push(target);
    }
  }
  checks.push({
    name: '리플레이 중간 점프 상태 일치 (명령만 저장)',
    pass: allSeekOk,
    measured: allSeekOk
      ? `${seekTargets.length}/${seekTargets.length} 일치 (JSON ${(json.length / 1024).toFixed(1)}KB)`
      : `불일치 틱: ${badTicks.join(', ')}`,
    expected: '모든 점프 시점 해시 일치',
  });
  checks.push({
    name: '리플레이 임의 시점 점프 속도',
    pass: maxSeekMs < 1000,
    measured: `최대 ${maxSeekMs.toFixed(1)} ms`,
    expected: '< 1000 ms',
  });

  // Check 3: 500-unit narrow bridge crossing (0 stuck, multi-lane spread, low overlap)
  onProgress('3/4 · 500기 좁은 다리 건너기 검사 중...');
  await yieldUI();
  const bs = new Simulation('bridge_test', 42);
  bs.setupBridgeTest();
  let peakLanes = 0;
  let crossedTick = -1;
  let maxSevereOverlap = 0;
  const maxBridgeTicks = 1800;
  for (let t = 0; t < maxBridgeTicks; t++) {
    bs.step();
    const lanes = new Set();
    let crossed = 0;
    for (let i = 0; i < bs.uCount; i++) {
      if (!bs.uAlive[i]) continue;
      const tx = bs.uX[i] >> FP_SHIFT;
      const ty = bs.uY[i] >> FP_SHIFT;
      if (tx >= 59 && tx <= 66 && ty >= 62 && ty <= 65) lanes.add(ty);
      if (tx >= 69) crossed++;
    }
    if (lanes.size > peakLanes) peakLanes = lanes.size;
    if (t % 40 === 0) {
      let severe = 0;
      let total = 0;
      for (let i = 0; i < bs.uCount; i++) {
        if (!bs.uAlive[i]) continue;
        total++;
        const ri = UNIT_DEFS[bs.uType[i]].radius;
        for (let j = i + 1; j < bs.uCount; j++) {
          if (!bs.uAlive[j]) continue;
          const dx = bs.uX[i] - bs.uX[j];
          const dy = bs.uY[i] - bs.uY[j];
          const lim = (ri + UNIT_DEFS[bs.uType[j]].radius) * 0.5;
          if (Math.abs(dx) < lim && Math.abs(dy) < lim && dx * dx + dy * dy < lim * lim) {
            severe++;
            break;
          }
        }
      }
      const pct = total > 0 ? (severe / total) * 100 : 0;
      if (pct > maxSevereOverlap) maxSevereOverlap = pct;
    }
    if (crossed === 500) {
      crossedTick = bs.tick;
      break;
    }
    if (t % 200 === 0) await yieldUI();
  }
  let stuck = 0;
  for (let i = 0; i < bs.uCount; i++) {
    if (bs.uAlive[i] && (bs.uX[i] >> FP_SHIFT) < 69) stuck++;
  }
  checks.push({
    name: '좁은 다리 500기 건너기 (낀 유닛 0기)',
    pass: stuck === 0,
    measured: `끼임 ${stuck}기 / 500기 (${crossedTick > 0 ? (crossedTick / 20).toFixed(1) + '초 완료' : '미완료'})`,
    expected: '0기 끼임',
  });
  checks.push({
    name: '좁은 다리 다중 차선 분산 (한 줄 행진 방지)',
    pass: peakLanes >= 3,
    measured: `최대 동시 사용 차선 ${peakLanes}/4, 심한 겹침 최대 ${maxSevereOverlap.toFixed(1)}%`,
    expected: '>= 3/4 차선 사용',
  });

  // Check 4: Equal-resource unit counter triangle
  onProgress('4/4 · 동일 자원 상성 역전 검사 중...');
  await yieldUI();
  function runDuel(tA, nA, tB, nB) {
    const s = new Simulation('bridge_test', 100);
    s.noVictoryCheck = true;
    const idsA = [];
    const idsB = [];
    for (let i = 0; i < nA; i++) {
      const col = i % 4, row = (i / 4) | 0;
      const u = s.spawnUnit(0, tA, (30 - col * 2) * FP, (55 + row * 2) * FP);
      idsA.push(s.uId[u]);
    }
    for (let i = 0; i < nB; i++) {
      const col = i % 4, row = (i / 4) | 0;
      const u = s.spawnUnit(1, tB, (44 + col * 2) * FP, (55 + row * 2) * FP);
      idsB.push(s.uId[u]);
    }
    s.issueCommand(0, { type: CMD_ATTACK_MOVE, unitIds: idsA, x: 48 * FP, y: 59 * FP });
    s.issueCommand(1, { type: CMD_ATTACK_MOVE, unitIds: idsB, x: 26 * FP, y: 59 * FP });
    for (let t = 0; t < 900; t++) {
      s.step();
      if (s.teamUnitCount[0] === 0 || s.teamUnitCount[1] === 0) break;
    }
    return s.teamUnitCount[0] > s.teamUnitCount[1];
  }
  const c1 = runDuel(U_RIFLE, 16, U_RANGER, 10);
  const c2 = runDuel(U_RANGER, 10, U_TANK, 4);
  const c3 = runDuel(U_TANK, 4, U_RIFLE, 16);
  const c4 = runDuel(U_VANGUARD, 8, U_ARTILLERY, 4);
  const c5 = runDuel(U_ARTILLERY, 4, U_TANK, 4);
  const passedDuels = [c1, c2, c3, c4, c5].filter(Boolean).length;
  checks.push({
    name: '유닛 상성 역전 (동일 자원 가치)',
    pass: passedDuels === 5,
    measured: `보병>대전차(${c1 ? 'O' : 'X'}) · 대전차>중전차(${c2 ? 'O' : 'X'}) · 중전차>보병(${c3 ? 'O' : 'X'}) · 돌격>자주포(${c4 ? 'O' : 'X'}) · 자주포>중전차(${c5 ? 'O' : 'X'})`,
    expected: '5/5 상성 성립',
  });

  const result = { done: true, checks };
  window.__verify = result;
  return result;
}
