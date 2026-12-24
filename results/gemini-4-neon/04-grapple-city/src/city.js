// Seeded 2.4km x 2.4km city generator with 4 distinct districts, spatial hash grid,
// exact 3D AABB raycasting, and road traffic lanes.

import { CITY_CFG, DISTRICTS } from './config.js';
import { PRNG } from './prng.js';

export function getDistrictAt(x, z) {
  if (z >= 490) return DISTRICTS.HARBOR;
  if (Math.abs(x) < 470 && z > -480 && z < 490) return DISTRICTS.FINANCIAL;
  if (x >= 470 || (z <= -480 && x >= -80)) return DISTRICTS.REDEV;
  return DISTRICTS.MIDTOWN;
}

export class City {
  constructor(seed = CITY_CFG.DEFAULT_SEED) {
    this.seed = seed >>> 0;
    this.halfSize = CITY_CFG.HALF_SIZE;
    this.waterZ = CITY_CFG.HARBOR_WATER_Z;
    this.cellSize = CITY_CFG.CELL_SIZE;
    this.gridMin = -this.halfSize - 120;
    this.gridDim = Math.ceil(((this.halfSize + 120) * 2) / this.cellSize);
    this.cells = new Array(this.gridDim * this.gridDim);
    for (let i = 0; i < this.cells.length; i++) this.cells[i] = [];

    this.buildings = [];
    this.roadsX = []; // East-West road center Zs + widths
    this.roadsZ = []; // North-South road center Xs + widths
    this.trafficLanes = [];
    this.plazas = [];
    this.piers = [];
    this.queryStamp = 1;

    this._generate();
  }

  _addBuilding(b) {
    const id = this.buildings.length;
    const minY = b.minY ?? 0;
    const maxY = b.maxY;
    const building = {
      id,
      minX: b.minX,
      maxX: b.maxX,
      minY,
      maxY,
      minZ: b.minZ,
      maxZ: b.maxZ,
      cx: (b.minX + b.maxX) * 0.5,
      cy: (minY + maxY) * 0.5,
      cz: (b.minZ + b.maxZ) * 0.5,
      w: b.maxX - b.minX,
      h: maxY - minY,
      d: b.maxZ - b.minZ,
      district: b.district,
      style: b.style || 'tower', // 'tower', 'glass', 'concrete', 'crane', 'warehouse', 'container', 'midtown', 'cap'
      tint: b.tint ?? 0xffffff,
      _stamp: 0,
    };
    this.buildings.push(building);

    const cx0 = this._cellCoord(building.minX - 1);
    const cx1 = this._cellCoord(building.maxX + 1);
    const cz0 = this._cellCoord(building.minZ - 1);
    const cz1 = this._cellCoord(building.maxZ + 1);
    for (let cz = cz0; cz <= cz1; cz++) {
      const row = cz * this.gridDim;
      for (let cx = cx0; cx <= cx1; cx++) {
        this.cells[row + cx].push(building);
      }
    }
    return building;
  }

  _cellCoord(v) {
    const c = Math.floor((v - this.gridMin) / this.cellSize);
    if (c < 0) return 0;
    if (c >= this.gridDim) return this.gridDim - 1;
    return c;
  }

