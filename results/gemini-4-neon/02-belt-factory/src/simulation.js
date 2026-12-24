// Complete fixed-tick factory simulation:
// - Power networks, miners, furnaces, assemblers, inserters, generators, labs, rocket silo
// - Live bottleneck / stop-reason diagnostics ("왜 멈췄지?")
// - Exact conservation auditing (produced = consumed + onBelts + inMachines + inChests)
// - Deterministic JSON save/load and deep state digest

import {
  WORK_SCALE, FUEL_ENERGY_PER_COAL, ROCKET_PARTS_REQUIRED,
  DX, DY, ITEMS, ITEM_COUNT, ITEM_COAL, ITEM_ROCKET_PART,
  ORE_NONE, ORE_TO_ITEM, RECIPES, SMELT_BY_INPUT, TECHS, TECH_BY_ID,
  BUILDINGS,
  ENT_MINER, ENT_FURNACE, ENT_ASSEMBLER, ENT_GENERATOR, ENT_TURBINE,
  ENT_LAB, ENT_SILO, ENT_LANDING_POD,
  STATUS_WORKING, STATUS_NO_POWER, STATUS_LOW_POWER, STATUS_NO_INPUT,
  STATUS_OUTPUT_FULL, STATUS_NO_RECIPE, STATUS_NO_FUEL, STATUS_NO_ORE, STATUS_IDLE,
} from './constants.js';
import { FactoryWorld } from './world.js';
import {
  rebuildTransportLines, stepTransport,
  tryDropOnBeltTile, takeFromBeltTile, getInserterDropLane,
} from './transport.js';

// Rebuild power network connected components & machine tile coverage
export function rebuildPowerNetworks(world) {
  world.powerNets = [];
  world.powerWires = [];
  world.tilePoweredBy.fill(-1);

  const poles = world.poles;
  const n = poles.length;
  // Sort poles deterministically by id
  poles.sort((a, b) => a.id - b.id);

  // Build adjacency graph between poles within max(wireReachA, wireReachB)
  const adj = Array.from({ length: n }, () => []);
  const centers = poles.map(p => ({
    x: p.x + p.w * 0.5,
    y: p.y + p.h * 0.5,
    reach: BUILDINGS[p.type].wireReach,
    rad: BUILDINGS[p.type].supplyRadius,
  }));

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const dx = centers[i].x - centers[j].x;
      const dy = centers[i].y - centers[j].y;
      const maxR = Math.min(centers[i].reach, centers[j].reach);
      // Allow substation to reach standard pole up to larger reach? Actually min or max: max makes substation bridge poles easily!
      const reach = Math.max(centers[i].reach, centers[j].reach);
      if (dx * dx + dy * dy <= reach * reach) {
        adj[i].push(j);
        adj[j].push(i);
      }
      void maxR;
    }
  }

  // BFS connected components
  const visited = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (visited[i]) continue;
    const netId = world.powerNets.length;
    const net = {
      id: netId,
      supplyKW: 0,
      demandKW: 0,
      satisfaction: 1.0,
      loadRatio: 0.0,
      poles: [],
      generators: [],
      consumers: [],
    };
    world.powerNets.push(net);

    const queue = [i];
    visited[i] = 1;
    while (queue.length > 0) {
      const u = queue.shift();
      const pole = poles[u];
      pole.netId = netId;
      net.poles.push(pole);

      // Paint supply coverage on tiles
      const rad = centers[u].rad;
      const x0 = Math.max(0, pole.x - rad);
      const y0 = Math.max(0, pole.y - rad);
      const x1 = Math.min(world.w - 1, pole.x + pole.w - 1 + rad);
      const y1 = Math.min(world.h - 1, pole.y + pole.h - 1 + rad);
      for (let ty = y0; ty <= y1; ty++) {
        const row = ty * world.w;
        for (let tx = x0; tx <= x1; tx++) {
          if (world.tilePoweredBy[row + tx] === -1) {
            world.tilePoweredBy[row + tx] = netId;
          }
        }
      }

      for (const v of adj[u]) {
        if (u < v) {
          world.powerWires.push({
            x1: centers[u].x, y1: centers[u].y,
            x2: centers[v].x, y2: centers[v].y,
            netId,
          });
        }
        if (!visited[v]) {
          visited[v] = 1;
          queue.push(v);
        }
      }
    }
  }

  // Assign each machine and inserter to a power network if ANY of its footprint tiles is powered
  const assignEntNet = (ent) => {
    const def = BUILDINGS[ent.type];
    if (def.isPole) {
      // Landing pod is both pole & generator
      if (def.isGenerator && ent.netId !== -1) {
        world.powerNets[ent.netId].generators.push(ent);
      }
      return;
    }
    let foundNet = -1;
    for (let dy = 0; dy < ent.h && foundNet === -1; dy++) {
      for (let dx = 0; dx < ent.w; dx++) {
        const nid = world.tilePoweredBy[world.idx(ent.x + dx, ent.y + dy)];
        if (nid !== -1) {
          foundNet = nid;
          break;
        }
      }
    }
    ent.netId = foundNet;
    if (foundNet !== -1) {
      if (def.isGenerator) {
        world.powerNets[foundNet].generators.push(ent);
      } else if (def.powerKW > 0) {
        world.powerNets[foundNet].consumers.push(ent);
      }
    }
  };

  for (const m of world.machines) assignEntNet(m);
  for (const ins of world.inserters) assignEntNet(ins);
  world.powerDirty = false;
}

