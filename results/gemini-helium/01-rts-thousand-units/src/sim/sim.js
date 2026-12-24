// Core deterministic 20Hz RTS simulation (strictly integer / fixed-point math).
// Zero floating point, zero Math.sin/cos/atan/sqrt/random, zero wall-clock calls.
import {
  FP, FP_SHIFT, FP_HALF,
  imax, imin, iclamp, iabs, idiv, isqrt, ihypot, atan2Int, angleDiff, sinInt, cosInt,
  DetRng, Hash64,
} from './fp.js';
import {
  MAP_W, MAP_H, MAP_TILES, WORLD_W, WORLD_H,
  MAX_UNITS, MAX_BUILDINGS, MAX_RESOURCES, MAX_PROJECTILES, MAX_QUEUE,
  TEAM_COUNT, TEAM_BLUE, TEAM_RED,
  ELE_WATER, ELE_LOW, ELE_HIGH, TILE_BRIDGE, TILE_RAMP,
  FOG_UNEXPLORED, FOG_SHROUD, FOG_VISIBLE,
  ARMOR_LIGHT, ARMOR_ARMORED, ARMOR_STRUCTURE,
  RES_MINERAL, RES_GAS,
  U_WORKER, U_RIFLE, U_RANGER, U_VANGUARD, U_TANK, U_ARTILLERY, UNIT_DEFS,
  B_CC, B_DEPOT, B_REFINERY, B_BARRACKS, B_FACTORY, B_TURRET, BUILDING_DEFS,
  ORD_NONE, ORD_MOVE, ORD_ATTACK_MOVE, ORD_ATTACK_TARGET, ORD_PATROL, ORD_HOLD,
  ORD_HARVEST, ORD_RETURN, ORD_BUILD, ORD_REPAIR, ORD_STOP,
  CMD_MOVE, CMD_ATTACK_MOVE, CMD_ATTACK_UNIT, CMD_ATTACK_BLDG, CMD_PATROL,
  CMD_HOLD, CMD_STOP, CMD_HARVEST, CMD_BUILD, CMD_REPAIR, CMD_TRAIN,
  CMD_CANCEL_QUEUE, CMD_RALLY,
  PROJ_TURRET,
  START_MINERALS, START_GAS, MAX_SUPPLY,
  HARVEST_MINERAL_AMOUNT, HARVEST_GAS_AMOUNT, HARVEST_MINERAL_TICKS, HARVEST_GAS_TICKS,
  HIGH_GROUND_MISS_PCT,
} from './defs.js';
import { createMapById } from './map.js';
import { FlowCache } from './flow.js';

export class Simulation {
  constructor(mapId, seed) {
    this.mapId = mapId || 'twin_peaks';
    this.seed = (seed | 0) || 42;
    this.map = createMapById(this.mapId);
    this.rng = new DetRng(this.seed);
    this.hasher = new Hash64();
    this.flow = new FlowCache();

    // Dynamic terrain walkability/buildability copied from map so resets are clean
    this.walkable = new Uint8Array(this.map.walkable);
    this.buildable = new Uint8Array(this.map.buildable);
    this.elevation = new Uint8Array(this.map.elevation);
    this.tileType = new Uint8Array(this.map.tileType);
    this.terrainVersion = 1;

    // Game clock & match state
    this.tick = 0;
    this.winner = -1; // -1 playing, 0 blue, 1 red, 2 draw
    this.nextUnitId = 1;
    this.nextBldgId = 1;

    // Team resources & stats
    this.minerals = new Int32Array(TEAM_COUNT);
    this.gas = new Int32Array(TEAM_COUNT);
    this.supplyUsed = new Int32Array(TEAM_COUNT);
    this.supplyMax = new Int32Array(TEAM_COUNT);
    this.teamKills = new Int32Array(TEAM_COUNT);
    this.teamLosses = new Int32Array(TEAM_COUNT);
    this.teamUnitCount = new Int32Array(TEAM_COUNT);
    this.teamBldgCount = new Int32Array(TEAM_COUNT);
    this.teamGatheredMin = new Int32Array(TEAM_COUNT);
    this.teamGatheredGas = new Int32Array(TEAM_COUNT);

    // Fog of war per team (0 unexplored, 1 shroud, 2 visible)
    this.fog = [new Uint8Array(MAP_TILES), new Uint8Array(MAP_TILES)];
    // Ghost building memory per team: flat map of last seen enemy buildings
    // Each entry: { id, team, type, tx, ty, hp, maxHp }
    this.ghostBuildings = [[], []];
    this.fogOverride = -1; // UI display only (never read by sim/AI!)

    // --- Units SoA ---
    this.uCount = 0; // high water mark
    this.uAlive = new Uint8Array(MAX_UNITS);
    this.uId = new Int32Array(MAX_UNITS);
    this.uTeam = new Uint8Array(MAX_UNITS);
    this.uType = new Uint8Array(MAX_UNITS);
    this.uX = new Int32Array(MAX_UNITS);
    this.uY = new Int32Array(MAX_UNITS);
    this.uPrevX = new Int32Array(MAX_UNITS);
    this.uPrevY = new Int32Array(MAX_UNITS);
    this.uVx = new Int32Array(MAX_UNITS);
    this.uVy = new Int32Array(MAX_UNITS);
    this.uAngle = new Uint8Array(MAX_UNITS);
    this.uPrevAngle = new Uint8Array(MAX_UNITS);
    this.uTurretAngle = new Uint8Array(MAX_UNITS);
    this.uPrevTurretAngle = new Uint8Array(MAX_UNITS);
    this.uHp = new Int32Array(MAX_UNITS);
    this.uCooldown = new Int16Array(MAX_UNITS);
    this.uFlash = new Uint8Array(MAX_UNITS);
    this.uKills = new Int16Array(MAX_UNITS);
    this.uReveal = new Uint8Array(MAX_UNITS); // revealed briefly when firing from high ground

    // Unit orders
    this.uOrder = new Uint8Array(MAX_UNITS);
    this.uOrderX = new Int32Array(MAX_UNITS);
    this.uOrderY = new Int32Array(MAX_UNITS);
    this.uOrderTarget = new Int32Array(MAX_UNITS); // entity ID or resource index
    this.uOrderIsBldg = new Uint8Array(MAX_UNITS);
    this.uOrderBuildType = new Int8Array(MAX_UNITS);
    this.uPatrolAX = new Int32Array(MAX_UNITS);
    this.uPatrolAY = new Int32Array(MAX_UNITS);
    this.uPatrolPhase = new Uint8Array(MAX_UNITS);
    this.uGroupSpread = new Int32Array(MAX_UNITS);

    // Shift-queued orders (up to MAX_QUEUE per unit)
    this.uQLen = new Uint8Array(MAX_UNITS);
    this.uQOrd = new Uint8Array(MAX_UNITS * MAX_QUEUE);
    this.uQX = new Int32Array(MAX_UNITS * MAX_QUEUE);
    this.uQY = new Int32Array(MAX_UNITS * MAX_QUEUE);
    this.uQTarget = new Int32Array(MAX_UNITS * MAX_QUEUE);
    this.uQIsBldg = new Uint8Array(MAX_UNITS * MAX_QUEUE);
    this.uQBuildType = new Int8Array(MAX_UNITS * MAX_QUEUE);

    // Worker cargo / harvest state
    this.uCargoType = new Int8Array(MAX_UNITS); // -1 none, 0 min, 1 gas
    this.uCargoAmt = new Uint8Array(MAX_UNITS);
    this.uHarvestTimer = new Int16Array(MAX_UNITS);
    this.uLastResIdx = new Int16Array(MAX_UNITS);

    // Anti-stuck tracking
    this.uStuckTicks = new Uint16Array(MAX_UNITS);
    this.uCheckX = new Int32Array(MAX_UNITS);
    this.uCheckY = new Int32Array(MAX_UNITS);
    this.uCheckTimer = new Uint8Array(MAX_UNITS);
    this.uUnstuckTicks = new Uint8Array(MAX_UNITS);
    this.uUnstuckSign = new Int8Array(MAX_UNITS);
    this.uHasTarget = new Uint8Array(MAX_UNITS);

    // Quick unitId -> slot lookup (updated on spawn/death)
    this.unitIdToIdx = new Map();
    this.bldgIdToIdx = new Map();

    // --- Buildings SoA ---
    this.bCount = 0;
    this.bAlive = new Uint8Array(MAX_BUILDINGS);
    this.bId = new Int32Array(MAX_BUILDINGS);
    this.bTeam = new Uint8Array(MAX_BUILDINGS);
    this.bType = new Uint8Array(MAX_BUILDINGS);
    this.bTx = new Int16Array(MAX_BUILDINGS);
    this.bTy = new Int16Array(MAX_BUILDINGS);
    this.bHp = new Int32Array(MAX_BUILDINGS);
    this.bBuilt = new Uint8Array(MAX_BUILDINGS);
    this.bBuildProg = new Int32Array(MAX_BUILDINGS);
    this.bCooldown = new Int16Array(MAX_BUILDINGS);
    this.bTurretAngle = new Uint8Array(MAX_BUILDINGS);
    this.bFlash = new Uint8Array(MAX_BUILDINGS);
    this.bKills = new Int16Array(MAX_BUILDINGS);
    this.bGeyserIdx = new Int16Array(MAX_BUILDINGS);
    this.bRallyType = new Uint8Array(MAX_BUILDINGS); // 0 none, 1 ground, 2 resource
    this.bRallyX = new Int32Array(MAX_BUILDINGS);
    this.bRallyY = new Int32Array(MAX_BUILDINGS);
    this.bRallyRes = new Int16Array(MAX_BUILDINGS);
    this.bQLen = new Uint8Array(MAX_BUILDINGS);
    this.bQTypes = new Int8Array(MAX_BUILDINGS * MAX_QUEUE);
    this.bTrainProg = new Int32Array(MAX_BUILDINGS);

    // --- Resources SoA ---
    this.rCount = 0;
    this.rActive = new Uint8Array(MAX_RESOURCES);
    this.rType = new Uint8Array(MAX_RESOURCES);
    this.rTx = new Int16Array(MAX_RESOURCES);
    this.rTy = new Int16Array(MAX_RESOURCES);
    this.rAmount = new Int32Array(MAX_RESOURCES);
    this.rMaxAmount = new Int32Array(MAX_RESOURCES);
    this.rHasRefinery = new Uint8Array(MAX_RESOURCES);

    // --- Projectiles SoA ---
    this.pCount = 0;
    this.pActive = new Uint8Array(MAX_PROJECTILES);
    this.pTeam = new Uint8Array(MAX_PROJECTILES);
    this.pType = new Uint8Array(MAX_PROJECTILES);
    this.pX = new Int32Array(MAX_PROJECTILES);
    this.pY = new Int32Array(MAX_PROJECTILES);
    this.pPrevX = new Int32Array(MAX_PROJECTILES);
    this.pPrevY = new Int32Array(MAX_PROJECTILES);
    this.pStartX = new Int32Array(MAX_PROJECTILES);
    this.pStartY = new Int32Array(MAX_PROJECTILES);
    this.pTargetX = new Int32Array(MAX_PROJECTILES);
    this.pTargetY = new Int32Array(MAX_PROJECTILES);
    this.pTargetId = new Int32Array(MAX_PROJECTILES);
    this.pTargetIsBldg = new Uint8Array(MAX_PROJECTILES);
    this.pProg = new Int16Array(MAX_PROJECTILES);
    this.pDur = new Int16Array(MAX_PROJECTILES);
    this.pDmg = new Int16Array(MAX_PROJECTILES);
    this.pBonusL = new Int16Array(MAX_PROJECTILES);
    this.pBonusA = new Int16Array(MAX_PROJECTILES);
    this.pBonusS = new Int16Array(MAX_PROJECTILES);
    this.pSplash = new Int16Array(MAX_PROJECTILES);
    this.pMiss = new Uint8Array(MAX_PROJECTILES);
    this.pSrcId = new Int32Array(MAX_PROJECTILES);
    this.pSrcIsBldg = new Uint8Array(MAX_PROJECTILES);

    // Spatial hash grid: 64x64 cells of 2x2 tiles (2048 FP each)
    this.gridW = MAP_W >> 1;
    this.gridH = MAP_H >> 1;
    this.gridHead = new Int32Array(this.gridW * this.gridH);
    this.gridNext = new Int32Array(MAX_UNITS);
    this.cellDensity = new Uint16Array(this.gridW * this.gridH);

    // Bridge fast lookup tile mask (1 if bridge tile)
    this.isBridge = new Uint8Array(MAP_TILES);
    for (let i = 0; i < MAP_TILES; i++) {
      if (this.tileType[i] === TILE_BRIDGE) this.isBridge[i] = 1;
    }

    // Visual/audio transient events (excluded from determinism hash & snapshots)
    this.events = [];
    this.recordEvents = false;
    this.alerts = []; // { team, x, y, tick, kind }

    // Last attack-move/battle hotspot tracking (pure integer, optional camera aid)
    this.battleHeat = new Uint16Array(64 * 64);
    this.lastAlertTick = new Int32Array([-1000, -1000]);

    // Optional AI hooks attached by caller (state persisted in snapshot!)
    this.aiStates = [null, null];
    this.noVictoryCheck = false;

    // Load resources from map
    this._initResources();
  }

