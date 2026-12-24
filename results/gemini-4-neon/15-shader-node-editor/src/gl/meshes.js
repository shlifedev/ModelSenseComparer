// Procedural 3D preview mesh generators (zero external geometry files).
// Meshes: Sphere, Plane, Torus, and Sculpted Fluted Trefoil Knot (high curvature).

function buildWireIndices(triIndices) {
  const edges = new Set();
  const lines = [];
  for (let i = 0; i < triIndices.length; i += 3) {
    const a = triIndices[i], b = triIndices[i + 1], c = triIndices[i + 2];
    const pairs = [[a, b], [b, c], [c, a]];
    for (const [u, v] of pairs) {
      const lo = u < v ? u : v;
      const hi = u < v ? v : u;
      const k = lo * 65536 + hi;
      if (!edges.has(k)) {
        edges.add(k);
        lines.push(lo, hi);
      }
    }
  }
  return new Uint32Array(lines);
}

export function createSphereMesh(segU = 64, segV = 48, radius = 1.08) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let iy = 0; iy <= segV; iy++) {
    const v = iy / segV;
    const phi = v * Math.PI;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    for (let ix = 0; ix <= segU; ix++) {
      const u = ix / segU;
      const theta = u * Math.PI * 2;
      const nx = -Math.cos(theta) * sinP;
      const ny = cosP;
      const nz = Math.sin(theta) * sinP;
      positions.push(nx * radius, ny * radius, nz * radius);
      normals.push(nx, ny, nz);
      uvs.push(u, 1 - v);
    }
  }

  const stride = segU + 1;
  for (let iy = 0; iy < segV; iy++) {
    for (let ix = 0; ix < segU; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const idx = new Uint32Array(indices);
  return {
    name: 'sphere',
    label: '구',
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: idx,
    wireIndices: buildWireIndices(idx),
  };
}

export function createPlaneMesh(seg = 64, size = 2.25) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let iy = 0; iy <= seg; iy++) {
    const v = iy / seg;
    const y = (v - 0.5) * size;
    for (let ix = 0; ix <= seg; ix++) {
      const u = ix / seg;
      const x = (u - 0.5) * size;
      positions.push(x, y, 0);
      normals.push(0, 0, 1);
      uvs.push(u, v);
    }
  }

  const stride = seg + 1;
  for (let iy = 0; iy < seg; iy++) {
    for (let ix = 0; ix < seg; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const idx = new Uint32Array(indices);
  return {
    name: 'plane',
    label: '평면',
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: idx,
    wireIndices: buildWireIndices(idx),
  };
}

export function createTorusMesh(segMajor = 84, segMinor = 42, R = 0.84, r = 0.36) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segMajor; i++) {
    const u = i / segMajor;
    const theta = u * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    for (let j = 0; j <= segMinor; j++) {
      const v = j / segMinor;
      const phi = v * Math.PI * 2;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);

      const x = (R + r * cosP) * cosT;
      const y = r * sinP;
      const z = (R + r * cosP) * sinT;

      const nx = cosP * cosT;
      const ny = sinP;
      const nz = cosP * sinT;

      positions.push(x, y, z);
      normals.push(nx, ny, nz);
      uvs.push(u * 2.0, v);
    }
  }

  const stride = segMinor + 1;
  for (let i = 0; i < segMajor; i++) {
    for (let j = 0; j < segMinor; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const idx = new Uint32Array(indices);
  return {
    name: 'torus',
    label: '토러스',
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: idx,
    wireIndices: buildWireIndices(idx),
  };
}

/**
 * High-curvature Sculpted Fluted Trefoil Knot (p=2, q=3) with helical flutes and
 * finite-difference smooth normals — ideal for inspecting Fresnel, cavities,
 * specular glints, toon outlines, normal perturbation, and dissolve edges.
 */
export function createSculptedKnotMesh(segU = 192, segV = 44) {
  const p = 2;
  const q = 3;
  const scale = 0.56;
  const baseTube = 0.27;

  const curvePos = (t) => {
    const ct = Math.cos(p * t);
    const st = Math.sin(p * t);
    const r = 1.45 + 0.55 * Math.cos(q * t);
    return [
      r * ct * scale,
      0.62 * Math.sin(q * t) * scale,
      r * st * scale,
    ];
  };

  const norm3 = (v) => {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  const cross3 = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];

  const surfacePoint = (u, v) => {
    const t = u * Math.PI * 2;
    const phi = v * Math.PI * 2;
    const eps = 1e-4;
    const c = curvePos(t);
    const cp = curvePos(t + eps);
    const cm = curvePos(t - eps);
    const T = norm3([cp[0] - cm[0], cp[1] - cm[1], cp[2] - cm[2]]);
    // Stable reference normal using radial vector from origin
    const ref = norm3([c[0], c[1] + 0.15, c[2]]);
    const B = norm3(cross3(T, ref));
    const N = norm3(cross3(B, T));

    // Sculpted helical ridges + organic breathing swell along the knot
    const flute = 1.0 + 0.17 * Math.sin(5 * phi + 3 * t) + 0.08 * Math.cos(3 * t);
    const rad = baseTube * flute;
    const cx = Math.cos(phi) * rad;
    const cy = Math.sin(phi) * rad;
    return [
      c[0] + N[0] * cx + B[0] * cy,
      c[1] + N[1] * cx + B[1] * cy,
      c[2] + N[2] * cx + B[2] * cy,
    ];
  };

  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  const du = 1e-4;
  const dv = 1e-4;
  for (let i = 0; i <= segU; i++) {
    const u = i / segU;
    const t = u * Math.PI * 2;
    const center = curvePos(t);
    for (let j = 0; j <= segV; j++) {
      const v = j / segV;
      const pt = surfacePoint(u, v);
      const pu = surfacePoint(u + du, v);
      const pv = surfacePoint(u, v + dv);
      const dU = [pu[0] - pt[0], pu[1] - pt[1], pu[2] - pt[2]];
      const dV = [pv[0] - pt[0], pv[1] - pt[1], pv[2] - pt[2]];
      let n = norm3(cross3(dU, dV));
      // Guarantee outward-pointing normal relative to knot centerline
      const outDir = [pt[0] - center[0], pt[1] - center[1], pt[2] - center[2]];
      if (n[0] * outDir[0] + n[1] * outDir[1] + n[2] * outDir[2] < 0) {
        n = [-n[0], -n[1], -n[2]];
      }
      positions.push(pt[0], pt[1], pt[2]);
      normals.push(n[0], n[1], n[2]);
      uvs.push(u * 3.0, v);
    }
  }

  const stride = segV + 1;
  for (let i = 0; i < segU; i++) {
    for (let j = 0; j < segV; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      // Check triangle winding against vertex normal at `a` so front faces are CCW outward
      const ax = positions[a * 3], ay = positions[a * 3 + 1], az = positions[a * 3 + 2];
      const bx = positions[b * 3] - ax, by = positions[b * 3 + 1] - ay, bz = positions[b * 3 + 2] - az;
      const cx = positions[c * 3] - ax, cy = positions[c * 3 + 1] - ay, cz = positions[c * 3 + 2] - az;
      const fn = cross3([bx, by, bz], [cx, cy, cz]);
      const dotN = fn[0] * normals[a * 3] + fn[1] * normals[a * 3 + 1] + fn[2] * normals[a * 3 + 2];
      if (dotN >= 0) {
        indices.push(a, b, c, b, d, c);
      } else {
        indices.push(a, c, b, b, c, d);
      }
    }
  }

  const idx = new Uint32Array(indices);
  return {
    name: 'knot',
    label: '굴곡 메시',
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: idx,
    wireIndices: buildWireIndices(idx),
  };
}

export function createAllMeshes() {
  return {
    sphere: createSphereMesh(),
    plane: createPlaneMesh(),
    torus: createTorusMesh(),
    knot: createSculptedKnotMesh(),
  };
}
