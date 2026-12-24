/* 04-sim.js — Power networks, drills, furnaces, assemblers, inserters, labs, silo, conservation audit */
'use strict';

// Rebuilds connected power networks across poles, generators, and powered machines
function rebuildPowerNetworks(world) {
  if (world.entityListDirty) rebuildEntityLists(world);

  world.powerNetGrid.fill(-1);
  world.powerNets = [];
  world.poleEdges = [];

  const poles = world.poleIds;
  const n = poles.length;
  if (n === 0) {
    // Everything unpowered
    for (let i = 0; i < world.entities.length; i++) {
      const e = world.entities[i];
      if (e) e.powerNet = -1;
    }
    world.powerDirty = false;
    return;
  }

  // Adjacency for overhead copper wires (Euclidean distance <= wireRange = 8)
  const rangeSq = 64;
  const adj = new Array(n);
  for (let i = 0; i < n; i++) adj[i] = [];
  for (let i = 0; i < n; i++) {
    const a = world.entities[poles[i]];
    if (!a) continue;
    for (let j = i + 1; j < n; j++) {
      const b = world.entities[poles[j]];
      if (!b) continue;
      const dx = a.x - b.x, dy = a.y - b.y;
      if (dx * dx + dy * dy <= rangeSq) {
        adj[i].push(j);
        adj[j].push(i);
        world.poleEdges.push([a.id, b.id]);
      }
    }
  }

  // Connected components via BFS
  const visited = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (visited[i]) continue;
    const netId = world.powerNets.length;
    const net = {
      id: netId,
      demandKW: 0,
      capacityKW: 0,
      satisfaction: PWR_SCALE, // permille 0..1000
      poles: [],
      generators: [],
      consumers: [],
    };
    const queue = [i];
    visited[i] = 1;
    while (queue.length > 0) {
      const u = queue.shift();
      const pe = world.entities[poles[u]];
      if (!pe) continue;
      pe.powerNet = netId;
      net.poles.push(pe.id);
      const r = ENTITY_SPECS[ENT_POLE].supplyRadius;
      const x0 = Math.max(0, pe.x - r), x1 = Math.min(GRID_W - 1, pe.x + r);
      const y0 = Math.max(0, pe.y - r), y1 = Math.min(GRID_H - 1, pe.y + r);
      for (let y = y0; y <= y1; y++) {
        const base = y * GRID_W;
        for (let x = x0; x <= x1; x++) {
          if (world.powerNetGrid[base + x] === -1) world.powerNetGrid[base + x] = netId;
        }
      }
      for (let k = 0; k < adj[u].length; k++) {
        const v = adj[u][k];
        if (!visited[v]) {
          visited[v] = 1;
          queue.push(v);
        }
      }
    }
    world.powerNets.push(net);
  }

  // Assign generators and consumers to their overlapping power network
  const assignNet = (ids, bucketName) => {
    for (let i = 0; i < ids.length; i++) {
      const e = world.entities[ids[i]];
      if (!e) continue;
      const fp = getFootprint(e.kind, e.dir);
      let found = -1;
      for (let dy = 0; dy < fp.h && found === -1; dy++) {
        for (let dx = 0; dx < fp.w; dx++) {
          const idx = tileIdx(e.x + dx, e.y + dy);
          if (world.powerNetGrid[idx] !== -1) { found = world.powerNetGrid[idx]; break; }
        }
      }
      e.powerNet = found;
      if (found !== -1) world.powerNets[found][bucketName].push(e.id);
    }
  };
  assignNet(world.generatorIds, 'generators');
  assignNet(world.drillIds, 'consumers');
  assignNet(world.furnaceIds, 'consumers');
  assignNet(world.assemblerIds, 'consumers');
  assignNet(world.inserterIds, 'consumers');
  assignNet(world.labIds, 'consumers');
  assignNet(world.siloIds, 'consumers');

  world.powerDirty = false;
}

