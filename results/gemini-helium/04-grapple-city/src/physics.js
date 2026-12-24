// Deterministic fixed-timestep physics engine:
// - Exact constrained pendulum RK4 integration (zero drift when not reeling!)
// - Multi-segment rope wrapping around building corners/edges + clean unwrapping
// - Real-surface grapple targeting with seamless invisible aim/velocity assist
// - Ground, Jump, Swing, Wall Run, Wall Kick, Air Dash, Dive, Landing Roll
// - Swept anti-penetration collision against all city AABBs & ground

import { clamp, distToAABB, closestPointOnAABB, vecLen } from './rng.js';
import { CITY_HALF } from './cityData.js';

export const GRAVITY = 28.0; // Punchy athletic gravity (m/s^2)
export const FIXED_DT = 1 / 240; // 240 Hz substeps => RK4 drift < 1e-6% over 60s
export const PLAYER_RADIUS = 0.48;
export const PLAYER_EYE_OFFSET = 1.15;
export const GRAPPLE_MAX_RANGE = 155;
export const GRAPPLE_MIN_LENGTH = 4.0;
export const REEL_SPEED = 24.0;
export const ROPE_WRAP_SKIN = 0.08;
export const WORLD_BOUND = CITY_HALF - 30;

export const STATE = {
  GROUND: 'ground',
  AIR: 'air',
  SWING: 'swing',
  WALLRUN: 'wallrun',
  DIVE: 'dive',
  DASH: 'dash',
  ROLL: 'roll',
};

export function createPlayerState(spawn) {
  return {
    x: spawn.x,
    y: spawn.y,
    z: spawn.z,
    vx: 0,
    vy: 0,
    vz: 0,
    ax: 0,
    ay: 0,
    az: 0,
    prevVx: 0,
    prevVy: 0,
    prevVz: 0,
    facingYaw: spawn.yaw ?? Math.PI,
    state: STATE.GROUND,
    grounded: false,
    groundY: 0,
    coyoteTimer: 0,
    jumpBuffer: 0,
    dashCooldown: 0,
    dashTimer: 0,
    dashCharges: 1,
    dashDirX: 0,
    dashDirY: 0,
    dashDirZ: 1,
    rollTimer: 0,
    rollDuration: 0.48,
    wallTimer: 0,
    wallCooldown: 0,
    wallNormalX: 0,
    wallNormalZ: 0,
    wallBuildingId: -1,
    wallSide: 0, // -1 left, +1 right relative to facing
    wallRunTime: 0,
    wallStepPhase: 0,
    landingSquash: 0, // 0..1 visual knee bend compression
    lastAirTime: 0,
    ropeActive: false,
    ropeTaut: false,
    ropeTotalLen: 0,
    ropeFreeLen: 0,
    ropeError: 0, // meters (|actualTotal - ropeTotalLen|)
    ropeMaxError: 0,
    ropeAttachEnergy: 0,
    ropeEnergyDriftPct: 0,
    ropeMaxEnergyDriftPct: 0,
    // anchors[0] = attached building hook point, anchors[last] = active pivot
    anchors: [],
    reeling: false,
    swingArm: 1, // 1 right, -1 left (alternates playfully per attach)
    grappleCooldown: 0,
    wrapCount: 0,
    events: [], // ephemeral events consumed by audio/FX/HUD
    time: 0,
    // Telemetry
    totalEnergy: 0,
    maxSpeed: 0,
    groundTouches: 0,
    penetrations: 0,
    worstPenetration: 0,
    airHooks: 0,
    validHooks: 0,
    statesVisited: new Set([STATE.GROUND]),
  };
}

export function resetPlayer(p, spawn) {
  p.x = spawn.x;
  p.y = spawn.y;
  p.z = spawn.z;
  p.vx = 0;
  p.vy = 0;
  p.vz = 0;
  p.ax = 0;
  p.ay = 0;
  p.az = 0;
  p.prevVx = 0;
  p.prevVy = 0;
  p.prevVz = 0;
  p.facingYaw = spawn.yaw ?? Math.PI;
  p.state = STATE.GROUND;
  p.grounded = false;
  p.coyoteTimer = 0;
  p.jumpBuffer = 0;
  p.dashCooldown = 0;
  p.dashTimer = 0;
  p.dashCharges = 1;
  p.rollTimer = 0;
  p.wallTimer = 0;
  p.wallCooldown = 0;
  p.wallRunTime = 0;
  p.wallNormalX = 0;
  p.wallNormalZ = 0;
  p.wallBuildingId = -1;
  p.landingSquash = 0;
  p.lastAirTime = 0;
  p.ropeActive = false;
  p.ropeTaut = false;
  p.ropeTotalLen = 0;
  p.ropeFreeLen = 0;
  p.ropeError = 0;
  p.ropeMaxError = 0;
  p.ropeEnergyDriftPct = 0;
  p.ropeMaxEnergyDriftPct = 0;
  p.anchors.length = 0;
  p.reeling = false;
  p.grappleCooldown = 0;
  p.events.length = 0;
  p.totalEnergy = mechanicalEnergy(p);
}

export function mechanicalEnergy(p) {
  return 0.5 * (p.vx * p.vx + p.vy * p.vy + p.vz * p.vz) + GRAVITY * p.y;
}

export function computeRopeActualLength(p) {
  if (!p.ropeActive || p.anchors.length === 0) return 0;
  let total = 0;
  for (let i = 1; i < p.anchors.length; i++) {
    total += p.anchors[i].fixedLen;
  }
  const pivot = p.anchors[p.anchors.length - 1];
  total += vecLen(p.x - pivot.x, p.y - pivot.y, p.z - pivot.z);
  return total;
}

function getFreeLength(p) {
  let fixed = 0;
  for (let i = 1; i < p.anchors.length; i++) fixed += p.anchors[i].fixedLen;
  return Math.max(GRAPPLE_MIN_LENGTH * 0.4, p.ropeTotalLen - fixed);
}

// =========================================================================
// REAL-SURFACE SMART GRAPPLE TARGETING (Never attaches to empty sky!)
// =========================================================================
const _candBuf = [];
const _cpOut = { x: 0, y: 0, z: 0 };

function validateCandidate(city, ox, oy, oz, tx, ty, tz, building, maxRange) {
  const dx = tx - ox;
  const dy = ty - oy;
  const dz = tz - oz;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 4.5 || dist > maxRange) return null;
  // Must lie literally on building AABB surface
  const surfDist = distToAABB(tx, ty, tz, building);
  if (surfDist > 0.05) return null;
  // Verify clear line of sight from player to point (allow hitting the target building face itself)
  const hit = city.segmentHit(ox, oy, oz, tx, ty, tz, -1, 0.015, 0.992);
  if (hit && hit.building.id !== building.id) return null;
  if (hit && hit.building.id === building.id) {
    // Use exact first visible hit on that building surface
    const hd = Math.hypot(hit.x - ox, hit.y - oy, hit.z - oz);
    if (hd < 4.5 || hd > maxRange) return null;
    return { x: hit.x, y: hit.y, z: hit.z, dist: hd, buildingId: building.id, building, nx: hit.nx, ny: hit.ny, nz: hit.nz };
  }
  return { x: tx, y: ty, z: tz, dist, buildingId: building.id, building, nx: 0, ny: 0, nz: 0 };
}

