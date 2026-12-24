/* 02-world.js — Deterministic World state, entity registry, undo/redo, blueprint & save/load */
'use strict';

// Deterministic PRNG (Mulberry32)
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tileIdx(x, y) { return y * GRID_W + x; }
function inBounds(x, y) { return x >= 0 && y >= 0 && x < GRID_W && y < GRID_H; }

function createWorld(seed = 1337, sandboxMode = false) {
  const world = {
    seed: seed >>> 0,
    w: GRID_W,
    h: GRID_H,
    tick: 0,
    sandboxMode: !!sandboxMode,

    // Flat spatial grids
    oreKind: new Uint8Array(GRID_SIZE),
    oreAmount: new Int32Array(GRID_SIZE),
    entityGrid: new Int32Array(GRID_SIZE).fill(-1), // tile -> entityId
    tileKind: new Uint8Array(GRID_SIZE),            // tile -> ENT_* kind (0 if empty)
    tileDir: new Uint8Array(GRID_SIZE),             // tile -> dir (0..3)
    tileCurve: new Uint8Array(GRID_SIZE),           // 0=straight, 1=curveL, 2=curveR, 3=merge
    tileLine0: new Int32Array(GRID_SIZE).fill(-1),  // lane 0 TransportLine id
    tileLine1: new Int32Array(GRID_SIZE).fill(-1),  // lane 1 TransportLine id
    tileSegOff0: new Int32Array(GRID_SIZE),         // tile start offset in line 0
    tileSegOff1: new Int32Array(GRID_SIZE),         // tile start offset in line 1
    tileUgPair: new Int32Array(GRID_SIZE).fill(-1), // paired ug tile index
    powerNetGrid: new Int32Array(GRID_SIZE).fill(-1), // supply area -> power network id
    terrainDirty: true,

    // Entity storage (dense slots, freeList for reuse)
    entities: [],        // index = entityId, null if removed
    freeEntityIds: [],
    beltIds: [],         // all belt/ug tiles entityIds
    splitterIds: [],
    inserterIds: [],
    drillIds: [],
    furnaceIds: [],
    assemblerIds: [],
    chestIds: [],
    generatorIds: [],
    poleIds: [],
    labIds: [],
    siloIds: [],
    srcIds: [],
    sinkIds: [],

    // TransportLine graph (rebuilt cleanly on belt/splitter/ug changes)
    lines: [],
    lineOrder: [],       // downstream-first execution order
    mergeNodes: [],      // side-loading / T-junction connections
    splitterNodes: [],   // splitter transfer descriptors
    beltDirty: false,
    powerDirty: false,

    // Power networks
    powerNets: [],       // { id, demandKW, capacityKW, satisfaction, poles, generators, consumers }
    poleEdges: [],       // [ [eIdA, eIdB], ... ] for rendering overhead wires

    // Global progression & research
    activeTech: 'fast_logistics',
    techProgress: Object.create(null), // techId -> { [itemId]: count }
    unlockedTechs: Object.create(null),
    rocketLaunches: 0,
    launchAnimTick: 0,
    victoryDismissed: false,

    // Player inventory (used in play mode; sandbox/demo bypasses shortages)
    playerInv: Object.create(null),
    // Salvage items dropped when player deletes belts/machines (keeps conservation accurate in play mode)
    salvageCount: 0,

    // Conservation accounting (all exact integers!)
    stats: {
      produced: 0,
      consumed: 0,
      byItemProduced: new Int32Array(ITEMS.length),
      byItemConsumed: new Int32Array(ITEMS.length),
      // Ring buffer for SPM / rate calculation (1-second buckets, 60 buckets)
      prodWindow: new Int32Array(60),
      sciWindow: new Int32Array(60),
      windowTickAcc: 0,
      windowProdAcc: 0,
      windowSciAcc: 0,
      windowHead: 0,
    },

    // Undo / redo stacks (only used by player edits)
    undoStack: [],
    redoStack: [],

    // Live diagnostics cache (updated every 15 ticks or on overlay toggle)
    bottlenecks: {
      outputFull: 0,
      noInput: 0,
      noPower: 0,
      lowPower: 0,
      jammedBelts: 0,
      starvedBelts: 0,
    },

    // Ephemeral particle list (not serialized — visual only)
    particles: [],
    // Transient visual flags
    entityListDirty: true,
    nextEntityUid: 1,
    totalMachines: 0,
    totalItemsOnBelts: 0,
    totalItemsInMachines: 0,
    totalItemsInChests: 0,

    // Cached production speed multipliers from unlocked tech
    miningMult: 1000,   // permille (1000 = 1.0x)
    machineMult: 1000,  // permille
    genMult: 1000,      // permille
  };

  for (const t of TECHS) {
    world.techProgress[t.id] = {};
    world.unlockedTechs[t.id] = false;
  }

  return world;
}

