// Exact narrowphase collision detection for all 5 shape types:
// Sphere, Box, Capsule, Convex Polyhedron, Static Triangle Mesh (BVH), and Plane.
// Convention: contact normal (nx, ny, nz) ALWAYS points from body A toward body B.
// Uses preallocated scratch buffers for zero-allocation hot-path performance.

import { closestPtPointSegment, closestPtPointTriangle, closestPtSegmentSegment } from '../math/vec3.js';
import {
  SHAPE_BOX,
  SHAPE_CAPSULE,
  SHAPE_CONVEX,
  SHAPE_PLANE,
  SHAPE_SPHERE,
  SHAPE_TRIMESH,
  queryTrimeshBVH,
} from './shapes.js';

const MAX_CANDIDATES = 64;

function makeCandidate() {
  return { id: 0, pxA: 0, pyA: 0, pzA: 0, pxB: 0, pyB: 0, pzB: 0, depth: 0 };
}

const _cands = Array.from({ length: MAX_CANDIDATES }, makeCandidate);
const _swapCands = Array.from({ length: MAX_CANDIDATES }, makeCandidate);
const _triBuf = [];
const _vA = { x: 0, y: 0, z: 0 };
const _vB = { x: 0, y: 0, z: 0 };
const _c1 = { x: 0, y: 0, z: 0 };
const _c2 = { x: 0, y: 0, z: 0 };
const _p1 = { x: 0, y: 0, z: 0 };
const _q1 = { x: 0, y: 0, z: 0 };
const _p2 = { x: 0, y: 0, z: 0 };
const _q2 = { x: 0, y: 0, z: 0 };

// Scratch result container passed to callers
export function createNarrowResult() {
  return {
    hit: false,
    nx: 0, ny: 1, nz: 0,
    count: 0,
    points: _cands,
    satAxis: -1,
  };
}

function pushPt(res, id, ax, ay, az, bx, by, bz, depth) {
  if (res.count >= MAX_CANDIDATES) return;
  const p = res.points[res.count++];
  p.id = id;
  p.pxA = ax; p.pyA = ay; p.pzA = az;
  p.pxB = bx; p.pyB = by; p.pzB = bz;
  p.depth = depth;
}

// Compute box-vs-plane contact points (8 corners)
function boxVsPlane(res, bodyA, planeNormal, planeD) {
  const s = bodyA.shape;
  const R = bodyA.rotMat;
  const pos = bodyA.pos;
  const hx = s.hx, hy = s.hy, hz = s.hz;
  const pnx = planeNormal.x, pny = planeNormal.y, pnz = planeNormal.z;

  res.count = 0;
  let found = false;
  for (let i = 0; i < 8; i++) {
    const sx = (i & 1) ? hx : -hx;
    const sy = (i & 2) ? hy : -hy;
    const sz = (i & 4) ? hz : -hz;
    const wx = R[0] * sx + R[1] * sy + R[2] * sz + pos.x;
    const wy = R[3] * sx + R[4] * sy + R[5] * sz + pos.y;
    const wz = R[6] * sx + R[7] * sy + R[8] * sz + pos.z;
    const dist = wx * pnx + wy * pny + wz * pnz - planeD;
    if (dist <= 0.002) {
      found = true;
      // Normal points A -> B (into plane = -planeNormal)
      const depth = -dist;
      pushPt(res, 100 + i, wx, wy, wz, wx - pnx * dist, wy - pny * dist, wz - pnz * dist, depth);
    }
  }
  if (!found) {
    res.hit = false;
    return false;
  }
  res.hit = true;
  res.nx = -pnx;
  res.ny = -pny;
  res.nz = -pnz;
  return true;
}

function sphereVsPlane(res, bodyA, pn, pd) {
  const r = bodyA.shape.radius;
  const p = bodyA.pos;
  const dist = p.x * pn.x + p.y * pn.y + p.z * pn.z - pd;
  if (dist > r + 0.001) {
    res.hit = false;
    return false;
  }
  const depth = r - dist;
  res.hit = true;
  res.nx = -pn.x; res.ny = -pn.y; res.nz = -pn.z;
  res.count = 0;
  pushPt(
    res, 1,
    p.x - pn.x * r, p.y - pn.y * r, p.z - pn.z * r,
    p.x - pn.x * dist, p.y - pn.y * dist, p.z - pn.z * dist,
    depth,
  );
  return true;
}

function capsuleWorldEnds(body, pOut, qOut) {
  const hh = body.shape.halfHeight;
  const R = body.rotMat;
  const p = body.pos;
  const ax = R[1] * hh, ay = R[4] * hh, az = R[7] * hh;
  pOut.x = p.x - ax; pOut.y = p.y - ay; pOut.z = p.z - az;
  qOut.x = p.x + ax; qOut.y = p.y + ay; qOut.z = p.z + az;
}

function capsuleVsPlane(res, bodyA, pn, pd) {
  const r = bodyA.shape.radius;
  capsuleWorldEnds(bodyA, _p1, _q1);
  res.count = 0;
  const d1 = _p1.x * pn.x + _p1.y * pn.y + _p1.z * pn.z - pd;
  const d2 = _q1.x * pn.x + _q1.y * pn.y + _q1.z * pn.z - pd;
  if (d1 <= r + 0.001) {
    pushPt(
      res, 10,
      _p1.x - pn.x * r, _p1.y - pn.y * r, _p1.z - pn.z * r,
      _p1.x - pn.x * d1, _p1.y - pn.y * d1, _p1.z - pn.z * d1,
      r - d1,
    );
  }
  if (d2 <= r + 0.001) {
    pushPt(
      res, 11,
      _q1.x - pn.x * r, _q1.y - pn.y * r, _q1.z - pn.z * r,
      _q1.x - pn.x * d2, _q1.y - pn.y * d2, _q1.z - pn.z * d2,
      r - d2,
    );
  }
  if (res.count === 0) {
    res.hit = false;
    return false;
  }
  res.hit = true;
  res.nx = -pn.x; res.ny = -pn.y; res.nz = -pn.z;
  return true;
}

function convexVsPlane(res, bodyA, pn, pd) {
  const verts = bodyA.shape.verts;
  const R = bodyA.rotMat;
  const pos = bodyA.pos;
  res.count = 0;
  for (let i = 0; i < verts.length; i++) {
    const v = verts[i];
    const wx = R[0] * v.x + R[1] * v.y + R[2] * v.z + pos.x;
    const wy = R[3] * v.x + R[4] * v.y + R[5] * v.z + pos.y;
    const wz = R[6] * v.x + R[7] * v.y + R[8] * v.z + pos.z;
    const dist = wx * pn.x + wy * pn.y + wz * pn.z - pd;
    if (dist <= 0.002) {
      pushPt(res, 200 + i, wx, wy, wz, wx - pn.x * dist, wy - pn.y * dist, wz - pn.z * dist, -dist);
    }
  }
  if (res.count === 0) {
    res.hit = false;
    return false;
  }
  res.hit = true;
  res.nx = -pn.x; res.ny = -pn.y; res.nz = -pn.z;
  return true;
}

function sphereVsSphere(res, a, b) {
  const rA = a.shape.radius, rB = b.shape.radius;
  const dx = b.pos.x - a.pos.x;
  const dy = b.pos.y - a.pos.y;
  const dz = b.pos.z - a.pos.z;
  const distSq = dx * dx + dy * dy + dz * dz;
  const rSum = rA + rB;
  if (distSq > rSum * rSum) {
    res.hit = false;
    return false;
  }
  const dist = Math.sqrt(distSq);
  let nx = 0, ny = 1, nz = 0;
  if (dist > 1e-8) {
    nx = dx / dist; ny = dy / dist; nz = dz / dist;
  }
  res.hit = true;
  res.nx = nx; res.ny = ny; res.nz = nz;
  res.count = 0;
  pushPt(
    res, 1,
    a.pos.x + nx * rA, a.pos.y + ny * rA, a.pos.z + nz * rA,
    b.pos.x - nx * rB, b.pos.y - ny * rB, b.pos.z - nz * rB,
    rSum - dist,
  );
  return true;
}

