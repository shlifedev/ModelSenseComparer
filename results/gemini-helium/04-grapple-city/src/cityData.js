// Seeded 2.4km x 2.4km procedural city generator + spatial hash grid
// Zero Three.js dependency so physics & verify run pure JS at full speed.

import { createRng, clamp, distToAABB, rayIntersectAABB, pointInAABBStrict } from './rng.js';

export const CITY_HALF = 1200; // 2400m x 2400m total playable city
export const CITY_SIZE = CITY_HALF * 2;
export const CELL_SIZE = 100;
export const WATER_Z = 1020; // Harbor ocean edge south of this Z
export const HARBOR_FLOOR_Y = 0;

export const DISTRICT = {
  FINANCIAL: 0,
  REDEV: 1,
  HARBOR: 2,
};

export const DISTRICT_NAMES = ['금융가', '재개발 지구', '항만'];

export function getDistrictAt(x, z) {
  if (z >= 260 && x > -340) return DISTRICT.HARBOR;
  if (z >= 440) return DISTRICT.HARBOR;
  if (x <= -220) return DISTRICT.REDEV;
  return DISTRICT.FINANCIAL;
}

// Building material / visual categories
export const KIND = {
  GLASS_BLUE: 0,
  GLASS_SLATE: 1,
  GLASS_TEAL: 2,
  CONCRETE_WARM: 3,
  BRICK_OCHRE: 4,
  STEEL_FRAME: 5,
  WAREHOUSE: 6,
  CONTAINER_RED: 7,
  CONTAINER_TEAL: 8,
  CONTAINER_AMBER: 9,
  CONTAINER_NAVY: 10,
  CRANE_YELLOW: 11,
  CRANE_RED: 12,
  ROOF_DARK: 13,
  SILO: 14,
  BRIDGE: 15,
};

const BLOCK_PITCH = 92; // 26 * 92 = 2392m grid span
const ROAD_BASE = 24;

function gridIndexKey(cx, cz) {
  return ((cx + 64) << 8) | (cz + 64);
}