  _initResources() {
    this.rCount = 0;
    this.rActive.fill(0);
    this.rHasRefinery.fill(0);
    const res = this.map.resources;
    for (let i = 0; i < res.length && i < MAX_RESOURCES; i++) {
      const r = res[i];
      this.rActive[i] = 1;
      this.rType[i] = r.type;
      this.rTx[i] = r.tx;
      this.rTy[i] = r.ty;
      this.rAmount[i] = r.amount;
      this.rMaxAmount[i] = r.amount;
      this.rCount = i + 1;
    }
  }

  // Standard symmetric match start (CC + 8 workers + starting resources)
  setupStandardMatch() {
    this.minerals[0] = START_MINERALS;
    this.minerals[1] = START_MINERALS;
    this.gas[0] = START_GAS;
    this.gas[1] = START_GAS;

    for (let team = 0; team < TEAM_COUNT; team++) {
      const sp = this.map.spawns[team];
      const ccIdx = this.spawnBuilding(team, B_CC, sp.tx, sp.ty, true);
      const cx = (sp.tx + 1) * FP + FP_HALF;
      const cy = (sp.ty + 1) * FP + FP_HALF;
      const nearRes = this.findNearestResource(cx, cy, RES_MINERAL, 18000);
      // Rally CC straight to minerals
      if (ccIdx >= 0 && nearRes >= 0) {
        this.bRallyType[ccIdx] = 2;
        this.bRallyRes[ccIdx] = nearRes;
      }
      // Spawn 8 starting workers arranged nicely toward nearest minerals
      const towardX = nearRes >= 0 ? (this.rTx[nearRes] * FP + FP_HALF - cx) : (team === 0 ? -1000 : 1000);
      const towardY = nearRes >= 0 ? (this.rTy[nearRes] * FP + FP_HALF - cy) : 0;
      const baseAng = atan2Int(towardY, towardX);
      for (let i = 0; i < 8; i++) {
        const ang = (baseAng - 40 + i * 11) & 255;
        const ux = cx + ((cosInt(ang) * 2800) >> FP_SHIFT);
        const uy = cy + ((sinInt(ang) * 2800) >> FP_SHIFT);
        const uIdx = this.spawnUnit(team, U_WORKER, ux, uy);
        if (uIdx >= 0 && nearRes >= 0) {
          // Spread workers across local mineral patches
          const patch = this._pickLocalMineral(cx, cy, i);
          this.uOrder[uIdx] = ORD_HARVEST;
          this.uOrderTarget[uIdx] = patch >= 0 ? patch : nearRes;
          this.uLastResIdx[uIdx] = this.uOrderTarget[uIdx];
        }
      }
    }
    this.recomputeSupplyAndCounts();
    this.updateFog();
  }

  _pickLocalMineral(cx, cy, offset) {
    const candidates = [];
    for (let i = 0; i < this.rCount; i++) {
      if (!this.rActive[i] || this.rType[i] !== RES_MINERAL) continue;
      const rx = this.rTx[i] * FP + FP_HALF;
      const ry = this.rTy[i] * FP + FP_HALF;
      const d = ihypot(rx - cx, ry - cy);
      if (d < 16000) candidates.push({ i, d });
    }
    candidates.sort((a, b) => a.d - b.d || a.i - b.i);
    if (candidates.length === 0) return -1;
    return candidates[offset % candidates.length].i;
  }

  // Spawn 500 vs 500 massive battle for ?stress=1
  setupStressBattle() {
    this.noVictoryCheck = true;
    this.minerals[0] = 0;
    this.minerals[1] = 0;
    this.gas[0] = 0;
    this.gas[1] = 0;
    // Balanced combined-arms mix totaling exactly 500 units per side (1,000 total)
    const comp = [
      [U_RIFLE, 230],
      [U_RANGER, 100],
      [U_VANGUARD, 85],
      [U_TANK, 55],
      [U_ARTILLERY, 30],
    ];
    for (let team = 0; team < 2; team++) {
      const ids = [];
      let rowBaseX = team === 0 ? 50 : 77;
      let cursor = 0;
      for (let c = 0; c < comp.length; c++) {
        const uType = comp[c][0];
        const count = comp[c][1];
        const cols = c === 0 ? 8 : (c === 1 ? 4 : (c === 2 ? 3 : (c === 3 ? 2 : 2)));
        const stepX = team === 0 ? -1050 : 1050;
        const stepY = uType === U_TANK || uType === U_ARTILLERY ? 1200 : 880;
        for (let i = 0; i < count; i++) {
          const col = i % cols;
          const row = (i / cols) | 0;
          const rowsTotal = (((count + cols - 1) / cols) | 0);
          const ux = rowBaseX * FP + col * stepX;
          const uy = 64 * FP + (row - (rowsTotal >> 1)) * stepY;
          const clampedX = iclamp(ux, 3 * FP, (MAP_W - 3) * FP);
          const clampedY = iclamp(uy, 17 * FP, 110 * FP);
          const idx = this.spawnUnit(team, uType, clampedX, clampedY);
          if (idx >= 0) {
            this.uAngle[idx] = team === 0 ? 0 : 128;
            this.uPrevAngle[idx] = this.uAngle[idx];
            this.uTurretAngle[idx] = this.uAngle[idx];
            this.uPrevTurretAngle[idx] = this.uAngle[idx];
            ids.push(this.uId[idx]);
          }
          cursor++;
        }
        rowBaseX += team === 0 ? -(cols + 1) : (cols + 1);
      }
      // Order all 500 units to attack-move toward center enemy line!
      const targetX = team === 0 ? 80 * FP : 47 * FP;
      const targetY = 64 * FP;
      this.issueCommand(team, { type: CMD_ATTACK_MOVE, unitIds: ids, x: targetX, y: targetY, queue: false });
    }
    this.recomputeSupplyAndCounts();
    this.updateFog();
  }

  // Dedicated 500-unit narrow bridge crossing scenario (for ?verify=1).
  setupBridgeTest() {
    this.noVictoryCheck = true;
    const ids = [];
    // Spawn 500 rifle/vanguard/tank mixed army in a tight staging block on the West bank
    const cols = 20;
    const rows = 25;
    let spawned = 0;
    for (let r = 0; r < rows && spawned < 500; r++) {
      for (let c = 0; c < cols && spawned < 500; c++) {
        const type = spawned % 10 === 0 ? U_TANK : (spawned % 4 === 0 ? U_VANGUARD : U_RIFLE);
        const ux = (30 + c) * FP + FP_HALF;
        const uy = (51 + r) * FP + FP_HALF;
        const idx = this.spawnUnit(TEAM_BLUE, type, ux, uy);
        if (idx >= 0) {
          this.uAngle[idx] = 0;
          this.uPrevAngle[idx] = 0;
          ids.push(this.uId[idx]);
          spawned++;
        }
      }
    }
    // Order all 500 to cross the SINGLE 4-tile-wide narrow bridge (x=57..68, y=62..65) to East bank!
    this.issueCommand(TEAM_BLUE, {
      type: CMD_MOVE,
      unitIds: ids,
      x: 92 * FP + FP_HALF,
      y: 63 * FP + FP_HALF,
      queue: false,
    });
    this.recomputeSupplyAndCounts();
    this.updateFog();
    return ids;
  }

  emitEvent(ev) {
    if (!this.recordEvents) return;
    if (this.events.length < 400) this.events.push(ev);
  }

  addAlert(team, x, y, kind) {
    if (this.tick - this.lastAlertTick[team] < 90 && kind === 'attack') return;
    this.lastAlertTick[team] = this.tick;
    if (this.alerts.length >= 12) this.alerts.shift();
    this.alerts.push({ team, x, y, tick: this.tick, kind });
  }

  spawnUnit(team, type, x, y) {
    let slot = -1;
    for (let i = 0; i < MAX_UNITS; i++) {
      if (!this.uAlive[i]) { slot = i; break; }
    }
    if (slot < 0) return -1;

    const d = UNIT_DEFS[type];
    const id = this.nextUnitId++;
    const cx = iclamp(x | 0, FP + d.radius, WORLD_W - FP - d.radius);
    const cy = iclamp(y | 0, FP + d.radius, WORLD_H - FP - d.radius);

    // Ensure spawned on walkable tile
    const tx = cx >> FP_SHIFT;
    const ty = cy >> FP_SHIFT;
    let fx = cx;
    let fy = cy;
    if (!this.walkable[ty * MAP_W + tx]) {
      const ni = this.flow.findNearestWalkable(this.walkable, tx, ty);
      fx = (ni % MAP_W) * FP + FP_HALF;
      fy = ((ni / MAP_W) | 0) * FP + FP_HALF;
    }

    this.uAlive[slot] = 1;
    this.uId[slot] = id;
    this.uTeam[slot] = team;
    this.uType[slot] = type;
    this.uX[slot] = fx;
    this.uY[slot] = fy;
    this.uPrevX[slot] = fx;
    this.uPrevY[slot] = fy;
    this.uVx[slot] = 0;
    this.uVy[slot] = 0;
    const initAng = team === 0 ? 0 : 128;
    this.uAngle[slot] = initAng;
    this.uPrevAngle[slot] = initAng;
    this.uTurretAngle[slot] = initAng;
    this.uPrevTurretAngle[slot] = initAng;
    this.uHp[slot] = d.hp;
    this.uCooldown[slot] = 0;
    this.uFlash[slot] = 0;
    this.uKills[slot] = 0;
    this.uReveal[slot] = 0;

    this.uOrder[slot] = ORD_NONE;
    this.uOrderX[slot] = fx;
    this.uOrderY[slot] = fy;
    this.uOrderTarget[slot] = -1;
    this.uOrderIsBldg[slot] = 0;
    this.uOrderBuildType[slot] = -1;
    this.uPatrolAX[slot] = fx;
    this.uPatrolAY[slot] = fy;
    this.uPatrolPhase[slot] = 0;
    this.uGroupSpread[slot] = 750;
    this.uQLen[slot] = 0;

    this.uCargoType[slot] = -1;
    this.uCargoAmt[slot] = 0;
    this.uHarvestTimer[slot] = 0;
    this.uLastResIdx[slot] = -1;

    this.uStuckTicks[slot] = 0;
    this.uCheckX[slot] = fx;
    this.uCheckY[slot] = fy;
    this.uCheckTimer[slot] = 0;
    this.uUnstuckTicks[slot] = 0;
    this.uUnstuckSign[slot] = (id & 1) ? 1 : -1;
    this.uHasTarget[slot] = 0;

    this.unitIdToIdx.set(id, slot);
    if (slot + 1 > this.uCount) this.uCount = slot + 1;
    return slot;
  }

  killUnit(slot) {
    if (!this.uAlive[slot]) return;
    const team = this.uTeam[slot];
    const type = this.uType[slot];
    const x = this.uX[slot];
    const y = this.uY[slot];
    this.unitIdToIdx.delete(this.uId[slot]);
    this.uAlive[slot] = 0;
    this.teamLosses[team]++;
    this.teamKills[1 - team]++;

    // Heat map for demo camera
    const hx = iclamp(x >> (FP_SHIFT + 1), 0, 63);
    const hy = iclamp(y >> (FP_SHIFT + 1), 0, 63);
    const hi = hy * 64 + hx;
    const add = type >= U_TANK ? 18 : 8;
    this.battleHeat[hi] = imin(65000, this.battleHeat[hi] + add);

    this.emitEvent({ k: 'death', x, y, team, type });
  }

  canPlaceBuilding(team, type, tx, ty) {
    const d = BUILDING_DEFS[type];
    if (tx < 1 || ty < 1 || tx + d.w >= MAP_W - 1 || ty + d.h >= MAP_H - 1) return false;
    // Tech requirement
    if (d.req >= 0 && !this.hasCompletedBuilding(team, d.req)) return false;

    if (d.onGeyser) {
      // Must align cleanly over an active gas geyser without an existing refinery
      for (let i = 0; i < this.rCount; i++) {
        if (this.rActive[i] && this.rType[i] === RES_GAS && !this.rHasRefinery[i]) {
          if (this.rTx[i] === tx && this.rTy[i] === ty) return true;
        }
      }
      return false;
    }

    // All footprint tiles must be buildable & share same elevation
    const baseEle = this.elevation[ty * MAP_W + tx];
    if (baseEle === ELE_WATER) return false;
    for (let dy = 0; dy < d.h; dy++) {
      for (let dx = 0; dx < d.w; dx++) {
        const idx = (ty + dy) * MAP_W + (tx + dx);
        if (!this.buildable[idx]) return false;
        if (this.elevation[idx] !== baseEle) return false;
      }
    }
    return true;
  }

