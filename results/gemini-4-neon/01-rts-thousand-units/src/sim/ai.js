// Fair, zero-cheat, fog-respecting deterministic RTS AI.
// Strictly integer/fixed-point math only. Uses its own RNG separate from sim.rng
// so replay playback (with AI disabled) matches live sim hashes bit-for-bit!

import {
  TILE_FP, TILE_FP_SHIFT, iclamp, imax, imin, ihypot, tileToFP, fpToTile,
} from './fixed.js';
import { DeterministicRNG } from './rng.js';
import {
  MAP_W, MAP_H, MAX_UNITS, MAX_BUILDINGS, MAX_ORDERS, MAX_PROD_QUEUE,
  BLD_ID_OFFSET, RES_ID_OFFSET, FOG_VISIBLE,
  RES_CRYSTAL, RES_FLUX,
  U_HARVESTER, U_TROOPER, U_LANCER, U_PYRO, U_RAILWALKER, U_ARTILLERY, UNIT_TYPE_COUNT,
  B_NEXUS, B_PYLON, B_REFINERY, B_BARRACKS, B_FOUNDRY, B_TURRET,
  ORD_NONE, ORD_BUILD, ORD_HARVEST,
  CMD_MOVE, CMD_ATTACK_MOVE, CMD_HARVEST, CMD_BUILD, CMD_TRAIN, CMD_RALLY,
  UNIT_DEFS, BUILDING_DEFS,
} from './constants.js';

export class FairAI {
  constructor(team, seed, style = -1) {
    this.team = team | 0;
    this.rng = new DeterministicRNG((seed ^ Math.imul((team + 1) | 0, 0x9e3779b9)) | 0);
    // Opening doctrine (0 = Aggressive Bio/Raider, 1 = Macro Mech/Siege), still 100% fair & adaptive!
    this.style = style >= 0 ? (style | 0) : ((team + (seed & 1)) & 1);

    // Fog-only intelligence memory (updated strictly from visible enemies!)
    this.scoutedUnits = new Int32Array(UNIT_TYPE_COUNT);
    this.scoutedTurrets = 0;
    this.knownEnemyBases = []; // { tx, ty, lastSeenTick }
    this.lastScoutTick = -999;
    this.scoutUnitId = -1;

    // Tactical state
    this.state = 'BUILDUP'; // 'BUILDUP' | 'ATTACK' | 'RETREAT'
    this.attackTargetX = 0;
    this.attackTargetY = 0;
    this.retreatUntilTick = 0;
    this.lastAttackCmdTick = -999;
    this.lastMacroTick = -999;
    this.expandAttemptTick = -999;
    this.waveCount = 0;
  }