// Updates power network satisfaction & burns generator fuel proportional to load (exact integers!)
function tickPower(world) {
  const nets = world.powerNets;
  const genUnitKW = Math.floor((ENTITY_SPECS[ENT_GENERATOR].genKW * world.genMult) / 1000);
  const fuelBurnTotal = ITEMS[ITEM_ID.coal].fuelTicks * PWR_SCALE; // 240,000

  for (let ni = 0; ni < nets.length; ni++) {
    const net = nets[ni];
    let capKW = 0;
    let activeGens = 0;
    for (let i = 0; i < net.generators.length; i++) {
      const g = world.entities[net.generators[i]];
      if (!g) continue;
      if (g.fuelTicksLeft > 0 || g.fuelCount > 0) {
        capKW += genUnitKW;
        activeGens++;
        g.status = ST_WORKING;
      } else {
        g.status = ST_NO_FUEL;
      }
    }

    let demandKW = 0;
    for (let i = 0; i < net.consumers.length; i++) {
      const c = world.entities[net.consumers[i]];
      if (!c) continue;
      const spec = ENTITY_SPECS[c.kind];
      // Working / waiting-for-fuel machines draw full rated power; idle/blocked draw 15% standby
      if (c.status === ST_WORKING || c.status === ST_LOW_POWER || c.status === ST_NO_POWER) {
        demandKW += spec.powerKW;
      } else {
        demandKW += Math.floor((spec.powerKW * 15) / 100);
      }
    }

    net.capacityKW = capKW;
    net.demandKW = demandKW;
    if (demandKW <= 0) {
      net.satisfaction = capKW > 0 ? PWR_SCALE : 0;
    } else if (capKW <= 0) {
      net.satisfaction = 0;
    } else if (capKW >= demandKW) {
      net.satisfaction = PWR_SCALE;
    } else {
      net.satisfaction = Math.floor((capKW * PWR_SCALE) / demandKW);
    }

    // Burn coal proportionally across active generators
    if (activeGens > 0 && demandKW > 0) {
      const loadPermille = capKW > 0 ? Math.min(PWR_SCALE, Math.floor((demandKW * PWR_SCALE) / capKW)) : PWR_SCALE;
      const perGenBurn = Math.max(1, loadPermille);
      for (let i = 0; i < net.generators.length; i++) {
        const g = world.entities[net.generators[i]];
        if (!g) continue;
        if (g.fuelTicksLeft <= 0 && g.fuelCount > 0) {
          g.fuelCount--;
          addConsumed(world, g.fuelItem || ITEM_ID.coal, 1);
          g.fuelTicksLeft += fuelBurnTotal;
        }
        if (g.fuelTicksLeft > 0) {
          g.fuelTicksLeft = Math.max(0, g.fuelTicksLeft - perGenBurn);
          g.activeTicks++;
          g.statusDetail = loadPermille;
        }
      }
    } else if (activeGens === 0) {
      for (let i = 0; i < net.generators.length; i++) {
        const g = world.entities[net.generators[i]];
        if (g) g.statusDetail = 0;
      }
    }
  }

  // Unconnected generators report NO_FUEL or IDLE
  for (let i = 0; i < world.generatorIds.length; i++) {
    const g = world.entities[world.generatorIds[i]];
    if (!g || g.powerNet !== -1) continue;
    g.status = (g.fuelTicksLeft > 0 || g.fuelCount > 0) ? ST_IDLE : ST_NO_FUEL;
    g.statusDetail = 0;
  }
}

function getSatisfaction(world, e) {
  if (e.powerNet === -1) return 0;
  const net = world.powerNets[e.powerNet];
  return net ? net.satisfaction : 0;
}

// Helper: try placing an item directly onto a belt tile (either lane, preferring `prefLane`)
function tryDropOnBeltTile(world, tx, ty, itemId, prefLane) {
  if (!inBounds(tx, ty)) return false;
  const idx = tileIdx(tx, ty);
  if (!isBeltKind(world.tileKind[idx])) return false;
  const lanes = prefLane === 1 ? [1, 0] : [0, 1];
  for (let k = 0; k < 2; k++) {
    const lane = lanes[k];
    const lid = lane === 0 ? world.tileLine0[idx] : world.tileLine1[idx];
    if (lid === -1) continue;
    const L = world.lines[lid];
    const segOff = lane === 0 ? world.tileSegOff0[idx] : world.tileSegOff1[idx];
    let segLen = TILE_LEN;
    const c = world.tileCurve[idx];
    if (c === 1) segLen = lane === 0 ? CURVE_INNER_LEN : CURVE_OUTER_LEN;
    else if (c === 2) segLen = lane === 0 ? CURVE_OUTER_LEN : CURVE_INNER_LEN;
    if (tryInsertItemInRange(L, itemId, segOff, segOff + segLen)) return true;
  }
  return false;
}

// Helper: try dropping item onto a SPECIFIC lane of a belt tile (used by inserters!)
function tryDropOnBeltLane(world, tx, ty, itemId, lane) {
  if (!inBounds(tx, ty)) return false;
  const idx = tileIdx(tx, ty);
  if (!isBeltKind(world.tileKind[idx])) return false;
  const lid = lane === 0 ? world.tileLine0[idx] : world.tileLine1[idx];
  if (lid === -1) return false;
  const L = world.lines[lid];
  const segOff = lane === 0 ? world.tileSegOff0[idx] : world.tileSegOff1[idx];
  let segLen = TILE_LEN;
  const c = world.tileCurve[idx];
  if (c === 1) segLen = lane === 0 ? CURVE_INNER_LEN : CURVE_OUTER_LEN;
  else if (c === 2) segLen = lane === 0 ? CURVE_OUTER_LEN : CURVE_INNER_LEN;
  return tryInsertItemInRange(L, itemId, segOff, segOff + segLen);
}