// Sphere (A) vs Box (B)
function sphereVsBox(res, a, b) {
  const r = a.shape.radius;
  const bx = b.shape.hx, by = b.shape.hy, bz = b.shape.hz;
  const R = b.rotMat;
  const relX = a.pos.x - b.pos.x;
  const relY = a.pos.y - b.pos.y;
  const relZ = a.pos.z - b.pos.z;
  // Local coordinates of sphere center in box frame
  const lx = R[0] * relX + R[3] * relY + R[6] * relZ;
  const ly = R[1] * relX + R[4] * relY + R[7] * relZ;
  const lz = R[2] * relX + R[5] * relY + R[8] * relZ;

  let cx = lx < -bx ? -bx : (lx > bx ? bx : lx);
  let cy = ly < -by ? -by : (ly > by ? by : ly);
  let cz = lz < -bz ? -bz : (lz > bz ? bz : lz);

  let dx = cx - lx, dy = cy - ly, dz = cz - lz;
  const distSq = dx * dx + dy * dy + dz * dz;
  if (distSq > r * r) {
    res.hit = false;
    return false;
  }

  let lnx = 0, lny = 0, lnz = 0, depth = 0;
  if (distSq > 1e-12) {
    const dist = Math.sqrt(distSq);
    // Normal A -> B points from sphere center toward closest point on box
    lnx = dx / dist; lny = dy / dist; lnz = dz / dist;
    depth = r - dist;
  } else {
    // Sphere center is inside box: push out through nearest face
    const dxF = bx - Math.abs(lx);
    const dyF = by - Math.abs(ly);
    const dzF = bz - Math.abs(lz);
    if (dxF <= dyF && dxF <= dzF) {
      lnx = lx >= 0 ? -1 : 1; // points toward box interior (-outward)
      cx = lx >= 0 ? bx : -bx;
      depth = r + dxF;
    } else if (dyF <= dzF) {
      lny = ly >= 0 ? -1 : 1;
      cy = ly >= 0 ? by : -by;
      depth = r + dyF;
    } else {
      lnz = lz >= 0 ? -1 : 1;
      cz = lz >= 0 ? bz : -bz;
      depth = r + dzF;
    }
  }

  const nx = R[0] * lnx + R[1] * lny + R[2] * lnz;
  const ny = R[3] * lnx + R[4] * lny + R[5] * lnz;
  const nz = R[6] * lnx + R[7] * lny + R[8] * lnz;
  const wcx = R[0] * cx + R[1] * cy + R[2] * cz + b.pos.x;
  const wcy = R[3] * cx + R[4] * cy + R[5] * cz + b.pos.y;
  const wcz = R[6] * cx + R[7] * cy + R[8] * cz + b.pos.z;

  res.hit = true;
  res.nx = nx; res.ny = ny; res.nz = nz;
  res.count = 0;
  pushPt(
    res, 1,
    a.pos.x + nx * r, a.pos.y + ny * r, a.pos.z + nz * r,
    wcx, wcy, wcz,
    depth,
  );
  return true;
}

function sphereVsCapsule(res, a, b) {
  capsuleWorldEnds(b, _p2, _q2);
  closestPtPointSegment(a.pos, _p2, _q2, _c2);
  const dx = _c2.x - a.pos.x, dy = _c2.y - a.pos.y, dz = _c2.z - a.pos.z;
  const distSq = dx * dx + dy * dy + dz * dz;
  const rA = a.shape.radius, rB = b.shape.radius;
  const rSum = rA + rB;
  if (distSq > rSum * rSum) {
    res.hit = false;
    return false;
  }
  const dist = Math.sqrt(distSq);
  const nx = dist > 1e-8 ? dx / dist : 0;
  const ny = dist > 1e-8 ? dy / dist : 1;
  const nz = dist > 1e-8 ? dz / dist : 0;
  res.hit = true;
  res.nx = nx; res.ny = ny; res.nz = nz;
  res.count = 0;
  pushPt(
    res, 1,
    a.pos.x + nx * rA, a.pos.y + ny * rA, a.pos.z + nz * rA,
    _c2.x - nx * rB, _c2.y - ny * rB, _c2.z - nz * rB,
    rSum - dist,
  );
  return true;
}

function capsuleVsCapsule(res, a, b) {
  capsuleWorldEnds(a, _p1, _q1);
  capsuleWorldEnds(b, _p2, _q2);
  const distSq = closestPtSegmentSegment(_p1, _q1, _p2, _q2, _c1, _c2);
  const rA = a.shape.radius, rB = b.shape.radius;
  const rSum = rA + rB;
  if (distSq > rSum * rSum) {
    res.hit = false;
    return false;
  }
  const dist = Math.sqrt(distSq);
  let dx = _c2.x - _c1.x, dy = _c2.y - _c1.y, dz = _c2.z - _c1.z;
  const nx = dist > 1e-8 ? dx / dist : 0;
  const ny = dist > 1e-8 ? dy / dist : 1;
  const nz = dist > 1e-8 ? dz / dist : 0;
  res.hit = true;
  res.nx = nx; res.ny = ny; res.nz = nz;
  res.count = 0;
  pushPt(
    res, 1,
    _c1.x + nx * rA, _c1.y + ny * rA, _c1.z + nz * rA,
    _c2.x - nx * rB, _c2.y - ny * rB, _c2.z - nz * rB,
    rSum - dist,
  );

  // If nearly parallel and overlapping, add a second endpoint contact for rolling stability
  const R1 = a.rotMat, R2 = b.rotMat;
  const dot = Math.abs(R1[1] * R2[1] + R1[4] * R2[4] + R1[7] * R2[7]);
  if (dot > 0.96) {
    // Check both endpoints of A projected onto segment B
    const ends = [_p1, _q1];
    for (let k = 0; k < 2; k++) {
      const ep = ends[k];
      closestPtPointSegment(ep, _p2, _q2, _c2);
      const ex = _c2.x - ep.x, ey = _c2.y - ep.y, ez = _c2.z - ep.z;
      const ed = Math.sqrt(ex * ex + ey * ey + ez * ez);
      if (ed < rSum + 0.002) {
        if (k === 0) res.count = 0;
        pushPt(res, 2 + k, ep.x + nx * rA, ep.y + ny * rA, ep.z + nz * rA, _c2.x - nx * rB, _c2.y - ny * rB, _c2.z - nz * rB, rSum - ed);
      }
    }
    if (res.count === 0) {
      pushPt(res, 1, _c1.x + nx * rA, _c1.y + ny * rA, _c1.z + nz * rA, _c2.x - nx * rB, _c2.y - ny * rB, _c2.z - nz * rB, rSum - dist);
    }
  }
  return true;
}

// ---------- Sphere vs Convex Polyhedron (closest point on hull faces via Voronoi/projection) ----------
function pointToConvexClosest(p, convexBody, outClosest, outNormal, insideFlag) {
  const R = convexBody.rotMat;
  const pos = convexBody.pos;
  const rx = p.x - pos.x, ry = p.y - pos.y, rz = p.z - pos.z;
  const lx = R[0] * rx + R[3] * ry + R[6] * rz;
  const ly = R[1] * rx + R[4] * ry + R[7] * rz;
  const lz = R[2] * rx + R[5] * ry + R[8] * rz;
  const localP = { x: lx, y: ly, z: lz };

  const faces = convexBody.faces || convexBody.shape.faces;
  const verts = convexBody.shape.verts;
  let maxDist = -Infinity;
  let bestFace = -1;
  for (let i = 0; i < faces.length; i++) {
    const f = faces[i];
    const dist = lx * f.normal.x + ly * f.normal.y + lz * f.normal.z - f.d;
    if (dist > maxDist) {
      maxDist = dist;
      bestFace = i;
    }
  }

  let lcx = lx, lcy = ly, lcz = lz;
  let lnx = faces[bestFace].normal.x, lny = faces[bestFace].normal.y, lnz = faces[bestFace].normal.z;
  if (maxDist <= 0) {
    // Inside convex hull: project out to closest face
    insideFlag.inside = true;
    lcx = lx - lnx * maxDist;
    lcy = ly - lny * maxDist;
    lcz = lz - lnz * maxDist;
  } else {
    insideFlag.inside = false;
    // Find exact closest point across all triangular sub-faces of faces that face toward localP
    let bestD2 = Infinity;
    const tmp = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < faces.length; i++) {
      const f = faces[i];
      if (lx * f.normal.x + ly * f.normal.y + lz * f.normal.z - f.d < 0) continue;
      const idx = f.indices;
      const a = verts[idx[0]];
      for (let k = 1; k + 1 < idx.length; k++) {
        closestPtPointTriangle(localP, a, verts[idx[k]], verts[idx[k + 1]], tmp);
        const dx = tmp.x - lx, dy = tmp.y - ly, dz = tmp.z - lz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          lcx = tmp.x; lcy = tmp.y; lcz = tmp.z;
        }
      }
    }
    const dx = lx - lcx, dy = ly - lcy, dz = lz - lcz;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d > 1e-10) {
      lnx = dx / d; lny = dy / d; lnz = dz / d;
    }
  }

  outClosest.x = R[0] * lcx + R[1] * lcy + R[2] * lcz + pos.x;
  outClosest.y = R[3] * lcx + R[4] * lcy + R[5] * lcz + pos.y;
  outClosest.z = R[6] * lcx + R[7] * lcy + R[8] * lcz + pos.z;
  outNormal.x = R[0] * lnx + R[1] * lny + R[2] * lnz;
  outNormal.y = R[3] * lnx + R[4] * lny + R[5] * lnz;
  outNormal.z = R[6] * lnx + R[7] * lny + R[8] * lnz;
  return maxDist;
}

const _ins = { inside: false };
function sphereVsConvex(res, a, b) {
  const r = a.shape.radius;
  pointToConvexClosest(a.pos, b, _c2, _vB, _ins);
  const dx = _c2.x - a.pos.x, dy = _c2.y - a.pos.y, dz = _c2.z - a.pos.z;
  const distSq = dx * dx + dy * dy + dz * dz;
  if (!_ins.inside && distSq > r * r) {
    res.hit = false;
    return false;
  }
  let nx, ny, nz, depth;
  if (_ins.inside) {
    // Outward normal of convex is _vB; A -> B is -_vB
    nx = -_vB.x; ny = -_vB.y; nz = -_vB.z;
    depth = r + Math.sqrt(distSq);
  } else {
    const dist = Math.sqrt(distSq);
    if (dist > 1e-9) {
      nx = dx / dist; ny = dy / dist; nz = dz / dist;
    } else {
      nx = -_vB.x; ny = -_vB.y; nz = -_vB.z;
    }
    depth = r - dist;
  }
  res.hit = true;
  res.nx = nx; res.ny = ny; res.nz = nz;
  res.count = 0;
  pushPt(res, 1, a.pos.x + nx * r, a.pos.y + ny * r, a.pos.z + nz * r, _c2.x, _c2.y, _c2.z, depth);
  return true;
}

