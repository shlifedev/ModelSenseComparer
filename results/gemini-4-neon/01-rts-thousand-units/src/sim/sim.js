// Core deterministic fixed-point RTS simulation engine (20Hz fixed tick).
// Pure integer / fixed-point math only. Zero Math.random, Math.sin, Date, or performance calls.

import {
  FP_ONE, FP_SHIFT, TILE_FP, TILE_FP_HALF, TILE_FP_SHIFT,
  ANGLE_MASK, iabs, imin, imax, iclamp, isqrt32, ihypot, iatan2, angleDiff,
  tileToFP, fpToTile, fpmul,
} from './fixed.js';
import { DeterministicRNG } from './rng.js';
import {
  MAP_W, MAP_H, MAP_TILES, MAP_FP_W, MAP_FP_H,
  MAX_UNITS, MAX_BUILDINGS, MAX_RESOURCES, MAX_PROJECTILES,
  MAX_ORDERS, MAX_PROD_QUEUE, MAX_SUPPLY,
  BLD_ID_OFFSET, RES_ID_OFFSET,
  TERRAIN_WATER, TERRAIN_BRIDGE, TERRAIN_HIGH,
  FOG_UNEXPLORED, FOG_EXPLORED, FOG_VISIBLE,
  TAG_STRUCTURE, RES_CRYSTAL, RES_FLUX,
  U_HARVESTER, U_TROOPER, U_LANCER, U_PYRO, U_RAILWALKER, U_ARTILLERY,
  B_NEXUS, B_PYLON, B_REFINERY, B_BARRACKS, B_FOUNDRY, B_TURRET,
  ORD_NONE, ORD_MOVE, ORD_ATTACK_MOVE, ORD_ATTACK_TARGET, ORD_PATROL, ORD_HOLD, ORD_HARVEST, ORD_BUILD,
  HARV_TO_RES, HARV_MINING, HARV_RETURNING,
  CMD_MOVE, CMD_ATTACK_MOVE, CMD_ATTACK_TARGET, CMD_PATROL, CMD_HOLD, CMD_STOP,
  CMD_HARVEST, CMD_BUILD, CMD_TRAIN, CMD_CANCEL_TRAIN, CMD_RALLY,
  PROJ_TURRET,
  UNIT_DEFS, BUILDING_DEFS,
} from './constants.js';
import { createMapData } from './map.js';
import { FlowFieldCache, INF_COST } from './flowfield.js';

// Precomputed integer circle offsets for vision radii 1..13 (pure integer, no Math.sqrt)
const VISION_OFFSETS = [];
for (let r = 0; r <= 14; r++) {
  const arr = [];
  const r2 = (r * r + r) | 0; // slightly rounded integer disc
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy <= r2) {
        arr.push(dx, dy);
      }
    }
  }
  VISION_OFFSETS.push(new Int8Array(arr));
}

const COARSE_SHIFT = 2; // 4 tiles per coarse cell -> 32x32 grid
const COARSE_W = MAP_W >> COARSE_SHIFT; // 32
const COARSE_H = MAP_H >> COARSE_SHIFT; // 32
const COARSE_CELLS = COARSE_W * COARSE_H; // 1024

export class Simulation {
  constructor(seed = 1337, mapId = 'skirmish', options = {}) {
    this.seed = seed | 0;
    this.mapId = mapId;
    this.ignoreSupplyCap = options.ignoreSupplyCap ? 1 : 0;
    this.enableFog = options.enableFog === false ? 0 : 1;

    this.map = createMapData(mapId);
    this.walkable = new Uint8Array(MAP_TILES);
    this.walkable.set(this.map.baseWalkable);
    this.buildingAtTile = new Int16Array(MAP_TILES);
    this.buildingAtTile.fill(-1);

    this.terrainVersion = 1;
    this.flowCache = new FlowFieldCache();

    this.tick = 0;
    this.rng = new DeterministicRNG(this.seed);
    this.nextOrderId = 1;
    this.winner = -1; // -1 = ongoing, 0 = blue, 1 = red, 2 = draw

    // Players (0 = Blue / Human or AI-0, 1 = Red / AI-1)
    this.minerals = new Int32Array(2);
    this.gas = new Int32Array(2);
    this.supplyUsed = new Int32Array(2);
    this.supplyCap = new Int32Array(2);
    this.totalKills = new Int32Array(2);
    this.totalLosses = new Int32Array(2);
    this.totalHarvested = new Int32Array(2);

    // Fog of war per team
    this.fog = [new Uint8Array(MAP_TILES), new Uint8Array(MAP_TILES)];
    // Temporary high-ground fire reveal timers per team
    this.revealTimer = [new Uint8Array(MAP_TILES), new Uint8Array(MAP_TILES)];
    // Vision dedup stamp per tick (not needed in hash, cleared/reused inside updateFog)
    this._visionStamp = new Int32Array(MAP_TILES);
    this._visionStampId = 1;

    // --- Units SoA ---
    this.unitHighWater = 0;
    this.unitCount = 0;
    this.uAlive = new Uint8Array(MAX_UNITS);
    this.uTeam = new Uint8Array(MAX_UNITS);
    this.uType = new Uint8Array(MAX_UNITS);
    this.uX = new Int32Array(MAX_UNITS);
    this.uY = new Int32Array(MAX_UNITS);
    this.uPrevX = new Int32Array(MAX_UNITS);
    this.uPrevY = new Int32Array(MAX_UNITS);
    this.uAngle = new Int16Array(MAX_UNITS);
    this.uPrevAngle = new Int16Array(MAX_UNITS);
    this.uTurretAngle = new Int16Array(MAX_UNITS);
    this.uPrevTurretAngle = new Int16Array(MAX_UNITS);
    this.uHp = new Int32Array(MAX_UNITS);
    this.uCooldown = new Int16Array(MAX_UNITS);
    this.uAttackFlash = new Uint8Array(MAX_UNITS);
    this.uTargetId = new Int32Array(MAX_UNITS);
    this.uCarryType = new Uint8Array(MAX_UNITS);
    this.uCarryAmt = new Int16Array(MAX_UNITS);
    this.uHarvestState = new Uint8Array(MAX_UNITS);
    this.uHarvestTimer = new Int16Array(MAX_UNITS);
    this.uMoveOrderId = new Int32Array(MAX_UNITS);
    this.uLastArrivedOrderId = new Int32Array(MAX_UNITS);
    this.uArrivalRadius = new Int32Array(MAX_UNITS);
    this.uStuckTicks = new Int16Array(MAX_UNITS);
    this.uIsMoving = new Uint8Array(MAX_UNITS);
    this.uPatrolOx = new Int32Array(MAX_UNITS);
    this.uPatrolOy = new Int32Array(MAX_UNITS);

    // Per-unit Order Queue (MAX_UNITS * MAX_ORDERS)
    this.uOrderCount = new Uint8Array(MAX_UNITS);
    this.uOrderType = new Uint8Array(MAX_UNITS * MAX_ORDERS);
    this.uOrderX = new Int32Array(MAX_UNITS * MAX_ORDERS);
    this.uOrderY = new Int32Array(MAX_UNITS * MAX_ORDERS);
    this.uOrderArg = new Int32Array(MAX_UNITS * MAX_ORDERS);

    // --- Buildings SoA ---
    this.buildingHighWater = 0;
    this.buildingCount = 0;
    this.bAlive = new Uint8Array(MAX_BUILDINGS);
    this.bTeam = new Uint8Array(MAX_BUILDINGS);
    this.bType = new Uint8Array(MAX_BUILDINGS);
    this.bTileX = new Int16Array(MAX_BUILDINGS);
    this.bTileY = new Int16Array(MAX_BUILDINGS);
    this.bX = new Int32Array(MAX_BUILDINGS);
    this.bY = new Int32Array(MAX_BUILDINGS);
    this.bHp = new Int32Array(MAX_BUILDINGS);
    this.bBuilt = new Uint8Array(MAX_BUILDINGS);
    this.bBuildProg = new Int32Array(MAX_BUILDINGS);
    this.bCooldown = new Int16Array(MAX_BUILDINGS);
    this.bAngle = new Int16Array(MAX_BUILDINGS);
    this.bRallyX = new Int32Array(MAX_BUILDINGS);
    this.bRallyY = new Int32Array(MAX_BUILDINGS);
    this.bRallyTarget = new Int32Array(MAX_BUILDINGS);
    this.bGeyserId = new Int16Array(MAX_BUILDINGS);
    this.bQueueCount = new Uint8Array(MAX_BUILDINGS);
    this.bQueueType = new Uint8Array(MAX_BUILDINGS * MAX_PROD_QUEUE);
    this.bQueueProg = new Int32Array(MAX_BUILDINGS);

    // --- Resources SoA ---
    this.resourceCount = 0;
    this.rAlive = new Uint8Array(MAX_RESOURCES);
    this.rType = new Uint8Array(MAX_RESOURCES);
    this.rTileX = new Int16Array(MAX_RESOURCES);
    this.rTileY = new Int16Array(MAX_RESOURCES);
    this.rX = new Int32Array(MAX_RESOURCES);
    this.rY = new Int32Array(MAX_RESOURCES);
    this.rAmount = new Int32Array(MAX_RESOURCES);
    this.rRefineryId = new Int16Array(MAX_RESOURCES);

    // --- Projectiles SoA ---
    this.projHighWater = 0;
    this.projCount = 0;
    this.pAlive = new Uint8Array(MAX_PROJECTILES);
    this.pTeam = new Uint8Array(MAX_PROJECTILES);
    this.pStyle = new Uint8Array(MAX_PROJECTILES);
    this.pBonusTag = new Uint8Array(MAX_PROJECTILES);
    this.pFromElev = new Uint8Array(MAX_PROJECTILES);
    this.pX = new Int32Array(MAX_PROJECTILES);
    this.pY = new Int32Array(MAX_PROJECTILES);
    this.pPrevX = new Int32Array(MAX_PROJECTILES);
    this.pPrevY = new Int32Array(MAX_PROJECTILES);
    this.pTargetX = new Int32Array(MAX_PROJECTILES);
    this.pTargetY = new Int32Array(MAX_PROJECTILES);
    this.pTargetId = new Int32Array(MAX_PROJECTILES);
    this.pSpeed = new Int32Array(MAX_PROJECTILES);
    this.pDmg = new Int32Array(MAX_PROJECTILES);
    this.pBonusDmg = new Int32Array(MAX_PROJECTILES);
    this.pSplash = new Int32Array(MAX_PROJECTILES);
    this.pLife = new Int16Array(MAX_PROJECTILES);

    // --- Spatial Hash Grids (rebuilt each tick, zero allocation) ---
    this._cellHead = new Int32Array(MAP_TILES);
    this._cellNext = new Int32Array(MAX_UNITS);
    this._tileDensity = new Uint8Array(MAP_TILES);
    this._teamCellHead0 = new Int32Array(COARSE_CELLS);
    this._teamCellHead1 = new Int32Array(COARSE_CELLS);
    this._teamCellNext = new Int32Array(MAX_UNITS);

    // --- Transient Visual / Audio Events (purely for renderer/SFX, never read by sim!) ---
    this.collectEvents = options.collectEvents ? 1 : 0;
    this.events = []; // { type: 'fire'|'hit'|'die'|'explode'|'alert'|'train'|'build', x, y, style, team }
    this.lastAlertX = [0, 0];
    this.lastAlertY = [0, 0];
    this.lastAlertTick = [-999, -999];

    // Setup map resources
    this._initMapResources();
  }

  _initMapResources() {
    const mres = this.map.resources;
    this.resourceCount = 0;
    for (let i = 0; i < mres.length && i < MAX_RESOURCES; i++) {
      const mr = mres[i];
      const r = this.resourceCount++;
      this.rAlive[r] = 1;
      this.rType[r] = mr.type;
      this.rTileX[r] = mr.tx;
      this.rTileY[r] = mr.ty;
      this.rX[r] = tileToFP(mr.tx);
      this.rY[r] = tileToFP(mr.ty);
      this.rAmount[r] = mr.amount | 0;
      this.rRefineryId[r] = -1;
    }
  }

  // Standard 2-player skirmish setup (symmetric starting bases & workers)
  setupSkirmish() {
    this.minerals[0] = 200;
    this.minerals[1] = 200;
    this.gas[0] = 0;
    this.gas[1] = 0;

    // P0 Main at (16, 16), P1 Main at (111, 111)
    const b0 = this.spawnBuilding(0, B_NEXUS, 14, 14, true);
    const b1 = this.spawnBuilding(1, B_NEXUS, 109, 109, true);

    // Spawn 6 workers per player and auto-assign to harvest nearest crystals
    const wOffsets0 = [[13, 18], [15, 18], [17, 18], [18, 16], [18, 14], [14, 12]];
    const wOffsets1 = [[114, 109], [112, 109], [110, 109], [109, 111], [109, 113], [113, 115]];

    for (let i = 0; i < 6; i++) {
      const u0 = this.spawnUnit(0, U_HARVESTER, tileToFP(wOffsets0[i][0]), tileToFP(wOffsets0[i][1]));
      const r0 = this._findNearestResource(0, this.uX[u0], this.uY[u0], RES_CRYSTAL);
      if (r0 >= 0) this._setSingleOrder(u0, ORD_HARVEST, this.rX[r0], this.rY[r0], RES_ID_OFFSET + r0);

      const u1 = this.spawnUnit(1, U_HARVESTER, tileToFP(wOffsets1[i][0]), tileToFP(wOffsets1[i][1]));
      const r1 = this._findNearestResource(1, this.uX[u1], this.uY[u1], RES_CRYSTAL);
      if (r1 >= 0) this._setSingleOrder(u1, ORD_HARVEST, this.rX[r1], this.rY[r1], RES_ID_OFFSET + r1);
    }

    // Set initial rally points toward nearby crystal patch
    if (b0 >= 0) {
      const r0 = this._findNearestResource(0, this.bX[b0], this.bY[b0], RES_CRYSTAL);
      if (r0 >= 0) {
        this.bRallyX[b0] = this.rX[r0];
        this.bRallyY[b0] = this.rY[r0];
        this.bRallyTarget[b0] = RES_ID_OFFSET + r0;
      }
    }
    if (b1 >= 0) {
      const r1 = this._findNearestResource(1, this.bX[b1], this.bY[b1], RES_CRYSTAL);
      if (r1 >= 0) {
        this.bRallyX[b1] = this.rX[r1];
        this.bRallyY[b1] = this.rY[r1];
        this.bRallyTarget[b1] = RES_ID_OFFSET + r1;
      }
    }

    this._recomputeSupply();
    this._updateFog();
  }