function generateTerrain(world, richStarter = true) {
  const rng = mulberry32(world.seed ^ 0x9e3779b9);
  const cx = Math.floor(GRID_W / 2);
  const cy = Math.floor(GRID_H / 2);

  function stampPatch(ox, oy, rx, ry, kind, baseAmt) {
    for (let dy = -ry - 2; dy <= ry + 2; dy++) {
      for (let dx = -rx - 2; dx <= rx + 2; dx++) {
        const x = ox + dx, y = oy + dy;
        if (!inBounds(x, y)) continue;
        const n = (rng() - 0.5) * 0.42;
        const d = Math.hypot(dx / rx, dy / ry) + n;
        if (d <= 1.0) {
          const idx = tileIdx(x, y);
          world.oreKind[idx] = kind;
          const richness = Math.max(0.4, 1.25 - d * 0.7);
          world.oreAmount[idx] = Math.floor(baseAmt * richness);
        }
      }
    }
  }

  if (richStarter) {
    // Guaranteed rich starter patches near center (clear open corridor in middle for main factory)
    stampPatch(cx - 24, cy - 10, 6, 5, ORE_IRON, 40000);
    stampPatch(cx - 24, cy + 10, 6, 5, ORE_COPPER, 40000);
    stampPatch(cx - 10, cy + 20, 5, 4, ORE_COAL, 45000);
    stampPatch(cx + 12, cy + 20, 5, 4, ORE_STONE, 35000);
  }

  // Outer expansion patches spread across the 192x192 world
  const patches = [
    [cx - 56, cy - 38, 8, 7, ORE_IRON, 90000],
    [cx + 42, cy - 42, 8, 7, ORE_IRON, 90000],
    [cx - 58, cy + 36, 8, 6, ORE_COPPER, 85000],
    [cx + 46, cy + 34, 8, 6, ORE_COPPER, 85000],
    [cx - 6,  cy - 54, 7, 6, ORE_COAL, 90000],
    [cx + 52, cy - 4,  7, 6, ORE_COAL, 90000],
    [cx - 64, cy + 2,  6, 5, ORE_STONE, 75000],
    [cx + 4,  cy + 58, 7, 6, ORE_STONE, 75000],
    [cx - 42, cy - 68, 7, 6, ORE_IRON, 100000],
    [cx + 68, cy + 56, 7, 6, ORE_COPPER, 100000],
    [cx - 68, cy + 62, 7, 6, ORE_COAL, 100000],
    [cx + 66, cy - 64, 7, 6, ORE_IRON, 100000],
  ];
  for (const [ox, oy, rx, ry, k, amt] of patches) stampPatch(ox, oy, rx, ry, k, amt);
  world.terrainDirty = true;
}

function canPlaceEntity(world, kind, x, y, dir, allowReplaceBelt = false) {
  const tiles = getFootprintTiles(kind, x, y, dir);
  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i];
    if (!inBounds(t.x, t.y)) return false;
    const idx = tileIdx(t.x, t.y);
    const ex = world.entityGrid[idx];
    if (ex !== -1) {
      if (allowReplaceBelt && isPlainBeltKind(kind) && isPlainBeltKind(world.tileKind[idx])) {
        continue;
      }
      return false;
    }
  }
  return true;
}