  // Returns an array of standard Command objects for this tick (recorded in replay!)
  think(sim) {
    const cmds = [];
    const tick = sim.tick;
    const team = this.team;

    // Think every 10 ticks (2 Hz decision rate — fast, human-like APM, zero lag!)
    if (((tick + team * 5) % 10) !== 0) return cmds;

    // Gather ONLY own units/buildings and VISIBLE enemy units/buildings (ZERO CHEATING!)
    const myWorkers = [];
    const idleWorkers = [];
    const myCombat = [];
    const myUnitCounts = new Int32Array(UNIT_TYPE_COUNT);

    for (let u = 0; u < sim.unitHighWater; u++) {
      if (!sim.uAlive[u] || sim.uTeam[u] !== team) continue;
      const ut = sim.uType[u];
      myUnitCounts[ut]++;
      if (ut === U_HARVESTER) {
        myWorkers.push(u);
        if (sim.uOrderCount[u] === 0) idleWorkers.push(u);
      } else {
        myCombat.push(u);
      }
    }

    const myNexuses = [];
    const myBarracks = [];
    const myFoundries = [];
    const myRefineries = [];
    const myTurrets = [];
    let pendingPylons = 0;
    let pendingBarracks = 0;
    let pendingFoundries = 0;
    let pendingNexuses = 0;
    let pendingRefineries = 0;
    let pendingTurrets = 0;

    for (let b = 0; b < sim.buildingHighWater; b++) {
      if (!sim.bAlive[b] || sim.bTeam[b] !== team) continue;
      const bt = sim.bType[b];
      const built = sim.bBuilt[b];
      if (bt === B_NEXUS) { if (built) myNexuses.push(b); else pendingNexuses++; }
      else if (bt === B_PYLON) { if (!built) pendingPylons++; }
      else if (bt === B_BARRACKS) { if (built) myBarracks.push(b); else pendingBarracks++; }
      else if (bt === B_FOUNDRY) { if (built) myFoundries.push(b); else pendingFoundries++; }
      else if (bt === B_REFINERY) { if (built) myRefineries.push(b); else pendingRefineries++; }
      else if (bt === B_TURRET) { if (built) myTurrets.push(b); else pendingTurrets++; }
    }

    // Count workers already walking to construct buildings
    for (let i = 0; i < myWorkers.length; i++) {
      const w = myWorkers[i];
      if (sim.uOrderCount[w] > 0 && sim.uOrderType[w * MAX_ORDERS] === ORD_BUILD) {
        const bt = sim.uOrderArg[w * MAX_ORDERS];
        if (bt === B_PYLON) pendingPylons++;
        else if (bt === B_BARRACKS) pendingBarracks++;
        else if (bt === B_FOUNDRY) pendingFoundries++;
        else if (bt === B_NEXUS) pendingNexuses++;
        else if (bt === B_REFINERY) pendingRefineries++;
        else if (bt === B_TURRET) pendingTurrets++;
      }
    }

    if (myNexuses.length === 0 && myWorkers.length === 0 && myCombat.length === 0) return cmds;

    const mainBase = myNexuses.length > 0 ? myNexuses[0] : -1;
    const homeX = mainBase >= 0 ? sim.bX[mainBase] : tileToFP(team === 0 ? 16 : 111);
    const homeY = mainBase >= 0 ? sim.bY[mainBase] : tileToFP(team === 0 ? 16 : 111);

    // 1. Update fog-filtered scouting intel
    const visibleEnemies = this._scanVisibleEnemies(sim);

    // 2. Worker management: assign idle workers + saturate refineries
    this._manageWorkers(sim, cmds, myWorkers, idleWorkers, myRefineries, homeX, homeY);

    // 3. Macro economy & building construction (every 20 ticks = 1s)
    if (tick - this.lastMacroTick >= 20) {
      this.lastMacroTick = tick;
      this._manageMacro(
        sim, cmds, myWorkers, myNexuses, myBarracks, myFoundries, myRefineries, myTurrets,
        myUnitCounts, pendingPylons, pendingBarracks, pendingFoundries, pendingNexuses, pendingRefineries, pendingTurrets,
        homeX, homeY
      );
    }

    // 4. Scouting orders (fair fog scouting!)
    this._manageScouting(sim, cmds, myWorkers, myCombat, homeX, homeY);

    // 5. Tactical army control (defense, timing attacks, retreat when outmatched!)
    this._manageArmy(sim, cmds, myCombat, myNexuses, myTurrets, visibleEnemies, homeX, homeY);

    return cmds;
  }

  _scanVisibleEnemies(sim) {
    const team = this.team;
    const fog = sim.fog[team];
    const visUnits = [];
    const visBuildings = [];

    // Slow decay of remembered enemy composition every 100 ticks
    if ((sim.tick % 100) === 0) {
      for (let i = 0; i < UNIT_TYPE_COUNT; i++) {
        this.scoutedUnits[i] = (this.scoutedUnits[i] * 7 / 8) | 0;
      }
      this.scoutedTurrets = (this.scoutedTurrets * 3 / 4) | 0;
    }

    const curSeenTypes = new Int32Array(UNIT_TYPE_COUNT);
    for (let u = 0; u < sim.unitHighWater; u++) {
      if (!sim.uAlive[u] || sim.uTeam[u] === team) continue;
      if (!sim.isUnitVisibleTo(team, u)) continue;
      visUnits.push(u);
      curSeenTypes[sim.uType[u]]++;
    }
    for (let i = 0; i < UNIT_TYPE_COUNT; i++) {
      if (curSeenTypes[i] > this.scoutedUnits[i]) {
        this.scoutedUnits[i] = curSeenTypes[i];
      }
    }

    let seenTurrets = 0;
    for (let b = 0; b < sim.buildingHighWater; b++) {
      if (!sim.bAlive[b] || sim.bTeam[b] === team) continue;
      const btx = iclamp(sim.bX[b] >> TILE_FP_SHIFT, 0, MAP_W - 1);
      const bty = iclamp(sim.bY[b] >> TILE_FP_SHIFT, 0, MAP_H - 1);
      if (fog[bty * MAP_W + btx] !== FOG_VISIBLE) continue;
      visBuildings.push(b);
      if (sim.bType[b] === B_TURRET) seenTurrets++;
      // Remember confirmed enemy base/building coordinates
      const tx = sim.bTileX[b];
      const ty = sim.bTileY[b];
      let found = false;
      for (let k = 0; k < this.knownEnemyBases.length; k++) {
        const kb = this.knownEnemyBases[k];
        if (ihypot(tileToFP(kb.tx - tx), tileToFP(kb.ty - ty)) < 10 * TILE_FP) {
          kb.tx = tx;
          kb.ty = ty;
          kb.lastSeenTick = sim.tick;
          found = true;
          break;
        }
      }
      if (!found) {
        this.knownEnemyBases.push({ tx, ty, lastSeenTick: sim.tick });
      }
    }
    if (seenTurrets > this.scoutedTurrets) this.scoutedTurrets = seenTurrets;

    // Prune known enemy base locations if we currently see that spot empty!
    for (let k = this.knownEnemyBases.length - 1; k >= 0; k--) {
      const kb = this.knownEnemyBases[k];
      const idx = iclamp(kb.ty, 0, MAP_H - 1) * MAP_W + iclamp(kb.tx, 0, MAP_W - 1);
      if (fog[idx] === FOG_VISIBLE) {
        let stillThere = false;
        for (let i = 0; i < visBuildings.length; i++) {
          const vb = visBuildings[i];
          if (ihypot(sim.bX[vb] - tileToFP(kb.tx), sim.bY[vb] - tileToFP(kb.ty)) < 10 * TILE_FP) {
            stillThere = true;
            break;
          }
        }
        if (!stillThere) this.knownEnemyBases.splice(k, 1);
      }
    }

    return { units: visUnits, buildings: visBuildings };
  }