  // Setup 500 vs 500 stress battle (1,000 units on one screen!)
  setupStressBattle() {
    this.ignoreSupplyCap = 1;
    this.enableFog = 0;
    this.fog[0].fill(FOG_VISIBLE);
    this.fog[1].fill(FOG_VISIBLE);
    this.minerals[0] = 9999;
    this.minerals[1] = 9999;

    // Balanced 500-unit combined-arms army per side
    // 200 Troopers, 110 Lancers, 80 Pyros, 70 Railwalkers, 40 Artillery = 500 units!
    const roster = [
      { type: U_LANCER, count: 110 },     // front flankers
      { type: U_PYRO, count: 80 },        // front line
      { type: U_TROOPER, count: 200 },    // core infantry
      { type: U_RAILWALKER, count: 70 },  // heavy support
      { type: U_ARTILLERY, count: 40 },   // backline siege
    ];

    const ids0 = [];
    const ids1 = [];

    // Arrange neatly in 20 columns x 25 rows per side facing each other around map center (64, 64)
    const rows = 25;
    const spacingX = (12 * TILE_FP / 10) | 0; // 1.2 tiles
    const spacingY = (13 * TILE_FP / 10) | 0; // 1.3 tiles
    const baseY = tileToFP(48);

    let idx = 0;
    for (let r = 0; r < roster.length; r++) {
      const spec = roster[r];
      for (let k = 0; k < spec.count; k++) {
        const col = (idx / rows) | 0; // 0..19 (0 = frontmost!)
        const row = idx % rows;
        const jitterX = (((idx * 37) & 7) - 3) * FP_ONE;
        const jitterY = (((idx * 53) & 7) - 3) * FP_ONE;

        // Team 0 (Blue) on West side (x = 56 down to 33), facing East (angle 0)
        const x0 = (tileToFP(56) - Math.imul(col, spacingX) + jitterX) | 0;
        const y0 = (baseY + Math.imul(row, spacingY) + jitterY) | 0;
        const u0 = this.spawnUnit(0, spec.type, x0, y0);
        if (u0 >= 0) {
          this.uAngle[u0] = 0;
          this.uPrevAngle[u0] = 0;
          this.uTurretAngle[u0] = 0;
          this.uPrevTurretAngle[u0] = 0;
          ids0.push(u0);
        }

        // Team 1 (Red) on East side (x = 71 up to 94), facing West (angle 512)
        const x1 = (tileToFP(71) + Math.imul(col, spacingX) - jitterX) | 0;
        const y1 = (baseY + Math.imul(row, spacingY) - jitterY) | 0;
        const u1 = this.spawnUnit(1, spec.type, x1, y1);
        if (u1 >= 0) {
          this.uAngle[u1] = 512;
          this.uPrevAngle[u1] = 512;
          this.uTurretAngle[u1] = 512;
          this.uPrevTurretAngle[u1] = 512;
          ids1.push(u1);
        }
        idx++;
      }
    }

    // Issue Attack-Move commands right into enemy side
    this.applyCommand({ p: 0, type: CMD_ATTACK_MOVE, u: ids0, x: tileToFP(76), y: tileToFP(64), shift: 0 });
    this.applyCommand({ p: 1, type: CMD_ATTACK_MOVE, u: ids1, x: tileToFP(51), y: tileToFP(64), shift: 0 });
    this._recomputeSupply();
  }

  // Setup 500-unit narrow bridge crossing test
  setupBridgeTest(unitCount = 500) {
    this.ignoreSupplyCap = 1;
    this.enableFog = 0;
    this.fog[0].fill(FOG_VISIBLE);
    this.fog[1].fill(FOG_VISIBLE);

    const ids = [];
    const cols = 20;
    const rows = ((unitCount + cols - 1) / cols) | 0;
    const spacing = (14 * TILE_FP / 10) | 0;
    const startX = tileToFP(24);
    const startY = tileToFP(64) - ((Math.imul(rows - 1, spacing)) >> 1);

    for (let i = 0; i < unitCount; i++) {
      const col = i % cols;
      const row = (i / cols) | 0;
      const x = (startX + Math.imul(col, spacing)) | 0;
      const y = (startY + Math.imul(row, spacing)) | 0;
      // Mix of Troopers, Lancers, Pyros to test heterogeneous unit radii too!
      const utype = (i % 5 === 0) ? U_PYRO : (i % 3 === 0) ? U_LANCER : U_TROOPER;
      const u = this.spawnUnit(0, utype, x, y);
      if (u >= 0) ids.push(u);
    }

    // Single group Move command across the narrow bridge to East side (96, 64)
    this.applyCommand({ p: 0, type: CMD_MOVE, u: ids, x: tileToFP(96), y: tileToFP(64), shift: 0 });
    this._recomputeSupply();
    return ids;
  }

  // Spawn a unit at fixed-point (x, y)
  spawnUnit(team, type, x, y) {
    let slot = -1;
    for (let i = 0; i < MAX_UNITS; i++) {
      if (!this.uAlive[i]) { slot = i; break; }
    }
    if (slot < 0) return -1;

    const def = UNIT_DEFS[type];
    x = iclamp(x | 0, TILE_FP * 2, MAP_FP_W - TILE_FP * 2);
    y = iclamp(y | 0, TILE_FP * 2, MAP_FP_H - TILE_FP * 2);

    this.uAlive[slot] = 1;
    this.uTeam[slot] = team | 0;
    this.uType[slot] = type | 0;
    this.uX[slot] = x;
    this.uY[slot] = y;
    this.uPrevX[slot] = x;
    this.uPrevY[slot] = y;
    const initAng = team === 0 ? 128 : 640;
    this.uAngle[slot] = initAng;
    this.uPrevAngle[slot] = initAng;
    this.uTurretAngle[slot] = initAng;
    this.uPrevTurretAngle[slot] = initAng;
    this.uHp[slot] = def.maxHp | 0;
    this.uCooldown[slot] = 0;
    this.uAttackFlash[slot] = 0;
    this.uTargetId[slot] = -1;
    this.uCarryType[slot] = 0;
    this.uCarryAmt[slot] = 0;
    this.uHarvestState[slot] = HARV_TO_RES;
    this.uHarvestTimer[slot] = 0;
    this.uMoveOrderId[slot] = 0;
    this.uLastArrivedOrderId[slot] = 0;
    this.uArrivalRadius[slot] = TILE_FP;
    this.uStuckTicks[slot] = 0;
    this.uIsMoving[slot] = 0;
    this.uOrderCount[slot] = 0;
    this.uPatrolOx[slot] = x;
    this.uPatrolOy[slot] = y;

    this.unitCount++;
    if (slot >= this.unitHighWater) this.unitHighWater = slot + 1;
    this.supplyUsed[team] += def.supply;
    return slot;
  }

  // Spawn a building at top-left tile (tx, ty)
  spawnBuilding(team, type, tx, ty, instant = false) {
    let slot = -1;
    for (let i = 0; i < MAX_BUILDINGS; i++) {
      if (!this.bAlive[i]) { slot = i; break; }
    }
    if (slot < 0) return -1;

    const def = BUILDING_DEFS[type];
    const sz = def.size;

    // Find geyser if refinery
    let geyserId = -1;
    if (def.needsGeyser) {
      geyserId = this._findGeyserUnderFootprint(tx, ty, sz);
      if (geyserId < 0) return -1;
    }

    this.bAlive[slot] = 1;
    this.bTeam[slot] = team | 0;
    this.bType[slot] = type | 0;
    this.bTileX[slot] = tx | 0;
    this.bTileY[slot] = ty | 0;
    const cx = ((tx << TILE_FP_SHIFT) + ((sz * TILE_FP) >> 1)) | 0;
    const cy = ((ty << TILE_FP_SHIFT) + ((sz * TILE_FP) >> 1)) | 0;
    this.bX[slot] = cx;
    this.bY[slot] = cy;
    this.bBuilt[slot] = instant ? 1 : 0;
    this.bBuildProg[slot] = instant ? def.buildTicks : 0;
    this.bHp[slot] = instant ? def.maxHp : imax(1, (def.maxHp / 10) | 0);
    this.bCooldown[slot] = 0;
    this.bAngle[slot] = team === 0 ? 128 : 640;
    this.bRallyX[slot] = iclamp(cx + (team === 0 ? sz * TILE_FP : -sz * TILE_FP), TILE_FP * 3, MAP_FP_W - TILE_FP * 3);
    this.bRallyY[slot] = iclamp(cy + (team === 0 ? sz * TILE_FP : -sz * TILE_FP), TILE_FP * 3, MAP_FP_H - TILE_FP * 3);
    this.bRallyTarget[slot] = -1;
    this.bGeyserId[slot] = geyserId;
    this.bQueueCount[slot] = 0;
    this.bQueueProg[slot] = 0;

    if (geyserId >= 0) {
      this.rRefineryId[geyserId] = slot;
    }

    // Mark footprint unwalkable
    for (let dy = 0; dy < sz; dy++) {
      for (let dx = 0; dx < sz; dx++) {
        const idx = (ty + dy) * MAP_W + (tx + dx);
        if (idx >= 0 && idx < MAP_TILES) {
          this.walkable[idx] = 0;
          this.buildingAtTile[idx] = slot;
        }
      }
    }
    this.terrainVersion++;
    this.buildingCount++;
    if (slot >= this.buildingHighWater) this.buildingHighWater = slot + 1;
    if (instant) {
      this._recomputeSupply();
    }
    return slot;
  }

  _findGeyserUnderFootprint(tx, ty, sz) {
    for (let r = 0; r < this.resourceCount; r++) {
      if (!this.rAlive[r] || this.rType[r] !== RES_FLUX) continue;
      if (this.rRefineryId[r] >= 0) continue;
      const rx = this.rTileX[r];
      const ry = this.rTileY[r];
      if (rx >= tx - 1 && rx <= tx + sz && ry >= ty - 1 && ry <= ty + sz) {
        return r;
      }
    }
    return -1;
  }

  canPlaceBuilding(team, type, tx, ty) {
    const def = BUILDING_DEFS[type];
    if (!def) return false;
    const sz = def.size;
    if (tx < 2 || ty < 2 || tx + sz > MAP_W - 2 || ty + sz > MAP_H - 2) return false;

    // Check prerequisite building
    if (def.prereq >= 0 && !this.hasCompletedBuilding(team, def.prereq)) return false;

    // If refinery, must sit on an available Flux geyser
    if (def.needsGeyser) {
      const g = this._findGeyserUnderFootprint(tx, ty, sz);
      if (g < 0) return false;
      // Snap check: check tiles walkable (except geyser itself)
      for (let dy = 0; dy < sz; dy++) {
        for (let dx = 0; dx < sz; dx++) {
          const idx = (ty + dy) * MAP_W + (tx + dx);
          if (!this.walkable[idx]) return false;
        }
      }
      return true;
    }

    // All tiles must be walkable, flat same elevation (not bridge/water), and not overlapping resources
    const baseElev = this.map.elevation[ty * MAP_W + tx];
    for (let dy = 0; dy < sz; dy++) {
      for (let dx = 0; dx < sz; dx++) {
        const idx = (ty + dy) * MAP_W + (tx + dx);
        if (!this.walkable[idx]) return false;
        if (this.map.terrain[idx] === TERRAIN_BRIDGE || this.map.terrain[idx] === TERRAIN_WATER) return false;
        if (this.map.elevation[idx] !== baseElev) return false;
      }
    }

    // Don't block crystal patches or geysers directly
    const pad = type === B_NEXUS ? 2 : 1;
    for (let r = 0; r < this.resourceCount; r++) {
      if (!this.rAlive[r]) continue;
      const rx = this.rTileX[r];
      const ry = this.rTileY[r];
      if (rx >= tx - pad && rx < tx + sz + pad && ry >= ty - pad && ry < ty + sz + pad) {
        return false;
      }
    }

    return true;
  }

  hasCompletedBuilding(team, bType) {
    for (let b = 0; b < this.buildingHighWater; b++) {
      if (this.bAlive[b] && this.bTeam[b] === team && this.bType[b] === bType && this.bBuilt[b]) {
        return true;
      }
    }
    return false;
  }

  _recomputeSupply() {
    this.supplyUsed[0] = 0;
    this.supplyUsed[1] = 0;
    this.supplyCap[0] = 0;
    this.supplyCap[1] = 0;
    for (let u = 0; u < this.unitHighWater; u++) {
      if (!this.uAlive[u]) continue;
      this.supplyUsed[this.uTeam[u]] += UNIT_DEFS[this.uType[u]].supply;
    }
    for (let b = 0; b < this.buildingHighWater; b++) {
      if (!this.bAlive[b] || !this.bBuilt[b]) continue;
      const t = this.bTeam[b];
      this.supplyCap[t] = imin(MAX_SUPPLY, this.supplyCap[t] + BUILDING_DEFS[this.bType[b]].supplyProvided);
    }
  }