export function generateCity(seed = 20261224) {
  const rng = createRng(seed);
  const aabbs = [];
  const visuals = []; // decorative non-colliding rooftop spires / helipads / trims
  const roads = []; // lanes for animated road traffic
  const cranes = []; // for subtle visual cables/lights
  const grid = new Map();

  let nextId = 0;

  function insertToGrid(b) {
    const minCx = Math.floor(b.minX / CELL_SIZE);
    const maxCx = Math.floor(b.maxX / CELL_SIZE);
    const minCz = Math.floor(b.minZ / CELL_SIZE);
    const maxCz = Math.floor(b.maxZ / CELL_SIZE);
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const key = gridIndexKey(cx, cz);
        let bucket = grid.get(key);
        if (!bucket) {
          bucket = [];
          grid.set(key, bucket);
        }
        bucket.push(b);
      }
    }
  }

  function addAABB(minX, minY, minZ, maxX, maxY, maxZ, district, kind, tint = 0, meta = null) {
    if (maxX - minX < 0.4 || maxY - minY < 0.4 || maxZ - minZ < 0.4) return null;
    const b = {
      id: nextId++,
      minX, minY, minZ, maxX, maxY, maxZ,
      district,
      kind,
      tint,
      isCrane: meta === 'crane',
      hasPad: meta === 'pad',
      isSpire: meta === 'spire',
      isBridge: meta === 'bridge',
    };
    aabbs.push(b);
    insertToGrid(b);
    return b;
  }

  // Grid centers from -1104 to +1104 (step 92m) -> 25 x 25 = 625 blocks covering 2300m+
  // Outer waterfront/border extends to +/-1200m (2400m x 2400m).
  const idxMin = -12;
  const idxMax = 12;

  // Record road corridors cleanly between blocks (along half-indices)
  // Vertical avenues run along x = (i + 0.5) * BLOCK_PITCH
  // Horizontal streets run along z = (j + 0.5) * BLOCK_PITCH
  for (let i = idxMin; i < idxMax; i++) {
    const roadX = (i + 0.5) * BLOCK_PITCH;
    // Two lanes along Z (northbound + southbound)
    roads.push({
      axis: 'z',
      coord: roadX - 4.2,
      dir: -1,
      min: -1160,
      max: Math.min(990, 1160),
      width: 24,
    });
    roads.push({
      axis: 'z',
      coord: roadX + 4.2,
      dir: 1,
      min: -1160,
      max: Math.min(990, 1160),
      width: 24,
    });
  }
  for (let j = idxMin; j < idxMax; j++) {
    const roadZ = (j + 0.5) * BLOCK_PITCH;
    if (roadZ > WATER_Z - 32) continue;
    roads.push({
      axis: 'x',
      coord: roadZ - 4.2,
      dir: 1,
      min: -1160,
      max: 1160,
      width: 24,
    });
    roads.push({
      axis: 'x',
      coord: roadZ + 4.2,
      dir: -1,
      min: -1160,
      max: 1160,
      width: 24,
    });
  }

  // Generate blocks
  for (let ix = idxMin; ix <= idxMax; ix++) {
    for (let iz = idxMin; iz <= idxMax; iz++) {
      const cx = ix * BLOCK_PITCH;
      const cz = iz * BLOCK_PITCH;
      const district = getDistrictAt(cx, cz);

      // Keep main central avenue canyon slightly wider and iconic at ix = 0? Actually
      // road runs at +/-46m from ix=0, so ix=0 is a centerpiece skyscraper row!
      // Reserve open plaza slightly south of spawn? Let's make (0, -3) a low launch terrace.
      if (ix === 0 && iz === -3) {
        addAABB(cx - 24, 0, cz - 24, cx + 24, 62, cz + 24, DISTRICT.FINANCIAL, KIND.GLASS_SLATE, 0.4, 'pad');
        // Rooftop railing/launch accents stay visual only so launch is clean
        visuals.push({ type: 'helipad', x: cx, y: 62.15, z: cz, r: 11 });
        continue;
      }

      // Open harbor water zone south of WATER_Z - 60
      if (cz > WATER_Z - 42) {
        // Every 3rd block along the quay gets a massive iconic gantry crane reaching over water
        if (Math.abs(ix) % 3 === 1 && iz === 11) {
          const craneH = 78 + rng() * 26;
          const span = 22;
          const legW = 4.2;
          const legD = 4.2;
          const yBase = 0;
          const qz = WATER_Z - 26;
          // 4 solid legs
          addAABB(cx - span, yBase, qz - 14, cx - span + legW, craneH, qz - 14 + legD, DISTRICT.HARBOR, KIND.CRANE_RED, 0.1, 'crane');
          addAABB(cx + span - legW, yBase, qz - 14, cx + span, craneH, qz - 14 + legD, DISTRICT.HARBOR, KIND.CRANE_RED, 0.1, 'crane');
          addAABB(cx - span, yBase, qz + 10, cx - span + legW, craneH, qz + 10 + legD, DISTRICT.HARBOR, KIND.CRANE_RED, 0.1, 'crane');
          addAABB(cx + span - legW, yBase, qz + 10, cx + span, craneH, qz + 10 + legD, DISTRICT.HARBOR, KIND.CRANE_RED, 0.1, 'crane');
          // Side tie beams at mid height
          addAABB(cx - span, craneH * 0.48, qz - 14, cx - span + legW, craneH * 0.53, qz + 14, DISTRICT.HARBOR, KIND.CRANE_RED, 0.2, 'crane');
          addAABB(cx + span - legW, craneH * 0.48, qz - 14, cx + span, craneH * 0.53, qz + 14, DISTRICT.HARBOR, KIND.CRANE_RED, 0.2, 'crane');
          // Huge horizontal boom reaching south over the harbor water + north over containers
          addAABB(cx - span - 2, craneH - 5.5, qz - 52, cx - span + 6, craneH + 1.5, qz + 68, DISTRICT.HARBOR, KIND.CRANE_RED, 0.3, 'crane');
          addAABB(cx + span - 6, craneH - 5.5, qz - 52, cx + span + 2, craneH + 1.5, qz + 68, DISTRICT.HARBOR, KIND.CRANE_RED, 0.3, 'crane');
          // Top portal crossbeam
          addAABB(cx - span - 2, craneH + 1.5, qz - 14, cx + span + 2, craneH + 7, qz + 14, DISTRICT.HARBOR, KIND.CRANE_YELLOW, 0.1, 'crane');
          cranes.push({ x: cx, y: craneH + 8, z: qz, district: DISTRICT.HARBOR });
        }
        continue;
      }

      if (district === DISTRICT.FINANCIAL) {
        buildFinancialBlock(cx, cz, ix, iz, rng, addAABB, visuals);
      } else if (district === DISTRICT.REDEV) {
        buildRedevBlock(cx, cz, ix, iz, rng, addAABB, visuals, cranes);
      } else {
        buildHarborBlock(cx, cz, ix, iz, rng, addAABB, visuals, cranes);
      }
    }
  }

  // Add a few iconic high-altitude skybridges in the Financial District (collidable!)
  const bridgeSpecs = [
    { ix: 1, iz: -1, y: 118, dir: 'x' },
    { ix: 2, iz: 0, y: 96, dir: 'z' },
    { ix: 0, iz: 1, y: 108, dir: 'x' },
    { ix: 3, iz: -2, y: 132, dir: 'z' },
    { ix: -1, iz: -2, y: 88, dir: 'x' },
  ];
  for (const br of bridgeSpecs) {
    const cx = br.ix * BLOCK_PITCH;
    const cz = br.iz * BLOCK_PITCH;
    if (br.dir === 'x') {
      const roadX = cx + BLOCK_PITCH * 0.5;
      addAABB(roadX - 18, br.y, cz - 5, roadX + 18, br.y + 7, cz + 5, DISTRICT.FINANCIAL, KIND.BRIDGE, 0, 'bridge');
    } else {
      const roadZ = cz + BLOCK_PITCH * 0.5;
      addAABB(cx - 5, br.y, roadZ - 18, cx + 5, br.y + 7, roadZ + 18, DISTRICT.FINANCIAL, KIND.BRIDGE, 0, 'bridge');
    }
  }

  // Query helper
  function queryAABBs(minX, minY, minZ, maxX, maxY, maxZ, out = []) {
    out.length = 0;
    const minCx = Math.floor(minX / CELL_SIZE);
    const maxCx = Math.floor(maxX / CELL_SIZE);
    const minCz = Math.floor(minZ / CELL_SIZE);
    const maxCz = Math.floor(maxZ / CELL_SIZE);
    const seen = querySeenStamp++;
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const bucket = grid.get(gridIndexKey(cx, cz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const b = bucket[i];
          if (b._stamp === seen) continue;
          b._stamp = seen;
          if (
            b.maxX >= minX && b.minX <= maxX &&
            b.maxY >= minY && b.minY <= maxY &&
            b.maxZ >= minZ && b.minZ <= maxZ
          ) {
            out.push(b);
          }
        }
      }
    }
    return out;
  }

  // Fast DDA / AABB query raycast
  const _tmpNormal = { x: 0, y: 0, z: 0 };
  const _rayBuf = [];
  function raycast(ox, oy, oz, dx, dy, dz, maxDist, ignoreBuildingId = -1, minT = 0) {
    const ex = ox + dx * maxDist;
    const ey = oy + dy * maxDist;
    const ez = oz + dz * maxDist;
    const pad = 0.5;
    queryAABBs(
      Math.min(ox, ex) - pad,
      Math.min(oy, ey) - pad,
      Math.min(oz, ez) - pad,
      Math.max(ox, ex) + pad,
      Math.max(oy, ey) + pad,
      Math.max(oz, ez) + pad,
      _rayBuf
    );
    let bestT = maxDist + 1;
    let bestB = null;
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < _rayBuf.length; i++) {
      const b = _rayBuf[i];
      if (b.id === ignoreBuildingId) continue;
      const t = rayIntersectAABB(ox, oy, oz, dx, dy, dz, bestT, b, _tmpNormal);
      if (t >= minT && t < bestT) {
        bestT = t;
        bestB = b;
        nx = _tmpNormal.x;
        ny = _tmpNormal.y;
        nz = _tmpNormal.z;
      }
    }
    if (!bestB) return null;
    return {
      t: bestT,
      x: ox + dx * bestT,
      y: oy + dy * bestT,
      z: oz + dz * bestT,
      nx, ny, nz,
      building: bestB,
    };
  }

  function segmentHit(ax, ay, az, bx, by, bz, ignoreBuildingId = -1, minT = 0.002, maxT = 0.998) {
    const vx = bx - ax;
    const vy = by - ay;
    const vz = bz - az;
    const len = Math.hypot(vx, vy, vz);
    if (len < 1e-6) return null;
    const inv = 1 / len;
    const hit = raycast(ax, ay, az, vx * inv, vy * inv, vz * inv, len * maxT, ignoreBuildingId, len * minT);
    if (!hit) return null;
    hit.frac = hit.t * inv;
    return hit;
  }

  const _nearBuf = [];
  function pointInsideAnyAABB(x, y, z, margin = 0) {
    queryAABBs(x - 1, y - 1, z - 1, x + 1, y + 1, z + 1, _nearBuf);
    for (let i = 0; i < _nearBuf.length; i++) {
      if (pointInAABBStrict(x, y, z, _nearBuf[i], margin)) return _nearBuf[i];
    }
    return null;
  }

  function closestSurfaceDist(x, y, z, buildingId = -1) {
    if (buildingId >= 0 && buildingId < aabbs.length) {
      return distToAABB(x, y, z, aabbs[buildingId]);
    }
    queryAABBs(x - 2, y - 2, z - 2, x + 2, y + 2, z + 2, _nearBuf);
    let best = Infinity;
    for (let i = 0; i < _nearBuf.length; i++) {
      const d = distToAABB(x, y, z, _nearBuf[i]);
      if (d < best) best = d;
    }
    return best;
  }

  // Spawn sits on launch pad rooftop (0, -3*92) overlooking the iconic Financial canyon south (+Z)!
  const spawn = {
    x: 0,
    y: 63.2,
    z: -3 * BLOCK_PITCH + 10,
    yaw: 0, // facing +Z south down the canyon toward harbor horizon!
    pitch: -0.05,
  };

  // Validate checkpoint clearances against all solid AABBs so zero gates overlap buildings
  function ensureClear(pt, clearance = 11) {
    let x = pt.x;
    let y = pt.y;
    let z = pt.z;
    for (let iter = 0; iter < 8; iter++) {
      queryAABBs(x - clearance, y - clearance, z - clearance, x + clearance, y + clearance, z + clearance, _nearBuf);
      let pushed = false;
      for (let i = 0; i < _nearBuf.length; i++) {
        const b = _nearBuf[i];
        const cx = clamp(x, b.minX, b.maxX);
        const cy = clamp(y, b.minY, b.maxY);
        const cz = clamp(z, b.minZ, b.maxZ);
        const dx = x - cx;
        const dy = y - cy;
        const dz = z - cz;
        const d = Math.hypot(dx, dy, dz);
        if (d < clearance) {
          if (d < 0.01) {
            y = b.maxY + clearance + 4;
          } else {
            // Prefer nudging sideways into avenue or up above roof
            const push = clearance - d + 1.5;
            if (y > b.maxY - 10) y += push;
            else {
              x += (dx / d) * push;
              z += (dz / d) * push;
            }
          }
          pushed = true;
        }
      }
      if (!pushed) break;
    }
    return { x, y: Math.max(y, 18), z, r: pt.r || 12 };
  }

  // Three distinct Time Attack courses across the 3 districts
  const rawCourses = [
    {
      id: 0,
      name: '금융가 협곡',
      district: DISTRICT.FINANCIAL,
      desc: '고층 유리 협곡 슬라롬',
      start: { x: 46, y: 88, z: -340, yaw: Math.PI },
      gates: [
        { x: 46, y: 66, z: -210, r: 12 },
        { x: 46, y: 58, z: -60, r: 12 },
        { x: 138, y: 64, z: 46, r: 12 },
        { x: 230, y: 72, z: -46, r: 12 },
        { x: 322, y: 68, z: -180, r: 12 },
        { x: 230, y: 84, z: -322, r: 12 },
        { x: 138, y: 78, z: -230, r: 12 },
      ],
    },
    {
      id: 1,
      name: '재개발 크레인',
      district: DISTRICT.REDEV,
      desc: '타워크레인 · 옥상 연속 돌파',
      start: { x: -322, y: 66, z: -260, yaw: Math.PI },
      gates: [
        { x: -322, y: 52, z: -138, r: 12 },
        { x: -414, y: 62, z: -46, r: 12 },
        { x: -506, y: 56, z: 92, r: 12 },
        { x: -598, y: 72, z: 230, r: 12 },
        { x: -460, y: 66, z: 322, r: 12 },
        { x: -368, y: 58, z: 184, r: 12 },
        { x: -322, y: 64, z: 46, r: 12 },
      ],
    },
    {
      id: 2,
      name: '항만 수평선',
      district: DISTRICT.HARBOR,
      desc: '갠트리 크레인 고속 활강',
      start: { x: -138, y: 68, z: 414, yaw: Math.PI * 0.65 },
      gates: [
        { x: -46, y: 48, z: 506, r: 13 },
        { x: 92, y: 44, z: 598, r: 13 },
        { x: 230, y: 46, z: 690, r: 13 },
        { x: 322, y: 56, z: 828, r: 14 },
        { x: 184, y: 62, z: 950, r: 14 },
        { x: 46, y: 58, z: 950, r: 14 },
        { x: -92, y: 54, z: 828, r: 14 },
      ],
    },
  ];

  const courses = rawCourses.map((c) => {
    const startClear = ensureClear(c.start, 10);
    const gates = c.gates.map((g) => ensureClear(g, (g.r || 12) + 2));
    // Face directly toward Gate 0 so player immediately sees the glowing first checkpoint!
    const g0 = gates[0];
    const autoYaw = g0 ? Math.atan2(g0.x - startClear.x, g0.z - startClear.z) : 0;
    return {
      ...c,
      start: { x: startClear.x, y: startClear.y, z: startClear.z, yaw: autoYaw },
      gates,
    };
  });

  // Bounds report
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, maxY = 0;
  for (let i = 0; i < aabbs.length; i++) {
    const b = aabbs[i];
    if (b.minX < minX) minX = b.minX;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.minZ < minZ) minZ = b.minZ;
    if (b.maxZ > maxZ) maxZ = b.maxZ;
    if (b.maxY > maxY) maxY = b.maxY;
  }

  return {
    seed,
    size: CITY_SIZE,
    half: CITY_HALF,
    waterZ: WATER_Z,
    blockPitch: BLOCK_PITCH,
    aabbs,
    visuals,
    roads,
    cranes,
    spawn,
    courses,
    bounds: { minX, maxX, minZ, maxZ, maxY, spanX: maxX - minX, spanZ: maxZ - minZ },
    queryAABBs,
    raycast,
    segmentHit,
    pointInsideAnyAABB,
    closestSurfaceDist,
    getDistrictAt,
  };
}

