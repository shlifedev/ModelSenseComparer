// Fair, non-cheating, fog-aware adaptive AI (strictly integer arithmetic).
// Reads ONLY own units/buildings, own fog grid, and own scouted memory.
// Issues ALL actions through the exact same issueCmd(team, cmd) pathway as humans.
import { FP, FP_HALF, ihypot, imax, imin, iclamp, idiv } from './fp.js';
import {
  MAP_W, MAP_H,
  RES_MINERAL, RES_GAS,
  U_WORKER, U_RIFLE, U_RANGER, U_VANGUARD, U_TANK, U_ARTILLERY, UNIT_DEFS,
  B_CC, B_DEPOT, B_REFINERY, B_BARRACKS, B_FACTORY, B_TURRET, BUILDING_DEFS,
  ORD_NONE, ORD_HARVEST, ORD_RETURN, ORD_BUILD, ORD_ATTACK_MOVE, ORD_MOVE,
  CMD_MOVE, CMD_ATTACK_MOVE, CMD_HARVEST, CMD_BUILD, CMD_TRAIN, CMD_RALLY,
  unitCostValue2,
} from './defs.js';

export function createAiState(team, difficulty) {
  const aggressive = difficulty === 'aggressive';
  return {
    team,
    aggressive: aggressive ? 1 : 0,
    thinkInterval: aggressive ? 14 : 16,
    phase: 0, // 0 build, 1 attacking, 2 retreating
    lastAttackTick: 0,
    lastScoutTick: 0,
    lastExpandTick: 0,
    lastRetreatTick: 0,
    attackLane: team & 1, // cycles 0=center, 1=flankA, 2=flankB
    // Remembered enemy composition (UPDATED ONLY FROM VISIBLE ENEMIES!)
    seenCount: new Int16Array(6), // counts seen per unit type
    seenTick: new Int32Array(6),
    seenTotalPower: 0,
    seenEnemyBaseX: team === 0 ? 107 * FP : 20 * FP,
    seenEnemyBaseY: team === 0 ? 24 * FP : 104 * FP,
    seenEnemyBaseValid: 0,
    scoutUnitId: -1,
    nextWaveMinPower: aggressive ? 1400 : 1800,
    rallyX: team === 0 ? 38 * FP : 89 * FP,
    rallyY: team === 0 ? 94 * FP : 33 * FP,
    defendX: -1,
    defendY: -1,
    lastBuildTryTick: -100,
  };
}

export function cloneAiState(s) {
  if (!s) return null;
  return {
    team: s.team,
    aggressive: s.aggressive,
    thinkInterval: s.thinkInterval,
    phase: s.phase,
    lastAttackTick: s.lastAttackTick,
    lastScoutTick: s.lastScoutTick,
    lastExpandTick: s.lastExpandTick,
    lastRetreatTick: s.lastRetreatTick,
    attackLane: s.attackLane,
    seenCount: new Int16Array(s.seenCount),
    seenTick: new Int32Array(s.seenTick),
    seenTotalPower: s.seenTotalPower,
    seenEnemyBaseX: s.seenEnemyBaseX,
    seenEnemyBaseY: s.seenEnemyBaseY,
    seenEnemyBaseValid: s.seenEnemyBaseValid,
    scoutUnitId: s.scoutUnitId,
    nextWaveMinPower: s.nextWaveMinPower,
    rallyX: s.rallyX,
    rallyY: s.rallyY,
    defendX: s.defendX,
    defendY: s.defendY,
    lastBuildTryTick: s.lastBuildTryTick,
  };
}