// ---------- Box representation helpers & Box-Box exact SAT + Sutherland-Hodgman Clipping ----------
function boxSupport(out, pos, R, hx, hy, hz, dx, dy, dz) {
  const lx = R[0] * dx + R[3] * dy + R[6] * dz;
  const ly = R[1] * dx + R[4] * dy + R[7] * dz;
  const lz = R[2] * dx + R[5] * dy + R[8] * dz;
  const sx = lx >= 0 ? hx : -hx;
  const sy = ly >= 0 ? hy : -hy;
  const sz = lz >= 0 ? hz : -hz;
  out.x = R[0] * sx + R[1] * sy + R[2] * sz + pos.x;
  out.y = R[3] * sx + R[4] * sy + R[5] * sz + pos.y;
  out.z = R[6] * sx + R[7] * sy + R[8] * sz + pos.z;
}

// Clip polygon `inVerts` (each {x, y, z, id}) against half-space dot(p, n) <= offset
function clipPolygonAgainstPlane(inVerts, outVerts, nx, ny, nz, offset, planeTag) {
  outVerts.length = 0;
  const len = inVerts.length;
  if (len === 0) return;
  let a = inVerts[len - 1];
  let da = a.x * nx + a.y * ny + a.z * nz - offset;
  for (let i = 0; i < len; i++) {
    const b = inVerts[i];
    const db = b.x * nx + b.y * ny + b.z * nz - offset;
    const aIn = da <= 1e-6;
    const bIn = db <= 1e-6;
    if (bIn) {
      if (!aIn) {
        const t = da / (da - db);
        outVerts.push({
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
          z: a.z + (b.z - a.z) * t,
          id: ((a.id & 0xffff) << 8) ^ (planeTag & 0xff) ^ 0x55aa00,
        });
      }
      outVerts.push(b);
    } else if (aIn) {
      const t = da / (da - db);
      outVerts.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        z: a.z + (b.z - a.z) * t,
        id: ((b.id & 0xffff) << 8) ^ (planeTag & 0xff) ^ 0xaa5500,
      });
    }
    a = b;
    da = db;
  }
}

const _clipA = [];
const _clipB = [];

function getBoxFaceQuad(pos, R, hx, hy, hz, axis, sign, out) {
  // Returns 4 vertices in world space for box face `axis` (0,1,2) and `sign` (+1/-1)
  const uAxis = (axis + 1) % 3;
  const vAxis = (axis + 2) % 3;
  const ext = [hx, hy, hz];
  const nScale = ext[axis] * sign;
  const uExt = ext[uAxis];
  const vExt = ext[vAxis];
  const cx = pos.x + R[axis] * nScale;
  const cy = pos.y + R[3 + axis] * nScale;
  const cz = pos.z + R[6 + axis] * nScale;
  const ux = R[uAxis] * uExt, uy = R[3 + uAxis] * uExt, uz = R[6 + uAxis] * uExt;
  const vx = R[vAxis] * vExt, vy = R[3 + vAxis] * vExt, vz = R[6 + vAxis] * vExt;
  const baseId = ((axis * 2 + (sign > 0 ? 1 : 0)) + 1) * 16;
  out.length = 0;
  out.push({ x: cx - ux - vx, y: cy - uy - vy, z: cz - uz - vz, id: baseId + 0 });
  out.push({ x: cx + ux - vx, y: cy + uy - vy, z: cz + uz - vz, id: baseId + 1 });
  out.push({ x: cx + ux + vx, y: cy + uy + vy, z: cz + uz + vz, id: baseId + 2 });
  out.push({ x: cx - ux + vx, y: cy - uy + vy, z: cz - uz + vz, id: baseId + 3 });
}