// Determine which lane an inserter facing `insDir` drops onto for a belt facing `beltDir` (Factorio rule: far side!)
function inserterTargetBeltLane(insDir, beltDir) {
  if (beltDir === insDir || beltDir === DIR_OPP[insDir]) return 1; // parallel: right lane
  if (beltDir === DIR_RIGHT[insDir]) return 0; // belt moves right across inserter -> far side is left of belt (lane 0)
  return 1; // belt moves left across inserter -> far side is right of belt (lane 1)
}

// Mining drill output port coordinates (2 tiles wide in front of drill)
function getDrillOutPorts(e) {
  const d = e.dir;
  if (d === 0) return [{ x: e.x, y: e.y - 1 }, { x: e.x + 1, y: e.y - 1 }];
  if (d === 1) return [{ x: e.x + 2, y: e.y }, { x: e.x + 2, y: e.y + 1 }];
  if (d === 2) return [{ x: e.x, y: e.y + 2 }, { x: e.x + 1, y: e.y + 2 }];
  return [{ x: e.x - 1, y: e.y }, { x: e.x - 1, y: e.y + 1 }];
}

function tryOutputDrillItem(world, e, itemId) {
  const ports = getDrillOutPorts(e);
  for (let p = 0; p < 2; p++) {
    const port = ports[(e.drillLane + p) & 1];
    if (!inBounds(port.x, port.y)) continue;
    const idx = tileIdx(port.x, port.y);
    const tk = world.tileKind[idx];
    if (isBeltKind(tk)) {
      if (tryDropOnBeltTile(world, port.x, port.y, itemId, e.drillLane & 1)) {
        e.drillLane = (e.drillLane + 1) & 1;
        return true;
      }
    } else if (tk === ENT_CHEST) {
      const ch = world.entities[world.entityGrid[idx]];
      if (ch && countBufMap(ch.inBuf) < MAX_CHEST_ITEMS) {
        addToBuf(ch.inBuf, itemId, 1);
        return true;
      }
    } else if (tk === ENT_FURNACE) {
      const fn = world.entities[world.entityGrid[idx]];
      if (fn && FURNACE_INPUT_TO_RECIPE[itemId] && (fn.inBuf[itemId] || 0) < 8) {
        addToBuf(fn.inBuf, itemId, 1);
        return true;
      }
    }
  }
  return false;
}

function tickDrills(world) {
  const mineTarget = ENTITY_SPECS[ENT_DRILL].mineTicks * PWR_SCALE;
  const ids = world.drillIds;
  for (let i = 0; i < ids.length; i++) {
    const e = world.entities[ids[i]];
    if (!e) continue;

    // First flush buffered output item if any
    let outCount = 0;
    for (const k in e.outBuf) {
      const iid = +k;
      if (e.outBuf[k] > 0) {
        if (tryOutputDrillItem(world, e, iid)) takeFromBuf(e.outBuf, iid, 1);
        else outCount += e.outBuf[k];
      }
    }

    // Find available ore beneath 2x2 footprint
    let oreIdx = -1;
    for (let dy = 0; dy < 2 && oreIdx === -1; dy++) {
      for (let dx = 0; dx < 2; dx++) {
        const tx = e.x + dx, ty = e.y + dy;
        if (!inBounds(tx, ty)) continue;
        const idx = tileIdx(tx, ty);
        if (world.oreKind[idx] !== 0 && world.oreAmount[idx] > 0) { oreIdx = idx; break; }
      }
    }
    if (oreIdx === -1) { e.status = ST_NO_ORE; e.starveTicks++; continue; }
    if (outCount >= 2) { e.status = ST_OUTPUT_FULL; e.jamTicks++; continue; }

    const sat = getSatisfaction(world, e);
    if (sat <= 0) { e.status = ST_NO_POWER; e.statusDetail = 0; continue; }

    e.status = sat < 990 ? ST_LOW_POWER : ST_WORKING;
    e.statusDetail = sat;
    const rate = Math.floor((sat * world.miningMult) / PWR_SCALE);
    e.progress += rate;
    e.activeTicks++;
    if (e.progress >= mineTarget) {
      e.progress -= mineTarget;
      const ok = world.oreKind[oreIdx];
      const itemId = ITEM_ID[ORE_TO_ITEM[ok]];
      world.oreAmount[oreIdx]--;
      if (world.oreAmount[oreIdx] <= 0) {
        world.oreKind[oreIdx] = 0;
        world.oreAmount[oreIdx] = 0;
        world.terrainDirty = true;
      }
      addProduced(world, itemId, 1);
      if (!tryOutputDrillItem(world, e, itemId)) {
        addToBuf(e.outBuf, itemId, 1);
      }
    }
  }
}