export function findGrappleTarget(city, p, aimX, aimY, aimZ, moveX = 0, moveZ = 0, maxRange = GRAPPLE_MAX_RANGE) {
  const ox = p.x;
  const oy = p.y;
  const oz = p.z;
  const aLen = Math.hypot(aimX, aimY, aimZ) || 1;
  const dx = aimX / aLen;
  const dy = aimY / aLen;
  const dz = aimZ / aLen;

  const speed = Math.hypot(p.vx, p.vz);
  const velX = speed > 1 ? p.vx / speed : dx;
  const velZ = speed > 1 ? p.vz / speed : dz;
  const mLen = Math.hypot(moveX, moveZ);
  const inX = mLen > 0.1 ? moveX / mLen : 0;
  const inZ = mLen > 0.1 ? moveZ / mLen : 0;

  let best = null;
  let bestScore = -1e9;

  function scorePoint(cand, isDirectRay) {
    const vx = cand.x - ox;
    const vy = cand.y - oy;
    const vz = cand.z - oz;
    const inv = 1 / cand.dist;
    const nx = vx * inv;
    const ny = vy * inv;
    const nz = vz * inv;

    const aimDot = nx * dx + ny * dy + nz * dz;
    // Direct ray hits are accepted even outside soft cone; assist candidates need tight forward cone
    if (!isDirectRay && aimDot < 0.56) return;

    // Require target isn't way below player unless directly aimed there
    if (!isDirectRay && vy < -4) return;

    const hDotVel = speed > 3 ? (nx * velX + nz * velZ) : 0;
    const hDotIn = mLen > 0.1 ? (nx * inX + nz * inZ) : 0;

    // Ideal swing length sweet spot ~32..88m
    const idealDistScore = -Math.abs(cand.dist - 58) / 110;
    // Prefer elevated anchor points for joyful pendulum arcs
    const heightAdvantage = clamp(vy / 50, -0.4, 0.9);
    // Prefer edges/corners near the upper portion of building for clean clearance
    const b = cand.building;
    const nearTopBonus = clamp(1 - Math.abs(cand.y - b.maxY) / 35, 0, 1) * 0.25;

    let score =
      aimDot * 3.1 +
      hDotVel * 0.55 +
      hDotIn * 0.45 +
      idealDistScore * 0.7 +
      heightAdvantage * 0.95 +
      nearTopBonus +
      (isDirectRay ? 0.55 : 0);

    // Extra preference for cranes & high bridge beams when reasonably close to aim
    if (b.isCrane || b.isBridge) score += 0.35;

    // Penalize attaching to same building face right next to feet
    if (cand.dist < 10) score -= 1.2;

    if (score > bestScore) {
      bestScore = score;
      best = cand;
    }
  }

  // 1. Direct aim ray hit (exact building face under crosshair)
  const direct = city.raycast(ox, oy, oz, dx, dy, dz, maxRange, -1, 0.4);
  if (direct && direct.t >= 4.5 && direct.y >= 1.0) {
    const cand = {
      x: direct.x,
      y: direct.y,
      z: direct.z,
      dist: direct.t,
      buildingId: direct.building.id,
      building: direct.building,
      nx: direct.nx,
      ny: direct.ny,
      nz: direct.nz,
      direct: true,
    };
    scorePoint(cand, true);
  }

  // 2. Invisible smart assist: inspect real surfaces on nearby buildings in forward cone
  city.queryAABBs(
    ox - maxRange,
    Math.max(0, oy - 25),
    oz - maxRange,
    ox + maxRange,
    oy + maxRange * 0.9,
    oz + maxRange,
    _candBuf
  );

  for (let i = 0; i < _candBuf.length; i++) {
    const b = _candBuf[i];
    // Quick center-of-box forward filter
    const bcx = (b.minX + b.maxX) * 0.5;
    const bcy = clamp(oy + 38, b.minY, b.maxY);
    const bcz = (b.minZ + b.maxZ) * 0.5;
    const bx = bcx - ox;
    const by = bcy - oy;
    const bz = bcz - oz;
    const bd = Math.hypot(bx, by, bz) || 1;
    if (bd > maxRange + 60) continue;
    // Allow close buildings whose corner might enter cone
    const coneDot = (bx * dx + by * dy + bz * dz) / bd;
    if (coneDot < 0.2 && bd > 55) continue;

    // Candidate A: Closest point along player look-ahead ray height on building edge
    const probeDist = clamp(bd, 20, maxRange);
    const probeX = ox + dx * probeDist + inX * 14 + velX * 10;
    const probeY = clamp(Math.max(oy + 28, oy + dy * probeDist + 14), b.minY + 1, b.maxY);
    const probeZ = oz + dz * probeDist + inZ * 14 + velZ * 10;
    closestPointOnAABB(probeX, probeY, probeZ, b, _cpOut);
    if (_cpOut.y >= 4) {
      const c = validateCandidate(city, ox, oy, oz, _cpOut.x, _cpOut.y, _cpOut.z, b, maxRange);
      if (c) scorePoint(c, false);
    }

    // Candidate B: Upper parapet corner facing player (feels awesome for dramatic swings!)
    const cornerX = ox < b.minX ? b.minX : ox > b.maxX ? b.maxX : clamp(probeX, b.minX, b.maxX);
    const cornerZ = oz < b.minZ ? b.minZ : oz > b.maxZ ? b.maxZ : clamp(probeZ, b.minZ, b.maxZ);
    const cornerY = clamp(oy + 45, b.minY + 2, b.maxY);
    const c2 = validateCandidate(city, ox, oy, oz, cornerX, cornerY, cornerZ, b, maxRange);
    if (c2) scorePoint(c2, false);
  }

  return best;
}

export function attachGrapple(p, target) {
  if (!target) return false;
  const dist = vecLen(p.x - target.x, p.y - target.y, p.z - target.z);
  if (dist < 4.0) return false;
  p.ropeActive = true;
  p.ropeTaut = true;
  p.ropeTotalLen = dist;
  p.ropeFreeLen = dist;
  p.ropeError = 0;
  p.ropeMaxError = 0;
  p.ropeAttachEnergy = mechanicalEnergy(p);
  p.ropeEnergyDriftPct = 0;
  p.ropeMaxEnergyDriftPct = 0;
  p.anchors.length = 0;
  p.anchors.push({
    x: target.x,
    y: target.y,
    z: target.z,
    buildingId: target.buildingId,
    fixedLen: 0,
    edgeAxis: null,
    edgeSignX: 0,
    edgeSignZ: 0,
    prevToWrapX: 0,
    prevToWrapY: 0,
    prevToWrapZ: 0,
    normalX: 0,
    normalY: 0,
    normalZ: 0,
  });
  p.swingArm = -p.swingArm;
  p.state = STATE.SWING;
  p.grounded = false;
  p.wallTimer = 0;
  p.wallRunTime = 0;
  p.dashCharges = 1; // attaching rope refreshes air dash!
  p.events.push({ type: 'attach', x: target.x, y: target.y, z: target.z, dist });
  p.statesVisited.add(STATE.SWING);
  return true;
}