  _manageWorkers(sim, cmds, myWorkers, idleWorkers, myRefineries, homeX, homeY) {
    const team = this.team;

    // Send idle workers to nearest crystal
    if (idleWorkers.length > 0) {
      for (let i = 0; i < idleWorkers.length; i++) {
        const w = idleWorkers[i];
        if (w === this.scoutUnitId) continue;
        const r = sim._findNearestResource(team, sim.uX[w], sim.uY[w], RES_CRYSTAL);
        if (r >= 0) {
          cmds.push({ p: team, type: CMD_HARVEST, u: [w], target: RES_ID_OFFSET + r, shift: 0 });
        }
      }
    }

    // Ensure up to 3 workers assigned to each completed Refinery
    if ((sim.tick % 40) === 0 && myRefineries.length > 0) {
      for (let i = 0; i < myRefineries.length; i++) {
        const refB = myRefineries[i];
        const gId = sim.bGeyserId[refB];
        if (gId < 0 || sim.rAmount[gId] <= 0) continue;
        const targetId = BLD_ID_OFFSET + refB;
        let assigned = 0;
        for (let j = 0; j < myWorkers.length; j++) {
          const w = myWorkers[j];
          const base = w * MAX_ORDERS;
          if (sim.uOrderCount[w] > 0 && sim.uOrderType[base] === ORD_HARVEST && sim.uOrderArg[base] === targetId) {
            assigned++;
          }
        }
        if (assigned < 3) {
          // Pick closest mineral-harvesting worker near this refinery
          let bestW = -1;
          let bestD = 22 * TILE_FP;
          for (let j = 0; j < myWorkers.length; j++) {
            const w = myWorkers[j];
            if (w === this.scoutUnitId) continue;
            const base = w * MAX_ORDERS;
            if (sim.uOrderCount[w] > 0 && sim.uOrderType[base] === ORD_BUILD) continue;
            if (sim.uOrderCount[w] > 0 && sim.uOrderType[base] === ORD_HARVEST && sim.uOrderArg[base] >= BLD_ID_OFFSET && sim.uOrderArg[base] < RES_ID_OFFSET) continue;
            const d = ihypot(sim.uX[w] - sim.bX[refB], sim.uY[w] - sim.bY[refB]);
            if (d < bestD) { bestD = d; bestW = w; }
          }
          if (bestW >= 0) {
            cmds.push({ p: team, type: CMD_HARVEST, u: [bestW], target: targetId, shift: 0 });
          }
        }
      }
    }
  }

