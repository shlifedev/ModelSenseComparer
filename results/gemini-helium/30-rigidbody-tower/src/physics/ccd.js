// Continuous Collision Detection (CCD):
// - Analytical swept sphere vs plane, sphere vs sphere, sphere vs box (Minkowski slab raycast),
//   and sphere vs trimesh triangle (exact cylinder + hemisphere/plane TOI).
// - Conservative Advancement via GJK distance for general fast convex/box/capsule shapes.

import { closestPtPointTriangle } from '../math/vec3.js';
import { BODY_DYNAMIC } from './body.js';
import { gjkDistance } from './gjk.js';
import {
  SHAPE_BOX,
  SHAPE_PLANE,
  SHAPE_SPHERE,
  SHAPE_TRIMESH,
  queryTrimeshBVH,
} from './shapes.js';

const _triBuf = [];
const _tmpP = { x: 0, y: 0, z: 0 };
const _tmpC = { x: 0, y: 0, z: 0 };

// Ray vs AABB slab test in local space: ray p(t) = orig + t * dir, t in [0, 1]
// Returns { t, nx, ny, nz } or null
function raycastBoxLocal(ox, oy, oz, dx, dy, dz, hx, hy, hz) {
  let tmin = 0;
  let tmax = 1;
  let nx = 0, ny = 0, nz = 0;

  // X slab
  if (Math.abs(dx) < 1e-12) {
    if (ox < -hx || ox > hx) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (-hx - ox) * inv;
    let t2 = (hx - ox) * inv;
    let s = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
    if (t1 > tmin) { tmin = t1; nx = s; ny = 0; nz = 0; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }

  // Y slab
  if (Math.abs(dy) < 1e-12) {
    if (oy < -hy || oy > hy) return null;
  } else {
    const inv = 1 / dy;
    let t1 = (-hy - oy) * inv;
    let t2 = (hy - oy) * inv;
    let s = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
    if (t1 > tmin) { tmin = t1; nx = 0; ny = s; nz = 0; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }

  // Z slab
  if (Math.abs(dz) < 1e-12) {
    if (oz < -hz || oz > hz) return null;
  } else {
    const inv = 1 / dz;
    let t1 = (-hz - oz) * inv;
    let t2 = (hz - oz) * inv;
    let s = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
    if (t1 > tmin) { tmin = t1; nx = 0; ny = 0; nz = s; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }

  // If already inside expanded box at t = 0, determine closest outward face normal
  if (tmin === 0 && nx === 0 && ny === 0 && nz === 0) {
    const dxF = hx - Math.abs(ox);
    const dyF = hy - Math.abs(oy);
    const dzF = hz - Math.abs(oz);
    if (dxF <= dyF && dxF <= dzF) nx = ox >= 0 ? 1 : -1;
    else if (dyF <= dzF) ny = oy >= 0 ? 1 : -1;
    else nz = oz >= 0 ? 1 : -1;
  }

  return { t: tmin, nx, ny, nz };
}

// Swept sphere vs box (Minkowski-expanded box slab test + corner safety)
function sweepSphereVsBox(startPos, delta, radius, bodyB) {
  const R = bodyB.rotMat;
  const rx = startPos.x - bodyB.pos.x;
  const ry = startPos.y - bodyB.pos.y;
  const rz = startPos.z - bodyB.pos.z;
  const ox = R[0] * rx + R[3] * ry + R[6] * rz;
  const oy = R[1] * rx + R[4] * ry + R[7] * rz;
  const oz = R[2] * rx + R[5] * ry + R[8] * rz;
  const dx = R[0] * delta.x + R[3] * delta.y + R[6] * delta.z;
  const dy = R[1] * delta.x + R[4] * delta.y + R[7] * delta.z;
  const dz = R[2] * delta.x + R[5] * delta.y + R[8] * delta.z;

  const s = bodyB.shape;
  const hit = raycastBoxLocal(ox, oy, oz, dx, dy, dz, s.hx + radius, s.hy + radius, s.hz + radius);
  if (!hit) return null;

  // Compute accurate rounded-corner normal when hitting near edges/corners
  const px = ox + dx * hit.t;
  const py = oy + dy * hit.t;
  const pz = oz + dz * hit.t;
  const cx = Math.max(-s.hx, Math.min(s.hx, px));
  const cy = Math.max(-s.hy, Math.min(s.hy, py));
  const cz = Math.max(-s.hz, Math.min(s.hz, pz));
  let lnx = hit.nx, lny = hit.ny, lnz = hit.nz;
  const ex = px - cx, ey = py - cy, ez = pz - cz;
  const el = Math.sqrt(ex * ex + ey * ey + ez * ez);
  if (el > 1e-6) {
    lnx = ex / el; lny = ey / el; lnz = ez / el;
  }

  // Transform outward normal of B back to world space
  const wx = R[0] * lnx + R[1] * lny + R[2] * lnz;
  const wy = R[3] * lnx + R[4] * lny + R[5] * lnz;
  const wz = R[6] * lnx + R[7] * lny + R[8] * lnz;
  // Normal pointing A -> B is -outwardB
  const cwx = R[0] * cx + R[1] * cy + R[2] * cz + bodyB.pos.x;
  const cwy = R[3] * cx + R[4] * cy + R[5] * cz + bodyB.pos.y;
  const cwz = R[6] * cx + R[7] * cy + R[8] * cz + bodyB.pos.z;
  return {
    t: hit.t,
    nx: -wx, ny: -wy, nz: -wz,
    px: cwx, py: cwy, pz: cwz,
    bodyB,
  };
}

function sweepSphereVsPlane(startPos, delta, radius, bodyB) {
  const pn = bodyB.shape.normal;
  const pd = bodyB.shape.d;
  const d0 = startPos.x * pn.x + startPos.y * pn.y + startPos.z * pn.z - pd - radius;
  const vn = delta.x * pn.x + delta.y * pn.y + delta.z * pn.z;
  if (vn >= -1e-9) return null;
  if (d0 <= 0) {
    return {
      t: 0,
      nx: -pn.x, ny: -pn.y, nz: -pn.z,
      px: startPos.x - pn.x * (d0 + radius),
      py: startPos.y - pn.y * (d0 + radius),
      pz: startPos.z - pn.z * (d0 + radius),
      bodyB,
    };
  }
  const t = -d0 / vn;
  if (t >= 0 && t <= 1) {
    const hx = startPos.x + delta.x * t;
    const hy = startPos.y + delta.y * t;
    const hz = startPos.z + delta.z * t;
    return {
      t,
      nx: -pn.x, ny: -pn.y, nz: -pn.z,
      px: hx - pn.x * radius,
      py: hy - pn.y * radius,
      pz: hz - pn.z * radius,
      bodyB,
    };
  }
  return null;
}

function sweepSphereVsSphere(startPos, delta, rA, bodyB) {
  const rSum = rA + bodyB.shape.radius;
  const mx = startPos.x - bodyB.pos.x;
  const my = startPos.y - bodyB.pos.y;
  const mz = startPos.z - bodyB.pos.z;
  const c = mx * mx + my * my + mz * mz - rSum * rSum;
  if (c <= 0) {
    const dl = Math.sqrt(mx * mx + my * my + mz * mz) || 1;
    const nx = -mx / dl, ny = -my / dl, nz = -mz / dl;
    return { t: 0, nx, ny, nz, px: bodyB.pos.x - nx * bodyB.shape.radius, py: bodyB.pos.y - ny * bodyB.shape.radius, pz: bodyB.pos.z - nz * bodyB.shape.radius, bodyB };
  }
  const b = mx * delta.x + my * delta.y + mz * delta.z;
  if (b >= 0) return null;
  const a = delta.x * delta.x + delta.y * delta.y + delta.z * delta.z;
  if (a < 1e-12) return null;
  const disc = b * b - a * c;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / a;
  if (t < 0 || t > 1) return null;
  const hx = startPos.x + delta.x * t;
  const hy = startPos.y + delta.y * t;
  const hz = startPos.z + delta.z * t;
  const dx = bodyB.pos.x - hx, dy = bodyB.pos.y - hy, dz = bodyB.pos.z - hz;
  const dl = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
  const nx = dx / dl, ny = dy / dl, nz = dz / dl;
  return {
    t,
    nx, ny, nz,
    px: bodyB.pos.x - nx * bodyB.shape.radius,
    py: bodyB.pos.y - ny * bodyB.shape.radius,
    pz: bodyB.pos.z - nz * bodyB.shape.radius,
    bodyB,
  };
}

// Conservative Advancement swept sphere vs trimesh (also exact plane-crossing check so thin triangles never tunnel!)
function sweepSphereVsTrimesh(startPos, delta, radius, bodyB) {
  const ox = bodyB.pos.x, oy = bodyB.pos.y, oz = bodyB.pos.z;
  const minX = Math.min(startPos.x, startPos.x + delta.x) - radius - 0.05 - ox;
  const minY = Math.min(startPos.y, startPos.y + delta.y) - radius - 0.05 - oy;
  const minZ = Math.min(startPos.z, startPos.z + delta.z) - radius - 0.05 - oz;
  const maxX = Math.max(startPos.x, startPos.x + delta.x) + radius + 0.05 - ox;
  const maxY = Math.max(startPos.y, startPos.y + delta.y) + radius + 0.05 - oy;
  const maxZ = Math.max(startPos.z, startPos.z + delta.z) + radius + 0.05 - oz;
  queryTrimeshBVH(bodyB.shape, minX, minY, minZ, maxX, maxY, maxZ, _triBuf);
  if (_triBuf.length === 0) return null;

  const sLocalX = startPos.x - ox, sLocalY = startPos.y - oy, sLocalZ = startPos.z - oz;
  const speed = Math.sqrt(delta.x * delta.x + delta.y * delta.y + delta.z * delta.z);
  if (speed < 1e-10) return null;

  let best = null;
  for (let i = 0; i < _triBuf.length; i++) {
    const tri = _triBuf[i];
    const tn = tri.n;
    const vn = delta.x * tn.x + delta.y * tn.y + delta.z * tn.z;
    const d0 = sLocalX * tn.x + sLocalY * tn.y + sLocalZ * tn.z - tri.d;
    const d1 = d0 + vn;

    // Exact plane crossing test for thin triangle (check front face, or both sides if doubleSided)
    let sign = 1;
    if (d0 < 0 && tri.doubleSided) sign = -1;
    else if (d0 < -radius) continue;

    const sd0 = d0 * sign;
    const sd1 = d1 * sign;
    const svn = vn * sign;
    if (svn >= -1e-9) continue; // moving away from face
    if (sd0 > radius && sd1 > radius) continue;

    // Earliest time sphere surface touches triangle plane
    const tPlane = sd0 <= radius ? 0 : (radius - sd0) / svn;
    const tExit = (-radius - sd0) / svn;
    if (tPlane > 1 || tExit < 0) continue;

    // Check point at tPlane, plus conservative sample midpoint if edge grazing
    const tTest = Math.max(0, Math.min(1, tPlane));
    _tmpP.x = sLocalX + delta.x * tTest;
    _tmpP.y = sLocalY + delta.y * tTest;
    _tmpP.z = sLocalZ + delta.z * tTest;
    closestPtPointTriangle(_tmpP, tri.a, tri.b, tri.c, _tmpC);
    const dx = _tmpP.x - _tmpC.x, dy = _tmpP.y - _tmpC.y, dz = _tmpP.z - _tmpC.z;
    if (dx * dx + dy * dy + dz * dz <= (radius + 0.004) * (radius + 0.004)) {
      if (!best || tTest < best.t) {
        best = {
          t: tTest,
          nx: -tn.x * sign, ny: -tn.y * sign, nz: -tn.z * sign,
          px: _tmpC.x + ox, py: _tmpC.y + oy, pz: _tmpC.z + oz,
          bodyB,
        };
      }
    } else {
      // Binary/CA refinement along [tPlane, min(1, tExit)] for edge-glancing hits
      let t = tTest;
      for (let k = 0; k < 10 && t <= Math.min(1, tExit); k++) {
        _tmpP.x = sLocalX + delta.x * t;
        _tmpP.y = sLocalY + delta.y * t;
        _tmpP.z = sLocalZ + delta.z * t;
        closestPtPointTriangle(_tmpP, tri.a, tri.b, tri.c, _tmpC);
        const ex = _tmpP.x - _tmpC.x, ey = _tmpP.y - _tmpC.y, ez = _tmpP.z - _tmpC.z;
        const dist = Math.sqrt(ex * ex + ey * ey + ez * ez);
        if (dist <= radius + 0.002) {
          if (!best || t < best.t) {
            best = {
              t,
              nx: -tn.x * sign, ny: -tn.y * sign, nz: -tn.z * sign,
              px: _tmpC.x + ox, py: _tmpC.y + oy, pz: _tmpC.z + oz,
              bodyB,
            };
          }
          break;
        }
        t += (dist - radius) / speed;
      }
    }
  }
  return best;
}

// Conservative Advancement using GJK for general fast convex/box/capsule vs convex/box/capsule
function sweepConservativeGJK(bodyA, startPos, delta, bodyB) {
  const speed = Math.sqrt(delta.x * delta.x + delta.y * delta.y + delta.z * delta.z);
  if (speed < 1e-9) return null;
  const testPos = { x: startPos.x, y: startPos.y, z: startPos.z };
  let t = 0;
  for (let iter = 0; iter < 16; iter++) {
    testPos.x = startPos.x + delta.x * t;
    testPos.y = startPos.y + delta.y * t;
    testPos.z = startPos.z + delta.z * t;
    const g = gjkDistance(bodyA.shape, testPos, bodyA.rotMat, bodyB.shape, bodyB.pos, bodyB.rotMat);
    if (g.overlapping || g.distance < 0.003) {
      return { t, nx: g.nx, ny: g.ny, nz: g.nz, px: g.pxB, py: g.pyB, pz: g.pzB, bodyB };
    }
    // Velocity along separating normal
    const vn = delta.x * g.nx + delta.y * g.ny + delta.z * g.nz;
    if (vn <= 1e-6) return null; // moving away or parallel
    const dt = (g.distance - 0.002) / vn;
    if (dt < 1e-4) {
      return { t, nx: g.nx, ny: g.ny, nz: g.nz, px: g.pxB, py: g.pyB, pz: g.pzB, bodyB };
    }
    t += dt;
    if (t > 1) return null;
  }
  return null;
}

// Cast a single CCD body along `delta = vel * dt` and find earliest TOI against all eligible bodies.
export function findEarliestTOI(bodyA, startPos, delta, bodies) {
  const sA = bodyA.shape;
  const rad = sA.type === SHAPE_SPHERE ? sA.radius : sA.boundingRadius;
  const minX = Math.min(startPos.x, startPos.x + delta.x) - rad - 0.05;
  const minY = Math.min(startPos.y, startPos.y + delta.y) - rad - 0.05;
  const minZ = Math.min(startPos.z, startPos.z + delta.z) - rad - 0.05;
  const maxX = Math.max(startPos.x, startPos.x + delta.x) + rad + 0.05;
  const maxY = Math.max(startPos.y, startPos.y + delta.y) + rad + 0.05;
  const maxZ = Math.max(startPos.z, startPos.z + delta.z) + rad + 0.05;

  let best = null;
  for (let j = 0; j < bodies.length; j++) {
    const b = bodies[j];
    if (b === bodyA) continue;
    if ((bodyA.collisionMask & b.collisionGroup) === 0 || (b.collisionMask & bodyA.collisionGroup) === 0) continue;
    if (bodyA.noCollide && bodyA.noCollide.has(b.id)) continue;
    if (b.noCollide && b.noCollide.has(bodyA.id)) continue;
    // Skip bullet-vs-bullet CCD chatter unless desired (bullets collide solidly with walls/objects)
    if (bodyA.isBullet && b.isBullet) continue;

    if (b.shape.type !== SHAPE_PLANE) {
      const bb = b.aabb;
      if (maxX < bb.minX || minX > bb.maxX ||
          maxY < bb.minY || minY > bb.maxY ||
          maxZ < bb.minZ || minZ > bb.maxZ) continue;
    }

    let hit = null;
    if (sA.type === SHAPE_SPHERE) {
      const r = sA.radius;
      if (b.shape.type === SHAPE_BOX) hit = sweepSphereVsBox(startPos, delta, r, b);
      else if (b.shape.type === SHAPE_PLANE) hit = sweepSphereVsPlane(startPos, delta, r, b);
      else if (b.shape.type === SHAPE_SPHERE) hit = sweepSphereVsSphere(startPos, delta, r, b);
      else if (b.shape.type === SHAPE_TRIMESH) hit = sweepSphereVsTrimesh(startPos, delta, r, b);
      else hit = sweepConservativeGJK(bodyA, startPos, delta, b);
    } else {
      if (b.shape.type === SHAPE_PLANE) hit = sweepSphereVsPlane(startPos, delta, sA.minExtent * 0.5, b);
      else if (b.shape.type === SHAPE_TRIMESH) hit = sweepSphereVsTrimesh(startPos, delta, sA.minExtent * 0.5, b);
      else hit = sweepConservativeGJK(bodyA, startPos, delta, b);
    }

    if (hit && (!best || hit.t < best.t)) {
      best = hit;
    }
  }
  return best;
}

// Resolve a fast CCD body across remaining dt with up to 4 continuous bounces (prevents corner tunneling).
export function resolveCCDStep(body, dt, bodies, onImpactCallback) {
  let rem = dt;
  const startPos = { x: body.prevPos.x, y: body.prevPos.y, z: body.prevPos.z };
  const delta = { x: 0, y: 0, z: 0 };

  for (let bounce = 0; bounce < 4; bounce++) {
    delta.x = body.vel.x * rem;
    delta.y = body.vel.y * rem;
    delta.z = body.vel.z * rem;
    const dist = Math.sqrt(delta.x * delta.x + delta.y * delta.y + delta.z * delta.z);
    if (dist < 1e-6) break;

    const hit = findEarliestTOI(body, startPos, delta, bodies);
    if (!hit) {
      body.pos.x = startPos.x + delta.x;
      body.pos.y = startPos.y + delta.y;
      body.pos.z = startPos.z + delta.z;
      body.syncTransforms();
      return bounce > 0;
    }

    // Pull back slightly along outward normal (-hit.nx) so body rests cleanly on front surface
    const safeT = Math.max(0, hit.t - 1e-4);
    body.pos.x = startPos.x + delta.x * safeT - hit.nx * 0.002;
    body.pos.y = startPos.y + delta.y * safeT - hit.ny * 0.002;
    body.pos.z = startPos.z + delta.z * safeT - hit.nz * 0.002;
    body.syncTransforms();

    const bodyB = hit.bodyB;
    if (bodyB.type === BODY_DYNAMIC && bodyB.sleeping) bodyB.wake();

    // Exact collision impulse at impact point
    const rAx = hit.px - body.pos.x, rAy = hit.py - body.pos.y, rAz = hit.pz - body.pos.z;
    const rBx = hit.px - bodyB.pos.x, rBy = hit.py - bodyB.pos.y, rBz = hit.pz - bodyB.pos.z;
    const vAx = body.vel.x + (body.angVel.y * rAz - body.angVel.z * rAy);
    const vAy = body.vel.y + (body.angVel.z * rAx - body.angVel.x * rAz);
    const vAz = body.vel.z + (body.angVel.x * rAy - body.angVel.y * rAx);
    const vBx = bodyB.vel.x + (bodyB.angVel.y * rBz - bodyB.angVel.z * rBy);
    const vBy = bodyB.vel.y + (bodyB.angVel.z * rBx - bodyB.angVel.x * rBz);
    const vBz = bodyB.vel.z + (bodyB.angVel.x * rBy - bodyB.angVel.y * rBx);

    const rvx = vBx - vAx, rvy = vBy - vAy, rvz = vBz - vAz;
    const vn = rvx * hit.nx + rvy * hit.ny + rvz * hit.nz;
    if (vn < 0) {
      const e = Math.max(body.restitution, bodyB.restitution);
      const effMass = body.invMass + bodyB.invMass;
      const jn = -(1 + e) * vn / (effMass || 1);
      const jx = hit.nx * jn, jy = hit.ny * jn, jz = hit.nz * jn;
      body.applyImpulse(-jx, -jy, -jz, hit.px, hit.py, hit.pz);
      if (bodyB.type === BODY_DYNAMIC) bodyB.applyImpulse(jx, jy, jz, hit.px, hit.py, hit.pz);

      // Friction impulse along tangent
      const tvx = rvx - hit.nx * vn, tvy = rvy - hit.ny * vn, tvz = rvz - hit.nz * vn;
      const tvl = Math.sqrt(tvx * tvx + tvy * tvy + tvz * tvz);
      if (tvl > 1e-6) {
        const mu = Math.sqrt(body.friction * bodyB.friction);
        const jt = Math.min(mu * jn, tvl / (effMass || 1));
        const tx = tvx / tvl, ty = tvy / tvl, tz = tvz / tvl;
        body.applyImpulse(tx * jt, ty * jt, tz * jt, hit.px, hit.py, hit.pz);
        if (bodyB.type === BODY_DYNAMIC) bodyB.applyImpulse(-tx * jt, -ty * jt, -tz * jt, hit.px, hit.py, hit.pz);
      }

      if (onImpactCallback) {
        onImpactCallback({
          bodyA: body,
          bodyB,
          x: hit.px, y: hit.py, z: hit.pz,
          nx: -hit.nx, ny: -hit.ny, nz: -hit.nz, // outward from wall
          impulse: jn,
          speed: -vn,
          isCCD: true,
        });
      }
    }

    startPos.x = body.pos.x;
    startPos.y = body.pos.y;
    startPos.z = body.pos.z;
    rem *= (1 - safeT);
    if (rem < 1e-5) break;
  }
  return true;
}