let querySeenStamp = 1;

function buildFinancialBlock(cx, cz, ix, iz, rng, addAABB, visuals) {
  const street = ROAD_BASE + rng() * 4;
  const lotW = BLOCK_PITCH - street;
  const lotD = BLOCK_PITCH - street;
  const halfW = lotW * 0.5;
  const halfD = lotD * 0.5;
  const kinds = [KIND.GLASS_BLUE, KIND.GLASS_SLATE, KIND.GLASS_TEAL];
  const distFromCore = Math.hypot(ix - 1.5, iz + 1.0);
  const coreBoost = clamp(1 - distFromCore / 12, 0, 1);

  if (rng() < 0.34) {
    // Twin towers separated by an open sunlit alley
    const splitX = rng() < 0.5;
    const gap = 12 + rng() * 4;
    for (let s = -1; s <= 1; s += 2) {
      const k = kinds[Math.floor(rng() * kinds.length)];
      const h = 88 + coreBoost * 105 + rng() * 58;
      if (splitX) {
        const tw = (lotW - gap) * 0.5;
        const tx = cx + s * (tw * 0.5 + gap * 0.5);
        addAABB(tx - tw * 0.5, 0, cz - halfD, tx + tw * 0.5, h, cz + halfD, DISTRICT.FINANCIAL, k, rng());
        addAABB(tx - tw * 0.35, h, cz - halfD * 0.65, tx + tw * 0.35, h + 6 + rng() * 10, cz + halfD * 0.65, DISTRICT.FINANCIAL, KIND.ROOF_DARK, rng());
      } else {
        const td = (lotD - gap) * 0.5;
        const tz = cz + s * (td * 0.5 + gap * 0.5);
        addAABB(cx - halfW, 0, tz - td * 0.5, cx + halfW, h, tz + td * 0.5, DISTRICT.FINANCIAL, k, rng());
        addAABB(cx - halfW * 0.65, h, tz - td * 0.35, cx + halfW * 0.65, h + 6 + rng() * 10, tz + td * 0.35, DISTRICT.FINANCIAL, KIND.ROOF_DARK, rng());
      }
    }
  } else {
    // Stepped glass skyscraper with podium + tower + optional spire
    const k = kinds[Math.floor(rng() * kinds.length)];
    const podiumH = 22 + rng() * 18;
    const towerH = 105 + coreBoost * 120 + rng() * 60;
    addAABB(cx - halfW, 0, cz - halfD, cx + halfW, podiumH, cz + halfD, DISTRICT.FINANCIAL, k, rng());
    const inset = 6 + rng() * 8;
    const tw = Math.max(24, lotW - inset * 2);
    const td = Math.max(24, lotD - inset * 2);
    addAABB(cx - tw * 0.5, podiumH, cz - td * 0.5, cx + tw * 0.5, towerH, cz + td * 0.5, DISTRICT.FINANCIAL, k, rng());

    if (rng() < 0.55) {
      // Upper crown tier
      const cH = 16 + rng() * 26;
      const cw = tw * 0.72;
      const cd = td * 0.72;
      addAABB(cx - cw * 0.5, towerH, cz - cd * 0.5, cx + cw * 0.5, towerH + cH, cz + cd * 0.5, DISTRICT.FINANCIAL, KIND.GLASS_SLATE, rng());
      if (rng() < 0.5) {
        visuals.push({ type: 'spire', x: cx, y: towerH + cH, z: cz, h: 16 + rng() * 28 });
      }
    } else if (rng() < 0.45) {
      visuals.push({ type: 'helipad', x: cx, y: towerH + 0.15, z: cz, r: Math.min(tw, td) * 0.34 });
    }
  }
}