export function stepAI(sim, ai, issueCmd) {
  const team = ai.team;
  // Offset thinking phase by team so both AIs feel natural
  if (((sim.tick + team * 7) % ai.thinkInterval) !== 0) return;

  const enemy = 1 - team;
  const mins = sim.minerals[team];
  const gas = sim.gas[team];
  const supUsed = sim.supplyUsed[team];
  const supMax = sim.supplyMax[team];
  const supFree = supMax - supUsed;

  // 1. Gather own buildings & units (zero enemy leaks!)
  const myCC = [];
  const myBarracks = [];
  const myFactory = [];
  const myDepots = [];
  const myRefineries = [];
  const myTurrets = [];
  let pendingDepots = 0;
  let pendingCC = 0;
  let pendingBarracks = 0;
  let pendingFactory = 0;
  let pendingRefinery = 0;
  let homeX = sim.map.spawns[team].tx * FP + FP;
  let homeY = sim.map.spawns[team].ty * FP + FP;

  for (let i = 0; i < sim.bCount; i++) {
    if (!sim.bAlive[i] || sim.bTeam[i] !== team) continue;
    const bt = sim.bType[i];
    const built = sim.bBuilt[i] === 1;
    if (bt === B_CC) { myCC.push(i); if (!built) pendingCC++; }
    else if (bt === B_DEPOT) { myDepots.push(i); if (!built) pendingDepots++; }
    else if (bt === B_REFINERY) { myRefineries.push(i); if (!built) pendingRefinery++; }
    else if (bt === B_BARRACKS) { myBarracks.push(i); if (!built) pendingBarracks++; }
    else if (bt === B_FACTORY) { myFactory.push(i); if (!built) pendingFactory++; }
    else if (bt === B_TURRET) { myTurrets.push(i); }
  }
  if (myCC.length === 0) return; // Defeated

  homeX = sim.bTx[myCC[0]] * FP + FP + FP_HALF;
  homeY = sim.bTy[myCC[0]] * FP + FP + FP_HALF;

  const myWorkers = [];
  const idleWorkers = [];
  const gasWorkers = [];
  const myCombat = [];
  const combatByType = new Int16Array(6);
  let myArmyPower = 0;
  let myArmyCx = 0;
  let myArmyCy = 0;

  for (let i = 0; i < sim.uCount; i++) {
    if (!sim.uAlive[i] || sim.uTeam[i] !== team) continue;
    const ut = sim.uType[i];
    const uId = sim.uId[i];
    if (ut === U_WORKER) {
      myWorkers.push(i);
      const ord = sim.uOrder[i];
      if (ord === ORD_NONE) idleWorkers.push(i);
      else if ((ord === ORD_HARVEST || ord === ORD_RETURN) && sim.uLastResIdx[i] >= 0 && sim.rType[sim.uLastResIdx[i]] === RES_GAS) {
        gasWorkers.push(i);
      }
    } else {
      myCombat.push(uId);
      combatByType[ut]++;
      myArmyPower += unitCostValue2(ut);
      myArmyCx += sim.uX[i];
      myArmyCy += sim.uY[i];
    }
  }
  if (myCombat.length > 0) {
    myArmyCx = idiv(myArmyCx, myCombat.length);
    myArmyCy = idiv(myArmyCy, myCombat.length);
  } else {
    myArmyCx = homeX;
    myArmyCy = homeY;
  }

  // 2. Update scout memory STRICTLY from currently visible enemies!
  // Decay stale sightings (> 2400 ticks old = 2 min)
  for (let t = 0; t < 6; t++) {
    if (sim.tick - ai.seenTick[t] > 2400) ai.seenCount[t] = 0;
  }
  const visEnemyTypeCount = new Int16Array(6);
  let threatX = -1, threatY = -1;
  let threatPowerNearBase = 0;
  let visEnemyPowerNearArmy = 0;

  for (let i = 0; i < sim.uCount; i++) {
    if (!sim.uAlive[i] || sim.uTeam[i] !== enemy) continue;
    // STRICT FOG CHECK: AI never sees units hidden in fog!
    if (!sim.isUnitVisibleTo(team, i)) continue;
    const ut = sim.uType[i];
    visEnemyTypeCount[ut]++;
    const pwr = unitCostValue2(ut);
    const ux = sim.uX[i];
    const uy = sim.uY[i];

    // Near any of our bases?
    for (let c = 0; c < myCC.length; c++) {
      const cx = sim.bTx[myCC[c]] * FP + FP;
      const cy = sim.bTy[myCC[c]] * FP + FP;
      if (ihypot(ux - cx, uy - cy) < 18000) {
        threatPowerNearBase += pwr;
        threatX = ux;
        threatY = uy;
      }
    }
    // Near our army?
    if (myCombat.length > 0 && ihypot(ux - myArmyCx, uy - myArmyCy) < 14000) {
      visEnemyPowerNearArmy += pwr;
    }
  }
  for (let t = 0; t < 6; t++) {
    if (visEnemyTypeCount[t] > 0) {
      ai.seenCount[t] = imax(ai.seenCount[t], visEnemyTypeCount[t]);
      ai.seenTick[t] = sim.tick;
    }
  }

  // Update remembered enemy building location strictly from visible ghosts
  const ghosts = sim.ghostBuildings[team];
  if (ghosts.length > 0) {
    // Prefer closest remembered enemy building (bonus weight for Command Center!)
    let picked = ghosts[0];
    let bestScore = 0x7fffffff;
    for (let i = 0; i < ghosts.length; i++) {
      const g = ghosts[i];
      const gd = BUILDING_DEFS[g.type];
      const gx = g.tx * FP + idiv(gd.w * FP, 2);
      const gy = g.ty * FP + idiv(gd.h * FP, 2);
      const d = ihypot(gx - myArmyCx, gy - myArmyCy) - (g.type === B_CC ? 8000 : 0);
      if (d < bestScore) { bestScore = d; picked = g; }
    }
    const gd = BUILDING_DEFS[picked.type];
    ai.seenEnemyBaseX = picked.tx * FP + idiv(gd.w * FP, 2);
    ai.seenEnemyBaseY = picked.ty * FP + idiv(gd.h * FP, 2);
    ai.seenEnemyBaseValid = 1;
  } else if (sim.isTileVisible(team, ai.seenEnemyBaseX >> 10, ai.seenEnemyBaseY >> 10)) {
    // Current target spot cleared — sweep enemy base, expansions, and corners systematically!
    const spots = team === 0
      ? [[106, 23], [84, 21], [108, 102], [75, 52], [43, 105], [16, 24], [64, 63]]
      : [[21, 104], [43, 105], [16, 24], [52, 74], [84, 21], [108, 102], [64, 63]];
    const pick = spots[(sim.tick >> 8) % spots.length];
    ai.seenEnemyBaseX = pick[0] * FP;
    ai.seenEnemyBaseY = pick[1] * FP;
    ai.seenEnemyBaseValid = 0;
  }

  // 3. Assign idle workers to minerals or gas!
  if (idleWorkers.length > 0) {
    // Keep up to 3 workers per completed refinery
    const needGas = myRefineries.some(bi => sim.bBuilt[bi]) && gasWorkers.length < myRefineries.length * 3;
    for (let k = 0; k < idleWorkers.length; k++) {
      const wi = idleWorkers[k];
      const wId = sim.uId[wi];
      if (needGas && k === 0) {
        const gIdx = _findNearestActiveGas(sim, sim.uX[wi], sim.uY[wi]);
        if (gIdx >= 0) {
          issueCmd(team, { type: CMD_HARVEST, unitIds: [wId], resIdx: gIdx, queue: false });
          continue;
        }
      }
      const mIdx = sim.findNearestResource(sim.uX[wi], sim.uY[wi], RES_MINERAL, 26000);
      if (mIdx >= 0) {
        issueCmd(team, { type: CMD_HARVEST, unitIds: [wId], resIdx: mIdx, queue: false });
      }
    }
  }
  // Move excess mineral workers to gas once refinery finishes
  const builtRefs = myRefineries.filter(bi => sim.bBuilt[bi] && sim.rActive[sim.bGeyserIdx[bi]]);
  if (builtRefs.length > 0 && gasWorkers.length < builtRefs.length * 2 && myWorkers.length >= 9) {
    const rIdx = sim.bGeyserIdx[builtRefs[0]];
    if (rIdx >= 0) {
      for (let k = 0; k < myWorkers.length; k++) {
        const wi = myWorkers[k];
        if (sim.uOrder[wi] === ORD_HARVEST && sim.uLastResIdx[wi] >= 0 && sim.rType[sim.uLastResIdx[wi]] === RES_MINERAL) {
          issueCmd(team, { type: CMD_HARVEST, unitIds: [sim.uId[wi]], resIdx: rIdx, queue: false });
          break;
        }
      }
    }
  }

  // 4. Train workers (up to 13 per CC, max 32 total)
  const targetWorkers = imin(32, myCC.length * 13);
  const queuedWorkers = _countQueuedType(sim, myCC, U_WORKER);
  if (myWorkers.length + queuedWorkers < targetWorkers && mins >= 50 && supFree >= 1) {
    const ccIds = myCC.filter(bi => sim.bBuilt[bi]).map(bi => sim.bId[bi]);
    if (ccIds.length > 0) {
      issueCmd(team, { type: CMD_TRAIN, bldgIds: ccIds, unitType: U_WORKER });
    }
  }

  // 5. Construction Macro (strictly paid with real minerals/gas by workers!)
  const builderSlot = _pickBuilderWorker(sim, myWorkers, homeX, homeY);
  if (builderSlot >= 0 && sim.tick - ai.lastBuildTryTick >= 20) {
    const builderId = sim.uId[builderSlot];
    const hasBuiltBarracks = myBarracks.some(bi => sim.bBuilt[bi]);
    const wantDepot = supFree <= 6 && supMax < 200 && pendingDepots === 0 && mins >= 100 && sim.tick > 100;
    const wantFirstBarracks = myBarracks.length === 0 && mins >= 150;
    const wantRefinery = myBarracks.length >= 1 && myRefineries.length === 0 && mins >= 75;
    const wantSecondRefinery = myCC.length >= 2 && myRefineries.length < 2 && mins >= 75 && gas < 180;
    const wantFactory = hasBuiltBarracks && myFactory.length === 0 && mins >= 170 && gas >= 80;
    const wantMoreBarracks = myBarracks.length < (mins > 600 ? 6 : (myCC.length >= 2 ? 4 : 2)) && mins >= 200 && pendingBarracks === 0 && sim.tick > 300;
    const wantMoreFactory = hasBuiltBarracks && myFactory.length < (mins > 700 ? 4 : (myCC.length >= 2 ? 2 : 1)) && mins >= 190 && gas >= 90 && pendingFactory === 0 && sim.tick > 900;
    const wantExpand = myCC.length < 3 && pendingCC === 0 && mins >= 340 && myWorkers.length >= 11 && sim.tick - ai.lastExpandTick > 800 && sim.tick > 900;
    const wantTurret = hasBuiltBarracks && myTurrets.length < (ai.aggressive ? 1 : 2) && mins >= 180 && sim.tick > 700;

    let builtSomething = false;
    if (wantDepot) {
      builtSomething = _tryPlaceNear(sim, team, builderId, B_DEPOT, sim.bTx[myCC[0]], sim.bTy[myCC[0]], issueCmd);
    } else if (wantFirstBarracks) {
      builtSomething = _tryPlaceNear(sim, team, builderId, B_BARRACKS, sim.bTx[myCC[0]], sim.bTy[myCC[0]], issueCmd);
    } else if (wantRefinery || wantSecondRefinery) {
      const gIdx = _findNearestUnrefinedGas(sim, homeX, homeY);
      if (gIdx >= 0) {
        builtSomething = issueCmd(team, {
          type: CMD_BUILD, unitIds: [builderId], bType: B_REFINERY, tx: sim.rTx[gIdx], ty: sim.rTy[gIdx], queue: false,
        });
      }
    } else if (wantFactory || wantMoreFactory) {
      builtSomething = _tryPlaceNear(sim, team, builderId, B_FACTORY, sim.bTx[myCC[0]], sim.bTy[myCC[0]], issueCmd);
    } else if (wantExpand) {
      const exp = _findExpansionSite(sim, team, homeX, homeY);
      if (exp) {
        builtSomething = issueCmd(team, { type: CMD_BUILD, unitIds: [builderId], bType: B_CC, tx: exp.tx, ty: exp.ty, queue: false });
        if (builtSomething) ai.lastExpandTick = sim.tick;
      }
    } else if (wantMoreBarracks) {
      builtSomething = _tryPlaceNear(sim, team, builderId, B_BARRACKS, sim.bTx[myCC[0]], sim.bTy[myCC[0]], issueCmd);
    } else if (wantTurret) {
      // Place turret slightly forward toward center bridge
      const ftx = sim.bTx[myCC[0]] + (team === 0 ? 8 : -8);
      const fty = sim.bTy[myCC[0]] + (team === 0 ? -4 : 4);
      builtSomething = _tryPlaceNear(sim, team, builderId, B_TURRET, ftx, fty, issueCmd);
    }
    if (builtSomething) ai.lastBuildTryTick = sim.tick;
  }

  // 6. Adaptive Counter Unit Production (trains from ALL ready buildings!)
  const desiredRatios = _computeCounterComposition(ai, team);
  const builtBarracksIds = myBarracks.filter(bi => sim.bBuilt[bi] && sim.bQLen[bi] < 2).map(bi => sim.bId[bi]);
  const builtFactoryIds = myFactory.filter(bi => sim.bBuilt[bi] && sim.bQLen[bi] < 2).map(bi => sim.bId[bi]);
  let remMins = sim.minerals[team];
  let remGas = sim.gas[team];
  let remSup = supFree;

  for (let n = 0; n < builtFactoryIds.length && remSup >= 2; n++) {
    const fPick = _pickBestUnit(sim, team, [U_VANGUARD, U_TANK, U_ARTILLERY], combatByType, desiredRatios, remMins, remGas, remSup);
    if (fPick < 0) break;
    if (issueCmd(team, { type: CMD_TRAIN, bldgIds: builtFactoryIds, unitType: fPick })) {
      const ud = UNIT_DEFS[fPick];
      remMins -= ud.minerals; remGas -= ud.gas; remSup -= ud.supply;
      combatByType[fPick]++;
    } else break;
  }
  const reserveGas = (myFactory.length === 0 && myBarracks.length > 0) ? 80 : 0;
  for (let n = 0; n < builtBarracksIds.length && remSup >= 1; n++) {
    const bPick = _pickBestUnit(sim, team, [U_RIFLE, U_RANGER], combatByType, desiredRatios, remMins, imax(0, remGas - reserveGas), remSup);
    if (bPick < 0) break;
    if (issueCmd(team, { type: CMD_TRAIN, bldgIds: builtBarracksIds, unitType: bPick })) {
      const ud = UNIT_DEFS[bPick];
      remMins -= ud.minerals; remGas -= ud.gas; remSup -= ud.supply;
      combatByType[bPick]++;
    } else break;
  }

  // Set rally points of production buildings toward forward rally spot
  if (sim.tick % 200 === 0) {
    const prodIds = myBarracks.concat(myFactory).map(bi => sim.bId[bi]);
    if (prodIds.length > 0) {
      issueCmd(team, { type: CMD_RALLY, bldgIds: prodIds, x: ai.rallyX, y: ai.rallyY });
    }
  }

  // 7. Scouting (sends early scout to learn enemy composition & base!)
  if (sim.tick >= 260 && sim.tick - ai.lastScoutTick >= 420) {
    let scout = -1;
    // Prefer Vanguard scout, else Rifleman, else 1 spare worker early
    for (let i = 0; i < sim.uCount; i++) {
      if (!sim.uAlive[i] || sim.uTeam[i] !== team) continue;
      if (sim.uType[i] === U_VANGUARD) { scout = i; break; }
      if (scout < 0 && sim.uType[i] === U_RIFLE) scout = i;
    }
    if (scout < 0 && myWorkers.length >= 10 && sim.tick < 600) {
      scout = myWorkers[myWorkers.length - 1];
    }
    if (scout >= 0) {
      ai.lastScoutTick = sim.tick;
      ai.scoutUnitId = sim.uId[scout];
      const tx = ai.seenEnemyBaseValid ? ai.seenEnemyBaseX : (team === 0 ? 107 * FP : 20 * FP);
      const ty = ai.seenEnemyBaseValid ? ai.seenEnemyBaseY : (team === 0 ? 24 * FP : 104 * FP);
      issueCmd(team, { type: CMD_MOVE, unitIds: [sim.uId[scout]], x: tx, y: ty, queue: false });
    }
  }

  // 8. Tactical Defense, Retreat, Regroup & Multi-Lane Attack!
  if (myCombat.length === 0) return;

  // Priority A: Defend own base under attack (without pulling entire winning army home for 1 scout!)
  if (threatPowerNearBase > 0 && threatX >= 0) {
    if (threatPowerNearBase >= 500 || myArmyPower < 1400 || ai.phase !== 1) {
      ai.phase = 0;
      issueCmd(team, { type: CMD_ATTACK_MOVE, unitIds: myCombat, x: threatX, y: threatY, queue: false });
      return;
    }
    // Small raid while our main army is attacking: pull only the closest 6 combat units to defend
    const sorted = myCombat
      .map(id => {
        const si = sim.unitIdToIdx.get(id);
        return { id, d: si !== undefined ? ihypot(sim.uX[si] - threatX, sim.uY[si] - threatY) : 999999 };
      })
      .sort((a, b) => a.d - b.d);
    const defenders = sorted.slice(0, imin(6, sorted.length)).map(x => x.id);
    if (defenders.length > 0) {
      issueCmd(team, { type: CMD_ATTACK_MOVE, unitIds: defenders, x: threatX, y: threatY, queue: false });
    }
  }

  // Priority B: Retreat if outnumbered in open battle (never cheats — compares ONLY visible enemies!)
  if (ai.phase === 1 && visEnemyPowerNearArmy > 0 && myArmyPower * 100 < visEnemyPowerNearArmy * 72) {
    if (sim.tick - ai.lastRetreatTick > 100) {
      ai.phase = 2;
      ai.lastRetreatTick = sim.tick;
      // Retreat straight toward own base rally
      const rx = homeX + (team === 0 ? 14 * FP : -14 * FP);
      const ry = homeY + (team === 0 ? -8 * FP : 8 * FP);
      issueCmd(team, { type: CMD_MOVE, unitIds: myCombat, x: rx, y: ry, queue: false });
      return;
    }
  }

  // Priority C: Launch coordinated attack once army threshold is reached (and recovered after retreat)
  const readyAfterRetreat = ai.phase !== 2 || sim.tick - ai.lastRetreatTick > 140;
  const timePressure = sim.tick > 3000 ? 800 : (sim.tick > 1800 ? 400 : 0);
  const threshold = imax(650, ai.nextWaveMinPower - timePressure);

  if (readyAfterRetreat && myArmyPower >= threshold && sim.tick - ai.lastAttackTick >= 130) {
    ai.phase = 1;
    ai.lastAttackTick = sim.tick;
    const lane = ai.attackLane % 3;
    ai.attackLane++;

    const destX = ai.seenEnemyBaseX;
    const destY = ai.seenEnemyBaseY;

    // Split army into forward units (already crossed river -> push straight on!)
    // and rear units (on our side -> route via chosen flank/center lane).
    const forward = [];
    const rear = [];
    for (let i = 0; i < myCombat.length; i++) {
      const si = sim.unitIdToIdx.get(myCombat[i]);
      if (si === undefined) continue;
      const uxTile = sim.uX[si] >> 10;
      const crossed = (team === 0 && uxTile >= 62) || (team === 1 && uxTile <= 65);
      if (crossed) forward.push(myCombat[i]);
      else rear.push(myCombat[i]);
    }
    if (forward.length > 0) {
      issueCmd(team, { type: CMD_ATTACK_MOVE, unitIds: forward, x: destX, y: destY, queue: false });
    }
    if (rear.length > 0) {
      if (sim.tick > 2800 || ai.seenEnemyBaseValid) {
        issueCmd(team, { type: CMD_ATTACK_MOVE, unitIds: rear, x: destX, y: destY, queue: false });
      } else if (lane === 1) {
        issueCmd(team, { type: CMD_ATTACK_MOVE, unitIds: rear, x: 58 * FP, y: 21 * FP, queue: false });
        issueCmd(team, { type: CMD_ATTACK_MOVE, unitIds: rear, x: destX, y: destY, queue: true });
      } else if (lane === 2) {
        issueCmd(team, { type: CMD_ATTACK_MOVE, unitIds: rear, x: 68 * FP, y: 105 * FP, queue: false });
        issueCmd(team, { type: CMD_ATTACK_MOVE, unitIds: rear, x: destX, y: destY, queue: true });
      } else {
        issueCmd(team, { type: CMD_ATTACK_MOVE, unitIds: rear, x: 64 * FP, y: 63 * FP, queue: false });
        issueCmd(team, { type: CMD_ATTACK_MOVE, unitIds: rear, x: destX, y: destY, queue: true });
      }
    }
    ai.nextWaveMinPower = iclamp(ai.nextWaveMinPower + 80, 900, 1900);
  }
}