// Resolve cached references for miners & inserters when grid topology changes
export function rebuildEntityLinks(world) {
  // Sort dense lists deterministically by id
  world.machines.sort((a, b) => a.id - b.id);
  world.inserters.sort((a, b) => a.id - b.id);
  world.splitters.sort((a, b) => a.id - b.id);
  world.chests.sort((a, b) => a.id - b.id);

  // Miners: resolve output spout tile
  for (const m of world.machines) {
    if (m.type !== ENT_MINER) continue;
    m.mineOre = world.detectMinerOre(m.x, m.y, m.w, m.h);
    // Output spout is directly in front of the front-left tile relative to dir
    if (m.dir === 0) { m.mineOutX = m.x; m.mineOutY = m.y - 1; }
    else if (m.dir === 1) { m.mineOutX = m.x + 2; m.mineOutY = m.y; }
    else if (m.dir === 2) { m.mineOutX = m.x + 1; m.mineOutY = m.y + 2; }
    else { m.mineOutX = m.x - 1; m.mineOutY = m.y + 1; }
    const outEnt = world.getEntityAt(m.mineOutX, m.mineOutY);
    m.mineOutEntId = outEnt ? outEnt.id : -1;
  }

  // Inserters: resolve pickup (behind) and drop (front) tiles & entities
  for (const ins of world.inserters) {
    ins.srcX = ins.x - DX[ins.dir];
    ins.srcY = ins.y - DY[ins.dir];
    ins.dstX = ins.x + DX[ins.dir];
    ins.dstY = ins.y + DY[ins.dir];
    const srcEnt = world.getEntityAt(ins.srcX, ins.srcY);
    const dstEnt = world.getEntityAt(ins.dstX, ins.dstY);
    ins.srcEntId = srcEnt ? srcEnt.id : -1;
    ins.dstEntId = dstEnt ? dstEnt.id : -1;
  }
}

export function ensureRebuilt(world) {
  if (world.topologyDirty) {
    rebuildTransportLines(world, true);
    rebuildEntityLinks(world);
    world.topologyDirty = false;
  }
  if (world.powerDirty) {
    rebuildPowerNetworks(world);
  }
}

// Check if a target entity (machine/chest) wants to accept `itemType` into its input/storage
export function canAcceptItem(world, ent, itemType) {
  const def = BUILDINGS[ent.type];
  if (def.isChest) {
    return ent.invTotal < def.capacity;
  }
  if (!def.isMachine) return false;

  if (def.isGenerator) {
    if (def.isFreeSolar) return false;
    return itemType === ITEM_COAL && ent.inBuf[ITEM_COAL] < 10;
  }

  if (ent.type === ENT_FURNACE) {
    const smeltId = SMELT_BY_INPUT[itemType];
    if (smeltId == null) return false;
    const recipe = RECIPES[smeltId];
    if (!world.isTechUnlocked(recipe.tech)) return false;
    // If furnace already has another recipe active with items in input, match it
    if (ent.recipeId !== -1 && ent.recipeId !== smeltId && ent.inTotal > 0) return false;
    if (ent.recipeId !== -1 && ent.recipeId !== smeltId && ent.outTotal > 0) return false;
    return ent.inBuf[itemType] < 10;
  }

  if (ent.type === ENT_ASSEMBLER || ent.type === ENT_SILO) {
    if (ent.recipeId === -1) return false;
    const recipe = RECIPES[ent.recipeId];
    for (let i = 0; i < recipe.inputs.length; i++) {
      const [ingId, qty] = recipe.inputs[i];
      if (ingId === itemType) {
        const cap = Math.max(6, qty * 3);
        return ent.inBuf[ingId] < cap;
      }
    }
    return false;
  }

  if (ent.type === ENT_LAB) {
    const tech = world.activeTech ? TECH_BY_ID[world.activeTech] : null;
    if (!tech) return false;
    if (!tech.packs.includes(itemType)) return false;
    return ent.inBuf[itemType] < 6;
  }

  return false;
}

export function insertIntoEntity(world, ent, itemType) {
  const def = BUILDINGS[ent.type];
  if (def.isChest) {
    if (ent.invTotal >= def.capacity) return false;
    ent.inv[itemType]++;
    ent.invTotal++;
    return true;
  }
  if (!canAcceptItem(world, ent, itemType)) return false;
  if (ent.type === ENT_FURNACE && ent.recipeId === -1) {
    ent.recipeId = SMELT_BY_INPUT[itemType];
  } else if (ent.type === ENT_FURNACE && ent.inTotal === 0 && ent.outTotal === 0) {
    ent.recipeId = SMELT_BY_INPUT[itemType];
  }
  ent.inBuf[itemType]++;
  ent.inTotal++;
  return true;
}

// Take 1 output item from a machine or chest (matching optional filterFn)
function takeFromEntity(ent, filterFn) {
  const def = BUILDINGS[ent.type];
  if (def.isChest) {
    if (ent.invTotal === 0) return 0;
    for (let i = 1; i < ITEM_COUNT; i++) {
      if (ent.inv[i] > 0 && (!filterFn || filterFn(i))) {
        ent.inv[i]--;
        ent.invTotal--;
        return i;
      }
    }
    return 0;
  }
  if (def.isMachine && ent.outTotal > 0) {
    for (let i = 1; i < ITEM_COUNT; i++) {
      if (ent.outBuf[i] > 0 && (!filterFn || filterFn(i))) {
        ent.outBuf[i]--;
        ent.outTotal--;
        return i;
      }
    }
  }
  return 0;
}

