// Deterministic map, tile grid, entity storage, and spatial queries.

import {
  MAP_W, MAP_H, ORE_NONE, ORE_IRON, ORE_COPPER, ORE_COAL, ORE_STONE,
  BUILDINGS, getFootprint, ITEM_COUNT, TECHS,
  ENT_MINER, ENT_FURNACE, ENT_ASSEMBLER, ENT_INSERTER, ENT_FAST_INSERTER,
  ENT_CHEST, ENT_GENERATOR, ENT_TURBINE, ENT_POLE, ENT_SUBSTATION,
  ENT_LAB, ENT_SILO, ENT_LANDING_POD,
  STATUS_IDLE,
} from './constants.js';

// Deterministic Mulberry32 PRNG
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class FactoryWorld {
  constructor(width = MAP_W, height = MAP_H, seed = 42069) {
    this.w = width;
    this.h = height;
    this.seed = seed;
    this.size = width * height;

    // Terrain & Ore grids
    this.ore = new Uint8Array(this.size);
    this.groundVar = new Uint8Array(this.size);

    // Tile -> Entity ID (-1 = empty)
    this.tileEnt = new Int32Array(this.size).fill(-1);

    // Entities map (by id) + dense lists by role for blazing-fast simulation
    this.nextId = 1;
    this.entities = new Map();
    this.entityList = [];       // all entities
    this.machines = [];         // miners, furnaces, assemblers, generators, turbines, labs, silos, landing pods
    this.inserters = [];        // inserters & fast inserters
    this.splitters = [];        // splitters & fast splitters
    this.poles = [];            // poles, substations, landing pods
    this.chests = [];           // storage chests

    // Belt topology structures (managed by transport.js)
    this.lines = [];            // TransportLine[]
    this.sideLoaders = [];      // SideLoader[]
    // Per-tile belt metadata for O(1) lookup:
    // tileCurve[idx] = CURVE_STRAIGHT | CURVE_LEFT | CURVE_RIGHT
    this.tileCurve = new Uint8Array(this.size);
    // tileLine0[idx], tileSegStart0[idx], tileSegLen0[idx] (left lane = 0)
    // tileLine1[idx], tileSegStart1[idx], tileSegLen1[idx] (right lane = 1)
    this.tileLine0 = new Int32Array(this.size).fill(-1);
    this.tileSegStart0 = new Int32Array(this.size);
    this.tileSegLen0 = new Int32Array(this.size);
    this.tileLine1 = new Int32Array(this.size).fill(-1);
    this.tileSegStart1 = new Int32Array(this.size);
    this.tileSegLen1 = new Int32Array(this.size);

    // Underground pairing: entId -> paired entId (-1 if unpaired)
    this.ugPair = new Map();

    // Power network state
    this.powerNets = [];        // [{ id, supplyKW, demandKW, satisfaction, loadRatio, poles, machines }]
    this.powerWires = [];       // [{ x1, y1, x2, y2, netId }]
    this.tilePoweredBy = new Int32Array(this.size).fill(-1); // netId covering each tile (-1 = none)

    // Simulation state
    this.tick = 0;
    this.topologyDirty = true;
    this.powerDirty = true;

    // Research state
    this.unlockedTechs = new Set();
    this.activeTech = 'logistics';
    this.techProgress = {};
    for (const t of TECHS) this.techProgress[t.id] = 0;

    // Rocket launch state
    this.rocketsLaunched = 0;
    this.launchAnimTick = 0;     // >0 during launch sequence
    this.launchSiloId = -1;
    this.victoryTimeTicks = -1;

    // Exact Item Conservation Accounting (per item type!)
    // Invariant every tick: produced[i] === consumed[i] + onBelts[i] + inMachines[i] + inChests[i]
    this.produced = new Int32Array(ITEM_COUNT);
    this.consumed = new Int32Array(ITEM_COUNT);

    // Rolling throughput trackers (last 60 ticks / 600 ticks)
    this.recentProduced = new Int32Array(ITEM_COUNT);
    this.prevProducedSnap = new Int32Array(ITEM_COUNT);
    this.prodRatePerMin = new Float32Array(ITEM_COUNT);

    // Statistics cache (updated periodically or on demand)
    this.cachedBeltItemCount = 0;
    this.cachedMachineCount = 0;

    // Event notifications for UI/audio
    this.events = [];

    // Extra hooks for verification tests (e.g., virtual infinite sources / sinks)
    this.testSources = [];
    this.testSinks = [];
  }

  idx(x, y) {
    return y * this.w + x;
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  generateTerrain(placeLandingPod = true) {
    const rng = makeRng(this.seed);
    this.ore.fill(ORE_NONE);
    for (let i = 0; i < this.size; i++) {
      this.groundVar[i] = Math.floor(rng() * 4);
    }

    const cx = Math.floor(this.w / 2);
    const cy = Math.floor(this.h / 2);

    const paintPatch = (px, py, rx, ry, oreType) => {
      for (let dy = -ry - 2; dy <= ry + 2; dy++) {
        for (let dx = -rx - 2; dx <= rx + 2; dx++) {
          const x = px + dx;
          const y = py + dy;
          if (!this.inBounds(x, y)) continue;
          const nx = dx / rx;
          const ny = dy / ry;
          const angle = Math.atan2(ny, nx);
          const wobble = 0.14 * Math.sin(angle * 3 + px) + 0.1 * Math.cos(angle * 5 + py);
          if (nx * nx + ny * ny <= 1 + wobble) {
            this.ore[this.idx(x, y)] = oreType;
          }
        }
      }
    };

    // Guaranteed generous starter patches arranged neatly around center (cx, cy)
    paintPatch(cx - 12, cy - 8, 6, 5, ORE_IRON);
    paintPatch(cx + 12, cy - 8, 6, 5, ORE_COPPER);
    paintPatch(cx - 12, cy + 9, 5, 5, ORE_COAL);
    paintPatch(cx + 12, cy + 9, 5, 4, ORE_STONE);

    // Rich secondary patches for scaling up
    const ringPatches = [
      [-36, -24, 9, 7, ORE_IRON],
      [34, -26, 9, 7, ORE_COPPER],
      [-34, 26, 8, 7, ORE_COAL],
      [34, 24, 7, 6, ORE_STONE],
      [0, -34, 9, 6, ORE_IRON],
      [0, 34, 8, 6, ORE_COPPER],
      [-56, 0, 10, 8, ORE_IRON],
      [56, 0, 10, 8, ORE_COPPER],
      [-52, -48, 9, 8, ORE_COAL],
      [52, 48, 9, 8, ORE_COAL],
      [-52, 48, 8, 7, ORE_STONE],
      [52, -48, 8, 7, ORE_STONE],
      [-70, -24, 10, 9, ORE_IRON],
      [70, 24, 10, 9, ORE_COPPER],
    ];
    for (const [ox, oy, rx, ry, t] of ringPatches) {
      paintPatch(cx + ox, cy + oy, rx, ry, t);
    }

    // Place starter Landing Pod at center (clear of ores)
    if (placeLandingPod) {
      this.placeEntity(ENT_LANDING_POD, cx - 1, cy - 1, 0);
    }
  }

  canPlace(type, x, y, dir = 0) {
    const def = BUILDINGS[type];
    if (!def) return false;
    const { w, h } = getFootprint(type, dir);
    if (x < 0 || y < 0 || x + w > this.w || y + h > this.h) return false;
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        if (this.tileEnt[this.idx(x + dx, y + dy)] !== -1) return false;
      }
    }
    return true;
  }

  getEntityAt(x, y) {
    if (!this.inBounds(x, y)) return null;
    const id = this.tileEnt[this.idx(x, y)];
    return id === -1 ? null : (this.entities.get(id) || null);
  }

  isTechUnlocked(techId) {
    if (!techId) return true;
    return this.unlockedTechs.has(techId);
  }

  unlockAllTechs() {
    for (const t of TECHS) {
      this.unlockedTechs.add(t.id);
      this.techProgress[t.id] = t.cost;
    }
    this.activeTech = null;
  }

  placeEntity(type, x, y, dir = 0, opts = null) {
    if (!this.canPlace(type, x, y, dir)) return null;
    const def = BUILDINGS[type];
    const { w, h } = getFootprint(type, dir);
    const id = (opts && opts.forceId != null) ? opts.forceId : this.nextId++;
    if (id >= this.nextId) this.nextId = id + 1;

    const ent = {
      id,
      type,
      x,
      y,
      w,
      h,
      dir: def.rotatable ? (dir & 3) : 0,
      status: STATUS_IDLE,
      statusDetail: '',
      netId: -1,
    };

    // Role-specific fields
    if (def.isSplitter) {
      ent.inToggle = [0, 0];
      ent.outToggle = [0, 0];
      // Cached transport line refs: [side0, side1] per lane [0, 1]
      ent.inLine = [[-1, -1], [-1, -1]];
      ent.outLine = [[-1, -1], [-1, -1]];
      this.splitters.push(ent);
    } else if (def.isInserter) {
      ent.armProgress = 0;     // 0 = at pickup, swingTicks/2 = at drop, swingTicks = cycle done (scaled by WORK_SCALE)
      ent.state = 0;           // 0 = waiting pickup, 1 = swinging to drop, 2 = waiting drop, 3 = returning
      ent.heldItem = 0;
      ent.srcEntId = -1;
      ent.dstEntId = -1;
      ent.srcX = 0;
      ent.srcY = 0;
      ent.dstX = 0;
      ent.dstY = 0;
      this.inserters.push(ent);
    } else if (def.isChest) {
      ent.inv = new Int32Array(ITEM_COUNT);
      ent.invTotal = 0;
      this.chests.push(ent);
    }

    if (def.isMachine) {
      ent.progress = 0;
      ent.recipeId = (opts && opts.recipeId != null) ? opts.recipeId : -1;
      ent.inBuf = new Int32Array(ITEM_COUNT);
      ent.outBuf = new Int32Array(ITEM_COUNT);
      ent.inTotal = 0;
      ent.outTotal = 0;
      ent.fuelEnergy = 0;
      ent.mineOre = ORE_NONE;
      ent.mineOutX = 0;
      ent.mineOutY = 0;
      ent.mineOutEntId = -1;
      ent.mineLaneToggle = 0;
      ent.rocketParts = 0;
      if (type === ENT_SILO) {
        ent.recipeId = 12; // rocket_part
      }
      if (type === ENT_MINER) {
        ent.mineOre = this.detectMinerOre(x, y, w, h);
      }
      this.machines.push(ent);
    }

    if (def.isPole) {
      this.poles.push(ent);
    }

    this.entities.set(id, ent);
    this.entityList.push(ent);
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        this.tileEnt[this.idx(x + dx, y + dy)] = id;
      }
    }

    if (def.isBelt || def.isSplitter || def.isInserter || def.isMachine || def.isChest) {
      this.topologyDirty = true;
    }
    if (def.isPole || def.isMachine || def.isInserter) {
      this.powerDirty = true;
    }
    return ent;
  }

  detectMinerOre(x, y, w, h) {
    const counts = [0, 0, 0, 0, 0];
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const o = this.ore[this.idx(x + dx, y + dy)];
        if (o !== ORE_NONE) counts[o]++;
      }
    }
    let best = ORE_NONE;
    let bestC = 0;
    for (let o = 1; o <= 4; o++) {
      if (counts[o] > bestC) {
        bestC = counts[o];
        best = o;
      }
    }
    return best;
  }

  // Reclaim any items inside an entity when removed (keeps conservation exact!)
  reclaimEntityItems(ent) {
    const def = BUILDINGS[ent.type];
    if (def.isInserter && ent.heldItem > 0) {
      this.consumed[ent.heldItem]++;
      ent.heldItem = 0;
    }
    if (def.isChest && ent.invTotal > 0) {
      for (let i = 1; i < ITEM_COUNT; i++) {
        if (ent.inv[i] > 0) {
          this.consumed[i] += ent.inv[i];
          ent.inv[i] = 0;
        }
      }
      ent.invTotal = 0;
    }
    if (def.isMachine) {
      for (let i = 1; i < ITEM_COUNT; i++) {
        if (ent.inBuf[i] > 0) {
          this.consumed[i] += ent.inBuf[i];
          ent.inBuf[i] = 0;
        }
        if (ent.outBuf[i] > 0) {
          this.consumed[i] += ent.outBuf[i];
          ent.outBuf[i] = 0;
        }
      }
      ent.inTotal = 0;
      ent.outTotal = 0;
    }
  }

  removeEntity(id, allowIndestructible = false) {
    const ent = this.entities.get(id);
    if (!ent) return null;
    const def = BUILDINGS[ent.type];
    if (def.indestructible && !allowIndestructible) return null;

    this.reclaimEntityItems(ent);

    for (let dy = 0; dy < ent.h; dy++) {
      for (let dx = 0; dx < ent.w; dx++) {
        this.tileEnt[this.idx(ent.x + dx, ent.y + dy)] = -1;
      }
    }

    this.entities.delete(id);
    removeFromArray(this.entityList, ent);
    if (def.isSplitter) removeFromArray(this.splitters, ent);
    if (def.isInserter) removeFromArray(this.inserters, ent);
    if (def.isChest) removeFromArray(this.chests, ent);
    if (def.isMachine) removeFromArray(this.machines, ent);
    if (def.isPole) removeFromArray(this.poles, ent);

    this.topologyDirty = true;
    if (def.isPole || def.isMachine || def.isInserter) {
      this.powerDirty = true;
    }
    return ent;
  }

  rotateEntity(id, delta = 1) {
    const ent = this.entities.get(id);
    if (!ent) return false;
    const def = BUILDINGS[ent.type];
    if (!def.rotatable) return false;
    const newDir = (ent.dir + delta + 4) & 3;
    const newFp = getFootprint(ent.type, newDir);
    if (newFp.w !== ent.w || newFp.h !== ent.h) {
      // Check new footprint tiles (ignoring self)
      if (ent.x + newFp.w > this.w || ent.y + newFp.h > this.h) return false;
      for (let dy = 0; dy < newFp.h; dy++) {
        for (let dx = 0; dx < newFp.w; dx++) {
          const other = this.tileEnt[this.idx(ent.x + dx, ent.y + dy)];
          if (other !== -1 && other !== ent.id) return false;
        }
      }
      // Clear old footprint
      for (let dy = 0; dy < ent.h; dy++) {
        for (let dx = 0; dx < ent.w; dx++) {
          this.tileEnt[this.idx(ent.x + dx, ent.y + dy)] = -1;
        }
      }
      ent.w = newFp.w;
      ent.h = newFp.h;
      for (let dy = 0; dy < ent.h; dy++) {
        for (let dx = 0; dx < ent.w; dx++) {
          this.tileEnt[this.idx(ent.x + dx, ent.y + dy)] = ent.id;
        }
      }
    }
    ent.dir = newDir;
    this.topologyDirty = true;
    return true;
  }

  setRecipe(id, recipeId) {
    const ent = this.entities.get(id);
    if (!ent) return false;
    if (ent.type !== ENT_ASSEMBLER && ent.type !== ENT_FURNACE) return false;
    if (ent.recipeId === recipeId) return true;
    // Reclaim incompatible input items if changing recipe cleanly
    for (let i = 1; i < ITEM_COUNT; i++) {
      if (ent.inBuf[i] > 0) {
        this.consumed[i] += ent.inBuf[i];
        ent.inBuf[i] = 0;
      }
    }
    ent.inTotal = 0;
    ent.progress = 0;
    ent.recipeId = recipeId;
    return true;
  }
}

function removeFromArray(arr, item) {
  const idx = arr.indexOf(item);
  if (idx !== -1) {
    const last = arr.length - 1;
    if (idx !== last) arr[idx] = arr[last];
    arr.pop();
  }
}