  _manageMacro(
    sim, cmds, myWorkers, myNexuses, myBarracks, myFoundries, myRefineries, myTurrets,
    myUnitCounts, pendingPylons, pendingBarracks, pendingFoundries, pendingNexuses, pendingRefineries, pendingTurrets,
    homeX, homeY
  ) {
    const team = this.team;
    let m = sim.minerals[team];
    let g = sim.gas[team];
    const supUsed = sim.supplyUsed[team];
    const supCap = sim.supplyCap[team];
    const workerCount = myUnitCounts[U_HARVESTER];
    const targetWorkers = imin(32, imax(14, myNexuses.length * 13));

    const pickBuilder = (nearX, nearY) => {
      let best = -1;
      let bestD = 0x7fffffff;
      for (let i = 0; i < myWorkers.length; i++) {
        const w = myWorkers[i];
        if (w === this.scoutUnitId) continue;
        if (sim.uOrderCount[w] > 0 && sim.uOrderType[w * MAX_ORDERS] === ORD_BUILD) continue;
        const d = ihypot(sim.uX[w] - nearX, sim.uY[w] - nearY);
        if (d < bestD) { bestD = d; best = w; }
      }
      return best;
    };

    // 1. Supply Pylon if near supply block!
    const effCap = supCap + pendingPylons * 12;
    if (supUsed + 6 >= effCap && supCap < 200 && m >= 100 && pendingPylons < 2 && myNexuses.length > 0) {
      const spot = this._findBuildSpot(sim, B_PYLON, fpToTile(homeX), fpToTile(homeY), 14);
      const builder = spot ? pickBuilder(tileToFP(spot.tx), tileToFP(spot.ty)) : -1;
      if (spot && builder >= 0) {
        cmds.push({ p: team, type: CMD_BUILD, u: [builder], bType: B_PYLON, tx: spot.tx, ty: spot.ty, shift: 0 });
        m -= 100;
      }
    }

    // 2. Train Workers at Nexuses
    if (workerCount < targetWorkers && m >= 50 && supUsed + 1 <= supCap) {
      for (let i = 0; i < myNexuses.length; i++) {
        const nb = myNexuses[i];
        if (sim.bQueueCount[nb] < 2 && m >= 50) {
          cmds.push({ p: team, type: CMD_TRAIN, b: [nb], uType: U_HARVESTER });
          m -= 50;
          break;
        }
      }
    }

    // 3. Build Refinery on nearest free geyser near an owned Nexus
    const wantRefineries = imin(myNexuses.length + 1, 3);
    if (myRefineries.length + pendingRefineries < wantRefineries && myBarracks.length + pendingBarracks >= 1 && m >= 75) {
      const gSpot = this._findRefinerySpot(sim, myNexuses);
      const builder = gSpot ? pickBuilder(tileToFP(gSpot.tx), tileToFP(gSpot.ty)) : -1;
      if (gSpot && builder >= 0) {
        cmds.push({ p: team, type: CMD_BUILD, u: [builder], bType: B_REFINERY, tx: gSpot.tx, ty: gSpot.ty, shift: 0 });
        m -= 75;
      }
    }

    // 4. Build Barracks (scale aggressively with economy!)
    const wantBarracks = this.style === 0
      ? imin(6, 2 + myNexuses.length + (m > 450 ? 2 : 0))
      : imin(5, 1 + myNexuses.length + (m > 500 ? 1 : 0));
    if (myBarracks.length + pendingBarracks < wantBarracks && m >= 150 && pendingBarracks < 2) {
      const anchorB = myNexuses[myNexuses.length - 1];
      const atx = anchorB !== undefined ? fpToTile(sim.bX[anchorB]) : fpToTile(homeX);
      const aty = anchorB !== undefined ? fpToTile(sim.bY[anchorB]) : fpToTile(homeY);
      const spot = this._findBuildSpot(sim, B_BARRACKS, atx, aty, 16);
      const builder = spot ? pickBuilder(tileToFP(spot.tx), tileToFP(spot.ty)) : -1;
      if (spot && builder >= 0) {
        cmds.push({ p: team, type: CMD_BUILD, u: [builder], bType: B_BARRACKS, tx: spot.tx, ty: spot.ty, shift: 0 });
        m -= 150;
      }
    }

    // 5. Build Foundry (tech to Railwalkers & Artillery!)
    const wantFoundries = this.style === 1
      ? imin(3, myNexuses.length + (m > 500 && g > 200 ? 1 : 0))
      : (sim.tick > 1400 ? imin(3, myNexuses.length) : 1);
    if (myBarracks.length >= 1 && myFoundries.length + pendingFoundries < wantFoundries && m >= 200 && g >= 75 && pendingFoundries === 0) {
      const spot = this._findBuildSpot(sim, B_FOUNDRY, fpToTile(homeX), fpToTile(homeY), 16);
      const builder = spot ? pickBuilder(tileToFP(spot.tx), tileToFP(spot.ty)) : -1;
      if (spot && builder >= 0) {
        cmds.push({ p: team, type: CMD_BUILD, u: [builder], bType: B_FOUNDRY, tx: spot.tx, ty: spot.ty, shift: 0 });
        m -= 200;
        g -= 75;
      }
    }

    // 6. Expand to Natural / Third Base!
    const wantNexuses = sim.tick > 3200 ? 3 : sim.tick > 1300 ? 2 : 1;
    if (
      myNexuses.length + pendingNexuses < wantNexuses &&
      pendingNexuses === 0 &&
      m >= 350 &&
      sim.tick - this.expandAttemptTick > 200
    ) {
      const expSpot = this._findExpansionSpot(sim, myNexuses, homeX, homeY);
      const builder = expSpot ? pickBuilder(tileToFP(expSpot.tx), tileToFP(expSpot.ty)) : -1;
      if (expSpot && builder >= 0) {
        this.expandAttemptTick = sim.tick;
        cmds.push({ p: team, type: CMD_BUILD, u: [builder], bType: B_NEXUS, tx: expSpot.tx, ty: expSpot.ty, shift: 0 });
        m -= 350;
      }
    }

    // 7. Defensive Turret near natural/main entrance (1 per Nexus, max 3)
    if (
      myBarracks.length >= 1 &&
      myTurrets.length + pendingTurrets < imin(3, myNexuses.length) &&
      sim.tick > 1400 &&
      m >= 125 && g >= 25 &&
      pendingTurrets === 0
    ) {
      const anchorB = myNexuses[myNexuses.length - 1];
      if (anchorB !== undefined) {
        // Place turret toward map center from base
        const btx = fpToTile(sim.bX[anchorB]);
        const bty = fpToTile(sim.bY[anchorB]);
        const dirX = btx < 64 ? 6 : -6;
        const dirY = bty < 64 ? 6 : -6;
        const spot = this._findBuildSpot(sim, B_TURRET, btx + dirX, bty + dirY, 10);
        const builder = spot ? pickBuilder(tileToFP(spot.tx), tileToFP(spot.ty)) : -1;
        if (spot && builder >= 0) {
          cmds.push({ p: team, type: CMD_BUILD, u: [builder], bType: B_TURRET, tx: spot.tx, ty: spot.ty, shift: 0 });
          m -= 125;
          g -= 25;
        }
      }
    }

    // 8. Adaptive Counter Unit Production!
    // Choose unit types based on what enemy composition was ACTUALLY SCOUTED!
    const enemyLight = this.scoutedUnits[U_TROOPER] + this.scoutedUnits[U_LANCER];
    const enemyArmored = this.scoutedUnits[U_PYRO] + this.scoutedUnits[U_RAILWALKER] + this.scoutedUnits[U_ARTILLERY];
    const enemySiege = this.scoutedUnits[U_ARTILLERY] + this.scoutedTurrets;

    // Barracks production (Trooper / Lancer / Pyro)
    if (myBarracks.length > 0 && supUsed + 2 <= supCap) {
      for (let i = 0; i < myBarracks.length; i++) {
        const bb = myBarracks[i];
        if (sim.bQueueCount[bb] >= 2) continue;

        let pick = U_TROOPER;
        const roll = this.rng.nextInt(100);

        if (enemyLight >= 4 && enemyLight > enemyArmored && m >= 100 && g >= 25) {
          // Counter Light swarms with Pyros!
          pick = roll < 60 ? U_PYRO : roll < 85 ? U_TROOPER : U_LANCER;
        } else if (enemySiege >= 2 && m >= 75 && g >= 25) {
          // Counter Artillery/Turrets with fast Lancers!
          pick = roll < 65 ? U_LANCER : U_TROOPER;
        } else if (enemyArmored >= 3 && m >= 75 && g >= 25) {
          // Counter Armored with Lancers + Trooper meatshield!
          pick = roll < 55 ? U_LANCER : U_TROOPER;
        } else {
          // Opening doctrine mix before enemy army is heavily scouted
          if (this.style === 0) {
            pick = (roll < 35 && m >= 100 && g >= 25) ? U_PYRO
              : (roll < 65 && m >= 75 && g >= 25) ? U_LANCER
              : U_TROOPER;
          } else {
            pick = (roll < 30 && m >= 100 && g >= 25) ? U_PYRO
              : (roll < 50 && m >= 75 && g >= 25) ? U_LANCER
              : U_TROOPER;
          }
        }

        const uDef = UNIT_DEFS[pick];
        if (m >= uDef.costM && g >= uDef.costG && supUsed + uDef.supply <= supCap) {
          cmds.push({ p: team, type: CMD_TRAIN, b: [bb], uType: pick });
          m -= uDef.costM;
          g -= uDef.costG;
        } else if (m >= 50 && supUsed + 1 <= supCap) {
          cmds.push({ p: team, type: CMD_TRAIN, b: [bb], uType: U_TROOPER });
          m -= 50;
        }
      }
    }

    // Foundry production (Railwalker / Artillery)
    if (myFoundries.length > 0 && supUsed + 3 <= supCap) {
      for (let i = 0; i < myFoundries.length; i++) {
        const fb = myFoundries[i];
        if (sim.bQueueCount[fb] >= 2) continue;

        let pick = U_RAILWALKER;
        const roll = this.rng.nextInt(100);
        if (enemyLight >= 5 && enemyLight > enemyArmored && m >= 150 && g >= 100) {
          pick = roll < 65 ? U_ARTILLERY : U_RAILWALKER;
        } else if (enemyArmored >= 3) {
          pick = roll < 70 ? U_RAILWALKER : U_ARTILLERY;
        } else if (this.scoutedTurrets >= 1 && m >= 150 && g >= 100) {
          pick = U_ARTILLERY;
        } else {
          pick = (roll < 45 && m >= 150 && g >= 100) ? U_ARTILLERY : U_RAILWALKER;
        }

        const uDef = UNIT_DEFS[pick];
        if (m >= uDef.costM && g >= uDef.costG && supUsed + uDef.supply <= supCap) {
          cmds.push({ p: team, type: CMD_TRAIN, b: [fb], uType: pick });
          m -= uDef.costM;
          g -= uDef.costG;
        }
      }
    }

    // Set rallies toward staging area between home and center
    if ((sim.tick % 200) === 0 && (myBarracks.length > 0 || myFoundries.length > 0)) {
      const rx = ((homeX * 2 + tileToFP(64)) / 3) | 0;
      const ry = ((homeY * 2 + tileToFP(64)) / 3) | 0;
      const prodB = myBarracks.concat(myFoundries);
      cmds.push({ p: team, type: CMD_RALLY, b: prodB, x: rx, y: ry, target: -1 });
    }
  }

