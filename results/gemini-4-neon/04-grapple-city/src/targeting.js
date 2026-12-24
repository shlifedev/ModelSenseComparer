// Building-only grapple targeting with seamless, invisible physics-aware aim assist.
// Hard invariant: every returned anchor lies strictly on a real building face or edge
// with verified line-of-sight. Never attaches to empty air.

import { PHYSICS } from './config.js';

const _candBuf = [];

/**
 * Clamp a point strictly onto the nearest face of building AABB `b`.
 */
function snapToBuildingSurface(x, y, z, b) {
  const cx = Math.max(b.minX, Math.min(b.maxX, x));
  const cy = Math.max(b.minY, Math.min(b.maxY, y));
  const cz = Math.max(b.minZ, Math.min(b.maxZ, z));

  const dMinX = Math.abs(cx - b.minX);
  const dMaxX = Math.abs(b.maxX - cx);
  const dMinY = Math.abs(cy - b.minY);
  const dMaxY = Math.abs(b.maxY - cy);
  const dMinZ = Math.abs(cz - b.minZ);
  const dMaxZ = Math.abs(b.maxZ - cz);

  const minD = Math.min(dMinX, dMaxX, dMinY, dMaxY, dMinZ, dMaxZ);
  let nx = 0, ny = 0, nz = 0;
  let sx = cx, sy = cy, sz = cz;

  if (minD === dMinX) { sx = b.minX; nx = -1; }
  else if (minD === dMaxX) { sx = b.maxX; nx = 1; }
  else if (minD === dMaxY) { sy = b.maxY; ny = 1; }
  else if (minD === dMinY) { sy = b.minY; ny = -1; }
  else if (minD === dMinZ) { sz = b.minZ; nz = -1; }
  else { sz = b.maxZ; nz = 1; }

  return { x: sx, y: sy, z: sz, nx, ny, nz };
}

/**
 * Verify line-of-sight from origin to candidate (tx, ty, tz) on building `targetB`.
 * If another building blocks it, returns the closer hit point (which is ALSO strictly on a building!).
 */
function resolveSurfaceCandidate(city, ox, oy, oz, tx, ty, tz, targetB) {
  const snapped = snapToBuildingSurface(tx, ty, tz, targetB);
  const dx = snapped.x - ox;
  const dy = snapped.y - oy;
  const dz = snapped.z - oz;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < PHYSICS.GRAPPLE_MIN_RANGE || dist > PHYSICS.GRAPPLE_MAX_RANGE) return null;

  const invD = 1 / dist;
  const rdx = dx * invD;
  const rdy = dy * invD;
  const rdz = dz * invD;

  // Raycast along line-of-sight up to dist - 0.05 to detect any occluding building
  const hit = city.raycast(ox, oy, oz, rdx, rdy, rdz, dist - 0.05, -1, 0.25);
  if (hit) {
    if (hit.dist < PHYSICS.GRAPPLE_MIN_RANGE || hit.y < 2.2) return null;
    // Use exact snapped hit on the closer occluding building
    const closerSnap = snapToBuildingSurface(hit.x, hit.y, hit.z, hit.building);
    return {
      x: closerSnap.x,
      y: closerSnap.y,
      z: closerSnap.z,
      nx: hit.nx,
      ny: hit.ny,
      nz: hit.nz,
      dist: hit.dist,
      buildingId: hit.building.id,
      building: hit.building,
      direct: false,
    };
  }

  if (snapped.y < 2.2) return null;
  return {
    x: snapped.x,
    y: snapped.y,
    z: snapped.z,
    nx: snapped.nx,
    ny: snapped.ny,
    nz: snapped.nz,
    dist,
    buildingId: targetB.id,
    building: targetB,
    direct: false,
  };
}

/**
 * Score a verified building-surface grapple point based on aim alignment, velocity,
 * directional input, pendulum swing quality, and ground clearance.
 */