function boxVsBox(res, a, b) {
  const sA = a.shape, sB = b.shape;
  const RA = a.rotMat, RB = b.rotMat;
  const aExt = [sA.hx, sA.hy, sA.hz];
  const bExt = [sB.hx, sB.hy, sB.hz];
  const dx = b.pos.x - a.pos.x;
  const dy = b.pos.y - a.pos.y;
  const dz = b.pos.z - a.pos.z;

  // Rotation matrix from B to A: R[i][j] = A_i · B_j
  // Inline dot products for speed
  const r00 = RA[0] * RB[0] + RA[3] * RB[3] + RA[6] * RB[6];
  const r01 = RA[0] * RB[1] + RA[3] * RB[4] + RA[6] * RB[7];
  const r02 = RA[0] * RB[2] + RA[3] * RB[5] + RA[6] * RB[8];
  const r10 = RA[1] * RB[0] + RA[4] * RB[3] + RA[7] * RB[6];
  const r11 = RA[1] * RB[1] + RA[4] * RB[4] + RA[7] * RB[7];
  const r12 = RA[1] * RB[2] + RA[4] * RB[5] + RA[7] * RB[8];
  const r20 = RA[2] * RB[0] + RA[5] * RB[3] + RA[8] * RB[6];
  const r21 = RA[2] * RB[1] + RA[5] * RB[4] + RA[8] * RB[7];
  const r22 = RA[2] * RB[2] + RA[5] * RB[5] + RA[8] * RB[8];

  const eps = 1e-6;
  const ar00 = Math.abs(r00) + eps, ar01 = Math.abs(r01) + eps, ar02 = Math.abs(r02) + eps;
  const ar10 = Math.abs(r10) + eps, ar11 = Math.abs(r11) + eps, ar12 = Math.abs(r12) + eps;
  const ar20 = Math.abs(r20) + eps, ar21 = Math.abs(r21) + eps, ar22 = Math.abs(r22) + eps;

  // Translation expressed in A's frame
  const t0 = RA[0] * dx + RA[3] * dy + RA[6] * dz;
  const t1 = RA[1] * dx + RA[4] * dy + RA[7] * dz;
  const t2 = RA[2] * dx + RA[5] * dy + RA[8] * dz;

  let minPen = Infinity;
  let bestAxis = -1;
  let bestSign = 1;
  const margin = 0.002; // detect slightly touching resting contacts smoothly

  // Test A's 3 face normals (axes 0, 1, 2)
  const testFaceA = (idx, tVal, rAExt, rBProj) => {
    const dist = Math.abs(tVal);
    const pen = rAExt + rBProj - dist;
    if (pen < -margin) return false;
    if (pen < minPen) {
      minPen = pen;
      bestAxis = idx;
      bestSign = tVal >= 0 ? 1 : -1;
    }
    return true;
  };
  if (!testFaceA(0, t0, sA.hx, sB.hx * ar00 + sB.hy * ar01 + sB.hz * ar02)) { res.hit = false; return false; }
  if (!testFaceA(1, t1, sA.hy, sB.hx * ar10 + sB.hy * ar11 + sB.hz * ar12)) { res.hit = false; return false; }
  if (!testFaceA(2, t2, sA.hz, sB.hx * ar20 + sB.hy * ar21 + sB.hz * ar22)) { res.hit = false; return false; }

  // Test B's 3 face normals (axes 3, 4, 5)
  const tb0 = RB[0] * dx + RB[3] * dy + RB[6] * dz;
  const tb1 = RB[1] * dx + RB[4] * dy + RB[7] * dz;
  const tb2 = RB[2] * dx + RB[5] * dy + RB[8] * dz;
  const testFaceB = (idx, tVal, rBExt, rAProj) => {
    const dist = Math.abs(tVal);
    const pen = rAProj + rBExt - dist;
    if (pen < -margin) return false;
    // Slight preference for face axes over nearly-equal face axes for coherence
    if (pen < minPen - 1e-4) {
      minPen = pen;
      bestAxis = idx;
      bestSign = tVal >= 0 ? 1 : -1;
    }
    return true;
  };
  if (!testFaceB(3, tb0, sB.hx, sA.hx * ar00 + sA.hy * ar10 + sA.hz * ar20)) { res.hit = false; return false; }
  if (!testFaceB(4, tb1, sB.hy, sA.hx * ar01 + sA.hy * ar11 + sA.hz * ar21)) { res.hit = false; return false; }
  if (!testFaceB(5, tb2, sB.hz, sA.hx * ar02 + sA.hy * ar12 + sA.hz * ar22)) { res.hit = false; return false; }

  // Bias toward face contacts over edge-edge contacts (prevents jitter on resting stacks!)
  const faceMinPen = minPen;
  const faceBias = 0.005;
  let edgeAxis = -1;
  let edgeMinPen = Infinity;
  let edgeSign = 1;

  // Test 9 cross-product axes A_i × B_j
  const Rm = [
    [r00, r01, r02],
    [r10, r11, r12],
    [r20, r21, r22],
  ];
  const aRm = [
    [ar00, ar01, ar02],
    [ar10, ar11, ar12],
    [ar20, ar21, ar22],
  ];
  const tv = [t0, t1, t2];

  for (let i = 0; i < 3; i++) {
    const i1 = (i + 1) % 3, i2 = (i + 2) % 3;
    for (let j = 0; j < 3; j++) {
      const j1 = (j + 1) % 3, j2 = (j + 2) % 3;
      const lenSq = Rm[i2][j] * Rm[i2][j] + Rm[i1][j] * Rm[i1][j];
      // Skip near-parallel edge pairs
      if (lenSq < 1e-4) continue;
      const len = Math.sqrt(lenSq);
      const tProj = tv[i2] * Rm[i1][j] - tv[i1] * Rm[i2][j];
      const ra = aExt[i1] * aRm[i2][j] + aExt[i2] * aRm[i1][j];
      const rb = bExt[j1] * aRm[i][j2] + bExt[j2] * aRm[i][j1];
      const pen = (ra + rb - Math.abs(tProj)) / len;
      if (pen < -margin) {
        res.hit = false;
        return false;
      }
      if (pen + faceBias < faceMinPen && pen < edgeMinPen) {
        edgeMinPen = pen;
        edgeAxis = 6 + i * 3 + j;
        edgeSign = tProj >= 0 ? 1 : -1;
      }
    }
  }

  // Case 1: Edge-Edge contact
  if (edgeAxis !== -1) {
    const ea = Math.floor((edgeAxis - 6) / 3);
    const eb = (edgeAxis - 6) % 3;
    const axX = RA[ea], axY = RA[3 + ea], axZ = RA[6 + ea];
    const bxX = RB[eb], bxY = RB[3 + eb], bxZ = RB[6 + eb];
    let nx = axY * bxZ - axZ * bxY;
    let ny = axZ * bxX - axX * bxZ;
    let nz = axX * bxY - axY * bxX;
    const nl = Math.sqrt(nx * nx + ny * ny + nz * nz);
    nx /= nl; ny /= nl; nz /= nl;
    if (nx * dx + ny * dy + nz * dz < 0) {
      nx = -nx; ny = -ny; nz = -nz;
    }

    // Support points on the two edges
    boxSupport(_p1, a.pos, RA, sA.hx, sA.hy, sA.hz, nx, ny, nz);
    boxSupport(_p2, b.pos, RB, sB.hx, sB.hy, sB.hz, -nx, -ny, -nz);
    // Construct edge segments through those corners along axis ea and eb
    const sa = aExt[ea], sb = bExt[eb];
    const p1a = { x: _p1.x - axX * sa, y: _p1.y - axY * sa, z: _p1.z - axZ * sa };
    const p1b = { x: _p1.x + axX * sa, y: _p1.y + axY * sa, z: _p1.z + axZ * sa };
    const p2a = { x: _p2.x - bxX * sb, y: _p2.y - bxY * sb, z: _p2.z - bxZ * sb };
    const p2b = { x: _p2.x + bxX * sb, y: _p2.y + bxY * sb, z: _p2.z + bxZ * sb };
    closestPtSegmentSegment(p1a, p1b, p2a, p2b, _c1, _c2);

    res.hit = true;
    res.nx = nx; res.ny = ny; res.nz = nz;
    res.satAxis = edgeAxis;
    res.count = 0;
    pushPt(res, 1000 + edgeAxis, _c1.x, _c1.y, _c1.z, _c2.x, _c2.y, _c2.z, edgeMinPen);
    return true;
  }

  // Case 2: Face-Face / Face-Edge / Face-Vertex contact with Sutherland-Hodgman clipping
  const refIsA = bestAxis < 3;
  const refAxis = refIsA ? bestAxis : bestAxis - 3;
  const RRef = refIsA ? RA : RB;
  const RInc = refIsA ? RB : RA;
  const pRef = refIsA ? a.pos : b.pos;
  const pInc = refIsA ? b.pos : a.pos;
  const eRef = refIsA ? aExt : bExt;
  const eInc = refIsA ? bExt : aExt;

  // Normal pointing from A -> B
  let nx = RRef[refAxis] * bestSign;
  let ny = RRef[3 + refAxis] * bestSign;
  let nz = RRef[6 + refAxis] * bestSign;
  // Reference outward face normal (pointing from ref toward inc)
  let rnx = refIsA ? nx : -nx;
  let rny = refIsA ? ny : -ny;
  let rnz = refIsA ? nz : -nz;
  // Ensure normal points from A toward B
  if (nx * dx + ny * dy + nz * dz < 0) {
    // Wait: bestSign already aligned ref outward along tVec = b - a for both refIsA and !refIsA
    nx = -nx; ny = -ny; nz = -nz;
    rnx = refIsA ? nx : -nx;
    rny = refIsA ? ny : -ny;
    rnz = refIsA ? nz : -nz;
  }

  // Find most anti-parallel face on incident box
  let incAxis = 0;
  let incSign = 1;
  let minDot = Infinity;
  for (let i = 0; i < 3; i++) {
    const dot = RInc[i] * rnx + RInc[3 + i] * rny + RInc[6 + i] * rnz;
    if (dot < minDot) { minDot = dot; incAxis = i; incSign = 1; }
    if (-dot < minDot) { minDot = -dot; incAxis = i; incSign = -1; }
  }

  getBoxFaceQuad(pInc, RInc, eInc[0], eInc[1], eInc[2], incAxis, incSign, _clipA);

  // Clip incident quad against the 4 side planes of reference face
  const uAxis = (refAxis + 1) % 3;
  const vAxis = (refAxis + 2) % 3;
  const ux = RRef[uAxis], uy = RRef[3 + uAxis], uz = RRef[6 + uAxis];
  const vx = RRef[vAxis], vy = RRef[3 + vAxis], vz = RRef[6 + vAxis];
  const uCenter = pRef.x * ux + pRef.y * uy + pRef.z * uz;
  const vCenter = pRef.x * vx + pRef.y * vy + pRef.z * vz;

  clipPolygonAgainstPlane(_clipA, _clipB, ux, uy, uz, uCenter + eRef[uAxis], 1);
  clipPolygonAgainstPlane(_clipB, _clipA, -ux, -uy, -uz, -uCenter + eRef[uAxis], 2);
  clipPolygonAgainstPlane(_clipA, _clipB, vx, vy, vz, vCenter + eRef[vAxis], 3);
  clipPolygonAgainstPlane(_clipB, _clipA, -vx, -vy, -vz, -vCenter + eRef[vAxis], 4);

  const refPlaneOffset = (pRef.x * rnx + pRef.y * rny + pRef.z * rnz) + eRef[refAxis];

  res.count = 0;
  for (let i = 0; i < _clipA.length; i++) {
    const cp = _clipA[i];
    const sep = cp.x * rnx + cp.y * rny + cp.z * rnz - refPlaneOffset;
    if (sep <= margin) {
      const depth = -sep;
      const fid = ((bestAxis & 7) << 24) ^ ((incAxis * 2 + (incSign > 0 ? 1 : 0)) << 20) ^ (cp.id & 0xfffff);
      if (refIsA) {
        // cp is on B (incident); projected point on A face is cp - rN * sep
        pushPt(res, fid, cp.x - rnx * sep, cp.y - rny * sep, cp.z - rnz * sep, cp.x, cp.y, cp.z, depth);
      } else {
        // cp is on A (incident); projected point on B face is cp - rN * sep
        pushPt(res, fid, cp.x, cp.y, cp.z, cp.x - rnx * sep, cp.y - rny * sep, cp.z - rnz * sep, depth);
      }
    }
  }

  if (res.count === 0) {
    res.hit = false;
    return false;
  }
  res.hit = true;
  res.nx = nx; res.ny = ny; res.nz = nz;
  res.satAxis = bestAxis;
  return true;
}

// ---------- Convex vs Convex (and Convex vs Box via unified hull view) ----------
function getBoxAsConvex(boxShape) {
  if (boxShape._convexView) return boxShape._convexView;
  const hx = boxShape.hx, hy = boxShape.hy, hz = boxShape.hz;
  const verts = [
    { x: -hx, y: -hy, z: -hz },
    { x: hx, y: -hy, z: -hz },
    { x: hx, y: hy, z: -hz },
    { x: -hx, y: hy, z: -hz },
    { x: -hx, y: -hy, z: hz },
    { x: hx, y: -hy, z: hz },
    { x: hx, y: hy, z: hz },
    { x: -hx, y: hy, z: hz },
  ];
  const faces = [
    { indices: [1, 2, 6, 5], normal: { x: 1, y: 0, z: 0 }, d: hx },
    { indices: [0, 4, 7, 3], normal: { x: -1, y: 0, z: 0 }, d: hx },
    { indices: [2, 3, 7, 6], normal: { x: 0, y: 1, z: 0 }, d: hy },
    { indices: [0, 1, 5, 4], normal: { x: 0, y: -1, z: 0 }, d: hy },
    { indices: [4, 5, 6, 7], normal: { x: 0, y: 0, z: 1 }, d: hz },
    { indices: [0, 3, 2, 1], normal: { x: 0, y: 0, z: -1 }, d: hz },
  ];
  const edges = [
    { x: 1, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 },
    { x: 0, y: 0, z: 1 },
  ];
  boxShape._convexView = { verts, faces, edges };
  return boxShape._convexView;
}

function projectConvexOnAxis(verts, pos, R, ax, ay, az, outMinMax) {
  let mn = Infinity, mx = -Infinity;
  for (let i = 0; i < verts.length; i++) {
    const v = verts[i];
    const wx = R[0] * v.x + R[1] * v.y + R[2] * v.z + pos.x;
    const wy = R[3] * v.x + R[4] * v.y + R[5] * v.z + pos.y;
    const wz = R[6] * v.x + R[7] * v.y + R[8] * v.z + pos.z;
    const p = wx * ax + wy * ay + wz * az;
    if (p < mn) mn = p;
    if (p > mx) mx = p;
  }
  outMinMax.min = mn;
  outMinMax.max = mx;
}

const _mmA = { min: 0, max: 0 };
const _mmB = { min: 0, max: 0 };

