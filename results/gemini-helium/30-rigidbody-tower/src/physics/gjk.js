// GJK distance & closest-points query for convex shapes (Sphere, Box, Capsule, Convex).
// Primarily powers Conservative Advancement CCD and ray/sweep distance bounds.

import { SHAPE_BOX, SHAPE_CAPSULE, SHAPE_CONVEX, SHAPE_SPHERE } from './shapes.js';

export function supportPoint(out, shape, pos, rotMat, dx, dy, dz) {
  // Transform search dir into local space: d_local = R^T * d_world
  const lx = rotMat[0] * dx + rotMat[3] * dy + rotMat[6] * dz;
  const ly = rotMat[1] * dx + rotMat[4] * dy + rotMat[7] * dz;
  const lz = rotMat[2] * dx + rotMat[5] * dy + rotMat[8] * dz;

  let px = 0, py = 0, pz = 0;
  const t = shape.type;
  if (t === SHAPE_SPHERE) {
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (len > 1e-12) {
      const s = shape.radius / len;
      out.x = pos.x + dx * s;
      out.y = pos.y + dy * s;
      out.z = pos.z + dz * s;
    } else {
      out.x = pos.x + shape.radius;
      out.y = pos.y;
      out.z = pos.z;
    }
    return out;
  } else if (t === SHAPE_BOX) {
    px = lx >= 0 ? shape.hx : -shape.hx;
    py = ly >= 0 ? shape.hy : -shape.hy;
    pz = lz >= 0 ? shape.hz : -shape.hz;
  } else if (t === SHAPE_CAPSULE) {
    const len = Math.sqrt(lx * lx + ly * ly + lz * lz);
    if (len > 1e-12) {
      const s = shape.radius / len;
      px = lx * s;
      py = ly * s + (ly >= 0 ? shape.halfHeight : -shape.halfHeight);
      pz = lz * s;
    } else {
      py = shape.halfHeight + shape.radius;
    }
  } else if (t === SHAPE_CONVEX) {
    const verts = shape.verts;
    let best = -Infinity;
    let bi = 0;
    for (let i = 0; i < verts.length; i++) {
      const v = verts[i];
      const dot = v.x * lx + v.y * ly + v.z * lz;
      if (dot > best) {
        best = dot;
        bi = i;
      }
    }
    px = verts[bi].x;
    py = verts[bi].y;
    pz = verts[bi].z;
  }

  out.x = rotMat[0] * px + rotMat[1] * py + rotMat[2] * pz + pos.x;
  out.y = rotMat[3] * px + rotMat[4] * py + rotMat[5] * pz + pos.y;
  out.z = rotMat[6] * px + rotMat[7] * py + rotMat[8] * pz + pos.z;
  return out;
}