function rebuildEntityLists(world) {
  world.beltIds.length = 0;
  world.splitterIds.length = 0;
  world.inserterIds.length = 0;
  world.drillIds.length = 0;
  world.furnaceIds.length = 0;
  world.assemblerIds.length = 0;
  world.chestIds.length = 0;
  world.generatorIds.length = 0;
  world.poleIds.length = 0;
  world.labIds.length = 0;
  world.siloIds.length = 0;
  world.srcIds.length = 0;
  world.sinkIds.length = 0;

  let machines = 0;
  for (let i = 0; i < world.entities.length; i++) {
    const e = world.entities[i];
    if (!e) continue;
    const k = e.kind;
    if (isBeltKind(k)) world.beltIds.push(e.id);
    else if (isSplitterKind(k)) { world.splitterIds.push(e.id); }
    else if (isInserterKind(k)) { world.inserterIds.push(e.id); machines++; }
    else if (k === ENT_DRILL) { world.drillIds.push(e.id); machines++; }
    else if (k === ENT_FURNACE) { world.furnaceIds.push(e.id); machines++; }
    else if (k === ENT_ASSEMBLER) { world.assemblerIds.push(e.id); machines++; }
    else if (k === ENT_CHEST) { world.chestIds.push(e.id); }
    else if (k === ENT_GENERATOR) { world.generatorIds.push(e.id); machines++; }
    else if (k === ENT_POLE) { world.poleIds.push(e.id); }
    else if (k === ENT_LAB) { world.labIds.push(e.id); machines++; }
    else if (k === ENT_SILO) { world.siloIds.push(e.id); machines++; }
    else if (k === ENT_SRC) world.srcIds.push(e.id);
    else if (k === ENT_SINK) world.sinkIds.push(e.id);
  }
  world.totalMachines = machines;
  world.entityListDirty = false;
}

function makeEntityObject(id, kind, x, y, dir, opts) {
  const e = {
    id,
    kind,
    x,
    y,
    dir: dir & 3,
    status: ST_IDLE,
    statusDetail: 0, // e.g., missing itemId or satisfaction permille
    powerNet: -1,
    progress: 0,
    activeTicks: 0,
    recipeId: (opts && opts.recipeId) || null,
    // Buffers (sparse plain arrays of [itemId, count] pairs? Use fixed small objects for clarity & speed)
    inBuf: null,
    outBuf: null,
    // Entity-specific fields
    heldItem: 0,
    insPhase: 0,      // 0=WAIT_PICKUP, 1=SWING_FWD, 2=WAIT_DROP, 3=SWING_BACK
    insProgress: 0,   // 0..swingScaled
    insFromX: 0, insFromY: 0,
    insToX: 0, insToY: 0,
    drillLane: 0,
    fuelItem: 0,
    fuelCount: 0,
    fuelTicksLeft: 0, // scaled by PWR_SCALE
    splitNextIn0: 0, splitNextOut0: 0,
    splitNextIn1: 0, splitNextOut1: 0,
    splitPriority: (opts && opts.splitPriority) || 0, // 0=balanced, 1=left, 2=right
    rocketParts: 0,
    // Test helpers
    srcItem: (opts && opts.srcItem) || ITEM_ID.iron_plate,
    srcLaneMask: (opts && opts.srcLaneMask !== undefined) ? opts.srcLaneMask : 3,
    sinkCount: 0,
    sinkByLane: [0, 0],
    // Track per-entity stats for diagnostics
    jamTicks: 0,
    starveTicks: 0,
  };

  if (kind === ENT_FURNACE || kind === ENT_ASSEMBLER || kind === ENT_LAB || kind === ENT_SILO || kind === ENT_CHEST) {
    e.inBuf = {};
    e.outBuf = {};
  }
  if (kind === ENT_DRILL) {
    e.outBuf = {};
  }
  return e;
}

function addEntity(world, kind, x, y, dir, opts = null) {
  dir = dir & 3;
  if (!canPlaceEntity(world, kind, x, y, dir, false)) return null;
  let id;
  if (world.freeEntityIds.length > 0) id = world.freeEntityIds.pop();
  else {
    id = world.entities.length;
    world.entities.push(null);
  }
  const e = makeEntityObject(id, kind, x, y, dir, opts);
  world.entities[id] = e;

  const tiles = getFootprintTiles(kind, x, y, dir);
  for (let i = 0; i < tiles.length; i++) {
    const idx = tileIdx(tiles[i].x, tiles[i].y);
    world.entityGrid[idx] = id;
    world.tileKind[idx] = kind;
    world.tileDir[idx] = dir;
    world.tileCurve[idx] = 0;
  }

  world.entityListDirty = true;
  if (isBeltKind(kind) || isSplitterKind(kind)) world.beltDirty = true;
  if (kind === ENT_POLE || kind === ENT_GENERATOR || ENTITY_SPECS[kind].powerKW > 0) world.powerDirty = true;
  return e;
}