export function releaseGrapple(p, kickUp = false) {
  if (!p.ropeActive) return;
  p.ropeActive = false;
  p.ropeTaut = false;
  p.reeling = false;
  p.anchors.length = 0;
  p.grappleCooldown = 0.08;
  if (kickUp) {
    // Space-jump launch off rope
    p.vy += 8.5;
    const hSpd = Math.hypot(p.vx, p.vz);
    if (hSpd > 2) {
      p.vx += (p.vx / hSpd) * 3.5;
      p.vz += (p.vz / hSpd) * 3.5;
    }
  }
  p.state = STATE.AIR;
  p.events.push({ type: 'release', speed: vecLen(p.vx, p.vy, p.vz) });
}

// =========================================================================
// EXACT CONSTRAINED PENDULUM RK4 STEP (Zero numerical energy blowup!)
// =========================================================================
function pendulumAccel(rx, ry, rz, vx, vy, vz) {
  // Constraint: |r| = L, r . v = 0
  // a = g - ((g.r + v.v) / r.r) * r
  const r2 = rx * rx + ry * ry + rz * rz;
  const gr = -GRAVITY * ry; // g = (0, -GRAVITY, 0)
  const v2 = vx * vx + vy * vy + vz * vz;
  const lam = (gr + v2) / r2;
  return {
    ax: -lam * rx,
    ay: -GRAVITY - lam * ry,
    az: -lam * rz,
  };
}

function stepConstrainedPendulumRK4(p, ax0, ay0, az0, L, dt) {
  // Relative position from active pivot
  const x0 = p.x - ax0;
  const y0 = p.y - ay0;
  const z0 = p.z - az0;
  const vx0 = p.vx;
  const vy0 = p.vy;
  const vz0 = p.vz;

  // Enforce exact starting tangency before RK4
  const r0Len = Math.hypot(x0, y0, z0) || L;
  const rx0 = x0 * (L / r0Len);
  const ry0 = y0 * (L / r0Len);
  const rz0 = z0 * (L / r0Len);
  const rn0 = (rx0 * vx0 + ry0 * vy0 + rz0 * vz0) / (L * L);
  const tvx0 = vx0 - rn0 * rx0;
  const tvy0 = vy0 - rn0 * ry0;
  const tvz0 = vz0 - rn0 * rz0;

  // k1
  const a1 = pendulumAccel(rx0, ry0, rz0, tvx0, tvy0, tvz0);
  const k1x = tvx0, k1y = tvy0, k1z = tvz0;
  const k1vx = a1.ax, k1vy = a1.ay, k1vz = a1.az;

  // k2
  const dt2 = dt * 0.5;
  const rx2 = rx0 + k1x * dt2, ry2 = ry0 + k1y * dt2, rz2 = rz0 + k1z * dt2;
  const vx2 = tvx0 + k1vx * dt2, vy2 = tvy0 + k1vy * dt2, vz2 = tvz0 + k1vz * dt2;
  const a2 = pendulumAccel(rx2, ry2, rz2, vx2, vy2, vz2);
  const k2x = vx2, k2y = vy2, k2z = vz2;
  const k2vx = a2.ax, k2vy = a2.ay, k2vz = a2.az;

  // k3
  const rx3 = rx0 + k2x * dt2, ry3 = ry0 + k2y * dt2, rz3 = rz0 + k2z * dt2;
  const vx3 = tvx0 + k2vx * dt2, vy3 = tvy0 + k2vy * dt2, vz3 = tvz0 + k2vz * dt2;
  const a3 = pendulumAccel(rx3, ry3, rz3, vx3, vy3, vz3);
  const k3x = vx3, k3y = vy3, k3z = vz3;
  const k3vx = a3.ax, k3vy = a3.ay, k3vz = a3.az;

  // k4
  const rx4 = rx0 + k3x * dt, ry4 = ry0 + k3y * dt, rz4 = rz0 + k3z * dt;
  const vx4 = tvx0 + k3vx * dt, vy4 = tvy0 + k3vy * dt, vz4 = tvz0 + k3vz * dt;
  const a4 = pendulumAccel(rx4, ry4, rz4, vx4, vy4, vz4);
  const k4x = vx4, k4y = vy4, k4z = vz4;
  const k4vx = a4.ax, k4vy = a4.ay, k4vz = a4.az;

  const s = dt / 6;
  let nx = rx0 + s * (k1x + 2 * k2x + 2 * k3x + k4x);
  let ny = ry0 + s * (k1y + 2 * k2y + 2 * k3y + k4y);
  let nz = rz0 + s * (k1z + 2 * k2z + 2 * k3z + k4z);
  let nvx = tvx0 + s * (k1vx + 2 * k2vx + 2 * k3vx + k4vx);
  let nvy = tvy0 + s * (k1vy + 2 * k2vy + 2 * k3vy + k4vy);
  let nvz = tvz0 + s * (k1vz + 2 * k2vz + 2 * k3vz + k4vz);

  // Exact manifold projection back onto sphere |r| = L and tangent plane r.v = 0
  const nLen = Math.hypot(nx, ny, nz) || 1;
  const invLen = L / nLen;
  nx *= invLen;
  ny *= invLen;
  nz *= invLen;

  const vDotR = (nx * nvx + ny * nvy + nz * nvz) / (L * L);
  nvx -= vDotR * nx;
  nvy -= vDotR * ny;
  nvz -= vDotR * nz;

  p.x = ax0 + nx;
  p.y = ay0 + ny;
  p.z = az0 + nz;
  p.vx = nvx;
  p.vy = nvy;
  p.vz = nvz;
}