  _generate() {
    const rng = new PRNG(this.seed);

    // Build deterministic avenue grid covering [-1200, 1200] in X and [-1200, 1000] in Z
    const xBlocks = this._generateAxisBlocks(rng, -this.halfSize, this.halfSize, true);
    const zBlocks = this._generateAxisBlocks(rng, -this.halfSize, this.waterZ - 24, false);

    // Record roads between blocks
    for (let i = 0; i < xBlocks.roads.length; i++) {
      this.roadsZ.push(xBlocks.roads[i]);
    }
    for (let i = 0; i < zBlocks.roads.length; i++) {
      this.roadsX.push(zBlocks.roads[i]);
    }

    // Build traffic lanes along every road
    this._buildTrafficLanes(rng);

    // Populate blocks with district-specific architecture
    const financialTints = [0x9ec4dc, 0x8bb6d4, 0xb2d0e2, 0x7ba4c4, 0xc3d7e4, 0x8ca9bc];
    const redevTints = [0xc9beb0, 0xb7a896, 0xa89f96, 0xd4b692, 0x9b958e];
    const midtownTints = [0xd8c3a8, 0xc9b199, 0xd4c8b8, 0xbba898, 0xc6b8ac, 0xd2b79c];
    const warehouseTints = [0x8c97a2, 0x9ea5aa, 0x7c8a96, 0xa89e92];
    const containerTints = [0xd14d3c, 0x2c78a8, 0x2f8f7c, 0xd89b2b, 0x5d6d82, 0xc76432];

    for (let zi = 0; zi < zBlocks.spans.length; zi++) {
      const zSpan = zBlocks.spans[zi];
      const bMinZ = zSpan.min + 3.0; // sidewalk setback
      const bMaxZ = zSpan.max - 3.0;
      const blockD = bMaxZ - bMinZ;
      if (blockD < 18) continue;

      for (let xi = 0; xi < xBlocks.spans.length; xi++) {
        const xSpan = xBlocks.spans[xi];
        const bMinX = xSpan.min + 3.0;
        const bMaxX = xSpan.max - 3.0;
        const blockW = bMaxX - bMinX;
        if (blockW < 18) continue;

        const cx = (bMinX + bMaxX) * 0.5;
        const cz = (bMinZ + bMaxZ) * 0.5;
        const district = getDistrictAt(cx, cz);

        // Create a central grand plaza right around (0, 0) for dramatic hero start & breathing space
        if (Math.abs(cx) < 42 && Math.abs(cz) < 42) {
          this.plazas.push({ minX: bMinX, maxX: bMaxX, minZ: bMinZ, maxZ: bMaxZ, district });
          // Place a sleek low launch pavilion in the central plaza
          this._addBuilding({
            minX: cx - 14,
            maxX: cx + 14,
            minY: 0,
            maxY: 16,
            minZ: cz - 14,
            maxZ: cz + 14,
            district,
            style: 'glass',
            tint: 0xa6cce0,
          });
          continue;
        }

        if (district === DISTRICTS.FINANCIAL) {
          this._populateFinancialBlock(rng, bMinX, bMaxX, bMinZ, bMaxZ, financialTints);
        } else if (district === DISTRICTS.REDEV) {
          this._populateRedevBlock(rng, bMinX, bMaxX, bMinZ, bMaxZ, redevTints);
        } else if (district === DISTRICTS.HARBOR) {
          this._populateHarborBlock(rng, bMinX, bMaxX, bMinZ, bMaxZ, warehouseTints, containerTints);
        } else {
          this._populateMidtownBlock(rng, bMinX, bMaxX, bMinZ, bMaxZ, midtownTints);
        }
      }
    }

    // Add iconic Harbor Quay Gantry Cranes and Waterfront Piers along z >= waterZ
    this._populateHarborWaterfront(rng, containerTints);
  }

  _generateAxisBlocks(rng, minCoord, maxCoord, isX) {
    const spans = [];
    const roads = [];
    let cursor = minCoord;
    let idx = 0;

    // Ensure a crisp major central boulevard near 0
    while (cursor < maxCoord - 45) {
      // Determine road width (avenues every 3rd street are wider)
      const isMajor = idx % 3 === 0 || Math.abs(cursor) < 40;
      const inHarbor = !isX && cursor > 480;
      const roadW = inHarbor
        ? rng.range(24, 34)
        : isMajor
          ? rng.range(24, 30)
          : rng.range(16, 22);

      if (idx > 0) {
        roads.push({ center: cursor + roadW * 0.5, width: roadW, isMajor });
        cursor += roadW;
      }

      const blockSize = inHarbor
        ? rng.range(72, 118)
        : Math.abs(cursor) < 460
          ? rng.range(54, 86)
          : rng.range(60, 96);

      const nextEnd = Math.min(maxCoord, cursor + blockSize);
      if (nextEnd - cursor >= 28) {
        spans.push({ min: cursor, max: nextEnd });
      }
      cursor = nextEnd;
      idx++;
    }

    return { spans, roads };
  }