// Compute desired unit counts based STRICTLY on scouted enemy composition.
function _computeCounterComposition(ai) {
  const s = ai.seenCount;
  const enemyLight = s[U_RIFLE] + s[U_RANGER];
  const enemyArmor = s[U_VANGUARD] + s[U_TANK] * 2;
  const enemyArt = s[U_ARTILLERY];
  const enemyRifle = s[U_RIFLE];

  // Baseline weights (out of 100)
  let wRifle = 34;
  let wRanger = 20;
  let wVanguard = 20;
  let wTank = 16;
  let wArt = 10;

  if (enemyRifle >= 5) {
    // Enemy massing light bio -> pivot to Tank splash & Vanguard!
    wTank += 16;
    wVanguard += 12;
    wRifle -= 10;
  }
  if (enemyArmor >= 4) {
    // Enemy armored force -> pivot to Ranger anti-armor & Artillery!
    wRanger += 20;
    wArt += 10;
    wVanguard -= 6;
  }
  if (enemyArt >= 2) {
    // Enemy artillery -> flank hard with fast Vanguards!
    wVanguard += 22;
    wTank -= 8;
  }
  if (s[U_RANGER] >= 5 && enemyArmor < 3) {
    // Enemy Ranger heavy -> flood Riflemen + Vanguard!
    wRifle += 20;
    wVanguard += 12;
    wTank -= 8;
  }

  return [
    0,
    imax(8, wRifle),
    imax(8, wRanger),
    imax(8, wVanguard),
    imax(6, wTank),
    imax(4, wArt),
  ];
}