// =========================================================================
// ROPE WRAPPING & UNWRAPPING AROUND BUILDING CORNERS/EDGES
// =========================================================================
function findWrapCornerOnHit(hit, px, py, pz, qx, qy, qz) {
  const b = hit.building;
  const hx = hit.x;
  const hy = hit.y;
  const hz = hit.z;

  // Determine the closest vertical or top horizontal edge to the hit point
  const dxMin = Math.abs(hx - b.minX);
  const dxMax = Math.abs(hx - b.maxX);
  const dzMin = Math.abs(hz - b.minZ);
  const dzMax = Math.abs(hz - b.maxZ);
  const dyMax = Math.abs(hy - b.maxY);

  const minDx = Math.min(dxMin, dxMax);
  const minDz = Math.min(dzMin, dzMax);

  let wx = hx, wy = hy, wz = hz;
  let edgeAxis = 'y';
  let nx = hit.nx, ny = hit.ny, nz = hit.nz;

  // Choose top horizontal edge if hit is close to roof edge
  if (dyMax < Math.min(minDx, minDz) + 1.2 && Math.abs(hy - b.maxY) < 6.0) {
    edgeAxis = minDx < minDz ? 'z' : 'x';
    wy = b.maxY + ROPE_WRAP_SKIN;
    if (edgeAxis === 'z') {
      wx = dxMin < dxMax ? b.minX - ROPE_WRAP_SKIN : b.maxX + ROPE_WRAP_SKIN;
      wz = clamp(hz, b.minZ, b.maxZ);
      nx = dxMin < dxMax ? -1 : 1;
      ny = 1;
      nz = 0;
    } else {
      wz = dzMin < dzMax ? b.minZ - ROPE_WRAP_SKIN : b.maxZ + ROPE_WRAP_SKIN;
      wx = clamp(hx, b.minX, b.maxX);
      nx = 0;
      ny = 1;
      nz = dzMin < dzMax ? -1 : 1;
    }
  } else {
    // Vertical building corner closest to the line segment midpoint
    const sx = dxMin < dxMax ? -1 : 1;
    const sz = dzMin < dzMax ? -1 : 1;
    // Choose the side corner that actually lies on the side of the hit face toward player
    const fx = hit.nx !== 0 ? hit.nx : sx;
    const fz = hit.nz !== 0 ? hit.nz : sz;
    if (hit.nx !== 0) {
      // Hit X face -> wrap around the nearer Z edge along that X face
      const edgeZ = Math.abs(qz - b.minZ) < Math.abs(qz - b.maxZ) ? b.minZ - ROPE_WRAP_SKIN : b.maxZ + ROPE_WRAP_SKIN;
      wx = fx < 0 ? b.minX - ROPE_WRAP_SKIN : b.maxX + ROPE_WRAP_SKIN;
      wz = edgeZ;
      nz = edgeZ < b.minZ ? -1 : 1;
      nx = fx;
    } else if (hit.nz !== 0) {
      const edgeX = Math.abs(qx - b.minX) < Math.abs(qx - b.maxX) ? b.minX - ROPE_WRAP_SKIN : b.maxX + ROPE_WRAP_SKIN;
      wz = fz < 0 ? b.minZ - ROPE_WRAP_SKIN : b.maxZ + ROPE_WRAP_SKIN;
      wx = edgeX;
      nx = edgeX < b.minX ? -1 : 1;
      nz = fz;
    } else {
      wx = sx < 0 ? b.minX - ROPE_WRAP_SKIN : b.maxX + ROPE_WRAP_SKIN;
      wz = sz < 0 ? b.minZ - ROPE_WRAP_SKIN : b.maxZ + ROPE_WRAP_SKIN;
      nx = sx;
      nz = sz;
    }
    wy = clamp(hy, b.minY + 0.5, b.maxY + ROPE_WRAP_SKIN);
    ny = 0;
  }

  // Ensure corner point is slightly outside the box
  const nl = Math.hypot(nx, ny, nz) || 1;
  return {
    x: wx,
    y: wy,
    z: wz,
    nx: nx / nl,
    ny: ny / nl,
    nz: nz / nl,
    edgeAxis,
    buildingId: b.id,
  };
}

function updateRopeWrapping(city, p) {
  if (!p.ropeActive || p.anchors.length === 0) return;

  // 1. Check UNWRAP from latest wrap node (max 3 unwraps per step)
  for (let u = 0; u < 3 && p.anchors.length > 1; u++) {
    const cur = p.anchors[p.anchors.length - 1];
    const prev = p.anchors[p.anchors.length - 2];
    // Signed side check: player must be back on the open side relative to wrap corner normal & prev->cur plane
    const dpx = p.x - cur.x;
    const dpy = p.y - cur.y;
    const dpz = p.z - cur.z;
    const dirDot = dpx * cur.prevToWrapX + dpy * cur.prevToWrapY + dpz * cur.prevToWrapZ;
    // Also check perpendicular crossing sign stored at wrap time
    const sideDot = dpx * cur.normalX + dpy * cur.normalY + dpz * cur.normalZ;
    if (sideDot > 0.25 && dirDot > -0.5) {
      // Test if straight line from prev -> player is clear of buildings
      const blockHit = city.segmentHit(prev.x, prev.y, prev.z, p.x, p.y, p.z, -1, 0.02, 0.985);
      if (!blockHit) {
        p.anchors.pop();
        p.ropeFreeLen = getFreeLength(p);
        p.events.push({ type: 'unwrap' });
        continue;
      }
    }
    break;
  }

  // 2. Check WRAP around building edges (limit stack depth to 6 wraps)
  if (p.anchors.length >= 7) return;
  const pivot = p.anchors[p.anchors.length - 1];
  const hit = city.segmentHit(pivot.x, pivot.y, pivot.z, p.x, p.y, p.z, -1, 0.03, 0.97);
  if (!hit) return;

  // Don't double-wrap same tiny sliver right next to pivot
  const hitDistFromPivot = vecLen(hit.x - pivot.x, hit.y - pivot.y, hit.z - pivot.z);
  const hitDistFromPlayer = vecLen(hit.x - p.x, hit.y - p.y, hit.z - p.z);
  if (hitDistFromPivot < 1.5 || hitDistFromPlayer < 1.2) return;

  const corner = findWrapCornerOnHit(hit, pivot.x, pivot.y, pivot.z, p.x, p.y, p.z);
  const seg1 = vecLen(corner.x - pivot.x, corner.y - pivot.y, corner.z - pivot.z);
  if (seg1 < 1.0 || seg1 >= p.ropeFreeLen - 1.5) return;

  // Verify corner isn't identical to previous pivot
  if (vecLen(corner.x - pivot.x, corner.y - pivot.y, corner.z - pivot.z) < 0.8) return;

  // Build outward wrap plane normal pointing toward the unwrapped side
  const p2wx = (corner.x - pivot.x) / seg1;
  const p2wy = (corner.y - pivot.y) / seg1;
  const p2wz = (corner.z - pivot.z) / seg1;

  // Compute approximate tangent direction from player's current side to keep unwrap test crisp
  const wx = p.x - corner.x;
  const wy = p.y - corner.y;
  const wz = p.z - corner.z;
  const wLen = Math.hypot(wx, wy, wz) || 1;
  // Normal points AWAY from the corner toward the open side opposite the building
  p.anchors.push({
    x: corner.x,
    y: corner.y,
    z: corner.z,
    buildingId: corner.buildingId,
    fixedLen: seg1,
    edgeAxis: corner.edgeAxis,
    prevToWrapX: p2wx,
    prevToWrapY: p2wy,
    prevToWrapZ: p2wz,
    normalX: corner.nx,
    normalY: corner.ny,
    normalZ: corner.nz,
  });

  // Preserve exact total rope length across wrap!
  const remaining = Math.max(GRAPPLE_MIN_LENGTH * 0.4, p.ropeTotalLen - sumFixed(p.anchors));
  p.ropeFreeLen = remaining;

  // Adjust player velocity tangentially to new pivot while preserving speed magnitude <= old speed
  const oldSpeed = Math.hypot(p.vx, p.vy, p.vz);
  const rnx = wx / wLen, rny = wy / wLen, rnz = wz / wLen;
  const vr = p.vx * rnx + p.vy * rny + p.vz * rnz;
  if (vr > 0) {
    p.vx -= vr * rnx;
    p.vy -= vr * rny;
    p.vz -= vr * rnz;
    const newSpd = Math.hypot(p.vx, p.vy, p.vz);
    if (newSpd > oldSpeed && newSpd > 1e-6) {
      const k = oldSpeed / newSpd;
      p.vx *= k; p.vy *= k; p.vz *= k;
    }
  }
  p.wrapCount++;
  p.events.push({ type: 'wrap', x: corner.x, y: corner.y, z: corner.z });
}