// Step power networks: compute supply, demand, satisfaction, and burn coal fuel
function stepPower(world) {
  const nets = world.powerNets;
  for (let n = 0; n < nets.length; n++) {
    const net = nets[n];
    let supply = 0;

    // 1. Check generators & refuel if needed
    for (let i = 0; i < net.generators.length; i++) {
      const g = net.generators[i];
      const def = BUILDINGS[g.type];
      if (def.isFreeSolar) {
        supply += def.genKW;
        g.status = STATUS_WORKING;
        g.statusDetail = `비상 태양광 ${def.genKW} kW 공급 중`;
        continue;
      }
      if (g.fuelEnergy <= 0 && g.inBuf[ITEM_COAL] > 0) {
        g.inBuf[ITEM_COAL]--;
        g.inTotal--;
        world.consumed[ITEM_COAL]++;
        g.fuelEnergy += FUEL_ENERGY_PER_COAL;
      }
      if (g.fuelEnergy > 0) {
        supply += def.genKW;
        g.status = STATUS_WORKING;
        g.statusDetail = `${def.genKW} kW 발전 중`;
      } else {
        g.status = STATUS_NO_FUEL;
        g.statusDetail = '석탄 부족: 집게 팔로 석탄을 공급하세요';
      }
    }

    // 2. Compute demand from connected machines & inserters
    let demand = 0;
    for (let i = 0; i < net.consumers.length; i++) {
      const c = net.consumers[i];
      demand += BUILDINGS[c.type].powerKW;
    }

    net.supplyKW = supply;
    net.demandKW = demand;
    if (demand <= 0) {
      net.satisfaction = supply > 0 ? 1.0 : 0.0;
      net.loadRatio = 0.0;
    } else if (supply <= 0) {
      net.satisfaction = 0.0;
      net.loadRatio = 0.0;
    } else if (supply >= demand) {
      net.satisfaction = 1.0;
      net.loadRatio = demand / supply;
    } else {
      net.satisfaction = supply / demand;
      net.loadRatio = 1.0;
    }

    // 3. Deduct fuel energy deterministically based on loadRatio (minimum 10% idle burn while online)
    const burnBase = Math.max(100, Math.round(1000 * net.loadRatio));
    for (let i = 0; i < net.generators.length; i++) {
      const g = net.generators[i];
      const def = BUILDINGS[g.type];
      if (def.isFreeSolar) continue;
      if (g.fuelEnergy > 0) {
        const rate = def.fuelRate || 1;
        g.fuelEnergy -= burnBase * rate;
        if (g.fuelEnergy < 0) g.fuelEnergy = 0;
      }
    }
  }

  // Update disconnected generators' status
  for (let i = 0; i < world.machines.length; i++) {
    const m = world.machines[i];
    const def = BUILDINGS[m.type];
    if (!def.isGenerator || m.netId !== -1) continue;
    if (m.inBuf[ITEM_COAL] <= 0 && m.fuelEnergy <= 0) {
      m.status = STATUS_NO_FUEL;
      m.statusDetail = '전봇대 미연결 · 석탄 부족';
    } else {
      m.status = STATUS_NO_POWER;
      m.statusDetail = '전봇대와 연결되지 않음';
    }
  }
}

function getEntityPowerStep(world, ent) {
  if (ent.netId === -1) return -1; // No power pole coverage
  const sat = world.powerNets[ent.netId].satisfaction;
  return Math.floor(WORK_SCALE * sat);
}