function buildRedevBlock(cx, cz, ix, iz, rng, addAABB, visuals, cranes) {
  const street = 30 + rng() * 10; // wider, looser spacing
  const lotW = BLOCK_PITCH - street;
  const lotD = BLOCK_PITCH - street;
  const halfW = lotW * 0.5;
  const halfD = lotD * 0.5;

  const roll = rng();
  if (roll < 0.24) {
    // Construction site: partial raw steel frame + tall tower crane!
    const fw = lotW * (0.62 + rng() * 0.28);
    const fd = lotD * (0.62 + rng() * 0.28);
    const fh = 34 + rng() * 34;
    addAABB(cx - fw * 0.5, 0, cz - fd * 0.5, cx + fw * 0.5, fh, cz + fd * 0.5, DISTRICT.REDEV, KIND.STEEL_FRAME, rng());
    // Tower crane mast & horizontal swinging boom
    const craneX = cx + (rng() - 0.5) * 14;
    const craneZ = cz + (rng() - 0.5) * 14;
    const craneH = Math.max(fh + 30, 82 + rng() * 38);
    addAABB(craneX - 1.8, 0, craneZ - 1.8, craneX + 1.8, craneH, craneZ + 1.8, DISTRICT.REDEV, KIND.CRANE_YELLOW, rng(), 'crane');
    const alongX = rng() < 0.5;
    const jibA = 16 + rng() * 8;
    const jibB = 34 + rng() * 16;
    if (alongX) {
      addAABB(craneX - jibA, craneH - 3.2, craneZ - 1.8, craneX + jibB, craneH + 1.2, craneZ + 1.8, DISTRICT.REDEV, KIND.CRANE_YELLOW, rng(), 'crane');
    } else {
      addAABB(craneX - 1.8, craneH - 3.2, craneZ - jibA, craneX + 1.8, craneH + 1.2, craneZ + jibB, DISTRICT.REDEV, KIND.CRANE_YELLOW, rng(), 'crane');
    }
    cranes.push({ x: craneX, y: craneH + 2.5, z: craneZ, district: DISTRICT.REDEV });
  } else if (roll < 0.65) {
    // Cluster of 2-3 varied brick & concrete mid-rises
    const count = 2 + (rng() < 0.45 ? 1 : 0);
    for (let i = 0; i < count; i++) {
      const k = rng() < 0.55 ? KIND.CONCRETE_WARM : KIND.BRICK_OCHRE;
      const w = 18 + rng() * 16;
      const d = 18 + rng() * 16;
      const ox = (i === 0 ? -1 : i === 1 ? 1 : 0) * (halfW - w * 0.5) * 0.85;
      const oz = (i === 2 ? -0.45 : (rng() - 0.5) * 0.7) * (lotD - d);
      const bx = cx + clamp(ox, -halfW + w * 0.5, halfW - w * 0.5);
      const bz = cz + clamp(oz, -halfD + d * 0.5, halfD - d * 0.5);
      const h = 30 + rng() * 58;
      addAABB(bx - w * 0.5, 0, bz - d * 0.5, bx + w * 0.5, h, bz + d * 0.5, DISTRICT.REDEV, k, rng());
      // Rooftop mechanical room
      addAABB(bx - w * 0.25, h, bz - d * 0.25, bx + w * 0.25, h + 4 + rng() * 5, bz + d * 0.25, DISTRICT.REDEV, KIND.ROOF_DARK, rng());
    }
  } else {
    // Single wide apartment slab
    const k = rng() < 0.5 ? KIND.CONCRETE_WARM : KIND.BRICK_OCHRE;
    const w = lotW * (0.78 + rng() * 0.18);
    const d = lotD * (0.55 + rng() * 0.25);
    const h = 42 + rng() * 48;
    addAABB(cx - w * 0.5, 0, cz - d * 0.5, cx + w * 0.5, h, cz + d * 0.5, DISTRICT.REDEV, k, rng());
    // Rooftop water tank / core
    addAABB(cx - 5, h, cz - 5, cx + 5, h + 6.5, cz + 5, DISTRICT.REDEV, KIND.ROOF_DARK, rng());
    visuals.push({ type: 'beacon', x: cx, y: h + 8, z: cz });
  }
}