function convexVsConvex(res, a, b) {
  const cA = a.shape.type === SHAPE_BOX ? getBoxAsConvex(a.shape) : a.shape;
  const cB = b.shape.type === SHAPE_BOX ? getBoxAsConvex(b.shape) : b.shape;
  const RA = a.rotMat, RB = b.rotMat;
  const pA = a.pos, pB = b.pos;
  const dx = pB.x - pA.x, dy = pB.y - pA.y, dz = pB.z - pA.z;
  const margin = 0.002;

  let minPen = Infinity;
  let bestRefIsA = true;
  let bestFaceIdx = 0;
  let bestNx = 0, bestNy = 1, bestNz = 0;

  // Test face normals of A
  for (let i = 0; i < cA.faces.length; i++) {
    const fn = cA.faces[i].normal;
    const nx = RA[0] * fn.x + RA[1] * fn.y + RA[2] * fn.z;
    const ny = RA[3] * fn.x + RA[4] * fn.y + RA[5] * fn.z;
    const nz = RA[6] * fn.x + RA[7] * fn.y + RA[8] * fn.z;
    projectConvexOnAxis(cB.verts, pB, RB, nx, ny, nz, _mmB);
    const faceOff = (pA.x * nx + pA.y * ny + pA.z * nz) + cA.faces[i].d;
    const pen = faceOff - _mmB.min;
    if (pen < -margin) { res.hit = false; return false; }
    if (pen < minPen) {
      minPen = pen;
      bestRefIsA = true;
      bestFaceIdx = i;
      bestNx = nx; bestNy = ny; bestNz = nz;
    }
  }

  // Test face normals of B
  for (let i = 0; i < cB.faces.length; i++) {
    const fn = cB.faces[i].normal;
    const nx = RB[0] * fn.x + RB[1] * fn.y + RB[2] * fn.z;
    const ny = RB[3] * fn.x + RB[4] * fn.y + RB[5] * fn.z;
    const nz = RB[6] * fn.x + RB[7] * fn.y + RB[8] * fn.z;
    projectConvexOnAxis(cA.verts, pA, RA, nx, ny, nz, _mmA);
    const faceOff = (pB.x * nx + pB.y * ny + pB.z * nz) + cB.faces[i].d;
    const pen = faceOff - _mmA.min;
    if (pen < -margin) { res.hit = false; return false; }
    if (pen < minPen - 1e-4) {
      minPen = pen;
      bestRefIsA = false;
      bestFaceIdx = i;
      bestNx = -nx; bestNy = -ny; bestNz = -nz; // A -> B
    }
  }

  // Test unique edge cross products (face-biased to avoid jitter)
  const faceMinPen = minPen;
  let edgeHit = false;
  let edgeMinPen = Infinity;
  let enx = 0, eny = 1, enz = 0;
  for (let i = 0; i < cA.edges.length; i++) {
    const ea = cA.edges[i];
    const ax = RA[0] * ea.x + RA[1] * ea.y + RA[2] * ea.z;
    const ay = RA[3] * ea.x + RA[4] * ea.y + RA[5] * ea.z;
    const az = RA[6] * ea.x + RA[7] * ea.y + RA[8] * ea.z;
    for (let j = 0; j < cB.edges.length; j++) {
      const eb = cB.edges[j];
      const bx = RB[0] * eb.x + RB[1] * eb.y + RB[2] * eb.z;
      const by = RB[3] * eb.x + RB[4] * eb.y + RB[5] * eb.z;
      const bz = RB[6] * eb.x + RB[7] * eb.y + RB[8] * eb.z;
      let cx = ay * bz - az * by;
      let cy = az * bx - ax * bz;
      let cz = ax * by - ay * bx;
      const l2 = cx * cx + cy * cy + cz * cz;
      if (l2 < 1e-4) continue;
      const inv = 1 / Math.sqrt(l2);
      cx *= inv; cy *= inv; cz *= inv;
      if (cx * dx + cy * dy + cz * dz < 0) { cx = -cx; cy = -cy; cz = -cz; }
      projectConvexOnAxis(cA.verts, pA, RA, cx, cy, cz, _mmA);
      projectConvexOnAxis(cB.verts, pB, RB, cx, cy, cz, _mmB);
      const pen = Math.min(_mmA.max - _mmB.min, _mmB.max - _mmA.min);
      if (pen < -margin) { res.hit = false; return false; }
      if (pen + 0.005 < faceMinPen && pen < edgeMinPen) {
        edgeHit = true;
        edgeMinPen = pen;
        enx = cx; eny = cy; enz = cz;
      }
    }
  }

  if (edgeHit) {
    // Support vertex midpoint along separating normal
    let bestA = -Infinity, sAx = pA.x, sAy = pA.y, sAz = pA.z;
    for (let i = 0; i < cA.verts.length; i++) {
      const v = cA.verts[i];
      const wx = RA[0] * v.x + RA[1] * v.y + RA[2] * v.z + pA.x;
      const wy = RA[3] * v.x + RA[4] * v.y + RA[5] * v.z + pA.y;
      const wz = RA[6] * v.x + RA[7] * v.y + RA[8] * v.z + pA.z;
      const p = wx * enx + wy * eny + wz * enz;
      if (p > bestA) { bestA = p; sAx = wx; sAy = wy; sAz = wz; }
    }
    let bestB = Infinity, sBx = pB.x, sBy = pB.y, sBz = pB.z;
    for (let i = 0; i < cB.verts.length; i++) {
      const v = cB.verts[i];
      const wx = RB[0] * v.x + RB[1] * v.y + RB[2] * v.z + pB.x;
      const wy = RB[3] * v.x + RB[4] * v.y + RB[5] * v.z + pB.y;
      const wz = RB[6] * v.x + RB[7] * v.y + RB[8] * v.z + pB.z;
      const p = wx * enx + wy * eny + wz * enz;
      if (p < bestB) { bestB = p; sBx = wx; sBy = wy; sBz = wz; }
    }
    res.hit = true;
    res.nx = enx; res.ny = eny; res.nz = enz;
    res.count = 0;
    pushPt(res, 2000, sAx, sAy, sAz, sBx, sBy, sBz, edgeMinPen);
    return true;
  }

  // Face clipping
  const cRef = bestRefIsA ? cA : cB;
  const cInc = bestRefIsA ? cB : cA;
  const RRef = bestRefIsA ? RA : RB;
  const RInc = bestRefIsA ? RB : RA;
  const pRef = bestRefIsA ? pA : pB;
  const pInc = bestRefIsA ? pB : pA;
  const refFace = cRef.faces[bestFaceIdx];
  const rnx = bestRefIsA ? bestNx : -bestNx;
  const rny = bestRefIsA ? bestNy : -bestNy;
  const rnz = bestRefIsA ? bestNz : -bestNz;

  // Find most anti-parallel incident face
  let incIdx = 0, minDot = Infinity;
  for (let i = 0; i < cInc.faces.length; i++) {
    const fn = cInc.faces[i].normal;
    const wx = RInc[0] * fn.x + RInc[1] * fn.y + RInc[2] * fn.z;
    const wy = RInc[3] * fn.x + RInc[4] * fn.y + RInc[5] * fn.z;
    const wz = RInc[6] * fn.x + RInc[7] * fn.y + RInc[8] * fn.z;
    const d = wx * rnx + wy * rny + wz * rnz;
    if (d < minDot) { minDot = d; incIdx = i; }
  }

  const incFace = cInc.faces[incIdx];
  _clipA.length = 0;
  for (let i = 0; i < incFace.indices.length; i++) {
    const vi = incFace.indices[i];
    const v = cInc.verts[vi];
    _clipA.push({
      x: RInc[0] * v.x + RInc[1] * v.y + RInc[2] * v.z + pInc.x,
      y: RInc[3] * v.x + RInc[4] * v.y + RInc[5] * v.z + pInc.y,
      z: RInc[6] * v.x + RInc[7] * v.y + RInc[8] * v.z + pInc.z,
      id: (incIdx << 6) | vi,
    });
  }

  // Clip against reference face side planes
  const rIdx = refFace.indices;
  let curIn = _clipA, curOut = _clipB;
  for (let i = 0; i < rIdx.length; i++) {
    const v0 = cRef.verts[rIdx[i]];
    const v1 = cRef.verts[rIdx[(i + 1) % rIdx.length]];
    const w0x = RRef[0] * v0.x + RRef[1] * v0.y + RRef[2] * v0.z + pRef.x;
    const w0y = RRef[3] * v0.x + RRef[4] * v0.y + RRef[5] * v0.z + pRef.y;
    const w0z = RRef[6] * v0.x + RRef[7] * v0.y + RRef[8] * v0.z + pRef.z;
    const w1x = RRef[0] * v1.x + RRef[1] * v1.y + RRef[2] * v1.z + pRef.x;
    const w1y = RRef[3] * v1.x + RRef[4] * v1.y + RRef[5] * v1.z + pRef.y;
    const w1z = RRef[6] * v1.x + RRef[7] * v1.y + RRef[8] * v1.z + pRef.z;
    const ex = w1x - w0x, ey = w1y - w0y, ez = w1z - w0z;
    // Outward side normal = edge × refNormal (CCW winding)
    let snx = ey * rnz - ez * rny;
    let sny = ez * rnx - ex * rnz;
    let snz = ex * rny - ey * rnx;
    const sl = Math.sqrt(snx * snx + sny * sny + snz * snz);
    if (sl < 1e-8) continue;
    snx /= sl; sny /= sl; snz /= sl;
    const soff = w0x * snx + w0y * sny + w0z * snz;
    clipPolygonAgainstPlane(curIn, curOut, snx, sny, snz, soff, i + 1);
    const tmp = curIn; curIn = curOut; curOut = tmp;
    if (curIn.length === 0) break;
  }

  const refOff = (pRef.x * rnx + pRef.y * rny + pRef.z * rnz) + refFace.d;
  res.count = 0;
  for (let i = 0; i < curIn.length; i++) {
    const cp = curIn[i];
    const sep = cp.x * rnx + cp.y * rny + cp.z * rnz - refOff;
    if (sep <= margin) {
      const fid = ((bestRefIsA ? 1 : 2) << 26) ^ (bestFaceIdx << 20) ^ (cp.id & 0xfffff);
      if (bestRefIsA) {
        pushPt(res, fid, cp.x - rnx * sep, cp.y - rny * sep, cp.z - rnz * sep, cp.x, cp.y, cp.z, -sep);
      } else {
        pushPt(res, fid, cp.x, cp.y, cp.z, cp.x - rnx * sep, cp.y - rny * sep, cp.z - rnz * sep, -sep);
      }
    }
  }
  if (res.count === 0) {
    res.hit = false;
    return false;
  }
  res.hit = true;
  res.nx = bestNx; res.ny = bestNy; res.nz = bestNz;
  return true;
}

