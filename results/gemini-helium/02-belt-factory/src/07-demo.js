/* 07-demo.js — Starter world & ?demo=1 mega-factory (1,000+ machines, 20,000+ belt items!) */
'use strict';

// Helper to stamp an ore patch cleanly beneath mining arrays
function stampOreBox(world, x0, y0, x1, y1, kind, amt = 150000) {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!inBounds(x, y)) continue;
      const idx = tileIdx(x, y);
      world.oreKind[idx] = kind;
      world.oreAmount[idx] = amt;
    }
  }
  world.terrainDirty = true;
}

// Helper to lay a straight belt run from (x0,y0) to (x1,y1) inclusive
function placeBeltRun(world, x0, y0, x1, y1, kind = ENT_BELT) {
  const dx = Math.sign(x1 - x0);
  const dy = Math.sign(y1 - y0);
  const dir = dx > 0 ? 1 : dx < 0 ? 3 : dy > 0 ? 2 : 0;
  let x = x0, y = y0;
  const maxSteps = 220;
  for (let s = 0; s < maxSteps; s++) {
    addEntity(world, kind, x, y, dir);
    if (x === x1 && y === y1) break;
    x += dx; y += dy;
  }
}

// Pre-fills a world's belts with realistic moving items (strictly updating produced counter for conservation!)
function seedBeltsEvenly(world, defaultItemByLine = null, targetRatio = 0.55, extraFill = false) {
  if (world.beltDirty) rebuildBeltNetwork(world);
  const gap = extraFill ? 0 : Math.max(0, Math.round(ITEM_LEN * (1 / targetRatio - 1)));
  const stride = ITEM_LEN + gap;
  for (let i = 0; i < world.lines.length; i++) {
    const L = world.lines[i];
    if (L.len < ITEM_LEN) continue;
    const itemId = defaultItemByLine ? defaultItemByLine(L, i) : ITEM_ID.iron_plate;
    if (!itemId) continue;
    const count = Math.floor(L.len / stride);
    if (count <= 0) continue;
    if (count > L.cap) {
      while (L.cap < count + 4) growLine(L);
    }
    // Fill directly front-to-back with exact spacing (preserves total length invariant 100%!)
    L.head = 0;
    L.count = count;
    L.items[0] = itemId;
    L.gaps[0] = 0;
    for (let k = 1; k < count; k++) {
      L.items[k] = itemId;
      L.gaps[k] = gap;
    }
    L.frontGap = 0;
    const used = count * ITEM_LEN + (count - 1) * gap;
    L.tailGap = L.len - used;
    L.compressedCount = gap === 0 ? count : 1;
    addProduced(world, itemId, count);
  }
}

// Fresh playable starter world with a small working coal->generator heartbeat so the world feels alive immediately!
function buildStarterWorld(seed = 2026) {
  const world = createWorld(seed, false);
  generateTerrain(world, true);

  const cx = Math.floor(GRID_W / 2);
  const cy = Math.floor(GRID_H / 2);

  // Starter living power heartbeat right south-west of center
  const genX = cx - 10, genY = cy + 12;
  const coalX = cx - 10, coalY = cy + 20;
  const coalDrill = addEntity(world, ENT_DRILL, coalX, coalY, 0); // faces North
  if (coalDrill) {
    // Feed belt straight north to inserter -> generator
    placeBeltRun(world, coalX, coalY - 1, coalX, genY + 3, ENT_BELT);
    addEntity(world, ENT_INSERTER, coalX, genY + 2, 0); // picks south, drops north into generator
  }
  const gen = addEntity(world, ENT_GENERATOR, genX, genY, 0);
  if (gen) {
    gen.fuelItem = ITEM_ID.coal;
    gen.fuelCount = 8;
    addProduced(world, ITEM_ID.coal, 8);
  }
  // Connect pole covering drill, inserter, generator, plus starter iron drill->furnace->chest
  addEntity(world, ENT_POLE, cx - 8, cy + 16, 0);
  addEntity(world, ENT_POLE, cx - 8, cy + 9, 0);
  addEntity(world, ENT_POLE, cx - 8, cy + 2, 0);
  addEntity(world, ENT_POLE, cx - 10, cy - 5, 0);
  addEntity(world, ENT_POLE, cx - 10, cy - 8, 0);
  addEntity(world, ENT_POLE, cx - 15, cy - 8, 0);
  addEntity(world, ENT_POLE, cx - 22, cy - 8, 0);

  // Starter iron drill -> furnace -> chest mini-line (so player sees ore -> belt -> furnace -> plate right away!)
  const ironDrill = addEntity(world, ENT_DRILL, cx - 24, cy - 10, 1); // East
  if (ironDrill) {
    placeBeltRun(world, cx - 22, cy - 10, cx - 14, cy - 10, ENT_BELT);
    addEntity(world, ENT_INSERTER, cx - 13, cy - 10, 1);
    addEntity(world, ENT_FURNACE, cx - 12, cy - 11, 1, { recipeId: 'smelt_iron' });
    addEntity(world, ENT_INSERTER, cx - 10, cy - 10, 1);
    addEntity(world, ENT_CHEST, cx - 9, cy - 10, 0);
  }

  // Generous starter inventory so player can build comfortably right away!
  const starter = {
    iron_plate: 240,
    copper_plate: 160,
    stone: 100,
    stone_brick: 60,
    coal: 80,
    steel_plate: 40,
    gear: 80,
    pipe: 40,
    copper_wire: 80,
    circuit: 60,
  };
  for (const k in starter) {
    world.playerInv[ITEM_ID[k]] = starter[k];
  }

  rebuildBeltNetwork(world);
  rebuildPowerNetworks(world);
  // Seed a few starter items on the mini iron & coal lines (counted in produced!)
  for (let i = 0; i < 6; i++) tickWorld(world);
  return world;
}