// Step all production machines (Miners, Furnaces, Assemblers, Labs, Rocket Silo)
function stepMachines(world) {
  const machines = world.machines;
  for (let i = 0; i < machines.length; i++) {
    const m = machines[i];
    const def = BUILDINGS[m.type];
    if (def.isGenerator) continue; // handled in stepPower

    const powerStep = getEntityPowerStep(world, m);
    if (powerStep < 0) {
      m.status = STATUS_NO_POWER;
      m.statusDetail = '전력 미연결: 주변에 전봇대를 배치하세요';
      continue;
    }
    if (powerStep === 0) {
      m.status = STATUS_LOW_POWER;
      m.statusDetail = '전력 0%: 발전기에 석탄을 공급하거나 발전기를 추가하세요';
      continue;
    }
    const lowPower = powerStep < 950;
    const pct = Math.round(powerStep / 10);

    // --- MINER ---
    if (m.type === ENT_MINER) {
      if (m.mineOre === ORE_NONE) {
        m.status = STATUS_NO_ORE;
        m.statusDetail = '광맥 없음: 철·구리·석탄·돌 광맥 위에 배치하세요';
        continue;
      }
      const oreItem = ORE_TO_ITEM[m.mineOre];
      const needTicks = def.mineTicks * WORK_SCALE;

      if (m.progress < needTicks) {
        m.progress += powerStep;
        m.status = lowPower ? STATUS_LOW_POWER : STATUS_WORKING;
        m.statusDetail = lowPower
          ? `전력 부족 (${pct}% 속도): ${ITEMS[oreItem].name} 채굴 중`
          : `${ITEMS[oreItem].name} 채굴 중`;
      }

      if (m.progress >= needTicks) {
        // Try outputting directly onto spout tile (belt or chest/furnace)
        let delivered = false;
        const outEnt = m.mineOutEntId !== -1 ? world.entities.get(m.mineOutEntId) : null;
        if (outEnt) {
          const oDef = BUILDINGS[outEnt.type];
          if (oDef.isBelt) {
            const dropLane = getInserterDropLane(m.dir, outEnt.dir);
            delivered = tryDropOnBeltTile(world, m.mineOutX, m.mineOutY, oreItem, dropLane, 128);
            if (!delivered) {
              // Also try other lane if parallel so single miner doesn't stall unnecessarily when feeding straight belt
              if (outEnt.dir === m.dir) {
                delivered = tryDropOnBeltTile(world, m.mineOutX, m.mineOutY, oreItem, dropLane ^ 1, 128);
              }
            }
          } else if (oDef.isChest || oDef.isMachine) {
            delivered = insertIntoEntity(world, outEnt, oreItem);
          }
        }
        if (delivered) {
          world.produced[oreItem]++;
          m.progress -= needTicks;
          m.status = lowPower ? STATUS_LOW_POWER : STATUS_WORKING;
          m.statusDetail = lowPower
            ? `전력 부족 (${pct}% 속도): ${ITEMS[oreItem].name} 채굴 중`
            : `${ITEMS[oreItem].name} 채굴 중`;
        } else {
          m.progress = needTicks;
          m.status = STATUS_OUTPUT_FULL;
          m.statusDetail = outEnt
            ? '출력 막힘: 앞쪽 벨트 또는 기계가 가득 찼습니다'
            : '출력 막힘: 채굴기 배출구 앞에 벨트나 상자를 놓으세요';
        }
      }
      continue;
    }

    // --- LAB ---
    if (m.type === ENT_LAB) {
      const tech = world.activeTech ? TECH_BY_ID[world.activeTech] : null;
      if (!tech) {
        m.status = STATUS_NO_RECIPE;
        m.statusDetail = '활성 연구 없음: 상단 기술 버튼을 눌러 연구를 선택하세요';
        continue;
      }
      // Check if all required packs are present
      let missingPack = 0;
      for (let k = 0; k < tech.packs.length; k++) {
        if (m.inBuf[tech.packs[k]] < 1) {
          missingPack = tech.packs[k];
          break;
        }
      }
      if (missingPack !== 0) {
        m.status = STATUS_NO_INPUT;
        m.statusDetail = `재료 부족: ${ITEMS[missingPack].name} 필요`;
        continue;
      }

      const needTicks = def.labTicks * WORK_SCALE;
      m.progress += powerStep;
      m.status = lowPower ? STATUS_LOW_POWER : STATUS_WORKING;
      m.statusDetail = lowPower
        ? `전력 부족 (${pct}% 속도): ${tech.name} 연구 중`
        : `${tech.name} 연구 중`;

      if (m.progress >= needTicks) {
        m.progress -= needTicks;
        // Consume 1 of each required science pack atomically
        for (let k = 0; k < tech.packs.length; k++) {
          const pid = tech.packs[k];
          m.inBuf[pid]--;
          m.inTotal--;
          world.consumed[pid]++;
        }
        world.techProgress[tech.id]++;
        if (world.techProgress[tech.id] >= tech.cost) {
          if (tech.repeatable) {
            world.techProgress[tech.id] = 0;
            world.events.push({ type: 'tech_complete', techId: tech.id, name: tech.name });
          } else {
            world.unlockedTechs.add(tech.id);
            world.events.push({ type: 'tech_complete', techId: tech.id, name: tech.name });
            // Auto-select next available tech for smooth progression!
            const next = TECHS.find(t =>
              !world.unlockedTechs.has(t.id) &&
              t.prereqs.every(p => world.unlockedTechs.has(p))
            );
            world.activeTech = next ? next.id : null;
          }
        }
      }
      continue;
    }

    // --- FURNACE, ASSEMBLER, ROCKET SILO ---
    if (m.type === ENT_FURNACE || m.type === ENT_ASSEMBLER || m.type === ENT_SILO) {
      if (m.recipeId === -1) {
        m.status = STATUS_NO_RECIPE;
        m.statusDetail = m.type === ENT_FURNACE
          ? '재료 대기 중: 광석 또는 철판을 투입하면 자동 제련됩니다'
          : '레시피 미설정: 조립기를 클릭해 생산할 부품을 선택하세요';
        continue;
      }

      const recipe = RECIPES[m.recipeId];
      // Check output buffer space (Rocket Silo auto-absorbs rocket_part into rocket progress)
      if (m.type !== ENT_SILO) {
        const [outId, outQty] = recipe.outputs[0];
        if (m.outBuf[outId] + outQty > 10) {
          m.status = STATUS_OUTPUT_FULL;
          m.statusDetail = `출력 막힘: ${ITEMS[outId].name} 배출구가 가득 참 (집게 팔 확인)`;
          continue;
        }
      }

      // Check ingredients
      let missingId = 0;
      let missingNeed = 0;
      let missingHave = 0;
      for (let k = 0; k < recipe.inputs.length; k++) {
        const [ingId, qty] = recipe.inputs[k];
        if (m.inBuf[ingId] < qty) {
          missingId = ingId;
          missingNeed = qty;
          missingHave = m.inBuf[ingId];
          break;
        }
      }
      if (missingId !== 0) {
        m.status = STATUS_NO_INPUT;
        m.statusDetail = `재료 부족: ${ITEMS[missingId].name} 필요 (${missingHave}/${missingNeed})`;
        continue;
      }

      const needTicks = recipe.ticks * WORK_SCALE;
      m.progress += powerStep;
      m.status = lowPower ? STATUS_LOW_POWER : STATUS_WORKING;
      m.statusDetail = lowPower
        ? `전력 부족 (${pct}% 속도): ${recipe.name} 가동 중`
        : `${recipe.name} 가동 중`;

      if (m.progress >= needTicks) {
        m.progress -= needTicks;
        // Atomically consume inputs and produce outputs!
        for (let k = 0; k < recipe.inputs.length; k++) {
          const [ingId, qty] = recipe.inputs[k];
          m.inBuf[ingId] -= qty;
          m.inTotal -= qty;
          world.consumed[ingId] += qty;
        }
        if (m.type === ENT_SILO) {
          // Produce and immediately assemble 1 rocket part onto the rocket (counted in produced AND consumed cleanly!)
          world.produced[ITEM_ROCKET_PART]++;
          world.consumed[ITEM_ROCKET_PART]++;
          m.rocketParts++;
          if (m.rocketParts >= ROCKET_PARTS_REQUIRED) {
            m.rocketParts = 0;
            world.rocketsLaunched++;
            world.launchAnimTick = 360; // 6-second cinematic launch sequence!
            world.launchSiloId = m.id;
            if (world.victoryTimeTicks < 0) {
              world.victoryTimeTicks = world.tick;
            }
            world.events.push({ type: 'rocket_launch', siloId: m.id, count: world.rocketsLaunched });
          }
        } else {
          for (let k = 0; k < recipe.outputs.length; k++) {
            const [outId, outQty] = recipe.outputs[k];
            m.outBuf[outId] += outQty;
            m.outTotal += outQty;
            world.produced[outId] += outQty;
          }
        }
      }
    }
  }
}