// ---------- Capsule (A) vs Box / Convex (B) ----------
// Test capsule spine segment endpoints + midpoint closest points against Box/Convex
function capsuleVsBoxOrConvex(res, a, b) {
  capsuleWorldEnds(a, _p1, _q1);
  const r = a.shape.radius;
  const isBox = b.shape.type === SHAPE_BOX;

  // Helper: closest point on box/convex B to world point P
  const closestOnB = (pt, outC, outN) => {
    if (isBox) {
      const R = b.rotMat;
      const relX = pt.x - b.pos.x, relY = pt.y - b.pos.y, relZ = pt.z - b.pos.z;
      const lx = R[0] * relX + R[3] * relY + R[6] * relZ;
      const ly = R[1] * relX + R[4] * relY + R[7] * relZ;
      const lz = R[2] * relX + R[5] * relY + R[8] * relZ;
      const hx = b.shape.hx, hy = b.shape.hy, hz = b.shape.hz;
      let cx = lx < -hx ? -hx : (lx > hx ? hx : lx);
      let cy = ly < -hy ? -hy : (ly > hy ? hy : ly);
      let cz = lz < -hz ? -hz : (lz > hz ? hz : lz);
      let dx = cx - lx, dy = cy - ly, dz = cz - lz;
      const d2 = dx * dx + dy * dy + dz * dz;
      let lnx = 0, lny = 0, lnz = 0, dist = 0, inside = false;
      if (d2 > 1e-12) {
        dist = Math.sqrt(d2);
        lnx = dx / dist; lny = dy / dist; lnz = dz / dist;
      } else {
        inside = true;
        const dxf = hx - Math.abs(lx), dyf = hy - Math.abs(ly), dzf = hz - Math.abs(lz);
        if (dxf <= dyf && dxf <= dzf) { lnx = lx >= 0 ? -1 : 1; cx = lx >= 0 ? hx : -hx; dist = -dxf; }
        else if (dyf <= dzf) { lny = ly >= 0 ? -1 : 1; cy = ly >= 0 ? hy : -hy; dist = -dyf; }
        else { lnz = lz >= 0 ? -1 : 1; cz = lz >= 0 ? hz : -hz; dist = -dzf; }
      }
      outC.x = R[0] * cx + R[1] * cy + R[2] * cz + b.pos.x;
      outC.y = R[3] * cx + R[4] * cy + R[5] * cz + b.pos.y;
      outC.z = R[6] * cx + R[7] * cy + R[8] * cz + b.pos.z;
      outN.x = R[0] * lnx + R[1] * lny + R[2] * lnz;
      outN.y = R[3] * lnx + R[4] * lny + R[5] * lnz;
      outN.z = R[6] * lnx + R[7] * lny + R[8] * lnz;
      return inside ? dist : dist;
    } else {
      pointToConvexClosest(pt, b, outC, outN, _ins);
      const dx = outC.x - pt.x, dy = outC.y - pt.y, dz = outC.z - pt.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (_ins.inside) {
        outN.x = -outN.x; outN.y = -outN.y; outN.z = -outN.z;
        return -d;
      }
      if (d > 1e-10) { outN.x = dx / d; outN.y = dy / d; outN.z = dz / d; }
      else { outN.x = -outN.x; outN.y = -outN.y; outN.z = -outN.z; }
      return d;
    }
  };

  // Golden-section / uniform sampling along capsule segment to find closest point & any flat contacts
  const N = 5;
  let bestDist = Infinity;
  let bestT = 0.5;
  let bestNx = 0, bestNy = 1, bestNz = 0;
  let bestCx = 0, bestCy = 0, bestCz = 0;
  const sp = { x: 0, y: 0, z: 0 };
  const tmpC = { x: 0, y: 0, z: 0 };
  const tmpN = { x: 0, y: 0, z: 0 };

  res.count = 0;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    sp.x = _p1.x + (_q1.x - _p1.x) * t;
    sp.y = _p1.y + (_q1.y - _p1.y) * t;
    sp.z = _p1.z + (_q1.z - _p1.z) * t;
    const d = closestOnB(sp, tmpC, tmpN);
    if (d < bestDist) {
      bestDist = d;
      bestT = t;
      bestNx = tmpN.x; bestNy = tmpN.y; bestNz = tmpN.z;
      bestCx = tmpC.x; bestCy = tmpC.y; bestCz = tmpC.z;
    }
  }

  // Refine bestT locally with 4 ternary steps for edge/face accuracy
  let lo = Math.max(0, bestT - 1 / N);
  let hi = Math.min(1, bestT + 1 / N);
  for (let k = 0; k < 5; k++) {
    const m1 = lo + (hi - lo) * 0.333;
    const m2 = lo + (hi - lo) * 0.667;
    sp.x = _p1.x + (_q1.x - _p1.x) * m1; sp.y = _p1.y + (_q1.y - _p1.y) * m1; sp.z = _p1.z + (_q1.z - _p1.z) * m1;
    const d1 = closestOnB(sp, tmpC, tmpN);
    if (d1 < bestDist) { bestDist = d1; bestT = m1; bestNx = tmpN.x; bestNy = tmpN.y; bestNz = tmpN.z; bestCx = tmpC.x; bestCy = tmpC.y; bestCz = tmpC.z; }
    sp.x = _p1.x + (_q1.x - _p1.x) * m2; sp.y = _p1.y + (_q1.y - _p1.y) * m2; sp.z = _p1.z + (_q1.z - _p1.z) * m2;
    const d2 = closestOnB(sp, tmpC, tmpN);
    if (d2 < bestDist) { bestDist = d2; bestT = m2; bestNx = tmpN.x; bestNy = tmpN.y; bestNz = tmpN.z; bestCx = tmpC.x; bestCy = tmpC.y; bestCz = tmpC.z; }
    if (d1 < d2) hi = m2; else lo = m1;
  }

  if (bestDist > r + 0.002) {
    res.hit = false;
    return false;
  }

  // Also collect both endpoints if lying flat on the same face (prevents rolling wobble)
  for (let k = 0; k < 2; k++) {
    const ep = k === 0 ? _p1 : _q1;
    const d = closestOnB(ep, tmpC, tmpN);
    if (d <= r + 0.003 && (tmpN.x * bestNx + tmpN.y * bestNy + tmpN.z * bestNz) > 0.92) {
      pushPt(
        res, 300 + k,
        ep.x + bestNx * r, ep.y + bestNy * r, ep.z + bestNz * r,
        tmpC.x, tmpC.y, tmpC.z,
        r - d,
      );
    }
  }
  if (res.count === 0) {
    const px = _p1.x + (_q1.x - _p1.x) * bestT;
    const py = _p1.y + (_q1.y - _p1.y) * bestT;
    const pz = _p1.z + (_q1.z - _p1.z) * bestT;
    pushPt(res, 302, px + bestNx * r, py + bestNy * r, pz + bestNz * r, bestCx, bestCy, bestCz, r - bestDist);
  }

  res.hit = true;
  res.nx = bestNx; res.ny = bestNy; res.nz = bestNz;
  return true;
}