  _manageScouting(sim, cmds, myWorkers, myCombat, homeX, homeY) {
    const team = this.team;
    // Check if current scout is dead
    if (this.scoutUnitId >= 0 && (!sim.uAlive[this.scoutUnitId] || sim.uTeam[this.scoutUnitId] !== team)) {
      this.scoutUnitId = -1;
    }

    // Scout at ~25s (tick 500) and periodically every ~45s (900 ticks)
    if (this.scoutUnitId < 0 && sim.tick >= 480 && sim.tick - this.lastScoutTick >= 800) {
      // Prefer a fast Lancer scout if available, otherwise a spare Harvester
      let scout = -1;
      for (let i = 0; i < myCombat.length; i++) {
        if (sim.uType[myCombat[i]] === U_LANCER) { scout = myCombat[i]; break; }
      }
      if (scout < 0 && myCombat.length > 0) scout = myCombat[0];
      if (scout < 0 && myWorkers.length >= 8) scout = myWorkers[myWorkers.length - 1];

      if (scout >= 0) {
        this.scoutUnitId = scout;
        this.lastScoutTick = sim.tick;
        // Scout enemy possible base locations on the map!
        const enemyBases = sim.map.bases.filter((b) => b.ownerHint !== team);
        const pickBase = enemyBases.length > 0
          ? enemyBases[this.rng.nextInt(enemyBases.length)]
          : { tx: team === 0 ? 111 : 16, ty: team === 0 ? 111 : 16 };
        cmds.push({
          p: team,
          type: CMD_MOVE,
          u: [scout],
          x: tileToFP(pickBase.tx),
          y: tileToFP(pickBase.ty),
          shift: 0,
        });
      }
    }
  }

