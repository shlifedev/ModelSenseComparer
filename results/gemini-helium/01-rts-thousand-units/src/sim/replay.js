// Command-only replay system + fast TypedArray snapshot checkpoints for <1s seeking.
import { SNAPSHOT_INTERVAL } from './defs.js';
import { Simulation } from './sim.js';
import { cloneAiState } from './ai.js';

// Capture a complete bit-exact snapshot of simulation state (TypedArray clones).
export function captureSnapshot(sim) {
  return {
    tick: sim.tick,
    rngState: sim.rng.state,
    winner: sim.winner,
    nextUnitId: sim.nextUnitId,
    nextBldgId: sim.nextBldgId,
    terrainVersion: sim.terrainVersion,
    noVictoryCheck: sim.noVictoryCheck,

    walkable: sim.walkable.slice(),
    buildable: sim.buildable.slice(),
    minerals: sim.minerals.slice(),
    gas: sim.gas.slice(),
    supplyUsed: sim.supplyUsed.slice(),
    supplyMax: sim.supplyMax.slice(),
    teamKills: sim.teamKills.slice(),
    teamLosses: sim.teamLosses.slice(),
    teamUnitCount: sim.teamUnitCount.slice(),
    teamBldgCount: sim.teamBldgCount.slice(),
    teamGatheredMin: sim.teamGatheredMin.slice(),
    teamGatheredGas: sim.teamGatheredGas.slice(),

    fog0: sim.fog[0].slice(),
    fog1: sim.fog[1].slice(),
    ghost0: sim.ghostBuildings[0].map(g => ({ ...g })),
    ghost1: sim.ghostBuildings[1].map(g => ({ ...g })),
    battleHeat: sim.battleHeat.slice(),
    lastAlertTick: sim.lastAlertTick.slice(),

    uCount: sim.uCount,
    uAlive: sim.uAlive.slice(0, sim.uCount),
    uId: sim.uId.slice(0, sim.uCount),
    uTeam: sim.uTeam.slice(0, sim.uCount),
    uType: sim.uType.slice(0, sim.uCount),
    uX: sim.uX.slice(0, sim.uCount),
    uY: sim.uY.slice(0, sim.uCount),
    uVx: sim.uVx.slice(0, sim.uCount),
    uVy: sim.uVy.slice(0, sim.uCount),
    uAngle: sim.uAngle.slice(0, sim.uCount),
    uTurretAngle: sim.uTurretAngle.slice(0, sim.uCount),
    uHp: sim.uHp.slice(0, sim.uCount),
    uCooldown: sim.uCooldown.slice(0, sim.uCount),
    uFlash: sim.uFlash.slice(0, sim.uCount),
    uKills: sim.uKills.slice(0, sim.uCount),
    uReveal: sim.uReveal.slice(0, sim.uCount),
    uOrder: sim.uOrder.slice(0, sim.uCount),
    uOrderX: sim.uOrderX.slice(0, sim.uCount),
    uOrderY: sim.uOrderY.slice(0, sim.uCount),
    uOrderTarget: sim.uOrderTarget.slice(0, sim.uCount),
    uOrderIsBldg: sim.uOrderIsBldg.slice(0, sim.uCount),
    uOrderBuildType: sim.uOrderBuildType.slice(0, sim.uCount),
    uPatrolAX: sim.uPatrolAX.slice(0, sim.uCount),
    uPatrolAY: sim.uPatrolAY.slice(0, sim.uCount),
    uPatrolPhase: sim.uPatrolPhase.slice(0, sim.uCount),
    uGroupSpread: sim.uGroupSpread.slice(0, sim.uCount),
    uQLen: sim.uQLen.slice(0, sim.uCount),
    uQOrd: sim.uQOrd.slice(0, sim.uCount * 5),
    uQX: sim.uQX.slice(0, sim.uCount * 5),
    uQY: sim.uQY.slice(0, sim.uCount * 5),
    uQTarget: sim.uQTarget.slice(0, sim.uCount * 5),
    uQIsBldg: sim.uQIsBldg.slice(0, sim.uCount * 5),
    uQBuildType: sim.uQBuildType.slice(0, sim.uCount * 5),
    uCargoType: sim.uCargoType.slice(0, sim.uCount),
    uCargoAmt: sim.uCargoAmt.slice(0, sim.uCount),
    uHarvestTimer: sim.uHarvestTimer.slice(0, sim.uCount),
    uLastResIdx: sim.uLastResIdx.slice(0, sim.uCount),
    uStuckTicks: sim.uStuckTicks.slice(0, sim.uCount),
    uCheckX: sim.uCheckX.slice(0, sim.uCount),
    uCheckY: sim.uCheckY.slice(0, sim.uCount),
    uCheckTimer: sim.uCheckTimer.slice(0, sim.uCount),
    uUnstuckTicks: sim.uUnstuckTicks.slice(0, sim.uCount),
    uUnstuckSign: sim.uUnstuckSign.slice(0, sim.uCount),
    uHasTarget: sim.uHasTarget.slice(0, sim.uCount),

    bCount: sim.bCount,
    bAlive: sim.bAlive.slice(0, sim.bCount),
    bId: sim.bId.slice(0, sim.bCount),
    bTeam: sim.bTeam.slice(0, sim.bCount),
    bType: sim.bType.slice(0, sim.bCount),
    bTx: sim.bTx.slice(0, sim.bCount),
    bTy: sim.bTy.slice(0, sim.bCount),
    bHp: sim.bHp.slice(0, sim.bCount),
    bBuilt: sim.bBuilt.slice(0, sim.bCount),
    bBuildProg: sim.bBuildProg.slice(0, sim.bCount),
    bCooldown: sim.bCooldown.slice(0, sim.bCount),
    bTurretAngle: sim.bTurretAngle.slice(0, sim.bCount),
    bFlash: sim.bFlash.slice(0, sim.bCount),
    bKills: sim.bKills.slice(0, sim.bCount),
    bGeyserIdx: sim.bGeyserIdx.slice(0, sim.bCount),
    bRallyType: sim.bRallyType.slice(0, sim.bCount),
    bRallyX: sim.bRallyX.slice(0, sim.bCount),
    bRallyY: sim.bRallyY.slice(0, sim.bCount),
    bRallyRes: sim.bRallyRes.slice(0, sim.bCount),
    bQLen: sim.bQLen.slice(0, sim.bCount),
    bQTypes: sim.bQTypes.slice(0, sim.bCount * 5),
    bTrainProg: sim.bTrainProg.slice(0, sim.bCount),

    rCount: sim.rCount,
    rActive: sim.rActive.slice(0, sim.rCount),
    rAmount: sim.rAmount.slice(0, sim.rCount),
    rHasRefinery: sim.rHasRefinery.slice(0, sim.rCount),

    pCount: sim.pCount,
    pActive: sim.pActive.slice(0, sim.pCount),
    pTeam: sim.pTeam.slice(0, sim.pCount),
    pType: sim.pType.slice(0, sim.pCount),
    pX: sim.pX.slice(0, sim.pCount),
    pY: sim.pY.slice(0, sim.pCount),
    pStartX: sim.pStartX.slice(0, sim.pCount),
    pStartY: sim.pStartY.slice(0, sim.pCount),
    pTargetX: sim.pTargetX.slice(0, sim.pCount),
    pTargetY: sim.pTargetY.slice(0, sim.pCount),
    pTargetId: sim.pTargetId.slice(0, sim.pCount),
    pTargetIsBldg: sim.pTargetIsBldg.slice(0, sim.pCount),
    pProg: sim.pProg.slice(0, sim.pCount),
    pDur: sim.pDur.slice(0, sim.pCount),
    pDmg: sim.pDmg.slice(0, sim.pCount),
    pBonusL: sim.pBonusL.slice(0, sim.pCount),
    pBonusA: sim.pBonusA.slice(0, sim.pCount),
    pBonusS: sim.pBonusS.slice(0, sim.pCount),
    pSplash: sim.pSplash.slice(0, sim.pCount),
    pMiss: sim.pMiss.slice(0, sim.pCount),
    pSrcId: sim.pSrcId.slice(0, sim.pCount),
    pSrcIsBldg: sim.pSrcIsBldg.slice(0, sim.pCount),

    aiStates: [cloneAiState(sim.aiStates[0]), cloneAiState(sim.aiStates[1])],
  };
}

