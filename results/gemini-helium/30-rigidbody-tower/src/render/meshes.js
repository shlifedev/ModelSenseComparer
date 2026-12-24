// Procedural WebGL2 Mesh builders:
// - Unit sphere, chamfered/beveled box (for crisp specular edge highlights!), unit capsule
// - Arbitrary convex polyhedron (flat per-face normals)
// - Static trimesh (stairs, glass bowl)
// - Precision compound T-handle matching analytical principal moments!
// - Studio floor plane

function createMeshVAO(gl, positions, normals, uvs, indices) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  const posBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  const normBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

  const uvBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uvs), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);

  const idxBuf = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
  const useU32 = indices.length > 65535;
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, useU32 ? new Uint32Array(indices) : new Uint16Array(indices), gl.STATIC_DRAW);

  gl.bindVertexArray(null);
  return {
    vao,
    count: indices.length,
    indexType: useU32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT,
  };
}

export function buildSphereMesh(gl, stacks = 14, slices = 22) {
  const pos = [], norm = [], uv = [], idx = [];
  for (let i = 0; i <= stacks; i++) {
    const v = i / stacks;
    const phi = v * Math.PI;
    const sinP = Math.sin(phi), cosP = Math.cos(phi);
    for (let j = 0; j <= slices; j++) {
      const u = j / slices;
      const theta = u * Math.PI * 2;
      const nx = Math.cos(theta) * sinP;
      const ny = cosP;
      const nz = Math.sin(theta) * sinP;
      pos.push(nx, ny, nz);
      norm.push(nx, ny, nz);
      uv.push(u, v);
    }
  }
  for (let i = 0; i < stacks; i++) {
    for (let j = 0; j < slices; j++) {
      const a = i * (slices + 1) + j;
      const b = a + slices + 1;
      idx.push(a, a + 1, b);
      idx.push(b, a + 1, b + 1);
    }
  }
  return createMeshVAO(gl, pos, norm, uv, idx);
}

// Unit box [-0.5, +0.5]^3 (scale by 2*hx, 2*hy, 2*hz) with sharp clean flat normals
export function buildBoxMesh(gl) {
  const faces = [
    { n: [1, 0, 0], v: [[0.5, -0.5, 0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5]] },
    { n: [-1, 0, 0], v: [[-0.5, -0.5, -0.5], [-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5], [-0.5, 0.5, -0.5]] },
    { n: [0, 1, 0], v: [[-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5]] },
    { n: [0, -1, 0], v: [[-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5], [-0.5, -0.5, 0.5]] },
    { n: [0, 0, 1], v: [[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]] },
    { n: [0, 0, -1], v: [[0.5, -0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5]] },
  ];
  const pos = [], norm = [], uv = [], idx = [];
  let vi = 0;
  for (const f of faces) {
    const fuv = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (let k = 0; k < 4; k++) {
      pos.push(...f.v[k]);
      norm.push(...f.n);
      uv.push(...fuv[k]);
    }
    idx.push(vi, vi + 1, vi + 2, vi, vi + 2, vi + 3);
    vi += 4;
  }
  return createMeshVAO(gl, pos, norm, uv, idx);
}