  // --- Command Execution (shared identically by Human, AI, and Replay!) ---
  applyCommand(cmd) {
    if (!cmd) return;
    const team = cmd.p | 0;
    const type = cmd.type | 0;
    const shift = cmd.shift ? 1 : 0;

    if (type === CMD_MOVE || type === CMD_ATTACK_MOVE || type === CMD_PATROL) {
      const units = cmd.u;
      if (!units || units.length === 0) return;
      const gx = iclamp(cmd.x | 0, TILE_FP * 2, MAP_FP_W - TILE_FP * 2);
      const gy = iclamp(cmd.y | 0, TILE_FP * 2, MAP_FP_H - TILE_FP * 2);

      // Count valid owned units in order to compute crowd arrival radius
      let validCount = 0;
      for (let i = 0; i < units.length; i++) {
        const u = units[i] | 0;
        if (u >= 0 && u < MAX_UNITS && this.uAlive[u] && this.uTeam[u] === team) validCount++;
      }
      if (validCount === 0) return;

      const orderId = this.nextOrderId++;
      // Crowd packing radius proportional to sqrt(N): comfortable 18px-per-unit circle radius
      const arrivalRadius = imax(
        (TILE_FP * 3) >> 2,
        imin(15 * TILE_FP, Math.imul(18 * FP_ONE, isqrt32(validCount)))
      );
      const ordType = type === CMD_MOVE ? ORD_MOVE : type === CMD_ATTACK_MOVE ? ORD_ATTACK_MOVE : ORD_PATROL;

      for (let i = 0; i < units.length; i++) {
        const u = units[i] | 0;
        if (u < 0 || u >= MAX_UNITS || !this.uAlive[u] || this.uTeam[u] !== team) continue;
        this._pushOrder(u, ordType, gx, gy, orderId, shift, arrivalRadius);
      }
      return;
    }

    if (type === CMD_ATTACK_TARGET) {
      const units = cmd.u;
      const tid = cmd.target | 0;
      if (!units) return;
      for (let i = 0; i < units.length; i++) {
        const u = units[i] | 0;
        if (u < 0 || u >= MAX_UNITS || !this.uAlive[u] || this.uTeam[u] !== team) continue;
        this._pushOrder(u, ORD_ATTACK_TARGET, 0, 0, tid, shift, TILE_FP);
      }
      return;
    }

    if (type === CMD_HOLD) {
      const units = cmd.u;
      if (!units) return;
      for (let i = 0; i < units.length; i++) {
        const u = units[i] | 0;
        if (u < 0 || u >= MAX_UNITS || !this.uAlive[u] || this.uTeam[u] !== team) continue;
        this._pushOrder(u, ORD_HOLD, this.uX[u], this.uY[u], 0, shift, TILE_FP);
      }
      return;
    }

    if (type === CMD_STOP) {
      const units = cmd.u;
      if (!units) return;
      for (let i = 0; i < units.length; i++) {
        const u = units[i] | 0;
        if (u < 0 || u >= MAX_UNITS || !this.uAlive[u] || this.uTeam[u] !== team) continue;
        this.uOrderCount[u] = 0;
        this.uTargetId[u] = -1;
        this.uIsMoving[u] = 0;
      }
      return;
    }

    if (type === CMD_HARVEST) {
      const units = cmd.u;
      const target = cmd.target | 0;
      if (!units) return;
      for (let i = 0; i < units.length; i++) {
        const u = units[i] | 0;
        if (u < 0 || u >= MAX_UNITS || !this.uAlive[u] || this.uTeam[u] !== team) continue;
        if (!UNIT_DEFS[this.uType[u]].isWorker) continue;
        this._pushOrder(u, ORD_HARVEST, 0, 0, target, shift, TILE_FP);
        if (!shift) {
          this.uHarvestState[u] = this.uCarryAmt[u] > 0 ? HARV_RETURNING : HARV_TO_RES;
        }
      }
      return;
    }

    if (type === CMD_BUILD) {
      const units = cmd.u;
      const bType = cmd.bType | 0;
      const tx = cmd.tx | 0;
      const ty = cmd.ty | 0;
      if (!units || units.length === 0) return;
      // Pick closest valid worker from selection
      const gx = tileToFP(tx + (BUILDING_DEFS[bType].size >> 1));
      const gy = tileToFP(ty + (BUILDING_DEFS[bType].size >> 1));
      let bestU = -1;
      let bestD = 0x7fffffff;
      for (let i = 0; i < units.length; i++) {
        const u = units[i] | 0;
        if (u < 0 || u >= MAX_UNITS || !this.uAlive[u] || this.uTeam[u] !== team) continue;
        if (!UNIT_DEFS[this.uType[u]].isWorker) continue;
        const d = ihypot(this.uX[u] - gx, this.uY[u] - gy);
        if (d < bestD) { bestD = d; bestU = u; }
      }
      if (bestU < 0) return;
      // Encode (tx, ty) in orderX/orderY and bType in arg
      this._pushOrder(bestU, ORD_BUILD, tx, ty, bType, shift, TILE_FP);
      return;
    }

    if (type === CMD_TRAIN) {
      const buildings = cmd.b;
      const uType = cmd.uType | 0;
      const uDef = UNIT_DEFS[uType];
      if (!buildings || !uDef) return;

      // Pick the building among selected that can train uType with the shortest queue (SC2 smart prod!)
      let bestB = -1;
      let bestQ = MAX_PROD_QUEUE;
      for (let i = 0; i < buildings.length; i++) {
        const b = buildings[i] | 0;
        if (b < 0 || b >= MAX_BUILDINGS || !this.bAlive[b] || this.bTeam[b] !== team || !this.bBuilt[b]) continue;
        if (this.bType[b] !== uDef.trainedAt) continue;
        const qc = this.bQueueCount[b];
        if (qc < bestQ) { bestQ = qc; bestB = b; }
      }
      if (bestB < 0 || bestQ >= MAX_PROD_QUEUE) return;
      if (this.minerals[team] < uDef.costM || this.gas[team] < uDef.costG) return;

      this.minerals[team] -= uDef.costM;
      this.gas[team] -= uDef.costG;
      this.bQueueType[bestB * MAX_PROD_QUEUE + bestQ] = uType;
      this.bQueueCount[bestB] = bestQ + 1;
      return;
    }

    if (type === CMD_CANCEL_TRAIN) {
      const b = cmd.bId | 0;
      const slot = cmd.slot | 0;
      if (b < 0 || b >= MAX_BUILDINGS || !this.bAlive[b] || this.bTeam[b] !== team) return;
      const qc = this.bQueueCount[b];
      if (slot < 0 || slot >= qc) return;
      const base = b * MAX_PROD_QUEUE;
      const uType = this.bQueueType[base + slot];
      const uDef = UNIT_DEFS[uType];
      this.minerals[team] += uDef.costM;
      this.gas[team] += uDef.costG;
      for (let k = slot; k < qc - 1; k++) {
        this.bQueueType[base + k] = this.bQueueType[base + k + 1];
      }
      this.bQueueCount[b] = qc - 1;
      if (slot === 0) this.bQueueProg[b] = 0;
      return;
    }

    if (type === CMD_RALLY) {
      const buildings = cmd.b;
      if (!buildings) return;
      const rx = iclamp(cmd.x | 0, TILE_FP * 2, MAP_FP_W - TILE_FP * 2);
      const ry = iclamp(cmd.y | 0, TILE_FP * 2, MAP_FP_H - TILE_FP * 2);
      const target = cmd.target !== undefined ? (cmd.target | 0) : -1;
      for (let i = 0; i < buildings.length; i++) {
        const b = buildings[i] | 0;
        if (b < 0 || b >= MAX_BUILDINGS || !this.bAlive[b] || this.bTeam[b] !== team) continue;
        this.bRallyX[b] = rx;
        this.bRallyY[b] = ry;
        this.bRallyTarget[b] = target;
      }
      return;
    }
  }

  _setSingleOrder(u, oType, ox, oy, arg) {
    const base = u * MAX_ORDERS;
    this.uOrderCount[u] = 1;
    this.uOrderType[base] = oType;
    this.uOrderX[base] = ox | 0;
    this.uOrderY[base] = oy | 0;
    this.uOrderArg[base] = arg | 0;
  }

  _pushOrder(u, oType, ox, oy, arg, shift, arrivalRadius) {
    const base = u * MAX_ORDERS;
    if (!shift || this.uOrderCount[u] === 0) {
      this.uOrderCount[u] = 1;
      this.uOrderType[base] = oType;
      this.uOrderX[base] = ox | 0;
      this.uOrderY[base] = oy | 0;
      this.uOrderArg[base] = arg | 0;
      this.uTargetId[u] = -1;
      this.uStuckTicks[u] = 0;
      if (oType === ORD_MOVE || oType === ORD_ATTACK_MOVE || oType === ORD_PATROL) {
        this.uMoveOrderId[u] = arg | 0;
        this.uArrivalRadius[u] = arrivalRadius | 0;
      }
      if (oType === ORD_PATROL) {
        this.uPatrolOx[u] = this.uX[u];
        this.uPatrolOy[u] = this.uY[u];
      }
    } else {
      let c = this.uOrderCount[u];
      if (c >= MAX_ORDERS) c = MAX_ORDERS - 1;
      this.uOrderType[base + c] = oType;
      this.uOrderX[base + c] = ox | 0;
      this.uOrderY[base + c] = oy | 0;
      this.uOrderArg[base + c] = arg | 0;
      if (c < MAX_ORDERS) this.uOrderCount[u] = c + 1;
      if (oType === ORD_MOVE || oType === ORD_ATTACK_MOVE) {
        this.uArrivalRadius[u] = arrivalRadius | 0;
      }
    }
  }

  _popOrder(u) {
    const c = this.uOrderCount[u];
    if (c <= 0) return;
    const base = u * MAX_ORDERS;
    if (c === 1) {
      this.uOrderCount[u] = 0;
      this.uIsMoving[u] = 0;
      return;
    }
    for (let k = 0; k < c - 1; k++) {
      this.uOrderType[base + k] = this.uOrderType[base + k + 1];
      this.uOrderX[base + k] = this.uOrderX[base + k + 1];
      this.uOrderY[base + k] = this.uOrderY[base + k + 1];
      this.uOrderArg[base + k] = this.uOrderArg[base + k + 1];
    }
    this.uOrderCount[u] = c - 1;
    this.uTargetId[u] = -1;
    this.uStuckTicks[u] = 0;
    const nextType = this.uOrderType[base];
    if (nextType === ORD_MOVE || nextType === ORD_ATTACK_MOVE) {
      this.uMoveOrderId[u] = this.uOrderArg[base];
    } else if (nextType === ORD_PATROL) {
      this.uPatrolOx[u] = this.uX[u];
      this.uPatrolOy[u] = this.uY[u];
    }
  }

  // --- Main Fixed 20Hz Simulation Step ---
  step() {
    this.tick = (this.tick + 1) | 0;
    if (this.collectEvents) this.events.length = 0;

    // 1. Save previous positions/angles for render interpolation
    const uhw = this.unitHighWater;
    for (let u = 0; u < uhw; u++) {
      if (!this.uAlive[u]) continue;
      this.uPrevX[u] = this.uX[u];
      this.uPrevY[u] = this.uY[u];
      this.uPrevAngle[u] = this.uAngle[u];
      this.uPrevTurretAngle[u] = this.uTurretAngle[u];
      if (this.uCooldown[u] > 0) this.uCooldown[u]--;
      if (this.uAttackFlash[u] > 0) this.uAttackFlash[u]--;
    }

    // 2. Rebuild spatial hash grids (fine 1-tile grid + coarse per-team 4-tile grid)
    this._rebuildSpatialGrids();

    // 3. Update Fog of War (every 2 ticks -> 10Hz, deterministic!)
    if (this.enableFog && ((this.tick & 1) === 0 || this.tick === 1)) {
      this._updateFog();
    }

    // 4. Update Buildings (production queues + turret attacks)
    this._stepBuildings();

    // 5. Update Units (orders, harvesting, building, combat, flow-field steering)
    this._stepUnits();

    // 6. Rebuild fine spatial grid & run 2-pass PBD collision separation + wall clamping
    this._rebuildFineGrid();
    this._resolveCollisions(0);
    this._rebuildFineGrid();
    this._resolveCollisions(1);

    // 7. Update Projectiles & apply splash/direct hits
    this._stepProjectiles();

    // 8. Check victory condition (every 20 ticks, skip in bridge_test/stress_arena without buildings)
    if ((this.tick % 20) === 0 && this.winner < 0 && this.mapId === 'skirmish') {
      this._checkVictory();
    }
  }

  _rebuildSpatialGrids() {
    this._cellHead.fill(-1);
    this._tileDensity.fill(0);
    this._teamCellHead0.fill(-1);
    this._teamCellHead1.fill(-1);

    const uhw = this.unitHighWater;
    const uAlive = this.uAlive;
    const uX = this.uX;
    const uY = this.uY;
    const uTeam = this.uTeam;
    const td = this._tileDensity;

    for (let u = 0; u < uhw; u++) {
      if (!uAlive[u]) continue;
      const tx = iclamp(uX[u] >> TILE_FP_SHIFT, 0, MAP_W - 1);
      const ty = iclamp(uY[u] >> TILE_FP_SHIFT, 0, MAP_H - 1);
      const ci = (ty * MAP_W + tx) | 0;
      this._cellNext[u] = this._cellHead[ci];
      this._cellHead[ci] = u;
      if (td[ci] < 255) td[ci]++;

      const cci = ((ty >> COARSE_SHIFT) * COARSE_W + (tx >> COARSE_SHIFT)) | 0;
      if (uTeam[u] === 0) {
        this._teamCellNext[u] = this._teamCellHead0[cci];
        this._teamCellHead0[cci] = u;
      } else {
        this._teamCellNext[u] = this._teamCellHead1[cci];
        this._teamCellHead1[cci] = u;
      }
    }
  }