export function restoreSnapshot(sim, s) {
  sim.tick = s.tick;
  sim.rng.state = s.rngState;
  sim.winner = s.winner;
  sim.nextUnitId = s.nextUnitId;
  sim.nextBldgId = s.nextBldgId;
  sim.terrainVersion = s.terrainVersion;
  sim.noVictoryCheck = s.noVictoryCheck;
  sim.flow.clear();

  sim.walkable.set(s.walkable);
  sim.buildable.set(s.buildable);
  sim.minerals.set(s.minerals);
  sim.gas.set(s.gas);
  sim.supplyUsed.set(s.supplyUsed);
  sim.supplyMax.set(s.supplyMax);
  sim.teamKills.set(s.teamKills);
  sim.teamLosses.set(s.teamLosses);
  sim.teamUnitCount.set(s.teamUnitCount);
  sim.teamBldgCount.set(s.teamBldgCount);
  sim.teamGatheredMin.set(s.teamGatheredMin);
  sim.teamGatheredGas.set(s.teamGatheredGas);

  sim.fog[0].set(s.fog0);
  sim.fog[1].set(s.fog1);
  sim.ghostBuildings[0] = s.ghost0.map(g => ({ ...g }));
  sim.ghostBuildings[1] = s.ghost1.map(g => ({ ...g }));
  sim.battleHeat.set(s.battleHeat);
  sim.lastAlertTick.set(s.lastAlertTick);

  sim.uCount = s.uCount;
  sim.uAlive.fill(0);
  sim.uAlive.set(s.uAlive);
  sim.uId.set(s.uId);
  sim.uTeam.set(s.uTeam);
  sim.uType.set(s.uType);
  sim.uX.set(s.uX); sim.uPrevX.set(s.uX);
  sim.uY.set(s.uY); sim.uPrevY.set(s.uY);
  sim.uVx.set(s.uVx);
  sim.uVy.set(s.uVy);
  sim.uAngle.set(s.uAngle); sim.uPrevAngle.set(s.uAngle);
  sim.uTurretAngle.set(s.uTurretAngle); sim.uPrevTurretAngle.set(s.uTurretAngle);
  sim.uHp.set(s.uHp);
  sim.uCooldown.set(s.uCooldown);
  sim.uFlash.set(s.uFlash);
  sim.uKills.set(s.uKills);
  sim.uReveal.set(s.uReveal);
  sim.uOrder.set(s.uOrder);
  sim.uOrderX.set(s.uOrderX);
  sim.uOrderY.set(s.uOrderY);
  sim.uOrderTarget.set(s.uOrderTarget);
  sim.uOrderIsBldg.set(s.uOrderIsBldg);
  sim.uOrderBuildType.set(s.uOrderBuildType);
  sim.uPatrolAX.set(s.uPatrolAX);
  sim.uPatrolAY.set(s.uPatrolAY);
  sim.uPatrolPhase.set(s.uPatrolPhase);
  sim.uGroupSpread.set(s.uGroupSpread);
  sim.uQLen.set(s.uQLen);
  sim.uQOrd.set(s.uQOrd);
  sim.uQX.set(s.uQX);
  sim.uQY.set(s.uQY);
  sim.uQTarget.set(s.uQTarget);
  sim.uQIsBldg.set(s.uQIsBldg);
  sim.uQBuildType.set(s.uQBuildType);
  sim.uCargoType.set(s.uCargoType);
  sim.uCargoAmt.set(s.uCargoAmt);
  sim.uHarvestTimer.set(s.uHarvestTimer);
  sim.uLastResIdx.set(s.uLastResIdx);
  sim.uStuckTicks.set(s.uStuckTicks);
  sim.uCheckX.set(s.uCheckX);
  sim.uCheckY.set(s.uCheckY);
  sim.uCheckTimer.set(s.uCheckTimer);
  sim.uUnstuckTicks.set(s.uUnstuckTicks);
  sim.uUnstuckSign.set(s.uUnstuckSign);
  sim.uHasTarget.set(s.uHasTarget);

  sim.unitIdToIdx.clear();
  for (let i = 0; i < sim.uCount; i++) {
    if (sim.uAlive[i]) sim.unitIdToIdx.set(sim.uId[i], i);
  }

  sim.bCount = s.bCount;
  sim.bAlive.fill(0);
  sim.bAlive.set(s.bAlive);
  sim.bId.set(s.bId);
  sim.bTeam.set(s.bTeam);
  sim.bType.set(s.bType);
  sim.bTx.set(s.bTx);
  sim.bTy.set(s.bTy);
  sim.bHp.set(s.bHp);
  sim.bBuilt.set(s.bBuilt);
  sim.bBuildProg.set(s.bBuildProg);
  sim.bCooldown.set(s.bCooldown);
  sim.bTurretAngle.set(s.bTurretAngle);
  sim.bFlash.set(s.bFlash);
  sim.bKills.set(s.bKills);
  sim.bGeyserIdx.set(s.bGeyserIdx);
  sim.bRallyType.set(s.bRallyType);
  sim.bRallyX.set(s.bRallyX);
  sim.bRallyY.set(s.bRallyY);
  sim.bRallyRes.set(s.bRallyRes);
  sim.bQLen.set(s.bQLen);
  sim.bQTypes.set(s.bQTypes);
  sim.bTrainProg.set(s.bTrainProg);

  sim.bldgIdToIdx.clear();
  for (let i = 0; i < sim.bCount; i++) {
    if (sim.bAlive[i]) sim.bldgIdToIdx.set(sim.bId[i], i);
  }

  sim.rCount = s.rCount;
  sim.rActive.set(s.rActive);
  sim.rAmount.set(s.rAmount);
  sim.rHasRefinery.set(s.rHasRefinery);

  sim.pCount = s.pCount;
  sim.pActive.fill(0);
  sim.pActive.set(s.pActive);
  sim.pTeam.set(s.pTeam);
  sim.pType.set(s.pType);
  sim.pX.set(s.pX); sim.pPrevX.set(s.pX);
  sim.pY.set(s.pY); sim.pPrevY.set(s.pY);
  sim.pStartX.set(s.pStartX);
  sim.pStartY.set(s.pStartY);
  sim.pTargetX.set(s.pTargetX);
  sim.pTargetY.set(s.pTargetY);
  sim.pTargetId.set(s.pTargetId);
  sim.pTargetIsBldg.set(s.pTargetIsBldg);
  sim.pProg.set(s.pProg);
  sim.pDur.set(s.pDur);
  sim.pDmg.set(s.pDmg);
  sim.pBonusL.set(s.pBonusL);
  sim.pBonusA.set(s.pBonusA);
  sim.pBonusS.set(s.pBonusS);
  sim.pSplash.set(s.pSplash);
  sim.pMiss.set(s.pMiss);
  sim.pSrcId.set(s.pSrcId);
  sim.pSrcIsBldg.set(s.pSrcIsBldg);

  sim.aiStates = [cloneAiState(s.aiStates[0]), cloneAiState(s.aiStates[1])];
  sim.events.length = 0;
}