function scoreCandidate(cand, ox, oy, oz, vx, vy, vz, aimX, aimY, aimZ, wishX, wishZ, hasWish, preferHigh) {
  const dx = cand.x - ox;
  const dy = cand.y - oy;
  const dz = cand.z - oz;
  const dist = cand.dist;
  const invD = 1 / dist;
  const ux = dx * invD;
  const uy = dy * invD;
  const uz = dz * invD;

  // 1. Camera aim alignment (must stay generally within player's view)
  const aimDot = ux * aimX + uy * aimY + uz * aimZ;
  if (aimDot < 0.25) return -1e9;

  // 2. Travel direction / input alignment
  const hSpeed = Math.hypot(vx, vz);
  let fwdX = aimX;
  let fwdZ = aimZ;
  const aimHLen = Math.hypot(aimX, aimZ);
  if (aimHLen > 1e-4) {
    fwdX /= aimHLen;
    fwdZ /= aimHLen;
  }
  if (hSpeed > 5.0) {
    const invH = 1 / hSpeed;
    // Blend velocity direction with camera forward so turns feel crisp
    fwdX = fwdX * 0.55 + vx * invH * 0.45;
    fwdZ = fwdZ * 0.55 + vz * invH * 0.45;
  }
  if (hasWish) {
    fwdX = fwdX * 0.55 + wishX * 0.45;
    fwdZ = fwdZ * 0.55 + wishZ * 0.45;
  }
  const fLen = Math.hypot(fwdX, fwdZ);
  if (fLen > 1e-4) {
    fwdX /= fLen;
    fwdZ /= fLen;
  }

  const hDist = Math.hypot(dx, dz);
  const hDirDot = hDist > 0.5 ? (dx * fwdX + dz * fwdZ) / hDist : 0.5;

  // 3. Ideal elevation angle for a gratifying pendulum arc (22 deg - 58 deg above horizontal)
  const idealUy = preferHigh ? 0.62 : 0.46;
  const elevScore = 1.0 - Math.min(1.5, Math.abs(uy - idealUy) * 1.9);

  // Strongly dislike anchoring below the player unless truly desperate
  const belowPenalty = dy < 2.0 ? -4.5 - (2.0 - dy) * 0.25 : 0;

  // 4. Ideal rope length (26m - 82m gives sweeping arcs without feeling sluggish or tiny)
  const idealDist = preferHigh ? 58 : 48;
  const distScore = 1.0 - Math.min(1.4, Math.abs(dist - idealDist) / 68);

  // 5. Ground clearance at bottom of pendulum arc! (Prevents accidental asphalt slams)
  const lowestY = cand.y - dist;
  let clearanceScore = 0;
  if (lowestY >= 6.0) {
    clearanceScore = 1.4;
  } else if (lowestY >= 1.5) {
    clearanceScore = 0.6;
  } else {
    // Penalize arcs that would dip deep underground unless player is already very low & needs lift
    clearanceScore = -1.6 + Math.max(-2.5, lowestY * 0.08);
  }

  // 6. Forward-swing velocity conversion: reward anchors ahead of current motion
  const forwardScore = hDirDot * 1.85;

  // 7. Prefer slight lateral offset for dramatic sweeping canyon arcs instead of slamming straight into the wall
  const cross = Math.abs(dx * fwdZ - dz * fwdX) / Math.max(1, hDist);
  const lateralSweetSpot = 1.0 - Math.abs(cross - 0.34) * 1.1;

  // 8. Bonus for exact crosshair hit (gives skilled players surgical precision!)
  const directBonus = cand.direct ? 1.35 : 0;

  // 9. Slight preference for higher anchor altitude when falling fast
  const fallRescueBonus = (vy < -10 && dy > 16) ? Math.min(2.0, dy * 0.04) : 0;

  return (
    aimDot * 3.8 +
    elevScore * 2.3 +
    distScore * 1.45 +
    clearanceScore * 1.7 +
    forwardScore +
    lateralSweetSpot * 0.65 +
    directBonus +
    belowPenalty +
    fallRescueBonus
  );
}

/**
 * Find the best valid grapple target strictly on an actual building face or corner.
 * Returns null if no building is within valid range/cone (e.g., aiming at empty sky).
 */