  _rebuildFineGrid() {
    this._cellHead.fill(-1);
    const uhw = this.unitHighWater;
    const uAlive = this.uAlive;
    const uX = this.uX;
    const uY = this.uY;
    for (let u = 0; u < uhw; u++) {
      if (!uAlive[u]) continue;
      const tx = iclamp(uX[u] >> TILE_FP_SHIFT, 0, MAP_W - 1);
      const ty = iclamp(uY[u] >> TILE_FP_SHIFT, 0, MAP_H - 1);
      const ci = (ty * MAP_W + tx) | 0;
      this._cellNext[u] = this._cellHead[ci];
      this._cellHead[ci] = u;
    }
  }

  _updateFog() {
    const elev = this.map.elevation;
    for (let team = 0; team < 2; team++) {
      const fog = this.fog[team];
      const rev = this.revealTimer[team];

      // Demote VISIBLE -> EXPLORED; keep active temporary fire-reveals visible
      for (let i = 0; i < MAP_TILES; i++) {
        if (fog[i] === FOG_VISIBLE) fog[i] = FOG_EXPLORED;
        if (rev[i] > 0) {
          rev[i] = (rev[i] - 2) > 0 ? (rev[i] - 2) : 0;
          if (rev[i] > 0) fog[i] = FOG_VISIBLE;
        }
      }

      // Stamp units (deduplicated per tile+radius via _visionStamp)
      const stampBase = (this._visionStampId += 16);
      const stamp = this._visionStamp;
      const uhw = this.unitHighWater;
      for (let u = 0; u < uhw; u++) {
        if (!this.uAlive[u] || this.uTeam[u] !== team) continue;
        const tx = iclamp(this.uX[u] >> TILE_FP_SHIFT, 0, MAP_W - 1);
        const ty = iclamp(this.uY[u] >> TILE_FP_SHIFT, 0, MAP_H - 1);
        const ti = ty * MAP_W + tx;
        const obsElev = elev[ti];
        const vr = imin(14, UNIT_DEFS[this.uType[u]].visionTiles + (obsElev >= 2 ? 1 : 0));
        const mark = stampBase + vr;
        if (stamp[ti] >= mark) continue;
        stamp[ti] = mark;

        const offs = VISION_OFFSETS[vr];
        for (let k = 0; k < offs.length; k += 2) {
          const nx = tx + offs[k];
          const ny = ty + offs[k + 1];
          if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
          const ni = ny * MAP_W + nx;
          // High-ground vision rule: low-ground observer cannot see higher elevation tiles!
          if (elev[ni] <= obsElev) {
            fog[ni] = FOG_VISIBLE;
          }
        }
      }

      // Stamp buildings
      const bhw = this.buildingHighWater;
      for (let b = 0; b < bhw; b++) {
        if (!this.bAlive[b] || this.bTeam[b] !== team) continue;
        const def = BUILDING_DEFS[this.bType[b]];
        const tx = iclamp(this.bX[b] >> TILE_FP_SHIFT, 0, MAP_W - 1);
        const ty = iclamp(this.bY[b] >> TILE_FP_SHIFT, 0, MAP_H - 1);
        const ti = ty * MAP_W + tx;
        const obsElev = elev[ti];
        const vr = imin(14, (this.bBuilt[b] ? def.visionTiles : 6) + (obsElev >= 2 ? 1 : 0));
        const offs = VISION_OFFSETS[vr];
        for (let k = 0; k < offs.length; k += 2) {
          const nx = tx + offs[k];
          const ny = ty + offs[k + 1];
          if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
          const ni = ny * MAP_W + nx;
          if (elev[ni] <= obsElev) {
            fog[ni] = FOG_VISIBLE;
          }
        }
      }
    }
  }

  isTileVisibleTo(team, tx, ty) {
    if (!this.enableFog) return true;
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return false;
    return this.fog[team][ty * MAP_W + tx] === FOG_VISIBLE;
  }

  isUnitVisibleTo(team, u) {
    if (!this.uAlive[u]) return false;
    if (this.uTeam[u] === team || !this.enableFog) return true;
    const tx = iclamp(this.uX[u] >> TILE_FP_SHIFT, 0, MAP_W - 1);
    const ty = iclamp(this.uY[u] >> TILE_FP_SHIFT, 0, MAP_H - 1);
    return this.fog[team][ty * MAP_W + tx] === FOG_VISIBLE;
  }

  _stepBuildings() {
    const bhw = this.buildingHighWater;
    for (let b = 0; b < bhw; b++) {
      if (!this.bAlive[b]) continue;
      if (!this.bBuilt[b]) continue;

      const team = this.bTeam[b];
      const bType = this.bType[b];
      const def = BUILDING_DEFS[bType];

      // Production queue processing
      const qc = this.bQueueCount[b];
      if (qc > 0) {
        const base = b * MAX_PROD_QUEUE;
        const uType = this.bQueueType[base];
        const uDef = UNIT_DEFS[uType];
        // Wait if supply capped (unless ignoreSupplyCap)
        if (this.ignoreSupplyCap || (this.supplyUsed[team] + uDef.supply <= this.supplyCap[team])) {
          this.bQueueProg[b]++;
          if (this.bQueueProg[b] >= uDef.buildTicks) {
            // Find walkable spawn tile adjacent to building footprint
            const sp = this._findBuildingSpawnPoint(b);
            if (sp) {
              const nu = this.spawnUnit(team, uType, sp.x, sp.y);
              if (nu >= 0) {
                this.bQueueProg[b] = 0;
                for (let k = 0; k < qc - 1; k++) {
                  this.bQueueType[base + k] = this.bQueueType[base + k + 1];
                }
                this.bQueueCount[b] = qc - 1;
                if (this.collectEvents) {
                  this.events.push({ type: 'train', x: sp.x, y: sp.y, team, uType });
                }
                // Apply rally order!
                const rTarget = this.bRallyTarget[b];
                if (uDef.isWorker && rTarget >= RES_ID_OFFSET) {
                  const resIdx = rTarget - RES_ID_OFFSET;
                  if (resIdx >= 0 && resIdx < this.resourceCount && this.rAlive[resIdx]) {
                    this._setSingleOrder(nu, ORD_HARVEST, this.rX[resIdx], this.rY[resIdx], rTarget);
                  }
                } else if (uDef.isWorker && rTarget >= BLD_ID_OFFSET && rTarget < RES_ID_OFFSET) {
                  const rb = rTarget - BLD_ID_OFFSET;
                  if (rb >= 0 && rb < MAX_BUILDINGS && this.bAlive[rb] && this.bType[rb] === B_REFINERY) {
                    this._setSingleOrder(nu, ORD_HARVEST, this.bX[rb], this.bY[rb], rTarget);
                  }
                } else if (this.bRallyX[b] !== 0 || this.bRallyY[b] !== 0) {
                  const ord = uDef.isWorker ? ORD_MOVE : ORD_ATTACK_MOVE;
                  const oid = this.nextOrderId++;
                  this._pushOrder(nu, ord, this.bRallyX[b], this.bRallyY[b], oid, 0, TILE_FP * 2);
                }
              }
            }
          }
        }
      }

      // Turret defense firing
      if (def.dmg > 0) {
        if (this.bCooldown[b] > 0) {
          this.bCooldown[b]--;
        } else {
          const enemyU = this._findNearestEnemyUnit(team, this.bX[b], this.bY[b], def.range, 0);
          if (enemyU >= 0) {
            const dx = this.uX[enemyU] - this.bX[b];
            const dy = this.uY[enemyU] - this.bY[b];
            this.bAngle[b] = iatan2(dy, dx);
            this.bCooldown[b] = def.reloadTicks;
            const elev = this.map.elevation[this.bTileY[b] * MAP_W + this.bTileX[b]];
            this._spawnProjectile(
              team, PROJ_TURRET, this.bX[b], this.bY[b],
              this.uX[enemyU], this.uY[enemyU], enemyU,
              7600, def.dmg, def.bonusTag, def.bonusDmg, 0, elev
            );
            this._stampFireReveal(1 - team, this.bX[b], this.bY[b]);
            if (this.collectEvents) {
              this.events.push({ type: 'fire', x: this.bX[b], y: this.bY[b], style: PROJ_TURRET, team });
            }
          }
        }
      }
    }
  }

  _findBuildingSpawnPoint(b) {
    const tx = this.bTileX[b];
    const ty = this.bTileY[b];
    const sz = BUILDING_DEFS[this.bType[b]].size;
    const rx = this.bRallyX[b];
    const ry = this.bRallyY[b];

    let bestX = -1;
    let bestY = -1;
    let bestD = 0x7fffffff;

    for (let y = ty - 1; y <= ty + sz; y++) {
      for (let x = tx - 1; x <= tx + sz; x++) {
        if (x >= tx && x < tx + sz && y >= ty && y < ty + sz) continue;
        if (x < 1 || y < 1 || x >= MAP_W - 1 || y >= MAP_H - 1) continue;
        if (!this.walkable[y * MAP_W + x]) continue;
        const px = tileToFP(x);
        const py = tileToFP(y);
        const d = ihypot(px - rx, py - ry);
        if (d < bestD) {
          bestD = d;
          bestX = px;
          bestY = py;
        }
      }
    }
    if (bestX < 0) return null;
    return { x: bestX, y: bestY };
  }

  _stepUnits() {
    const uhw = this.unitHighWater;
    for (let u = 0; u < uhw; u++) {
      if (!this.uAlive[u]) continue;

      const team = this.uTeam[u];
      const uType = this.uType[u];
      const def = UNIT_DEFS[uType];
      const base = u * MAX_ORDERS;
      const oCount = this.uOrderCount[u];
      const oType = oCount > 0 ? this.uOrderType[base] : ORD_NONE;

      this.uIsMoving[u] = 0;

      // Handle Worker Build order
      if (oType === ORD_BUILD) {
        this._stepWorkerBuild(u, base, def);
        continue;
      }

      // Handle Worker Harvest order
      if (oType === ORD_HARVEST) {
        this._stepWorkerHarvest(u, base, def);
        continue;
      }

      // Handle Pure Move order (ignore combat, strictly move to destination)
      if (oType === ORD_MOVE) {
        const gx = this.uOrderX[base];
        const gy = this.uOrderY[base];
        const orderId = this.uOrderArg[base];
        if (this._moveUnitToward(u, gx, gy, def.speed, orderId, true)) {
          this.uLastArrivedOrderId[u] = orderId;
          this._popOrder(u);
        }
        continue;
      }

      // Handle Hold Position: never move, attack enemies in weapon range
      if (oType === ORD_HOLD) {
        const tid = this._acquireOrValidateTarget(u, def, def.range);
        if (tid >= 0) {
          this._tryAttackTarget(u, def, tid);
        }
        continue;
      }

      // Handle Explicit Attack Target order
      if (oType === ORD_ATTACK_TARGET) {
        const tid = this.uOrderArg[base];
        if (!this._isValidEnemyTarget(team, tid, false)) {
          this._popOrder(u);
          continue;
        }
        const pos = this._getTargetPos(tid);
        const targetRad = this._getTargetRadius(tid);
        const dist = ihypot(pos.x - this.uX[u], pos.y - this.uY[u]);
        const effRange = (def.range + targetRad) | 0;

        if (dist <= effRange && dist >= def.minRange) {
          this._tryAttackTarget(u, def, tid);
        } else if (dist < def.minRange) {
          // Artillery back away slightly if target inside minRange
          const awayX = iclamp(this.uX[u] - (pos.x - this.uX[u]), TILE_FP * 2, MAP_FP_W - TILE_FP * 2);
          const awayY = iclamp(this.uY[u] - (pos.y - this.uY[u]), TILE_FP * 2, MAP_FP_H - TILE_FP * 2);
          this._moveUnitToward(u, awayX, awayY, def.speed, 0, false);
        } else {
          this._moveUnitToward(u, pos.x, pos.y, def.speed, 0, false);
        }
        continue;
      }

      // Handle Attack-Move, Patrol, or Idle auto-acquire!
      const isPatrol = oType === ORD_PATROL;
      const isAttackMove = oType === ORD_ATTACK_MOVE;
      const acquireR = def.isWorker ? (4 * TILE_FP) : def.acquireRange;

      // Workers only self-defend when idle if enemy is very close; combat units acquire freely
      let tid = -1;
      if (!def.isWorker || oType === ORD_ATTACK_MOVE || oType === ORD_PATROL) {
        tid = this._acquireOrValidateTarget(u, def, acquireR);
      }

      if (tid >= 0) {
        const pos = this._getTargetPos(tid);
        const targetRad = this._getTargetRadius(tid);
        const dist = ihypot(pos.x - this.uX[u], pos.y - this.uY[u]);
        const effRange = (def.range + targetRad) | 0;

        if (dist <= effRange && dist >= def.minRange) {
          this._tryAttackTarget(u, def, tid);
        } else if (dist < def.minRange) {
          // Inside min-range: find another enemy in valid band, or kite back
          const alt = this._findNearestEnemyUnit(team, this.uX[u], this.uY[u], def.range, def.minRange);
          if (alt >= 0) {
            this.uTargetId[u] = alt;
            this._tryAttackTarget(u, def, alt);
          } else {
            const dx = this.uX[u] - pos.x;
            const dy = this.uY[u] - pos.y;
            const d = ihypot(dx, dy) || 1;
            const kx = iclamp(this.uX[u] + ((Math.imul(dx, TILE_FP * 2) / d) | 0), TILE_FP * 2, MAP_FP_W - TILE_FP * 2);
            const ky = iclamp(this.uY[u] + ((Math.imul(dy, TILE_FP * 2) / d) | 0), TILE_FP * 2, MAP_FP_H - TILE_FP * 2);
            this._moveUnitToward(u, kx, ky, def.speed, 0, false);
          }
        } else {
          // Chase enemy
          this._moveUnitToward(u, pos.x, pos.y, def.speed, 0, false);
        }
        continue;
      }

      // No enemy in acquire range: execute Attack-Move or Patrol movement
      if (isAttackMove) {
        const gx = this.uOrderX[base];
        const gy = this.uOrderY[base];
        const orderId = this.uOrderArg[base];
        if (this._moveUnitToward(u, gx, gy, def.speed, orderId, true)) {
          this.uLastArrivedOrderId[u] = orderId;
          this._popOrder(u);
        }
      } else if (isPatrol) {
        const gx = this.uOrderX[base];
        const gy = this.uOrderY[base];
        const orderId = this.uOrderArg[base];
        if (this._moveUnitToward(u, gx, gy, def.speed, orderId, false)) {
          // Swap patrol endpoints and keep patrolling!
          const ox = this.uPatrolOx[u];
          const oy = this.uPatrolOy[u];
          this.uPatrolOx[u] = gx;
          this.uPatrolOy[u] = gy;
          this.uOrderX[base] = ox;
          this.uOrderY[base] = oy;
        }
      }
    }
  }

