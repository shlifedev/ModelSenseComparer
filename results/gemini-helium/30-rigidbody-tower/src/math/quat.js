// Quaternion math (x, y, z, w) with zero-allocation helpers and swing-twist decomposition.

export function qId() {
  return { x: 0, y: 0, z: 0, w: 1 };
}

export function qSet(out, x, y, z, w) {
  out.x = x; out.y = y; out.z = z; out.w = w;
  return out;
}

export function qCopy(out, a) {
  out.x = a.x; out.y = a.y; out.z = a.z; out.w = a.w;
  return out;
}

export function qNorm(out, a) {
  const len = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z + a.w * a.w);
  if (len > 1e-15) {
    const inv = 1 / len;
    out.x = a.x * inv;
    out.y = a.y * inv;
    out.z = a.z * inv;
    out.w = a.w * inv;
  } else {
    out.x = 0; out.y = 0; out.z = 0; out.w = 1;
  }
  return out;
}

export function qConj(out, a) {
  out.x = -a.x; out.y = -a.y; out.z = -a.z; out.w = a.w;
  return out;
}

export function qMul(out, a, b) {
  const ax = a.x, ay = a.y, az = a.z, aw = a.w;
  const bx = b.x, by = b.y, bz = b.z, bw = b.w;
  out.x = aw * bx + ax * bw + ay * bz - az * by;
  out.y = aw * by - ax * bz + ay * bw + az * bx;
  out.z = aw * bz + ax * by - ay * bx + az * bw;
  out.w = aw * bw - ax * bx - ay * by - az * bz;
  return out;
}

export function qFromAxisAngle(out, ax, ay, az, angle) {
  const len = Math.sqrt(ax * ax + ay * ay + az * az);
  if (len < 1e-12) {
    out.x = 0; out.y = 0; out.z = 0; out.w = 1;
    return out;
  }
  const half = angle * 0.5;
  const s = Math.sin(half) / len;
  out.x = ax * s;
  out.y = ay * s;
  out.z = az * s;
  out.w = Math.cos(half);
  return out;
}

export function qFromEulerXYZ(x, y, z) {
  const qx = qFromAxisAngle(qId(), 1, 0, 0, x);
  const qy = qFromAxisAngle(qId(), 0, 1, 0, y);
  const qz = qFromAxisAngle(qId(), 0, 0, 1, z);
  const q = qId();
  qMul(q, qz, qy);
  qMul(q, q, qx);
  return qNorm(q, q);
}

export function qFromEulerYXZ(yaw, pitch, roll) {
  const qy = qFromAxisAngle(qId(), 0, 1, 0, yaw);
  const qx = qFromAxisAngle(qId(), 1, 0, 0, pitch);
  const qz = qFromAxisAngle(qId(), 0, 0, 1, roll);
  const q = qId();
  qMul(q, qy, qx);
  qMul(q, q, qz);
  return qNorm(q, q);
}

// Rotate vector v by unit quaternion q
export function qRotVec(out, q, v) {
  const qx = q.x, qy = q.y, qz = q.z, qw = q.w;
  const vx = v.x, vy = v.y, vz = v.z;
  const tx = 2 * (qy * vz - qz * vy);
  const ty = 2 * (qz * vx - qx * vz);
  const tz = 2 * (qx * vy - qy * vx);
  out.x = vx + qw * tx + (qy * tz - qz * ty);
  out.y = vy + qw * ty + (qz * tx - qx * tz);
  out.z = vz + qw * tz + (qx * ty - qy * tx);
  return out;
}

// Rotate vector v by inverse (conjugate) of unit quaternion q
export function qInvRotVec(out, q, v) {
  const qx = -q.x, qy = -q.y, qz = -q.z, qw = q.w;
  const vx = v.x, vy = v.y, vz = v.z;
  const tx = 2 * (qy * vz - qz * vy);
  const ty = 2 * (qz * vx - qx * vz);
  const tz = 2 * (qx * vy - qy * vx);
  out.x = vx + qw * tx + (qy * tz - qz * ty);
  out.y = vy + qw * ty + (qz * tx - qx * tz);
  out.z = vz + qw * tz + (qx * ty - qy * tx);
  return out;
}