function tickFurnaces(world) {
  const ids = world.furnaceIds;
  for (let i = 0; i < ids.length; i++) {
    const e = world.entities[ids[i]];
    if (!e) continue;

    // Pick recipe matching current input buffer
    let rec = e.recipeId ? RECIPE_BY_ID[e.recipeId] : null;
    if (!rec || (e.inBuf[rec.inIds[0]] || 0) < rec.inCounts[0]) {
      let found = null;
      for (const k in e.inBuf) {
        const cand = FURNACE_INPUT_TO_RECIPE[+k];
        if (cand && e.inBuf[k] > 0) { found = cand; break; }
      }
      if (found) { rec = found; e.recipeId = found.id; }
    }
    if (!rec) { e.status = ST_NO_INPUT; e.statusDetail = 0; e.starveTicks++; continue; }

    const outId = rec.outIds[0];
    const outCnt = rec.outCounts[0];
    if ((e.outBuf[outId] || 0) >= outCnt * 6) {
      e.status = ST_OUTPUT_FULL;
      e.statusDetail = outId;
      e.jamTicks++;
      continue;
    }
    if ((e.inBuf[rec.inIds[0]] || 0) < rec.inCounts[0]) {
      e.status = ST_NO_INPUT;
      e.statusDetail = rec.inIds[0];
      e.starveTicks++;
      continue;
    }

    const sat = getSatisfaction(world, e);
    if (sat <= 0) { e.status = ST_NO_POWER; e.statusDetail = 0; continue; }

    e.status = sat < 990 ? ST_LOW_POWER : ST_WORKING;
    e.statusDetail = sat;
    const rate = Math.floor((sat * world.machineMult) / PWR_SCALE);
    e.progress += rate;
    e.activeTicks++;
    const need = rec.ticks * PWR_SCALE;
    if (e.progress >= need) {
      e.progress -= need;
      takeFromBuf(e.inBuf, rec.inIds[0], rec.inCounts[0]);
      addConsumed(world, rec.inIds[0], rec.inCounts[0]);
      addToBuf(e.outBuf, outId, outCnt);
      addProduced(world, outId, outCnt);
    }
  }
}

function tickAssemblers(world) {
  const ids = world.assemblerIds;
  for (let i = 0; i < ids.length; i++) {
    const e = world.entities[ids[i]];
    if (!e) continue;
    const rec = e.recipeId ? RECIPE_BY_ID[e.recipeId] : null;
    if (!rec) { e.status = ST_NO_RECIPE; e.statusDetail = 0; continue; }

    // Check output space
    let outFull = false;
    for (let k = 0; k < rec.outIds.length; k++) {
      if ((e.outBuf[rec.outIds[k]] || 0) >= rec.outCounts[k] * 6) { outFull = true; break; }
    }
    if (outFull) {
      e.status = ST_OUTPUT_FULL;
      e.statusDetail = rec.outIds[0];
      e.jamTicks++;
      continue;
    }

    // Check ingredients
    let missingId = 0;
    for (let k = 0; k < rec.inIds.length; k++) {
      if ((e.inBuf[rec.inIds[k]] || 0) < rec.inCounts[k]) { missingId = rec.inIds[k]; break; }
    }
    if (missingId !== 0) {
      e.status = ST_NO_INPUT;
      e.statusDetail = missingId;
      e.starveTicks++;
      continue;
    }

    const sat = getSatisfaction(world, e);
    if (sat <= 0) { e.status = ST_NO_POWER; e.statusDetail = 0; continue; }

    e.status = sat < 990 ? ST_LOW_POWER : ST_WORKING;
    e.statusDetail = sat;
    const rate = Math.floor((sat * world.machineMult) / PWR_SCALE);
    e.progress += rate;
    e.activeTicks++;
    const need = rec.ticks * PWR_SCALE;
    if (e.progress >= need) {
      e.progress -= need;
      for (let k = 0; k < rec.inIds.length; k++) {
        takeFromBuf(e.inBuf, rec.inIds[k], rec.inCounts[k]);
        addConsumed(world, rec.inIds[k], rec.inCounts[k]);
      }
      for (let k = 0; k < rec.outIds.length; k++) {
        addToBuf(e.outBuf, rec.outIds[k], rec.outCounts[k]);
        addProduced(world, rec.outIds[k], rec.outCounts[k]);
      }
    }
  }
}