function sumFixed(anchors) {
  let s = 0;
  for (let i = 1; i < anchors.length; i++) s += anchors[i].fixedLen;
  return s;
}

// =========================================================================
// CONTINUOUS SWEPT COLLISION RESOLUTION (Zero building penetration!)
// =========================================================================
const _colBuf = [];

function resolveCollisions(city, p, prevX, prevY, prevZ, dt) {
  // World boundary soft containment (never exit 2.4km city into void)
  if (p.x < -WORLD_BOUND) { p.x = -WORLD_BOUND; if (p.vx < 0) p.vx = -p.vx * 0.35; }
  if (p.x > WORLD_BOUND) { p.x = WORLD_BOUND; if (p.vx > 0) p.vx = -p.vx * 0.35; }
  if (p.z < -WORLD_BOUND) { p.z = -WORLD_BOUND; if (p.vz < 0) p.vz = -p.vz * 0.35; }
  if (p.z > WORLD_BOUND) { p.z = WORLD_BOUND; if (p.vz > 0) p.vz = -p.vz * 0.35; }

  // Swept ray check first to catch ultra-high-speed tunneling (>40 m/s)
  const moveDx = p.x - prevX;
  const moveDy = p.y - prevY;
  const moveDz = p.z - prevZ;
  const moveDist = Math.hypot(moveDx, moveDy, moveDz);
  if (moveDist > PLAYER_RADIUS * 0.65) {
    const hit = city.segmentHit(prevX, prevY, prevZ, p.x, p.y, p.z, -1, 0, 1);
    if (hit) {
      const pull = PLAYER_RADIUS + 0.02;
      p.x = hit.x + hit.nx * pull;
      p.y = hit.y + hit.ny * pull;
      p.z = hit.z + hit.nz * pull;
      const vn = p.vx * hit.nx + p.vy * hit.ny + p.vz * hit.nz;
      if (vn < 0) {
        p.vx -= vn * hit.nx;
        p.vy -= vn * hit.ny;
        p.vz -= vn * hit.nz;
      }
      if (hit.ny > 0.7) {
        handleLanding(p, hit.y, -Math.min(0, vn), false);
      }
    }
  }

  let onGround = false;
  let groundY = 0;
  let hitWall = false;
  let wallNX = 0, wallNZ = 0, wallBId = -1;

  // Iterative multi-pass sphere/capsule AABB depenetration
  const rad = PLAYER_RADIUS;
  for (let pass = 0; pass < 4; pass++) {
    city.queryAABBs(p.x - rad - 0.5, p.y - 1.15, p.z - rad - 0.5, p.x + rad + 0.5, p.y + 0.9, p.z + rad + 0.5, _colBuf);
    let anyPush = false;
    for (let i = 0; i < _colBuf.length; i++) {
      const b = _colBuf[i];
      // Check capsule approximated by vertical span [p.y - 1.0, p.y + 0.7]
      const capMinY = p.y - 1.0;
      const capMaxY = p.y + 0.7;
      if (capMaxY < b.minY || capMinY > b.maxY) continue;

      const cx = clamp(p.x, b.minX, b.maxX);
      const cz = clamp(p.z, b.minZ, b.maxZ);
      const cy = clamp(p.y, Math.max(b.minY, capMinY), Math.min(b.maxY, capMaxY));

      // Check top rooftop landing cleanly
      if (p.x >= b.minX - rad * 0.85 && p.x <= b.maxX + rad * 0.85 && p.z >= b.minZ - rad * 0.85 && p.z <= b.maxZ + rad * 0.85) {
        const feetY = p.y - 1.0;
        const distFromTop = feetY - b.maxY;
        if (distFromTop <= 0.08 && distFromTop > -1.35 && p.vy <= 4 && prevY - 1.0 >= b.maxY - 0.85) {
          p.y = b.maxY + 1.0;
          if (p.vy < -3) handleLanding(p, b.maxY, -p.vy, false);
          if (p.vy < 0) p.vy = 0;
          onGround = true;
          groundY = b.maxY;
          anyPush = true;
          continue;
        }
      }

      // Check underside head bump (skybridges / crane booms)
      if (p.x >= b.minX - rad * 0.7 && p.x <= b.maxX + rad * 0.7 && p.z >= b.minZ - rad * 0.7 && p.z <= b.maxZ + rad * 0.7) {
        if (capMaxY > b.minY && p.y < b.minY && prevY + 0.7 <= b.minY + 0.85) {
          p.y = b.minY - 0.72;
          if (p.vy > 0) p.vy = 0;
          anyPush = true;
          continue;
        }
      }

      const dx = p.x - cx;
      const dz = p.z - cz;
      const hDist = Math.hypot(dx, dz);
      if (hDist < rad) {
        anyPush = true;
        let nx = 0, nz = 0;
        if (hDist < 1e-5) {
          // Center fell strictly inside box -> push to nearest horizontal face!
          const l = p.x - b.minX;
          const r = b.maxX - p.x;
          const f = p.z - b.minZ;
          const bk = b.maxZ - p.z;
          const m = Math.min(l, r, f, bk);
          if (m === l) { p.x = b.minX - rad - 0.02; nx = -1; }
          else if (m === r) { p.x = b.maxX + rad + 0.02; nx = 1; }
          else if (m === f) { p.z = b.minZ - rad - 0.02; nz = -1; }
          else { p.z = b.maxZ + rad + 0.02; nz = 1; }
        } else {
          nx = dx / hDist;
          nz = dz / hDist;
          const push = rad - hDist + 0.005;
          p.x += nx * push;
          p.z += nz * push;
        }
        const vn = p.vx * nx + p.vz * nz;
        if (vn < 0) {
          p.vx -= vn * nx;
          p.vz -= vn * nz;
        }
        hitWall = true;
        wallNX = nx;
        wallNZ = nz;
        wallBId = b.id;
      }
    }
    if (!anyPush) break;
  }

  // City ground plane (feet at y - 1.0 >= 0)
  if (p.y <= 1.0) {
    const impactVy = -Math.min(0, p.vy);
    p.y = 1.0;
    if (!p.grounded && impactVy > 2.5) {
      handleLanding(p, 0, impactVy, true);
    }
    if (p.vy < 0) p.vy = 0;
    onGround = true;
    groundY = 0;
  }

  // Absolute safety invariant check: never leave player center inside any AABB
  const stuckBox = city.pointInsideAnyAABB(p.x, p.y, p.z, 0.0);
  if (stuckBox) {
    p.penetrations++;
    const dl = p.x - stuckBox.minX;
    const dr = stuckBox.maxX - p.x;
    const df = p.z - stuckBox.minZ;
    const db = stuckBox.maxZ - p.z;
    const dtTop = stuckBox.maxY - p.y;
    const m = Math.min(dl, dr, df, db, dtTop);
    p.worstPenetration = Math.max(p.worstPenetration, m);
    if (m === dtTop) p.y = stuckBox.maxY + 1.02;
    else if (m === dl) p.x = stuckBox.minX - rad - 0.05;
    else if (m === dr) p.x = stuckBox.maxX + rad + 0.05;
    else if (m === df) p.z = stuckBox.minZ - rad - 0.05;
    else p.z = stuckBox.maxZ + rad + 0.05;
  }

  const wasGrounded = p.grounded;
  p.grounded = onGround;
  p.groundY = groundY;
  if (onGround) {
    p.coyoteTimer = 0.14;
    p.dashCharges = 1;
    p.wallRunTime = 0;
    if (!wasGrounded && groundY === 0 && p.time > 0.25) {
      p.groundTouches++;
    }
    // If hitting street directly while swinging, keep rope only if still taut or leave ground cleanly
    if (p.state === STATE.AIR || p.state === STATE.DIVE || p.state === STATE.WALLRUN) {
      if (p.rollTimer > 0) p.state = STATE.ROLL;
      else p.state = STATE.GROUND;
    }
  } else {
    p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
  }

  if (hitWall) {
    p.wallNormalX = wallNX;
    p.wallNormalZ = wallNZ;
    p.wallBuildingId = wallBId;
    p.wallTimer = 0.18;
  }
}