function buildHarborBlock(cx, cz, ix, iz, rng, addAABB, visuals, cranes) {
  const street = 28 + rng() * 8;
  const lotW = BLOCK_PITCH - street;
  const lotD = BLOCK_PITCH - street;
  const roll = rng();

  if (roll < 0.42) {
    // Low wide corrugated warehouse(s)
    const h = 15 + rng() * 19;
    addAABB(cx - lotW * 0.48, 0, cz - lotD * 0.42, cx + lotW * 0.48, h, cz + lotD * 0.42, DISTRICT.HARBOR, KIND.WAREHOUSE, rng());
    if (rng() < 0.45) {
      // Side tall storage silo / chimney stack for grapple launches!
      const sx = cx + (rng() < 0.5 ? -lotW * 0.34 : lotW * 0.34);
      const sz = cz + (rng() < 0.5 ? -lotD * 0.26 : lotD * 0.26);
      const sh = 38 + rng() * 34;
      addAABB(sx - 6.5, 0, sz - 6.5, sx + 6.5, sh, sz + 6.5, DISTRICT.HARBOR, KIND.SILO, rng());
    }
  } else if (roll < 0.84) {
    // Stacked colorful shipping containers
    const cKinds = [KIND.CONTAINER_RED, KIND.CONTAINER_TEAL, KIND.CONTAINER_AMBER, KIND.CONTAINER_NAVY];
    const rows = 2;
    const cols = 3;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (rng() < 0.18) continue;
        const k = cKinds[Math.floor(rng() * cKinds.length)];
        const cw = 18;
        const cd = 8.5;
        const x0 = cx - 22 + r * 26;
        const z0 = cz - 20 + c * 15;
        const stacks = 2 + Math.floor(rng() * 5);
        const h = stacks * 3.4;
        addAABB(x0 - cw * 0.5, 0, z0 - cd * 0.5, x0 + cw * 0.5, h, z0 + cd * 0.5, DISTRICT.HARBOR, k, rng());
      }
    }
    // Occasional yard crane hovering over container stack
    if (rng() < 0.35) {
      const ch = 48 + rng() * 24;
      addAABB(cx - 24, 0, cz - 2, cx - 20, ch, cz + 2, DISTRICT.HARBOR, KIND.CRANE_YELLOW, rng(), 'crane');
      addAABB(cx + 20, 0, cz - 2, cx + 24, ch, cz + 2, DISTRICT.HARBOR, KIND.CRANE_YELLOW, rng(), 'crane');
      addAABB(cx - 28, ch - 4, cz - 3, cx + 28, ch + 2, cz + 3, DISTRICT.HARBOR, KIND.CRANE_RED, rng(), 'crane');
      cranes.push({ x: cx, y: ch + 3, z: cz, district: DISTRICT.HARBOR });
    }
  } else {
    // Twin industrial silos / control tower landmark
    for (let s = -1; s <= 1; s += 2) {
      const h = 42 + rng() * 42;
      addAABB(cx + s * 14 - 8, 0, cz - 8, cx + s * 14 + 8, h, cz + 8, DISTRICT.HARBOR, KIND.SILO, rng());
    }
    if (rng() < 0.55) {
      addAABB(cx - 12, 34, cz - 5, cx + 12, 41, cz + 5, DISTRICT.HARBOR, KIND.CRANE_RED, rng(), 'bridge');
    }
  }
}