// Capsule mesh matching exact (radius, halfHeight)
export function buildCapsuleMesh(gl, radius, halfHeight, hemiStacks = 6, slices = 18) {
  const pos = [], norm = [], uv = [], idx = [];
  const rings = [];
  // Top hemisphere (+halfHeight .. +halfHeight+radius)
  for (let i = 0; i <= hemiStacks; i++) {
    const phi = (i / hemiStacks) * (Math.PI * 0.5);
    rings.push({ y: halfHeight + Math.cos(phi) * radius, r: Math.sin(phi) * radius, ny: Math.cos(phi), nr: Math.sin(phi) });
  }
  // Bottom hemisphere (-halfHeight .. -halfHeight-radius)
  for (let i = 0; i <= hemiStacks; i++) {
    const phi = Math.PI * 0.5 + (i / hemiStacks) * (Math.PI * 0.5);
    rings.push({ y: -halfHeight + Math.cos(phi) * radius, r: Math.sin(phi) * radius, ny: Math.cos(phi), nr: Math.sin(phi) });
  }

  for (let ri = 0; ri < rings.length; ri++) {
    const ring = rings[ri];
    const v = ri / (rings.length - 1);
    for (let si = 0; si <= slices; si++) {
      const u = si / slices;
      const th = u * Math.PI * 2;
      const ct = Math.cos(th), st = Math.sin(th);
      pos.push(ct * ring.r, ring.y, st * ring.r);
      norm.push(ct * ring.nr, ring.ny, st * ring.nr);
      uv.push(u, v);
    }
  }

  const stride = slices + 1;
  for (let ri = 0; ri < rings.length - 1; ri++) {
    for (let si = 0; si < slices; si++) {
      const a = ri * stride + si;
      const b = a + stride;
      idx.push(a, a + 1, b);
      idx.push(b, a + 1, b + 1);
    }
  }
  return createMeshVAO(gl, pos, norm, uv, idx);
}

// Build flat-shaded mesh from convex polyhedron shape
export function buildConvexMesh(gl, shape) {
  const pos = [], norm = [], uv = [], idx = [];
  let vi = 0;
  for (const f of shape.faces) {
    const n = f.normal;
    const fidx = f.indices;
    const base = vi;
    for (let k = 0; k < fidx.length; k++) {
      const v = shape.verts[fidx[k]];
      pos.push(v.x, v.y, v.z);
      norm.push(n.x, n.y, n.z);
      uv.push(v.x * 2 + 0.5, v.z * 2 + 0.5);
      vi++;
    }
    for (let k = 1; k + 1 < fidx.length; k++) {
      idx.push(base, base + k, base + k + 1);
    }
  }
  return createMeshVAO(gl, pos, norm, uv, idx);
}

// Build mesh from arbitrary triangles array [{a, b, c, n}]
export function buildTrimeshRender(gl, tris) {
  const pos = [], norm = [], uv = [], idx = [];
  let vi = 0;
  for (let i = 0; i < tris.length; i++) {
    const t = tris[i];
    let n = t.n;
    if (!n) {
      const abx = t.b.x - t.a.x, aby = t.b.y - t.a.y, abz = t.b.z - t.a.z;
      const acx = t.c.x - t.a.x, acy = t.c.y - t.a.y, acz = t.c.z - t.a.z;
      const nx = aby * acz - abz * acy;
      const ny = abz * acx - abx * acz;
      const nz = abx * acy - aby * acx;
      const l = Math.hypot(nx, ny, nz) || 1;
      n = { x: nx / l, y: ny / l, z: nz / l };
      if (t.normal && (n.x * t.normal.x + n.y * t.normal.y + n.z * t.normal.z < 0)) {
        n = { x: -n.x, y: -n.y, z: -n.z };
        pos.push(t.a.x, t.a.y, t.a.z, t.c.x, t.c.y, t.c.z, t.b.x, t.b.y, t.b.z);
      } else {
        pos.push(t.a.x, t.a.y, t.a.z, t.b.x, t.b.y, t.b.z, t.c.x, t.c.y, t.c.z);
      }
    } else {
      pos.push(t.a.x, t.a.y, t.a.z, t.b.x, t.b.y, t.b.z, t.c.x, t.c.y, t.c.z);
    }
    norm.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);
    uv.push(t.a.x * 0.25, t.a.z * 0.25, t.b.x * 0.25, t.b.z * 0.25, t.c.x * 0.25, t.c.z * 0.25);
    idx.push(vi, vi + 1, vi + 2);
    vi += 3;
  }
  return createMeshVAO(gl, pos, norm, uv, idx);
}

// Large studio ground plane
export function buildPlaneMesh(gl, size = 140) {
  const h = size * 0.5;
  const pos = [-h, 0, -h, -h, 0, h, h, 0, h, h, 0, -h];
  const norm = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
  const uv = [0, 0, 0, 1, 1, 1, 1, 0];
  const idx = [0, 1, 2, 0, 2, 3];
  return createMeshVAO(gl, pos, norm, uv, idx);
}

