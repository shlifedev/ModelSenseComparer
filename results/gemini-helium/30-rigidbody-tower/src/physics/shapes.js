// Collision shapes: Sphere, Box, Capsule, Convex Polyhedron, Static Triangle Mesh (BVH), Plane.

import { v3, v3Cross, v3Dot, v3Norm, v3Sub } from '../math/vec3.js';

export const SHAPE_SPHERE = 0;
export const SHAPE_BOX = 1;
export const SHAPE_CAPSULE = 2;
export const SHAPE_CONVEX = 3;
export const SHAPE_TRIMESH = 4;
export const SHAPE_PLANE = 5;

export function makeSphere(radius) {
  const vol = (4 / 3) * Math.PI * radius * radius * radius;
  return {
    type: SHAPE_SPHERE,
    radius,
    boundingRadius: radius,
    minExtent: radius * 2,
    volume: vol,
    computeInertia(mass) {
      const i = 0.4 * mass * radius * radius;
      return { ix: i, iy: i, iz: i };
    },
  };
}

export function makeBox(hx, hy, hz) {
  const w = hx * 2, h = hy * 2, d = hz * 2;
  const vol = w * h * d;
  const br = Math.sqrt(hx * hx + hy * hy + hz * hz);
  return {
    type: SHAPE_BOX,
    hx, hy, hz,
    boundingRadius: br,
    minExtent: Math.min(w, h, d),
    volume: vol,
    computeInertia(mass) {
      const k = mass / 12;
      return {
        ix: k * (h * h + d * d),
        iy: k * (w * w + d * d),
        iz: k * (w * w + h * h),
      };
    },
  };
}

// Capsule aligned along local Y axis: cylinder half-height `halfHeight` + hemisphere `radius`
export function makeCapsule(radius, halfHeight) {
  const h = halfHeight * 2;
  const cylVol = Math.PI * radius * radius * h;
  const sphVol = (4 / 3) * Math.PI * radius * radius * radius;
  const vol = cylVol + sphVol;
  return {
    type: SHAPE_CAPSULE,
    radius,
    halfHeight,
    boundingRadius: halfHeight + radius,
    minExtent: radius * 2,
    volume: vol,
    computeInertia(mass) {
      const mCyl = mass * (cylVol / vol);
      const mSph = mass * (sphVol / vol);
      const iy = 0.5 * mCyl * radius * radius + 0.4 * mSph * radius * radius;
      const ix = mCyl * (h * h / 12 + radius * radius / 4)
               + mSph * (0.4 * radius * radius + Math.pow(halfHeight + 0.375 * radius, 2));
      return { ix, iy, iz: ix };
    },
  };
}