export function findBestGrappleTarget(
  city,
  ox, oy, oz,
  vx, vy, vz,
  aimX, aimY, aimZ,
  wishX = 0, wishZ = 0,
  options = {}
) {
  const maxRange = options.maxRange ?? PHYSICS.GRAPPLE_MAX_RANGE;
  const preferHigh = options.preferHigh ?? (oy < 26 || vy < -14);
  const strictAim = options.strictAim ?? false;

  // Normalize aim direction
  const aimLen = Math.hypot(aimX, aimY, aimZ);
  if (aimLen < 1e-6) return null;
  aimX /= aimLen;
  aimY /= aimLen;
  aimZ /= aimLen;

  // If aiming steeply straight up at open sky (and direct ray hits nothing), never snap to a far-off low building
  const directHit = city.raycast(ox, oy, oz, aimX, aimY, aimZ, maxRange, -1, PHYSICS.GRAPPLE_MIN_RANGE);
  if (aimY > 0.88 && !directHit) {
    return null;
  }

  const hasWish = Math.hypot(wishX, wishZ) > 0.15;
  let best = null;
  let bestScore = -1e8;

  // 1. Evaluate direct crosshair ray hit first
  if (directHit && directHit.y >= 2.2) {
    const snapped = snapToBuildingSurface(directHit.x, directHit.y, directHit.z, directHit.building);
    const cand = {
      x: snapped.x,
      y: snapped.y,
      z: snapped.z,
      nx: directHit.nx,
      ny: directHit.ny,
      nz: directHit.nz,
      dist: directHit.dist,
      buildingId: directHit.building.id,
      building: directHit.building,
      direct: true,
    };
    const score = scoreCandidate(cand, ox, oy, oz, vx, vy, vz, aimX, aimY, aimZ, wishX, wishZ, hasWish, preferHigh);
    if (score > bestScore) {
      bestScore = score;
      best = cand;
    }
    if (strictAim) return cand;
  }

  // 2. Invisible aim-assist: evaluate nearby buildings in forward search box
  const searchAhead = maxRange * 0.52;
  const searchRadius = maxRange * 0.65;
  const scx = ox + aimX * searchAhead;
  const scz = oz + aimZ * searchAhead;

  const buildings = city.queryXZ(
    scx - searchRadius, scx + searchRadius,
    scz - searchRadius, scz + searchRadius,
    _candBuf
  );

  // Target elevation for natural high-arc corner grapples
  const idealAnchorY = oy + 24 + Math.min(28, Math.max(0, -vy) * 0.7);

  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    // Quick vertical reject: building top must be reachable and reasonably elevated
    if (b.maxY < Math.max(6, oy - 12)) continue;

    // Quick coarse cone check toward building center-top
    const bdx = b.cx - ox;
    const bdy = Math.min(b.maxY, Math.max(b.minY, idealAnchorY)) - oy;
    const bdz = b.cz - oz;
    const bDist = Math.hypot(bdx, bdy, bdz);
    if (bDist > maxRange + Math.max(b.w, b.d)) continue;
    if (bDist > 1e-3 && (bdx * aimX + bdy * aimY + bdz * aimZ) / bDist < 0.05) continue;

    // Pick closest corner & nearest face point on building B at ideal height and roof height
    const clampedX = Math.max(b.minX, Math.min(b.maxX, ox + aimX * Math.min(bDist, 65)));
    const clampedZ = Math.max(b.minZ, Math.min(b.maxZ, oz + aimZ * Math.min(bDist, 65)));
    const faceY = Math.max(b.minY + 1.0, Math.min(b.maxY, idealAnchorY));

    // Closest vertical corner to player/aim ray
    const nearCornerX = Math.abs(ox - b.minX) < Math.abs(ox - b.maxX) ? b.minX : b.maxX;
    const nearCornerZ = Math.abs(oz - b.minZ) < Math.abs(oz - b.maxZ) ? b.minZ : b.maxZ;
    // Leading corner along forward travel (great for crisp corner swings!)
    const farCornerX = aimX >= 0 ? b.maxX : b.minX;
    const farCornerZ = aimZ >= 0 ? b.maxZ : b.minZ;

    const testPoints = [
      // Nearest face at ideal swing height
      [clampedX, faceY, clampedZ],
      // Roof edge at nearest face
      [clampedX, b.maxY, clampedZ],
      // Nearest vertical corner at ideal height
      [nearCornerX, faceY, nearCornerZ],
      // Nearest roof corner
      [nearCornerX, b.maxY, nearCornerZ],
      // Leading corner at ideal height
      [farCornerX, faceY, nearCornerZ],
      [nearCornerX, faceY, farCornerZ],
    ];

    for (let k = 0; k < testPoints.length; k++) {
      const pt = testPoints[k];
      const cand = resolveSurfaceCandidate(city, ox, oy, oz, pt[0], pt[1], pt[2], b);
      if (!cand) continue;
      // Strict surface guard
      if (!city.isPointOnBuildingSurface(cand.x, cand.y, cand.z, cand.buildingId, 0.02)) continue;

      const score = scoreCandidate(cand, ox, oy, oz, vx, vy, vz, aimX, aimY, aimZ, wishX, wishZ, hasWish, preferHigh);
      if (score > bestScore) {
        bestScore = score;
        best = cand;
      }
    }
  }

  // Only accept candidate if score meets a reasonable quality bar
  if (best && bestScore > -1.0) {
    // Final airtight surface verification
    if (!city.isPointOnBuildingSurface(best.x, best.y, best.z, best.buildingId, 0.02)) {
      return null;
    }
    return best;
  }

  return null;
}