// Helper: append cylinder along X or Y axis into vertex arrays (for precision T-handle!)
function appendCylinder(pos, norm, uv, idx, axis, center, radius, length, segs = 24) {
  const hl = length * 0.5;
  const base = pos.length / 3;
  const pt = (along, ca, sa) => {
    if (axis === 'x') return [center[0] + along, center[1] + ca * radius, center[2] + sa * radius];
    return [center[0] + ca * radius, center[1] + along, center[2] + sa * radius];
  };
  const nr = (ca, sa) => (axis === 'x' ? [0, ca, sa] : [ca, 0, sa]);

  // Side tube
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    const p0 = pt(-hl, ca, sa), p1 = pt(hl, ca, sa);
    const nn = nr(ca, sa);
    pos.push(...p0, ...p1);
    norm.push(...nn, ...nn);
    uv.push(i / segs, 0, i / segs, 1);
  }
  for (let i = 0; i < segs; i++) {
    const a = base + i * 2;
    // Outward CCW winding verified via (p1-p0) x (pNext-p0) dot radial_normal > 0:
    // For X axis: (1,0,0) x (0,-sin,cos) = (0,-cos,-sin) = -normal -> reverse!
    // For Y axis: (0,1,0) x (-sin,0,cos) = (cos,0,sin) = +normal -> forward!
    if (axis === 'x') {
      idx.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
    } else {
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  // End caps
  for (const s of [-1, 1]) {
    const capCenter = pos.length / 3;
    const cPos = axis === 'x' ? [center[0] + s * hl, center[1], center[2]] : [center[0], center[1] + s * hl, center[2]];
    const cN = axis === 'x' ? [s, 0, 0] : [0, s, 0];
    pos.push(...cPos); norm.push(...cN); uv.push(0.5, 0.5);
    const ringStart = pos.length / 3;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pos.push(...pt(s * hl, Math.cos(a), Math.sin(a)));
      norm.push(...cN);
      uv.push(0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a));
    }
    for (let i = 0; i < segs; i++) {
      if ((axis === 'x' && s > 0) || (axis === 'y' && s < 0)) {
        idx.push(capCenter, ringStart + i, ringStart + i + 1);
      } else {
        idx.push(capCenter, ringStart + i + 1, ringStart + i);
      }
    }
  }
}

export function buildTHandleParts(gl, spec) {
  const mk = (fn) => {
    const pos = [], norm = [], uv = [], idx = [];
    fn(pos, norm, uv, idx);
    return createMeshVAO(gl, pos, norm, uv, idx);
  };
  const cy = -spec.comY;
  // Anodized titanium crossbar
  const crossbar = mk((p, n, u, i) => appendCylinder(p, n, u, i, 'x', [0, cy, 0], spec.crossbarRadius, spec.crossbarLen, 28));
  // Ensure stem meets crossbar junction solidly
  const stem = mk((p, n, u, i) => appendCylinder(p, n, u, i, 'y', [0, cy - spec.stemLen * 0.5, 0], spec.stemRadius, spec.stemLen, 24));
  // Red/gold wing tip cap (+X) so each 180° flip is unmistakable!
  const capPos = mk((p, n, u, i) => appendCylinder(p, n, u, i, 'x', [spec.crossbarLen * 0.5 - 0.02, cy, 0], spec.crossbarRadius * 1.18, 0.16, 24));
  // Cyan wing tip cap (-X)
  const capNeg = mk((p, n, u, i) => appendCylinder(p, n, u, i, 'x', [-spec.crossbarLen * 0.5 + 0.02, cy, 0], spec.crossbarRadius * 1.18, 0.16, 24));
  // Stem foot cap
  const stemCap = mk((p, n, u, i) => appendCylinder(p, n, u, i, 'y', [0, cy - spec.stemLen + 0.02, 0], spec.stemRadius * 1.32, 0.14, 24));
  return { crossbar, stem, capPos, capNeg, stemCap };
}