function countBufMap(buf) {
  if (!buf) return 0;
  let s = 0;
  for (const k in buf) s += buf[k];
  return s;
}

function addToBuf(buf, itemId, count) {
  if (count <= 0) return;
  const k = itemId;
  buf[k] = (buf[k] || 0) + count;
}

function takeFromBuf(buf, itemId, count) {
  const cur = buf[itemId] || 0;
  if (cur < count) return false;
  if (cur === count) delete buf[itemId];
  else buf[itemId] = cur - count;
  return true;
}

// Removes an entity and returns salvaged items (from its buffers + held item + any items on belt tiles if belt removed)
function removeEntity(world, id, salvageToPlayer = true) {
  const e = world.entities[id];
  if (!e) return null;

  // If removing a belt/ug, force belt rebuild first so its items get mapped/salvaged cleanly
  const salvaged = {};
  if (e.heldItem) {
    salvaged[e.heldItem] = (salvaged[e.heldItem] || 0) + 1;
    e.heldItem = 0;
  }
  if (e.inBuf) {
    for (const k in e.inBuf) salvaged[k] = (salvaged[k] || 0) + e.inBuf[k];
    e.inBuf = {};
  }
  if (e.outBuf) {
    for (const k in e.outBuf) salvaged[k] = (salvaged[k] || 0) + e.outBuf[k];
    e.outBuf = {};
  }
  if (e.fuelCount > 0 && e.fuelItem) {
    salvaged[e.fuelItem] = (salvaged[e.fuelItem] || 0) + e.fuelCount;
    e.fuelCount = 0;
  }

  // If removing a belt tile, collect items currently sitting on this tile before deleting tile grid
  if (isBeltKind(e.kind)) {
    const idx = tileIdx(e.x, e.y);
    const items = extractItemsOnTile(world, idx);
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      salvaged[it] = (salvaged[it] || 0) + 1;
    }
  }

  const tiles = getFootprintTiles(e.kind, e.x, e.y, e.dir);
  for (let i = 0; i < tiles.length; i++) {
    const idx = tileIdx(tiles[i].x, tiles[i].y);
    world.entityGrid[idx] = -1;
    world.tileKind[idx] = 0;
    world.tileDir[idx] = 0;
    world.tileCurve[idx] = 0;
    world.tileLine0[idx] = -1;
    world.tileLine1[idx] = -1;
    world.tileUgPair[idx] = -1;
  }

  world.entities[id] = null;
  world.freeEntityIds.push(id);
  world.entityListDirty = true;
  if (isBeltKind(e.kind) || isSplitterKind(e.kind)) world.beltDirty = true;
  if (e.kind === ENT_POLE || e.kind === ENT_GENERATOR || ENTITY_SPECS[e.kind].powerKW > 0) world.powerDirty = true;

  if (salvageToPlayer) {
    for (const k in salvaged) {
      world.playerInv[k] = (world.playerInv[k] || 0) + salvaged[k];
      world.salvageCount += salvaged[k];
    }
  }
  return { entity: e, salvaged };
}

function addProduced(world, itemId, count = 1) {
  world.stats.produced += count;
  world.stats.byItemProduced[itemId] += count;
  world.stats.windowProdAcc += count;
}

function addConsumed(world, itemId, count = 1) {
  world.stats.consumed += count;
  world.stats.byItemConsumed[itemId] += count;
  if (itemId === ITEM_ID.sci_red || itemId === ITEM_ID.sci_green || itemId === ITEM_ID.sci_blue) {
    world.stats.windowSciAcc += count;
  }
}

function unlockTech(world, techId) {
  if (world.unlockedTechs[techId]) return;
  world.unlockedTechs[techId] = true;
  if (techId === 'steel_processing') world.miningMult = 1300;
  if (techId === 'factory_boost') {
    world.machineMult = 1400;
    world.genMult = 1500;
    world.powerDirty = true;
  }
  // Auto-select next incomplete tech
  if (world.activeTech === techId) {
    world.activeTech = null;
    for (const t of TECHS) {
      if (!world.unlockedTechs[t.id]) { world.activeTech = t.id; break; }
    }
  }
}