// Step all Inserters
function stepInserters(world) {
  const inserters = world.inserters;
  for (let i = 0; i < inserters.length; i++) {
    const ins = inserters[i];
    const def = BUILDINGS[ins.type];
    const powerStep = getEntityPowerStep(world, ins);

    if (powerStep < 0) {
      ins.status = STATUS_NO_POWER;
      ins.statusDetail = '전력 미연결: 주변에 전봇대를 배치하세요';
      continue;
    }
    if (powerStep === 0) {
      ins.status = STATUS_LOW_POWER;
      ins.statusDetail = '전력 0%';
      continue;
    }

    const lowPower = powerStep < 950;
    const halfSwing = (def.swingTicks >> 1) * WORK_SCALE;
    const srcEnt = ins.srcEntId !== -1 ? world.entities.get(ins.srcEntId) : null;
    const dstEnt = ins.dstEntId !== -1 ? world.entities.get(ins.dstEntId) : null;

    if (ins.state === 0) {
      // Waiting at pickup side (armProgress === 0)
      if (!srcEnt || !dstEnt) {
        ins.status = STATUS_IDLE;
        ins.statusDetail = !srcEnt ? '입력 대상 없음' : '출력 대상 없음';
        continue;
      }

      const dDef = BUILDINGS[dstEnt.type];
      const sDef = BUILDINGS[srcEnt.type];

      // Build smart filter based on destination machine
      let filterFn = null;
      if (!dDef.isBelt) {
        filterFn = (itemType) => canAcceptItem(world, dstEnt, itemType);
      }

      let picked = 0;
      if (sDef.isBelt) {
        picked = takeFromBeltTile(world, ins.srcX, ins.srcY, filterFn);
      } else if (sDef.isMachine || sDef.isChest) {
        picked = takeFromEntity(srcEnt, filterFn);
      }

      if (picked !== 0) {
        ins.heldItem = picked;
        ins.state = 1; // start swinging to drop
        ins.armProgress = powerStep;
        if (ins.armProgress > halfSwing) ins.armProgress = halfSwing;
        ins.status = lowPower ? STATUS_LOW_POWER : STATUS_WORKING;
        ins.statusDetail = `${ITEMS[picked].name} 이송 중`;
      } else {
        ins.status = STATUS_IDLE;
        ins.statusDetail = '대상 아이템 대기 중';
      }
    } else if (ins.state === 1) {
      // Swinging toward drop side
      ins.armProgress += powerStep;
      if (ins.armProgress >= halfSwing) {
        ins.armProgress = halfSwing;
        ins.state = 2;
      }
      ins.status = lowPower ? STATUS_LOW_POWER : STATUS_WORKING;
    } else if (ins.state === 2) {
      // At drop side: try depositing heldItem
      if (!dstEnt) {
        ins.status = STATUS_OUTPUT_FULL;
        ins.statusDetail = '출력 막힘: 내려놓을 벨트나 기계가 없습니다';
        continue;
      }
      const dDef = BUILDINGS[dstEnt.type];
      let dropped = false;
      if (dDef.isBelt) {
        const dropLane = getInserterDropLane(ins.dir, dstEnt.dir);
        dropped = tryDropOnBeltTile(world, ins.dstX, ins.dstY, ins.heldItem, dropLane, 128);
      } else if (dDef.isMachine || dDef.isChest) {
        dropped = insertIntoEntity(world, dstEnt, ins.heldItem);
      }

      if (dropped) {
        ins.heldItem = 0;
        ins.state = 3; // return to pickup
        ins.status = lowPower ? STATUS_LOW_POWER : STATUS_WORKING;
      } else {
        ins.status = STATUS_OUTPUT_FULL;
        ins.statusDetail = `출력 막힘: ${ITEMS[ins.heldItem].name} 투입 대기 중`;
      }
    } else if (ins.state === 3) {
      // Returning to pickup side
      ins.armProgress -= powerStep;
      if (ins.armProgress <= 0) {
        ins.armProgress = 0;
        ins.state = 0;
      }
      ins.status = lowPower ? STATUS_LOW_POWER : STATUS_WORKING;
    }
  }
}