// ---------- Dynamic shape (A) vs Static Trimesh (B) ----------
// Returns array of triangle manifolds! Each triangle cluster with matching normal becomes a manifold
// so concave bowls & stairs generate accurate multi-normal contacts (critical for Bowl & Stairs!).
export function narrowphaseTrimeshClusters(bodyA, meshBodyB, outClusters) {
  outClusters.length = 0;
  const shapeB = meshBodyB.shape;
  const bp = meshBodyB.pos;
  const ab = bodyA.aabb;
  queryTrimeshBVH(
    shapeB,
    ab.minX - bp.x - 0.02, ab.minY - bp.y - 0.02, ab.minZ - bp.z - 0.02,
    ab.maxX - bp.x + 0.02, ab.maxY - bp.y + 0.02, ab.maxZ - bp.z + 0.02,
    _triBuf,
  );
  if (_triBuf.length === 0) return outClusters;

  const tA = bodyA.shape.type;
  const ox = bp.x, oy = bp.y, oz = bp.z;
  const localPos = { x: bodyA.pos.x - ox, y: bodyA.pos.y - oy, z: bodyA.pos.z - oz };

  // Group contacts into normal clusters (dot > 0.94) so concave bowl rims & stair risers + treads stay crisp
  for (let i = 0; i < _triBuf.length; i++) {
    const tri = _triBuf[i];
    const tn = tri.n;
    let nx = 0, ny = 0, nz = 0;
    let added = false;

    if (tA === SHAPE_SPHERE) {
      const r = bodyA.shape.radius;
      closestPtPointTriangle(localPos, tri.a, tri.b, tri.c, _c2);
      const dx = localPos.x - _c2.x, dy = localPos.y - _c2.y, dz = localPos.z - _c2.z;
      const distSq = dx * dx + dy * dy + dz * dz;
      if (distSq > r * r + 1e-6) continue;
      // Ignore back-face hits unless double-sided
      const side = dx * tn.x + dy * tn.y + dz * tn.z;
      if (!tri.doubleSided && side < -r * 0.65) continue;
      const dist = Math.sqrt(distSq);
      let outNx = tn.x, outNy = tn.y, outNz = tn.z;
      if (dist > 1e-8 && side >= 0) {
        outNx = dx / dist; outNy = dy / dist; outNz = dz / dist;
        // Internal-edge smoothing: if touching triangle edge on steep grazing, bias toward face normal if velocity opposes
        if (Math.abs(outNx * tn.x + outNy * tn.y + outNz * tn.z) > 0.96) {
          outNx = tn.x; outNy = tn.y; outNz = tn.z;
        }
      } else if (tri.doubleSided && side < 0) {
        outNx = -tn.x; outNy = -tn.y; outNz = -tn.z;
      }
      // Normal A -> B points INTO triangle (-outN)
      nx = -outNx; ny = -outNy; nz = -outNz;
      const depth = side >= 0 ? r - dist : r + dist;
      const cx = _c2.x + ox, cy = _c2.y + oy, cz = _c2.z + oz;
      addToCluster(outClusters, nx, ny, nz, {
        id: 50000 + tri.id,
        pxA: bodyA.pos.x + nx * r, pyA: bodyA.pos.y + ny * r, pzA: bodyA.pos.z + nz * r,
        pxB: cx, pyB: cy, pzB: cz,
        depth,
      });
      added = true;
    } else if (tA === SHAPE_CAPSULE) {
      const r = bodyA.shape.radius;
      capsuleWorldEnds(bodyA, _p1, _q1);
      _p1.x -= ox; _p1.y -= oy; _p1.z -= oz;
      _q1.x -= ox; _q1.y -= oy; _q1.z -= oz;
      // Check both endpoints + midpoint + closest point on segment to tri plane
      const samples = [_p1, _q1, { x: 0.5 * (_p1.x + _q1.x), y: 0.5 * (_p1.y + _q1.y), z: 0.5 * (_p1.z + _q1.z) }];
      for (let si = 0; si < 3; si++) {
        const sp = samples[si];
        closestPtPointTriangle(sp, tri.a, tri.b, tri.c, _c2);
        const dx = sp.x - _c2.x, dy = sp.y - _c2.y, dz = sp.z - _c2.z;
        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq > r * r + 1e-6) continue;
        const side = dx * tn.x + dy * tn.y + dz * tn.z;
        if (!tri.doubleSided && side < -r * 0.65) continue;
        const dist = Math.sqrt(distSq);
        let outNx = tn.x, outNy = tn.y, outNz = tn.z;
        if (dist > 1e-8 && side >= 0) {
          outNx = dx / dist; outNy = dy / dist; outNz = dz / dist;
        } else if (tri.doubleSided && side < 0) {
          outNx = -tn.x; outNy = -tn.y; outNz = -tn.z;
        }
        nx = -outNx; ny = -outNy; nz = -outNz;
        const depth = side >= 0 ? r - dist : r + dist;
        addToCluster(outClusters, nx, ny, nz, {
          id: 60000 + tri.id * 4 + si,
          pxA: sp.x + ox + nx * r, pyA: sp.y + oy + ny * r, pzA: sp.z + oz + nz * r,
          pxB: _c2.x + ox, pyB: _c2.y + oy, pzB: _c2.z + oz,
          depth,
        });
      }
      // Also check triangle edges against capsule segment for crisp stair-nose hits
      const triPts = [tri.a, tri.b, tri.c];
      for (let ei = 0; ei < 3; ei++) {
        const d2 = closestPtSegmentSegment(_p1, _q1, triPts[ei], triPts[(ei + 1) % 3], _c1, _c2);
        if (d2 <= r * r) {
          const dx = _c1.x - _c2.x, dy = _c1.y - _c2.y, dz = _c1.z - _c2.z;
          const side = dx * tn.x + dy * tn.y + dz * tn.z;
          if (!tri.doubleSided && side < -r * 0.65) continue;
          const dist = Math.sqrt(d2);
          let outNx = tn.x, outNy = tn.y, outNz = tn.z;
          if (dist > 1e-8 && side >= 0) { outNx = dx / dist; outNy = dy / dist; outNz = dz / dist; }
          else if (tri.doubleSided && side < 0) { outNx = -tn.x; outNy = -tn.y; outNz = -tn.z; }
          nx = -outNx; ny = -outNy; nz = -outNz;
          addToCluster(outClusters, nx, ny, nz, {
            id: 65000 + tri.id * 4 + ei,
            pxA: _c1.x + ox + nx * r, pyA: _c1.y + oy + ny * r, pzA: _c1.z + oz + nz * r,
            pxB: _c2.x + ox, pyB: _c2.y + oy, pzB: _c2.z + oz,
            depth: side >= 0 ? r - dist : r + dist,
          });
        }
      }
      void added;
    } else if (tA === SHAPE_BOX || tA === SHAPE_CONVEX) {
      // SAT between convex shape A and triangle slab (thin single-sided face)
      const hit = convexVsTriangle(bodyA, tri, ox, oy, oz);
      if (hit) {
        for (let k = 0; k < hit.count; k++) {
          addToCluster(outClusters, hit.nx, hit.ny, hit.nz, hit.points[k]);
        }
      }
    }
  }

  return outClusters;
}

function addToCluster(clusters, nx, ny, nz, pt) {
  for (let i = 0; i < clusters.length; i++) {
    const cl = clusters[i];
    if (cl.nx * nx + cl.ny * ny + cl.nz * nz > 0.94) {
      // Keep normal normalized gently toward first/deepest contact
      if (pt.depth > cl.maxDepth) {
        cl.maxDepth = pt.depth;
        cl.nx = nx; cl.ny = ny; cl.nz = nz;
      }
      if (cl.points.length < 16) cl.points.push(pt);
      return;
    }
  }
  if (clusters.length < 6) {
    clusters.push({
      id: clusters.length,
      nx, ny, nz,
      maxDepth: pt.depth,
      points: [pt],
    });
  }
}