function _pickBestUnit(sim, team, options, curCounts, desiredWeights, mins, gas, supFree) {
  let totalCur = 1;
  for (let t = 1; t < 6; t++) totalCur += curCounts[t];
  let totalW = 1;
  for (let t = 1; t < 6; t++) totalW += desiredWeights[t];

  let bestType = -1;
  let bestScore = -999999;
  for (let i = 0; i < options.length; i++) {
    const ut = options[i];
    const d = UNIT_DEFS[ut];
    if (mins < d.minerals || gas < d.gas || supFree < d.supply) continue;
    // Integer deficit score = desiredShare - actualShare
    const desired = idiv(desiredWeights[ut] * 1000, totalW);
    const actual = idiv(curCounts[ut] * 1000, totalCur);
    const score = desired - actual;
    if (score > bestScore) {
      bestScore = score;
      bestType = ut;
    }
  }
  return bestType;
}

function _countQueuedType(sim, bldgSlots, uType) {
  let c = 0;
  for (let i = 0; i < bldgSlots.length; i++) {
    const bi = bldgSlots[i];
    const base = bi * 5;
    for (let q = 0; q < sim.bQLen[bi]; q++) {
      if (sim.bQTypes[base + q] === uType) c++;
    }
  }
  return c;
}

function _pickBuilderWorker(sim, myWorkers, homeX, homeY) {
  let best = -1;
  let bestD = 0x7fffffff;
  for (let i = 0; i < myWorkers.length; i++) {
    const wi = myWorkers[i];
    const ord = sim.uOrder[wi];
    if (ord === ORD_BUILD || ord === ORD_RETURN) continue;
    const d = ihypot(sim.uX[wi] - homeX, sim.uY[wi] - homeY);
    if (ord === ORD_NONE) return wi;
    if (d < bestD) { bestD = d; best = wi; }
  }
  return best;
}