// Integrate q with small world-space rotation vector (omega * dt) using exact exponential map
export function qIntegrateWorldVec(out, q, dx, dy, dz) {
  const angle = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (angle < 1e-14) {
    out.x = q.x; out.y = q.y; out.z = q.z; out.w = q.w;
    return out;
  }
  const half = angle * 0.5;
  const s = Math.sin(half) / angle;
  const wx = dx * s, wy = dy * s, wz = dz * s, ww = Math.cos(half);
  const qx = q.x, qy = q.y, qz = q.z, qw = q.w;
  out.x = ww * qx + wx * qw + wy * qz - wz * qy;
  out.y = ww * qy - wx * qz + wy * qw + wz * qx;
  out.z = ww * qz + wx * qy - wy * qx + wz * qw;
  out.w = ww * qw - wx * qx - wy * qy - wz * qz;
  return qNorm(out, out);
}

// Swing-twist decomposition of q relative to unit twistAxis (in the same frame as q).
// q = swing * twist
export function qSwingTwist(q, twistAxis, swingOut, twistOut) {
  const qx = q.x, qy = q.y, qz = q.z, qw = q.w;
  // Ensure shortest hemisphere for stability
  const sign = qw < 0 ? -1 : 1;
  const rx = qx * sign, ry = qy * sign, rz = qz * sign, rw = qw * sign;
  const proj = rx * twistAxis.x + ry * twistAxis.y + rz * twistAxis.z;
  let tx = twistAxis.x * proj;
  let ty = twistAxis.y * proj;
  let tz = twistAxis.z * proj;
  let tw = rw;
  const tLen = Math.sqrt(tx * tx + ty * ty + tz * tz + tw * tw);
  if (tLen > 1e-12) {
    const inv = 1 / tLen;
    tx *= inv; ty *= inv; tz *= inv; tw *= inv;
  } else {
    tx = 0; ty = 0; tz = 0; tw = 1;
  }
  twistOut.x = tx; twistOut.y = ty; twistOut.z = tz; twistOut.w = tw;
  // swing = q * conj(twist)
  swingOut.x = rw * (-tx) + rx * tw + ry * (-tz) - rz * (-ty);
  swingOut.y = rw * (-ty) - rx * (-tz) + ry * tw + rz * (-tx);
  swingOut.z = rw * (-tz) + rx * (-ty) - ry * (-tx) + rz * tw;
  swingOut.w = rw * tw - rx * (-tx) - ry * (-ty) - rz * (-tz);
  qNorm(swingOut, swingOut);
}

// Write 3x3 rotation matrix (row-major 9 floats) from unit quaternion q
export function qToMat3(out, q) {
  const x = q.x, y = q.y, z = q.z, w = q.w;
  const xx = x * x, yy = y * y, zz = z * z;
  const xy = x * y, xz = x * z, yz = y * z;
  const wx = w * x, wy = w * y, wz = w * z;
  out[0] = 1 - 2 * (yy + zz);
  out[1] = 2 * (xy - wz);
  out[2] = 2 * (xz + wy);
  out[3] = 2 * (xy + wz);
  out[4] = 1 - 2 * (xx + zz);
  out[5] = 2 * (yz - wx);
  out[6] = 2 * (xz - wy);
  out[7] = 2 * (yz + wx);
  out[8] = 1 - 2 * (xx + yy);
  return out;
}

// Write column-major 4x4 matrix from pos + unit quat + scale (for WebGL)
export function qPosScaleToMat4(out, p, q, sx, sy, sz) {
  const x = q.x, y = q.y, z = q.z, w = q.w;
  const xx = x * x, yy = y * y, zz = z * z;
  const xy = x * y, xz = x * z, yz = y * z;
  const wx = w * x, wy = w * y, wz = w * z;

  out[0] = (1 - 2 * (yy + zz)) * sx;
  out[1] = (2 * (xy + wz)) * sx;
  out[2] = (2 * (xz - wy)) * sx;
  out[3] = 0;

  out[4] = (2 * (xy - wz)) * sy;
  out[5] = (1 - 2 * (xx + zz)) * sy;
  out[6] = (2 * (yz + wx)) * sy;
  out[7] = 0;

  out[8] = (2 * (xz + wy)) * sz;
  out[9] = (2 * (yz - wx)) * sz;
  out[10] = (1 - 2 * (xx + yy)) * sz;
  out[11] = 0;

  out[12] = p.x;
  out[13] = p.y;
  out[14] = p.z;
  out[15] = 1;
  return out;
}