  _stepWorkerBuild(u, base, def) {
    const team = this.uTeam[u];
    const tx = this.uOrderX[base];
    const ty = this.uOrderY[base];
    const bType = this.uOrderArg[base];
    const bDef = BUILDING_DEFS[bType];
    if (!bDef) { this._popOrder(u); return; }

    const cx = ((tx << TILE_FP_SHIFT) + ((bDef.size * TILE_FP) >> 1)) | 0;
    const cy = ((ty << TILE_FP_SHIFT) + ((bDef.size * TILE_FP) >> 1)) | 0;
    const buildReach = (((bDef.size * TILE_FP) >> 1) + TILE_FP * 2) | 0;

    // Check if an unfinished building of this type already exists at (tx, ty)
    const existingB = this.buildingAtTile[ty * MAP_W + tx];
    if (existingB >= 0 && this.bAlive[existingB] && this.bTeam[existingB] === team && this.bType[existingB] === bType) {
      if (this.bBuilt[existingB]) {
        this._popOrder(u);
        return;
      }
      const dist = ihypot(cx - this.uX[u], cy - this.uY[u]);
      if (dist > buildReach) {
        this._moveUnitToward(u, cx, cy, def.speed, 0, false);
        return;
      }
      // Advance construction!
      this.bBuildProg[existingB]++;
      const targetHp = imax(1, ((Math.imul(bDef.maxHp, this.bBuildProg[existingB]) / bDef.buildTicks) | 0));
      if (this.bHp[existingB] < targetHp) this.bHp[existingB] = imin(bDef.maxHp, this.bHp[existingB] + 4);
      this.uAngle[u] = iatan2(cy - this.uY[u], cx - this.uX[u]);
      if (this.bBuildProg[existingB] >= bDef.buildTicks) {
        this.bBuilt[existingB] = 1;
        this.bHp[existingB] = bDef.maxHp;
        this._recomputeSupply();
        if (this.collectEvents) {
          this.events.push({ type: 'build', x: cx, y: cy, team, bType });
        }
        this._popOrder(u);
        // If refinery finished and worker has no more orders, immediately start harvesting gas!
        if (bType === B_REFINERY && this.uOrderCount[u] === 0) {
          this._setSingleOrder(u, ORD_HARVEST, cx, cy, BLD_ID_OFFSET + existingB);
          this.uHarvestState[u] = HARV_TO_RES;
        }
      }
      return;
    }

    // Walk to build site first
    const dist = ihypot(cx - this.uX[u], cy - this.uY[u]);
    if (dist > buildReach) {
      this._moveUnitToward(u, cx, cy, def.speed, 0, false);
      return;
    }

    // Try to start building
    if (this.minerals[team] < bDef.costM || this.gas[team] < bDef.costG || !this.canPlaceBuilding(team, bType, tx, ty)) {
      this._popOrder(u);
      return;
    }

    this.minerals[team] -= bDef.costM;
    this.gas[team] -= bDef.costG;
    const nb = this.spawnBuilding(team, bType, tx, ty, false);
    if (nb < 0) {
      this.minerals[team] += bDef.costM;
      this.gas[team] += bDef.costG;
      this._popOrder(u);
      return;
    }
    // Push worker outside footprint if overlapping
    const utx = fpToTile(this.uX[u]);
    const uty = fpToTile(this.uY[u]);
    if (utx >= tx && utx < tx + bDef.size && uty >= ty && uty < ty + bDef.size) {
      const sp = this._findBuildingSpawnPoint(nb);
      if (sp) { this.uX[u] = sp.x; this.uY[u] = sp.y; }
    }
  }

  _stepWorkerHarvest(u, base, def) {
    const team = this.uTeam[u];
    let target = this.uOrderArg[base];
    const hState = this.uHarvestState[u];

    if (hState === HARV_RETURNING) {
      const dropB = this._findNearestDropoff(team, this.uX[u], this.uY[u]);
      if (dropB < 0) return;
      const bx = this.bX[dropB];
      const by = this.bY[dropB];
      const dist = ihypot(bx - this.uX[u], by - this.uY[u]);
      if (dist <= (3 * TILE_FP + TILE_FP_HALF)) {
        if (this.uCarryAmt[u] > 0) {
          if (this.uCarryType[u] === RES_CRYSTAL) {
            this.minerals[team] += this.uCarryAmt[u];
          } else {
            this.gas[team] += this.uCarryAmt[u];
          }
          this.totalHarvested[team] += this.uCarryAmt[u];
          this.uCarryAmt[u] = 0;
        }
        this.uHarvestState[u] = HARV_TO_RES;
      } else {
        this._moveUnitToward(u, bx, by, def.speed, 0, false);
      }
      return;
    }

    // Validate resource or refinery target
    let rx = 0, ry = 0, isGas = false, resIdx = -1;
    if (target >= RES_ID_OFFSET) {
      resIdx = target - RES_ID_OFFSET;
      if (resIdx < 0 || resIdx >= this.resourceCount || !this.rAlive[resIdx] || this.rAmount[resIdx] <= 0) {
        // Auto-switch to nearest crystal!
        const nr = this._findNearestResource(team, this.uX[u], this.uY[u], RES_CRYSTAL);
        if (nr < 0) { this._popOrder(u); return; }
        resIdx = nr;
        target = RES_ID_OFFSET + nr;
        this.uOrderArg[base] = target;
      }
      if (this.rType[resIdx] === RES_FLUX) {
        // Must have own built refinery on this geyser
        const refB = this.rRefineryId[resIdx];
        if (refB < 0 || !this.bAlive[refB] || this.bTeam[refB] !== team || !this.bBuilt[refB]) {
          this._popOrder(u);
          return;
        }
        rx = this.bX[refB];
        ry = this.bY[refB];
        isGas = true;
      } else {
        rx = this.rX[resIdx];
        ry = this.rY[resIdx];
        isGas = false;
      }
    } else if (target >= BLD_ID_OFFSET) {
      const refB = target - BLD_ID_OFFSET;
      if (refB < 0 || refB >= MAX_BUILDINGS || !this.bAlive[refB] || this.bTeam[refB] !== team || this.bType[refB] !== B_REFINERY) {
        this._popOrder(u);
        return;
      }
      if (!this.bBuilt[refB]) return; // wait until finished
      resIdx = this.bGeyserId[refB];
      if (resIdx < 0 || !this.rAlive[resIdx] || this.rAmount[resIdx] <= 0) {
        this._popOrder(u);
        return;
      }
      rx = this.bX[refB];
      ry = this.bY[refB];
      isGas = true;
    } else {
      this._popOrder(u);
      return;
    }

    const reach = isGas ? (2 * TILE_FP + TILE_FP_HALF) : (TILE_FP + TILE_FP_HALF);
    const dist = ihypot(rx - this.uX[u], ry - this.uY[u]);

    if (hState === HARV_TO_RES) {
      if (dist <= reach) {
        this.uHarvestState[u] = HARV_MINING;
        this.uHarvestTimer[u] = isGas ? 18 : 20; // crisp 0.9-1.0s gather time
        this.uAngle[u] = iatan2(ry - this.uY[u], rx - this.uX[u]);
      } else {
        this._moveUnitToward(u, rx, ry, def.speed, 0, false);
      }
    } else if (hState === HARV_MINING) {
      if (dist > reach + TILE_FP) {
        this.uHarvestState[u] = HARV_TO_RES;
        return;
      }
      this.uHarvestTimer[u]--;
      if (this.uHarvestTimer[u] <= 0) {
        const take = imin(10, this.rAmount[resIdx]);
        this.rAmount[resIdx] -= take;
        if (this.rAmount[resIdx] <= 0) {
          this.rAmount[resIdx] = 0;
          if (!isGas) this.rAlive[resIdx] = 0;
        }
        this.uCarryType[u] = isGas ? RES_FLUX : RES_CRYSTAL;
        this.uCarryAmt[u] = take;
        this.uHarvestState[u] = HARV_RETURNING;
      }
    }
  }

  _findNearestDropoff(team, x, y) {
    let best = -1;
    let bestD = 0x7fffffff;
    for (let b = 0; b < this.buildingHighWater; b++) {
      if (!this.bAlive[b] || this.bTeam[b] !== team || !this.bBuilt[b]) continue;
      if (!BUILDING_DEFS[this.bType[b]].isDropoff) continue;
      const d = ihypot(this.bX[b] - x, this.bY[b] - y);
      if (d < bestD) { bestD = d; best = b; }
    }
    return best;
  }

  _findNearestResource(team, x, y, resType) {
    let best = -1;
    let bestD = 0x7fffffff;
    for (let r = 0; r < this.resourceCount; r++) {
      if (!this.rAlive[r] || this.rType[r] !== resType || this.rAmount[r] <= 0) continue;
      if (resType === RES_FLUX) {
        const refB = this.rRefineryId[r];
        if (refB < 0 || !this.bAlive[refB] || this.bTeam[refB] !== team || !this.bBuilt[refB]) continue;
      }
      const d = ihypot(this.rX[r] - x, this.rY[r] - y);
      if (d < bestD) { bestD = d; best = r; }
    }
    return best;
  }