// Build a convex polyhedron from vertices (in local frame) and triangular/polygonal CCW faces.
// Automatically computes outward face normals, unique edge directions, exact signed-tetrahedron
// volume, centroid re-centering (optional), and bounding radius.
export function makeConvex(rawVerts, rawFaces, recenter = true, tag = 'convex') {
  const verts = rawVerts.map((v) => ({ x: v.x, y: v.y, z: v.z }));

  // Compute centroid & volume using signed tetrahedra from origin
  let vol6 = 0;
  const com = { x: 0, y: 0, z: 0 };
  for (let fi = 0; fi < rawFaces.length; fi++) {
    const face = rawFaces[fi];
    const v0 = verts[face[0]];
    for (let k = 1; k + 1 < face.length; k++) {
      const v1 = verts[face[k]];
      const v2 = verts[face[k + 1]];
      const cx = v1.y * v2.z - v1.z * v2.y;
      const cy = v1.z * v2.x - v1.x * v2.z;
      const cz = v1.x * v2.y - v1.y * v2.x;
      const det = v0.x * cx + v0.y * cy + v0.z * cz;
      vol6 += det;
      com.x += det * (v0.x + v1.x + v2.x);
      com.y += det * (v0.y + v1.y + v2.y);
      com.z += det * (v0.z + v1.z + v2.z);
    }
  }
  const volume = Math.abs(vol6) / 6;
  if (recenter && Math.abs(vol6) > 1e-12) {
    const inv = 1 / (4 * vol6);
    com.x *= inv; com.y *= inv; com.z *= inv;
    for (const v of verts) {
      v.x -= com.x; v.y -= com.y; v.z -= com.z;
    }
  }

  // Ensure CCW outward winding per face and build face metadata
  const faces = [];
  const edgeDirSet = [];
  const edgePairs = [];
  const pairSeen = new Set();

  for (let fi = 0; fi < rawFaces.length; fi++) {
    const idx = rawFaces[fi].slice();
    const a = verts[idx[0]], b = verts[idx[1]], c = verts[idx[2]];
    const e1 = v3Sub(v3(), b, a);
    const e2 = v3Sub(v3(), c, a);
    const n = v3Cross(v3(), e1, e2);
    v3Norm(n, n);
    let d = v3Dot(n, a);
    if (d < 0) {
      idx.reverse();
      n.x = -n.x; n.y = -n.y; n.z = -n.z;
      d = -d;
    }
    faces.push({ indices: idx, normal: n, d });

    for (let k = 0; k < idx.length; k++) {
      const i0 = idx[k];
      const i1 = idx[(k + 1) % idx.length];
      const lo = i0 < i1 ? i0 : i1;
      const hi = i0 < i1 ? i1 : i0;
      const key = (lo << 16) | hi;
      if (!pairSeen.has(key)) {
        pairSeen.add(key);
        edgePairs.push([lo, hi]);
        const dir = v3Sub(v3(), verts[hi], verts[lo]);
        v3Norm(dir, dir);
        // Deduplicate parallel edge directions
        let dup = false;
        for (let j = 0; j < edgeDirSet.length; j++) {
          if (Math.abs(v3Dot(dir, edgeDirSet[j])) > 0.999) {
            dup = true;
            break;
          }
        }
        if (!dup) edgeDirSet.push(dir);
      }
    }
  }

  // Build vertex adjacency & bounding radius + minExtent estimate
  let brSq = 0;
  for (const v of verts) {
    const l2 = v.x * v.x + v.y * v.y + v.z * v.z;
    if (l2 > brSq) brSq = l2;
  }
  const br = Math.sqrt(brSq);
  let minDist = br;
  for (const f of faces) {
    if (f.d < minDist) minDist = f.d;
  }

  // Precompute normalized inertia covariance (unit density) via tetrahedral decomposition
  // Standard formula: for tet (0, a, b, c) with signed volume V,
  // C_ii = V/10 * (a_i^2 + b_i^2 + c_i^2 + a_i b_i + b_i c_i + c_i a_i)
  let c00 = 0, c11 = 0, c22 = 0;
  const signFlip = vol6 < 0 ? -1 : 1;
  for (const f of faces) {
    const a = verts[f.indices[0]];
    for (let k = 1; k + 1 < f.indices.length; k++) {
      const b = verts[f.indices[k]];
      const c = verts[f.indices[k + 1]];
      const det = (a.x * (b.y * c.z - b.z * c.y)
                 + a.y * (b.z * c.x - b.x * c.z)
                 + a.z * (b.x * c.y - b.y * c.x)) * signFlip;
      const vt = det / 60; // (det/6) / 10
      c00 += vt * (a.x * a.x + b.x * b.x + c.x * c.x + a.x * b.x + b.x * c.x + c.x * a.x);
      c11 += vt * (a.y * a.y + b.y * b.y + c.y * c.y + a.y * b.y + b.y * c.y + c.y * a.y);
      c22 += vt * (a.z * a.z + b.z * b.z + c.z * c.z + a.z * b.z + b.z * c.z + c.z * a.z);
    }
  }
  const unitVol = Math.max(volume, 1e-8);
  // Diagonal approximation for clean principal axes (all our built shapes are symmetric along XYZ)
  const ux = Math.max((c11 + c22) / unitVol, br * br * 0.08);
  const uy = Math.max((c00 + c22) / unitVol, br * br * 0.08);
  const uz = Math.max((c00 + c11) / unitVol, br * br * 0.08);

  return {
    type: SHAPE_CONVEX,
    tag,
    verts,
    faces,
    edges: edgeDirSet,
    edgePairs,
    boundingRadius: br,
    minExtent: minDist * 2,
    volume: unitVol,
    unitInertia: { ux, uy, uz },
    computeInertia(mass) {
      return { ix: mass * ux, iy: mass * uy, iz: mass * uz };
    },
  };
}