// Compute closest distance between two convex shapes at arbitrary transforms.
// Returns { overlapping, distance, nx, ny, nz, pxA, pyA, pzA, pxB, pyB, pzB }.
// Used by Conservative Advancement CCD; returns distance = 0 if overlapping.
export function gjkDistance(shapeA, posA, rotA, shapeB, posB, rotB) {
  const sA = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }];
  const sB = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }];
  const sW = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }];

  // Initial search direction B - A
  let dx = posB.x - posA.x, dy = posB.y - posA.y, dz = posB.z - posA.z;
  if (dx * dx + dy * dy + dz * dz < 1e-12) dx = 1;

  let n = 0;
  const maxIter = 24;
  let lastDistSq = Infinity;

  for (let iter = 0; iter < maxIter; iter++) {
    const a = sA[n], b = sB[n], w = sW[n];
    supportPoint(a, shapeA, posA, rotA, dx, dy, dz);
    supportPoint(b, shapeB, posB, rotB, -dx, -dy, -dz);
    w.x = b.x - a.x;
    w.y = b.y - a.y;
    w.z = b.z - a.z;
    // Wait: Minkowski difference is (B - A), search vector v points from origin toward simplex (closest point).
    // Here d = -v for support? No, we want to minimize distance to origin:
    // If iter === 0, v = w.
    if (iter === 0) {
      dx = -w.x; dy = -w.y; dz = -w.z;
      n = 1;
      lastDistSq = w.x * w.x + w.y * w.y + w.z * w.z;
      if (lastDistSq < 1e-12) {
        return { overlapping: true, distance: 0, nx: 0, ny: 1, nz: 0, pxA: a.x, pyA: a.y, pzA: a.z, pxB: b.x, pyB: b.y, pzB: b.z };
      }
      continue;
    }

    // Check termination: w · d <= 0 means origin is closer than support along d = -v
    const vDotD = -(dx * dx + dy * dy + dz * dz);
    const wDotD = w.x * dx + w.y * dy + w.z * dz;
    // Progress = (-v) · (v - w) = d · (-d - w) ... simpler: along v = -d:
    // vDotV - vDotW = (-dx)*(-dx-wx) + ... = dx*(dx+wx)
    const vx = -dx, vy = -dy, vz = -dz;
    const progress = vx * (vx - w.x) + vy * (vy - w.y) + vz * (vz - w.z);
    if (progress <= 1e-7 * Math.max(1, lastDistSq) || wDotD <= 0 && iter > 20) {
      // Wait: if w is not past the current closest point, we converged!
      if (progress <= 1e-7 * Math.max(1, lastDistSq)) break;
    }

    n++;
    // Closest point on simplex (0..n-1) to origin, updating barycentric & dropping unused vertices
    const res = reduceSimplex(sA, sB, sW, n);
    n = res.n;
    const cx = res.x, cy = res.y, cz = res.z;
    const distSq = cx * cx + cy * cy + cz * cz;
    if (res.containsOrigin || distSq < 1e-10) {
      return { overlapping: true, distance: 0, nx: 0, ny: 1, nz: 0, pxA: posA.x, pyA: posA.y, pzA: posA.z, pxB: posB.x, pyB: posB.y, pzB: posB.z };
    }
    if (distSq >= lastDistSq - 1e-9) {
      break;
    }
    lastDistSq = distSq;
    dx = -cx; dy = -cy; dz = -cz;
    if (n === 4) {
      return { overlapping: true, distance: 0, nx: 0, ny: 1, nz: 0, pxA: posA.x, pyA: posA.y, pzA: posA.z, pxB: posB.x, pyB: posB.y, pzB: posB.z };
    }
  }

  // Recompute closest points from final simplex
  const res = reduceSimplex(sA, sB, sW, n);
  const dist = Math.sqrt(res.x * res.x + res.y * res.y + res.z * res.z);
  const inv = dist > 1e-12 ? 1 / dist : 0;
  // Since w = b - a, normal pointing from A -> B is +w / |w|
  return {
    overlapping: dist < 1e-5,
    distance: dist,
    nx: res.x * inv,
    ny: res.y * inv,
    nz: res.z * inv,
    pxA: res.ax, pyA: res.ay, pzA: res.az,
    pxB: res.bx, pyB: res.by, pzB: res.bz,
  };
}

function reduceSimplex(sA, sB, sW, n) {
  if (n === 1) {
    return {
      n: 1, containsOrigin: false,
      x: sW[0].x, y: sW[0].y, z: sW[0].z,
      ax: sA[0].x, ay: sA[0].y, az: sA[0].z,
      bx: sB[0].x, by: sB[0].y, bz: sB[0].z,
    };
  }
  if (n === 2) {
    return simplexLine(sA, sB, sW, 0, 1);
  }
  if (n === 3) {
    return simplexTri(sA, sB, sW, 0, 1, 2);
  }
  return simplexTet(sA, sB, sW);
}

function setSlot(sA, sB, sW, dst, src) {
  if (dst === src) return;
  sA[dst].x = sA[src].x; sA[dst].y = sA[src].y; sA[dst].z = sA[src].z;
  sB[dst].x = sB[src].x; sB[dst].y = sB[src].y; sB[dst].z = sB[src].z;
  sW[dst].x = sW[src].x; sW[dst].y = sW[src].y; sW[dst].z = sW[src].z;
}