  _manageArmy(sim, cmds, myCombat, myNexuses, myTurrets, visibleEnemies, homeX, homeY) {
    const team = this.team;
    if (myCombat.length === 0) return;

    // Filter out active scout from main army
    const army = [];
    for (let i = 0; i < myCombat.length; i++) {
      if (myCombat[i] !== this.scoutUnitId) army.push(myCombat[i]);
    }
    if (army.length === 0) return;

    // 1. Check if any own base is under immediate visible attack!
    let threatX = -1, threatY = -1;
    for (let i = 0; i < visibleEnemies.units.length && threatX < 0; i++) {
      const eu = visibleEnemies.units[i];
      for (let j = 0; j < myNexuses.length; j++) {
        const nb = myNexuses[j];
        if (ihypot(sim.uX[eu] - sim.bX[nb], sim.uY[eu] - sim.bY[nb]) < 20 * TILE_FP) {
          threatX = sim.uX[eu];
          threatY = sim.uY[eu];
          break;
        }
      }
    }

    if (threatX >= 0) {
      if (sim.tick - this.lastAttackCmdTick >= 30) {
        this.lastAttackCmdTick = sim.tick;
        this.state = 'DEFEND';
        cmds.push({ p: team, type: CMD_ATTACK_MOVE, u: army, x: threatX, y: threatY, shift: 0 });
      }
      return;
    }

    // Compute army centroid & combat power
    let sumX = 0, sumY = 0, myPower = 0;
    for (let i = 0; i < army.length; i++) {
      const u = army[i];
      sumX += sim.uX[u] >> 8;
      sumY += sim.uY[u] >> 8;
      const def = UNIT_DEFS[sim.uType[u]];
      myPower += ((def.value * sim.uHp[u]) / def.maxHp) | 0;
    }
    const armyCx = ((sumX / army.length) | 0) << 8;
    const armyCy = ((sumY / army.length) | 0) << 8;

    // 2. Tactical Retreat Check!
    // Evaluate visible enemy strength near our advancing army (ONLY visible enemies!).
    const distFromHome = ihypot(armyCx - homeX, armyCy - homeY);
    if (this.state === 'ATTACK' && distFromHome > 24 * TILE_FP && visibleEnemies.units.length > 0) {
      let localEnemyPower = 0;
      for (let i = 0; i < visibleEnemies.units.length; i++) {
        const eu = visibleEnemies.units[i];
        if (ihypot(sim.uX[eu] - armyCx, sim.uY[eu] - armyCy) < 18 * TILE_FP) {
          const def = UNIT_DEFS[sim.uType[eu]];
          localEnemyPower += ((def.value * sim.uHp[eu]) / def.maxHp) | 0;
        }
      }
      for (let i = 0; i < visibleEnemies.buildings.length; i++) {
        const eb = visibleEnemies.buildings[i];
        if (sim.bType[eb] === B_TURRET && ihypot(sim.bX[eb] - armyCx, sim.bY[eb] - armyCy) < 14 * TILE_FP) {
          localEnemyPower += 250;
        }
      }

      // If significantly outmatched locally, retreat to rally point and regroup!
      if (localEnemyPower > ((myPower * 135) / 100 | 0)) {
        this.state = 'RETREAT';
        this.retreatUntilTick = sim.tick + 160; // 8s regroup
        this.lastAttackCmdTick = sim.tick;
        const rx = ((homeX * 3 + tileToFP(64)) / 4) | 0;
        const ry = ((homeY * 3 + tileToFP(64)) / 4) | 0;
        cmds.push({ p: team, type: CMD_MOVE, u: army, x: rx, y: ry, shift: 0 });
        return;
      }
    }

    if (this.state === 'RETREAT' && sim.tick < this.retreatUntilTick) {
      return;
    }

    // 3. Decide when to launch an attack push!
    // Style 0 pushes earlier & aggressively; Style 1 builds a heavier mech timing push.
    // Past 3:00 (tick 3600), escalate decisively so matches reach a thrilling finish around ~4-6 min!
    const baseThreshold = this.style === 0 ? 8 : 13;
    const attackThreshold = sim.tick > 4200 ? 6 : imin(20, baseThreshold + this.waveCount * 2);

    if (army.length >= attackThreshold || (this.state === 'ATTACK' && army.length >= 4)) {
      if (this.state !== 'ATTACK' || sim.tick - this.lastAttackCmdTick >= 60) {
        if (this.state !== 'ATTACK') this.waveCount++;
        this.state = 'ATTACK';
        this.lastAttackCmdTick = sim.tick;

        // Pick target strictly from visible enemy buildings/units OR confirmed scouted bases OR systematic enemy-half sweep!
        let tx = 0, ty = 0;
        if (visibleEnemies.buildings.length > 0) {
          const tb = visibleEnemies.buildings[0];
          tx = sim.bX[tb];
          ty = sim.bY[tb];
        } else if (this.knownEnemyBases.length > 0) {
          const kb = this.knownEnemyBases[0];
          tx = tileToFP(kb.tx);
          ty = tileToFP(kb.ty);
        } else if (visibleEnemies.units.length > 0) {
          const tu = visibleEnemies.units[0];
          tx = sim.uX[tu];
          ty = sim.uY[tu];
        } else {
          // Sweep enemy bases and surrounding build areas (fog-fair!)
          const sweepPoints = team === 0
            ? [[111, 111], [109, 79], [71, 111], [100, 102], [116, 100], [100, 116], [85, 85], [64, 64]]
            : [[16, 16], [18, 48], [56, 16], [27, 25], [11, 27], [27, 11], [42, 42], [64, 64]];
          const idx = ((sim.tick / 120 | 0) + this.waveCount) % sweepPoints.length;
          tx = tileToFP(sweepPoints[idx][0]);
          ty = tileToFP(sweepPoints[idx][1]);
        }

        cmds.push({ p: team, type: CMD_ATTACK_MOVE, u: army, x: tx, y: ty, shift: 0 });
      }
    } else if (this.state !== 'BUILDUP') {
      this.state = 'BUILDUP';
      const rx = ((homeX * 2 + tileToFP(64)) / 3) | 0;
      const ry = ((homeY * 2 + tileToFP(64)) / 3) | 0;
      cmds.push({ p: team, type: CMD_ATTACK_MOVE, u: army, x: rx, y: ry, shift: 0 });
    }
  }