// Preset convex polyhedron factories (regular tetrahedron, octahedron, pentagonal prism, gem)
export function makeTetrahedron(radius = 0.25) {
  const s = radius / Math.sqrt(3);
  const verts = [
    v3(s, s, s),
    v3(s, -s, -s),
    v3(-s, s, -s),
    v3(-s, -s, s),
  ];
  const faces = [
    [0, 2, 1],
    [0, 1, 3],
    [0, 3, 2],
    [1, 2, 3],
  ];
  return makeConvex(verts, faces, true, 'tetra');
}

export function makeOctahedron(radius = 0.24, stretchY = 1.0) {
  const verts = [
    v3(0, radius * stretchY, 0),
    v3(radius, 0, 0),
    v3(0, 0, radius),
    v3(-radius, 0, 0),
    v3(0, 0, -radius),
    v3(0, -radius * stretchY, 0),
  ];
  const faces = [
    [0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 1, 4],
    [5, 1, 2], [5, 2, 3], [5, 3, 4], [5, 4, 1],
  ];
  return makeConvex(verts, faces, true, 'octa');
}

export function makePrism(sides = 5, radius = 0.22, halfHeight = 0.20) {
  const verts = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    verts.push(v3(Math.cos(a) * radius, -halfHeight, Math.sin(a) * radius));
  }
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    verts.push(v3(Math.cos(a) * radius, halfHeight, Math.sin(a) * radius));
  }
  const faces = [];
  const bot = [];
  const top = [];
  for (let i = 0; i < sides; i++) {
    bot.push(i);
    top.push(sides + sides - 1 - i);
    const next = (i + 1) % sides;
    faces.push([i, sides + i, sides + next, next]);
  }
  faces.push(bot);
  faces.push(top);
  return makeConvex(verts, faces, true, `prism${sides}`);
}

// Convert convex polyhedron face normals & vertices into flat triangulated mesh for rendering
export function makePlane(nx = 0, ny = 1, nz = 0, d = 0) {
  const n = v3Norm(v3(), v3(nx, ny, nz));
  return {
    type: SHAPE_PLANE,
    normal: n,
    d,
    boundingRadius: 1e6,
    minExtent: 1,
    volume: 0,
    computeInertia() { return { ix: 0, iy: 0, iz: 0 }; },
  };
}