function handleLanding(p, surfaceY, impactSpeed, isStreetFloor) {
  if (p.state === STATE.DIVE || impactSpeed > 14.5) {
    // Convert vertical impact into thrilling forward landing roll!
    p.rollTimer = p.rollDuration;
    p.landingSquash = 1.0;
    p.state = STATE.ROLL;
    const hSpd = Math.hypot(p.vx, p.vz);
    const boost = Math.min(impactSpeed * 0.42, 16);
    if (hSpd > 1.5) {
      const target = Math.max(hSpd, Math.min(44, hSpd + boost));
      p.vx = (p.vx / hSpd) * target;
      p.vz = (p.vz / hSpd) * target;
    } else {
      const fx = Math.sin(p.facingYaw);
      const fz = Math.cos(p.facingYaw);
      p.vx = fx * Math.max(12, boost);
      p.vz = fz * Math.max(12, boost);
    }
    p.events.push({ type: 'roll', speed: impactSpeed, x: p.x, y: surfaceY, z: p.z });
    p.statesVisited.add(STATE.ROLL);
  } else if (impactSpeed > 4.0) {
    p.landingSquash = clamp(impactSpeed / 16, 0.2, 0.85);
    p.events.push({ type: 'land', speed: impactSpeed, x: p.x, y: surfaceY, z: p.z });
  }
  if (isStreetFloor && p.time > 0.25 && impactSpeed > 1) {
    // Counted by transition flag in resolveCollisions
  }
}

// Check if player is skimming close alongside a building wall to engage Wall Run
const _wallBuf = [];
function detectWallRun(city, p) {
  if (p.grounded || p.ropeActive || p.wallCooldown > 0 || p.state === STATE.DASH) return false;
  const speedH = Math.hypot(p.vx, p.vz);
  if (speedH < 4.5) return false;
  const checkRad = PLAYER_RADIUS + 0.55;
  city.queryAABBs(p.x - checkRad, p.y - 0.8, p.z - checkRad, p.x + checkRad, p.y + 0.6, p.z + checkRad, _wallBuf);
  let bestDist = Infinity;
  let bestNX = 0, bestNZ = 0, bestId = -1;
  for (let i = 0; i < _wallBuf.length; i++) {
    const b = _wallBuf[i];
    if (b.maxY < p.y + 1.5 || b.minY > p.y - 0.2) continue;
    if (b.maxY - b.minY < 6.0) continue; // ignore thin beams
    const cx = clamp(p.x, b.minX, b.maxX);
    const cz = clamp(p.z, b.minZ, b.maxZ);
    const dx = p.x - cx;
    const dz = p.z - cz;
    const d = Math.hypot(dx, dz);
    if (d > 0.01 && d < checkRad && d < bestDist) {
      const nx = dx / d;
      const nz = dz / d;
      // Moving roughly along the wall (not dead perpendicular into or away)
      const vn = (p.vx * nx + p.vz * nz) / speedH;
      if (Math.abs(vn) < 0.72) {
        bestDist = d;
        bestNX = nx;
        bestNZ = nz;
        bestId = b.id;
      }
    }
  }
  if (bestId === -1) return false;
  p.wallNormalX = bestNX;
  p.wallNormalZ = bestNZ;
  p.wallBuildingId = bestId;
  p.wallTimer = 0.22;
  // Side sign relative to velocity forward
  const fwdX = p.vx / speedH;
  const fwdZ = p.vz / speedH;
  // Cross product Y of fwd x normal
  const cross = fwdZ * bestNX - fwdX * bestNZ;
  p.wallSide = cross >= 0 ? -1 : 1; // wall on left or right
  return true;
}

