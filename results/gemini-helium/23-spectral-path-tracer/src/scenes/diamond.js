// Geometrically exact Tolkowsky Round Brilliant-Cut Diamond (57 facets + thin girdle)
// Built as a closed watertight manifold mesh with flat facet normals (unshared verts per triangle).

import { v3, v3Sub, v3Cross, v3Norm, v3RotX, v3RotY, v3RotZ, signedVolumeOfMesh } from '../math/vec.js';
import { buildBVH } from '../math/bvh.js';

export function createDiamondMesh({
  scale = 0.62,
  tiltX = 0.24,      // subtle jewelry macro presentation tilt (~13.8°)
  tiltZ = -0.14,
  yaw = 0.35,
  restY = 0.0,       // world Y height of floor/table surface
  tableFrac = 0.54,  // table diameter / girdle diameter (classic 53-56%)
  crownHeightFrac = 0.162,   // crown height / diameter (Tolkowsky 16.2%)
  pavilionDepthFrac = 0.431, // pavilion depth / diameter (Tolkowsky 43.1%)
  girdleThicknessFrac = 0.018, // thin faceted girdle / diameter
  lowerGirdleFrac = 0.76,    // lower halves reach 76% from girdle to culet
} = {}) {
  const Rg = 1.0;
  const diam = 2.0 * Rg;
  const hg = girdleThicknessFrac * diam;
  const yGirdleTop = 0.5 * hg;
  const yGirdleBot = -0.5 * hg;
  const hc = crownHeightFrac * diam;
  const hp = pavilionDepthFrac * diam;
  const yTable = yGirdleTop + hc;
  const yCulet = yGirdleBot - hp;
  const Rt = tableFrac * Rg;

  const cos225 = Math.cos(Math.PI / 8.0);

  // Coplanar star-bezel junction midway up the crown
  const yStar = 0.5 * (yTable + yGirdleTop);
  const Rs = (0.5 * (Rg + Rt)) / cos225;

  // Coplanar lower-girdle junction along pavilion main plane
  const yLower = yGirdleBot + lowerGirdleFrac * (yCulet - yGirdleBot);
  const Rl = ((1.0 - lowerGirdleFrac) * Rg) / cos225;

  const polar = (r, y, deg) => {
    const a = (deg * Math.PI) / 180.0;
    return v3(r * Math.cos(a), y, r * Math.sin(a));
  };

  // Rings (8-fold symmetry, 16 girdle points)
  const T = [];   // 8 table vertices (0, 45, 90, ...)
  const S = [];   // 8 star-bezel vertices (22.5, 67.5, ...)
  const Gt = [];  // 16 upper girdle vertices (0, 22.5, 45, ...)
  const Gb = [];  // 16 lower girdle vertices
  const L = [];   // 8 lower pavilion vertices (22.5, 67.5, ...)

  for (let i = 0; i < 8; i++) {
    T.push(polar(Rt, yTable, i * 45.0));
    S.push(polar(Rs, yStar, i * 45.0 + 22.5));
    L.push(polar(Rl, yLower, i * 45.0 + 22.5));
  }
  for (let i = 0; i < 16; i++) {
    Gt.push(polar(Rg, yGirdleTop, i * 22.5));
    Gb.push(polar(Rg, yGirdleBot, i * 22.5));
  }
  const tableCenter = v3(0, yTable, 0);
  const culet = v3(0, yCulet, 0);

  // Collect outward CCW triangles
  const rawTris = [];
  const pushOrientedTri = (a, b, c, expectedOutDir) => {
    const n = v3Cross(v3Sub(b, a), v3Sub(c, a));
    const dot = n[0] * expectedOutDir[0] + n[1] * expectedOutDir[1] + n[2] * expectedOutDir[2];
    if (dot >= 0) {
      rawTris.push([a, b, c]);
    } else {
      rawTris.push([a, c, b]);
    }
  };

  // 1. Table (8 triangles forming flat octagon)
  for (let i = 0; i < 8; i++) {
    const ni = (i + 1) % 8;
    pushOrientedTri(tableCenter, T[ni], T[i], v3(0, 1, 0));
  }

  // 2. Crown: 8 stars, 8 bezel kites (16 coplanar tris), 16 upper girdle facets
  for (let i = 0; i < 8; i++) {
    const ni = (i + 1) % 8;
    const pi = (i + 7) % 8;
    const gMain = 2 * i;
    const gRight = (2 * i + 1) % 16;
    const gLeft = (2 * i + 15) % 16;
    const gNextMain = (2 * i + 2) % 16;

    // Outward centroid direction helper (solid is convex!)
    const outOf = (a, b, c) =>
      v3((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3);

    // Star facet between T[i], T[ni], S[i]
    pushOrientedTri(T[i], T[ni], S[i], outOf(T[i], T[ni], S[i]));

    // Bezel kite at i: T[i], S[i], Gt[gMain], S[pi]
    pushOrientedTri(T[i], S[i], Gt[gMain], outOf(T[i], S[i], Gt[gMain]));
    pushOrientedTri(T[i], Gt[gMain], S[pi], outOf(T[i], Gt[gMain], S[pi]));

    // Two upper girdle facets flanking S[i]
    pushOrientedTri(S[i], Gt[gMain], Gt[gRight], outOf(S[i], Gt[gMain], Gt[gRight]));
    pushOrientedTri(S[i], Gt[gRight], Gt[gNextMain], outOf(S[i], Gt[gRight], Gt[gNextMain]));

    // Unused gLeft handled by previous i's gRight
    void gLeft;
  }

  // 3. Thin faceted girdle (16 quads = 32 triangles)
  for (let i = 0; i < 16; i++) {
    const ni = (i + 1) % 16;
    const out = v3(
      0.5 * (Gt[i][0] + Gt[ni][0]),
      0,
      0.5 * (Gt[i][2] + Gt[ni][2])
    );
    pushOrientedTri(Gt[i], Gt[ni], Gb[ni], out);
    pushOrientedTri(Gt[i], Gb[ni], Gb[i], out);
  }

  // 4. Pavilion: 8 main kites (16 coplanar tris), 16 lower girdle facets
  for (let i = 0; i < 8; i++) {
    const pi = (i + 7) % 8;
    const gMain = 2 * i;
    const gRight = (2 * i + 1) % 16;
    const gNextMain = (2 * i + 2) % 16;

    const outOf = (a, b, c) =>
      v3((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3);

    // Pavilion main kite at i: Gb[gMain], L[i], culet, L[pi]
    pushOrientedTri(Gb[gMain], culet, L[i], outOf(Gb[gMain], culet, L[i]));
    pushOrientedTri(Gb[gMain], L[pi], culet, outOf(Gb[gMain], L[pi], culet));

    // Two lower girdle facets flanking L[i]
    pushOrientedTri(L[i], Gb[gRight], Gb[gMain], outOf(L[i], Gb[gRight], Gb[gMain]));
    pushOrientedTri(L[i], Gb[gNextMain], Gb[gRight], outOf(L[i], Gb[gNextMain], Gb[gRight]));
  }

  // Transform vertices: scale, rotate (tilt so diamond rests naturally on its pavilion side OR gentle macro angle)
  const xform = (p) => {
    let q = [p[0] * scale, p[1] * scale, p[2] * scale];
    q = v3RotY(q, yaw);
    q = v3RotX(q, tiltX);
    q = v3RotZ(q, tiltZ);
    return q;
  };

  let minY = Infinity;
  const transformed = rawTris.map((tri) => {
    const t = [xform(tri[0]), xform(tri[1]), xform(tri[2])];
    for (const v of t) if (v[1] < minY) minY = v[1];
    return t;
  });

  // Shift so lowest vertex sits cleanly on restY (plus tiny 0.002 lift against z-fighting on floor plane)
  const shiftY = restY + 0.0015 - minY;
  const triCount = transformed.length;
  const vertCount = triCount * 3;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const indices = new Uint32Array(vertCount);
  const matIds = new Uint32Array(triCount);

  for (let t = 0; t < triCount; t++) {
    const a = transformed[t][0], b = transformed[t][1], c = transformed[t][2];
    const pa = [a[0], a[1] + shiftY, a[2]];
    const pb = [b[0], b[1] + shiftY, b[2]];
    const pc = [c[0], c[1] + shiftY, c[2]];
    const fn = v3Norm(v3Cross(v3Sub(pb, pa), v3Sub(pc, pa)));
    const verts = [pa, pb, pc];
    for (let k = 0; k < 3; k++) {
      const vi = t * 3 + k;
      positions[vi * 3] = verts[k][0];
      positions[vi * 3 + 1] = verts[k][1];
      positions[vi * 3 + 2] = verts[k][2];
      normals[vi * 3] = fn[0];
      normals[vi * 3 + 1] = fn[1];
      normals[vi * 3 + 2] = fn[2];
      indices[vi] = vi;
    }
    matIds[t] = 0; // Diamond material ID 0
  }

  // Build BVH & reorder indices
  const bvh = buildBVH(positions, indices);
  const orderedIndices = new Uint32Array(triCount * 3);
  const orderedMatIds = new Uint32Array(triCount);
  for (let i = 0; i < triCount; i++) {
    const origT = bvh.triOrder[i];
    orderedIndices[i * 3] = indices[origT * 3];
    orderedIndices[i * 3 + 1] = indices[origT * 3 + 1];
    orderedIndices[i * 3 + 2] = indices[origT * 3 + 2];
    orderedMatIds[i] = matIds[origT];
  }

  // Compute centroid for camera framing & photon aiming
  const bMin = bvh.bounds.min, bMax = bvh.bounds.max;
  const center = [
    0.5 * (bMin[0] + bMax[0]),
    0.5 * (bMin[1] + bMax[1]),
    0.5 * (bMin[2] + bMax[2]),
  ];

  // Signed volume check (must be > 0 for outward CCW normals)
  const volume = signedVolumeOfMesh(positions, indices);

  return {
    name: 'Tolkowsky Round Brilliant-Cut Diamond (57 facets)',
    positions,
    normals,
    indices: orderedIndices,
    matIds: orderedMatIds,
    bvh,
    triCount,
    vertCount,
    center,
    volume,
    bounds: bvh.bounds,
    rawPositions: positions,
    rawIndices: indices,
  };
}