  _buildTrafficLanes(rng) {
    // East-West roads (cars drive along X at fixed Z)
    for (const road of this.roadsX) {
      if (road.center > this.waterZ - 16) continue;
      const laneOffset = Math.max(3.6, road.width * 0.24);
      const speedBase = road.isMajor ? 22 : 16;
      this.trafficLanes.push({
        axis: 'x',
        coord: road.center - laneOffset,
        dir: 1,
        min: -this.halfSize,
        max: this.halfSize,
        speed: speedBase + rng.range(-2, 4),
      });
      this.trafficLanes.push({
        axis: 'x',
        coord: road.center + laneOffset,
        dir: -1,
        min: -this.halfSize,
        max: this.halfSize,
        speed: speedBase + rng.range(-2, 4),
      });
    }

    // North-South roads (cars drive along Z at fixed X)
    for (const road of this.roadsZ) {
      const laneOffset = Math.max(3.6, road.width * 0.24);
      const speedBase = road.isMajor ? 22 : 16;
      this.trafficLanes.push({
        axis: 'z',
        coord: road.center + laneOffset,
        dir: 1,
        min: -this.halfSize,
        max: this.waterZ - 26,
        speed: speedBase + rng.range(-2, 4),
      });
      this.trafficLanes.push({
        axis: 'z',
        coord: road.center - laneOffset,
        dir: -1,
        min: -this.halfSize,
        max: this.waterZ - 26,
        speed: speedBase + rng.range(-2, 4),
      });
    }
  }

  _populateFinancialBlock(rng, minX, maxX, minZ, maxZ, tints) {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const distFromCenter = Math.hypot(cx, cz);
    const coreFactor = Math.max(0, 1 - distFromCenter / 560);

    // Occasional pocket plaza
    if (rng.chance(0.06)) {
      this.plazas.push({ minX, maxX, minZ, maxZ, district: DISTRICTS.FINANCIAL });
      return;
    }

    // Split large blocks into 1 or 2 towers separated by a narrow dramatic sky-alley
    const splitX = w > 62 && rng.chance(0.65);
    const splitZ = !splitX && d > 62 && rng.chance(0.65);
    const lots = [];

    if (splitX) {
      const gap = rng.range(10, 16);
      const mid = (minX + maxX) * 0.5 + rng.range(-5, 5);
      lots.push([minX, mid - gap * 0.5, minZ, maxZ]);
      lots.push([mid + gap * 0.5, maxX, minZ, maxZ]);
    } else if (splitZ) {
      const gap = rng.range(10, 16);
      const mid = (minZ + maxZ) * 0.5 + rng.range(-5, 5);
      lots.push([minX, maxX, minZ, mid - gap * 0.5]);
      lots.push([minX, maxX, mid + gap * 0.5, maxZ]);
    } else {
      lots.push([minX, maxX, minZ, maxZ]);
    }

    for (const [lx0, lx1, lz0, lz1] of lots) {
      const lw = lx1 - lx0;
      const ld = lz1 - lz0;
      if (lw < 14 || ld < 14) continue;

      const insetX = rng.range(1.5, Math.min(6, lw * 0.14));
      const insetZ = rng.range(1.5, Math.min(6, ld * 0.14));
      const x0 = lx0 + insetX;
      const x1 = lx1 - insetX;
      const z0 = lz0 + insetZ;
      const z1 = lz1 - insetZ;

      const baseH = rng.range(92, 165) + coreFactor * rng.range(35, 85);
      const tint = rng.pick(tints);

      // Stepped skyscraper silhouette (podium + shaft + optional setback crown)
      if (baseH > 145 && x1 - x0 > 24 && z1 - z0 > 24 && rng.chance(0.62)) {
        const podiumH = rng.range(24, 44);
        this._addBuilding({
          minX: x0, maxX: x1, minY: 0, maxY: podiumH, minZ: z0, maxZ: z1,
          district: DISTRICTS.FINANCIAL, style: 'glass', tint,
        });
        const sInset = rng.range(3.5, 6.5);
        const shaftH = baseH * rng.range(0.76, 0.88);
        this._addBuilding({
          minX: x0 + sInset, maxX: x1 - sInset, minY: podiumH, maxY: shaftH,
          minZ: z0 + sInset, maxZ: z1 - sInset,
          district: DISTRICTS.FINANCIAL, style: 'glass', tint,
        });
        const cInset = sInset + rng.range(3.0, 5.5);
        if (x1 - x0 - cInset * 2 >= 10 && z1 - z0 - cInset * 2 >= 10) {
          this._addBuilding({
            minX: x0 + cInset, maxX: x1 - cInset, minY: shaftH, maxY: baseH,
            minZ: z0 + cInset, maxZ: z1 - cInset,
            district: DISTRICTS.FINANCIAL, style: 'glass', tint: 0xcfe4f0,
          });
        }
      } else {
        this._addBuilding({
          minX: x0, maxX: x1, minY: 0, maxY: baseH, minZ: z0, maxZ: z1,
          district: DISTRICTS.FINANCIAL, style: 'glass', tint,
        });
        // Rooftop penthouse / mechanical box
        if (x1 - x0 > 18 && z1 - z0 > 18 && rng.chance(0.5)) {
          const pw = (x1 - x0) * 0.42;
          const pd = (z1 - z0) * 0.42;
          const pcx = (x0 + x1) * 0.5;
          const pcz = (z0 + z1) * 0.5;
          this._addBuilding({
            minX: pcx - pw * 0.5, maxX: pcx + pw * 0.5,
            minY: baseH, maxY: baseH + rng.range(6, 14),
            minZ: pcz - pd * 0.5, maxZ: pcz + pd * 0.5,
            district: DISTRICTS.FINANCIAL, style: 'cap', tint: 0x627382,
          });
        }
      }
    }
  }