// Virtual test sources/sinks used strictly by ?verify=1 throughput tests
function stepTestFixtures(world) {
  if (world.testSources.length > 0) {
    for (let i = 0; i < world.testSources.length; i++) {
      const src = world.testSources[i];
      const tileIdx = world.idx(src.x, src.y);
      for (const lane of src.lanes) {
        const lid = lane === 0 ? world.tileLine0[tileIdx] : world.tileLine1[tileIdx];
        if (lid === -1) continue;
        const line = world.lines[lid];
        const start = lane === 0 ? world.tileSegStart0[tileIdx] : world.tileSegStart1[tileIdx];
        if (start === 0) {
          if (line.canAcceptAtStart()) {
            line.pushBack(0, src.itemType);
            world.produced[src.itemType]++;
            src.spawned++;
          }
        } else {
          if (line.tryInsertNear(start, src.itemType, 4)) {
            world.produced[src.itemType]++;
            src.spawned++;
          }
        }
      }
    }
  }
  if (world.testSinks.length > 0) {
    for (let i = 0; i < world.testSinks.length; i++) {
      const sink = world.testSinks[i];
      const tileIdx = world.idx(sink.x, sink.y);
      for (const lane of sink.lanes) {
        const lid = lane === 0 ? world.tileLine0[tileIdx] : world.tileLine1[tileIdx];
        if (lid === -1) continue;
        const line = world.lines[lid];
        if (line.count > 0 && line.getPos(0) === line.len) {
          const t = line.popFront();
          world.consumed[t]++;
          sink.collected++;
          if (lane === 0) sink.collectedL0++;
          else sink.collectedL1++;
        }
      }
    }
  }
}

// Advance simulation by exactly 1 fixed tick (1/60s)
export function stepTick(world) {
  ensureRebuilt(world);

  // 1. Belts move & splitters/side-loaders transfer
  stepTransport(world);

  // 2. Test sources/sinks (no-op in normal game)
  if (world.testSources.length > 0 || world.testSinks.length > 0) {
    stepTestFixtures(world);
  }

  // 3. Power networks
  stepPower(world);

  // 4. Production machines
  stepMachines(world);

  // 5. Inserters
  stepInserters(world);

  // 6. Launch animation countdown
  if (world.launchAnimTick > 0) {
    world.launchAnimTick--;
  }

  world.tick++;

  // Update per-minute production rates every 60 ticks (1 simulated second)
  if (world.tick % 60 === 0) {
    for (let i = 1; i < ITEM_COUNT; i++) {
      const delta = world.produced[i] - world.prevProducedSnap[i];
      world.prevProducedSnap[i] = world.produced[i];
      // Exponential moving average in items/min
      world.prodRatePerMin[i] = world.prodRatePerMin[i] * 0.75 + (delta * 60) * 0.25;
    }
  }
}

// Compute exact item counts across all 4 storage domains + verify conservation law & zero overlaps
export function auditConservation(world) {
  const onBelts = new Int32Array(ITEM_COUNT);
  const inMachines = new Int32Array(ITEM_COUNT);
  const inChests = new Int32Array(ITEM_COUNT);

  let totalBeltItems = 0;
  let overlapViolations = 0;
  let boundsViolations = 0;

  for (let i = 0; i < world.lines.length; i++) {
    const line = world.lines[i];
    const n = line.count;
    totalBeltItems += n;
    let prevPos = line.len + 64;
    for (let j = 0; j < n; j++) {
      const p = line.getPos(j);
      const t = line.getType(j);
      onBelts[t]++;
      if (p < 0 || p > line.len) boundsViolations++;
      if (j > 0 && (prevPos - p) < 64) overlapViolations++;
      prevPos = p;
    }
  }

  for (let i = 0; i < world.machines.length; i++) {
    const m = world.machines[i];
    for (let t = 1; t < ITEM_COUNT; t++) {
      inMachines[t] += m.inBuf[t] + m.outBuf[t];
    }
  }

  // Inserters are machines too: items in flight in claws belong to inMachines
  for (let i = 0; i < world.inserters.length; i++) {
    const ins = world.inserters[i];
    if (ins.heldItem > 0) {
      inMachines[ins.heldItem]++;
    }
  }

  for (let i = 0; i < world.chests.length; i++) {
    const c = world.chests[i];
    for (let t = 1; t < ITEM_COUNT; t++) {
      inChests[t] += c.inv[t];
    }
  }

  let totalProduced = 0;
  let totalConsumed = 0;
  let totalBelts = 0;
  let totalMachines = 0;
  let totalChests = 0;
  let mismatchTypes = 0;
  let maxDelta = 0;

  for (let t = 1; t < ITEM_COUNT; t++) {
    const prod = world.produced[t];
    const cons = world.consumed[t];
    const rhs = cons + onBelts[t] + inMachines[t] + inChests[t];
    const diff = Math.abs(prod - rhs);
    if (diff !== 0) {
      mismatchTypes++;
      if (diff > maxDelta) maxDelta = diff;
    }
    totalProduced += prod;
    totalConsumed += cons;
    totalBelts += onBelts[t];
    totalMachines += inMachines[t];
    totalChests += inChests[t];
  }

  world.cachedBeltItemCount = totalBeltItems;

  return {
    ok: mismatchTypes === 0 && overlapViolations === 0 && boundsViolations === 0,
    mismatchTypes,
    maxDelta,
    overlapViolations,
    boundsViolations,
    totalProduced,
    totalConsumed,
    totalBelts,
    totalMachines,
    totalChests,
  };
}

