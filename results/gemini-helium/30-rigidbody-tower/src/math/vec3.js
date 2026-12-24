// Deterministic 3D vector helpers (zero-allocation `out` variants for hot loops).

export function v3(x = 0, y = 0, z = 0) {
  return { x, y, z };
}

export function v3Copy(out, a) {
  out.x = a.x;
  out.y = a.y;
  out.z = a.z;
  return out;
}

export function v3Set(out, x, y, z) {
  out.x = x;
  out.y = y;
  out.z = z;
  return out;
}

export function v3Add(out, a, b) {
  out.x = a.x + b.x;
  out.y = a.y + b.y;
  out.z = a.z + b.z;
  return out;
}

export function v3AddScaled(out, a, b, s) {
  out.x = a.x + b.x * s;
  out.y = a.y + b.y * s;
  out.z = a.z + b.z * s;
  return out;
}

export function v3Sub(out, a, b) {
  out.x = a.x - b.x;
  out.y = a.y - b.y;
  out.z = a.z - b.z;
  return out;
}

export function v3Scale(out, a, s) {
  out.x = a.x * s;
  out.y = a.y * s;
  out.z = a.z * s;
  return out;
}

export function v3Neg(out, a) {
  out.x = -a.x;
  out.y = -a.y;
  out.z = -a.z;
  return out;
}

export function v3Dot(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function v3Cross(out, a, b) {
  const ax = a.x, ay = a.y, az = a.z;
  const bx = b.x, by = b.y, bz = b.z;
  out.x = ay * bz - az * by;
  out.y = az * bx - ax * bz;
  out.z = ax * by - ay * bx;
  return out;
}

export function v3LenSq(a) {
  return a.x * a.x + a.y * a.y + a.z * a.z;
}

export function v3Len(a) {
  return Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
}

export function v3DistSq(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return dx * dx + dy * dy + dz * dz;
}

export function v3Dist(a, b) {
  return Math.sqrt(v3DistSq(a, b));
}

export function v3Norm(out, a) {
  const len = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
  if (len > 1e-12) {
    const inv = 1 / len;
    out.x = a.x * inv;
    out.y = a.y * inv;
    out.z = a.z * inv;
  } else {
    out.x = 0;
    out.y = 0;
    out.z = 0;
  }
  return out;
}

export function v3Basis(n, t1, t2) {
  // Deterministic orthonormal tangent basis from unit normal n
  if (Math.abs(n.y) < 0.85) {
    t1.x = -n.z;
    t1.y = 0;
    t1.z = n.x;
  } else {
    t1.x = 0;
    t1.y = n.z;
    t1.z = -n.y;
  }
  v3Norm(t1, t1);
  v3Cross(t2, n, t1);
  v3Norm(t2, t2);
}

export function v3Lerp(out, a, b, t) {
  out.x = a.x + (b.x - a.x) * t;
  out.y = a.y + (b.y - a.y) * t;
  out.z = a.z + (b.z - a.z) * t;
  return out;
}

export function clamp(x, min, max) {
  return x < min ? min : (x > max ? max : x);
}

// Closest points between segment (p1, q1) and segment (p2, q2)
// Writes c1, c2 and returns squared distance.
export function closestPtSegmentSegment(p1, q1, p2, q2, c1, c2) {
  const d1x = q1.x - p1.x, d1y = q1.y - p1.y, d1z = q1.z - p1.z;
  const d2x = q2.x - p2.x, d2y = q2.y - p2.y, d2z = q2.z - p2.z;
  const rx = p1.x - p2.x, ry = p1.y - p2.y, rz = p1.z - p2.z;
  const a = d1x * d1x + d1y * d1y + d1z * d1z;
  const e = d2x * d2x + d2y * d2y + d2z * d2z;
  const f = d2x * rx + d2y * ry + d2z * rz;
  const EPS = 1e-12;
  let s = 0, t = 0;

  if (a <= EPS && e <= EPS) {
    c1.x = p1.x; c1.y = p1.y; c1.z = p1.z;
    c2.x = p2.x; c2.y = p2.y; c2.z = p2.z;
    return rx * rx + ry * ry + rz * rz;
  }
  if (a <= EPS) {
    s = 0;
    t = clamp(f / e, 0, 1);
  } else {
    const c = d1x * rx + d1y * ry + d1z * rz;
    if (e <= EPS) {
      t = 0;
      s = clamp(-c / a, 0, 1);
    } else {
      const b = d1x * d2x + d1y * d2y + d1z * d2z;
      const denom = a * e - b * b;
      if (denom > 1e-14) {
        s = clamp((b * f - c * e) / denom, 0, 1);
      } else {
        s = 0;
      }
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = clamp(-c / a, 0, 1);
      } else if (t > 1) {
        t = 1;
        s = clamp((b - c) / a, 0, 1);
      }
    }
  }
  c1.x = p1.x + d1x * s;
  c1.y = p1.y + d1y * s;
  c1.z = p1.z + d1z * s;
  c2.x = p2.x + d2x * t;
  c2.y = p2.y + d2y * t;
  c2.z = p2.z + d2z * t;
  const dx = c1.x - c2.x, dy = c1.y - c2.y, dz = c1.z - c2.z;
  return dx * dx + dy * dy + dz * dz;
}