function grantAllTechs(world) {
  for (const t of TECHS) unlockTech(world, t.id);
}

// Undo/Redo action helpers
function pushUndo(world, action) {
  world.undoStack.push(action);
  if (world.undoStack.length > 80) world.undoStack.shift();
  world.redoStack.length = 0;
}

function applyUndoEntry(world, entry, isRedo) {
  const ops = isRedo ? entry.ops : [...entry.ops].reverse();
  for (const op of ops) {
    const type = isRedo ? op.type : op.invType;
    if (type === 'add') {
      const target = isRedo ? op.after : op.before;
      if (target) {
        addEntity(world, target.kind, target.x, target.y, target.dir, {
          recipeId: target.recipeId,
          splitPriority: target.splitPriority,
        });
      }
    } else if (type === 'remove') {
      const target = isRedo ? op.before : op.after;
      if (target) {
        const idx = tileIdx(target.x, target.y);
        const eid = world.entityGrid[idx];
        if (eid !== -1) removeEntity(world, eid, true);
      }
    } else if (type === 'mutate') {
      const target = isRedo ? op.after : op.before;
      const idx = tileIdx(target.x, target.y);
      const eid = world.entityGrid[idx];
      if (eid !== -1) {
        const e = world.entities[eid];
        if (e) {
          if (e.dir !== target.dir) {
            e.dir = target.dir;
            world.tileDir[idx] = target.dir;
            if (isBeltKind(e.kind) || isSplitterKind(e.kind)) world.beltDirty = true;
          }
          e.recipeId = target.recipeId;
          e.splitPriority = target.splitPriority || 0;
        }
      }
    }
  }
  if (world.beltDirty) rebuildBeltNetwork(world);
  if (world.powerDirty) rebuildPowerNetworks(world);
}

function undoLast(world) {
  if (world.undoStack.length === 0) return false;
  const entry = world.undoStack.pop();
  applyUndoEntry(world, entry, false);
  world.redoStack.push(entry);
  return true;
}

function redoLast(world) {
  if (world.redoStack.length === 0) return false;
  const entry = world.redoStack.pop();
  applyUndoEntry(world, entry, true);
  world.undoStack.push(entry);
  return true;
}

// Blueprint rotation helper (rotates relative offsets 90 deg clockwise around (0,0) and re-normalizes)
function rotateBlueprint(bp, stepsCW = 1) {
  stepsCW = ((stepsCW % 4) + 4) % 4;
  if (stepsCW === 0 || !bp) return bp;
  const rotated = bp.entities.map((it) => {
    let x = it.rx, y = it.ry, d = it.dir;
    const fp0 = getFootprint(it.kind, d);
    // Rotate bounding box corners accurately for multi-tile machines (2x2, 2x1, 3x3)
    for (let s = 0; s < stepsCW; s++) {
      const f = getFootprint(it.kind, d);
      const nx = -(y + f.h - 1);
      const ny = x;
      x = nx;
      y = ny;
      d = (d + 1) & 3;
    }
    void fp0;
    return { kind: it.kind, rx: x, ry: y, dir: d, recipeId: it.recipeId || null, splitPriority: it.splitPriority || 0 };
  });
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const it of rotated) {
    const f = getFootprint(it.kind, it.dir);
    if (it.rx < minX) minX = it.rx;
    if (it.ry < minY) minY = it.ry;
    if (it.rx + f.w > maxX) maxX = it.rx + f.w;
    if (it.ry + f.h > maxY) maxY = it.ry + f.h;
  }
  for (const it of rotated) { it.rx -= minX; it.ry -= minY; }
  return { w: maxX - minX, h: maxY - minY, entities: rotated };
}