function simplexLine(sA, sB, sW, i0, i1) {
  const a = sW[i0], b = sW[i1];
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
  const lenSq = abx * abx + aby * aby + abz * abz;
  let t = 0;
  if (lenSq > 1e-14) t = -(a.x * abx + a.y * aby + a.z * abz) / lenSq;
  if (t <= 0) {
    setSlot(sA, sB, sW, 0, i0);
    return { n: 1, containsOrigin: false, x: a.x, y: a.y, z: a.z, ax: sA[0].x, ay: sA[0].y, az: sA[0].z, bx: sB[0].x, by: sB[0].y, bz: sB[0].z };
  }
  if (t >= 1) {
    setSlot(sA, sB, sW, 0, i1);
    return { n: 1, containsOrigin: false, x: b.x, y: b.y, z: b.z, ax: sA[0].x, ay: sA[0].y, az: sA[0].z, bx: sB[0].x, by: sB[0].y, bz: sB[0].z };
  }
  const u = 1 - t;
  const ax0 = sA[i0].x, ay0 = sA[i0].y, az0 = sA[i0].z;
  const ax1 = sA[i1].x, ay1 = sA[i1].y, az1 = sA[i1].z;
  const bx0 = sB[i0].x, by0 = sB[i0].y, bz0 = sB[i0].z;
  const bx1 = sB[i1].x, by1 = sB[i1].y, bz1 = sB[i1].z;
  setSlot(sA, sB, sW, 0, i0);
  setSlot(sA, sB, sW, 1, i1);
  return {
    n: 2, containsOrigin: false,
    x: sW[0].x * u + sW[1].x * t,
    y: sW[0].y * u + sW[1].y * t,
    z: sW[0].z * u + sW[1].z * t,
    ax: ax0 * u + ax1 * t, ay: ay0 * u + ay1 * t, az: az0 * u + az1 * t,
    bx: bx0 * u + bx1 * t, by: by0 * u + by1 * t, bz: bz0 * u + bz1 * t,
  };
}

function simplexTri(sA, sB, sW, i0, i1, i2) {
  const a = sW[i0], b = sW[i1], c = sW[i2];
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
  const acx = c.x - a.x, acy = c.y - a.y, acz = c.z - a.z;
  const apx = -a.x, apy = -a.y, apz = -a.z;
  const d1 = abx * apx + aby * apy + abz * apz;
  const d2 = acx * apx + acy * apy + acz * apz;
  if (d1 <= 0 && d2 <= 0) {
    setSlot(sA, sB, sW, 0, i0);
    return { n: 1, containsOrigin: false, x: a.x, y: a.y, z: a.z, ax: sA[0].x, ay: sA[0].y, az: sA[0].z, bx: sB[0].x, by: sB[0].y, bz: sB[0].z };
  }
  const bpx = -b.x, bpy = -b.y, bpz = -b.z;
  const d3 = abx * bpx + aby * bpy + abz * bpz;
  const d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) {
    setSlot(sA, sB, sW, 0, i1);
    return { n: 1, containsOrigin: false, x: b.x, y: b.y, z: b.z, ax: sA[0].x, ay: sA[0].y, az: sA[0].z, bx: sB[0].x, by: sB[0].y, bz: sB[0].z };
  }
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return simplexLine(sA, sB, sW, i0, i1);
  const cpx = -c.x, cpy = -c.y, cpz = -c.z;
  const d5 = abx * cpx + aby * cpy + abz * cpz;
  const d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) {
    setSlot(sA, sB, sW, 0, i2);
    return { n: 1, containsOrigin: false, x: c.x, y: c.y, z: c.z, ax: sA[0].x, ay: sA[0].y, az: sA[0].z, bx: sB[0].x, by: sB[0].y, bz: sB[0].z };
  }
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return simplexLine(sA, sB, sW, i0, i2);
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) return simplexLine(sA, sB, sW, i1, i2);

  const sum = va + vb + vc;
  if (Math.abs(sum) < 1e-14) return simplexLine(sA, sB, sW, i0, i1);
  const inv = 1 / sum;
  const u = va * inv, v = vb * inv, w = vc * inv;
  const ax = sA[i0].x * u + sA[i1].x * v + sA[i2].x * w;
  const ay = sA[i0].y * u + sA[i1].y * v + sA[i2].y * w;
  const az = sA[i0].z * u + sA[i1].z * v + sA[i2].z * w;
  const bx = sB[i0].x * u + sB[i1].x * v + sB[i2].x * w;
  const by = sB[i0].y * u + sB[i1].y * v + sB[i2].y * w;
  const bz = sB[i0].z * u + sB[i1].z * v + sB[i2].z * w;
  const x = a.x * u + b.x * v + c.x * w;
  const y = a.y * u + b.y * v + c.y * w;
  const z = a.z * u + b.z * v + c.z * w;
  // Compact to 0, 1, 2
  if (i0 !== 0 || i1 !== 1 || i2 !== 2) {
    const tmpA = [{ ...sA[i0] }, { ...sA[i1] }, { ...sA[i2] }];
    const tmpB = [{ ...sB[i0] }, { ...sB[i1] }, { ...sB[i2] }];
    const tmpW = [{ ...sW[i0] }, { ...sW[i1] }, { ...sW[i2] }];
    for (let k = 0; k < 3; k++) {
      sA[k].x = tmpA[k].x; sA[k].y = tmpA[k].y; sA[k].z = tmpA[k].z;
      sB[k].x = tmpB[k].x; sB[k].y = tmpB[k].y; sB[k].z = tmpB[k].z;
      sW[k].x = tmpW[k].x; sW[k].y = tmpW[k].y; sW[k].z = tmpW[k].z;
    }
  }
  return { n: 3, containsOrigin: false, x, y, z, ax, ay, az, bx, by, bz };
}