function _tryPlaceNear(sim, team, builderId, bType, baseTx, baseTy, issueCmd) {
  const bd = BUILDING_DEFS[bType];
  // Deterministic spiral search keeping 1-tile walking avenue around placed buildings
  for (let r = 4; r <= 18; r += 2) {
    for (let dy = -r; dy <= r; dy += 2) {
      for (let dx = -r; dx <= r; dx += 2) {
        if (Math.abs(dx) < r && Math.abs(dy) < r) continue;
        const tx = baseTx + dx;
        const ty = baseTy + dy;
        if (!sim.canPlaceBuilding(team, bType, tx, ty)) continue;
        let clear = true;
        for (let my = -1; my <= bd.h && clear; my++) {
          for (let mx = -1; mx <= bd.w; mx++) {
            if (mx >= 0 && mx < bd.w && my >= 0 && my < bd.h) continue;
            const nx = tx + mx, ny = ty + my;
            if (nx >= 0 && ny >= 0 && nx < MAP_W && ny < MAP_H && !sim.walkable[ny * MAP_W + nx]) {
              clear = false; break;
            }
          }
        }
        if (clear && issueCmd(team, { type: CMD_BUILD, unitIds: [builderId], bType, tx, ty, queue: false })) {
          return true;
        }
      }
    }
  }
  // Fallback without margin if base gets very crowded
  for (let r = 4; r <= 20; r += 2) {
    for (let dy = -r; dy <= r; dy += 2) {
      for (let dx = -r; dx <= r; dx += 2) {
        const tx = baseTx + dx;
        const ty = baseTy + dy;
        if (sim.canPlaceBuilding(team, bType, tx, ty)) {
          if (issueCmd(team, { type: CMD_BUILD, unitIds: [builderId], bType, tx, ty, queue: false })) return true;
        }
      }
    }
  }
  return false;
}