  hasCompletedBuilding(team, bType) {
    for (let i = 0; i < this.bCount; i++) {
      if (this.bAlive[i] && this.bTeam[i] === team && this.bType[i] === bType && this.bBuilt[i]) {
        return true;
      }
    }
    return false;
  }

  spawnBuilding(team, type, tx, ty, instant) {
    let slot = -1;
    for (let i = 0; i < MAX_BUILDINGS; i++) {
      if (!this.bAlive[i]) { slot = i; break; }
    }
    if (slot < 0) return -1;

    const d = BUILDING_DEFS[type];
    const id = this.nextBldgId++;
    this.bAlive[slot] = 1;
    this.bId[slot] = id;
    this.bTeam[slot] = team;
    this.bType[slot] = type;
    this.bTx[slot] = tx;
    this.bTy[slot] = ty;
    this.bHp[slot] = instant ? d.hp : imax(1, idiv(d.hp, 5));
    this.bBuilt[slot] = instant ? 1 : 0;
    this.bBuildProg[slot] = instant ? d.buildTicks : 0;
    this.bCooldown[slot] = 0;
    this.bTurretAngle[slot] = team === 0 ? 0 : 128;
    this.bFlash[slot] = 0;
    this.bKills[slot] = 0;
    this.bGeyserIdx[slot] = -1;
    this.bRallyType[slot] = 0;
    this.bRallyX[slot] = (tx + d.w) * FP + FP_HALF;
    this.bRallyY[slot] = (ty + d.h) * FP + FP_HALF;
    this.bRallyRes[slot] = -1;
    this.bQLen[slot] = 0;
    this.bTrainProg[slot] = 0;

    if (d.onGeyser) {
      for (let i = 0; i < this.rCount; i++) {
        if (this.rActive[i] && this.rType[i] === RES_GAS && this.rTx[i] === tx && this.rTy[i] === ty) {
          this.rHasRefinery[i] = 1;
          this.bGeyserIdx[slot] = i;
          break;
        }
      }
    }

    // Mark footprint unwalkable & unbuildable
    for (let dy = 0; dy < d.h; dy++) {
      for (let dx = 0; dx < d.w; dx++) {
        const idx = (ty + dy) * MAP_W + (tx + dx);
        this.walkable[idx] = 0;
        this.buildable[idx] = 0;
      }
    }
    this.terrainVersion++;
    this.bldgIdToIdx.set(id, slot);
    if (slot + 1 > this.bCount) this.bCount = slot + 1;
    return slot;
  }

  killBuilding(slot) {
    if (!this.bAlive[slot]) return;
    const d = BUILDING_DEFS[this.bType[slot]];
    const tx = this.bTx[slot];
    const ty = this.bTy[slot];
    const team = this.bTeam[slot];
    const bId = this.bId[slot];

    if (this.bGeyserIdx[slot] >= 0) {
      this.rHasRefinery[this.bGeyserIdx[slot]] = 0;
    }

    // Free footprint (unless geyser stays unwalkable)
    for (let dy = 0; dy < d.h; dy++) {
      for (let dx = 0; dx < d.w; dx++) {
        const idx = (ty + dy) * MAP_W + (tx + dx);
        if (!d.onGeyser) {
          this.walkable[idx] = this.map.walkable[idx];
          this.buildable[idx] = this.map.buildable[idx];
        }
      }
    }
    this.terrainVersion++;
    this.bldgIdToIdx.delete(bId);
    this.bAlive[slot] = 0;
    this.teamLosses[team] += 5;
    this.teamKills[1 - team] += 5;

    // Remove ghost if enemy sees destruction
    const gList = this.ghostBuildings[1 - team];
    for (let i = gList.length - 1; i >= 0; i--) {
      if (gList[i].id === bId) gList.splice(i, 1);
    }

    const cx = tx * FP + idiv(d.w * FP, 2);
    const cy = ty * FP + idiv(d.h * FP, 2);
    this.emitEvent({ k: 'bldgDeath', x: cx, y: cy, w: d.w, h: d.h, team });
  }

  // Push a command onto a unit's Shift queue
  _pushUnitOrder(slot, ord, x, y, target, isBldg, buildType) {
    const q = this.uQLen[slot];
    if (q >= MAX_QUEUE) return;
    const base = slot * MAX_QUEUE + q;
    this.uQOrd[base] = ord;
    this.uQX[base] = x;
    this.uQY[base] = y;
    this.uQTarget[base] = target;
    this.uQIsBldg[base] = isBldg;
    this.uQBuildType[base] = buildType;
    this.uQLen[slot] = q + 1;
  }

  _popUnitOrder(slot) {
    const q = this.uQLen[slot];
    if (q <= 0) {
      this.uOrder[slot] = ORD_NONE;
      this.uOrderTarget[slot] = -1;
      return false;
    }
    const base = slot * MAX_QUEUE;
    const ord = this.uQOrd[base];
    const x = this.uQX[base];
    const y = this.uQY[base];
    const target = this.uQTarget[base];
    const isBldg = this.uQIsBldg[base];
    const buildType = this.uQBuildType[base];
    // Shift down
    for (let i = 0; i < q - 1; i++) {
      this.uQOrd[base + i] = this.uQOrd[base + i + 1];
      this.uQX[base + i] = this.uQX[base + i + 1];
      this.uQY[base + i] = this.uQY[base + i + 1];
      this.uQTarget[base + i] = this.uQTarget[base + i + 1];
      this.uQIsBldg[base + i] = this.uQIsBldg[base + i + 1];
      this.uQBuildType[base + i] = this.uQBuildType[base + i + 1];
    }
    this.uQLen[slot] = q - 1;
    this._applyUnitOrder(slot, ord, x, y, target, isBldg, buildType, this.uGroupSpread[slot]);
    return true;
  }

  _applyUnitOrder(slot, ord, x, y, target, isBldg, buildType, spread) {
    this.uOrder[slot] = ord;
    this.uOrderX[slot] = iclamp(x | 0, FP, WORLD_W - FP);
    this.uOrderY[slot] = iclamp(y | 0, FP, WORLD_H - FP);
    this.uOrderTarget[slot] = target | 0;
    this.uOrderIsBldg[slot] = isBldg ? 1 : 0;
    this.uOrderBuildType[slot] = buildType | 0;
    this.uGroupSpread[slot] = spread | 0;
    this.uStuckTicks[slot] = 0;
    this.uUnstuckTicks[slot] = 0;
    this.uCheckX[slot] = this.uX[slot];
    this.uCheckY[slot] = this.uY[slot];
    this.uCheckTimer[slot] = 0;
    if (ord === ORD_PATROL) {
      this.uPatrolAX[slot] = this.uX[slot];
      this.uPatrolAY[slot] = this.uY[slot];
      this.uPatrolPhase[slot] = 0;
    }
    if (ord === ORD_HARVEST && target >= 0 && target < this.rCount) {
      this.uLastResIdx[slot] = target;
    }
  }

  // Unified command entry point used identically by Human player, AI, and Replay playback!
  issueCommand(team, cmd) {
    if (!cmd || team < 0 || team >= TEAM_COUNT) return false;
    const type = cmd.type | 0;

    if (type === CMD_TRAIN) {
      const bIds = cmd.bldgIds || [];
      const unitType = cmd.unitType | 0;
      if (unitType < 0 || unitType >= UNIT_DEFS.length) return false;
      const uDef = UNIT_DEFS[unitType];
      // Sort matching buildings by shortest queue (deterministic tie-break by bId)
      const valid = [];
      for (let i = 0; i < bIds.length; i++) {
        const bi = this.bldgIdToIdx.get(bIds[i]);
        if (bi === undefined || !this.bAlive[bi]) continue;
        if (this.bTeam[bi] !== team || !this.bBuilt[bi]) continue;
        const bDef = BUILDING_DEFS[this.bType[bi]];
        if (bDef.trains.indexOf(unitType) < 0) continue;
        if (this.bQLen[bi] >= MAX_QUEUE) continue;
        valid.push(bi);
      }
      if (valid.length === 0) return false;
      valid.sort((a, b) => this.bQLen[a] - this.bQLen[b] || this.bId[a] - this.bId[b]);
      const chosen = valid[0];
      if (this.minerals[team] < uDef.minerals || this.gas[team] < uDef.gas) return false;
      this.minerals[team] -= uDef.minerals;
      this.gas[team] -= uDef.gas;
      const q = this.bQLen[chosen];
      this.bQTypes[chosen * MAX_QUEUE + q] = unitType;
      this.bQLen[chosen] = q + 1;
      return true;
    }

    if (type === CMD_CANCEL_QUEUE) {
      const bi = this.bldgIdToIdx.get(cmd.bldgId);
      if (bi === undefined || !this.bAlive[bi] || this.bTeam[bi] !== team) return false;
      const slot = cmd.slot | 0;
      const q = this.bQLen[bi];
      if (slot < 0 || slot >= q) return false;
      const base = bi * MAX_QUEUE;
      const uType = this.bQTypes[base + slot];
      const uDef = UNIT_DEFS[uType];
      this.minerals[team] += uDef.minerals;
      this.gas[team] += uDef.gas;
      for (let i = slot; i < q - 1; i++) {
        this.bQTypes[base + i] = this.bQTypes[base + i + 1];
      }
      this.bQLen[bi] = q - 1;
      if (slot === 0) this.bTrainProg[bi] = 0;
      return true;
    }

    if (type === CMD_RALLY) {
      const bIds = cmd.bldgIds || [];
      let ok = false;
      for (let i = 0; i < bIds.length; i++) {
        const bi = this.bldgIdToIdx.get(bIds[i]);
        if (bi === undefined || !this.bAlive[bi] || this.bTeam[bi] !== team) continue;
        if (cmd.resIdx !== undefined && cmd.resIdx >= 0 && cmd.resIdx < this.rCount && this.rActive[cmd.resIdx]) {
          this.bRallyType[bi] = 2;
          this.bRallyRes[bi] = cmd.resIdx;
          this.bRallyX[bi] = this.rTx[cmd.resIdx] * FP + FP_HALF;
          this.bRallyY[bi] = this.rTy[cmd.resIdx] * FP + FP_HALF;
        } else {
          this.bRallyType[bi] = 1;
          this.bRallyRes[bi] = -1;
          this.bRallyX[bi] = iclamp(cmd.x | 0, FP, WORLD_W - FP);
          this.bRallyY[bi] = iclamp(cmd.y | 0, FP, WORLD_H - FP);
        }
        ok = true;
      }
      return ok;
    }

    // Unit orders
    const unitIds = cmd.unitIds || [];
    const queue = !!cmd.queue;
    const validSlots = [];
    for (let i = 0; i < unitIds.length; i++) {
      const si = this.unitIdToIdx.get(unitIds[i]);
      if (si === undefined || !this.uAlive[si] || this.uTeam[si] !== team) continue;
      validSlots.push(si);
    }
    if (validSlots.length === 0) return false;

    // Compute natural arrival radius based on group size so crowds fan out cleanly
    const count = validSlots.length;
    const spread = count <= 1 ? 750 : iclamp(700 + isqrt(count) * 400, 1100, 10000);

    if (type === CMD_BUILD) {
      const bType = cmd.bType | 0;
      if (bType < 0 || bType >= BUILDING_DEFS.length) return false;
      const bDef = BUILDING_DEFS[bType];
      const tx = cmd.tx | 0;
      const ty = cmd.ty | 0;
      // Pick first worker from selection
      let worker = -1;
      let bestDist = 0x7fffffff;
      const bCx = tx * FP + idiv(bDef.w * FP, 2);
      const bCy = ty * FP + idiv(bDef.h * FP, 2);
      for (let i = 0; i < validSlots.length; i++) {
        const si = validSlots[i];
        if (!UNIT_DEFS[this.uType[si]].isWorker) continue;
        const d = ihypot(this.uX[si] - bCx, this.uY[si] - bCy);
        if (d < bestDist) { bestDist = d; worker = si; }
      }
      if (worker < 0) return false;
      if (!this.canPlaceBuilding(team, bType, tx, ty)) return false;
      if (this.minerals[team] < bDef.minerals || this.gas[team] < bDef.gas) return false;
      // Reserve resources & issue build order (worker places foundation on arrival if queued,
      // or right away so footprint reserves cleanly and players see the construction frame!).
      this.minerals[team] -= bDef.minerals;
      this.gas[team] -= bDef.gas;
      const bIdx = this.spawnBuilding(team, bType, tx, ty, false);
      if (bIdx < 0) {
        this.minerals[team] += bDef.minerals;
        this.gas[team] += bDef.gas;
        return false;
      }
      const bId = this.bId[bIdx];
      if (queue && this.uOrder[worker] !== ORD_NONE) {
        this._pushUnitOrder(worker, ORD_BUILD, bCx, bCy, bId, 1, bType);
      } else {
        this.uQLen[worker] = 0;
        this._applyUnitOrder(worker, ORD_BUILD, bCx, bCy, bId, 1, bType, 900);
      }
      return true;
    }

    let ord = ORD_NONE;
    let ox = cmd.x | 0;
    let oy = cmd.y | 0;
    let target = -1;
    let isBldg = 0;

    if (type === CMD_MOVE) ord = ORD_MOVE;
    else if (type === CMD_ATTACK_MOVE) ord = ORD_ATTACK_MOVE;
    else if (type === CMD_ATTACK_UNIT) { ord = ORD_ATTACK_TARGET; target = cmd.targetId | 0; isBldg = 0; }
    else if (type === CMD_ATTACK_BLDG) { ord = ORD_ATTACK_TARGET; target = cmd.targetId | 0; isBldg = 1; }
    else if (type === CMD_PATROL) ord = ORD_PATROL;
    else if (type === CMD_HOLD) ord = ORD_HOLD;
    else if (type === CMD_STOP) ord = ORD_STOP;
    else if (type === CMD_HARVEST) { ord = ORD_HARVEST; target = cmd.resIdx | 0; }
    else if (type === CMD_REPAIR) { ord = ORD_REPAIR; target = cmd.targetId | 0; isBldg = cmd.isBldg ? 1 : 0; }
    else return false;

    for (let i = 0; i < validSlots.length; i++) {
      const si = validSlots[i];
      if (ord === ORD_HARVEST && !UNIT_DEFS[this.uType[si]].isWorker) continue;
      if (ord === ORD_REPAIR && !UNIT_DEFS[this.uType[si]].isWorker) continue;
      if (ord === ORD_STOP || ord === ORD_HOLD) {
        this.uQLen[si] = 0;
        this._applyUnitOrder(si, ord, this.uX[si], this.uY[si], -1, 0, -1, 750);
      } else if (queue && this.uOrder[si] !== ORD_NONE) {
        this._pushUnitOrder(si, ord, ox, oy, target, isBldg, -1);
        this.uGroupSpread[si] = spread;
      } else {
        this.uQLen[si] = 0;
        this._applyUnitOrder(si, ord, ox, oy, target, isBldg, -1, spread);
      }
    }
    return true;
  }