// Static triangle mesh with median-split BVH for fast narrowphase & raycast/CCD queries.
// Each triangle: { a, b, c, n, d, ab, ac, minX, minY, minZ, maxX, maxY, maxZ, cx, cy, cz, id, tag }
export function makeTrimesh(rawTriangles, tag = 'trimesh') {
  const tris = [];
  for (let i = 0; i < rawTriangles.length; i++) {
    const rt = rawTriangles[i];
    const a = { x: rt.a.x, y: rt.a.y, z: rt.a.z };
    const b = { x: rt.b.x, y: rt.b.y, z: rt.b.z };
    const c = { x: rt.c.x, y: rt.c.y, z: rt.c.z };
    const ab = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const ac = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
    const n = {
      x: ab.y * ac.z - ab.z * ac.y,
      y: ab.z * ac.x - ab.x * ac.z,
      z: ab.x * ac.y - ab.y * ac.x,
    };
    const nLen = Math.sqrt(n.x * n.x + n.y * n.y + n.z * n.z);
    if (nLen < 1e-10) continue;
    n.x /= nLen; n.y /= nLen; n.z /= nLen;
    if (rt.normal) {
      // Allow caller to enforce intended outward normal orientation
      if (n.x * rt.normal.x + n.y * rt.normal.y + n.z * rt.normal.z < 0) {
        const tmp = { x: b.x, y: b.y, z: b.z };
        b.x = c.x; b.y = c.y; b.z = c.z;
        c.x = tmp.x; c.y = tmp.y; c.z = tmp.z;
        ab.x = b.x - a.x; ab.y = b.y - a.y; ab.z = b.z - a.z;
        ac.x = c.x - a.x; ac.y = c.y - a.y; ac.z = c.z - a.z;
        n.x = -n.x; n.y = -n.y; n.z = -n.z;
      }
    }
    const d = n.x * a.x + n.y * a.y + n.z * a.z;
    tris.push({
      id: tris.length,
      a, b, c, ab, ac, n, d,
      minX: Math.min(a.x, b.x, c.x),
      minY: Math.min(a.y, b.y, c.y),
      minZ: Math.min(a.z, b.z, c.z),
      maxX: Math.max(a.x, b.x, c.x),
      maxY: Math.max(a.y, b.y, c.y),
      maxZ: Math.max(a.z, b.z, c.z),
      cx: (a.x + b.x + c.x) / 3,
      cy: (a.y + b.y + c.y) / 3,
      cz: (a.z + b.z + c.z) / 3,
      doubleSided: !!rt.doubleSided,
    });
  }

  // Build BVH using flat index array
  const indices = new Int32Array(tris.length);
  for (let i = 0; i < tris.length; i++) indices[i] = i;

  const nodes = [];
  function buildNode(start, end) {
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let i = start; i < end; i++) {
      const t = tris[indices[i]];
      if (t.minX < minX) minX = t.minX;
      if (t.minY < minY) minY = t.minY;
      if (t.minZ < minZ) minZ = t.minZ;
      if (t.maxX > maxX) maxX = t.maxX;
      if (t.maxY > maxY) maxY = t.maxY;
      if (t.maxZ > maxZ) maxZ = t.maxZ;
    }
    const nodeIdx = nodes.length;
    const node = { minX, minY, minZ, maxX, maxY, maxZ, left: -1, right: -1, start, end };
    nodes.push(node);
    const count = end - start;
    if (count <= 4) {
      return nodeIdx;
    }
    const ex = maxX - minX, ey = maxY - minY, ez = maxZ - minZ;
    const axis = ex >= ey && ex >= ez ? 0 : (ey >= ez ? 1 : 2);
    // Deterministic slice sort on centroid along longest axis
    const slice = Array.from(indices.subarray(start, end));
    slice.sort((ia, ib) => {
      const ta = tris[ia], tb = tris[ib];
      const ca = axis === 0 ? ta.cx : (axis === 1 ? ta.cy : ta.cz);
      const cb = axis === 0 ? tb.cx : (axis === 1 ? tb.cy : tb.cz);
      return ca !== cb ? ca - cb : ia - ib;
    });
    for (let i = 0; i < slice.length; i++) indices[start + i] = slice[i];
    const mid = start + (count >> 1);
    node.left = buildNode(start, mid);
    node.right = buildNode(mid, end);
    return nodeIdx;
  }

  if (tris.length > 0) buildNode(0, tris.length);
  const root = nodes.length > 0 ? nodes[0] : { minX: 0, minY: 0, minZ: 0, maxX: 0, maxY: 0, maxZ: 0 };

  return {
    type: SHAPE_TRIMESH,
    tag,
    tris,
    indices,
    nodes,
    boundingRadius: Math.hypot(root.maxX - root.minX, root.maxY - root.minY, root.maxZ - root.minZ) * 0.5,
    localBounds: {
      minX: root.minX, minY: root.minY, minZ: root.minZ,
      maxX: root.maxX, maxY: root.maxY, maxZ: root.maxZ,
    },
    minExtent: 0.1,
    volume: 0,
    computeInertia() { return { ix: 0, iy: 0, iz: 0 }; },
  };
}

// Reusable scratch stack for zero-alloc BVH traversal
const _bvhStack = new Int32Array(256);

export function queryTrimeshBVH(shape, minX, minY, minZ, maxX, maxY, maxZ, outTris) {
  outTris.length = 0;
  const nodes = shape.nodes;
  if (nodes.length === 0) return outTris;
  const tris = shape.tris;
  const indices = shape.indices;
  let sp = 0;
  _bvhStack[sp++] = 0;
  while (sp > 0) {
    const ni = _bvhStack[--sp];
    const node = nodes[ni];
    if (maxX < node.minX || minX > node.maxX ||
        maxY < node.minY || minY > node.maxY ||
        maxZ < node.minZ || minZ > node.maxZ) {
      continue;
    }
    if (node.left === -1) {
      for (let i = node.start; i < node.end; i++) {
        const t = tris[indices[i]];
        if (maxX < t.minX || minX > t.maxX ||
            maxY < t.minY || minY > t.maxY ||
            maxZ < t.minZ || minZ > t.maxZ) {
          continue;
        }
        outTris.push(t);
      }
    } else {
      _bvhStack[sp++] = node.right;
      _bvhStack[sp++] = node.left;
    }
  }
  return outTris;
}