// Compute live factory bottleneck summary for Bottleneck Overlay
export function getBottleneckReport(world) {
  const counts = {
    working: 0,
    noPower: 0,
    lowPower: 0,
    noInput: 0,
    outputFull: 0,
    noRecipe: 0,
    noFuel: 0,
    noOre: 0,
    idle: 0,
    stalledBelts: 0,
  };
  const issues = []; // grouped hotspots

  const missingItemMap = new Map(); // itemId -> { count, sampleEnt }
  const blockedMachineMap = new Map(); // type -> { count, sampleEnt }
  const powerIssues = [];

  for (const m of world.machines) {
    if (m.type === ENT_LANDING_POD) continue;
    switch (m.status) {
      case STATUS_WORKING: counts.working++; break;
      case STATUS_NO_POWER:
        counts.noPower++;
        powerIssues.push(m);
        break;
      case STATUS_LOW_POWER:
        counts.lowPower++;
        powerIssues.push(m);
        break;
      case STATUS_NO_INPUT: {
        counts.noInput++;
        // Find which item is missing
        let missingKey = m.statusDetail || '재료 부족';
        let entry = missingItemMap.get(missingKey);
        if (!entry) { entry = { count: 0, sample: m, detail: missingKey }; missingItemMap.set(missingKey, entry); }
        entry.count++;
        break;
      }
      case STATUS_OUTPUT_FULL: {
        counts.outputFull++;
        const k = BUILDINGS[m.type].name;
        let entry = blockedMachineMap.get(k);
        if (!entry) { entry = { count: 0, sample: m, name: k }; blockedMachineMap.set(k, entry); }
        entry.count++;
        break;
      }
      case STATUS_NO_RECIPE: counts.noRecipe++; break;
      case STATUS_NO_FUEL:
        counts.noFuel++;
        issues.push({
          severity: 100,
          kind: 'fuel',
          label: `발전기 연료(석탄) 부족`,
          x: m.x + m.w * 0.5,
          y: m.y + m.h * 0.5,
        });
        break;
      case STATUS_NO_ORE: counts.noOre++; break;
      default: counts.idle++; break;
    }
  }

  for (const l of world.lines) {
    if (l.stalled) counts.stalledBelts++;
  }

  // Summarize top power net shortages
  for (const net of world.powerNets) {
    if (net.demandKW > 0 && net.satisfaction < 0.95) {
      const sample = net.poles[0] || net.consumers[0];
      issues.push({
        severity: 95,
        kind: 'power',
        label: `전력망 #${net.id + 1} 부족 (${Math.round(net.satisfaction * 100)}%, ${Math.round(net.supplyKW)}/${Math.round(net.demandKW)} kW)`,
        x: sample ? sample.x + 0.5 : world.w * 0.5,
        y: sample ? sample.y + 0.5 : world.h * 0.5,
      });
    }
  }

  if (counts.noPower > 0) {
    const sample = powerIssues.find(m => m.status === STATUS_NO_POWER);
    if (sample) {
      issues.push({
        severity: 90,
        kind: 'power',
        label: `전력 미연결 기계 ${counts.noPower}대`,
        x: sample.x + sample.w * 0.5,
        y: sample.y + sample.h * 0.5,
      });
    }
  }

  for (const entry of missingItemMap.values()) {
    issues.push({
      severity: 70 + Math.min(20, entry.count),
      kind: 'input',
      label: `${entry.detail} (${entry.count}대 대기)`,
      x: entry.sample.x + entry.sample.w * 0.5,
      y: entry.sample.y + entry.sample.h * 0.5,
    });
  }

  for (const entry of blockedMachineMap.values()) {
    issues.push({
      severity: 60 + Math.min(20, entry.count),
      kind: 'output',
      label: `${entry.name} 출력 막힘 (${entry.count}대 정체)`,
      x: entry.sample.x + entry.sample.w * 0.5,
      y: entry.sample.y + entry.sample.h * 0.5,
    });
  }

  issues.sort((a, b) => b.severity - a.severity);
  return { counts, topIssues: issues.slice(0, 6) };
}

// ============================================================
// Deterministic Save / Load & Deep Equivalence Verification
// ============================================================

function packSparseInt32(arr) {
  const out = [];
  for (let i = 1; i < arr.length; i++) {
    if (arr[i] !== 0) out.push(i, arr[i]);
  }
  return out;
}

function unpackSparseInt32(arr, pairs) {
  arr.fill(0);
  let total = 0;
  for (let i = 0; i < pairs.length; i += 2) {
    arr[pairs[i]] = pairs[i + 1];
    total += pairs[i + 1];
  }
  return total;
}