function tickLabs(world) {
  const ids = world.labIds;
  const tech = world.activeTech ? TECH_BY_ID[world.activeTech] : null;
  const prog = tech ? world.techProgress[tech.id] : null;
  const need = LAB_CYCLE_TICKS * PWR_SCALE;

  for (let i = 0; i < ids.length; i++) {
    const e = world.entities[ids[i]];
    if (!e) continue;
    if (!tech) { e.status = ST_IDLE; e.statusDetail = 0; continue; }

    // Check required science packs still incomplete
    let missingId = 0;
    for (let k = 0; k < tech.costIds.length; k++) {
      const iid = tech.costIds[k];
      if ((prog[iid] || 0) >= tech.costCounts[k]) continue;
      if ((e.inBuf[iid] || 0) < 1) { missingId = iid; break; }
    }
    if (missingId !== 0) {
      e.status = ST_NO_INPUT;
      e.statusDetail = missingId;
      e.starveTicks++;
      continue;
    }

    const sat = getSatisfaction(world, e);
    if (sat <= 0) { e.status = ST_NO_POWER; e.statusDetail = 0; continue; }

    e.status = sat < 990 ? ST_LOW_POWER : ST_WORKING;
    e.statusDetail = sat;
    const rate = Math.floor((sat * world.machineMult) / PWR_SCALE);
    e.progress += rate;
    e.activeTicks++;
    if (e.progress >= need) {
      e.progress -= need;
      let allDone = true;
      for (let k = 0; k < tech.costIds.length; k++) {
        const iid = tech.costIds[k];
        if ((prog[iid] || 0) < tech.costCounts[k]) {
          if (takeFromBuf(e.inBuf, iid, 1)) {
            addConsumed(world, iid, 1);
            prog[iid] = (prog[iid] || 0) + 1;
          }
        }
        if ((prog[iid] || 0) < tech.costCounts[k]) allDone = false;
      }
      if (allDone) {
        unlockTech(world, tech.id);
        if (typeof SFX !== 'undefined') SFX.playResearchDone();
        break; // Re-evaluate next tech next tick
      }
    }
  }
}

function tickSilos(world) {
  const ids = world.siloIds;
  const need = ROCKET_PART_RECIPE.ticks * PWR_SCALE;
  for (let i = 0; i < ids.length; i++) {
    const e = world.entities[ids[i]];
    if (!e) continue;

    if (world.launchAnimTick > 0) {
      e.status = ST_LAUNCHING;
      e.statusDetail = 0;
      continue;
    }

    let missingId = 0;
    for (let k = 0; k < ROCKET_PART_RECIPE.inIds.length; k++) {
      const iid = ROCKET_PART_RECIPE.inIds[k];
      if ((e.inBuf[iid] || 0) < ROCKET_PART_RECIPE.inCounts[k]) { missingId = iid; break; }
    }
    if (missingId !== 0) {
      e.status = ST_NO_INPUT;
      e.statusDetail = missingId;
      e.starveTicks++;
      continue;
    }

    const sat = getSatisfaction(world, e);
    if (sat <= 0) { e.status = ST_NO_POWER; e.statusDetail = 0; continue; }

    e.status = sat < 990 ? ST_LOW_POWER : ST_WORKING;
    e.statusDetail = sat;
    const rate = Math.floor((sat * world.machineMult) / PWR_SCALE);
    e.progress += rate;
    e.activeTicks++;
    if (e.progress >= need) {
      e.progress -= need;
      for (let k = 0; k < ROCKET_PART_RECIPE.inIds.length; k++) {
        takeFromBuf(e.inBuf, ROCKET_PART_RECIPE.inIds[k], ROCKET_PART_RECIPE.inCounts[k]);
        addConsumed(world, ROCKET_PART_RECIPE.inIds[k], ROCKET_PART_RECIPE.inCounts[k]);
      }
      e.rocketParts++;
      if (e.rocketParts >= ROCKET_PARTS_REQUIRED) {
        e.rocketParts = 0;
        world.rocketLaunches++;
        world.launchAnimTick = 300;
        if (typeof SFX !== 'undefined') SFX.playRocketLaunch();
      }
    }
  }
  if (world.launchAnimTick > 0) world.launchAnimTick--;
}