  _populateRedevBlock(rng, minX, maxX, minZ, maxZ, tints) {
    const w = maxX - minX;
    const d = maxZ - minZ;

    // Redevelopment has open excavation lots with tall dramatic tower cranes!
    if (rng.chance(0.24)) {
      this.plazas.push({ minX, maxX, minZ, maxZ, district: DISTRICTS.REDEV });
      // Spawn a massive yellow-orange tower crane you can swing off!
      const cx = rng.range(minX + 12, maxX - 12);
      const cz = rng.range(minZ + 12, maxZ - 12);
      const mastH = rng.range(85, 142);
      const mastHalf = 2.4;
      // Vertical steel mast
      this._addBuilding({
        minX: cx - mastHalf, maxX: cx + mastHalf,
        minY: 0, maxY: mastH,
        minZ: cz - mastHalf, maxZ: cz + mastHalf,
        district: DISTRICTS.REDEV, style: 'crane', tint: 0xe89624,
      });
      // Horizontal crane jib boom (grappleable & solid!)
      const boomLen = rng.range(36, 58);
      const alongX = rng.chance(0.5);
      const boomY = mastH - 4;
      if (alongX) {
        this._addBuilding({
          minX: cx - boomLen * 0.35, maxX: cx + boomLen * 0.65,
          minY: boomY, maxY: boomY + 3.4,
          minZ: cz - 1.8, maxZ: cz + 1.8,
          district: DISTRICTS.REDEV, style: 'crane', tint: 0xf2a72e,
        });
      } else {
        this._addBuilding({
          minX: cx - 1.8, maxX: cx + 1.8,
          minY: boomY, maxY: boomY + 3.4,
          minZ: cz - boomLen * 0.35, maxZ: cz + boomLen * 0.65,
          district: DISTRICTS.REDEV, style: 'crane', tint: 0xf2a72e,
        });
      }
      // Small site office / concrete foundation block
      if (w > 40 && d > 40) {
        this._addBuilding({
          minX: minX + 4, maxX: minX + 20,
          minY: 0, maxY: rng.range(14, 28),
          minZ: minZ + 4, maxZ: minZ + 22,
          district: DISTRICTS.REDEV, style: 'concrete', tint: rng.pick(tints),
        });
      }
      return;
    }

    // Irregular mid-rise concrete + partially finished towers with sharp height contrast
    const cols = w > 54 ? 2 : 1;
    const rows = d > 54 ? 2 : 1;
    const subW = w / cols;
    const subD = d / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (rng.chance(0.18)) continue; // jagged open spaces
        const gap = rng.range(4, 8);
        const x0 = minX + c * subW + gap * 0.5;
        const x1 = minX + (c + 1) * subW - gap * 0.5;
        const z0 = minZ + r * subD + gap * 0.5;
        const z1 = minZ + (r + 1) * subD - gap * 0.5;
        if (x1 - x0 < 12 || z1 - z0 < 12) continue;

        const h = rng.chance(0.28) ? rng.range(90, 145) : rng.range(34, 82);
        const tint = rng.pick(tints);
        this._addBuilding({
          minX: x0, maxX: x1, minY: 0, maxY: h, minZ: z0, maxZ: z1,
          district: DISTRICTS.REDEV, style: 'concrete', tint,
        });

        // Construction core / elevator shaft sticking out of unfinished roof
        if (rng.chance(0.35) && x1 - x0 > 18 && z1 - z0 > 18) {
          const cx = (x0 + x1) * 0.5;
          const cz = (z0 + z1) * 0.5;
          this._addBuilding({
            minX: cx - 4.5, maxX: cx + 4.5,
            minY: h, maxY: h + rng.range(12, 26),
            minZ: cz - 4.5, maxZ: cz + 4.5,
            district: DISTRICTS.REDEV, style: 'crane', tint: 0xd96b2b,
          });
        }
      }
    }
  }

  _populateHarborBlock(rng, minX, maxX, minZ, maxZ, warehouseTints, containerTints) {
    const w = maxX - minX;
    const d = maxZ - minZ;

    // 45% wide logistics warehouses, 35% shipping container yards, 20% tall port silos/control towers
    const roll = rng.next();
    if (roll < 0.45) {
      // Broad low warehouse
      const insetX = rng.range(3, 8);
      const insetZ = rng.range(3, 8);
      const h = rng.range(16, 36);
      this._addBuilding({
        minX: minX + insetX, maxX: maxX - insetX,
        minY: 0, maxY: h,
        minZ: minZ + insetZ, maxZ: maxZ - insetZ,
        district: DISTRICTS.HARBOR, style: 'warehouse', tint: rng.pick(warehouseTints),
      });
    } else if (roll < 0.80) {
      // Colorful shipping container stacks (wide gaps for fast swooping & vaulting)
      const stacksX = Math.max(2, Math.floor(w / 24));
      const stacksZ = Math.max(2, Math.floor(d / 20));
      const cellW = w / stacksX;
      const cellD = d / stacksZ;
      for (let sz = 0; sz < stacksZ; sz++) {
        for (let sx = 0; sx < stacksX; sx++) {
          if (rng.chance(0.35)) continue;
          const x0 = minX + sx * cellW + 3;
          const x1 = minX + (sx + 1) * cellW - 3;
          const z0 = minZ + sz * cellD + 3;
          const z1 = minZ + (sz + 1) * cellD - 3;
          if (x1 - x0 < 8 || z1 - z0 < 6) continue;
          const tiers = rng.int(2, 6);
          this._addBuilding({
            minX: x0, maxX: x1,
            minY: 0, maxY: tiers * 3.2,
            minZ: z0, maxZ: z1,
            district: DISTRICTS.HARBOR, style: 'container', tint: rng.pick(containerTints),
          });
        }
      }
      // Occasional yard gantry crane over containers for grapple slingshots!
      if (rng.chance(0.55)) {
        const cx = (minX + maxX) * 0.5;
        const cz = (minZ + maxZ) * 0.5;
        const craneH = rng.range(52, 74);
        const span = Math.min(w * 0.42, 26);
        // Two gantry legs + overhead bridge beam
        this._addBuilding({
          minX: cx - span - 2.2, maxX: cx - span + 2.2,
          minY: 0, maxY: craneH, minZ: cz - 2.4, maxZ: cz + 2.4,
          district: DISTRICTS.HARBOR, style: 'crane', tint: 0xd9483b,
        });
        this._addBuilding({
          minX: cx + span - 2.2, maxX: cx + span + 2.2,
          minY: 0, maxY: craneH, minZ: cz - 2.4, maxZ: cz + 2.4,
          district: DISTRICTS.HARBOR, style: 'crane', tint: 0xd9483b,
        });
        this._addBuilding({
          minX: cx - span - 6, maxX: cx + span + 6,
          minY: craneH - 4.2, maxY: craneH, minZ: cz - 2.6, maxZ: cz + 2.6,
          district: DISTRICTS.HARBOR, style: 'crane', tint: 0xe65b4c,
        });
      }
    } else {
      // Port authority / maritime logistics tower (anchor landmark in Harbor)
      const cx = (minX + maxX) * 0.5;
      const cz = (minZ + maxZ) * 0.5;
      const hw = Math.min(w * 0.34, rng.range(13, 22));
      const hd = Math.min(d * 0.34, rng.range(13, 22));
      this._addBuilding({
        minX: cx - hw, maxX: cx + hw,
        minY: 0, maxY: rng.range(54, 92),
        minZ: cz - hd, maxZ: cz + hd,
        district: DISTRICTS.HARBOR, style: 'warehouse', tint: 0x99aebc,
      });
    }
  }

  _populateHarborWaterfront(rng, containerTints) {
    // 5 wide piers extending south into the harbor bay with iconic red/blue ship-to-shore gantry cranes
    for (let px = -920; px <= 920; px += 460) {
      const pierW = 135;
      const pierZ0 = this.waterZ;
      const pierZ1 = this.halfSize - 10;
      this.piers.push({ minX: px - pierW * 0.5, maxX: px + pierW * 0.5, minZ: pierZ0, maxZ: pierZ1 });

      // 2 giant waterfront gantry cranes per pier
      for (const gz of [pierZ0 + 52, pierZ0 + 132]) {
        const craneH = rng.range(64, 84);
        const legHalf = 14;
        this._addBuilding({
          minX: px - legHalf - 2.5, maxX: px - legHalf + 2.5,
          minY: 0, maxY: craneH, minZ: gz - 2.6, maxZ: gz + 2.6,
          district: DISTRICTS.HARBOR, style: 'crane', tint: 0xc93b32,
        });
        this._addBuilding({
          minX: px + legHalf - 2.5, maxX: px + legHalf + 2.5,
          minY: 0, maxY: craneH, minZ: gz - 2.6, maxZ: gz + 2.6,
          district: DISTRICTS.HARBOR, style: 'crane', tint: 0xc93b32,
        });
        this._addBuilding({
          minX: px - legHalf - 24, maxX: px + legHalf + 24,
          minY: craneH - 4.5, maxY: craneH, minZ: gz - 2.8, maxZ: gz + 2.8,
          district: DISTRICTS.HARBOR, style: 'crane', tint: 0xdf4f42,
        });
      }

      // Container rows along pier center
      for (let cz = pierZ0 + 20; cz < pierZ1 - 24; cz += 28) {
        this._addBuilding({
          minX: px - 46, maxX: px - 26,
          minY: 0, maxY: rng.int(2, 5) * 3.4,
          minZ: cz, maxZ: cz + 18,
          district: DISTRICTS.HARBOR, style: 'container', tint: rng.pick(containerTints),
        });
      }
    }
  }

  _populateMidtownBlock(rng, minX, maxX, minZ, maxZ, tints) {
    const w = maxX - minX;
    const d = maxZ - minZ;

    if (rng.chance(0.11)) {
      this.plazas.push({ minX, maxX, minZ, maxZ, district: DISTRICTS.MIDTOWN });
      return;
    }

    // Rhythmic terraced residential/commercial towers (great for wall-running & rooftop parkour)
    const cols = w > 52 ? 2 : 1;
    const rows = d > 52 ? 2 : 1;
    const subW = w / cols;
    const subD = d / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const pad = rng.range(2.5, 5.5);
        const x0 = minX + c * subW + pad;
        const x1 = minX + (c + 1) * subW - pad;
        const z0 = minZ + r * subD + pad;
        const z1 = minZ + (r + 1) * subD - pad;
        if (x1 - x0 < 12 || z1 - z0 < 12) continue;

        const h = rng.range(46, 118);
        const tint = rng.pick(tints);
        this._addBuilding({
          minX: x0, maxX: x1, minY: 0, maxY: h, minZ: z0, maxZ: z1,
          district: DISTRICTS.MIDTOWN, style: 'midtown', tint,
        });
        // Warm stepped roof terrace
        if (rng.chance(0.45) && x1 - x0 > 18 && z1 - z0 > 18) {
          const inset = rng.range(3.5, 6.0);
          this._addBuilding({
            minX: x0 + inset, maxX: x1 - inset,
            minY: h, maxY: h + rng.range(8, 20),
            minZ: z0 + inset, maxZ: z1 - inset,
            district: DISTRICTS.MIDTOWN, style: 'midtown', tint: 0xe2d3be,
          });
        }
      }
    }
  }

  /** Fast non-allocating spatial query returning buildings overlapping XZ AABB. */
  queryXZ(minX, maxX, minZ, maxZ, out = []) {
    out.length = 0;
    const stamp = ++this.queryStamp;
    const cx0 = this._cellCoord(minX);
    const cx1 = this._cellCoord(maxX);
    const cz0 = this._cellCoord(minZ);
    const cz1 = this._cellCoord(maxZ);

    for (let cz = cz0; cz <= cz1; cz++) {
      const row = cz * this.gridDim;
      for (let cx = cx0; cx <= cx1; cx++) {
        const cell = this.cells[row + cx];
        for (let i = 0; i < cell.length; i++) {
          const b = cell[i];
          if (b._stamp === stamp) continue;
          b._stamp = stamp;
          if (b.maxX >= minX && b.minX <= maxX && b.maxZ >= minZ && b.minZ <= maxZ) {
            out.push(b);
          }
        }
      }
    }
    return out;
  }

  /**
   * Exact 3D raycast against all building AABBs using spatial grid traversal.
   * Returns null or { dist, x, y, z, nx, ny, nz, building }.
   */
  raycast(ox, oy, oz, dx, dy, dz, maxDist, ignoreBuildingId = -1, minDist = 0.0001) {
    const endX = ox + dx * maxDist;
    const endZ = oz + dz * maxDist;
    const minX = Math.min(ox, endX) - 1;
    const maxX = Math.max(ox, endX) + 1;
    const minZ = Math.min(oz, endZ) - 1;
    const maxZ = Math.max(oz, endZ) + 1;

    const invDx = Math.abs(dx) > 1e-9 ? 1 / dx : (dx >= 0 ? 1e12 : -1e12);
    const invDy = Math.abs(dy) > 1e-9 ? 1 / dy : (dy >= 0 ? 1e12 : -1e12);
    const invDz = Math.abs(dz) > 1e-9 ? 1 / dz : (dz >= 0 ? 1e12 : -1e12);

    const stamp = ++this.queryStamp;
    const cx0 = this._cellCoord(minX);
    const cx1 = this._cellCoord(maxX);
    const cz0 = this._cellCoord(minZ);
    const cz1 = this._cellCoord(maxZ);

    let bestDist = maxDist;
    let bestHit = null;

    for (let cz = cz0; cz <= cz1; cz++) {
      const row = cz * this.gridDim;
      for (let cx = cx0; cx <= cx1; cx++) {
        const cell = this.cells[row + cx];
        for (let i = 0; i < cell.length; i++) {
          const b = cell[i];
          if (b._stamp === stamp) continue;
          b._stamp = stamp;
          if (b.id === ignoreBuildingId) continue;

          // Slab intersection
          let tx1 = (b.minX - ox) * invDx;
          let tx2 = (b.maxX - ox) * invDx;
          let tmin = Math.min(tx1, tx2);
          let tmax = Math.max(tx1, tx2);
          let hitAxis = 0;
          let hitSign = tx1 < tx2 ? -1 : 1;

          let ty1 = (b.minY - oy) * invDy;
          let ty2 = (b.maxY - oy) * invDy;
          const tyMin = Math.min(ty1, ty2);
          const tyMax = Math.max(ty1, ty2);
          if (tyMin > tmin) {
            tmin = tyMin;
            hitAxis = 1;
            hitSign = ty1 < ty2 ? -1 : 1;
          }
          if (tyMax < tmax) tmax = tyMax;
          if (tmax < tmin) continue;

          let tz1 = (b.minZ - oz) * invDz;
          let tz2 = (b.maxZ - oz) * invDz;
          const tzMin = Math.min(tz1, tz2);
          const tzMax = Math.max(tz1, tz2);
          if (tzMin > tmin) {
            tmin = tzMin;
            hitAxis = 2;
            hitSign = tz1 < tz2 ? -1 : 1;
          }
          if (tzMax < tmax) tmax = tzMax;

          if (tmax >= Math.max(tmin, minDist) && tmin >= minDist && tmin < bestDist) {
            bestDist = tmin;
            bestHit = {
              dist: tmin,
              x: ox + dx * tmin,
              y: oy + dy * tmin,
              z: oz + dz * tmin,
              nx: hitAxis === 0 ? hitSign : 0,
              ny: hitAxis === 1 ? hitSign : 0,
              nz: hitAxis === 2 ? hitSign : 0,
              building: b,
            };
          }
        }
      }
    }

    return bestHit;
  }

  /**
   * Check whether a world point lies strictly on a specific building's surface (within tol meters).
   * Used as an invariant guard and by ?verify=1.
   */
  isPointOnBuildingSurface(x, y, z, buildingId, tol = 0.02) {
    const b = this.buildings[buildingId];
    if (!b) return false;
    if (
      x < b.minX - tol || x > b.maxX + tol ||
      y < b.minY - tol || y > b.maxY + tol ||
      z < b.minZ - tol || z > b.maxZ + tol
    ) {
      return false;
    }
    const dx = Math.min(Math.abs(x - b.minX), Math.abs(x - b.maxX));
    const dy = Math.min(Math.abs(y - b.minY), Math.abs(y - b.maxY));
    const dz = Math.min(Math.abs(z - b.minZ), Math.abs(z - b.maxZ));
    return Math.min(dx, dy, dz) <= tol;
  }

  /**
   * Check if a point is strictly inside any building AABB (returns depth > 0 if inside).
   * Negative margin checks expanded clearance around buildings.
   */
  getBuildingPenetration(x, y, z, margin = 0) {
    const pad = Math.abs(margin) + 0.1;
    const cands = this.queryXZ(x - pad, x + pad, z - pad, z + pad);
    let maxDepth = 0;
    let hitBuilding = null;
    for (let i = 0; i < cands.length; i++) {
      const b = cands[i];
      if (
        x > b.minX + margin && x < b.maxX - margin &&
        y > b.minY + margin && y < b.maxY - margin &&
        z > b.minZ + margin && z < b.maxZ - margin
      ) {
        const dX = Math.min(x - (b.minX + margin), (b.maxX - margin) - x);
        const dY = Math.min(y - (b.minY + margin), (b.maxY - margin) - y);
        const dZ = Math.min(z - (b.minZ + margin), (b.maxZ - margin) - z);
        const depth = Math.min(dX, dY, dZ);
        if (depth > maxDepth) {
          maxDepth = depth;
          hitBuilding = b;
        }
      }
    }
    return { depth: maxDepth, building: hitBuilding };
  }

  /** Returns the roof top height at (x, z) or 0 if street level (or water level). */
  getSupportHeightAt(x, z) {
    const cands = this.queryXZ(x - 0.5, x + 0.5, z - 0.5, z + 0.5);
    let top = 0;
    for (let i = 0; i < cands.length; i++) {
      const b = cands[i];
      if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
        if (b.maxY > top) top = b.maxY;
      }
    }
    return top;
  }

  /** Returns true if (x, z) is over open harbor water (not on a pier). */
  isOverWater(x, z) {
    if (z <= this.waterZ) return false;
    for (let i = 0; i < this.piers.length; i++) {
      const p = this.piers[i];
      if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ) return false;
    }
    return true;
  }
}