function captureBlueprint(world, x0, y0, x1, y1) {
  const minX = Math.max(0, Math.min(x0, x1));
  const minY = Math.max(0, Math.min(y0, y1));
  const maxX = Math.min(GRID_W - 1, Math.max(x0, x1));
  const maxY = Math.min(GRID_H - 1, Math.max(y0, y1));
  const seen = new Set();
  const entities = [];
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const eid = world.entityGrid[tileIdx(x, y)];
      if (eid === -1 || seen.has(eid)) continue;
      seen.add(eid);
      const e = world.entities[eid];
      if (!e || e.kind === ENT_SRC || e.kind === ENT_SINK) continue;
      entities.push({
        kind: e.kind,
        rx: e.x - minX,
        ry: e.y - minY,
        dir: e.dir,
        recipeId: e.recipeId || null,
        splitPriority: e.splitPriority || 0,
      });
    }
  }
  if (entities.length === 0) return null;
  let bx = Infinity, by = Infinity, ex = -Infinity, ey = -Infinity;
  for (const it of entities) {
    const f = getFootprint(it.kind, it.dir);
    if (it.rx < bx) bx = it.rx;
    if (it.ry < by) by = it.ry;
    if (it.rx + f.w > ex) ex = it.rx + f.w;
    if (it.ry + f.h > ey) ey = it.ry + f.h;
  }
  for (const it of entities) { it.rx -= bx; it.ry -= by; }
  return { w: ex - bx, h: ey - by, entities };
}

// Complete deterministic serialization (used by Save/Load AND ?verify=1 determinism test!)
function serializeWorld(world) {
  // Ensure clean topology before snapshotting
  if (world.beltDirty) rebuildBeltNetwork(world);
  if (world.powerDirty) rebuildPowerNetworks(world);
  if (world.entityListDirty) rebuildEntityLists(world);

  // Sparse non-zero ore tiles (much smaller than 36k array!)
  const ores = [];
  for (let i = 0; i < GRID_SIZE; i++) {
    if (world.oreKind[i] !== 0) ores.push(i, world.oreKind[i], world.oreAmount[i]);
  }

  const ents = [];
  for (let i = 0; i < world.entities.length; i++) {
    const e = world.entities[i];
    if (!e) { ents.push(null); continue; }
    ents.push([
      e.id, e.kind, e.x, e.y, e.dir, e.status, e.statusDetail, e.powerNet,
      e.progress, e.activeTicks, e.recipeId,
      e.inBuf ? Object.entries(e.inBuf).sort((a, b) => (+a[0]) - (+b[0])) : null,
      e.outBuf ? Object.entries(e.outBuf).sort((a, b) => (+a[0]) - (+b[0])) : null,
      e.heldItem, e.insPhase, e.insProgress, e.insFromX, e.insFromY, e.insToX, e.insToY,
      e.drillLane, e.fuelItem, e.fuelCount, e.fuelTicksLeft,
      e.splitNextIn0, e.splitNextOut0, e.splitNextIn1, e.splitNextOut1, e.splitPriority,
      e.rocketParts, e.srcItem, e.srcLaneMask, e.sinkCount, e.sinkByLane[0], e.sinkByLane[1],
      e.jamTicks, e.starveTicks,
    ]);
  }

  // Exact TransportLine state (preserves every item, exact gap, exact compression pointer, exact ring state!)
  const lines = [];
  for (let i = 0; i < world.lines.length; i++) {
    const L = world.lines[i];
    const items = [];
    const gaps = [];
    for (let k = 0; k < L.count; k++) {
      const p = (L.head + k) % L.cap;
      items.push(L.items[p]);
      gaps.push(L.gaps[p]);
    }
    lines.push([
      L.id, L.lane, L.len, L.speed, L.frontGap, L.tailGap, L.compressedCount,
      L.nextLineId, L.lastMoveBudget, L.count, items, gaps,
      L.segs.map((s) => [s.idx, s.x, s.y, s.dir, s.kind, s.start, s.len, s.ug, s.ugEndIdx]),
    ]);
  }

  // Exact mergeNodes and splitterNodes toggle bits
  const mergeState = world.mergeNodes.map((m) => [m.outLineId, m.toggle, m.straightLineId, m.sideLineIds]);
  const splitState = world.splitterNodes.map((s) => [s.eid, s.inL0, s.inL1, s.inR0, s.inR1, s.outL0, s.outL1, s.outR0, s.outR1]);

  // Exact tile grid mappings for belts
  const tileMap = [];
  for (let i = 0; i < GRID_SIZE; i++) {
    if (world.tileKind[i] !== 0) {
      tileMap.push(i, world.tileCurve[i], world.tileLine0[i], world.tileSegOff0[i], world.tileLine1[i], world.tileSegOff1[i], world.tileUgPair[i]);
    }
  }

  return {
    v: 1,
    seed: world.seed,
    tick: world.tick,
    sandboxMode: world.sandboxMode,
    ores,
    ents,
    freeEntityIds: world.freeEntityIds.slice(),
    lines,
    lineOrder: world.lineOrder.slice(),
    mergeState,
    splitState,
    tileMap,
    activeTech: world.activeTech,
    techProgress: world.techProgress,
    unlockedTechs: world.unlockedTechs,
    rocketLaunches: world.rocketLaunches,
    launchAnimTick: world.launchAnimTick,
    playerInv: world.playerInv,
    salvageCount: world.salvageCount,
    miningMult: world.miningMult,
    machineMult: world.machineMult,
    genMult: world.genMult,
    stats: {
      produced: world.stats.produced,
      consumed: world.stats.consumed,
      byItemProduced: Array.from(world.stats.byItemProduced),
      byItemConsumed: Array.from(world.stats.byItemConsumed),
      prodWindow: Array.from(world.stats.prodWindow),
      sciWindow: Array.from(world.stats.sciWindow),
      windowTickAcc: world.stats.windowTickAcc,
      windowProdAcc: world.stats.windowProdAcc,
      windowSciAcc: world.stats.windowSciAcc,
      windowHead: world.stats.windowHead,
    },
  };
}