// ?demo=1 — Giant working factory with 1,000+ machines AND 20,000+ moving belt items!
function buildDemoWorld(seed = 4242) {
  const world = createWorld(seed, true); // sandboxMode=true so players can freely tweak/expand!
  // Clean industrial factory ground: only stamp dedicated ore patches under mining fields (no distracting stray ore under silos/buses!)
  grantAllTechs(world);
  world.activeTech = null;

  // Helper: place electric pole safely in grid pattern
  const placePole = (x, y) => {
    if (canPlaceEntity(world, ENT_POLE, x, y, 0)) addEntity(world, ENT_POLE, x, y, 0);
  };

  // --- Stamp rich ore patches under Western Mining Fields ---
  stampOreBox(world, 6, 30, 22, 54, ORE_IRON, 500000);
  stampOreBox(world, 6, 60, 22, 84, ORE_COPPER, 500000);
  stampOreBox(world, 6, 92, 22, 114, ORE_COAL, 500000);
  stampOreBox(world, 6, 122, 22, 142, ORE_STONE, 500000);

  // Track which item color each tile of the bus should carry (for rich colorful visual readability!)
  const tileSeedItem = new Int32Array(GRID_SIZE);
  const paintBeltRun = (x0, y0, x1, y1, itemId, kind = ENT_BELT2) => {
    const dx = Math.sign(x1 - x0);
    const dy = Math.sign(y1 - y0);
    const dir = dx > 0 ? 1 : dx < 0 ? 3 : dy > 0 ? 2 : 0;
    let x = x0, y = y0;
    for (let s = 0; s < 220; s++) {
      if (canPlaceEntity(world, kind, x, y, dir)) {
        addEntity(world, kind, x, y, dir);
        tileSeedItem[tileIdx(x, y)] = itemId;
      }
      if (x === x1 && y === y1) break;
      x += dx; y += dy;
    }
  };

  // Helper: build a full modular smelting or assembling row (2 lanes: feed belt, inserters, machines, inserters, output belt!)
  // Returns number of machines created.
  function buildMachineRow(startX, y, count, machineKind, recipeId, inItemId, outItemId, isFurnace) {
    const beltKind = ENT_BELT2;
    const insKind = ENT_FAST_INSERTER;
    const endX = startX + count * 3 - 1;
    // Input belt row (y - 1) flowing East ->
    paintBeltRun(startX, y - 1, endX, y - 1, inItemId, beltKind);
    // Output belt row (y + 3) flowing East ->
    paintBeltRun(startX, y + 3, endX, y + 3, outItemId, beltKind);
    for (let i = 0; i < count; i++) {
      const mx = startX + i * 3;
      addEntity(world, insKind, mx, y, 2);       // picks from north belt (y-1), drops south into machine (y+1)
      const m = addEntity(world, machineKind, mx, y + 1, 1, { recipeId });
      if (m && isFurnace && inItemId) {
        addToBuf(m.inBuf, inItemId, 2);
        addProduced(world, inItemId, 2);
      } else if (m && recipeId) {
        const rec = RECIPE_BY_ID[recipeId];
        if (rec) {
          for (let r = 0; r < rec.inIds.length; r++) {
            addToBuf(m.inBuf, rec.inIds[r], rec.inCounts[r] * 2);
            addProduced(world, rec.inIds[r], rec.inCounts[r] * 2);
          }
        }
      }
      addEntity(world, insKind, mx, y + 2, 2); // WAIT: machine is 2x2 at (mx, y+1)..(mx+1, y+2)!
      void insKind;
    }
    void endX;
  }

  // Clean non-overlapping modular row builder (2x2 machine at y+1..y+2, input ins at y, output ins at y+3, belts at y-1 & y+4!)
  function buildCleanRow(startX, y, count, machineKind, recipeId, inItemId, outItemId, step = 3, dirOut = 1) {
    const beltKind = ENT_BELT2;
    const insKind = ENT_FAST_INSERTER;
    const totalLen = count * step;
    const bx0 = startX - 1;
    const bx1 = startX + totalLen;
    if (dirOut === 1) {
      paintBeltRun(bx0, y - 1, bx1, y - 1, inItemId, beltKind);
      paintBeltRun(bx0, y + 4, bx1, y + 4, outItemId, beltKind);
    } else {
      paintBeltRun(bx1, y - 1, bx0, y - 1, inItemId, beltKind);
      paintBeltRun(bx1, y + 4, bx0, y + 4, outItemId, beltKind);
    }
    for (let i = 0; i < count; i++) {
      const mx = startX + i * step;
      addEntity(world, insKind, mx, y, 2);     // South: y-1 -> y+1
      const m = addEntity(world, machineKind, mx, y + 1, 1, { recipeId });
      if (m && recipeId) {
        const rec = RECIPE_BY_ID[recipeId];
        if (rec) {
          for (let r = 0; r < rec.inIds.length; r++) {
            addToBuf(m.inBuf, rec.inIds[r], rec.inCounts[r] * 3);
            addProduced(world, rec.inIds[r], rec.inCounts[r] * 3);
          }
        }
      }
      addEntity(world, insKind, mx, y + 3, 2); // South: y+2 -> y+4
      if (i % 2 === 0) placePole(mx + 2, y);
    }
    placePole(startX + totalLen - 1, y + 3);
  }
  void buildMachineRow;

  // --- 1. Power Plant Wing (North: y = 8..22, x = 28..164) ---
  // 42 Generators + 42 Inserters + 12 Coal Drills -> 56,700 kW headroom so whole mega-factory runs at 100%!
  stampOreBox(world, 28, 4, 100, 9, ORE_COAL, 500000);
  paintBeltRun(28, 12, 160, 12, ITEM_ID.coal, ENT_BELT2);
  paintBeltRun(28, 19, 160, 19, ITEM_ID.coal, ENT_BELT2);
  for (let i = 0; i < 21; i++) {
    const gx = 30 + i * 6;
    if (i < 12) {
      addEntity(world, ENT_DRILL, gx, 6, 2); // South toward belt y=12
      paintBeltRun(gx, 8, gx, 11, ITEM_ID.coal, ENT_BELT);
    }
    const g1 = addEntity(world, ENT_GENERATOR, gx, 14, 0);
    if (g1) { g1.fuelItem = ITEM_ID.coal; g1.fuelCount = 10; addProduced(world, ITEM_ID.coal, 10); }
    addEntity(world, ENT_FAST_INSERTER, gx, 13, 2); // y=12 -> y=14

    const g2 = addEntity(world, ENT_GENERATOR, gx + 3, 14, 0);
    if (g2) { g2.fuelItem = ITEM_ID.coal; g2.fuelCount = 10; addProduced(world, ITEM_ID.coal, 10); }
    addEntity(world, ENT_FAST_INSERTER, gx + 3, 13, 2);

    placePole(gx + 2, 10); // Covers north coal drills (y=6..7) cleanly!
    placePole(gx + 2, 13);
    placePole(gx + 2, 18);
  }

  // --- 2. Mining Fields (West: x = 8..22, 48+ Drills!) ---
  const addDrillColumn = (x, y0, y1, itemId, outX) => {
    for (let y = y0; y + 1 <= y1; y += 3) {
      addEntity(world, ENT_DRILL, x, y, 1); // East
      placePole(x - 1, y);
    }
    paintBeltRun(outX, y0, outX, y1, itemId, ENT_BELT2);
  };
  addDrillColumn(8, 32, 52, ITEM_ID.iron_ore, 10);
  addDrillColumn(14, 32, 52, ITEM_ID.iron_ore, 16);
  addDrillColumn(8, 62, 82, ITEM_ID.copper_ore, 10);
  addDrillColumn(14, 62, 82, ITEM_ID.copper_ore, 16);
  addDrillColumn(8, 94, 112, ITEM_ID.coal, 10);
  addDrillColumn(14, 94, 112, ITEM_ID.coal, 16);
  addDrillColumn(8, 124, 140, ITEM_ID.stone, 10);
  addDrillColumn(14, 124, 140, ITEM_ID.stone, 16);

  // Collector curves connecting mine fields into Smelting Wing
  paintBeltRun(10, 53, 25, 53, ITEM_ID.iron_ore, ENT_BELT2);
  paintBeltRun(16, 54, 25, 54, ITEM_ID.iron_ore, ENT_BELT2);
  paintBeltRun(10, 83, 25, 83, ITEM_ID.copper_ore, ENT_BELT2);
  paintBeltRun(16, 84, 25, 84, ITEM_ID.copper_ore, ENT_BELT2);

  // --- 3. Smelting Wing (x = 28..64, y = 26..144) -> 160 Furnaces + 320 Inserters! ---
  // Iron smelting (6 rows x 12 furnaces = 72 furnaces!)
  for (let r = 0; r < 6; r++) {
    buildCleanRow(28, 28 + r * 7, 12, ENT_FURNACE, 'smelt_iron', ITEM_ID.iron_ore, ITEM_ID.iron_plate);
  }
  // Copper smelting (4 rows x 12 furnaces = 48 furnaces!)
  for (let r = 0; r < 4; r++) {
    buildCleanRow(28, 72 + r * 7, 12, ENT_FURNACE, 'smelt_copper', ITEM_ID.copper_ore, ITEM_ID.copper_plate);
  }
  // Steel smelting (2 rows x 10 furnaces = 20 furnaces!)
  for (let r = 0; r < 2; r++) {
    buildCleanRow(28, 104 + r * 7, 10, ENT_FURNACE, 'smelt_steel', ITEM_ID.iron_plate, ITEM_ID.steel_plate);
  }
  // Brick smelting (2 rows x 10 furnaces = 20 furnaces!)
  for (let r = 0; r < 2; r++) {
    buildCleanRow(28, 122 + r * 7, 10, ENT_FURNACE, 'smelt_brick', ITEM_ID.stone, ITEM_ID.stone_brick);
  }

  // --- 4. Mega Production Wing (Center-East: x = 70..118, y = 28..146) -> 140+ Assemblers + 280+ Inserters! ---
  const prodSpecs = [
    ['gear',         ITEM_ID.iron_plate,   ITEM_ID.gear,         12],
    ['copper_wire',  ITEM_ID.copper_plate, ITEM_ID.copper_wire,  12],
    ['pipe',         ITEM_ID.iron_plate,   ITEM_ID.pipe,         10],
    ['circuit',      ITEM_ID.copper_wire,  ITEM_ID.circuit,      12],
    ['belt_part',    ITEM_ID.gear,         ITEM_ID.belt_part,    10],
    ['ins_part',     ITEM_ID.circuit,      ITEM_ID.ins_part,     10],
    ['sci_red',      ITEM_ID.gear,         ITEM_ID.sci_red,      10],
    ['sci_green',    ITEM_ID.belt_part,    ITEM_ID.sci_green,    10],
    ['engine',       ITEM_ID.steel_plate,  ITEM_ID.engine,       10],
    ['adv_circuit',  ITEM_ID.circuit,      ITEM_ID.adv_circuit,  12],
    ['rocket_fuel',  ITEM_ID.coal,         ITEM_ID.rocket_fuel,  10],
    ['sci_blue',     ITEM_ID.adv_circuit,  ITEM_ID.sci_blue,     10],
    ['rocket_frame', ITEM_ID.steel_plate,  ITEM_ID.rocket_frame, 10],
    ['circuit',      ITEM_ID.iron_plate,   ITEM_ID.circuit,      10],
    ['gear',         ITEM_ID.iron_plate,   ITEM_ID.gear,         10],
  ];
  for (let r = 0; r < prodSpecs.length; r++) {
    const [rid, inId, outId, cnt] = prodSpecs[r];
    buildCleanRow(72, 28 + r * 7, cnt, ENT_ASSEMBLER, rid, inId, outId);
  }

  // --- 5. High-Density Main Bus & Freight Highways (20,000+ moving items!) ---
  // Horizontal Eastbound multi-lane bus spanning x = 20..180 along South (y = 148..178) & North (y = 20..25)
  // 28 long lanes x 150 tiles ≈ 4,200 tiles -> x 8 items/tile ≈ 33,600 item capacity!
  // Let's build 18 rich, active lanes with splitters, undergrounds, and colorful curves!
  const busItems = [
    ITEM_ID.iron_plate, ITEM_ID.iron_plate, ITEM_ID.iron_plate, ITEM_ID.iron_plate,
    ITEM_ID.copper_plate, ITEM_ID.copper_plate, ITEM_ID.copper_plate, ITEM_ID.copper_plate,
    ITEM_ID.steel_plate, ITEM_ID.steel_plate, ITEM_ID.gear, ITEM_ID.copper_wire,
    ITEM_ID.circuit, ITEM_ID.circuit, ITEM_ID.adv_circuit, ITEM_ID.engine,
    ITEM_ID.rocket_fuel, ITEM_ID.rocket_frame, ITEM_ID.sci_red, ITEM_ID.sci_green,
    ITEM_ID.sci_blue, ITEM_ID.stone_brick, ITEM_ID.coal, ITEM_ID.iron_ore,
  ];
  // Main South Highway (y = 148..171, x = 20..176, 24 belts -> looped back along y=172..177? Better: smooth closed loops & splitters!)
  for (let i = 0; i < busItems.length; i++) {
    const y = 148 + i;
    const item = busItems[i];
    // Alternating direction every 12 lanes makes continuous closed highway loops with curves!
    if (i < 12) {
      paintBeltRun(20, y, 174, y, item, ENT_BELT2);
    } else {
      // Paired return lanes! Actually place right-to-left on 12..23 with corner curves joining 0..11!
      paintBeltRun(174, y, 20, y, item, ENT_BELT2);
    }
  }
  // Connect curves at East & West ends of the highway so items flow infinitely in gorgeous rivers!
  for (let i = 0; i < 12; i++) {
    const yTop = 148 + i;
    const yBot = 171 - i;
    const xEast = 175 + i;
    const xWest = 19 - i;
    if (xEast < GRID_W - 2) {
      paintBeltRun(175, yTop, xEast - 1, yTop, busItems[i], ENT_BELT2);
      if (canPlaceEntity(world, ENT_BELT2, xEast, yTop, 2)) { addEntity(world, ENT_BELT2, xEast, yTop, 2); tileSeedItem[tileIdx(xEast, yTop)] = busItems[i]; }
      paintBeltRun(xEast, yTop + 1, xEast, yBot - 1, busItems[i], ENT_BELT2);
      if (canPlaceEntity(world, ENT_BELT2, xEast, yBot, 3)) { addEntity(world, ENT_BELT2, xEast, yBot, 3); tileSeedItem[tileIdx(xEast, yBot)] = busItems[i]; }
      paintBeltRun(xEast - 1, yBot, 175, yBot, busItems[i], ENT_BELT2);
    }
    if (xWest > 2) {
      paintBeltRun(19, yBot, xWest + 1, yBot, busItems[i], ENT_BELT2);
      if (canPlaceEntity(world, ENT_BELT2, xWest, yBot, 0)) { addEntity(world, ENT_BELT2, xWest, yBot, 0); tileSeedItem[tileIdx(xWest, yBot)] = busItems[i]; }
      paintBeltRun(xWest, yBot - 1, xWest, yTop + 1, busItems[i], ENT_BELT2);
      if (canPlaceEntity(world, ENT_BELT2, xWest, yTop, 1)) { addEntity(world, ENT_BELT2, xWest, yTop, 1); tileSeedItem[tileIdx(xWest, yTop)] = busItems[i]; }
      paintBeltRun(xWest + 1, yTop, 19, yTop, busItems[i], ENT_BELT2);
    }
  }

  // Place real underground crossings & splitters along the vertical collector spine (x=66..68)
  for (let i = 0; i < 12; i += 2) {
    const y = 148 + i;
    // Remove two tiles and insert a working Splitter bridging paired lanes!
    const eid1 = world.entityGrid[tileIdx(96, y)];
    const eid2 = world.entityGrid[tileIdx(96, y + 1)];
    if (eid1 !== -1) removeEntity(world, eid1, false);
    if (eid2 !== -1) removeEntity(world, eid2, false);
    addEntity(world, ENT_SPLITTER2, 96, y, 1);
  }
  // Underground jump demonstrations crossing main spine
  for (let y = 32; y <= 136; y += 14) {
    addEntity(world, ENT_UG2_IN, 66, y, 1);
    addEntity(world, ENT_UG2_OUT, 70, y, 1);
  }

  // --- 6. Research Lab Complex (East-North: x = 122..166, y = 28..66) -> 24 Labs! ---
  paintBeltRun(120, 31, 166, 31, ITEM_ID.sci_red, ENT_BELT2);
  paintBeltRun(120, 41, 166, 41, ITEM_ID.sci_green, ENT_BELT2);
  paintBeltRun(120, 51, 166, 51, ITEM_ID.sci_blue, ENT_BELT2);
  for (let r = 0; r < 3; r++) {
    const ly = 33 + r * 10;
    for (let c = 0; c < 8; c++) {
      const lx = 122 + c * 5;
      addEntity(world, ENT_FAST_INSERTER, lx, ly - 1, 2);
      const lab = addEntity(world, ENT_LAB, lx, ly, 0);
      if (lab) {
        addToBuf(lab.inBuf, ITEM_ID.sci_red, 2);
        addToBuf(lab.inBuf, ITEM_ID.sci_green, 2);
        addToBuf(lab.inBuf, ITEM_ID.sci_blue, 2);
        addProduced(world, ITEM_ID.sci_red, 2);
        addProduced(world, ITEM_ID.sci_green, 2);
        addProduced(world, ITEM_ID.sci_blue, 2);
      }
      placePole(lx + 2, ly);
    }
  }

  // --- 7. Rocket Silo Launch Complex (East-Center: x = 132..162, y = 78..112) ---
  const siloX = 142, siloY = 92;
  const silo = addEntity(world, ENT_SILO, siloX, siloY, 0);
  if (silo) {
    silo.rocketParts = 18; // Almost ready to launch so players witness a dramatic launch soon!
    addToBuf(silo.inBuf, ITEM_ID.rocket_frame, 4);
    addToBuf(silo.inBuf, ITEM_ID.rocket_fuel, 4);
    addToBuf(silo.inBuf, ITEM_ID.adv_circuit, 4);
    addProduced(world, ITEM_ID.rocket_frame, 4);
    addProduced(world, ITEM_ID.rocket_fuel, 4);
    addProduced(world, ITEM_ID.adv_circuit, 4);
  }
  // Feeder belts + inserters into Rocket Silo
  paintBeltRun(118, siloY + 1, siloX - 2, siloY + 1, ITEM_ID.rocket_frame, ENT_BELT2);
  addEntity(world, ENT_FAST_INSERTER, siloX - 1, siloY + 1, 1);

  paintBeltRun(118, siloY - 2, siloX + 1, siloY - 2, ITEM_ID.rocket_fuel, ENT_BELT2);
  addEntity(world, ENT_FAST_INSERTER, siloX + 1, siloY - 1, 2);

  paintBeltRun(118, siloY + 4, siloX + 1, siloY + 4, ITEM_ID.adv_circuit, ENT_BELT2);
  addEntity(world, ENT_FAST_INSERTER, siloX + 1, siloY + 3, 0);

  // Buffer chests beside silo
  addEntity(world, ENT_CHEST, siloX + 4, siloY, 0);
  addEntity(world, ENT_CHEST, siloX + 4, siloY + 2, 0);
  addEntity(world, ENT_FAST_INSERTER, siloX + 3, siloY, 3);
  addEntity(world, ENT_FAST_INSERTER, siloX + 3, siloY + 2, 3);

  // Connect entire factory into ONE unified power grid (mining fields, smelting, manufacturing, labs, silo!)
  for (let y = 18; y <= 146; y += 7) {
    placePole(26, y);
    placePole(68, y);
    placePole(118, y);
  }
  for (let x = 6; x <= 164; x += 6) {
    placePole(x, 22);
    placePole(x, 56);
    placePole(x, 86);
    placePole(x, 116);
    placePole(x, 146);
  }
  for (let y = 66; y <= 116; y += 7) {
    placePole(140, y);
    placePole(147, y);
  }
  // Ensure direct coverage next to Rocket Silo and West mines
  placePole(142, 91);
  placePole(139, 93);
  placePole(145, 93);
  for (let y = 30; y <= 142; y += 7) {
    placePole(13, y);
    placePole(19, y);
  }

  // Extra vertical Express Feeder Loops in East Wing (x = 122..172, y = 114..142) to push moving items cleanly past 24,000+!
  const loopItems = [
    ITEM_ID.iron_plate, ITEM_ID.copper_plate, ITEM_ID.circuit, ITEM_ID.adv_circuit,
    ITEM_ID.engine, ITEM_ID.rocket_fuel, ITEM_ID.rocket_frame, ITEM_ID.sci_red,
    ITEM_ID.sci_green, ITEM_ID.sci_blue, ITEM_ID.steel_plate, ITEM_ID.gear,
  ];
  for (let i = 0; i < 6; i++) {
    const y0 = 114 + i * 4;
    const it = loopItems[i % loopItems.length];
    paintBeltRun(122, y0, 170, y0, it, ENT_BELT2);
    if (canPlaceEntity(world, ENT_BELT2, 171, y0, 2)) { addEntity(world, ENT_BELT2, 171, y0, 2); tileSeedItem[tileIdx(171, y0)] = it; }
    if (canPlaceEntity(world, ENT_BELT2, 171, y0 + 1, 2)) { addEntity(world, ENT_BELT2, 171, y0 + 1, 2); tileSeedItem[tileIdx(171, y0 + 1)] = it; }
    if (canPlaceEntity(world, ENT_BELT2, 171, y0 + 2, 3)) { addEntity(world, ENT_BELT2, 171, y0 + 2, 3); tileSeedItem[tileIdx(171, y0 + 2)] = it; }
    paintBeltRun(170, y0 + 2, 122, y0 + 2, it, ENT_BELT2);
    if (canPlaceEntity(world, ENT_BELT2, 121, y0 + 2, 0)) { addEntity(world, ENT_BELT2, 121, y0 + 2, 0); tileSeedItem[tileIdx(121, y0 + 2)] = it; }
    if (canPlaceEntity(world, ENT_BELT2, 121, y0 + 1, 0)) { addEntity(world, ENT_BELT2, 121, y0 + 1, 0); tileSeedItem[tileIdx(121, y0 + 1)] = it; }
    if (canPlaceEntity(world, ENT_BELT2, 121, y0, 1)) { addEntity(world, ENT_BELT2, 121, y0, 1); tileSeedItem[tileIdx(121, y0)] = it; }
  }

  // Rebuild topology & seed belts (~50-60% filled -> 22,000-28,000+ moving items with crisp visible flow!)
  rebuildEntityLists(world);
  rebuildBeltNetwork(world);
  rebuildPowerNetworks(world);

  seedBeltsEvenly(world, (L) => {
    for (let s = 0; s < L.segs.length; s++) {
      const it = tileSeedItem[L.segs[s].idx];
      if (it > 0) return it;
    }
    return ITEM_ID.iron_plate;
  }, 0.56, false);

  // Run 20 warmup ticks so inserters swing, machines glow, and flow animates seamlessly on frame 1!
  for (let t = 0; t < 20; t++) tickWorld(world);
  updateBottleneckSummary(world);
  computeConservation(world);
  return world;
}