// Closest point on triangle (a, b, c) to point p (Ericson, Real-Time Collision Detection)
export function closestPtPointTriangle(p, a, b, c, out) {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
  const acx = c.x - a.x, acy = c.y - a.y, acz = c.z - a.z;
  const apx = p.x - a.x, apy = p.y - a.y, apz = p.z - a.z;
  const d1 = abx * apx + aby * apy + abz * apz;
  const d2 = acx * apx + acy * apy + acz * apz;
  if (d1 <= 0 && d2 <= 0) {
    out.x = a.x; out.y = a.y; out.z = a.z;
    return out;
  }

  const bpx = p.x - b.x, bpy = p.y - b.y, bpz = p.z - b.z;
  const d3 = abx * bpx + aby * bpy + abz * bpz;
  const d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) {
    out.x = b.x; out.y = b.y; out.z = b.z;
    return out;
  }

  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) {
    const v = d1 / (d1 - d3);
    out.x = a.x + abx * v;
    out.y = a.y + aby * v;
    out.z = a.z + abz * v;
    return out;
  }

  const cpx = p.x - c.x, cpy = p.y - c.y, cpz = p.z - c.z;
  const d5 = abx * cpx + aby * cpy + abz * cpz;
  const d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) {
    out.x = c.x; out.y = c.y; out.z = c.z;
    return out;
  }

  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) {
    const w = d2 / (d2 - d6);
    out.x = a.x + acx * w;
    out.y = a.y + acy * w;
    out.z = a.z + acz * w;
    return out;
  }

  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) {
    const w = (d4 - d3) / ((d4 - d3) + (d5 - d6));
    out.x = b.x + (c.x - b.x) * w;
    out.y = b.y + (c.y - b.y) * w;
    out.z = b.z + (c.z - b.z) * w;
    return out;
  }

  const denom = 1 / (va + vb + vc);
  const v = vb * denom;
  const w = vc * denom;
  out.x = a.x + abx * v + acx * w;
  out.y = a.y + aby * v + acy * w;
  out.z = a.z + abz * v + acz * w;
  return out;
}

export function closestPtPointSegment(p, a, b, out) {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
  const lenSq = abx * abx + aby * aby + abz * abz;
  if (lenSq <= 1e-12) {
    out.x = a.x; out.y = a.y; out.z = a.z;
    return 0;
  }
  const t = clamp(((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / lenSq, 0, 1);
  out.x = a.x + abx * t;
  out.y = a.y + aby * t;
  out.z = a.z + abz * t;
  return t;
}