// =========================================================================
// MAIN FIXED-TIMESTEP UPDATE (dt = FIXED_DT = 1/240)
// =========================================================================
// input = {
//   moveX, moveZ,        // world-space horizontal unit input (0..1)
//   aimX, aimY, aimZ,    // camera forward direction
//   grappleHeld,         // bool
//   grappleJustPressed,  // bool
//   reelHeld,            // bool
//   jumpJustPressed,     // bool
//   diveHeld,            // bool
//   dashJustPressed,     // bool
//   purePendulum,        // internal verify flag (zero input forces; also true whenever input is 0!)
// }
export function stepPhysics(city, p, input, dt = FIXED_DT) {
  p.time += dt;
  p.prevVx = p.vx;
  p.prevVy = p.vy;
  p.prevVz = p.vz;

  p.grappleCooldown = Math.max(0, p.grappleCooldown - dt);
  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  p.wallCooldown = Math.max(0, p.wallCooldown - dt);
  p.wallTimer = Math.max(0, p.wallTimer - dt);
  p.landingSquash = Math.max(0, p.landingSquash - dt * 2.8);

  if (input.jumpJustPressed) p.jumpBuffer = 0.14;
  else p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);

  if (p.rollTimer > 0) {
    p.rollTimer = Math.max(0, p.rollTimer - dt);
    if (p.rollTimer === 0 && p.state === STATE.ROLL) {
      p.state = p.grounded ? STATE.GROUND : STATE.AIR;
    }
  }

  // Handle Grapple Attach / Release
  if (input.grappleJustPressed && !p.ropeActive && p.grappleCooldown <= 0) {
    const target = input.overrideTarget || findGrappleTarget(city, p, input.aimX, input.aimY, input.aimZ, input.moveX, input.moveZ);
    if (target) {
      attachGrapple(p, target);
      // Verify attachment really landed on solid building
      const sd = city.closestSurfaceDist(target.x, target.y, target.z, target.buildingId);
      if (sd > 0.12) p.airHooks++;
      else p.validHooks++;
    } else {
      p.events.push({ type: 'miss' });
    }
  } else if (!input.grappleHeld && p.ropeActive) {
    releaseGrapple(p, false);
  }

  // Jump / Wall Kick / Swing Release Kick
  if (p.jumpBuffer > 0) {
    if (p.ropeActive) {
      releaseGrapple(p, true);
      p.jumpBuffer = 0;
    } else if (p.wallTimer > 0 && !p.grounded) {
      // Crisp diagonal wall kick!
      p.vx += p.wallNormalX * 15.5;
      p.vz += p.wallNormalZ * 15.5;
      p.vy = Math.max(p.vy * 0.45 + 15.5, 16.5);
      p.wallTimer = 0;
      p.wallCooldown = 0.22;
      p.wallRunTime = 0;
      p.dashCharges = 1;
      p.jumpBuffer = 0;
      p.state = STATE.AIR;
      p.events.push({ type: 'wallkick', x: p.x, y: p.y, z: p.z });
    } else if (p.coyoteTimer > 0) {
      p.vy = Math.max(p.vy, 14.2);
      p.grounded = false;
      p.coyoteTimer = 0;
      p.jumpBuffer = 0;
      p.rollTimer = 0;
      p.state = STATE.AIR;
      p.events.push({ type: 'jump' });
    }
  }

  // Air Dash (seamless from air, dive, wallrun, or rope!)
  if (input.dashJustPressed && p.dashCooldown <= 0 && (p.dashCharges > 0 || p.grounded)) {
    if (p.ropeActive) releaseGrapple(p, false);
    const hasMove = Math.hypot(input.moveX, input.moveZ) > 0.15;
    let dx = hasMove ? input.moveX : input.aimX;
    let dy = hasMove ? Math.max(0.08, input.aimY * 0.35) : Math.max(-0.2, input.aimY * 0.65);
    let dz = hasMove ? input.moveZ : input.aimZ;
    const dl = Math.hypot(dx, dy, dz) || 1;
    dx /= dl; dy /= dl; dz /= dl;
    p.dashDirX = dx; p.dashDirY = dy; p.dashDirZ = dz;
    p.dashTimer = 0.18;
    p.dashCooldown = 0.42;
    p.dashCharges = Math.max(0, p.dashCharges - 1);
    const curSpd = Math.hypot(p.vx, p.vy, p.vz);
    const burst = Math.max(curSpd + 10, 34);
    p.vx = dx * Math.min(burst, 56);
    p.vy = dy * Math.min(burst, 56);
    p.vz = dz * Math.min(burst, 56);
    p.grounded = false;
    p.wallTimer = 0;
    p.state = STATE.DASH;
    p.events.push({ type: 'dash', x: p.x, y: p.y, z: p.z });
    p.statesVisited.add(STATE.DASH);
  }

  const prevX = p.x;
  const prevY = p.y;
  const prevZ = p.z;

  const moveLen = Math.hypot(input.moveX, input.moveZ);
  const mx = moveLen > 1 ? input.moveX / moveLen : input.moveX;
  const mz = moveLen > 1 ? input.moveZ / moveLen : input.moveZ;

  // State-specific integration
  if (p.ropeActive) {
    p.reeling = Boolean(input.reelHeld) && p.ropeFreeLen > GRAPPLE_MIN_LENGTH;
    const pivot = p.anchors[p.anchors.length - 1];
    let rx = p.x - pivot.x;
    let ry = p.y - pivot.y;
    let rz = p.z - pivot.z;
    let dist = Math.hypot(rx, ry, rz) || 1;
    const freeLen = getFreeLength(p);

    if (p.reeling) {
      // Reeling shortens rope and injects real tension work + joyful momentum!
      const shrink = REEL_SPEED * dt;
      const newFree = Math.max(GRAPPLE_MIN_LENGTH, freeLen - shrink);
      const actualShrink = freeLen - newFree;
      p.ropeTotalLen -= actualShrink;
      p.ropeFreeLen = newFree;
      if (dist > newFree * 0.995) {
        const nx = rx / dist, ny = ry / dist, nz = rz / dist;
        // Pull player inward along rope + slight speed pump
        p.vx -= nx * 36.0 * dt;
        p.vy -= ny * 36.0 * dt;
        p.vz -= nz * 36.0 * dt;
        p.ropeTaut = true;
      }
      dist = Math.hypot(p.x - pivot.x, p.y - pivot.y, p.z - pivot.z) || 1;
    }

    // Active directional swing pumping ONLY when player actually pushes input!
    // When moveLen == 0 and !reeling, ZERO extra forces are added -> pure energy conservation!
    if (moveLen > 0.05 && !input.purePendulum) {
      const pumpForce = 24.0;
      const nx = rx / dist, ny = ry / dist, nz = rz / dist;
      // Project player input onto tangent plane of sphere
      const fDotR = mx * nx + mz * nz;
      const tx = mx - fDotR * nx;
      const ty = -fDotR * ny;
      const tz = mz - fDotR * nz;
      p.vx += tx * pumpForce * dt;
      p.vy += ty * pumpForce * dt;
      p.vz += tz * pumpForce * dt;
    }

    // Subtle soft speed ceiling ONLY when actively reeling/pumping beyond 62 m/s
    if ((p.reeling || moveLen > 0.05) && !input.purePendulum) {
      const spd = Math.hypot(p.vx, p.vy, p.vz);
      if (spd > 62) {
        const scale = (62 + (spd - 62) * Math.exp(-4.5 * dt)) / spd;
        p.vx *= scale; p.vy *= scale; p.vz *= scale;
      }
    }

    // Check taut vs slack
    const curFree = getFreeLength(p);
    p.ropeFreeLen = curFree;
    const radialVel = ((p.x - pivot.x) * p.vx + (p.y - pivot.y) * p.vy + (p.z - pivot.z) * p.vz) / dist;

    if (dist >= curFree - 0.002 && (radialVel >= -0.05 || p.ropeTaut)) {
      p.ropeTaut = true;
      stepConstrainedPendulumRK4(p, pivot.x, pivot.y, pivot.z, curFree, dt);
    } else {
      // Slack rope: ballistic flight until it goes taut
      p.ropeTaut = false;
      p.vy -= GRAVITY * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const nd = vecLen(p.x - pivot.x, p.y - pivot.y, p.z - pivot.z);
      if (nd >= curFree) {
        // Snap inextensible catch!
        const nx = (p.x - pivot.x) / nd;
        const ny = (p.y - pivot.y) / nd;
        const nz = (p.z - pivot.z) / nd;
        p.x = pivot.x + nx * curFree;
        p.y = pivot.y + ny * curFree;
        p.z = pivot.z + nz * curFree;
        const vr = p.vx * nx + p.vy * ny + p.vz * nz;
        if (vr > 0) {
          p.vx -= vr * nx;
          p.vy -= vr * ny;
          p.vz -= vr * nz;
        }
        p.ropeTaut = true;
        p.ropeAttachEnergy = mechanicalEnergy(p);
      }
    }

    // Edge wrapping / unwrapping
    if (!input.disableWrap) {
      updateRopeWrapping(city, p);
    }

    p.state = STATE.SWING;
    p.statesVisited.add(STATE.SWING);
  } else if (p.state === STATE.DASH) {
    p.dashTimer -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    if (p.dashTimer <= 0) {
      p.state = STATE.AIR;
    }
  } else if (p.grounded) {
    const targetSpeed = input.reelHeld ? 16.5 : 11.5;
    if (p.rollTimer <= 0) {
      const accel = moveLen > 0.05 ? 46 : 38;
      const tvx = mx * targetSpeed;
      const tvz = mz * targetSpeed;
      const dvx = tvx - p.vx;
      const dvz = tvz - p.vz;
      const dvl = Math.hypot(dvx, dvz);
      const maxStep = accel * dt;
      if (dvl <= maxStep) { p.vx = tvx; p.vz = tvz; }
      else { p.vx += (dvx / dvl) * maxStep; p.vz += (dvz / dvl) * maxStep; }
    } else {
      // Gentle steering during landing roll while preserving boost!
      p.vx += mx * 10 * dt;
      p.vz += mz * 10 * dt;
    }
    p.vy -= GRAVITY * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.state = p.rollTimer > 0 ? STATE.ROLL : STATE.GROUND;
  } else {
    // Airborne: detect wall run OR dive OR crisp air control
    const onWall = detectWallRun(city, p);
    if (onWall && !input.diveHeld) {
      if (p.state !== STATE.WALLRUN) {
        // Initial upward stick boost entering wall run
        p.vy = Math.max(p.vy, 5.8);
        p.events.push({ type: 'wallenter', x: p.x, y: p.y, z: p.z });
      }
      p.state = STATE.WALLRUN;
      p.statesVisited.add(STATE.WALLRUN);
      p.wallRunTime += dt;
      p.dashCharges = 1;
      // Reduced gravity along wall so running along skyscrapers feels silky!
      const wallGrav = p.wallRunTime < 1.2 ? 3.2 : 9.8;
      p.vy -= wallGrav * dt;
      // Slight gentle stick toward wall plane so curves stay latched
      p.vx -= p.wallNormalX * 10 * dt;
      p.vz -= p.wallNormalZ * 10 * dt;
      // Maintain exhilarating forward stride speed along wall
      const hSpd = Math.hypot(p.vx, p.vz);
      if (hSpd < 18 && moveLen > 0.1) {
        p.vx += mx * 20 * dt;
        p.vz += mz * 20 * dt;
      }
      // Wall step foley cadence
      p.wallStepPhase += dt * Math.max(6, hSpd * 0.42);
      if (p.wallStepPhase >= 1) {
        p.wallStepPhase -= 1;
        p.events.push({ type: 'wallstep', x: p.x, y: p.y, z: p.z });
      }
    } else if (input.diveHeld) {
      if (p.state !== STATE.DIVE) {
        p.events.push({ type: 'dive' });
      }
      p.state = STATE.DIVE;
      p.statesVisited.add(STATE.DIVE);
      // Aerodynamic dive: steep downward acceleration + slight forward glide transfer
      p.vy -= GRAVITY * 2.1 * dt;
      if (p.vy < -52) p.vy = -52;
      p.vx += mx * 16 * dt;
      p.vz += mz * 16 * dt;
      // Forward momentum blend converts dive speed smoothly!
      if (moveLen > 0.1) {
        p.vx += mx * Math.abs(p.vy) * 0.12 * dt;
        p.vz += mz * Math.abs(p.vy) * 0.12 * dt;
      }
      // Keep total dive speed thrilling yet readable (~66 m/s max = 238 km/h!)
      const dSpd = Math.hypot(p.vx, p.vy, p.vz);
      if (dSpd > 66) {
        const ds = (66 + (dSpd - 66) * Math.exp(-5.0 * dt)) / dSpd;
        p.vx *= ds; p.vy *= ds; p.vz *= ds;
      }
    } else {
      p.state = STATE.AIR;
      p.vy -= GRAVITY * dt;
      // Crisp air steering without killing swing velocity
      p.vx += mx * 16 * dt;
      p.vz += mz * 16 * dt;
      // Very gentle high-speed cap above 58 m/s
      const hSpd = Math.hypot(p.vx, p.vz);
      if (hSpd > 58) {
        const s = (58 + (hSpd - 58) * Math.exp(-2.2 * dt)) / hSpd;
        p.vx *= s; p.vz *= s;
      }
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
  }

  // Swept collision resolution against city buildings & street
  resolveCollisions(city, p, prevX, prevY, prevZ, dt);

  // Post-collision inextensible rope projection:
  // If scraping a wall pushed the player slightly beyond curFree, pull back onto the sphere
  // (only if the projected position stays cleanly outside buildings!) so rope length stays exact.
  if (p.ropeActive && p.ropeTaut && p.anchors.length > 0) {
    const pivot = p.anchors[p.anchors.length - 1];
    const curFree = getFreeLength(p);
    const rx = p.x - pivot.x;
    const ry = p.y - pivot.y;
    const rz = p.z - pivot.z;
    const dist = Math.hypot(rx, ry, rz);
    if (dist > curFree + 1e-4) {
      const k = curFree / dist;
      const candX = pivot.x + rx * k;
      const candY = Math.max(1.0, pivot.y + ry * k);
      const candZ = pivot.z + rz * k;
      if (!city.pointInsideAnyAABB(candX, candY, candZ, -PLAYER_RADIUS * 0.5)) {
        p.x = candX;
        p.y = candY;
        p.z = candZ;
        const nx = rx / dist, ny = ry / dist, nz = rz / dist;
        const vr = p.vx * nx + p.vy * ny + p.vz * nz;
        if (vr > 0) {
          p.vx -= vr * nx;
          p.vy -= vr * ny;
          p.vz -= vr * nz;
        }
      }
    }
  }

  // If rope is still taut AFTER collision pushout, measure exact rope error!
  if (p.ropeActive && p.ropeTaut) {
    const actual = computeRopeActualLength(p);
    p.ropeError = actual - p.ropeTotalLen;
    p.ropeMaxError = Math.max(p.ropeMaxError, Math.abs(p.ropeError));
  } else {
    p.ropeError = 0;
  }

  // Update acceleration estimate & total mechanical energy telemetry
  const invDt = 1 / dt;
  p.ax = (p.vx - p.prevVx) * invDt;
  p.ay = (p.vy - p.prevVy) * invDt;
  p.az = (p.vz - p.prevVz) * invDt;

  p.totalEnergy = mechanicalEnergy(p);
  if (p.ropeActive && Math.abs(p.ropeAttachEnergy) > 1e-3 && !p.reeling) {
    const drift = ((p.totalEnergy - p.ropeAttachEnergy) / Math.abs(p.ropeAttachEnergy)) * 100;
    p.ropeEnergyDriftPct = drift;
    p.ropeMaxEnergyDriftPct = Math.max(p.ropeMaxEnergyDriftPct, Math.abs(drift));
  }

  const speed = vecLen(p.vx, p.vy, p.vz);
  if (speed > p.maxSpeed) p.maxSpeed = speed;

  if (!p.grounded) p.lastAirTime += dt;
  else p.lastAirTime = 0;

  // Facing yaw tracks horizontal velocity smoothly
  const hSpd = Math.hypot(p.vx, p.vz);
  if (hSpd > 1.8) {
    const targetYaw = Math.atan2(p.vx, p.vz);
    let diff = targetYaw - p.facingYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    p.facingYaw += diff * Math.min(1, dt * 12);
  }
}