// Helper: push a quad (a, b, c, d) in CCW order as two triangles
export function pushQuad(arr, a, b, c, d, normal = null) {
  arr.push({ a, b, c, normal });
  arr.push({ a, b: c, c: d, normal });
}

// Helper: build a staircase static trimesh descending along +X (or +Z)
export function buildStairsTriangles({
  steps = 12,
  width = 4.0,
  stepHeight = 0.28,
  stepRun = 0.55,
  startX = 0,
  startY = 3.36,
  startZ = 0,
  includeLandingTop = 2.0,
  includeLandingBottom = 0,
  direction = 'x', // '+x' descends along +X
}) {
  const tris = [];
  const hw = width * 0.5;
  const pt = (along, y, side) => direction === 'x'
    ? v3(startX + along, y, startZ + side)
    : v3(startX + side, y, startZ + along);
  const dirN = (na, ny, ns) => direction === 'x'
    ? v3(na, ny, ns)
    : v3(ns, ny, na);

  // Top landing
  if (includeLandingTop > 0) {
    const a0 = -includeLandingTop, a1 = 0;
    pushQuad(tris, pt(a0, startY, -hw), pt(a0, startY, hw), pt(a1, startY, hw), pt(a1, startY, -hw), dirN(0, 1, 0));
    // back wall under landing
    pushQuad(tris, pt(a0, 0, hw), pt(a0, 0, -hw), pt(a0, startY, -hw), pt(a0, startY, hw), dirN(-1, 0, 0));
    // sides
    pushQuad(tris, pt(a0, 0, -hw), pt(a1, 0, -hw), pt(a1, startY, -hw), pt(a0, startY, -hw), dirN(0, 0, -1));
    pushQuad(tris, pt(a1, 0, hw), pt(a0, 0, hw), pt(a0, startY, hw), pt(a1, startY, hw), dirN(0, 0, 1));
  }

  // Each step: tread (horizontal) + riser (vertical) + side cheeks
  for (let i = 0; i < steps; i++) {
    const yTop = startY - (i + 1) * stepHeight;
    const yPrev = startY - i * stepHeight;
    const a0 = i * stepRun;
    const a1 = (i + 1) * stepRun;
    // Riser facing +along
    pushQuad(tris, pt(a0, yTop, -hw), pt(a0, yTop, hw), pt(a0, yPrev, hw), pt(a0, yPrev, -hw), dirN(1, 0, 0));
    // Tread facing +Y
    pushQuad(tris, pt(a0, yTop, -hw), pt(a0, yTop, hw), pt(a1, yTop, hw), pt(a1, yTop, -hw), dirN(0, 1, 0));
    // Side walls down to floor (y = min(0, yTop))
    const yBot = Math.min(0, startY - steps * stepHeight);
    if (yTop > yBot + 1e-4) {
      pushQuad(tris, pt(a0, yBot, -hw), pt(a1, yBot, -hw), pt(a1, yTop, -hw), pt(a0, yTop, -hw), dirN(0, 0, -1));
      pushQuad(tris, pt(a1, yBot, hw), pt(a0, yBot, hw), pt(a0, yTop, hw), pt(a1, yTop, hw), dirN(0, 0, 1));
    }
  }

  if (includeLandingBottom > 0) {
    const yEnd = startY - steps * stepHeight;
    const a0 = steps * stepRun, a1 = a0 + includeLandingBottom;
    pushQuad(tris, pt(a0, yEnd, -hw), pt(a0, yEnd, hw), pt(a1, yEnd, hw), pt(a1, yEnd, -hw), dirN(0, 1, 0));
  }

  return tris;
}