// Command-only Replay Recorder (no snapshots inside exported JSON!).
export class ReplayRecorder {
  constructor(mapId, seed, mode) {
    this.version = 1;
    this.mapId = mapId;
    this.seed = seed | 0;
    this.mode = mode || 'pvai';
    this.commands = []; // { tick, team, cmd }
    this.totalTicks = 0;
    this.winner = -1;
    this.snapshots = new Map(); // tick -> snapshot (in-memory only!)
  }

  record(tick, team, cmd) {
    // Store minimal immutable copy of command only
    const copy = {};
    for (const k in cmd) {
      const v = cmd[k];
      copy[k] = Array.isArray(v) ? v.slice() : v;
    }
    this.commands.push({ tick: tick | 0, team: team | 0, cmd: copy });
  }

  maybeCheckpoint(sim) {
    if (sim.tick % SNAPSHOT_INTERVAL === 0 && !this.snapshots.has(sim.tick)) {
      this.snapshots.set(sim.tick, captureSnapshot(sim));
    }
  }

  toJSON() {
    // Command-only JSON export (zero snapshots!)
    return JSON.stringify({
      version: this.version,
      mapId: this.mapId,
      seed: this.seed,
      mode: this.mode,
      totalTicks: this.totalTicks,
      winner: this.winner,
      commands: this.commands,
    });
  }