function _findNearestUnrefinedGas(sim, x, y) {
  let best = -1;
  let bestD = 26000;
  for (let i = 0; i < sim.rCount; i++) {
    if (!sim.rActive[i] || sim.rType[i] !== RES_GAS || sim.rHasRefinery[i]) continue;
    const rx = sim.rTx[i] * FP + FP;
    const ry = sim.rTy[i] * FP + FP;
    const d = ihypot(rx - x, ry - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

function _findNearestActiveGas(sim, x, y) {
  let best = -1;
  let bestD = 24000;
  for (let i = 0; i < sim.rCount; i++) {
    if (!sim.rActive[i] || sim.rType[i] !== RES_GAS || !sim.rHasRefinery[i]) continue;
    const rx = sim.rTx[i] * FP + FP;
    const ry = sim.rTy[i] * FP + FP;
    const d = ihypot(rx - x, ry - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

// Find nearest mineral cluster without an existing friendly Command Center.
function _findExpansionSite(sim, team, homeX, homeY) {
  let best = null;
  let bestD = 0x7fffffff;
  for (let i = 0; i < sim.rCount; i++) {
    if (!sim.rActive[i] || sim.rType[i] !== RES_MINERAL) continue;
    const mx = sim.rTx[i] * FP + FP_HALF;
    const my = sim.rTy[i] * FP + FP_HALF;
    // Skip clusters that already have a friendly CC within 14 tiles
    let covered = false;
    for (let b = 0; b < sim.bCount; b++) {
      if (!sim.bAlive[b] || sim.bTeam[b] !== team || sim.bType[b] !== B_CC) continue;
      const cx = sim.bTx[b] * FP + FP + FP_HALF;
      const cy = sim.bTy[b] * FP + FP + FP_HALF;
      if (ihypot(cx - mx, cy - my) < 14 * FP) { covered = true; break; }
    }
    if (covered) continue;
    const dist = ihypot(mx - homeX, my - homeY);
    if (dist < bestD) {
      // Find valid CC placement offset near mineral cluster
      for (let r = 3; r <= 7; r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const tx = sim.rTx[i] + dx;
            const ty = sim.rTy[i] + dy;
            if (sim.canPlaceBuilding(team, B_CC, tx, ty)) {
              bestD = dist;
              best = { tx, ty };
              dy = 999; dx = 999; r = 999;
            }
          }
        }
      }
    }
  }
  return best;
}