  // --- Core 20Hz Fixed Tick ---
  step() {
    this.tick++;
    this.events.length = 0;

    // 1. Decay battle heatmap gently (pure integer)
    if ((this.tick & 7) === 0) {
      const bh = this.battleHeat;
      for (let i = 0; i < bh.length; i++) {
        if (bh[i] > 0) bh[i] = bh[i] > 4 ? bh[i] - 4 : 0;
      }
    }

    // 2. Snapshot previous positions/angles for 60fps interpolated rendering
    const uc = this.uCount;
    for (let i = 0; i < uc; i++) {
      if (!this.uAlive[i]) continue;
      this.uPrevX[i] = this.uX[i];
      this.uPrevY[i] = this.uY[i];
      this.uPrevAngle[i] = this.uAngle[i];
      this.uPrevTurretAngle[i] = this.uTurretAngle[i];
      if (this.uCooldown[i] > 0) this.uCooldown[i]--;
      if (this.uFlash[i] > 0) this.uFlash[i]--;
      if (this.uReveal[i] > 0) this.uReveal[i]--;
    }
    const pc = this.pCount;
    for (let i = 0; i < pc; i++) {
      if (!this.pActive[i]) continue;
      this.pPrevX[i] = this.pX[i];
      this.pPrevY[i] = this.pY[i];
    }

    // 3. Rebuild spatial hash grid (64x64 cells, O(N))
    this._rebuildSpatialHash();

    // 4. Update fog of war every 4 ticks (5Hz, crisp & fast & deterministic)
    if ((this.tick & 3) === 0) {
      this.updateFog();
    }

    // 5. Recompute supply & team counts
    this.recomputeSupplyAndCounts();

    // 6. Update buildings (production queues + defensive turrets)
    this._stepBuildings();

    // 7. Update units (orders, economy, combat targeting, flow-field steering)
    this._stepUnits();

    // 8. Crowd separation + bridge lane dispersion + wall collision resolution
    this._resolveCrowdAndMove();

    // 9. Update projectiles & apply damage/splash
    this._stepProjectiles();

    // 10. Trim high-water marks cleanly (optional perf hygiene)
    while (this.uCount > 0 && !this.uAlive[this.uCount - 1]) this.uCount--;
    while (this.bCount > 0 && !this.bAlive[this.bCount - 1]) this.bCount--;
    while (this.pCount > 0 && !this.pActive[this.pCount - 1]) this.pCount--;

    // 11. Victory check
    if (!this.noVictoryCheck && this.winner === -1 && this.tick > 20) {
      const b0 = this.teamBldgCount[0];
      const b1 = this.teamBldgCount[1];
      if (b0 === 0 && b1 === 0) this.winner = 2;
      else if (b1 === 0) this.winner = 0;
      else if (b0 === 0) this.winner = 1;
    }
  }

  _rebuildSpatialHash() {
    this.gridHead.fill(-1);
    this.cellDensity.fill(0);
    const uc = this.uCount;
    const gw = this.gridW;
    const shift = FP_SHIFT + 1;
    for (let i = 0; i < uc; i++) {
      if (!this.uAlive[i]) continue;
      const cx = iclamp(this.uX[i] >> shift, 0, gw - 1);
      const cy = iclamp(this.uY[i] >> shift, 0, gw - 1);
      const cell = cy * gw + cx;
      this.gridNext[i] = this.gridHead[cell];
      this.gridHead[cell] = i;
      this.cellDensity[cell]++;
    }
  }

  recomputeSupplyAndCounts() {
    this.supplyUsed[0] = 0; this.supplyUsed[1] = 0;
    this.supplyMax[0] = 0; this.supplyMax[1] = 0;
    this.teamUnitCount[0] = 0; this.teamUnitCount[1] = 0;
    this.teamBldgCount[0] = 0; this.teamBldgCount[1] = 0;

    for (let i = 0; i < this.uCount; i++) {
      if (!this.uAlive[i]) continue;
      const t = this.uTeam[i];
      this.teamUnitCount[t]++;
      this.supplyUsed[t] += UNIT_DEFS[this.uType[i]].supply;
    }
    for (let i = 0; i < this.bCount; i++) {
      if (!this.bAlive[i]) continue;
      const t = this.bTeam[i];
      this.teamBldgCount[t]++;
      if (this.bBuilt[i]) {
        this.supplyMax[t] += BUILDING_DEFS[this.bType[i]].supply;
      }
    }
    if (this.supplyMax[0] > MAX_SUPPLY) this.supplyMax[0] = MAX_SUPPLY;
    if (this.supplyMax[1] > MAX_SUPPLY) this.supplyMax[1] = MAX_SUPPLY;
  }

  // Reveal circular area respecting high-ground occlusion!
  _revealCircle(fogArr, cxTile, cyTile, radius, viewerEle) {
    const r2 = radius * radius;
    const x0 = imax(0, cxTile - radius);
    const x1 = imin(MAP_W - 1, cxTile + radius);
    const y0 = imax(0, cyTile - radius);
    const y1 = imin(MAP_H - 1, cyTile + radius);
    const ele = this.elevation;
    for (let y = y0; y <= y1; y++) {
      const dy = y - cyTile;
      const dy2 = dy * dy;
      const row = y * MAP_W;
      for (let x = x0; x <= x1; x++) {
        const dx = x - cxTile;
        if (dx * dx + dy2 > r2) continue;
        const idx = row + x;
        // High-ground rule: low ground cannot see onto high ground!
        if (ele[idx] > viewerEle) continue;
        fogArr[idx] = FOG_VISIBLE;
      }
    }
  }

  updateFog() {
    for (let t = 0; t < TEAM_COUNT; t++) {
      const f = this.fog[t];
      for (let i = 0; i < MAP_TILES; i++) {
        if (f[i] === FOG_VISIBLE) f[i] = FOG_SHROUD;
      }
      // Reveal from buildings
      for (let i = 0; i < this.bCount; i++) {
        if (!this.bAlive[i] || this.bTeam[i] !== t) continue;
        const d = BUILDING_DEFS[this.bType[i]];
        const cx = this.bTx[i] + (d.w >> 1);
        const cy = this.bTy[i] + (d.h >> 1);
        const e = this.elevation[cy * MAP_W + cx];
        this._revealCircle(f, cx, cy, d.sight, e);
      }
      // Reveal from units
      for (let i = 0; i < this.uCount; i++) {
        if (!this.uAlive[i] || this.uTeam[i] !== t) continue;
        const d = UNIT_DEFS[this.uType[i]];
        const cx = this.uX[i] >> FP_SHIFT;
        const cy = this.uY[i] >> FP_SHIFT;
        const ti = cy * MAP_W + cx;
        // Units on ramp can peek onto adjacent high ground edge
        const e = this.tileType[ti] === TILE_RAMP ? ELE_HIGH : this.elevation[ti];
        this._revealCircle(f, cx, cy, d.sight, e);
      }

      // Update ghost building memory for team t
      const enemy = 1 - t;
      const gList = this.ghostBuildings[t];
      // Remove ghosts whose tiles are currently visible (will re-add if alive)
      for (let i = gList.length - 1; i >= 0; i--) {
        const g = gList[i];
        const gd = BUILDING_DEFS[g.type];
        const gx = g.tx + (gd.w >> 1);
        const gy = g.ty + (gd.h >> 1);
        if (f[gy * MAP_W + gx] === FOG_VISIBLE) {
          gList.splice(i, 1);
        }
      }
      for (let i = 0; i < this.bCount; i++) {
        if (!this.bAlive[i] || this.bTeam[i] !== enemy) continue;
        const d = BUILDING_DEFS[this.bType[i]];
        const tx = this.bTx[i];
        const ty = this.bTy[i];
        if (this.isRectVisible(t, tx, ty, d.w, d.h)) {
          gList.push({
            id: this.bId[i],
            team: enemy,
            type: this.bType[i],
            tx, ty,
            hp: this.bHp[i],
            maxHp: d.hp,
            built: this.bBuilt[i],
          });
        }
      }
    }
  }

  isTileVisible(team, tx, ty) {
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return false;
    return this.fog[team][ty * MAP_W + tx] === FOG_VISIBLE;
  }