  static fromJSON(text) {
    const obj = JSON.parse(text);
    if (!obj || typeof obj.seed !== 'number' || !Array.isArray(obj.commands)) {
      throw new Error('올바르지 않은 리플레이 파일 형식입니다.');
    }
    const r = new ReplayRecorder(obj.mapId || 'twin_peaks', obj.seed | 0, obj.mode || 'pvai');
    r.version = obj.version || 1;
    r.totalTicks = obj.totalTicks | 0;
    r.winner = typeof obj.winner === 'number' ? obj.winner : -1;
    r.commands = obj.commands;
    return r;
  }
}

// Replay Player with checkpoint caching for <1s random-access timeline seeking.
export class ReplayPlayer {
  constructor(replayData) {
    this.data = replayData;
    this.sim = new Simulation(replayData.mapId, replayData.seed);
    this.sim.setupStandardMatch();

    // Sort commands by tick stably
    this.commands = replayData.commands.slice().sort((a, b) => a.tick - b.tick);
    this.cmdCursor = 0;

    // Cache snapshots in memory (tick -> snapshot)
    this.snapshots = new Map();
    this.snapshots.set(0, captureSnapshot(this.sim));
    this.killTicks = []; // Optional timeline marker ticks (populated lazily)
    this.playing = true;
    this.speed = 1;
  }

