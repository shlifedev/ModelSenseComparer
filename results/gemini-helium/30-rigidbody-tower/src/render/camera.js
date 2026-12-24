// Smooth damped Orbit Camera + Projection/View matrix math + ray unprojection.

import { clamp } from '../math/vec3.js';

export function mat4Identity(out) {
  out.fill(0);
  out[0] = 1; out[5] = 1; out[10] = 1; out[15] = 1;
  return out;
}

export function mat4Mul(out, a, b) {
  const res = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      res[c * 4 + r] =
        a[0 * 4 + r] * b[c * 4 + 0] +
        a[1 * 4 + r] * b[c * 4 + 1] +
        a[2 * 4 + r] * b[c * 4 + 2] +
        a[3 * 4 + r] * b[c * 4 + 3];
    }
  }
  out.set(res);
  return out;
}

export function mat4Perspective(out, fovDeg, aspect, near, far) {
  const f = 1 / Math.tan((fovDeg * Math.PI) / 360);
  const nf = 1 / (near - far);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}

export function mat4Ortho(out, l, r, b, t, n, f) {
  out.fill(0);
  out[0] = 2 / (r - l);
  out[5] = 2 / (t - b);
  out[10] = -2 / (f - n);
  out[12] = -(r + l) / (r - l);
  out[13] = -(t + b) / (t - b);
  out[14] = -(f + n) / (f - n);
  out[15] = 1;
  return out;
}

export function mat4LookAt(out, eye, target, up = { x: 0, y: 1, z: 0 }) {
  let zx = eye.x - target.x, zy = eye.y - target.y, zz = eye.z - target.z;
  let zl = Math.hypot(zx, zy, zz) || 1;
  zx /= zl; zy /= zl; zz /= zl;
  let xx = up.y * zz - up.z * zy;
  let xy = up.z * zx - up.x * zz;
  let xz = up.x * zy - up.y * zx;
  let xl = Math.hypot(xx, xy, xz) || 1;
  xx /= xl; xy /= xl; xz /= xl;
  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;
  out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
  out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
  out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
  out[12] = -(xx * eye.x + xy * eye.y + xz * eye.z);
  out[13] = -(yx * eye.x + yy * eye.y + yz * eye.z);
  out[14] = -(zx * eye.x + zy * eye.y + zz * eye.z);
  out[15] = 1;
  return out;
}

export function mat4Invert(out, m) {
  const inv = new Float32Array(16);
  inv[0] = m[5]*m[10]*m[15] - m[5]*m[11]*m[14] - m[9]*m[6]*m[15] + m[9]*m[7]*m[14] + m[13]*m[6]*m[11] - m[13]*m[7]*m[10];
  inv[4] = -m[4]*m[10]*m[15] + m[4]*m[11]*m[14] + m[8]*m[6]*m[15] - m[8]*m[7]*m[14] - m[12]*m[6]*m[11] + m[12]*m[7]*m[10];
  inv[8] = m[4]*m[9]*m[15] - m[4]*m[11]*m[13] - m[8]*m[5]*m[15] + m[8]*m[7]*m[13] + m[12]*m[5]*m[11] - m[12]*m[7]*m[9];
  inv[12] = -m[4]*m[9]*m[14] + m[4]*m[10]*m[13] + m[8]*m[5]*m[14] - m[8]*m[6]*m[13] - m[12]*m[5]*m[10] + m[12]*m[6]*m[9];
  inv[1] = -m[1]*m[10]*m[15] + m[1]*m[11]*m[14] + m[9]*m[2]*m[15] - m[9]*m[3]*m[14] - m[13]*m[2]*m[11] + m[13]*m[3]*m[10];
  inv[5] = m[0]*m[10]*m[15] - m[0]*m[11]*m[14] - m[8]*m[2]*m[15] + m[8]*m[3]*m[14] + m[12]*m[2]*m[11] - m[12]*m[3]*m[10];
  inv[9] = -m[0]*m[9]*m[15] + m[0]*m[11]*m[13] + m[8]*m[1]*m[15] - m[8]*m[3]*m[13] - m[12]*m[1]*m[11] + m[12]*m[3]*m[9];
  inv[13] = m[0]*m[9]*m[14] - m[0]*m[10]*m[13] - m[8]*m[1]*m[14] + m[8]*m[2]*m[13] + m[12]*m[1]*m[10] - m[12]*m[2]*m[9];
  inv[2] = m[1]*m[6]*m[15] - m[1]*m[7]*m[14] - m[5]*m[2]*m[15] + m[5]*m[3]*m[14] + m[13]*m[2]*m[7] - m[13]*m[3]*m[6];
  inv[6] = -m[0]*m[6]*m[15] + m[0]*m[7]*m[14] + m[4]*m[2]*m[15] - m[4]*m[3]*m[14] - m[12]*m[2]*m[7] + m[12]*m[3]*m[6];
  inv[10] = m[0]*m[5]*m[15] - m[0]*m[7]*m[13] - m[4]*m[1]*m[15] + m[4]*m[3]*m[13] + m[12]*m[1]*m[7] - m[12]*m[3]*m[5];
  inv[14] = -m[0]*m[5]*m[14] + m[0]*m[6]*m[13] + m[4]*m[1]*m[14] - m[4]*m[2]*m[13] - m[12]*m[1]*m[6] + m[12]*m[2]*m[5];
  inv[3] = -m[1]*m[6]*m[11] + m[1]*m[7]*m[10] + m[5]*m[2]*m[11] - m[5]*m[3]*m[10] - m[9]*m[2]*m[7] + m[9]*m[3]*m[6];
  inv[7] = m[0]*m[6]*m[11] - m[0]*m[7]*m[10] - m[4]*m[2]*m[11] + m[4]*m[3]*m[10] + m[8]*m[2]*m[7] - m[8]*m[3]*m[6];
  inv[11] = -m[0]*m[5]*m[11] + m[0]*m[7]*m[9] + m[4]*m[1]*m[11] - m[4]*m[3]*m[9] - m[8]*m[1]*m[7] + m[8]*m[3]*m[5];
  inv[15] = m[0]*m[5]*m[10] - m[0]*m[6]*m[9] - m[4]*m[1]*m[10] + m[4]*m[2]*m[9] + m[8]*m[1]*m[6] - m[8]*m[2]*m[5];
  const det = m[0]*inv[0] + m[1]*inv[4] + m[2]*inv[8] + m[3]*inv[12];
  if (Math.abs(det) < 1e-12) return false;
  const id = 1 / det;
  for (let i = 0; i < 16; i++) out[i] = inv[i] * id;
  return true;
}