// Helper: build a smooth concave bowl (hemisphere + flared rim) as static trimesh
export function buildBowlTriangles({
  radius = 4.6,
  rimHeight = 3.2,
  rings = 12,
  segments = 32,
  centerY = 0.2,
  wallThickness = 0.22,
  includeOuter = false,
}) {
  const tris = [];
  const profile = [];
  // Flat center bottom disc + curved bowl wall + rounded rim lip
  const flatR = radius * 0.28;
  profile.push({ r: 0, y: centerY });
  profile.push({ r: flatR, y: centerY });
  for (let i = 1; i <= rings; i++) {
    const t = i / rings;
    // Smooth cosine/power bowl curve
    const angle = t * (Math.PI * 0.48);
    const r = flatR + (radius - flatR) * Math.sin(angle);
    const y = centerY + rimHeight * (1 - Math.cos(angle));
    profile.push({ r, y });
  }
  // Flared vertical lip
  const last = profile[profile.length - 1];
  profile.push({ r: last.r + 0.16, y: last.y + 0.48 });

  // Inner surface facing inward/upward toward bowl center
  for (let ri = 0; ri < profile.length - 1; ri++) {
    const p0 = profile[ri];
    const p1 = profile[ri + 1];
    for (let si = 0; si < segments; si++) {
      const a0 = (si / segments) * Math.PI * 2;
      const a1 = ((si + 1) / segments) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      const v00 = v3(p0.r * c0, p0.y, p0.r * s0);
      const v01 = v3(p0.r * c1, p0.y, p0.r * s1);
      const v10 = v3(p1.r * c0, p1.y, p1.r * s0);
      const v11 = v3(p1.r * c1, p1.y, p1.r * s1);
      // Outward/inward normal toward bowl axis & upward
      const midA = (a0 + a1) * 0.5;
      const dr = p1.r - p0.r, dy = p1.y - p0.y;
      const norm = v3Norm(v3(), v3(-Math.cos(midA) * dy, dr, -Math.sin(midA) * dy));
      if (p0.r < 1e-6) {
        tris.push({ a: v00, b: v11, c: v10, normal: norm });
      } else {
        pushQuad(tris, v00, v01, v11, v10, norm);
      }
    }
  }

  if (includeOuter) {
    // Optional outer shell for rendering
    const outer = profile.map((p, idx) => ({
      r: idx === 0 ? 0 : p.r + wallThickness,
      y: p.y - (idx < profile.length - 1 ? wallThickness * 0.65 : 0),
    }));
    for (let ri = 0; ri < outer.length - 1; ri++) {
      const p0 = outer[ri];
      const p1 = outer[ri + 1];
      for (let si = 0; si < segments; si++) {
        const a0 = (si / segments) * Math.PI * 2;
        const a1 = ((si + 1) / segments) * Math.PI * 2;
        const c0 = Math.cos(a0), s0 = Math.sin(a0);
        const c1 = Math.cos(a1), s1 = Math.sin(a1);
        const v00 = v3(p0.r * c0, p0.y, p0.r * s0);
        const v01 = v3(p0.r * c1, p0.y, p0.r * s1);
        const v10 = v3(p1.r * c0, p1.y, p1.r * s0);
        const v11 = v3(p1.r * c1, p1.y, p1.r * s1);
        const midA = (a0 + a1) * 0.5;
        const dr = p1.r - p0.r, dy = p1.y - p0.y;
        const norm = v3Norm(v3(), v3(Math.cos(midA) * dy, -dr, Math.sin(midA) * dy));
        if (p0.r < 1e-6) {
          tris.push({ a: v00, b: v10, c: v11, normal: norm });
        } else {
          pushQuad(tris, v00, v10, v11, v01, norm);
        }
      }
    }
    // Rim cap
    const pi = profile[profile.length - 1];
    const po = outer[outer.length - 1];
    for (let si = 0; si < segments; si++) {
      const a0 = (si / segments) * Math.PI * 2;
      const a1 = ((si + 1) / segments) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      pushQuad(
        tris,
        v3(pi.r * c0, pi.y, pi.r * s0),
        v3(pi.r * c1, pi.y, pi.r * s1),
        v3(po.r * c1, po.y, po.r * s1),
        v3(po.r * c0, po.y, po.r * s0),
        v3(0, 1, 0),
      );
    }
  }

  return { tris, profile };
}