  get totalTicks() {
    if (this.data.totalTicks > 0) return this.data.totalTicks;
    const last = this.commands.length ? this.commands[this.commands.length - 1].tick : 0;
    return Math.max(last + 100, this.sim.tick);
  }

  // Advance simulation by one tick applying recorded commands scheduled for that tick.
  stepOne() {
    const t = this.sim.tick;
    while (this.cmdCursor < this.commands.length && this.commands[this.cmdCursor].tick === t) {
      const e = this.commands[this.cmdCursor++];
      this.sim.issueCommand(e.team, e.cmd);
    }
    const prevKills = this.sim.teamKills[0] + this.sim.teamKills[1];
    this.sim.step();
    if (this.sim.teamKills[0] + this.sim.teamKills[1] > prevKills && this.killTicks.length < 400) {
      this.killTicks.push(this.sim.tick);
    }
    if (this.sim.tick % SNAPSHOT_INTERVAL === 0 && !this.snapshots.has(this.sim.tick)) {
      this.snapshots.set(this.sim.tick, captureSnapshot(this.sim));
    }
  }

  // Build checkpoints up front (fast slice/step) so scrubbing anywhere takes <100ms!
  preindex(maxTicks, onProgress) {
    const limit = Math.min(maxTicks || this.totalTicks, 24000);
    while (this.sim.tick < limit) {
      this.stepOne();
      if (onProgress && (this.sim.tick % 600 === 0)) onProgress(this.sim.tick, limit);
    }
  }

  // Seek to any target tick using the closest earlier cached snapshot (bit-exact!).
  seekTo(targetTick) {
    const goal = Math.max(0, Math.min(targetTick | 0, this.totalTicks));
    let bestSnapTick = 0;
    for (const k of this.snapshots.keys()) {
      if (k <= goal && k > bestSnapTick) bestSnapTick = k;
    }
    restoreSnapshot(this.sim, this.snapshots.get(bestSnapTick));
    // Re-position command cursor to first command >= sim.tick
    let lo = 0, hi = this.commands.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.commands[mid].tick < this.sim.tick) lo = mid + 1;
      else hi = mid;
    }
    this.cmdCursor = lo;

    while (this.sim.tick < goal) {
      this.stepOne();
    }
    return this.sim.tick;
  }
}