  // --- Crowd-Safe Flow-Field Movement ---
  // Returns true if unit has arrived at destination.
  _moveUnitToward(u, gx, gy, speed, orderId, allowCrowdSettle) {
    const ux = this.uX[u];
    const uy = this.uY[u];
    const tx = iclamp(ux >> TILE_FP_SHIFT, 0, MAP_W - 1);
    const ty = iclamp(uy >> TILE_FP_SHIFT, 0, MAP_H - 1);
    const gtx = iclamp(gx >> TILE_FP_SHIFT, 0, MAP_W - 1);
    const gty = iclamp(gy >> TILE_FP_SHIFT, 0, MAP_H - 1);

    const dxGoal = gx - ux;
    const dyGoal = gy - uy;
    const distGoal = ihypot(dxGoal, dyGoal);

    // Direct close-range arrival (never stop on a bridge!)
    const onBridge = this.map.terrain[ty * MAP_W + tx] === TERRAIN_BRIDGE;
    if (!onBridge && distGoal <= (TILE_FP >> 1)) {
      return true;
    }

    // Lookup / compute flow field to goal tile
    const field = this.flowCache.getField(gtx, gty, this.walkable, this.terrainVersion, this.tick);
    let vx = 0;
    let vy = 0;

    if (field) {
      const idx = ty * MAP_W + tx;
      const fDist = field.dist[idx];

      // Crowd arrival check using PATH distance (guarantees units cross bridge completely before settling!)
      if (allowCrowdSettle && !onBridge && orderId > 0 && fDist < INF_COST) {
        const arrRadTiles = imax(1, this.uArrivalRadius[u] >> TILE_FP_SHIFT);
        const arrCost = (arrRadTiles * 10) | 0;
        if (fDist <= arrCost) {
          // Check if close to goal OR touching an already-settled teammate from same order
          if (distGoal <= (TILE_FP * 3) >> 1) {
            return true;
          }
          if (this._touchesSettledTeammate(u, orderId)) {
            return true;
          }
        }
      }

      if (fDist < INF_COST && fDist > 0) {
        // When very close to goal (within 2 tiles and clear), steer straight to exact sub-tile (gx, gy)
        if (fDist <= 14 && distGoal > 0) {
          vx = ((Math.imul(dxGoal, FP_ONE) / distGoal) | 0);
          vy = ((Math.imul(dyGoal, FP_ONE) / distGoal) | 0);
        } else {
          vx = field.vx[idx];
          vy = field.vy[idx];
        }
      } else if (fDist === 0 && distGoal > 0) {
        vx = ((Math.imul(dxGoal, FP_ONE) / distGoal) | 0);
        vy = ((Math.imul(dyGoal, FP_ONE) / distGoal) | 0);
      } else {
        // Unreachable tile (rare edge case: pushed slightly into corner): snap toward nearest walkable neighbor
        let bestN = -1;
        let bestD = INF_COST;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = tx + dx, ny = ty + dy;
            if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
            const nd = field.dist[ny * MAP_W + nx];
            if (nd < bestD) { bestD = nd; bestN = ny * MAP_W + nx; }
          }
        }
        if (bestN >= 0) {
          const ntx = bestN & (MAP_W - 1);
          const nty = bestN >> 7;
          const ddx = tileToFP(ntx) - ux;
          const ddy = tileToFP(nty) - uy;
          const dd = ihypot(ddx, ddy) || 1;
          vx = ((Math.imul(ddx, FP_ONE) / dd) | 0);
          vy = ((Math.imul(ddy, FP_ONE) / dd) | 0);
        } else {
          return true; // truly unreachable
        }
      }
    } else if (distGoal > 0) {
      vx = ((Math.imul(dxGoal, FP_ONE) / distGoal) | 0);
      vy = ((Math.imul(dyGoal, FP_ONE) / distGoal) | 0);
    }

    if (vx === 0 && vy === 0) {
      return !onBridge && distGoal <= TILE_FP * 2;
    }

    // Continuum crowd density-aware lane flow:
    // Check density of tile ahead; if crowded (>=3 units in a 32x32 tile), smoothly steer into
    // a less-crowded adjacent walkable lane or throttle forward push to prevent squishing!
    let effSpeed = speed;
    const aheadX = iclamp((ux + fpmul(vx, TILE_FP)) >> TILE_FP_SHIFT, 0, MAP_W - 1);
    const aheadY = iclamp((uy + fpmul(vy, TILE_FP)) >> TILE_FP_SHIFT, 0, MAP_H - 1);
    const aheadIdx = (aheadY * MAP_W + aheadX) | 0;
    const curIdx = (ty * MAP_W + tx) | 0;
    if (aheadIdx !== curIdx) {
      const dens = this._tileDensity[aheadIdx];
      if (dens >= 2) {
        // Look at left/right lateral tiles perpendicular to flow to fill all lanes of a bridge!
        const lx = iclamp(tx - (vy > 64 ? 1 : vy < -64 ? -1 : 0), 0, MAP_W - 1);
        const ly = iclamp(ty + (vx > 64 ? 1 : vx < -64 ? -1 : 0), 0, MAP_H - 1);
        const rx = iclamp(tx + (vy > 64 ? 1 : vy < -64 ? -1 : 0), 0, MAP_W - 1);
        const ry = iclamp(ty - (vx > 64 ? 1 : vx < -64 ? -1 : 0), 0, MAP_H - 1);
        const lIdx = (ly * MAP_W + lx) | 0;
        const rIdx = (ry * MAP_W + rx) | 0;
        const lOk = this.walkable[lIdx] && this._tileDensity[lIdx] < dens;
        const rOk = this.walkable[rIdx] && this._tileDensity[rIdx] < dens;
        if (lOk && (!rOk || this._tileDensity[lIdx] <= this._tileDensity[rIdx])) {
          vx = ((vx * 3 - vy * 2) >> 2) | 0;
          vy = ((vy * 3 + vx * 2) >> 2) | 0;
          effSpeed = ((speed * 75) / 100) | 0;
        } else if (rOk) {
          vx = ((vx * 3 + vy * 2) >> 2) | 0;
          vy = ((vy * 3 - vx * 2) >> 2) | 0;
          effSpeed = ((speed * 75) / 100) | 0;
        } else if (dens === 2) {
          effSpeed = ((speed * 80) / 100) | 0;
        } else if (dens === 3) {
          effSpeed = ((speed * 35) / 100) | 0;
        } else {
          effSpeed = ((speed * 5) / 100) | 0;
        }
      }
    }

    const stepX = fpmul(vx, effSpeed);
    const stepY = fpmul(vy, effSpeed);

    // Apply movement + immediate wall clamping
    this.uX[u] = iclamp((ux + stepX) | 0, TILE_FP, MAP_FP_W - TILE_FP);
    this.uY[u] = iclamp((uy + stepY) | 0, TILE_FP, MAP_FP_H - TILE_FP);
    this._clampUnitOutOfWalls(u);

    // Smoothly rotate facing angle toward travel direction
    const targetAng = iatan2(vy, vx);
    const diff = angleDiff(this.uAngle[u], targetAng);
    const turn = iclamp(diff, -96, 96);
    this.uAngle[u] = (this.uAngle[u] + turn) & ANGLE_MASK;
    // Align turret gently with hull when moving without target
    if (this.uTargetId[u] < 0) {
      const tdiff = angleDiff(this.uTurretAngle[u], targetAng);
      this.uTurretAngle[u] = (this.uTurretAngle[u] + iclamp(tdiff, -80, 80)) & ANGLE_MASK;
    }
    this.uIsMoving[u] = 1;
    return false;
  }

  _touchesSettledTeammate(u, orderId) {
    const ux = this.uX[u];
    const uy = this.uY[u];
    const team = this.uTeam[u];
    const rU = UNIT_DEFS[this.uType[u]].radius;
    const tx = iclamp(ux >> TILE_FP_SHIFT, 0, MAP_W - 1);
    const ty = iclamp(uy >> TILE_FP_SHIFT, 0, MAP_H - 1);

    const minX = imax(0, tx - 1);
    const maxX = imin(MAP_W - 1, tx + 1);
    const minY = imax(0, ty - 1);
    const maxY = imin(MAP_H - 1, ty + 1);

    for (let cy = minY; cy <= maxY; cy++) {
      const row = cy * MAP_W;
      for (let cx = minX; cx <= maxX; cx++) {
        let o = this._cellHead[row + cx];
        while (o !== -1) {
          if (o !== u && this.uTeam[o] === team && !this.uIsMoving[o] && this.uLastArrivedOrderId[o] === orderId) {
            const sumR = (rU + UNIT_DEFS[this.uType[o]].radius + (4 * FP_ONE)) | 0;
            const dx = this.uX[o] - ux;
            const dy = this.uY[o] - uy;
            if (iabs(dx) < sumR && iabs(dy) < sumR && ihypot(dx, dy) < sumR) {
              return true;
            }
          }
          o = this._cellNext[o];
        }
      }
    }
    return false;
  }

  // --- 2-Pass Position-Based Collision Separation + Cooperative Yielding ---
  _resolveCollisions(pass) {
    const uhw = this.unitHighWater;
    const uAlive = this.uAlive;
    const uX = this.uX;
    const uY = this.uY;
    const uType = this.uType;
    const uTeam = this.uTeam;
    const uIsMoving = this.uIsMoving;
    const cellHead = this._cellHead;
    const cellNext = this._cellNext;

    for (let u = 0; u < uhw; u++) {
      if (!uAlive[u]) continue;
      const ux = uX[u];
      const uy = uY[u];
      const rA = UNIT_DEFS[uType[u]].radius;
      const movA = uIsMoving[u];
      const teamA = uTeam[u];

      const tx = iclamp(ux >> TILE_FP_SHIFT, 0, MAP_W - 1);
      const ty = iclamp(uy >> TILE_FP_SHIFT, 0, MAP_H - 1);
      const minX = imax(0, tx - 1);
      const maxX = imin(MAP_W - 1, tx + 1);
      const minY = imax(0, ty - 1);
      const maxY = imin(MAP_H - 1, ty + 1);

      for (let cy = minY; cy <= maxY; cy++) {
        const row = cy * MAP_W;
        for (let cx = minX; cx <= maxX; cx++) {
          let o = cellHead[row + cx];
          while (o !== -1) {
            // Process each unordered pair once (o > u) for exact symmetry & 2x speed!
            if (o > u) {
              const rB = UNIT_DEFS[uType[o]].radius;
              // Add small comfort gap (2 px) so units look cleanly separated, not squished
              const minDist = (rA + rB + (2 * FP_ONE)) | 0;
              let dx = uX[o] - uX[u];
              let dy = uY[o] - uY[u];
              if (iabs(dx) < minDist && iabs(dy) < minDist) {
                const dist = ihypot(dx, dy);
                if (dist < minDist) {
                  let nx, ny;
                  if (dist > 4) {
                    nx = ((Math.imul(dx, FP_ONE) / dist) | 0);
                    ny = ((Math.imul(dy, FP_ONE) / dist) | 0);
                  } else {
                    // Deterministic tie-breaker for exact coincidence (zero randomness!)
                    const h = ((u * 73 + o * 137 + pass * 31) & 3);
                    nx = h === 0 ? FP_ONE : h === 1 ? -FP_ONE : 0;
                    ny = h === 2 ? FP_ONE : h === 3 ? -FP_ONE : 0;
                  }

                  const overlap = (minDist - dist) | 0;
                  // Cooperative yielding: moving friendly pushes idle friendly 75/25 so crowds part cleanly!
                  const movB = uIsMoving[o];
                  let wA = 128; // 0.5 in FP_ONE
                  let wB = 128;
                  if (teamA === uTeam[o]) {
                    if (movA && !movB) { wA = 64; wB = 192; }
                    else if (!movA && movB) { wA = 192; wB = 64; }
                  }

                  // Resolve 95% of overlap per pass (2 passes -> >99% overlap eliminated cleanly!)
                  const push = ((Math.imul(overlap, 245)) >> FP_SHIFT) | 0;
                  const pA = fpmul(push, wA);
                  const pB = fpmul(push, wB);

                  uX[u] = (uX[u] - fpmul(nx, pA)) | 0;
                  uY[u] = (uY[u] - fpmul(ny, pA)) | 0;
                  uX[o] = (uX[o] + fpmul(nx, pB)) | 0;
                  uY[o] = (uY[o] + fpmul(ny, pB)) | 0;
                }
              }
            }
            o = cellNext[o];
          }
        }
      }
    }

    // Clamp every unit against unwalkable walls/water/buildings after separation pass
    for (let u = 0; u < uhw; u++) {
      if (!uAlive[u]) continue;
      this._clampUnitOutOfWalls(u);
    }
  }

  _clampUnitOutOfWalls(u) {
    let x = iclamp(this.uX[u], TILE_FP, MAP_FP_W - TILE_FP);
    let y = iclamp(this.uY[u], TILE_FP, MAP_FP_H - TILE_FP);
    const rad = (UNIT_DEFS[this.uType[u]].radius + FP_ONE) | 0;

    const tx = iclamp(x >> TILE_FP_SHIFT, 0, MAP_W - 1);
    const ty = iclamp(y >> TILE_FP_SHIFT, 0, MAP_H - 1);
    const walkable = this.walkable;

    // Check 3x3 surrounding tiles for unwalkable AABBs and project circle cleanly outside
    const minX = imax(0, tx - 1);
    const maxX = imin(MAP_W - 1, tx + 1);
    const minY = imax(0, ty - 1);
    const maxY = imin(MAP_H - 1, ty + 1);

    for (let cy = minY; cy <= maxY; cy++) {
      const row = cy * MAP_W;
      const boxY0 = cy << TILE_FP_SHIFT;
      const boxY1 = boxY0 + TILE_FP;
      for (let cx = minX; cx <= maxX; cx++) {
        if (walkable[row + cx]) continue;
        const boxX0 = cx << TILE_FP_SHIFT;
        const boxX1 = boxX0 + TILE_FP;

        // Closest point on tile AABB to circle center (x, y)
        const closestX = iclamp(x, boxX0, boxX1);
        const closestY = iclamp(y, boxY0, boxY1);
        const dx = x - closestX;
        const dy = y - closestY;

        if (dx === 0 && dy === 0) {
          // Center somehow inside unwalkable tile: push toward nearest walkable cardinal edge
          const dL = x - boxX0;
          const dR = boxX1 - x;
          const dU = y - boxY0;
          const dD = boxY1 - y;
          const m = imin(imin(dL, dR), imin(dU, dD));
          if (m === dL) x = boxX0 - rad;
          else if (m === dR) x = boxX1 + rad;
          else if (m === dU) y = boxY0 - rad;
          else y = boxY1 + rad;
        } else if (iabs(dx) < rad && iabs(dy) < rad) {
          const dist = ihypot(dx, dy);
          if (dist < rad && dist > 0) {
            const push = rad - dist;
            x = (x + ((Math.imul(dx, push) / dist) | 0)) | 0;
            y = (y + ((Math.imul(dy, push) / dist) | 0)) | 0;
          }
        }
      }
    }

    this.uX[u] = iclamp(x, TILE_FP, MAP_FP_W - TILE_FP);
    this.uY[u] = iclamp(y, TILE_FP, MAP_FP_H - TILE_FP);
  }

  // --- Combat, Target Acquisition, Projectiles ---
  _acquireOrValidateTarget(u, def, maxRange) {
    const team = this.uTeam[u];
    const cur = this.uTargetId[u];
    if (cur >= 0 && this._isValidEnemyTarget(team, cur, true)) {
      const pos = this._getTargetPos(cur);
      const tRad = this._getTargetRadius(cur);
      const dist = ihypot(pos.x - this.uX[u], pos.y - this.uY[u]);
      if (dist <= maxRange + tRad + TILE_FP) {
        return cur;
      }
    }

    // Stagger scans every 4 ticks when idle/marching (unless target just became invalid)
    if (cur < 0 && ((this.tick + u) & 3) !== 0) {
      return -1;
    }

    let best = this._findNearestEnemyUnit(team, this.uX[u], this.uY[u], maxRange, 0);
    if (best < 0) {
      best = this._findNearestEnemyBuilding(team, this.uX[u], this.uY[u], maxRange);
    }
    this.uTargetId[u] = best;
    return best;
  }

  _isValidEnemyTarget(team, tid, requireVisible) {
    if (tid < 0) return false;
    if (tid < BLD_ID_OFFSET) {
      if (tid >= MAX_UNITS || !this.uAlive[tid] || this.uTeam[tid] === team) return false;
      if (requireVisible && !this.isUnitVisibleTo(team, tid)) return false;
      return true;
    }
    if (tid < RES_ID_OFFSET) {
      const b = tid - BLD_ID_OFFSET;
      if (b < 0 || b >= MAX_BUILDINGS || !this.bAlive[b] || this.bTeam[b] === team) return false;
      if (requireVisible && this.enableFog) {
        const tx = iclamp(this.bX[b] >> TILE_FP_SHIFT, 0, MAP_W - 1);
        const ty = iclamp(this.bY[b] >> TILE_FP_SHIFT, 0, MAP_H - 1);
        if (this.fog[team][ty * MAP_W + tx] !== FOG_VISIBLE) return false;
      }
      return true;
    }
    return false;
  }

  _getTargetPos(tid) {
    if (tid < BLD_ID_OFFSET) {
      return { x: this.uX[tid], y: this.uY[tid] };
    }
    const b = tid - BLD_ID_OFFSET;
    return { x: this.bX[b], y: this.bY[b] };
  }

  _getTargetRadius(tid) {
    if (tid < BLD_ID_OFFSET) {
      return UNIT_DEFS[this.uType[tid]].radius;
    }
    const b = tid - BLD_ID_OFFSET;
    return (BUILDING_DEFS[this.bType[b]].size * TILE_FP) >> 1;
  }

  _findNearestEnemyUnit(team, x, y, maxRange, minRange) {
    const enemyHead = team === 0 ? this._teamCellHead1 : this._teamCellHead0;
    const cellNext = this._teamCellNext;
    const cx = iclamp(x >> (TILE_FP_SHIFT + COARSE_SHIFT), 0, COARSE_W - 1);
    const cy = iclamp(y >> (TILE_FP_SHIFT + COARSE_SHIFT), 0, COARSE_H - 1);
    const span = ((maxRange >> (TILE_FP_SHIFT + COARSE_SHIFT)) + 1) | 0;

    const minX = imax(0, cx - span);
    const maxX = imin(COARSE_W - 1, cx + span);
    const minY = imax(0, cy - span);
    const maxY = imin(COARSE_H - 1, cy + span);

    let best = -1;
    let bestD = maxRange + (TILE_FP >> 1);
    const fog = this.enableFog ? this.fog[team] : null;

    for (let gy = minY; gy <= maxY; gy++) {
      const row = gy * COARSE_W;
      for (let gx = minX; gx <= maxX; gx++) {
        let e = enemyHead[row + gx];
        while (e !== -1) {
          if (this.uAlive[e]) {
            const ex = this.uX[e];
            const ey = this.uY[e];
            const dx = ex - x;
            const dy = ey - y;
            if (iabs(dx) <= bestD && iabs(dy) <= bestD) {
              // Fog check
              if (fog) {
                const etx = iclamp(ex >> TILE_FP_SHIFT, 0, MAP_W - 1);
                const ety = iclamp(ey >> TILE_FP_SHIFT, 0, MAP_H - 1);
                if (fog[ety * MAP_W + etx] !== FOG_VISIBLE) {
                  e = cellNext[e];
                  continue;
                }
              }
              const d = ihypot(dx, dy);
              if (d < bestD && d >= minRange) {
                bestD = d;
                best = e;
              }
            }
          }
          e = cellNext[e];
        }
      }
    }
    return best;
  }

  _findNearestEnemyBuilding(team, x, y, maxRange) {
    let best = -1;
    let bestD = maxRange + (TILE_FP * 2);
    const fog = this.enableFog ? this.fog[team] : null;
    for (let b = 0; b < this.buildingHighWater; b++) {
      if (!this.bAlive[b] || this.bTeam[b] === team) continue;
      const bx = this.bX[b];
      const by = this.bY[b];
      if (fog) {
        const btx = iclamp(bx >> TILE_FP_SHIFT, 0, MAP_W - 1);
        const bty = iclamp(by >> TILE_FP_SHIFT, 0, MAP_H - 1);
        if (fog[bty * MAP_W + btx] !== FOG_VISIBLE) continue;
      }
      const rad = (BUILDING_DEFS[this.bType[b]].size * TILE_FP) >> 1;
      const d = ihypot(bx - x, by - y) - rad;
      if (d < bestD) {
        bestD = d;
        best = BLD_ID_OFFSET + b;
      }
    }
    return best;
  }

  _tryAttackTarget(u, def, tid) {
    const pos = this._getTargetPos(tid);
    const dx = pos.x - this.uX[u];
    const dy = pos.y - this.uY[u];
    const aimAng = iatan2(dy, dx);
    this.uTurretAngle[u] = aimAng;
    // Rotate hull for non-turret units
    if (def.id !== U_ARTILLERY && def.id !== U_RAILWALKER) {
      this.uAngle[u] = aimAng;
    }

    if (this.uCooldown[u] > 0) return;
    this.uCooldown[u] = def.reloadTicks;
    this.uAttackFlash[u] = 4;

    const team = this.uTeam[u];
    const tx = iclamp(this.uX[u] >> TILE_FP_SHIFT, 0, MAP_W - 1);
    const ty = iclamp(this.uY[u] >> TILE_FP_SHIFT, 0, MAP_H - 1);
    const fromElev = this.map.elevation[ty * MAP_W + tx];

    // Firing briefly reveals attacker to enemy (StarCraft high-ground firing reveal!)
    this._stampFireReveal(1 - team, this.uX[u], this.uY[u]);

    if (this.collectEvents) {
      this.events.push({ type: 'fire', x: this.uX[u], y: this.uY[u], tx: pos.x, ty: pos.y, style: def.projStyle, team });
    }

    if (def.projSpeed === 0) {
      // Instant melee / energy lance strike
      this._applyHit(team, tid, pos.x, pos.y, def.dmg, def.bonusTag, def.bonusDmg, def.splash, fromElev);
    } else {
      this._spawnProjectile(
        team, def.projStyle, this.uX[u], this.uY[u],
        pos.x, pos.y, tid,
        def.projSpeed, def.dmg, def.bonusTag, def.bonusDmg, def.splash, fromElev
      );
    }
  }

  _stampFireReveal(enemyTeam, x, y) {
    if (!this.enableFog) return;
    const tx = iclamp(x >> TILE_FP_SHIFT, 1, MAP_W - 2);
    const ty = iclamp(y >> TILE_FP_SHIFT, 1, MAP_H - 2);
    const rev = this.revealTimer[enemyTeam];
    const fog = this.fog[enemyTeam];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const idx = (ty + dy) * MAP_W + (tx + dx);
        rev[idx] = 40; // 2 seconds reveal
        fog[idx] = FOG_VISIBLE;
      }
    }
  }

  _spawnProjectile(team, style, x, y, tx, ty, tid, speed, dmg, bonusTag, bonusDmg, splash, fromElev) {
    let slot = -1;
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      if (!this.pAlive[i]) { slot = i; break; }
    }
    if (slot < 0) return;

    this.pAlive[slot] = 1;
    this.pTeam[slot] = team;
    this.pStyle[slot] = style;
    this.pBonusTag[slot] = bonusTag;
    this.pFromElev[slot] = fromElev;
    this.pX[slot] = x;
    this.pY[slot] = y;
    this.pPrevX[slot] = x;
    this.pPrevY[slot] = y;
    this.pTargetX[slot] = tx;
    this.pTargetY[slot] = ty;
    this.pTargetId[slot] = tid;
    this.pSpeed[slot] = speed;
    this.pDmg[slot] = dmg;
    this.pBonusDmg[slot] = bonusDmg;
    this.pSplash[slot] = splash;
    this.pLife[slot] = 50;

    this.projCount++;
    if (slot >= this.projHighWater) this.projHighWater = slot + 1;
  }

  _stepProjectiles() {
    const phw = this.projHighWater;
    for (let p = 0; p < phw; p++) {
      if (!this.pAlive[p]) continue;
      this.pPrevX[p] = this.pX[p];
      this.pPrevY[p] = this.pY[p];
      this.pLife[p]--;

      // Homing tracking for non-splash direct shots; ground-target for artillery shells
      const tid = this.pTargetId[p];
      if (this.pSplash[p] === 0 && tid >= 0 && this._isValidEnemyTarget(this.pTeam[p], tid, false)) {
        const pos = this._getTargetPos(tid);
        this.pTargetX[p] = pos.x;
        this.pTargetY[p] = pos.y;
      }

      const dx = this.pTargetX[p] - this.pX[p];
      const dy = this.pTargetY[p] - this.pY[p];
      const dist = ihypot(dx, dy);
      const spd = this.pSpeed[p];

      if (dist <= spd || this.pLife[p] <= 0) {
        this.pX[p] = this.pTargetX[p];
        this.pY[p] = this.pTargetY[p];
        this._applyHit(
          this.pTeam[p], tid, this.pTargetX[p], this.pTargetY[p],
          this.pDmg[p], this.pBonusTag[p], this.pBonusDmg[p], this.pSplash[p], this.pFromElev[p]
        );
        this.pAlive[p] = 0;
        this.projCount--;
      } else {
        this.pX[p] = (this.pX[p] + ((Math.imul(dx, spd) / dist) | 0)) | 0;
        this.pY[p] = (this.pY[p] + ((Math.imul(dy, spd) / dist) | 0)) | 0;
      }
    }
  }

  _applyHit(attackerTeam, tid, hx, hy, baseDmg, bonusTag, bonusDmg, splash, fromElev) {
    if (this.collectEvents) {
      this.events.push({ type: splash > 0 ? 'explode' : 'hit', x: hx, y: hy, radius: splash, team: attackerTeam });
    }

    if (splash > 0) {
      // Area splash damages all enemy units (and target building if hit) within splash radius!
      const enemyHead = attackerTeam === 0 ? this._teamCellHead1 : this._teamCellHead0;
      const cellNext = this._teamCellNext;
      const cx = iclamp(hx >> (TILE_FP_SHIFT + COARSE_SHIFT), 0, COARSE_W - 1);
      const cy = iclamp(hy >> (TILE_FP_SHIFT + COARSE_SHIFT), 0, COARSE_H - 1);
      const minX = imax(0, cx - 1);
      const maxX = imin(COARSE_W - 1, cx + 1);
      const minY = imax(0, cy - 1);
      const maxY = imin(COARSE_H - 1, cy + 1);

      for (let gy = minY; gy <= maxY; gy++) {
        const row = gy * COARSE_W;
        for (let gx = minX; gx <= maxX; gx++) {
          let e = enemyHead[row + gx];
          while (e !== -1) {
            const nextE = cellNext[e];
            if (this.uAlive[e]) {
              const dist = ihypot(this.uX[e] - hx, this.uY[e] - hy);
              if (dist <= splash) {
                // Full damage in inner 60%, 60% damage in outer ring
                const falloff = dist <= ((splash * 6) / 10 | 0) ? 100 : 60;
                this._damageUnit(attackerTeam, e, baseDmg, bonusTag, bonusDmg, fromElev, falloff);
              }
            }
            e = nextE;
          }
        }
      }
      // Also damage target building if it was a building
      if (tid >= BLD_ID_OFFSET && tid < RES_ID_OFFSET) {
        this._damageBuilding(attackerTeam, tid - BLD_ID_OFFSET, baseDmg, fromElev);
      }
      return;
    }

    // Single-target hit
    if (tid >= 0 && tid < BLD_ID_OFFSET) {
      if (this.uAlive[tid] && this.uTeam[tid] !== attackerTeam) {
        this._damageUnit(attackerTeam, tid, baseDmg, bonusTag, bonusDmg, fromElev, 100);
      }
    } else if (tid >= BLD_ID_OFFSET && tid < RES_ID_OFFSET) {
      const b = tid - BLD_ID_OFFSET;
      if (b >= 0 && b < MAX_BUILDINGS && this.bAlive[b] && this.bTeam[b] !== attackerTeam) {
        this._damageBuilding(attackerTeam, b, baseDmg, fromElev);
      }
    }
  }

  _damageUnit(attackerTeam, u, baseDmg, bonusTag, bonusDmg, fromElev, scalePct) {
    const def = UNIT_DEFS[this.uType[u]];
    let raw = baseDmg + (def.tag === bonusTag ? bonusDmg : 0);
    if (scalePct < 100) {
      raw = imax(1, ((Math.imul(raw, scalePct) / 100) | 0));
    }
    let dmg = imax(1, raw - def.armor);

    // High-ground combat advantage: shooting uphill deals 70% damage!
    const tx = iclamp(this.uX[u] >> TILE_FP_SHIFT, 0, MAP_W - 1);
    const ty = iclamp(this.uY[u] >> TILE_FP_SHIFT, 0, MAP_H - 1);
    const targetElev = this.map.elevation[ty * MAP_W + tx];
    if (fromElev < targetElev) {
      dmg = imax(1, ((Math.imul(dmg, 70) / 100) | 0));
    }

    this.uHp[u] -= dmg;
    const victimTeam = this.uTeam[u];
    this._recordAttackAlert(victimTeam, this.uX[u], this.uY[u]);

    if (this.uHp[u] <= 0) {
      this.uAlive[u] = 0;
      this.uHp[u] = 0;
      this.unitCount--;
      this.supplyUsed[victimTeam] = imax(0, this.supplyUsed[victimTeam] - def.supply);
      this.totalKills[attackerTeam]++;
      this.totalLosses[victimTeam]++;
      if (this.collectEvents) {
        this.events.push({ type: 'die', x: this.uX[u], y: this.uY[u], team: victimTeam, uType: this.uType[u] });
      }
    }
  }

  _damageBuilding(attackerTeam, b, baseDmg, fromElev) {
    const def = BUILDING_DEFS[this.bType[b]];
    let dmg = imax(1, baseDmg - def.armor);
    const targetElev = this.map.elevation[this.bTileY[b] * MAP_W + this.bTileX[b]];
    if (fromElev < targetElev) {
      dmg = imax(1, ((Math.imul(dmg, 70) / 100) | 0));
    }
    this.bHp[b] -= dmg;
    const victimTeam = this.bTeam[b];
    this._recordAttackAlert(victimTeam, this.bX[b], this.bY[b]);

    if (this.bHp[b] <= 0) {
      this.bAlive[b] = 0;
      this.bHp[b] = 0;
      this.buildingCount--;
      // Free refinery link
      const gId = this.bGeyserId[b];
      if (gId >= 0 && gId < MAX_RESOURCES) this.rRefineryId[gId] = -1;
      // Restore footprint walkability
      const tx = this.bTileX[b];
      const ty = this.bTileY[b];
      const sz = def.size;
      for (let dy = 0; dy < sz; dy++) {
        for (let dx = 0; dx < sz; dx++) {
          const idx = (ty + dy) * MAP_W + (tx + dx);
          if (idx >= 0 && idx < MAP_TILES) {
            this.walkable[idx] = this.map.baseWalkable[idx];
            this.buildingAtTile[idx] = -1;
          }
        }
      }
      this.terrainVersion++;
      this._recomputeSupply();
      if (this.collectEvents) {
        this.events.push({ type: 'explode', x: this.bX[b], y: this.bY[b], radius: TILE_FP * 2, team: victimTeam, big: 1 });
      }
    }
  }

  _recordAttackAlert(team, x, y) {
    if (this.tick - this.lastAlertTick[team] > 100) {
      this.lastAlertX[team] = x;
      this.lastAlertY[team] = y;
      this.lastAlertTick[team] = this.tick;
      if (this.collectEvents) {
        this.events.push({ type: 'alert', x, y, team });
      }
    }
  }

  _checkVictory() {
    let b0 = 0, b1 = 0;
    for (let b = 0; b < this.buildingHighWater; b++) {
      if (!this.bAlive[b]) continue;
      if (this.bTeam[b] === 0) b0++; else b1++;
    }
    if (b0 === 0 && b1 === 0) this.winner = 2;
    else if (b0 === 0) this.winner = 1;
    else if (b1 === 0) this.winner = 0;
  }

  // --- Deterministic Full-State Hash (FNV-1a 32-bit over all authoritative sim state) ---
  computeHash() {
    let h = 2166136261 >>> 0;
    const mix = (v) => {
      h ^= (v | 0);
      h = Math.imul(h, 16777619) >>> 0;
    };

    mix(this.tick);
    mix(this.rng.state);
    mix(this.nextOrderId);
    mix(this.winner);
    mix(this.unitCount);
    mix(this.buildingCount);
    mix(this.projCount);

    for (let t = 0; t < 2; t++) {
      mix(this.minerals[t]);
      mix(this.gas[t]);
      mix(this.supplyUsed[t]);
      mix(this.supplyCap[t]);
      mix(this.totalKills[t]);
      mix(this.totalLosses[t]);
    }

    for (let u = 0; u < this.unitHighWater; u++) {
      if (!this.uAlive[u]) continue;
      mix(u);
      mix(this.uTeam[u] | (this.uType[u] << 4) | (this.uOrderCount[u] << 8));
      mix(this.uX[u]);
      mix(this.uY[u]);
      mix(this.uAngle[u] | (this.uCooldown[u] << 16));
      mix(this.uHp[u]);
      mix(this.uTargetId[u]);
      mix(this.uCarryAmt[u] | (this.uHarvestState[u] << 16));
      mix(this.uMoveOrderId[u]);
      if (this.uOrderCount[u] > 0) {
        const base = u * MAX_ORDERS;
        mix(this.uOrderType[base]);
        mix(this.uOrderX[base]);
        mix(this.uOrderY[base]);
        mix(this.uOrderArg[base]);
      }
    }

    for (let b = 0; b < this.buildingHighWater; b++) {
      if (!this.bAlive[b]) continue;
      mix(b);
      mix(this.bTeam[b] | (this.bType[b] << 4) | (this.bBuilt[b] << 8) | (this.bQueueCount[b] << 12));
      mix(this.bHp[b]);
      mix(this.bBuildProg[b]);
      mix(this.bQueueProg[b]);
      mix(this.bCooldown[b]);
    }

    for (let r = 0; r < this.resourceCount; r++) {
      if (!this.rAlive[r]) continue;
      mix(r);
      mix(this.rAmount[r]);
      mix(this.rRefineryId[r]);
    }

    for (let p = 0; p < this.projHighWater; p++) {
      if (!this.pAlive[p]) continue;
      mix(p);
      mix(this.pX[p]);
      mix(this.pY[p]);
      mix(this.pLife[p]);
    }

    // Hash Fog arrays in 32-bit chunks (fast!)
    if (this.enableFog) {
      for (let t = 0; t < 2; t++) {
        const f = this.fog[t];
        for (let i = 0; i < MAP_TILES; i += 4) {
          mix(f[i] | (f[i + 1] << 8) | (f[i + 2] << 16) | (f[i + 3] << 24));
        }
      }
    }

    return h >>> 0;
  }

  // --- Fast Deterministic Snapshot Save/Restore (for sub-100ms timeline seeking!) ---
  saveSnapshot() {
    const uhw = this.unitHighWater;
    const bhw = this.buildingHighWater;
    const phw = this.projHighWater;
    return {
      tick: this.tick,
      rngState: this.rng.state,
      nextOrderId: this.nextOrderId,
      winner: this.winner,
      terrainVersion: this.terrainVersion,
      unitHighWater: uhw,
      unitCount: this.unitCount,
      buildingHighWater: bhw,
      buildingCount: this.buildingCount,
      projHighWater: phw,
      projCount: this.projCount,

      walkable: this.walkable.slice(),
      buildingAtTile: this.buildingAtTile.slice(),
      minerals: this.minerals.slice(),
      gas: this.gas.slice(),
      supplyUsed: this.supplyUsed.slice(),
      supplyCap: this.supplyCap.slice(),
      totalKills: this.totalKills.slice(),
      totalLosses: this.totalLosses.slice(),
      totalHarvested: this.totalHarvested.slice(),
      fog0: this.fog[0].slice(),
      fog1: this.fog[1].slice(),
      rev0: this.revealTimer[0].slice(),
      rev1: this.revealTimer[1].slice(),

      // Units (only slice up to highWater for speed & small RAM!)
      uAlive: this.uAlive.slice(0, uhw),
      uTeam: this.uTeam.slice(0, uhw),
      uType: this.uType.slice(0, uhw),
      uX: this.uX.slice(0, uhw),
      uY: this.uY.slice(0, uhw),
      uPrevX: this.uPrevX.slice(0, uhw),
      uPrevY: this.uPrevY.slice(0, uhw),
      uAngle: this.uAngle.slice(0, uhw),
      uPrevAngle: this.uPrevAngle.slice(0, uhw),
      uTurretAngle: this.uTurretAngle.slice(0, uhw),
      uPrevTurretAngle: this.uPrevTurretAngle.slice(0, uhw),
      uHp: this.uHp.slice(0, uhw),
      uCooldown: this.uCooldown.slice(0, uhw),
      uAttackFlash: this.uAttackFlash.slice(0, uhw),
      uTargetId: this.uTargetId.slice(0, uhw),
      uCarryType: this.uCarryType.slice(0, uhw),
      uCarryAmt: this.uCarryAmt.slice(0, uhw),
      uHarvestState: this.uHarvestState.slice(0, uhw),
      uHarvestTimer: this.uHarvestTimer.slice(0, uhw),
      uMoveOrderId: this.uMoveOrderId.slice(0, uhw),
      uLastArrivedOrderId: this.uLastArrivedOrderId.slice(0, uhw),
      uArrivalRadius: this.uArrivalRadius.slice(0, uhw),
      uStuckTicks: this.uStuckTicks.slice(0, uhw),
      uIsMoving: this.uIsMoving.slice(0, uhw),
      uPatrolOx: this.uPatrolOx.slice(0, uhw),
      uPatrolOy: this.uPatrolOy.slice(0, uhw),
      uOrderCount: this.uOrderCount.slice(0, uhw),
      uOrderType: this.uOrderType.slice(0, uhw * MAX_ORDERS),
      uOrderX: this.uOrderX.slice(0, uhw * MAX_ORDERS),
      uOrderY: this.uOrderY.slice(0, uhw * MAX_ORDERS),
      uOrderArg: this.uOrderArg.slice(0, uhw * MAX_ORDERS),

      // Buildings
      bAlive: this.bAlive.slice(0, bhw),
      bTeam: this.bTeam.slice(0, bhw),
      bType: this.bType.slice(0, bhw),
      bTileX: this.bTileX.slice(0, bhw),
      bTileY: this.bTileY.slice(0, bhw),
      bX: this.bX.slice(0, bhw),
      bY: this.bY.slice(0, bhw),
      bHp: this.bHp.slice(0, bhw),
      bBuilt: this.bBuilt.slice(0, bhw),
      bBuildProg: this.bBuildProg.slice(0, bhw),
      bCooldown: this.bCooldown.slice(0, bhw),
      bAngle: this.bAngle.slice(0, bhw),
      bRallyX: this.bRallyX.slice(0, bhw),
      bRallyY: this.bRallyY.slice(0, bhw),
      bRallyTarget: this.bRallyTarget.slice(0, bhw),
      bGeyserId: this.bGeyserId.slice(0, bhw),
      bQueueCount: this.bQueueCount.slice(0, bhw),
      bQueueType: this.bQueueType.slice(0, bhw * MAX_PROD_QUEUE),
      bQueueProg: this.bQueueProg.slice(0, bhw),

      // Resources
      rAlive: this.rAlive.slice(0, this.resourceCount),
      rAmount: this.rAmount.slice(0, this.resourceCount),
      rRefineryId: this.rRefineryId.slice(0, this.resourceCount),

      // Projectiles
      pAlive: this.pAlive.slice(0, phw),
      pTeam: this.pTeam.slice(0, phw),
      pStyle: this.pStyle.slice(0, phw),
      pBonusTag: this.pBonusTag.slice(0, phw),
      pFromElev: this.pFromElev.slice(0, phw),
      pX: this.pX.slice(0, phw),
      pY: this.pY.slice(0, phw),
      pPrevX: this.pPrevX.slice(0, phw),
      pPrevY: this.pPrevY.slice(0, phw),
      pTargetX: this.pTargetX.slice(0, phw),
      pTargetY: this.pTargetY.slice(0, phw),
      pTargetId: this.pTargetId.slice(0, phw),
      pSpeed: this.pSpeed.slice(0, phw),
      pDmg: this.pDmg.slice(0, phw),
      pBonusDmg: this.pBonusDmg.slice(0, phw),
      pSplash: this.pSplash.slice(0, phw),
      pLife: this.pLife.slice(0, phw),
    };
  }

  loadSnapshot(s) {
    this.tick = s.tick;
    this.rng.state = s.rngState;
    this.nextOrderId = s.nextOrderId;
    this.winner = s.winner;
    this.terrainVersion = s.terrainVersion;
    this.flowCache.clear(this.terrainVersion);

    this.unitHighWater = s.unitHighWater;
    this.unitCount = s.unitCount;
    this.buildingHighWater = s.buildingHighWater;
    this.buildingCount = s.buildingCount;
    this.projHighWater = s.projHighWater;
    this.projCount = s.projCount;

    this.walkable.set(s.walkable);
    this.buildingAtTile.set(s.buildingAtTile);
    this.minerals.set(s.minerals);
    this.gas.set(s.gas);
    this.supplyUsed.set(s.supplyUsed);
    this.supplyCap.set(s.supplyCap);
    this.totalKills.set(s.totalKills);
    this.totalLosses.set(s.totalLosses);
    this.totalHarvested.set(s.totalHarvested);
    this.fog[0].set(s.fog0);
    this.fog[1].set(s.fog1);
    this.revealTimer[0].set(s.rev0);
    this.revealTimer[1].set(s.rev1);

    this.uAlive.fill(0);
    this.uAlive.set(s.uAlive);
    this.uTeam.set(s.uTeam);
    this.uType.set(s.uType);
    this.uX.set(s.uX);
    this.uY.set(s.uY);
    this.uPrevX.set(s.uPrevX);
    this.uPrevY.set(s.uPrevY);
    this.uAngle.set(s.uAngle);
    this.uPrevAngle.set(s.uPrevAngle);
    this.uTurretAngle.set(s.uTurretAngle);
    this.uPrevTurretAngle.set(s.uPrevTurretAngle);
    this.uHp.set(s.uHp);
    this.uCooldown.set(s.uCooldown);
    this.uAttackFlash.set(s.uAttackFlash);
    this.uTargetId.set(s.uTargetId);
    this.uCarryType.set(s.uCarryType);
    this.uCarryAmt.set(s.uCarryAmt);
    this.uHarvestState.set(s.uHarvestState);
    this.uHarvestTimer.set(s.uHarvestTimer);
    this.uMoveOrderId.set(s.uMoveOrderId);
    this.uLastArrivedOrderId.set(s.uLastArrivedOrderId);
    this.uArrivalRadius.set(s.uArrivalRadius);
    this.uStuckTicks.set(s.uStuckTicks);
    this.uIsMoving.set(s.uIsMoving);
    this.uPatrolOx.set(s.uPatrolOx);
    this.uPatrolOy.set(s.uPatrolOy);
    this.uOrderCount.set(s.uOrderCount);
    this.uOrderType.set(s.uOrderType);
    this.uOrderX.set(s.uOrderX);
    this.uOrderY.set(s.uOrderY);
    this.uOrderArg.set(s.uOrderArg);

    this.bAlive.fill(0);
    this.bAlive.set(s.bAlive);
    this.bTeam.set(s.bTeam);
    this.bType.set(s.bType);
    this.bTileX.set(s.bTileX);
    this.bTileY.set(s.bTileY);
    this.bX.set(s.bX);
    this.bY.set(s.bY);
    this.bHp.set(s.bHp);
    this.bBuilt.set(s.bBuilt);
    this.bBuildProg.set(s.bBuildProg);
    this.bCooldown.set(s.bCooldown);
    this.bAngle.set(s.bAngle);
    this.bRallyX.set(s.bRallyX);
    this.bRallyY.set(s.bRallyY);
    this.bRallyTarget.set(s.bRallyTarget);
    this.bGeyserId.set(s.bGeyserId);
    this.bQueueCount.set(s.bQueueCount);
    this.bQueueType.set(s.bQueueType);
    this.bQueueProg.set(s.bQueueProg);

    this.rAlive.set(s.rAlive);
    this.rAmount.set(s.rAmount);
    this.rRefineryId.set(s.rRefineryId);

    this.pAlive.fill(0);
    this.pAlive.set(s.pAlive);
    this.pTeam.set(s.pTeam);
    this.pStyle.set(s.pStyle);
    this.pBonusTag.set(s.pBonusTag);
    this.pFromElev.set(s.pFromElev);
    this.pX.set(s.pX);
    this.pY.set(s.pY);
    this.pPrevX.set(s.pPrevX);
    this.pPrevY.set(s.pPrevY);
    this.pTargetX.set(s.pTargetX);
    this.pTargetY.set(s.pTargetY);
    this.pTargetId.set(s.pTargetId);
    this.pSpeed.set(s.pSpeed);
    this.pDmg.set(s.pDmg);
    this.pBonusDmg.set(s.pBonusDmg);
    this.pSplash.set(s.pSplash);
    this.pLife.set(s.pLife);

    this._rebuildSpatialGrids();
  }
}