function pointOutsideOfPlane(p, a, b, c, d) {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
  const acx = c.x - a.x, acy = c.y - a.y, acz = c.z - a.z;
  const nx = aby * acz - abz * acy;
  const ny = abz * acx - abx * acz;
  const nz = abx * acy - aby * acx;
  const signp = (p.x - a.x) * nx + (p.y - a.y) * ny + (p.z - a.z) * nz;
  const signd = (d.x - a.x) * nx + (d.y - a.y) * ny + (d.z - a.z) * nz;
  return signp * signd < 0;
}

function simplexTet(sA, sB, sW) {
  const a = sW[0], b = sW[1], c = sW[2], d = sW[3];
  const o = { x: 0, y: 0, z: 0 };
  let best = null;
  let bestD2 = Infinity;
  const faces = [
    [0, 1, 2, 3],
    [0, 2, 3, 1],
    [0, 3, 1, 2],
    [1, 3, 2, 0],
  ];
  let outsideAny = false;
  for (let f = 0; f < 4; f++) {
    const [i0, i1, i2, opp] = faces[f];
    if (pointOutsideOfPlane(o, sW[i0], sW[i1], sW[i2], sW[opp])) {
      outsideAny = true;
      // Copy simplex to scratch before evaluating triangle
      const cA = sA.map((p) => ({ ...p }));
      const cB = sB.map((p) => ({ ...p }));
      const cW = sW.map((p) => ({ ...p }));
      const res = simplexTri(cA, cB, cW, i0, i1, i2);
      const d2 = res.x * res.x + res.y * res.y + res.z * res.z;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = { res, cA, cB, cW };
      }
    }
  }
  if (!outsideAny) {
    return { n: 4, containsOrigin: true, x: 0, y: 0, z: 0, ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0 };
  }
  for (let k = 0; k < best.res.n; k++) {
    sA[k].x = best.cA[k].x; sA[k].y = best.cA[k].y; sA[k].z = best.cA[k].z;
    sB[k].x = best.cB[k].x; sB[k].y = best.cB[k].y; sB[k].z = best.cB[k].z;
    sW[k].x = best.cW[k].x; sW[k].y = best.cW[k].y; sW[k].z = best.cW[k].z;
  }
  return best.res;
}