export function serializeWorld(world) {
  ensureRebuilt(world);

  // Sort entities by id for canonical serialization
  const sortedEnts = Array.from(world.entities.values()).sort((a, b) => a.id - b.id);
  const ents = sortedEnts.map(e => {
    const def = BUILDINGS[e.type];
    const obj = { id: e.id, t: e.type, x: e.x, y: e.y, d: e.dir };
    if (def.isSplitter) {
      obj.it = [e.inToggle[0], e.inToggle[1]];
      obj.ot = [e.outToggle[0], e.outToggle[1]];
    }
    if (def.isInserter) {
      obj.ap = e.armProgress;
      obj.st = e.state;
      obj.hi = e.heldItem;
    }
    if (def.isChest) {
      obj.inv = packSparseInt32(e.inv);
    }
    if (def.isMachine) {
      obj.pr = e.progress;
      obj.rc = e.recipeId;
      obj.ib = packSparseInt32(e.inBuf);
      obj.ob = packSparseInt32(e.outBuf);
      obj.fe = e.fuelEnergy;
      obj.rp = e.rocketParts;
    }
    return obj;
  });

  // Serialize exact TransportLine items in canonical lineId order
  const lineItems = world.lines.map(line => {
    const arr = new Array(line.count * 2);
    for (let i = 0; i < line.count; i++) {
      arr[i * 2] = line.getPos(i);
      arr[i * 2 + 1] = line.getType(i);
    }
    return arr;
  });

  // Pack ore grid with RLE so custom/generated maps restore bit-for-bit
  const oreRLE = [];
  let runVal = world.ore[0];
  let runLen = 1;
  for (let i = 1; i < world.ore.length; i++) {
    if (world.ore[i] === runVal) runLen++;
    else {
      oreRLE.push(runVal, runLen);
      runVal = world.ore[i];
      runLen = 1;
    }
  }
  oreRLE.push(runVal, runLen);

  return JSON.stringify({
    v: 1,
    w: world.w,
    h: world.h,
    seed: world.seed,
    tick: world.tick,
    nextId: world.nextId,
    oreRLE,
    unlocked: Array.from(world.unlockedTechs).sort(),
    activeTech: world.activeTech,
    techProgress: world.techProgress,
    rocketsLaunched: world.rocketsLaunched,
    launchAnimTick: world.launchAnimTick,
    launchSiloId: world.launchSiloId,
    victoryTimeTicks: world.victoryTimeTicks,
    produced: Array.from(world.produced),
    consumed: Array.from(world.consumed),
    prevProducedSnap: Array.from(world.prevProducedSnap),
    ents,
    lineItems,
  });
}

export function deserializeWorld(jsonStr) {
  const data = typeof jsonStr === 'string' ? JSON.parse(jsonStr) : jsonStr;
  const world = new FactoryWorld(data.w, data.h, data.seed);
  world.generateTerrain(false);

  // Restore exact ore map from RLE
  let idx = 0;
  for (let i = 0; i < data.oreRLE.length; i += 2) {
    const val = data.oreRLE[i];
    const len = data.oreRLE[i + 1];
    world.ore.fill(val, idx, idx + len);
    idx += len;
  }

  world.tick = data.tick;
  world.unlockedTechs = new Set(data.unlocked);
  world.activeTech = data.activeTech;
  world.techProgress = { ...data.techProgress };
  world.rocketsLaunched = data.rocketsLaunched || 0;
  world.launchAnimTick = data.launchAnimTick || 0;
  world.launchSiloId = data.launchSiloId != null ? data.launchSiloId : -1;
  world.victoryTimeTicks = data.victoryTimeTicks != null ? data.victoryTimeTicks : -1;

  for (let i = 0; i < ITEM_COUNT; i++) {
    world.produced[i] = data.produced[i] || 0;
    world.consumed[i] = data.consumed[i] || 0;
    world.prevProducedSnap[i] = (data.prevProducedSnap && data.prevProducedSnap[i]) || 0;
  }

  // Restore all entities with exact IDs & internal states
  for (const o of data.ents) {
    const ent = world.placeEntity(o.t, o.x, o.y, o.d, { forceId: o.id, recipeId: o.rc });
    if (!ent) continue;
    const def = BUILDINGS[ent.type];
    if (def.isSplitter && o.it && o.ot) {
      ent.inToggle[0] = o.it[0];
      ent.inToggle[1] = o.it[1];
      ent.outToggle[0] = o.ot[0];
      ent.outToggle[1] = o.ot[1];
    }
    if (def.isInserter) {
      ent.armProgress = o.ap || 0;
      ent.state = o.st || 0;
      ent.heldItem = o.hi || 0;
    }
    if (def.isChest && o.inv) {
      ent.invTotal = unpackSparseInt32(ent.inv, o.inv);
    }
    if (def.isMachine) {
      ent.progress = o.pr || 0;
      ent.recipeId = o.rc != null ? o.rc : -1;
      ent.inTotal = o.ib ? unpackSparseInt32(ent.inBuf, o.ib) : 0;
      ent.outTotal = o.ob ? unpackSparseInt32(ent.outBuf, o.ob) : 0;
      ent.fuelEnergy = o.fe || 0;
      ent.rocketParts = o.rp || 0;
    }
  }
  world.nextId = data.nextId;

  // Deterministically rebuild transport topology & power networks
  rebuildTransportLines(world, false);
  rebuildEntityLinks(world);
  rebuildPowerNetworks(world);
  world.topologyDirty = false;
  world.powerDirty = false;

  // Restore exact TransportLine item positions & types
  if (data.lineItems && data.lineItems.length === world.lines.length) {
    for (let i = 0; i < world.lines.length; i++) {
      const line = world.lines[i];
      const arr = data.lineItems[i];
      for (let j = 0; j < arr.length; j += 2) {
        line.pushBack(arr[j], arr[j + 1]);
      }
    }
  }

  return world;
}

// Deterministic FNV-1a 32-bit hash & deep comparator for save/load equivalence proof
export function computeStateDigest(world) {
  const s = serializeWorld(world);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return { hash: (h >>> 0).toString(16).padStart(8, '0'), raw: s };
}
