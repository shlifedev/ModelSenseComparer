// Automated ?verify=1 Verification Suite.
// Renders live progress & final pass/fail results table and sets:
//   window.__verify = { done: true, checks: [{ name, pass, measured, expected }] }

import { Simulation } from '../sim/sim.js';
import { FairAI } from '../sim/ai.js';
import { ReplayRecorder, ReplayPlayer } from '../sim/replay.js';
import {
  U_TROOPER, U_LANCER, U_PYRO, U_RAILWALKER, U_ARTILLERY,
  CMD_ATTACK_MOVE, UNIT_DEFS,
} from '../sim/constants.js';
import { TILE_FP_SHIFT, FP_ONE, ihypot, tileToFP } from '../sim/fixed.js';

function yieldFrame() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export async function runVerifyMode(containerEl) {
  window.__verify = { done: false, checks: [] };
  const checks = [];

  containerEl.style.display = 'flex';
  const renderTable = (statusText) => {
    const rows = checks.map((c) => `
      <tr class="${c.pass ? 'pass' : 'fail'}">
        <td>${c.name}</td>
        <td><span class="badge ${c.pass ? 'pass' : 'fail'}">${c.pass ? 'PASS' : 'FAIL'}</span></td>
        <td><code>${c.measured}</code></td>
        <td><code>${c.expected}</code></td>
      </tr>
    `).join('');
    containerEl.innerHTML = `
      <div class="verify-card">
        <div class="verify-hdr">
          <h2>RTS Deterministic Verification Suite (<code>?verify=1</code>)</h2>
          <div class="verify-status">${statusText}</div>
        </div>
        <table class="verify-table">
          <thead>
            <tr><th>Check</th><th>Status</th><th>Measured</th><th>Expected</th></tr>
          </thead>
          <tbody>${rows || '<tr><td colspan="4" style="text-align:center;opacity:0.7">Running checks...</td></tr>'}</tbody>
        </table>
      </div>
    `;
  };

  renderTable('Running 10-minute (12,000 ticks) match #1...');
  await yieldFrame();

  // --- CHECK 1: 10-minute (12,000 ticks) Determinism ---
  const SEED = 4242;
  const TOTAL_TICKS = 12000; // 10 minutes at 20Hz

  async function runFullMatch(seed, record) {
    const sim = new Simulation(seed, 'skirmish');
    sim.setupSkirmish();
    const ai0 = new FairAI(0, seed);
    const ai1 = new FairAI(1, seed);
    const rec = record ? new ReplayRecorder(seed, 'skirmish', 'skirmish') : null;
    const hashes = new Uint32Array(TOTAL_TICKS + 1);
    hashes[0] = sim.computeHash();

    for (let t = 0; t < TOTAL_TICKS; t++) {
      const c0 = ai0.think(sim);
      const c1 = ai1.think(sim);
      for (let i = 0; i < c0.length; i++) {
        if (rec) rec.record(sim.tick, c0[i]);
        sim.applyCommand(c0[i]);
      }
      for (let i = 0; i < c1.length; i++) {
        if (rec) rec.record(sim.tick, c1[i]);
        sim.applyCommand(c1[i]);
      }
      sim.step();
      hashes[t + 1] = sim.computeHash();
      if ((t & 2047) === 2047) {
        renderTable(`Running ${record ? 'match #1' : 'match #2'} (${Math.round((t / TOTAL_TICKS) * 100)}%)...`);
        await yieldFrame();
      }
    }
    if (rec) rec.setTotalTicks(TOTAL_TICKS);
    return { sim, hashes, rec };
  }

  const run1 = await runFullMatch(SEED, true);
  renderTable('Running 10-minute (12,000 ticks) match #2 for bit-exact hash comparison...');
  await yieldFrame();
  const run2 = await runFullMatch(SEED, false);

  let mismatches = 0;
  let firstMismatch = -1;
  for (let t = 0; t <= TOTAL_TICKS; t++) {
    if (run1.hashes[t] !== run2.hashes[t]) {
      mismatches++;
      if (firstMismatch < 0) firstMismatch = t;
    }
  }
  checks.push({
    name: '10-Min Determinism (12,000 ticks, tick-by-tick hash)',
    pass: mismatches === 0,
    measured: `${mismatches} mismatches / ${TOTAL_TICKS} ticks (final 0x${run1.hashes[TOTAL_TICKS].toString(16)})`,
    expected: `0 mismatches across ${TOTAL_TICKS} ticks`,
  });
  renderTable('Testing commands-only Replay midpoint seek...');
  await yieldFrame();

  // --- CHECK 2 & 3: Replay Commands-Only Midpoint Seek Exactness + Latency (<1s) ---
  const jsonStr = run1.rec.toJSON();
  const parsed = ReplayRecorder.fromJSON(jsonStr).toData();
  const commandsOnly = Array.isArray(parsed.commands) && !('snapshots' in parsed) && !('units' in parsed);

  const player = new ReplayPlayer(parsed);
  const tCold0 = performance.now();
  player.seekTo(6000); // 0 -> 5:00 midpoint (cold cache!)
  const coldSeekMs = performance.now() - tCold0;
  const hashMid = player.sim.computeHash();

  const tFwd0 = performance.now();
  player.seekTo(9000);
  const fwdSeekMs = performance.now() - tFwd0;
  const hash9000 = player.sim.computeHash();

  const tWarm0 = performance.now();
  player.seekTo(3000); // jump backward using snapshot cache
  const warmSeekMs = performance.now() - tWarm0;
  const hash3000 = player.sim.computeHash();

  player.seekTo(12000);
  const hashEnd = player.sim.computeHash();

  const allHashesMatch =
    commandsOnly &&
    hashMid === run1.hashes[6000] &&
    hash9000 === run1.hashes[9000] &&
    hash3000 === run1.hashes[3000] &&
    hashEnd === run1.hashes[12000];

  checks.push({
    name: 'Replay Midpoint Seek State Hash Match (commands-only)',
    pass: allHashesMatch,
    measured: `mid 0x${hashMid.toString(16)} == live 0x${run1.hashes[6000].toString(16)} (${parsed.commands.length} cmds, ${(jsonStr.length / 1024).toFixed(1)}KB)`,
    expected: 'Bit-exact hash match at ticks 3000, 6000, 9000, 12000',
  });

  const maxSeekMs = Math.max(coldSeekMs, fwdSeekMs, warmSeekMs);
  checks.push({
    name: 'Replay Timeline Seek Speed (< 1000ms)',
    pass: maxSeekMs < 1000,
    measured: `cold 0->6000: ${coldSeekMs.toFixed(1)}ms | warm 9000->3000: ${warmSeekMs.toFixed(1)}ms`,
    expected: '< 1000ms for any timeline seek',
  });

  renderTable('Running 500-unit narrow bridge crossing test...');
  await yieldFrame();

  // --- CHECK 4 & 5: 500 Units Across Single Narrow Bridge (0 stuck, multi-lane, non-stacked) ---
  const bsim = new Simulation(777, 'bridge_test');
  const ids = bsim.setupBridgeTest(500);
  let maxYRows = 0;
  let sumSpread = 0;
  let spreadSamples = 0;
  let maxSevOverlaps = 0;
  let finishTick = -1;

  for (let t = 1; t <= 2400; t++) {
    bsim.step();
    let east = 0;
    let onBridge = 0;
    let minY = 1e9;
    let maxY = -1e9;
    let yMask = 0;

    for (let i = 0; i < ids.length; i++) {
      const u = ids[i];
      const tx = bsim.uX[u] >> TILE_FP_SHIFT;
      const ty = bsim.uY[u] >> TILE_FP_SHIFT;
      if (tx >= 70) east++;
      if (tx >= 58 && tx <= 69) {
        onBridge++;
        if (bsim.uY[u] < minY) minY = bsim.uY[u];
        if (bsim.uY[u] > maxY) maxY = bsim.uY[u];
        if (ty >= 62 && ty <= 65) yMask |= (1 << (ty - 62));
      }
    }

    // Count distinct bridge Y-lanes occupied
    let rowsUsed = 0;
    for (let b = 0; b < 4; b++) if (yMask & (1 << b)) rowsUsed++;
    if (rowsUsed > maxYRows) maxYRows = rowsUsed;
    if (onBridge >= 10) {
      sumSpread += (maxY - minY) / FP_ONE;
      spreadSamples++;
    }

    if ((t % 60) === 0) {
      let sev = 0;
      for (let i = 0; i < ids.length; i++) {
        const u = ids[i];
        const rA = UNIT_DEFS[bsim.uType[u]].radius;
        for (let j = i + 1; j < ids.length; j++) {
          const v = ids[j];
          const rSum = rA + UNIT_DEFS[bsim.uType[v]].radius;
          const dx = bsim.uX[v] - bsim.uX[u];
          const dy = bsim.uY[v] - bsim.uY[u];
          if (Math.abs(dx) < rSum && Math.abs(dy) < rSum && ihypot(dx, dy) < (rSum >> 1)) {
            sev++;
          }
        }
      }
      if (sev > maxSevOverlaps) maxSevOverlaps = sev;
    }

    if (east === 500) {
      finishTick = t;
      break;
    }
    if ((t & 255) === 255) await yieldFrame();
  }

  let stuck = 0;
  for (let i = 0; i < ids.length; i++) {
    if ((bsim.uX[ids[i]] >> TILE_FP_SHIFT) < 70) stuck++;
  }
  const avgSpread = spreadSamples > 0 ? sumSpread / spreadSamples : 0;

  checks.push({
    name: 'Bridge Crossing: 500 Units Zero Stuck',
    pass: stuck === 0,
    measured: `${stuck} stuck (${500 - stuck}/500 crossed in ${finishTick} ticks / ${(finishTick / 20).toFixed(1)}s)`,
    expected: '0 stuck units (500/500 crossed)',
  });

  checks.push({
    name: 'Bridge Crowd Flow (Multi-Lane & Non-Squished)',
    pass: maxYRows >= 3 && avgSpread >= 70 && maxSevOverlaps <= 10,
    measured: `${maxYRows}/4 lanes active, avg width ${avgSpread.toFixed(1)}px/128px, max severe overlaps ${maxSevOverlaps}/124750 pairs`,
    expected: '>=3/4 lanes, >=70px spread, <=10 severe overlap pairs',
  });

  renderTable('Running unit counter composition reversal check...');
  await yieldFrame();

  // --- CHECK 6: Equal-Cost Unit Counter Reversals ---
  function duel(typeA, countA, typeB, countB) {
    const dsim = new Simulation(101, 'stress_arena', { ignoreSupplyCap: true, enableFog: false });
    const idsA = [], idsB = [];
    for (let i = 0; i < countA; i++) {
      idsA.push(dsim.spawnUnit(0, typeA, tileToFP(52 - ((i / 5) | 0)), tileToFP(60 + (i % 5) * 2)));
    }
    for (let i = 0; i < countB; i++) {
      idsB.push(dsim.spawnUnit(1, typeB, tileToFP(76 + ((i / 5) | 0)), tileToFP(60 + (i % 5) * 2)));
    }
    dsim.applyCommand({ p: 0, type: CMD_ATTACK_MOVE, u: idsA, x: tileToFP(80), y: tileToFP(64) });
    dsim.applyCommand({ p: 1, type: CMD_ATTACK_MOVE, u: idsB, x: tileToFP(48), y: tileToFP(64) });
    for (let t = 0; t < 1400; t++) {
      dsim.step();
      let a = 0, b = 0;
      for (let i = 0; i < idsA.length; i++) if (dsim.uAlive[idsA[i]]) a++;
      for (let i = 0; i < idsB.length; i++) if (dsim.uAlive[idsB[i]]) b++;
      if (a === 0 || b === 0) return a > b;
    }
    return false;
  }

  const duels = [
    ['Trooper>Lancer', duel(U_TROOPER, 20, U_LANCER, 10)],
    ['Pyro>Trooper', duel(U_PYRO, 8, U_TROOPER, 20)],
    ['Rail>Pyro', duel(U_RAILWALKER, 5, U_PYRO, 8)],
    ['Trooper>Rail', duel(U_TROOPER, 20, U_RAILWALKER, 5)],
    ['Lancer>Artillery', duel(U_LANCER, 10, U_ARTILLERY, 4)],
    ['Artillery>Pyro', duel(U_ARTILLERY, 4, U_PYRO, 8)],
  ];
  const passedDuels = duels.filter((d) => d[1]).length;
  checks.push({
    name: 'Unit Counter Reversals (Equal 1000-Resource Armies)',
    pass: passedDuels === duels.length,
    measured: `${passedDuels}/${duels.length} confirmed (${duels.map((d) => `${d[0]}:${d[1] ? 'OK' : 'FAIL'}`).join(', ')})`,
    expected: `${duels.length}/${duels.length} counter matchups flip outcome`,
  });

  const allPass = checks.every((c) => c.pass);
  window.__verify = { done: true, allPass, checks };
  renderTable(allPass ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED');
}