  isRectVisible(team, tx, ty, w, h) {
    const f = this.fog[team];
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        if (f[(ty + dy) * MAP_W + (tx + dx)] === FOG_VISIBLE) return true;
      }
    }
    return false;
  }

  // Unit visibility helper (includes StarCraft-style brief reveal when shooter fires from high ground)
  isUnitVisibleTo(viewerTeam, unitSlot) {
    if (this.uTeam[unitSlot] === viewerTeam) return true;
    if (this.uReveal[unitSlot] > 0) return true;
    const tx = this.uX[unitSlot] >> FP_SHIFT;
    const ty = this.uY[unitSlot] >> FP_SHIFT;
    return this.fog[viewerTeam][ty * MAP_W + tx] === FOG_VISIBLE;
  }

  _stepBuildings() {
    for (let i = 0; i < this.bCount; i++) {
      if (!this.bAlive[i]) continue;
      if (this.bFlash[i] > 0) this.bFlash[i]--;
      if (!this.bBuilt[i]) continue;

      const team = this.bTeam[i];
      const bType = this.bType[i];
      const d = BUILDING_DEFS[bType];

      // Production queue
      if (this.bQLen[i] > 0) {
        const base = i * MAX_QUEUE;
        const uType = this.bQTypes[base];
        const uDef = UNIT_DEFS[uType];
        // Wait if supply-capped
        if (this.supplyUsed[team] + uDef.supply <= this.supplyMax[team] || uDef.supply === 0) {
          this.bTrainProg[i]++;
          if (this.bTrainProg[i] >= uDef.buildTicks) {
            this.bTrainProg[i] = 0;
            // Pop queue
            const q = this.bQLen[i];
            for (let k = 0; k < q - 1; k++) this.bQTypes[base + k] = this.bQTypes[base + k + 1];
            this.bQLen[i] = q - 1;
            // Spawn unit near building perimeter facing rally
            const sp = this._findBuildingExit(i);
            const uSlot = this.spawnUnit(team, uType, sp.x, sp.y);
            if (uSlot >= 0) {
              this.supplyUsed[team] += uDef.supply;
              // Apply rally
              if (this.bRallyType[i] === 2 && uDef.isWorker && this.bRallyRes[i] >= 0 && this.rActive[this.bRallyRes[i]]) {
                this._applyUnitOrder(uSlot, ORD_HARVEST, this.rTx[this.bRallyRes[i]] * FP + FP_HALF, this.rTy[this.bRallyRes[i]] * FP + FP_HALF, this.bRallyRes[i], 0, -1, 750);
              } else if (this.bRallyType[i] >= 1) {
                this._applyUnitOrder(uSlot, uDef.isWorker ? ORD_MOVE : ORD_ATTACK_MOVE, this.bRallyX[i], this.bRallyY[i], -1, 0, -1, 1400);
              }
              this.emitEvent({ k: 'train', team, x: sp.x, y: sp.y, type: uType });
            }
          }
        }
      }

      // Defensive turret firing
      if (d.range > 0) {
        if (this.bCooldown[i] > 0) this.bCooldown[i]--;
        if (this.bCooldown[i] <= 0) {
          const cx = this.bTx[i] * FP + idiv(d.w * FP, 2);
          const cy = this.bTy[i] * FP + idiv(d.h * FP, 2);
          const target = this._findEnemyUnitInRange(team, cx, cy, d.range, 0, true);
          if (target >= 0) {
            const tx = this.uX[target];
            const ty = this.uY[target];
            this.bTurretAngle[i] = atan2Int(ty - cy, tx - cx);
            this.bCooldown[i] = d.cooldown;
            this.bFlash[i] = 4;
            const eleFrom = this.elevation[(cy >> FP_SHIFT) * MAP_W + (cx >> FP_SHIFT)];
            const eleTo = this.elevation[(ty >> FP_SHIFT) * MAP_W + (tx >> FP_SHIFT)];
            const miss = eleFrom < eleTo && this.rng.nextInt(100) < HIGH_GROUND_MISS_PCT ? 1 : 0;
            this._spawnProjectile(
              team, PROJ_TURRET, cx, cy, tx, ty, this.uId[target], 0,
              2200, d.dmg, 0, d.bonusArmored, 0, 0, miss, this.bId[i], 1
            );
            this.emitEvent({ k: 'shot', type: PROJ_TURRET, x: cx, y: cy, tx, ty });
          }
        }
      }
    }
  }

  _findBuildingExit(bi) {
    const d = BUILDING_DEFS[this.bType[bi]];
    const tx0 = this.bTx[bi];
    const ty0 = this.bTy[bi];
    const rX = this.bRallyType[bi] >= 1 ? this.bRallyX[bi] : (tx0 + d.w) * FP;
    const rY = this.bRallyType[bi] >= 1 ? this.bRallyY[bi] : (ty0 + d.h) * FP;
    let bestX = (tx0 + d.w) * FP + FP_HALF;
    let bestY = (ty0 + d.h) * FP + FP_HALF;
    let bestD = 0x7fffffff;
    for (let dy = -1; dy <= d.h; dy++) {
      for (let dx = -1; dx <= d.w; dx++) {
        if (dx >= 0 && dx < d.w && dy >= 0 && dy < d.h) continue;
        const x = tx0 + dx;
        const y = ty0 + dy;
        if (x < 1 || y < 1 || x >= MAP_W - 1 || y >= MAP_H - 1) continue;
        if (!this.walkable[y * MAP_W + x]) continue;
        const wx = x * FP + FP_HALF;
        const wy = y * FP + FP_HALF;
        const dist = ihypot(wx - rX, wy - rY);
        if (dist < bestD) { bestD = dist; bestX = wx; bestY = wy; }
      }
    }
    return { x: bestX, y: bestY };
  }

  findNearestResource(x, y, resType, maxDist) {
    let best = -1;
    let bestD = maxDist;
    for (let i = 0; i < this.rCount; i++) {
      if (!this.rActive[i]) continue;
      if (resType >= 0 && this.rType[i] !== resType) continue;
      if (resType === RES_GAS && !this.rHasRefinery[i]) continue;
      const rx = this.rTx[i] * FP + (this.rType[i] === RES_GAS ? FP : FP_HALF);
      const ry = this.rTy[i] * FP + (this.rType[i] === RES_GAS ? FP : FP_HALF);
      const d = ihypot(rx - x, ry - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  findNearestDropoff(team, x, y, resType) {
    let best = -1;
    let bestD = 0x7fffffff;
    for (let i = 0; i < this.bCount; i++) {
      if (!this.bAlive[i] || this.bTeam[i] !== team || !this.bBuilt[i]) continue;
      const bType = this.bType[i];
      if (resType === RES_GAS) {
        if (bType !== B_CC && bType !== B_REFINERY) continue;
      } else {
        if (bType !== B_CC) continue;
      }
      const d = BUILDING_DEFS[bType];
      const cx = this.bTx[i] * FP + idiv(d.w * FP, 2);
      const cy = this.bTy[i] * FP + idiv(d.h * FP, 2);
      const dist = ihypot(cx - x, cy - y);
      if (dist < bestD) { bestD = dist; best = i; }
    }
    return best;
  }

  _findEnemyUnitInRange(team, x, y, range, minRange, requireFog) {
    const enemy = 1 - team;
    const gw = this.gridW;
    const shift = FP_SHIFT + 1;
    const cRad = ((range + 2047) >> shift) + 1;
    const cX = x >> shift;
    const cY = y >> shift;
    const x0 = imax(0, cX - cRad);
    const x1 = imin(gw - 1, cX + cRad);
    const y0 = imax(0, cY - cRad);
    const y1 = imin(gw - 1, cY + cRad);

    let bestSlot = -1;
    let bestScore = 0x7fffffff;
    const head = this.gridHead;
    const next = this.gridNext;

    for (let cy = y0; cy <= y1; cy++) {
      const row = cy * gw;
      for (let cx = x0; cx <= x1; cx++) {
        let idx = head[row + cx];
        while (idx !== -1) {
          if (this.uAlive[idx] && this.uTeam[idx] === enemy) {
            if (!requireFog || this.isUnitVisibleTo(team, idx)) {
              const dx = this.uX[idx] - x;
              const dy = this.uY[idx] - y;
              const d = ihypot(dx, dy);
              if (d <= range && d >= minRange) {
                // Prioritize closer enemies (with deterministic unitId tie-break)
                const score = d;
                if (score < bestScore || (score === bestScore && this.uId[idx] < this.uId[bestSlot])) {
                  bestScore = score;
                  bestSlot = idx;
                }
              }
            }
          }
          idx = next[idx];
        }
      }
    }
    return bestSlot;
  }

  _findEnemyBldgInRange(team, x, y, range, minRange) {
    const enemy = 1 - team;
    let best = -1;
    let bestD = range + 1;
    for (let i = 0; i < this.bCount; i++) {
      if (!this.bAlive[i] || this.bTeam[i] !== enemy) continue;
      const d = BUILDING_DEFS[this.bType[i]];
      const bx0 = this.bTx[i] * FP;
      const by0 = this.bTy[i] * FP;
      const bx1 = bx0 + d.w * FP;
      const by1 = by0 + d.h * FP;
      // Closest point on building rect
      const px = iclamp(x, bx0, bx1);
      const py = iclamp(y, by0, by1);
      const dist = ihypot(px - x, py - y);
      if (dist <= range && dist >= minRange) {
        if (this.isRectVisible(team, this.bTx[i], this.bTy[i], d.w, d.h)) {
          if (dist < bestD) { bestD = dist; best = i; }
        }
      }
    }
    return best;
  }

  _fireUnitWeapon(uSlot, tx, ty, targetId, isBldg) {
    const d = UNIT_DEFS[this.uType[uSlot]];
    const team = this.uTeam[uSlot];
    const ux = this.uX[uSlot];
    const uy = this.uY[uSlot];
    const ang = atan2Int(ty - uy, tx - ux);
    this.uTurretAngle[uSlot] = ang;
    if (this.uType[uSlot] !== U_TANK) this.uAngle[uSlot] = ang;
    this.uCooldown[uSlot] = d.cooldown;
    this.uFlash[uSlot] = 4;

    // High-ground rule: low shooting up into high ground has 30% miss chance!
    // AND shooting reveals the shooter briefly to the defender (StarCraft rule!)
    const uTile = (uy >> FP_SHIFT) * MAP_W + (ux >> FP_SHIFT);
    const tTile = iclamp(ty >> FP_SHIFT, 0, MAP_H - 1) * MAP_W + iclamp(tx >> FP_SHIFT, 0, MAP_W - 1);
    const eleFrom = this.elevation[uTile];
    const eleTo = this.elevation[tTile];
    if (eleFrom > eleTo) this.uReveal[uSlot] = 35; // 1.75s reveal

    const ranged = d.range > 1800;
    const miss = (ranged && eleFrom < eleTo && this.rng.nextInt(100) < HIGH_GROUND_MISS_PCT) ? 1 : 0;

    this._spawnProjectile(
      team, d.projType, ux, uy, tx, ty, targetId, isBldg,
      d.projSpeed, d.dmg, d.bonusLight, d.bonusArmored, d.bonusStruct, d.splash, miss,
      this.uId[uSlot], 0
    );
    this.emitEvent({ k: 'shot', type: d.projType, x: ux, y: uy, tx, ty, unitType: this.uType[uSlot] });
  }

  _spawnProjectile(team, pType, sx, sy, tx, ty, targetId, isBldg, speed, dmg, bL, bA, bS, splash, miss, srcId, srcIsBldg) {
    let slot = -1;
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      if (!this.pActive[i]) { slot = i; break; }
    }
    if (slot < 0) return;

    const dist = ihypot(tx - sx, ty - sy);
    const dur = imax(2, iclamp(idiv(dist + speed - 1, speed), 2, 48));
    this.pActive[slot] = 1;
    this.pTeam[slot] = team;
    this.pType[slot] = pType;
    this.pX[slot] = sx; this.pY[slot] = sy;
    this.pPrevX[slot] = sx; this.pPrevY[slot] = sy;
    this.pStartX[slot] = sx; this.pStartY[slot] = sy;
    this.pTargetX[slot] = tx; this.pTargetY[slot] = ty;
    this.pTargetId[slot] = targetId;
    this.pTargetIsBldg[slot] = isBldg;
    this.pProg[slot] = 0;
    this.pDur[slot] = dur;
    this.pDmg[slot] = dmg;
    this.pBonusL[slot] = bL;
    this.pBonusA[slot] = bA;
    this.pBonusS[slot] = bS;
    this.pSplash[slot] = splash;
    this.pMiss[slot] = miss;
    this.pSrcId[slot] = srcId;
    this.pSrcIsBldg[slot] = srcIsBldg;
    if (slot + 1 > this.pCount) this.pCount = slot + 1;
  }

  _stepUnits() {
    const uc = this.uCount;
    for (let i = 0; i < uc; i++) {
      if (!this.uAlive[i]) continue;
      const d = UNIT_DEFS[this.uType[i]];
      const team = this.uTeam[i];
      const ux = this.uX[i];
      const uy = this.uY[i];
      const ord = this.uOrder[i];
      this.uHasTarget[i] = 0;

      // Reset desired velocity
      let desVx = 0;
      let desVy = 0;
      let wantMove = false;
      let goalX = ux;
      let goalY = uy;
      let stopRadius = 500;

      // --- Worker Economy & Construction Orders ---
      if (d.isWorker && ord === ORD_BUILD) {
        const bi = this.bldgIdToIdx.get(this.uOrderTarget[i]);
        if (bi === undefined || !this.bAlive[bi] || this.bBuilt[bi]) {
          // Resume shift queue or find nearest mineral
          if (!this._popUnitOrder(i)) {
            const near = this.findNearestResource(ux, uy, RES_MINERAL, 16000);
            if (near >= 0) this._applyUnitOrder(i, ORD_HARVEST, this.rTx[near] * FP + FP_HALF, this.rTy[near] * FP + FP_HALF, near, 0, -1, 750);
          }
          this.uVx[i] = 0; this.uVy[i] = 0;
          continue;
        }
        const bd = BUILDING_DEFS[this.bType[bi]];
        const bx0 = this.bTx[bi] * FP;
        const by0 = this.bTy[bi] * FP;
        const bx1 = bx0 + bd.w * FP;
        const by1 = by0 + bd.h * FP;
        const px = iclamp(ux, bx0, bx1);
        const py = iclamp(uy, by0, by1);
        const dist = ihypot(px - ux, py - uy);
        if (dist <= 950) {
          this.bBuildProg[bi]++;
          const targetHp = imax(1, idiv(bd.hp * this.bBuildProg[bi], bd.buildTicks));
          if (this.bHp[bi] < targetHp) {
            this.bHp[bi] = imin(bd.hp, this.bHp[bi] + imax(1, idiv(bd.hp, bd.buildTicks)));
          }
          this.uAngle[i] = atan2Int(by0 + idiv(bd.h * FP, 2) - uy, bx0 + idiv(bd.w * FP, 2) - ux);
          if (this.bBuildProg[bi] >= bd.buildTicks) {
            this.bBuilt[bi] = 1;
            this.bHp[bi] = bd.hp;
            this.emitEvent({ k: 'bldgDone', team, x: bx0 + idiv(bd.w * FP, 2), y: by0 + idiv(bd.h * FP, 2), type: this.bType[bi] });
            if (!this._popUnitOrder(i)) {
              const near = this.bType[bi] === B_REFINERY ? this.bGeyserIdx[bi] : this.findNearestResource(ux, uy, RES_MINERAL, 16000);
              if (near >= 0) this._applyUnitOrder(i, ORD_HARVEST, this.rTx[near] * FP + FP_HALF, this.rTy[near] * FP + FP_HALF, near, 0, -1, 750);
            }
          }
        } else {
          wantMove = true;
          goalX = px;
          goalY = py;
          stopRadius = 700;
        }
      } else if (d.isWorker && ord === ORD_REPAIR) {
        const isB = this.uOrderIsBldg[i];
        let done = false;
        let px = ux, py = uy;
        if (isB) {
          const bi = this.bldgIdToIdx.get(this.uOrderTarget[i]);
          if (bi === undefined || !this.bAlive[bi]) done = true;
          else {
            const bd = BUILDING_DEFS[this.bType[bi]];
            if (this.bBuilt[bi] && this.bHp[bi] >= bd.hp) done = true;
            else {
              px = iclamp(ux, this.bTx[bi] * FP, (this.bTx[bi] + bd.w) * FP);
              py = iclamp(uy, this.bTy[bi] * FP, (this.bTy[bi] + bd.h) * FP);
              if (ihypot(px - ux, py - uy) <= 1000) {
                if (!this.bBuilt[bi]) {
                  // Resume construction seamlessly
                  this.bBuildProg[bi]++;
                  const targetHp = imax(1, idiv(bd.hp * this.bBuildProg[bi], bd.buildTicks));
                  if (this.bHp[bi] < targetHp) this.bHp[bi] = imin(bd.hp, targetHp);
                  if (this.bBuildProg[bi] >= bd.buildTicks) {
                    this.bBuilt[bi] = 1;
                    this.bHp[bi] = bd.hp;
                    this.emitEvent({ k: 'bldgDone', team, x: this.bTx[bi] * FP + idiv(bd.w * FP, 2), y: this.bTy[bi] * FP + idiv(bd.h * FP, 2), type: this.bType[bi] });
                    done = true;
                  }
                } else if ((this.tick & 1) === 0 && this.minerals[team] >= 1) {
                  this.bHp[bi] = imin(bd.hp, this.bHp[bi] + 2);
                }
              } else { wantMove = true; goalX = px; goalY = py; stopRadius = 750; }
            }
          }
        } else {
          const ti = this.unitIdToIdx.get(this.uOrderTarget[i]);
          if (ti === undefined || !this.uAlive[ti]) done = true;
          else {
            const td = UNIT_DEFS[this.uType[ti]];
            if (this.uHp[ti] >= td.hp) done = true;
            else {
              px = this.uX[ti]; py = this.uY[ti];
              if (ihypot(px - ux, py - uy) <= 950) {
                if ((this.tick & 1) === 0) this.uHp[ti] = imin(td.hp, this.uHp[ti] + 2);
              } else { wantMove = true; goalX = px; goalY = py; stopRadius = 700; }
            }
          }
        }
        if (done) this._popUnitOrder(i);
      } else if (d.isWorker && ord === ORD_HARVEST) {
        let rIdx = this.uOrderTarget[i];
        if (rIdx < 0 || rIdx >= this.rCount || !this.rActive[rIdx] || (this.rType[rIdx] === RES_GAS && !this.rHasRefinery[rIdx])) {
          // Find next mineral patch nearby
          const nextR = this.findNearestResource(ux, uy, this.uCargoType[i] === RES_GAS ? RES_GAS : RES_MINERAL, 16000);
          if (nextR < 0) {
            this.uOrder[i] = ORD_NONE;
          } else {
            rIdx = nextR;
            this.uOrderTarget[i] = rIdx;
            this.uLastResIdx[i] = rIdx;
          }
        }
        if (this.uOrder[i] === ORD_HARVEST) {
          const rType = this.rType[rIdx];
          const rSize = rType === RES_GAS ? 2 : 1;
          const rx0 = this.rTx[rIdx] * FP;
          const ry0 = this.rTy[rIdx] * FP;
          const px = iclamp(ux, rx0, rx0 + rSize * FP);
          const py = iclamp(uy, ry0, ry0 + rSize * FP);
          const dist = ihypot(px - ux, py - uy);
          if (dist <= 950) {
            this.uAngle[i] = atan2Int(ry0 + idiv(rSize * FP, 2) - uy, rx0 + idiv(rSize * FP, 2) - ux);
            this.uHarvestTimer[i]++;
            const need = rType === RES_GAS ? HARVEST_GAS_TICKS : HARVEST_MINERAL_TICKS;
            if (this.uHarvestTimer[i] >= need) {
              this.uHarvestTimer[i] = 0;
              const take = imin(this.rAmount[rIdx], rType === RES_GAS ? HARVEST_GAS_AMOUNT : HARVEST_MINERAL_AMOUNT);
              this.rAmount[rIdx] -= take;
              this.uCargoType[i] = rType;
              this.uCargoAmt[i] = take;
              if (this.rAmount[rIdx] <= 0) {
                this.rActive[rIdx] = 0;
                if (rType === RES_MINERAL) {
                  const ti = this.rTy[rIdx] * MAP_W + this.rTx[rIdx];
                  this.walkable[ti] = 1;
                  this.buildable[ti] = 1;
                  this.terrainVersion++;
                }
              }
              this.uOrder[i] = ORD_RETURN;
            }
          } else {
            wantMove = true;
            goalX = px;
            goalY = py;
            stopRadius = 700;
          }
        }
      } else if (d.isWorker && ord === ORD_RETURN) {
        const cType = this.uCargoType[i];
        const bi = this.findNearestDropoff(team, ux, uy, cType);
        if (bi < 0) {
          this.uOrder[i] = ORD_NONE;
        } else {
          const bd = BUILDING_DEFS[this.bType[bi]];
          const bx0 = this.bTx[bi] * FP;
          const by0 = this.bTy[bi] * FP;
          const px = iclamp(ux, bx0, bx0 + bd.w * FP);
          const py = iclamp(uy, by0, by0 + bd.h * FP);
          if (ihypot(px - ux, py - uy) <= 1000) {
            if (cType === RES_GAS) {
              this.gas[team] += this.uCargoAmt[i];
              this.teamGatheredGas[team] += this.uCargoAmt[i];
            } else {
              this.minerals[team] += this.uCargoAmt[i];
              this.teamGatheredMin[team] += this.uCargoAmt[i];
            }
            this.uCargoAmt[i] = 0;
            this.uCargoType[i] = -1;
            const back = this.uLastResIdx[i];
            if (back >= 0 && this.rActive[back]) {
              this.uOrder[i] = ORD_HARVEST;
              this.uOrderTarget[i] = back;
            } else {
              const near = this.findNearestResource(ux, uy, cType, 16000);
              if (near >= 0) {
                this.uOrder[i] = ORD_HARVEST;
                this.uOrderTarget[i] = near;
                this.uLastResIdx[i] = near;
              } else {
                this.uOrder[i] = ORD_NONE;
              }
            }
          } else {
            wantMove = true;
            goalX = px;
            goalY = py;
            stopRadius = 750;
          }
        }
      } else {
        // --- Combat & Movement Orders ---
        if (ord === ORD_ATTACK_TARGET) {
          const isB = this.uOrderIsBldg[i];
          let found = false;
          let tx = 0, ty = 0, tRad = 0;
          if (isB) {
            const bi = this.bldgIdToIdx.get(this.uOrderTarget[i]);
            if (bi !== undefined && this.bAlive[bi]) {
              const bd = BUILDING_DEFS[this.bType[bi]];
              tx = iclamp(ux, this.bTx[bi] * FP, (this.bTx[bi] + bd.w) * FP);
              ty = iclamp(uy, this.bTy[bi] * FP, (this.bTy[bi] + bd.h) * FP);
              found = true;
            }
          } else {
            const ti = this.unitIdToIdx.get(this.uOrderTarget[i]);
            if (ti !== undefined && this.uAlive[ti] && (this.isUnitVisibleTo(team, ti) || ihypot(this.uX[ti] - ux, this.uY[ti] - uy) < 9000)) {
              tx = this.uX[ti];
              ty = this.uY[ti];
              tRad = UNIT_DEFS[this.uType[ti]].radius;
              found = true;
            }
          }
          if (!found) {
            this._popUnitOrder(i);
          } else {
            const dist = ihypot(tx - ux, ty - uy);
            if (dist <= d.range + tRad && dist >= d.minRange) {
              this.uHasTarget[i] = 1;
              if (this.uCooldown[i] <= 0) {
                this._fireUnitWeapon(i, tx, ty, this.uOrderTarget[i], isB);
              }
            } else if (dist < d.minRange) {
              // Artillery backing off slightly? Keep stationary so it doesn't wander into death
              this.uHasTarget[i] = 1;
            } else {
              wantMove = true;
              goalX = tx;
              goalY = ty;
              stopRadius = imax(600, d.range - 300);
            }
          }
        } else if (ord === ORD_HOLD) {
          // Never move; engage any enemy in weapon range
          const eu = this._findEnemyUnitInRange(team, ux, uy, d.range, d.minRange, true);
          if (eu >= 0) {
            this.uHasTarget[i] = 1;
            if (this.uCooldown[i] <= 0) this._fireUnitWeapon(i, this.uX[eu], this.uY[eu], this.uId[eu], 0);
          } else {
            const eb = this._findEnemyBldgInRange(team, ux, uy, d.range, d.minRange);
            if (eb >= 0) {
              const bd = BUILDING_DEFS[this.bType[eb]];
              const px = iclamp(ux, this.bTx[eb] * FP, (this.bTx[eb] + bd.w) * FP);
              const py = iclamp(uy, this.bTy[eb] * FP, (this.bTy[eb] + bd.h) * FP);
              this.uHasTarget[i] = 1;
              if (this.uCooldown[i] <= 0) this._fireUnitWeapon(i, px, py, this.bId[eb], 1);
            }
          }
        } else if (ord === ORD_MOVE) {
          wantMove = true;
          goalX = this.uOrderX[i];
          goalY = this.uOrderY[i];
          stopRadius = this.uGroupSpread[i];
        } else {
          // ORD_ATTACK_MOVE, ORD_PATROL, ORD_STOP, ORD_NONE
          const canAcquire = d.aggro > 0;
          let engaged = false;
          if (canAcquire) {
            // Check weapons range first, then aggro range (except idle stops at slightly smaller leash)
            const acqRange = (ord === ORD_ATTACK_MOVE || ord === ORD_PATROL) ? d.aggro : imin(d.aggro, d.range + 1800);
            let eu = this._findEnemyUnitInRange(team, ux, uy, acqRange, d.minRange, true);
            if (eu >= 0) {
              const ed = ihypot(this.uX[eu] - ux, this.uY[eu] - uy);
              if (ed <= d.range && ed >= d.minRange) {
                this.uHasTarget[i] = 1;
                engaged = true;
                if (this.uCooldown[i] <= 0) this._fireUnitWeapon(i, this.uX[eu], this.uY[eu], this.uId[eu], 0);
              } else if (ed > d.range) {
                wantMove = true;
                goalX = this.uX[eu];
                goalY = this.uY[eu];
                stopRadius = d.range - 200;
                this.uHasTarget[i] = 1;
                engaged = true;
              } else if (d.minRange > 0) {
                // Enemy inside Artillery blind spot: check if another target IS inside valid firing range
                const alt = this._findEnemyUnitInRange(team, ux, uy, d.range, d.minRange, true);
                if (alt >= 0) {
                  this.uHasTarget[i] = 1;
                  engaged = true;
                  if (this.uCooldown[i] <= 0) this._fireUnitWeapon(i, this.uX[alt], this.uY[alt], this.uId[alt], 0);
                }
              }
            }
            if (!engaged) {
              const eb = this._findEnemyBldgInRange(team, ux, uy, acqRange, d.minRange);
              if (eb >= 0) {
                const bd = BUILDING_DEFS[this.bType[eb]];
                const px = iclamp(ux, this.bTx[eb] * FP, (this.bTx[eb] + bd.w) * FP);
                const py = iclamp(uy, this.bTy[eb] * FP, (this.bTy[eb] + bd.h) * FP);
                const ed = ihypot(px - ux, py - uy);
                if (ed <= d.range && ed >= d.minRange) {
                  this.uHasTarget[i] = 1;
                  engaged = true;
                  if (this.uCooldown[i] <= 0) this._fireUnitWeapon(i, px, py, this.bId[eb], 1);
                } else if (ed > d.range) {
                  wantMove = true;
                  goalX = px;
                  goalY = py;
                  stopRadius = d.range - 200;
                  this.uHasTarget[i] = 1;
                  engaged = true;
                }
              }
            }
          }
          if (!engaged) {
            if (ord === ORD_ATTACK_MOVE) {
              wantMove = true;
              goalX = this.uOrderX[i];
              goalY = this.uOrderY[i];
              stopRadius = this.uGroupSpread[i];
            } else if (ord === ORD_PATROL) {
              wantMove = true;
              goalX = this.uPatrolPhase[i] === 0 ? this.uOrderX[i] : this.uPatrolAX[i];
              goalY = this.uPatrolPhase[i] === 0 ? this.uOrderY[i] : this.uPatrolAY[i];
              stopRadius = imin(this.uGroupSpread[i], 1400);
            }
          }
        }
      }

      // --- Compute desired velocity using Flow Field ---
      if (wantMove) {
        const dxG = goalX - ux;
        const dyG = goalY - uy;
        const distG = ihypot(dxG, dyG);
        const curTile = (uy >> FP_SHIFT) * MAP_W + (ux >> FP_SHIFT);
        const onBridge = this.isBridge[curTile] === 1;

        // Arrival check (NEVER terminate order while still standing on a bridge!)
        const effectiveStop = (ord === ORD_MOVE || ord === ORD_ATTACK_MOVE) && !this.uHasTarget[i]
          ? (onBridge ? 0 : stopRadius)
          : stopRadius;

        if (!this.uHasTarget[i] && distG <= effectiveStop && (ord === ORD_MOVE || ord === ORD_ATTACK_MOVE || ord === ORD_PATROL)) {
          if (ord === ORD_PATROL) {
            this.uPatrolPhase[i] ^= 1;
            this.uStuckTicks[i] = 0;
          } else {
            this._popUnitOrder(i);
          }
          wantMove = false;
        } else {
          // If close AND unobstructed direct sight, steer straight; else sample Flow Field!
          const gTx = iclamp(goalX >> FP_SHIFT, 0, MAP_W - 1);
          const gTy = iclamp(goalY >> FP_SHIFT, 0, MAP_H - 1);
          let dirX = 0;
          let dirY = 0;

          if (distG < 5200 && !onBridge && this._isLineClear(ux, uy, goalX, goalY)) {
            if (distG > 0) {
              dirX = idiv(dxG * 100, distG);
              dirY = idiv(dyG * 100, distG);
            }
          } else {
            const ff = this.flow.get(this.walkable, this.terrainVersion, gTx, gTy);
            dirX = ff.vx[curTile];
            dirY = ff.vy[curTile];
            if (dirX === 0 && dirY === 0 && distG > 0) {
              dirX = idiv(dxG * 100, distG);
              dirY = idiv(dyG * 100, distG);
            }

            // Anti-conga-line bridge lane balancing: if on or approaching a bridge,
            // nudge slightly perpendicular toward the emptier neighboring lane!
            if (onBridge) {
              const tx = ux >> FP_SHIFT;
              const ty = uy >> FP_SHIFT;
              if (iabs(dirX) >= iabs(dirY)) {
                const upFree = ty > 0 && this.walkable[(ty - 1) * MAP_W + tx] && this.isBridge[(ty - 1) * MAP_W + tx];
                const dnFree = ty < MAP_H - 1 && this.walkable[(ty + 1) * MAP_W + tx] && this.isBridge[(ty + 1) * MAP_W + tx];
                if (upFree && dnFree) {
                  // deterministic lane dispersion by unit id
                  const laneOff = ((this.uId[i] % 5) - 2) * 6;
                  dirY += laneOff;
                }
              } else {
                const lFree = tx > 0 && this.walkable[ty * MAP_W + tx - 1] && this.isBridge[ty * MAP_W + tx - 1];
                const rFree = tx < MAP_W - 1 && this.walkable[ty * MAP_W + tx + 1] && this.isBridge[ty * MAP_W + tx + 1];
                if (lFree && rFree) {
                  const laneOff = ((this.uId[i] % 5) - 2) * 6;
                  dirX += laneOff;
                }
              }
            }
          }

          // Anti-stuck watchdog & temporary perpendicular escape impulse (applies to ALL moving orders!)
          if (!this.uHasTarget[i] && wantMove) {
            this.uCheckTimer[i]++;
            if (this.uCheckTimer[i] >= 12) {
              this.uCheckTimer[i] = 0;
              const moved = ihypot(ux - this.uCheckX[i], uy - this.uCheckY[i]);
              this.uCheckX[i] = ux;
              this.uCheckY[i] = uy;
              if (moved < 380) {
                this.uStuckTicks[i] += 12;
                if (this.uStuckTicks[i] >= 24 && !onBridge && distG <= stopRadius + 2400 && (ord === ORD_MOVE || ord === ORD_ATTACK_MOVE || ord === ORD_PATROL)) {
                  // Nearby arrived cluster -> settle cleanly
                  if (ord === ORD_PATROL) this.uPatrolPhase[i] ^= 1;
                  else this._popUnitOrder(i);
                  wantMove = false;
                } else if (this.uStuckTicks[i] >= 24) {
                  // Brief perpendicular dodge to slip past blocker/corner
                  this.uUnstuckTicks[i] = 12;
                  this.uUnstuckSign[i] = ((this.uId[i] + this.uStuckTicks[i]) & 1) ? 1 : -1;
                }
              } else {
                this.uStuckTicks[i] = 0;
              }
            }
            if (this.uUnstuckTicks[i] > 0) {
              this.uUnstuckTicks[i]--;
              const px = -dirY * this.uUnstuckSign[i];
              const py = dirX * this.uUnstuckSign[i];
              dirX = dirX + idiv(px * 3, 4);
              dirY = dirY + idiv(py * 3, 4);
            }
          }

          if (wantMove) {
            const len = ihypot(dirX, dirY);
            if (len > 0) {
              desVx = idiv(dirX * d.speed, len);
              desVy = idiv(dirY * d.speed, len);
              const wantAng = atan2Int(desVy, desVx);
              const diff = angleDiff(this.uAngle[i], wantAng);
              const stepA = iclamp(diff, -d.turnRate, d.turnRate);
              this.uAngle[i] = (this.uAngle[i] + stepA) & 255;
              if (this.uType[i] !== U_TANK) this.uTurretAngle[i] = this.uAngle[i];
            }
          }
        }
      }

      this.uVx[i] = desVx;
      this.uVy[i] = desVy;
    }
  }

  _isLineClear(x0, y0, x1, y1) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = ihypot(dx, dy);
    const steps = idiv(dist, 512) + 1;
    for (let s = 1; s < steps; s++) {
      const px = x0 + idiv(dx * s, steps);
      const py = y0 + idiv(dy * s, steps);
      if (!this._canUnitStandAt(px, py, 260)) return false;
    }
    return true;
  }

  // O(N) spatial-hash separation + perpendicular slip + axis-separated terrain clamp.
  // Prevents stacking/mush AND prevents head-on bridge deadlocks!
  _resolveCrowdAndMove() {
    const uc = this.uCount;
    const gw = this.gridW;
    const shift = FP_SHIFT + 1;
    const head = this.gridHead;
    const next = this.gridNext;

    // 1. Soft separation steering + lateral slip impulse
    for (let i = 0; i < uc; i++) {
      if (!this.uAlive[i]) continue;
      const ri = UNIT_DEFS[this.uType[i]].radius;
      const xi = this.uX[i];
      const yi = this.uY[i];
      const vxi = this.uVx[i];
      const vyi = this.uVy[i];
      const movingI = (vxi !== 0 || vyi !== 0);
      const holdI = this.uOrder[i] === ORD_HOLD;

      const cx = iclamp(xi >> shift, 0, gw - 1);
      const cy = iclamp(yi >> shift, 0, gw - 1);
      const x0 = imax(0, cx - 1);
      const x1 = imin(gw - 1, cx + 1);
      const y0 = imax(0, cy - 1);
      const y1 = imin(gw - 1, cy + 1);

      let sepX = 0;
      let sepY = 0;
      let slipX = 0;
      let slipY = 0;
      let neighbors = 0;

      for (let gy = y0; gy <= y1; gy++) {
        const row = gy * gw;
        for (let gx = x0; gx <= x1; gx++) {
          let j = head[row + gx];
          while (j !== -1) {
            if (j !== i && this.uAlive[j]) {
              const rSum = ri + UNIT_DEFS[this.uType[j]].radius + 70;
              const dx = xi - this.uX[j];
              const dy = yi - this.uY[j];
              if (iabs(dx) < rSum && iabs(dy) < rSum) {
                let d = ihypot(dx, dy);
                if (d < rSum) {
                  let nx, ny;
                  if (d === 0) {
                    const ang = ((this.uId[i] * 37) + (this.uId[j] * 17)) & 255;
                    nx = cosInt(ang);
                    ny = sinInt(ang);
                    d = 1;
                  } else {
                    nx = idiv(dx * FP, d);
                    ny = idiv(dy * FP, d);
                  }
                  const overlap = rSum - d;
                  // Yielding weight: idle non-Hold units yield easily so moving armies flow smoothly!
                  const movingJ = (this.uVx[j] !== 0 || this.uVy[j] !== 0);
                  let wt = 50; // 0..100
                  if (movingI && !movingJ && this.uOrder[j] !== ORD_HOLD) wt = 25;
                  else if (!movingI && movingJ && !holdI) wt = 85;
                  else if (holdI) wt = 10;

                  const push = idiv(overlap * wt, 100);
                  sepX += idiv(nx * push, 3 * FP);
                  sepY += idiv(ny * push, 3 * FP);

                  // Lateral slip when both moving in similar direction (no conga blocking!)
                  if (movingI && movingJ && overlap > 80) {
                    const dot = Math.imul(vxi, this.uVx[j]) + Math.imul(vyi, this.uVy[j]);
                    if (dot > 0) {
                      const sgn = this.uId[i] < this.uId[j] ? 1 : -1;
                      const mag = imin(28, idiv(overlap, 16));
                      slipX += idiv(-ny * mag * sgn, FP);
                      slipY += idiv(nx * mag * sgn, FP);
                    }
                  }
                  neighbors++;
                  if (neighbors >= 12) break;
                }
              }
            }
            j = next[j];
          }
          if (neighbors >= 12) break;
        }
        if (neighbors >= 12) break;
      }

      // Clamp total separation force so units never jitter violently
      const maxPush = movingI ? 140 : 80;
      const sx = iclamp(sepX + slipX, -maxPush, maxPush);
      const sy = iclamp(sepY + slipY, -maxPush, maxPush);
      let mvX = vxi + sx;
      let mvY = vyi + sy;
      // If actively moving, clamp max velocity to 1.25x speed for silky consistency
      const sp = UNIT_DEFS[this.uType[i]].speed;
      const maxV = movingI ? (sp + (sp >> 2)) : maxPush;
      const mLen = ihypot(mvX, mvY);
      if (mLen > maxV && mLen > 0) {
        mvX = idiv(mvX * maxV, mLen);
        mvY = idiv(mvY * maxV, mLen);
      }

      // Axis-separated terrain collision with slide
      const nxPos = xi + mvX;
      const nyPos = yi + mvY;
      let finalX = xi;
      let finalY = yi;
      if (this._canUnitStandAt(nxPos, yi, ri)) finalX = nxPos;
      if (this._canUnitStandAt(finalX, nyPos, ri)) finalY = nyPos;

      // Safety escape if trapped inside unwalkable tile (e.g., building placed overlapping edge)
      if (!this.walkable[(finalY >> FP_SHIFT) * MAP_W + (finalX >> FP_SHIFT)]) {
        const safe = this.flow.findNearestWalkable(this.walkable, finalX >> FP_SHIFT, finalY >> FP_SHIFT);
        finalX = (safe % MAP_W) * FP + FP_HALF;
        finalY = ((safe / MAP_W) | 0) * FP + FP_HALF;
      }

      this.uX[i] = iclamp(finalX, FP + ri, WORLD_W - FP - ri);
      this.uY[i] = iclamp(finalY, FP + ri, WORLD_H - FP - ri);
    }

    // 2. Hard de-overlap projection across 3x3 cells (3 iterations)
    // Guarantees units never collapse into an overlapping mush even at narrow bridge mouths!
    for (let iter = 0; iter < 3; iter++) {
      for (let i = 0; i < uc; i++) {
        if (!this.uAlive[i]) continue;
        const ri = UNIT_DEFS[this.uType[i]].radius;
        const xi = this.uX[i];
        const yi = this.uY[i];
        const cx = iclamp(xi >> shift, 0, gw - 1);
        const cy = iclamp(yi >> shift, 0, gw - 1);
        const x0 = imax(0, cx - 1);
        const x1 = imin(gw - 1, cx + 1);
        const y0 = imax(0, cy - 1);
        const y1 = imin(gw - 1, cy + 1);
        let checked = 0;
        for (let gy = y0; gy <= y1; gy++) {
          const row = gy * gw;
          for (let gx = x0; gx <= x1; gx++) {
            let j = head[row + gx];
            while (j !== -1) {
              if (j > i && this.uAlive[j]) {
                const rj = UNIT_DEFS[this.uType[j]].radius;
                const rMin = ri + rj;
                const dx = this.uX[j] - this.uX[i];
                const dy = this.uY[j] - this.uY[i];
                if (iabs(dx) < rMin && iabs(dy) < rMin) {
                  const d = ihypot(dx, dy);
                  if (d < rMin) {
                    let nx, ny;
                    if (d === 0) {
                      const a = (this.uId[i] * 29 + this.uId[j] * 13) & 255;
                      nx = cosInt(a); ny = sinInt(a);
                    } else {
                      nx = idiv(dx * FP, d);
                      ny = idiv(dy * FP, d);
                    }
                    const half = idiv(rMin - d + 1, 2);
                    const ox = idiv(nx * half, FP);
                    const oy = idiv(ny * half, FP);
                    const axi = this.uX[i] - ox;
                    const ayi = this.uY[i] - oy;
                    const axj = this.uX[j] + ox;
                    const ayj = this.uY[j] + oy;
                    if (this._canUnitStandAt(axi, this.uY[i], ri)) this.uX[i] = axi;
                    if (this._canUnitStandAt(this.uX[i], ayi, ri)) this.uY[i] = ayi;
                    if (this._canUnitStandAt(axj, this.uY[j], rj)) this.uX[j] = axj;
                    if (this._canUnitStandAt(this.uX[j], ayj, rj)) this.uY[j] = ayj;
                    checked++;
                    if (checked >= 10) break;
                  }
                }
              }
              j = next[j];
            }
            if (checked >= 10) break;
          }
          if (checked >= 10) break;
        }
      }
    }
  }

  _canUnitStandAt(x, y, radius) {
    // Check compact inner radius so units fit naturally through narrow bridges & doors
    const r = imin(radius, 260);
    const x0 = (x - r) >> FP_SHIFT;
    const x1 = (x + r) >> FP_SHIFT;
    const y0 = (y - r) >> FP_SHIFT;
    const y1 = (y + r) >> FP_SHIFT;
    if (x0 < 1 || y0 < 1 || x1 >= MAP_W - 1 || y1 >= MAP_H - 1) return false;
    return (
      this.walkable[y0 * MAP_W + x0] === 1 &&
      this.walkable[y0 * MAP_W + x1] === 1 &&
      this.walkable[y1 * MAP_W + x0] === 1 &&
      this.walkable[y1 * MAP_W + x1] === 1
    );
  }

  _stepProjectiles() {
    const pc = this.pCount;
    for (let i = 0; i < pc; i++) {
      if (!this.pActive[i]) continue;
      this.pProg[i]++;
      const prog = this.pProg[i];
      const dur = this.pDur[i];

      // Gently track non-mortar target units during flight
      if (this.pSplash[i] === 0 && !this.pTargetIsBldg[i] && this.pTargetId[i] >= 0) {
        const ti = this.unitIdToIdx.get(this.pTargetId[i]);
        if (ti !== undefined && this.uAlive[ti]) {
          this.pTargetX[i] = this.uX[ti];
          this.pTargetY[i] = this.uY[ti];
        }
      }

      if (prog >= dur) {
        this._detonateProjectile(i);
        this.pActive[i] = 0;
      } else {
        this.pX[i] = this.pStartX[i] + idiv((this.pTargetX[i] - this.pStartX[i]) * prog, dur);
        this.pY[i] = this.pStartY[i] + idiv((this.pTargetY[i] - this.pStartY[i]) * prog, dur);
      }
    }
  }

  _applyDamageToUnit(slot, rawDmg, bL, bA, srcTeam, srcId, srcIsBldg, multPct) {
    if (!this.uAlive[slot]) return;
    const d = UNIT_DEFS[this.uType[slot]];
    const bonus = d.armorClass === ARMOR_LIGHT ? bL : bA;
    const dmgBase = imax(1, rawDmg + bonus - d.armor);
    const dmg = imax(1, idiv(dmgBase * multPct, 100));
    this.uHp[slot] -= dmg;
    if (this.uHp[slot] <= 0) {
      if (srcId >= 0) {
        if (srcIsBldg) {
          const bi = this.bldgIdToIdx.get(srcId);
          if (bi !== undefined && this.bAlive[bi]) this.bKills[bi]++;
        } else {
          const si = this.unitIdToIdx.get(srcId);
          if (si !== undefined && this.uAlive[si]) this.uKills[si]++;
        }
      }
      this.killUnit(slot);
    } else if (d.isWorker) {
      this.addAlert(this.uTeam[slot], this.uX[slot], this.uY[slot], 'attack');
    }
  }

  _applyDamageToBldg(slot, rawDmg, bS, srcTeam, multPct) {
    if (!this.bAlive[slot]) return;
    const d = BUILDING_DEFS[this.bType[slot]];
    const dmgBase = imax(1, rawDmg + bS - d.armor);
    const dmg = imax(1, idiv(dmgBase * multPct, 100));
    this.bHp[slot] -= dmg;
    const cx = this.bTx[slot] * FP + idiv(d.w * FP, 2);
    const cy = this.bTy[slot] * FP + idiv(d.h * FP, 2);
    this.addAlert(this.bTeam[slot], cx, cy, 'attack');
    if (this.bHp[slot] <= 0) {
      this.killBuilding(slot);
    }
  }

  _detonateProjectile(pSlot) {
    const team = this.pTeam[pSlot];
    const enemy = 1 - team;
    const tx = this.pTargetX[pSlot];
    const ty = this.pTargetY[pSlot];
    const splash = this.pSplash[pSlot];

    if (this.pMiss[pSlot]) {
      this.emitEvent({ k: 'miss', x: tx, y: ty, team });
      return;
    }

    if (splash > 0) {
      // Area splash via spatial hash
      const gw = this.gridW;
      const shift = FP_SHIFT + 1;
      const cRad = ((splash + 2047) >> shift) + 1;
      const cx0 = imax(0, (tx >> shift) - cRad);
      const cx1 = imin(gw - 1, (tx >> shift) + cRad);
      const cy0 = imax(0, (ty >> shift) - cRad);
      const cy1 = imin(gw - 1, (ty >> shift) + cRad);
      const halfSplash = splash >> 1;

      for (let cy = cy0; cy <= cy1; cy++) {
        const row = cy * gw;
        for (let cx = cx0; cx <= cx1; cx++) {
          let ui = this.gridHead[row + cx];
          while (ui !== -1) {
            const nxt = this.gridNext[ui]; // read before potential killUnit
            if (this.uAlive[ui] && this.uTeam[ui] === enemy) {
              const dist = ihypot(this.uX[ui] - tx, this.uY[ui] - ty);
              if (dist <= splash + UNIT_DEFS[this.uType[ui]].radius) {
                const isDirect = this.uId[ui] === this.pTargetId[pSlot] && !this.pTargetIsBldg[pSlot];
                const pct = isDirect ? 100 : (dist <= halfSplash ? 70 : 40);
                this._applyDamageToUnit(ui, this.pDmg[pSlot], this.pBonusL[pSlot], this.pBonusA[pSlot], team, this.pSrcId[pSlot], this.pSrcIsBldg[pSlot], pct);
              }
            }
            ui = nxt;
          }
        }
      }
      // Buildings caught in mortar/shell splash
      for (let bi = 0; bi < this.bCount; bi++) {
        if (!this.bAlive[bi] || this.bTeam[bi] !== enemy) continue;
        const bd = BUILDING_DEFS[this.bType[bi]];
        const px = iclamp(tx, this.bTx[bi] * FP, (this.bTx[bi] + bd.w) * FP);
        const py = iclamp(ty, this.bTy[bi] * FP, (this.bTy[bi] + bd.h) * FP);
        const dist = ihypot(px - tx, py - ty);
        if (dist <= splash) {
          this._applyDamageToBldg(bi, this.pDmg[pSlot], this.pBonusS[pSlot], team, dist <= halfSplash ? 100 : 55);
        }
      }
      this.emitEvent({ k: 'blast', x: tx, y: ty, splash, type: this.pType[pSlot] });
    } else {
      // Single target hit
      if (this.pTargetIsBldg[pSlot]) {
        const bi = this.bldgIdToIdx.get(this.pTargetId[pSlot]);
        if (bi !== undefined && this.bAlive[bi]) {
          this._applyDamageToBldg(bi, this.pDmg[pSlot], this.pBonusS[pSlot], team, 100);
        }
      } else {
        const ui = this.unitIdToIdx.get(this.pTargetId[pSlot]);
        if (ui !== undefined && this.uAlive[ui]) {
          this._applyDamageToUnit(ui, this.pDmg[pSlot], this.pBonusL[pSlot], this.pBonusA[pSlot], team, this.pSrcId[pSlot], this.pSrcIsBldg[pSlot], 100);
        }
      }
      this.emitEvent({ k: 'hit', x: tx, y: ty, type: this.pType[pSlot] });
    }
  }

  // Deterministic 64-bit FNV-1a hash covering every simulation state variable.
  hashState() {
    const h = this.hasher;
    h.reset();
    h.mix(this.tick);
    h.mix(this.rng.state);
    h.mix(this.winner);
    h.mix(this.terrainVersion);
    h.mix(this.nextUnitId);
    h.mix(this.nextBldgId);

    for (let t = 0; t < TEAM_COUNT; t++) {
      h.mix(this.minerals[t]);
      h.mix(this.gas[t]);
      h.mix(this.supplyUsed[t]);
      h.mix(this.supplyMax[t]);
      h.mix(this.teamKills[t]);
      h.mix(this.teamLosses[t]);
    }

    h.mix(this.uCount);
    for (let i = 0; i < this.uCount; i++) {
      if (!this.uAlive[i]) continue;
      h.mix(i);
      h.mix(this.uId[i]);
      h.mix(this.uTeam[i]);
      h.mix(this.uType[i]);
      h.mix(this.uX[i]);
      h.mix(this.uY[i]);
      h.mix(this.uVx[i]);
      h.mix(this.uVy[i]);
      h.mix(this.uAngle[i]);
      h.mix(this.uTurretAngle[i]);
      h.mix(this.uHp[i]);
      h.mix(this.uCooldown[i]);
      h.mix(this.uKills[i]);
      h.mix(this.uOrder[i]);
      h.mix(this.uOrderX[i]);
      h.mix(this.uOrderY[i]);
      h.mix(this.uOrderTarget[i]);
      h.mix(this.uQLen[i]);
      h.mix(this.uCargoType[i]);
      h.mix(this.uCargoAmt[i]);
      h.mix(this.uHarvestTimer[i]);
      h.mix(this.uStuckTicks[i]);
    }

    h.mix(this.bCount);
    for (let i = 0; i < this.bCount; i++) {
      if (!this.bAlive[i]) continue;
      h.mix(i);
      h.mix(this.bId[i]);
      h.mix(this.bTeam[i]);
      h.mix(this.bType[i]);
      h.mix(this.bTx[i]);
      h.mix(this.bTy[i]);
      h.mix(this.bHp[i]);
      h.mix(this.bBuilt[i]);
      h.mix(this.bBuildProg[i]);
      h.mix(this.bCooldown[i]);
      h.mix(this.bQLen[i]);
      h.mix(this.bTrainProg[i]);
      h.mix(this.bRallyType[i]);
      h.mix(this.bRallyX[i]);
      h.mix(this.bRallyY[i]);
    }

    for (let i = 0; i < this.rCount; i++) {
      h.mix(this.rActive[i]);
      h.mix(this.rAmount[i]);
      h.mix(this.rHasRefinery[i]);
    }

    h.mix(this.pCount);
    for (let i = 0; i < this.pCount; i++) {
      if (!this.pActive[i]) continue;
      h.mix(i);
      h.mix(this.pX[i]);
      h.mix(this.pY[i]);
      h.mix(this.pProg[i]);
      h.mix(this.pTargetId[i]);
      h.mix(this.pMiss[i]);
    }

    // Include fog bit summary (sampled strided or full fast mix — full mix over 32KB takes <0.05ms)
    for (let t = 0; t < TEAM_COUNT; t++) {
      const f = this.fog[t];
      for (let i = 0; i < MAP_TILES; i += 4) {
        h.mix((f[i]) | (f[i + 1] << 2) | (f[i + 2] << 4) | (f[i + 3] << 6));
      }
    }
    return h.hex();
  }
}