// Helper: can target entity `dst` accept `itemId` from an inserter?
function canInsertIntoEntity(world, dst, itemId) {
  const k = dst.kind;
  if (k === ENT_CHEST) return countBufMap(dst.inBuf) < MAX_CHEST_ITEMS;
  if (k === ENT_GENERATOR) {
    return itemId === ITEM_ID.coal && dst.fuelCount < 10;
  }
  if (k === ENT_FURNACE) {
    const rec = FURNACE_INPUT_TO_RECIPE[itemId];
    if (!rec) return false;
    return (dst.inBuf[itemId] || 0) < rec.inCounts[0] * 4;
  }
  if (k === ENT_ASSEMBLER) {
    const rec = dst.recipeId ? RECIPE_BY_ID[dst.recipeId] : null;
    if (!rec) return false;
    for (let i = 0; i < rec.inIds.length; i++) {
      if (rec.inIds[i] === itemId) {
        return (dst.inBuf[itemId] || 0) < rec.inCounts[i] * 4;
      }
    }
    return false;
  }
  if (k === ENT_LAB) {
    const tech = world.activeTech ? TECH_BY_ID[world.activeTech] : null;
    if (!tech) return (itemId === ITEM_ID.sci_red || itemId === ITEM_ID.sci_green || itemId === ITEM_ID.sci_blue) && (dst.inBuf[itemId] || 0) < 4;
    for (let i = 0; i < tech.costIds.length; i++) {
      if (tech.costIds[i] === itemId) return (dst.inBuf[itemId] || 0) < 4;
    }
    return false;
  }
  if (k === ENT_SILO) {
    for (let i = 0; i < ROCKET_PART_RECIPE.inIds.length; i++) {
      if (ROCKET_PART_RECIPE.inIds[i] === itemId) return (dst.inBuf[itemId] || 0) < 6;
    }
    return false;
  }
  return false;
}

function insertIntoEntity(dst, itemId) {
  if (dst.kind === ENT_GENERATOR) {
    dst.fuelItem = itemId;
    dst.fuelCount++;
    return;
  }
  addToBuf(dst.inBuf, itemId, 1);
}

// Helper: pick an item from source entity `src` (with optional filter for target `dst`)
function tryPickFromSource(world, sx, sy, dstEnt, dstIsBelt) {
  if (!inBounds(sx, sy)) return 0;
  const idx = tileIdx(sx, sy);
  const tk = world.tileKind[idx];
  if (tk === 0) return 0;

  const filterFn = (!dstIsBelt && dstEnt)
    ? (iid) => canInsertIntoEntity(world, dstEnt, iid)
    : null;

  if (isBeltKind(tk)) {
    for (let lane = 0; lane < 2; lane++) {
      const lid = lane === 0 ? world.tileLine0[idx] : world.tileLine1[idx];
      if (lid === -1) continue;
      const L = world.lines[lid];
      const segOff = lane === 0 ? world.tileSegOff0[idx] : world.tileSegOff1[idx];
      let segLen = TILE_LEN;
      const c = world.tileCurve[idx];
      if (c === 1) segLen = lane === 0 ? CURVE_INNER_LEN : CURVE_OUTER_LEN;
      else if (c === 2) segLen = lane === 0 ? CURVE_OUTER_LEN : CURVE_INNER_LEN;
      const got = tryTakeItemInRange(L, segOff, segOff + segLen, filterFn);
      if (got !== 0) return got;
    }
    return 0;
  }

  const srcEnt = world.entities[world.entityGrid[idx]];
  if (!srcEnt) return 0;
  const buf = (tk === ENT_CHEST) ? srcEnt.inBuf : srcEnt.outBuf;
  if (!buf) return 0;
  for (const k in buf) {
    const iid = +k;
    if (buf[k] <= 0) continue;
    if (!filterFn || filterFn(iid)) {
      takeFromBuf(buf, iid, 1);
      return iid;
    }
  }
  return 0;
}

