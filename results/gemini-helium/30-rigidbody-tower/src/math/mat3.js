// Row-major 3x3 matrix operations (Float64Array(9))

export function m3Identity(out) {
  out[0] = 1; out[1] = 0; out[2] = 0;
  out[3] = 0; out[4] = 1; out[5] = 0;
  out[6] = 0; out[7] = 0; out[8] = 1;
  return out;
}

export function m3MulVec(out, m, v) {
  const vx = v.x, vy = v.y, vz = v.z;
  out.x = m[0] * vx + m[1] * vy + m[2] * vz;
  out.y = m[3] * vx + m[4] * vy + m[5] * vz;
  out.z = m[6] * vx + m[7] * vy + m[8] * vz;
  return out;
}

export function m3Mul(out, a, b) {
  const a00 = a[0], a01 = a[1], a02 = a[2];
  const a10 = a[3], a11 = a[4], a12 = a[5];
  const a20 = a[6], a21 = a[7], a22 = a[8];
  const b00 = b[0], b01 = b[1], b02 = b[2];
  const b10 = b[3], b11 = b[4], b12 = b[5];
  const b20 = b[6], b21 = b[7], b22 = b[8];
  out[0] = a00 * b00 + a01 * b10 + a02 * b20;
  out[1] = a00 * b01 + a01 * b11 + a02 * b21;
  out[2] = a00 * b02 + a01 * b12 + a02 * b22;
  out[3] = a10 * b00 + a11 * b10 + a12 * b20;
  out[4] = a10 * b01 + a11 * b11 + a12 * b21;
  out[5] = a10 * b02 + a11 * b12 + a12 * b22;
  out[6] = a20 * b00 + a21 * b10 + a22 * b20;
  out[7] = a20 * b01 + a21 * b11 + a22 * b21;
  out[8] = a20 * b02 + a21 * b12 + a22 * b22;
  return out;
}

// Compute R * diag(dx, dy, dz) * R^T directly into symmetric 3x3 matrix out
export function m3TransformDiagInertia(out, R, dx, dy, dz) {
  const r00 = R[0], r01 = R[1], r02 = R[2];
  const r10 = R[3], r11 = R[4], r12 = R[5];
  const r20 = R[6], r21 = R[7], r22 = R[8];
  const a00 = r00 * dx, a01 = r01 * dy, a02 = r02 * dz;
  const a10 = r10 * dx, a11 = r11 * dy, a12 = r12 * dz;
  const a20 = r20 * dx, a21 = r21 * dy, a22 = r22 * dz;
  out[0] = a00 * r00 + a01 * r01 + a02 * r02;
  out[1] = a00 * r10 + a01 * r11 + a02 * r12;
  out[2] = a00 * r20 + a01 * r21 + a02 * r22;
  out[3] = out[1];
  out[4] = a10 * r10 + a11 * r11 + a12 * r12;
  out[5] = a10 * r20 + a11 * r21 + a12 * r22;
  out[6] = out[2];
  out[7] = out[5];
  out[8] = a20 * r20 + a21 * r21 + a22 * r22;
  return out;
}

// Invert 3x3 matrix out = inv(m); returns false if singular
export function m3Invert(out, m) {
  const a00 = m[0], a01 = m[1], a02 = m[2];
  const a10 = m[3], a11 = m[4], a12 = m[5];
  const a20 = m[6], a21 = m[7], a22 = m[8];
  const b01 = a22 * a11 - a12 * a21;
  const b11 = -a22 * a10 + a12 * a20;
  const b21 = a21 * a10 - a11 * a20;
  const det = a00 * b01 + a01 * b11 + a02 * b21;
  if (Math.abs(det) < 1e-18) {
    m3Identity(out);
    return false;
  }
  const inv = 1 / det;
  out[0] = b01 * inv;
  out[1] = (-a22 * a01 + a02 * a21) * inv;
  out[2] = (a12 * a01 - a02 * a11) * inv;
  out[3] = b11 * inv;
  out[4] = (a22 * a00 - a02 * a20) * inv;
  out[5] = (-a12 * a00 + a02 * a10) * inv;
  out[6] = b21 * inv;
  out[7] = (-a21 * a00 + a01 * a20) * inv;
  out[8] = (a11 * a00 - a01 * a10) * inv;
  return true;
}

// Compute out = R * M_local * R^T for arbitrary symmetric 3x3 M_local
export function m3Congruence(out, R, M) {
  const t00 = R[0] * M[0] + R[1] * M[3] + R[2] * M[6];
  const t01 = R[0] * M[1] + R[1] * M[4] + R[2] * M[7];
  const t02 = R[0] * M[2] + R[1] * M[5] + R[2] * M[8];
  const t10 = R[3] * M[0] + R[4] * M[3] + R[5] * M[6];
  const t11 = R[3] * M[1] + R[4] * M[4] + R[5] * M[7];
  const t12 = R[3] * M[2] + R[4] * M[5] + R[5] * M[8];
  const t20 = R[6] * M[0] + R[7] * M[3] + R[8] * M[6];
  const t21 = R[6] * M[1] + R[7] * M[4] + R[8] * M[7];
  const t22 = R[6] * M[2] + R[7] * M[5] + R[8] * M[8];
  out[0] = t00 * R[0] + t01 * R[1] + t02 * R[2];
  out[1] = t00 * R[3] + t01 * R[4] + t02 * R[5];
  out[2] = t00 * R[6] + t01 * R[7] + t02 * R[8];
  out[3] = t10 * R[0] + t11 * R[1] + t12 * R[2];
  out[4] = t10 * R[3] + t11 * R[4] + t12 * R[5];
  out[5] = t10 * R[6] + t11 * R[7] + t12 * R[8];
  out[6] = t20 * R[0] + t21 * R[1] + t22 * R[2];
  out[7] = t20 * R[3] + t21 * R[4] + t22 * R[5];
  out[8] = t20 * R[6] + t21 * R[7] + t22 * R[8];
  return out;
}

// Compute effective inverse mass scalar for a linear impulse along axis `n` at lever arm `r`
// invM + (r × n)^T * invI * (r × n)
export function m3AngularTerm(invI, rx, ry, rz, nx, ny, nz) {
  const cx = ry * nz - rz * ny;
  const cy = rz * nx - rx * nz;
  const cz = rx * ny - ry * nx;
  const ix = invI[0] * cx + invI[1] * cy + invI[2] * cz;
  const iy = invI[3] * cx + invI[4] * cy + invI[5] * cz;
  const iz = invI[6] * cx + invI[7] * cy + invI[8] * cz;
  return cx * ix + cy * iy + cz * iz;
}