function deserializeWorld(data) {
  const world = createWorld(data.seed, data.sandboxMode);
  world.tick = data.tick;
  world.activeTech = data.activeTech;
  world.techProgress = JSON.parse(JSON.stringify(data.techProgress));
  world.unlockedTechs = JSON.parse(JSON.stringify(data.unlockedTechs));
  world.rocketLaunches = data.rocketLaunches || 0;
  world.launchAnimTick = data.launchAnimTick || 0;
  world.playerInv = JSON.parse(JSON.stringify(data.playerInv || {}));
  world.salvageCount = data.salvageCount || 0;
  world.miningMult = data.miningMult || 1000;
  world.machineMult = data.machineMult || 1000;
  world.genMult = data.genMult || 1000;

  // Restore ores
  for (let i = 0; i < data.ores.length; i += 3) {
    const idx = data.ores[i];
    world.oreKind[idx] = data.ores[i + 1];
    world.oreAmount[idx] = data.ores[i + 2];
  }

  // Restore entities
  world.entities = new Array(data.ents.length);
  for (let i = 0; i < data.ents.length; i++) {
    const row = data.ents[i];
    if (!row) { world.entities[i] = null; continue; }
    const [
      id, kind, x, y, dir, status, statusDetail, powerNet,
      progress, activeTicks, recipeId,
      inEntries, outEntries,
      heldItem, insPhase, insProgress, insFromX, insFromY, insToX, insToY,
      drillLane, fuelItem, fuelCount, fuelTicksLeft,
      splitNextIn0, splitNextOut0, splitNextIn1, splitNextOut1, splitPriority,
      rocketParts, srcItem, srcLaneMask, sinkCount, sbl0, sbl1,
      jamTicks, starveTicks,
    ] = row;
    const e = makeEntityObject(id, kind, x, y, dir, { recipeId, splitPriority, srcItem, srcLaneMask });
    e.status = status; e.statusDetail = statusDetail; e.powerNet = powerNet;
    e.progress = progress; e.activeTicks = activeTicks;
    if (inEntries) {
      e.inBuf = {};
      for (const [k, v] of inEntries) e.inBuf[k] = v;
    } else e.inBuf = null;
    if (outEntries) {
      e.outBuf = {};
      for (const [k, v] of outEntries) e.outBuf[k] = v;
    } else e.outBuf = null;
    e.heldItem = heldItem; e.insPhase = insPhase; e.insProgress = insProgress;
    e.insFromX = insFromX; e.insFromY = insFromY; e.insToX = insToX; e.insToY = insToY;
    e.drillLane = drillLane; e.fuelItem = fuelItem; e.fuelCount = fuelCount; e.fuelTicksLeft = fuelTicksLeft;
    e.splitNextIn0 = splitNextIn0; e.splitNextOut0 = splitNextOut0;
    e.splitNextIn1 = splitNextIn1; e.splitNextOut1 = splitNextOut1;
    e.rocketParts = rocketParts; e.sinkCount = sinkCount;
    e.sinkByLane = [sbl0, sbl1];
    e.jamTicks = jamTicks; e.starveTicks = starveTicks;
    world.entities[id] = e;

    const tiles = getFootprintTiles(kind, x, y, dir);
    for (let t = 0; t < tiles.length; t++) {
      const idx = tileIdx(tiles[t].x, tiles[t].y);
      world.entityGrid[idx] = id;
      world.tileKind[idx] = kind;
      world.tileDir[idx] = dir;
    }
  }
  world.freeEntityIds = data.freeEntityIds.slice();
  rebuildEntityLists(world);

  // Restore exact TransportLines (no topology re-guessing so byte-for-byte determinism holds!)
  world.lines = new Array(data.lines.length);
  for (let i = 0; i < data.lines.length; i++) {
    const [
      id, lane, len, speed, frontGap, tailGap, compressedCount,
      nextLineId, lastMoveBudget, count, items, gaps, segRows,
    ] = data.lines[i];
    const cap = Math.max(8, items.length + 8);
    const L = createTransportLine(id, lane, len, speed, cap);
    L.frontGap = frontGap;
    L.tailGap = tailGap;
    L.compressedCount = compressedCount;
    L.nextLineId = nextLineId;
    L.lastMoveBudget = lastMoveBudget;
    L.count = count;
    L.head = 0;
    for (let k = 0; k < count; k++) {
      L.items[k] = items[k];
      L.gaps[k] = gaps[k];
    }
    L.segs = segRows.map(([idx, x, y, dir, kind, start, slen, ug, ugEndIdx]) => ({
      idx, x, y, dir, kind, start, len: slen, ug: !!ug, ugEndIdx,
    }));
    world.lines[i] = L;
  }
  world.lineOrder = data.lineOrder.slice();
  world.mergeNodes = data.mergeState.map(([outLineId, toggle, straightLineId, sideLineIds]) => ({
    outLineId, toggle, straightLineId, sideLineIds: sideLineIds.slice(),
  }));
  world.splitterNodes = data.splitState.map(([eid, inL0, inL1, inR0, inR1, outL0, outL1, outR0, outR1]) => ({
    eid, inL0, inL1, inR0, inR1, outL0, outL1, outR0, outR1,
  }));

  for (let i = 0; i < data.tileMap.length; i += 7) {
    const idx = data.tileMap[i];
    world.tileCurve[idx] = data.tileMap[i + 1];
    world.tileLine0[idx] = data.tileMap[i + 2];
    world.tileSegOff0[idx] = data.tileMap[i + 3];
    world.tileLine1[idx] = data.tileMap[i + 4];
    world.tileSegOff1[idx] = data.tileMap[i + 5];
    world.tileUgPair[idx] = data.tileMap[i + 6];
  }

  // Stats
  world.stats.produced = data.stats.produced;
  world.stats.consumed = data.stats.consumed;
  world.stats.byItemProduced.set(data.stats.byItemProduced);
  world.stats.byItemConsumed.set(data.stats.byItemConsumed);
  world.stats.prodWindow.set(data.stats.prodWindow);
  world.stats.sciWindow.set(data.stats.sciWindow);
  world.stats.windowTickAcc = data.stats.windowTickAcc;
  world.stats.windowProdAcc = data.stats.windowProdAcc;
  world.stats.windowSciAcc = data.stats.windowSciAcc;
  world.stats.windowHead = data.stats.windowHead;

  world.beltDirty = false;
  world.powerDirty = true;
  rebuildPowerNetworks(world);
  world.terrainDirty = true;
  return world;
}

// Fast FNV-1a canonical hash over serialized state (used in determinism test)
function hashString(str) {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c ^ (i & 255);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return ((h1 >>> 0).toString(16).padStart(8, '0')) + ((h2 >>> 0).toString(16).padStart(8, '0'));
}