export class OrbitCamera {
  constructor() {
    this.target = { x: 0, y: 2, z: 0 };
    this.yaw = 0.7;
    this.pitch = 0.35;
    this.distance = 14;
    this.fov = 45;
    this.near = 0.1;
    this.far = 260;
    this.view = new Float32Array(16);
    this.proj = new Float32Array(16);
    this.vp = new Float32Array(16);
    this.invVP = new Float32Array(16);
    this.pos = { x: 0, y: 5, z: 12 };
    this.updateMatrices(16 / 9);
  }

  setFromPose(pos, target, fov = 45) {
    this.target = { x: target.x, y: target.y, z: target.z };
    const dx = pos.x - target.x, dy = pos.y - target.y, dz = pos.z - target.z;
    this.distance = Math.max(0.8, Math.hypot(dx, dy, dz));
    this.pitch = clamp(Math.asin(dy / this.distance), -1.42, 1.42);
    this.yaw = Math.atan2(dx, dz);
    this.fov = fov;
    this._syncPos();
  }

  orbit(dYaw, dPitch) {
    this.yaw -= dYaw;
    this.pitch = clamp(this.pitch + dPitch, -1.45, 1.45);
    this._syncPos();
  }

  zoom(factor) {
    this.distance = clamp(this.distance * factor, 1.4, 95);
    this._syncPos();
  }

  pan(dx, dy) {
    const scale = this.distance * 0.0014;
    const rightX = Math.cos(this.yaw), rightZ = -Math.sin(this.yaw);
    const upY = Math.cos(this.pitch);
    const fwdX = -Math.sin(this.yaw) * Math.sin(this.pitch);
    const fwdZ = -Math.cos(this.yaw) * Math.sin(this.pitch);
    this.target.x += (-dx * rightX + dy * fwdX) * scale;
    this.target.y += dy * upY * scale;
    this.target.z += (-dx * rightZ + dy * fwdZ) * scale;
    this._syncPos();
  }

  _syncPos() {
    const cp = Math.cos(this.pitch);
    this.pos.x = this.target.x + Math.sin(this.yaw) * cp * this.distance;
    this.pos.y = this.target.y + Math.sin(this.pitch) * this.distance;
    this.pos.z = this.target.z + Math.cos(this.yaw) * cp * this.distance;
  }

  updateMatrices(aspect) {
    this._syncPos();
    mat4LookAt(this.view, this.pos, this.target);
    mat4Perspective(this.proj, this.fov, aspect, this.near, this.far);
    mat4Mul(this.vp, this.proj, this.view);
    mat4Invert(this.invVP, this.vp);
  }

  getRay(ndcX, ndcY) {
    const unproj = (z) => {
      const m = this.invVP;
      const x = m[0] * ndcX + m[4] * ndcY + m[8] * z + m[12];
      const y = m[1] * ndcX + m[5] * ndcY + m[9] * z + m[13];
      const zz = m[2] * ndcX + m[6] * ndcY + m[10] * z + m[14];
      const w = m[3] * ndcX + m[7] * ndcY + m[11] * z + m[15];
      return { x: x / w, y: y / w, z: zz / w };
    };
    const pNear = unproj(-1);
    const pFar = unproj(1);
    const dx = pFar.x - pNear.x, dy = pFar.y - pNear.y, dz = pFar.z - pNear.z;
    const dl = Math.hypot(dx, dy, dz) || 1;
    return {
      origin: pNear,
      dir: { x: dx / dl, y: dy / dl, z: dz / dl },
    };
  }
}