// Convex/Box vs Triangle fast test:
// 1. Check vertices of A against triangle plane (within triangle prism extruded backward by thickness)
// 2. Check triangle vertices against convex A (handles sharp stair edges poking flat box face!)
function convexVsTriangle(bodyA, tri, ox, oy, oz) {
  const cA = bodyA.shape.type === SHAPE_BOX ? getBoxAsConvex(bodyA.shape) : bodyA.shape;
  const R = bodyA.rotMat;
  const p = bodyA.pos;
  const tn = tri.n;
  const slabThickness = Math.max(0.06, Math.min(0.25, bodyA.shape.minExtent * 0.65));

  // Quick sphere-plane separation reject
  const cDist = (p.x - ox) * tn.x + (p.y - oy) * tn.y + (p.z - oz) * tn.z - tri.d;
  if (cDist > bodyA.shape.boundingRadius + 0.01) return null;
  if (!tri.doubleSided && cDist < -bodyA.shape.boundingRadius - slabThickness) return null;

  // Quick triangle AABB vs bodyA AABB already passed in BVH query.
  // 1. Test triangle plane normal (push A outward along +tn if on front side)
  let minVertDist = Infinity;
  let maxVertDist = -Infinity;
  for (let i = 0; i < cA.verts.length; i++) {
    const v = cA.verts[i];
    const wx = R[0] * v.x + R[1] * v.y + R[2] * v.z + p.x - ox;
    const wy = R[3] * v.x + R[4] * v.y + R[5] * v.z + p.y - oy;
    const wz = R[6] * v.x + R[7] * v.y + R[8] * v.z + p.z - oz;
    const d = wx * tn.x + wy * tn.y + wz * tn.z - tri.d;
    if (d < minVertDist) minVertDist = d;
    if (d > maxVertDist) maxVertDist = d;
  }
  if (minVertDist > 0.002) return null;
  if (maxVertDist < -slabThickness) return null;
  // Ignore deep back-side approach on single-sided triangles
  if (!tri.doubleSided && cDist < -slabThickness * 0.85) return null;

  const sideSign = (tri.doubleSided && cDist < 0) ? -1 : 1;
  const outNx = tn.x * sideSign;
  const outNy = tn.y * sideSign;
  const outNz = tn.z * sideSign;

  // Check if any vertex of A projects inside the triangle (with tiny tolerance)
  const abx = tri.b.x - tri.a.x, aby = tri.b.y - tri.a.y, abz = tri.b.z - tri.a.z;
  const acx = tri.c.x - tri.a.x, acy = tri.c.y - tri.a.y, acz = tri.c.z - tri.a.z;
  const pts = [];

  for (let i = 0; i < cA.verts.length; i++) {
    const v = cA.verts[i];
    const wx = R[0] * v.x + R[1] * v.y + R[2] * v.z + p.x - ox;
    const wy = R[3] * v.x + R[4] * v.y + R[5] * v.z + p.y - oy;
    const wz = R[6] * v.x + R[7] * v.y + R[8] * v.z + p.z - oz;
    const d = (wx * outNx + wy * outNy + wz * outNz) - tri.d * sideSign;
    if (d > 0.002 || d < -slabThickness) continue;
    // Project onto triangle plane and check barycentric coords
    const px = wx - outNx * d;
    const py = wy - outNy * d;
    const pz = wz - outNz * d;
    if (pointInTriangle(px, py, pz, tri.a, tri.b, tri.c, tri.n, 0.004)) {
      pts.push({
        id: 70000 + tri.id * 32 + i,
        pxA: wx + ox, pyA: wy + oy, pzA: wz + oz,
        pxB: px + ox, pyB: py + oy, pzB: pz + oz,
        depth: -d,
      });
    }
  }

  // Also check triangle vertices poking inside convex A (crucial for stair step corners!)
  if (pts.length < 3) {
    const tVerts = [tri.a, tri.b, tri.c];
    for (let vi = 0; vi < 3; vi++) {
      const tv = tVerts[vi];
      const rx = tv.x + ox - p.x, ry = tv.y + oy - p.y, rz = tv.z + oz - p.z;
      const lx = R[0] * rx + R[3] * ry + R[6] * rz;
      const ly = R[1] * rx + R[4] * ry + R[7] * rz;
      const lz = R[2] * rx + R[5] * ry + R[8] * rz;
      let maxF = -Infinity;
      let inside = true;
      for (let fi = 0; fi < cA.faces.length; fi++) {
        const f = cA.faces[fi];
        const fd = lx * f.normal.x + ly * f.normal.y + lz * f.normal.z - f.d;
        if (fd > 0.002) { inside = false; break; }
        if (fd > maxF) maxF = fd;
      }
      if (inside) {
        const depth = Math.min(-maxF, slabThickness);
        const wtx = tv.x + ox, wty = tv.y + oy, wtz = tv.z + oz;
        pts.push({
          id: 80000 + tri.id * 8 + vi,
          pxA: wtx - outNx * depth, pyA: wty - outNy * depth, pzA: wtz - outNz * depth,
          pxB: wtx, pyB: wty, pzB: wtz,
          depth,
        });
      }
    }
  }

  // Clip triangle edges against A faces if still zero points (handles edge-crossing-edge on curved bowl)
  if (pts.length === 0) {
    const tEdges = [[tri.a, tri.b], [tri.b, tri.c], [tri.c, tri.a]];
    const tmpPt = { x: 0, y: 0, z: 0 };
    const worldA = { x: p.x - ox, y: p.y - oy, z: p.z - oz };
    let deepest = -Infinity;
    let bestPt = null;
    for (let ei = 0; ei < 3; ei++) {
      // Closest point on triangle edge to body center in local space
      closestPtPointSegment(worldA, tEdges[ei][0], tEdges[ei][1], tmpPt);
      const rx = tmpPt.x + ox - p.x, ry = tmpPt.y + oy - p.y, rz = tmpPt.z + oz - p.z;
      const lx = R[0] * rx + R[3] * ry + R[6] * rz;
      const ly = R[1] * rx + R[4] * ry + R[7] * rz;
      const lz = R[2] * rx + R[5] * ry + R[8] * rz;
      let inside = true, maxF = -Infinity;
      for (let fi = 0; fi < cA.faces.length; fi++) {
        const f = cA.faces[fi];
        const fd = lx * f.normal.x + ly * f.normal.y + lz * f.normal.z - f.d;
        if (fd > 0.002) { inside = false; break; }
        if (fd > maxF) maxF = fd;
      }
      if (inside && -maxF > deepest) {
        deepest = -maxF;
        bestPt = { x: tmpPt.x + ox, y: tmpPt.y + oy, z: tmpPt.z + oz, depth: Math.min(-maxF, slabThickness) };
      }
    }
    if (bestPt) {
      pts.push({
        id: 85000 + tri.id,
        pxA: bestPt.x - outNx * bestPt.depth, pyA: bestPt.y - outNy * bestPt.depth, pzA: bestPt.z - outNz * bestPt.depth,
        pxB: bestPt.x, pyB: bestPt.y, pzB: bestPt.z,
        depth: bestPt.depth,
      });
    }
  }

  if (pts.length === 0) return null;
  void abx; void aby; void abz; void acx; void acy; void acz;
  return {
    nx: -outNx, ny: -outNy, nz: -outNz, // A -> B points INTO triangle
    count: pts.length,
    points: pts,
  };
}

function pointInTriangle(px, py, pz, a, b, c, n, eps = 0.002) {
  const e0x = b.x - a.x, e0y = b.y - a.y, e0z = b.z - a.z;
  const p0x = px - a.x, p0y = py - a.y, p0z = pz - a.z;
  const c0 = (e0y * p0z - e0z * p0y) * n.x + (e0z * p0x - e0x * p0z) * n.y + (e0x * p0y - e0y * p0x) * n.z;
  if (c0 < -eps) return false;

  const e1x = c.x - b.x, e1y = c.y - b.y, e1z = c.z - b.z;
  const p1x = px - b.x, p1y = py - b.y, p1z = pz - b.z;
  const c1 = (e1y * p1z - e1z * p1y) * n.x + (e1z * p1x - e1x * p1z) * n.y + (e1x * p1y - e1y * p1x) * n.z;
  if (c1 < -eps) return false;

  const e2x = a.x - c.x, e2y = a.y - c.y, e2z = a.z - c.z;
  const p2x = px - c.x, p2y = py - c.y, p2z = pz - c.z;
  const c2 = (e2y * p2z - e2z * p2y) * n.x + (e2z * p2x - e2x * p2z) * n.y + (e2x * p2y - e2y * p2x) * n.z;
  return c2 >= -eps;
}

// ---------- Main Narrowphase Dispatch ----------
// Tests bodyA vs bodyB and guarantees normal points from bodyA -> bodyB.
export function narrowphasePair(res, bodyA, bodyB) {
  const tA = bodyA.shape.type;
  const tB = bodyB.shape.type;
  res.hit = false;
  res.count = 0;

  // Plane pairs (ensure plane is B)
  if (tB === SHAPE_PLANE) {
    const pn = bodyB.shape.normal;
    const pd = bodyB.shape.d;
    if (tA === SHAPE_SPHERE) return sphereVsPlane(res, bodyA, pn, pd);
    if (tA === SHAPE_BOX) return boxVsPlane(res, bodyA, pn, pd);
    if (tA === SHAPE_CAPSULE) return capsuleVsPlane(res, bodyA, pn, pd);
    if (tA === SHAPE_CONVEX) return convexVsPlane(res, bodyA, pn, pd);
    return false;
  }
  if (tA === SHAPE_PLANE) {
    const hit = narrowphasePair(res, bodyB, bodyA);
    if (hit) flipResult(res);
    return hit;
  }

  // Non-trimesh pairs
  if (tA === SHAPE_SPHERE && tB === SHAPE_SPHERE) return sphereVsSphere(res, bodyA, bodyB);
  if (tA === SHAPE_SPHERE && tB === SHAPE_BOX) return sphereVsBox(res, bodyA, bodyB);
  if (tA === SHAPE_BOX && tB === SHAPE_SPHERE) {
    const hit = sphereVsBox(res, bodyB, bodyA);
    if (hit) flipResult(res);
    return hit;
  }
  if (tA === SHAPE_SPHERE && tB === SHAPE_CAPSULE) return sphereVsCapsule(res, bodyA, bodyB);
  if (tA === SHAPE_CAPSULE && tB === SHAPE_SPHERE) {
    const hit = sphereVsCapsule(res, bodyB, bodyA);
    if (hit) flipResult(res);
    return hit;
  }
  if (tA === SHAPE_SPHERE && tB === SHAPE_CONVEX) return sphereVsConvex(res, bodyA, bodyB);
  if (tA === SHAPE_CONVEX && tB === SHAPE_SPHERE) {
    const hit = sphereVsConvex(res, bodyB, bodyA);
    if (hit) flipResult(res);
    return hit;
  }
  if (tA === SHAPE_BOX && tB === SHAPE_BOX) return boxVsBox(res, bodyA, bodyB);
  if (tA === SHAPE_CAPSULE && tB === SHAPE_CAPSULE) return capsuleVsCapsule(res, bodyA, bodyB);
  if (tA === SHAPE_CAPSULE && (tB === SHAPE_BOX || tB === SHAPE_CONVEX)) {
    return capsuleVsBoxOrConvex(res, bodyA, bodyB);
  }
  if ((tA === SHAPE_BOX || tA === SHAPE_CONVEX) && tB === SHAPE_CAPSULE) {
    const hit = capsuleVsBoxOrConvex(res, bodyB, bodyA);
    if (hit) flipResult(res);
    return hit;
  }
  if ((tA === SHAPE_BOX || tA === SHAPE_CONVEX) && (tB === SHAPE_BOX || tB === SHAPE_CONVEX)) {
    return convexVsConvex(res, bodyA, bodyB);
  }
  return false;
}

function flipResult(res) {
  res.nx = -res.nx;
  res.ny = -res.ny;
  res.nz = -res.nz;
  for (let i = 0; i < res.count; i++) {
    const p = res.points[i];
    let t = p.pxA; p.pxA = p.pxB; p.pxB = t;
    t = p.pyA; p.pyA = p.pyB; p.pyB = t;
    t = p.pzA; p.pzA = p.pzB; p.pzB = t;
  }
}

void _swapCands; void _vA;