  _findBuildSpot(sim, bType, centerTx, centerTy, maxRadius) {
    const team = this.team;
    const sz = BUILDING_DEFS[bType].size;
    // Spiral search outward from centerTx, centerTy with deterministic start offset
    const off = this.rng.nextInt(4);
    for (let r = 3; r <= maxRadius; r += 1) {
      for (let s = 0; s < 4; s++) {
        const side = (s + off) & 3;
        for (let k = -r; k <= r; k += 2) {
          let tx, ty;
          if (side === 0) { tx = centerTx + k; ty = centerTy - r; }
          else if (side === 1) { tx = centerTx + r; ty = centerTy + k; }
          else if (side === 2) { tx = centerTx - k; ty = centerTy + r; }
          else { tx = centerTx - r; ty = centerTy - k; }
          tx = iclamp(tx, 3, MAP_W - sz - 3);
          ty = iclamp(ty, 3, MAP_H - sz - 3);
          if (sim.canPlaceBuilding(team, bType, tx, ty)) {
            return { tx, ty };
          }
        }
      }
    }
    return null;
  }

  _findRefinerySpot(sim, myNexuses) {
    const team = this.team;
    let best = null;
    let bestD = 20 * TILE_FP;
    for (let r = 0; r < sim.resourceCount; r++) {
      if (!sim.rAlive[r] || sim.rType[r] !== RES_FLUX || sim.rRefineryId[r] >= 0) continue;
      for (let i = 0; i < myNexuses.length; i++) {
        const nb = myNexuses[i];
        const d = ihypot(sim.rX[r] - sim.bX[nb], sim.rY[r] - sim.bY[nb]);
        if (d < bestD) {
          const tx = sim.rTileX[r] - 1;
          const ty = sim.rTileY[r] - 1;
          if (sim.canPlaceBuilding(team, B_REFINERY, tx, ty)) {
            bestD = d;
            best = { tx, ty };
          }
        }
      }
    }
    return best;
  }

  _findExpansionSpot(sim, myNexuses, homeX, homeY) {
    const team = this.team;
    const bases = sim.map.bases;
    let best = null;
    let bestD = 0x7fffffff;
    for (let i = 0; i < bases.length; i++) {
      const bs = bases[i];
      // Skip if we already have a Nexus near this spot
      let owned = false;
      for (let j = 0; j < myNexuses.length; j++) {
        const nb = myNexuses[j];
        if (ihypot(tileToFP(bs.tx) - sim.bX[nb], tileToFP(bs.ty) - sim.bY[nb]) < 14 * TILE_FP) {
          owned = true;
          break;
        }
      }
      if (owned) continue;
      // Only consider spots not visibly occupied by enemy
      const tx = bs.tx - 2;
      const ty = bs.ty - 2;
      const d = ihypot(tileToFP(bs.tx) - homeX, tileToFP(bs.ty) - homeY);
      if (d < bestD && sim.canPlaceBuilding(team, B_NEXUS, tx, ty)) {
        bestD = d;
        best = { tx, ty };
      }
    }
    return best;
  }
}