function tickInserters(world) {
  const ids = world.inserterIds;
  for (let i = 0; i < ids.length; i++) {
    const e = world.entities[ids[i]];
    if (!e) continue;
    const sat = getSatisfaction(world, e);
    if (sat <= 0) { e.status = ST_NO_POWER; e.statusDetail = 0; continue; }

    const spec = ENTITY_SPECS[e.kind];
    const swingTarget = spec.swingTicks * PWR_SCALE;
    const sx = e.x - DX[e.dir], sy = e.y - DY[e.dir];
    const tx = e.x + DX[e.dir], ty = e.y + DY[e.dir];

    if (e.insPhase === 0) {
      // WAIT_PICKUP
      let dstEnt = null;
      let dstIsBelt = false;
      if (inBounds(tx, ty)) {
        const tidx = tileIdx(tx, ty);
        const tk = world.tileKind[tidx];
        if (isBeltKind(tk)) dstIsBelt = true;
        else if (tk !== 0) dstEnt = world.entities[world.entityGrid[tidx]];
      }
      if (!dstIsBelt && !dstEnt) { e.status = ST_IDLE; continue; }
      const item = tryPickFromSource(world, sx, sy, dstEnt, dstIsBelt);
      if (item !== 0) {
        e.heldItem = item;
        e.insPhase = 1;
        e.insProgress = 0;
        e.status = sat < 990 ? ST_LOW_POWER : ST_WORKING;
        e.statusDetail = sat;
        e.activeTicks++;
      } else {
        e.status = ST_IDLE;
        e.statusDetail = 0;
      }
    } else if (e.insPhase === 1) {
      // SWING_FWD
      e.insProgress += sat;
      e.status = sat < 990 ? ST_LOW_POWER : ST_WORKING;
      e.statusDetail = sat;
      e.activeTicks++;
      if (e.insProgress >= swingTarget) {
        e.insProgress = swingTarget;
        e.insPhase = 2;
      }
    } else if (e.insPhase === 2) {
      // WAIT_DROP
      let dropped = false;
      if (inBounds(tx, ty)) {
        const tidx = tileIdx(tx, ty);
        const tk = world.tileKind[tidx];
        if (isBeltKind(tk)) {
          const bDir = world.tileDir[tidx];
          const lane = inserterTargetBeltLane(e.dir, bDir);
          dropped = tryDropOnBeltLane(world, tx, ty, e.heldItem, lane);
        } else if (tk !== 0) {
          const dst = world.entities[world.entityGrid[tidx]];
          if (dst && canInsertIntoEntity(world, dst, e.heldItem)) {
            insertIntoEntity(dst, e.heldItem);
            dropped = true;
          }
        }
      }
      if (dropped) {
        e.heldItem = 0;
        e.insPhase = 3;
        e.insProgress = 0;
        e.status = sat < 990 ? ST_LOW_POWER : ST_WORKING;
      } else {
        e.status = ST_OUTPUT_FULL;
        e.statusDetail = e.heldItem;
        e.jamTicks++;
      }
    } else {
      // SWING_BACK
      e.insProgress += sat;
      e.status = sat < 990 ? ST_LOW_POWER : ST_WORKING;
      e.statusDetail = sat;
      e.activeTicks++;
      if (e.insProgress >= swingTarget) {
        e.insProgress = 0;
        e.insPhase = 0;
      }
    }
  }
}

// Verification-only infinite sources & counting sinks
function tickSourcesAndSinks(world) {
  const sids = world.srcIds;
  for (let i = 0; i < sids.length; i++) {
    const e = world.entities[sids[i]];
    if (!e) continue;
    const fx = e.x + DX[e.dir], fy = e.y + DY[e.dir];
    if (!inBounds(fx, fy)) continue;
    const fidx = tileIdx(fx, fy);
    if (!isBeltKind(world.tileKind[fidx])) continue;
    if (e.srcLaneMask & 1) {
      const lid0 = world.tileLine0[fidx];
      if (lid0 !== -1) {
        const L0 = world.lines[lid0];
        if (canPushLineBack(L0)) {
          pushLineBack(L0, e.srcItem, 0);
          addProduced(world, e.srcItem, 1);
        }
      }
    }
    if (e.srcLaneMask & 2) {
      const lid1 = world.tileLine1[fidx];
      if (lid1 !== -1) {
        const L1 = world.lines[lid1];
        if (canPushLineBack(L1)) {
          pushLineBack(L1, e.srcItem, 0);
          addProduced(world, e.srcItem, 1);
        }
      }
    }
  }

  const kids = world.sinkIds;
  for (let i = 0; i < kids.length; i++) {
    const e = world.entities[kids[i]];
    if (!e) continue;
    const bx = e.x - DX[e.dir], by = e.y - DY[e.dir];
    if (!inBounds(bx, by)) continue;
    const bidx = tileIdx(bx, by);
    if (!isBeltKind(world.tileKind[bidx])) continue;
    const lid0 = world.tileLine0[bidx];
    if (lid0 !== -1) {
      const L0 = world.lines[lid0];
      if (L0.count > 0 && L0.frontGap === 0) {
        const it = popLineFront(L0);
        e.sinkCount++;
        e.sinkByLane[0]++;
        addConsumed(world, it, 1);
      }
    }
    const lid1 = world.tileLine1[bidx];
    if (lid1 !== -1) {
      const L1 = world.lines[lid1];
      if (L1.count > 0 && L1.frontGap === 0) {
        const it = popLineFront(L1);
        e.sinkCount++;
        e.sinkByLane[1]++;
        addConsumed(world, it, 1);
      }
    }
  }
}

// Compute exact conservation counts: produced == consumed + onBelts + inMachines + inChests (+ salvage)
function computeConservation(world) {
  let onBelts = 0;
  for (let i = 0; i < world.lines.length; i++) onBelts += world.lines[i].count;

  let inMachines = 0;
  let inChests = 0;
  for (let i = 0; i < world.entities.length; i++) {
    const e = world.entities[i];
    if (!e) continue;
    if (e.kind === ENT_CHEST) {
      inChests += countBufMap(e.inBuf);
    } else {
      if (e.inBuf) inMachines += countBufMap(e.inBuf);
      if (e.outBuf) inMachines += countBufMap(e.outBuf);
      if (e.heldItem) inMachines++;
      if (e.fuelCount > 0) inMachines += e.fuelCount;
    }
  }

  world.totalItemsOnBelts = onBelts;
  world.totalItemsInMachines = inMachines;
  world.totalItemsInChests = inChests;

  const lhs = world.stats.produced;
  const rhs = world.stats.consumed + onBelts + inMachines + inChests + world.salvageCount;
  return {
    produced: lhs,
    consumed: world.stats.consumed,
    onBelts,
    inMachines,
    inChests,
    salvage: world.salvageCount,
    diff: lhs - rhs,
    ok: lhs === rhs,
  };
}

// Periodic bottleneck scan for overlay summary bar
function updateBottleneckSummary(world) {
  let outFull = 0, noIn = 0, noPwr = 0, lowPwr = 0, jammed = 0, starved = 0;
  for (let i = 0; i < world.entities.length; i++) {
    const e = world.entities[i];
    if (!e || e.kind === ENT_BELT || e.kind === ENT_BELT2 || e.kind === ENT_UG_IN || e.kind === ENT_UG_OUT ||
        e.kind === ENT_UG2_IN || e.kind === ENT_UG2_OUT || e.kind === ENT_SPLITTER || e.kind === ENT_SPLITTER2 ||
        e.kind === ENT_POLE || e.kind === ENT_CHEST || e.kind === ENT_SRC || e.kind === ENT_SINK) continue;
    if (e.status === ST_OUTPUT_FULL) outFull++;
    else if (e.status === ST_NO_INPUT || e.status === ST_NO_ORE) noIn++;
    else if (e.status === ST_NO_POWER || e.status === ST_NO_FUEL) noPwr++;
    else if (e.status === ST_LOW_POWER) lowPwr++;
  }
  for (let i = 0; i < world.lines.length; i++) {
    const L = world.lines[i];
    if (L.len === 0) continue;
    const cap = Math.floor(L.len / ITEM_LEN);
    if (L.stalled && cap > 0 && L.count >= cap * 0.85) jammed++;
    else if (L.count === 0 && L.segs.length >= 2) starved++;
  }
  world.bottlenecks.outputFull = outFull;
  world.bottlenecks.noInput = noIn;
  world.bottlenecks.noPower = noPwr;
  world.bottlenecks.lowPower = lowPwr;
  world.bottlenecks.jammedBelts = jammed;
  world.bottlenecks.starvedBelts = starved;
}

// Single fixed-timestep deterministic world tick (identical on-screen & off-screen!)
function tickWorld(world) {
  if (world.entityListDirty) rebuildEntityLists(world);
  if (world.beltDirty) rebuildBeltNetwork(world);
  if (world.powerDirty) rebuildPowerNetworks(world);

  tickPower(world);
  tickBelts(world);
  tickSourcesAndSinks(world);
  tickDrills(world);
  tickFurnaces(world);
  tickAssemblers(world);
  tickLabs(world);
  tickSilos(world);
  tickInserters(world);

  world.tick++;

  // Rolling 1-second production/science window for HUD graphs
  const st = world.stats;
  st.windowTickAcc++;
  if (st.windowTickAcc >= TICK_HZ) {
    st.windowTickAcc = 0;
    st.prodWindow[st.windowHead] = st.windowProdAcc;
    st.sciWindow[st.windowHead] = st.windowSciAcc;
    st.windowProdAcc = 0;
    st.windowSciAcc = 0;
    st.windowHead = (st.windowHead + 1) % 60;
  }

  // Update bottleneck diagnostic counters every 15 ticks
  if ((world.tick & 15) === 0) updateBottleneckSummary(world);
}

// Helper: compute items/min & SPM over last 60s window
function getRatesPerMin(world) {
  const st = world.stats;
  let p = 0, s = 0;
  const elapsedSec = Math.min(60, Math.max(1, Math.floor(world.tick / TICK_HZ)));
  for (let i = 0; i < 60; i++) {
    p += st.prodWindow[i];
    s += st.sciWindow[i];
  }
  const scale = 60 / elapsedSec;
  return {
    itemsPerMin: Math.round(p * scale),
    sciPerMin: Math.round(s * scale),
  };
}
