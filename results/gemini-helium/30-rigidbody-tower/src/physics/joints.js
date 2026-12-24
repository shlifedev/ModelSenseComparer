// Rigid-body Joints:
// 1. BallJoint: 3-DOF anchor lock + optional cone & twist angular limits (swing-twist)
// 2. HingeJoint: 3-DOF anchor lock + 2-DOF axis alignment + angular limits + motor
// 3. DistanceJoint: exact distance constraint (supports rope `maxOnly` mode)
//
// Each joint runs BOTH Sequential Impulse velocity solving (with warm starting) AND
// Non-Linear Gauss-Seidel (NGS) positional/angular projection so chains & suspension
// bridges never stretch like rubber (< 1-2 mm separation even under heavy loads!)
// and ragdoll joints never violate angular limits!

import { m3AngularTerm, m3Invert } from '../math/mat3.js';
import { qConj, qIntegrateWorldVec, qMul, qSwingTwist } from '../math/quat.js';
import { clamp, v3Basis } from '../math/vec3.js';
import { BODY_DYNAMIC } from './body.js';

function applyPositionalImpulse(a, b, ix, iy, iz, px, py, pz) {
  if (a.type === BODY_DYNAMIC) {
    a.pos.x += ix * a.invMass;
    a.pos.y += iy * a.invMass;
    a.pos.z += iz * a.invMass;
    const rx = px - a.pos.x, ry = py - a.pos.y, rz = pz - a.pos.z;
    const tx = ry * iz - rz * iy;
    const ty = rz * ix - rx * iz;
    const tz = rx * iy - ry * ix;
    const I = a.invInertiaWorld;
    const dthx = I[0] * tx + I[1] * ty + I[2] * tz;
    const dthy = I[3] * tx + I[4] * ty + I[5] * tz;
    const dthz = I[6] * tx + I[7] * ty + I[8] * tz;
    qIntegrateWorldVec(a.quat, a.quat, dthx, dthy, dthz);
    a.syncTransforms();
  }
  if (b.type === BODY_DYNAMIC) {
    b.pos.x -= ix * b.invMass;
    b.pos.y -= iy * b.invMass;
    b.pos.z -= iz * b.invMass;
    const rx = px - b.pos.x, ry = py - b.pos.y, rz = pz - b.pos.z;
    const tx = -(ry * iz - rz * iy);
    const ty = -(rz * ix - rx * iz);
    const tz = -(rx * iy - ry * ix);
    const I = b.invInertiaWorld;
    const dthx = I[0] * tx + I[1] * ty + I[2] * tz;
    const dthy = I[3] * tx + I[4] * ty + I[5] * tz;
    const dthz = I[6] * tx + I[7] * ty + I[8] * tz;
    qIntegrateWorldVec(b.quat, b.quat, dthx, dthy, dthz);
    b.syncTransforms();
  }
}

function applyAngularPositionalCorrection(a, b, dx, dy, dz) {
  if (a.type === BODY_DYNAMIC) {
    const I = a.invInertiaWorld;
    qIntegrateWorldVec(
      a.quat, a.quat,
      I[0] * dx + I[1] * dy + I[2] * dz,
      I[3] * dx + I[4] * dy + I[5] * dz,
      I[6] * dx + I[7] * dy + I[8] * dz,
    );
    a.syncTransforms();
  }
  if (b.type === BODY_DYNAMIC) {
    const I = b.invInertiaWorld;
    qIntegrateWorldVec(
      b.quat, b.quat,
      -(I[0] * dx + I[1] * dy + I[2] * dz),
      -(I[3] * dx + I[4] * dy + I[5] * dz),
      -(I[6] * dx + I[7] * dy + I[8] * dz),
    );
    b.syncTransforms();
  }
}

// Compute 3x3 effective mass matrix inverse for point-to-point constraint at rA, rB
function buildPointMassMatrix(outInvK, a, b, rAx, rAy, rAz, rBx, rBy, rBz) {
  const m = a.invMass + b.invMass;
  const K = new Float64Array(9);
  K[0] = m; K[4] = m; K[8] = m;

  const addSkew = (I, rx, ry, rz) => {
    // [r]_x^T * I * [r]_x  where skew(r) = [[0,-rz,ry],[rz,0,-rx],[-ry,rx,0]]
    // Compute directly using basis columns e_j × r
    const cols = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    for (let j = 0; j < 3; j++) {
      const ex = cols[j][0], ey = cols[j][1], ez = cols[j][2];
      // r × e_j
      const cx = ry * ez - rz * ey;
      const cy = rz * ex - rx * ez;
      const cz = rx * ey - ry * ex;
      const ix = I[0] * cx + I[1] * cy + I[2] * cz;
      const iy = I[3] * cx + I[4] * cy + I[5] * cz;
      const iz = I[6] * cx + I[7] * cy + I[8] * cz;
      // (I (r × e_j)) × r
      const vx = iy * rz - iz * ry;
      const vy = iz * rx - ix * rz;
      const vz = ix * ry - iy * rx;
      K[0 * 3 + j] += vx;
      K[1 * 3 + j] += vy;
      K[2 * 3 + j] += vz;
    }
  };

  if (a.type === BODY_DYNAMIC) addSkew(a.invInertiaWorld, rAx, rAy, rAz);
  if (b.type === BODY_DYNAMIC) addSkew(b.invInertiaWorld, rBx, rBy, rBz);
  m3Invert(outInvK, K);
}

// Compute signed angle of rotation around axis `axis` given qRel = conj(qA) * qB * conj(qRef)
const _tmpQ1 = { x: 0, y: 0, z: 0, w: 1 };
const _tmpQ2 = { x: 0, y: 0, z: 0, w: 1 };
const _tmpSwing = { x: 0, y: 0, z: 0, w: 1 };
const _tmpTwist = { x: 0, y: 0, z: 0, w: 1 };

function effectiveAngularMass(a, b, ax, ay, az) {
  let w = 0;
  if (a.type === BODY_DYNAMIC) {
    const I = a.invInertiaWorld;
    w += ax * (I[0] * ax + I[1] * ay + I[2] * az)
       + ay * (I[3] * ax + I[4] * ay + I[5] * az)
       + az * (I[6] * ax + I[7] * ay + I[8] * az);
  }
  if (b.type === BODY_DYNAMIC) {
    const I = b.invInertiaWorld;
    w += ax * (I[0] * ax + I[1] * ay + I[2] * az)
       + ay * (I[3] * ax + I[4] * ay + I[5] * az)
       + az * (I[6] * ax + I[7] * ay + I[8] * az);
  }
  return w > 1e-12 ? 1 / w : 0;
}

// ==================== DistanceJoint ====================
export class DistanceJoint {
  constructor(id, bodyA, bodyB, anchorA, anchorB, opts = {}) {
    this.id = id;
    this.kind = 'distance';
    this.bodyA = bodyA;
    this.bodyB = bodyB;
    this.localAnchorA = { x: anchorA.x, y: anchorA.y, z: anchorA.z };
    this.localAnchorB = { x: anchorB.x, y: anchorB.y, z: anchorB.z };

    const wa = bodyA.localToWorld({ x: 0, y: 0, z: 0 }, this.localAnchorA);
    const wb = bodyB.localToWorld({ x: 0, y: 0, z: 0 }, this.localAnchorB);
    const dx = wb.x - wa.x, dy = wb.y - wa.y, dz = wb.z - wa.z;
    this.length = opts.length !== undefined ? opts.length : Math.sqrt(dx * dx + dy * dy + dz * dz);
    this.maxOnly = !!opts.maxOnly; // rope mode: slack allowed, tension rigid!
    this.minLength = opts.minLength !== undefined ? opts.minLength : (this.maxOnly ? 0 : this.length);
    this.damping = opts.damping !== undefined ? opts.damping : 0.0;
    this.tag = opts.tag || '';
    this.isBridge = !!opts.isBridge;

    this.impulse = 0;
    this.nx = 0; this.ny = 1; this.nz = 0;
    this.rAx = 0; this.rAy = 0; this.rAz = 0;
    this.rBx = 0; this.rBy = 0; this.rBz = 0;
    this.effMass = 0;
    this.active = false;
    this.separation = 0;
    this.wa = { x: 0, y: 0, z: 0 };
    this.wb = { x: 0, y: 0, z: 0 };
  }

  getSeparation() {
    this.bodyA.localToWorld(this.wa, this.localAnchorA);
    this.bodyB.localToWorld(this.wb, this.localAnchorB);
    const dx = this.wb.x - this.wa.x, dy = this.wb.y - this.wa.y, dz = this.wb.z - this.wa.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (this.maxOnly) return Math.max(0, dist - this.length);
    return Math.abs(dist - this.length);
  }

  preStep() {
    const a = this.bodyA, b = this.bodyB;
    a.localToWorld(this.wa, this.localAnchorA);
    b.localToWorld(this.wb, this.localAnchorB);
    const dx = this.wb.x - this.wa.x;
    const dy = this.wb.y - this.wa.y;
    const dz = this.wb.z - this.wa.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

    if (this.maxOnly && dist < this.length - 1e-4) {
      this.active = false;
      this.impulse = 0;
      this.separation = 0;
      return;
    }
    this.active = true;
    this.separation = Math.max(0, dist - this.length);

    if (dist > 1e-8) {
      this.nx = dx / dist; this.ny = dy / dist; this.nz = dz / dist;
    } else {
      this.nx = 0; this.ny = 1; this.nz = 0;
    }
    this.rAx = this.wa.x - a.pos.x; this.rAy = this.wa.y - a.pos.y; this.rAz = this.wa.z - a.pos.z;
    this.rBx = this.wb.x - b.pos.x; this.rBy = this.wb.y - b.pos.y; this.rBz = this.wb.z - b.pos.z;
    const k = a.invMass + b.invMass
      + (a.type === BODY_DYNAMIC ? m3AngularTerm(a.invInertiaWorld, this.rAx, this.rAy, this.rAz, this.nx, this.ny, this.nz) : 0)
      + (b.type === BODY_DYNAMIC ? m3AngularTerm(b.invInertiaWorld, this.rBx, this.rBy, this.rBz, this.nx, this.ny, this.nz) : 0);
    this.effMass = k > 1e-12 ? 1 / k : 0;

    // Warm start
    if (this.impulse !== 0) {
      const ix = this.nx * this.impulse, iy = this.ny * this.impulse, iz = this.nz * this.impulse;
      if (a.type === BODY_DYNAMIC) a.applyImpulse(ix, iy, iz, this.wa.x, this.wa.y, this.wa.z);
      if (b.type === BODY_DYNAMIC) b.applyImpulse(-ix, -iy, -iz, this.wb.x, this.wb.y, this.wb.z);
    }
  }

  solveVelocity() {
    if (!this.active || this.effMass === 0) return;
    const a = this.bodyA, b = this.bodyB;
    const vAx = a.vel.x + (a.angVel.y * this.rAz - a.angVel.z * this.rAy);
    const vAy = a.vel.y + (a.angVel.z * this.rAx - a.angVel.x * this.rAz);
    const vAz = a.vel.z + (a.angVel.x * this.rAy - a.angVel.y * this.rAx);
    const vBx = b.vel.x + (b.angVel.y * this.rBz - b.angVel.z * this.rBy);
    const vBy = b.vel.y + (b.angVel.z * this.rBx - b.angVel.x * this.rBz);
    const vBz = b.vel.z + (b.angVel.x * this.rBy - b.angVel.y * this.rBx);
    const vn = (vBx - vAx) * this.nx + (vBy - vAy) * this.ny + (vBz - vAz) * this.nz;
    let delta = vn * this.effMass;
    const oldImp = this.impulse;
    let next = oldImp + delta;
    if (this.maxOnly && next < 0) next = 0; // rope pulls only, never pushes
    delta = next - oldImp;
    this.impulse = next;
    const ix = this.nx * delta, iy = this.ny * delta, iz = this.nz * delta;
    if (a.type === BODY_DYNAMIC) a.applyImpulse(ix, iy, iz, this.wa.x, this.wa.y, this.wa.z);
    if (b.type === BODY_DYNAMIC) b.applyImpulse(-ix, -iy, -iz, this.wb.x, this.wb.y, this.wb.z);
  }

  solvePosition() {
    const a = this.bodyA, b = this.bodyB;
    a.localToWorld(this.wa, this.localAnchorA);
    b.localToWorld(this.wb, this.localAnchorB);
    const dx = this.wb.x - this.wa.x;
    const dy = this.wb.y - this.wa.y;
    const dz = this.wb.z - this.wa.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    let err = dist - this.length;
    if (this.maxOnly && err <= 0) {
      this.separation = 0;
      return;
    }
    this.separation = Math.abs(err);
    if (Math.abs(err) < 1e-5 || dist < 1e-8) return;
    const nx = dx / dist, ny = dy / dist, nz = dz / dist;
    const rAx = this.wa.x - a.pos.x, rAy = this.wa.y - a.pos.y, rAz = this.wa.z - a.pos.z;
    const rBx = this.wb.x - b.pos.x, rBy = this.wb.y - b.pos.y, rBz = this.wb.z - b.pos.z;
    const k = a.invMass + b.invMass
      + (a.type === BODY_DYNAMIC ? m3AngularTerm(a.invInertiaWorld, rAx, rAy, rAz, nx, ny, nz) : 0)
      + (b.type === BODY_DYNAMIC ? m3AngularTerm(b.invInertiaWorld, rBx, rBy, rBz, nx, ny, nz) : 0);
    if (k < 1e-12) return;
    const lam = err / k;
    const pMidX = 0.5 * (this.wa.x + this.wb.x);
    const pMidY = 0.5 * (this.wa.y + this.wb.y);
    const pMidZ = 0.5 * (this.wa.z + this.wb.z);
    applyPositionalImpulse(a, b, nx * lam, ny * lam, nz * lam, pMidX, pMidY, pMidZ);
  }
}

// ==================== BallJoint (Point-to-Point + Cone/Twist Limits) ====================
export class BallJoint {
  constructor(id, bodyA, bodyB, anchorA, anchorB, opts = {}) {
    this.id = id;
    this.kind = 'ball';
    this.bodyA = bodyA;
    this.bodyB = bodyB;
    this.localAnchorA = { x: anchorA.x, y: anchorA.y, z: anchorA.z };
    this.localAnchorB = { x: anchorB.x, y: anchorB.y, z: anchorB.z };

    // Optional swing-twist cone & twist angular limits
    this.enableLimits = !!opts.enableLimits;
    this.localTwistAxisA = opts.twistAxisA || { x: 0, y: -1, z: 0 };
    this.localTwistAxisB = opts.twistAxisB || { x: 0, y: -1, z: 0 };
    this.maxConeAngle = opts.maxConeAngle !== undefined ? opts.maxConeAngle : Math.PI;
    this.maxTwistAngle = opts.maxTwistAngle !== undefined ? opts.maxTwistAngle : Math.PI;
    this.angularDamping = opts.angularDamping !== undefined ? opts.angularDamping : 0.08;
    this.tag = opts.tag || '';
    this.isBridge = !!opts.isBridge;

    // Reference relative orientation qRef = conj(qA0) * qB0
    const qAc = { x: 0, y: 0, z: 0, w: 1 };
    qConj(qAc, bodyA.quat);
    this.qRef = qMul({ x: 0, y: 0, z: 0, w: 1 }, qAc, bodyB.quat);

    this.invK = new Float64Array(9);
    this.impulse = { x: 0, y: 0, z: 0 };
    this.swingImpulse = 0;
    this.twistImpulse = 0;
    this.rAx = 0; this.rAy = 0; this.rAz = 0;
    this.rBx = 0; this.rBy = 0; this.rBz = 0;
    this.wa = { x: 0, y: 0, z: 0 };
    this.wb = { x: 0, y: 0, z: 0 };
    this.separation = 0;
    // Active limit constraint axes cached during preStep
    this.swingViolated = false;
    this.swingAxis = { x: 0, y: 0, z: 1 };
    this.swingMass = 0;
    this.twistViolated = false;
    this.twistAxis = { x: 0, y: 1, z: 0 };
    this.twistSign = 1;
    this.twistMass = 0;
  }

  getSeparation() {
    this.bodyA.localToWorld(this.wa, this.localAnchorA);
    this.bodyB.localToWorld(this.wb, this.localAnchorB);
    return Math.hypot(this.wb.x - this.wa.x, this.wb.y - this.wa.y, this.wb.z - this.wa.z);
  }

  preStep() {
    const a = this.bodyA, b = this.bodyB;
    a.localToWorld(this.wa, this.localAnchorA);
    b.localToWorld(this.wb, this.localAnchorB);
    this.rAx = this.wa.x - a.pos.x; this.rAy = this.wa.y - a.pos.y; this.rAz = this.wa.z - a.pos.z;
    this.rBx = this.wb.x - b.pos.x; this.rBy = this.wb.y - b.pos.y; this.rBz = this.wb.z - b.pos.z;
    this.separation = Math.hypot(this.wb.x - this.wa.x, this.wb.y - this.wa.y, this.wb.z - this.wa.z);

    buildPointMassMatrix(this.invK, a, b, this.rAx, this.rAy, this.rAz, this.rBx, this.rBy, this.rBz);

    // Warm start linear ball impulse
    const ix = this.impulse.x, iy = this.impulse.y, iz = this.impulse.z;
    if (ix !== 0 || iy !== 0 || iz !== 0) {
      if (a.type === BODY_DYNAMIC) a.applyImpulse(ix, iy, iz, this.wa.x, this.wa.y, this.wa.z);
      if (b.type === BODY_DYNAMIC) b.applyImpulse(-ix, -iy, -iz, this.wb.x, this.wb.y, this.wb.z);
    }

    // Check cone & twist limits
    this.swingViolated = false;
    this.twistViolated = false;
    if (this.enableLimits) {
      // qCur = conj(qA) * qB, qRel = qCur * conj(qRef)
      qConj(_tmpQ1, a.quat);
      qMul(_tmpQ2, _tmpQ1, b.quat);
      qConj(_tmpQ1, this.qRef);
      qMul(_tmpQ2, _tmpQ2, _tmpQ1);
      qSwingTwist(_tmpQ2, this.localTwistAxisA, _tmpSwing, _tmpTwist);

      // Swing cone angle
      const swingW = clamp(_tmpSwing.w, -1, 1);
      const swingAngle = 2 * Math.acos(swingW);
      if (swingAngle > this.maxConeAngle) {
        this.swingViolated = true;
        const sl = Math.sqrt(_tmpSwing.x * _tmpSwing.x + _tmpSwing.y * _tmpSwing.y + _tmpSwing.z * _tmpSwing.z) || 1;
        const localAx = { x: _tmpSwing.x / sl, y: _tmpSwing.y / sl, z: _tmpSwing.z / sl };
        a.localDirToWorld(this.swingAxis, localAx);
        this.swingMass = effectiveAngularMass(a, b, this.swingAxis.x, this.swingAxis.y, this.swingAxis.z);
      } else {
        this.swingImpulse = 0;
      }

      // Twist angle
      const tAxis = this.localTwistAxisA;
      const tProj = _tmpTwist.x * tAxis.x + _tmpTwist.y * tAxis.y + _tmpTwist.z * tAxis.z;
      const twistAngle = 2 * Math.atan2(tProj, _tmpTwist.w);
      if (Math.abs(twistAngle) > this.maxTwistAngle) {
        this.twistViolated = true;
        this.twistSign = twistAngle > 0 ? 1 : -1;
        a.localDirToWorld(this.twistAxis, tAxis);
        this.twistMass = effectiveAngularMass(a, b, this.twistAxis.x, this.twistAxis.y, this.twistAxis.z);
      } else {
        this.twistImpulse = 0;
      }
    }
  }

  solveVelocity() {
    const a = this.bodyA, b = this.bodyB;
    const vAx = a.vel.x + (a.angVel.y * this.rAz - a.angVel.z * this.rAy);
    const vAy = a.vel.y + (a.angVel.z * this.rAx - a.angVel.x * this.rAz);
    const vAz = a.vel.z + (a.angVel.x * this.rAy - a.angVel.y * this.rAx);
    const vBx = b.vel.x + (b.angVel.y * this.rBz - b.angVel.z * this.rBy);
    const vBy = b.vel.y + (b.angVel.z * this.rBx - b.angVel.x * this.rBz);
    const vBz = b.vel.z + (b.angVel.x * this.rBy - b.angVel.y * this.rBx);

    const rvx = vBx - vAx, rvy = vBy - vAy, rvz = vBz - vAz;
    const K = this.invK;
    const dx = K[0] * rvx + K[1] * rvy + K[2] * rvz;
    const dy = K[3] * rvx + K[4] * rvy + K[5] * rvz;
    const dz = K[6] * rvx + K[7] * rvy + K[8] * rvz;
    this.impulse.x += dx; this.impulse.y += dy; this.impulse.z += dz;
    if (a.type === BODY_DYNAMIC) a.applyImpulse(dx, dy, dz, this.wa.x, this.wa.y, this.wa.z);
    if (b.type === BODY_DYNAMIC) b.applyImpulse(-dx, -dy, -dz, this.wb.x, this.wb.y, this.wb.z);

    // Inertia-scaled viscous angular damping (guaranteed passive & unconditionally stable!)
    if (this.angularDamping > 0 && a.type === BODY_DYNAMIC && b.type === BODY_DYNAMIC) {
      const dwx = b.angVel.x - a.angVel.x;
      const dwy = b.angVel.y - a.angVel.y;
      const dwz = b.angVel.z - a.angVel.z;
      const dl = Math.hypot(dwx, dwy, dwz);
      if (dl > 1e-8) {
        const mEff = effectiveAngularMass(a, b, dwx / dl, dwy / dl, dwz / dl);
        const f = Math.min(0.08, this.angularDamping * 0.04) * mEff;
        a.applyWorldAngularImpulse(dwx * f, dwy * f, dwz * f);
        b.applyWorldAngularImpulse(-dwx * f, -dwy * f, -dwz * f);
      }
    }

    // Swing limit velocity clamp
    if (this.swingViolated && this.swingMass > 0) {
      const ax = this.swingAxis;
      const wRel = (b.angVel.x - a.angVel.x) * ax.x + (b.angVel.y - a.angVel.y) * ax.y + (b.angVel.z - a.angVel.z) * ax.z;
      let imp = this.swingMass * wRel;
      const next = Math.max(0, this.swingImpulse + imp);
      imp = next - this.swingImpulse;
      this.swingImpulse = next;
      a.applyWorldAngularImpulse(ax.x * imp, ax.y * imp, ax.z * imp);
      b.applyWorldAngularImpulse(-ax.x * imp, -ax.y * imp, -ax.z * imp);
    }

    // Twist limit velocity clamp
    if (this.twistViolated && this.twistMass > 0) {
      const ax = this.twistAxis;
      const s = this.twistSign;
      const wRel = ((b.angVel.x - a.angVel.x) * ax.x + (b.angVel.y - a.angVel.y) * ax.y + (b.angVel.z - a.angVel.z) * ax.z) * s;
      let imp = this.twistMass * wRel;
      const next = Math.max(0, this.twistImpulse + imp);
      imp = next - this.twistImpulse;
      this.twistImpulse = next;
      const tx = ax.x * s * imp, ty = ax.y * s * imp, tz = ax.z * s * imp;
      a.applyWorldAngularImpulse(tx, ty, tz);
      b.applyWorldAngularImpulse(-tx, -ty, -tz);
    }
  }

  solvePosition() {
    const a = this.bodyA, b = this.bodyB;
    a.localToWorld(this.wa, this.localAnchorA);
    b.localToWorld(this.wb, this.localAnchorB);
    const errX = this.wb.x - this.wa.x;
    const errY = this.wb.y - this.wa.y;
    const errZ = this.wb.z - this.wa.z;
    const dist = Math.hypot(errX, errY, errZ);
    this.separation = dist;

    if (dist > 1e-5) {
      const rAx = this.wa.x - a.pos.x, rAy = this.wa.y - a.pos.y, rAz = this.wa.z - a.pos.z;
      const rBx = this.wb.x - b.pos.x, rBy = this.wb.y - b.pos.y, rBz = this.wb.z - b.pos.z;
      buildPointMassMatrix(this.invK, a, b, rAx, rAy, rAz, rBx, rBy, rBz);
      const K = this.invK;
      const lx = K[0] * errX + K[1] * errY + K[2] * errZ;
      const ly = K[3] * errX + K[4] * errY + K[5] * errZ;
      const lz = K[6] * errX + K[7] * errY + K[8] * errZ;
      applyPositionalImpulse(a, b, lx, ly, lz, 0.5 * (this.wa.x + this.wb.x), 0.5 * (this.wa.y + this.wb.y), 0.5 * (this.wa.z + this.wb.z));
    }

    // Strict positional clamp on cone & twist limits so joints NEVER invert past limit!
    if (this.enableLimits) {
      qConj(_tmpQ1, a.quat);
      qMul(_tmpQ2, _tmpQ1, b.quat);
      qConj(_tmpQ1, this.qRef);
      qMul(_tmpQ2, _tmpQ2, _tmpQ1);
      qSwingTwist(_tmpQ2, this.localTwistAxisA, _tmpSwing, _tmpTwist);

      const swingAngle = 2 * Math.acos(clamp(_tmpSwing.w, -1, 1));
      if (swingAngle > this.maxConeAngle) {
        const excess = Math.min(swingAngle - this.maxConeAngle, 0.45);
        const sl = Math.sqrt(_tmpSwing.x * _tmpSwing.x + _tmpSwing.y * _tmpSwing.y + _tmpSwing.z * _tmpSwing.z) || 1;
        const wax = a.localDirToWorld({ x: 0, y: 0, z: 0 }, { x: _tmpSwing.x / sl, y: _tmpSwing.y / sl, z: _tmpSwing.z / sl });
        const m = effectiveAngularMass(a, b, wax.x, wax.y, wax.z);
        const lam = m * excess;
        applyAngularPositionalCorrection(a, b, wax.x * lam, wax.y * lam, wax.z * lam);
      }

      const tAxis = this.localTwistAxisA;
      const tProj = _tmpTwist.x * tAxis.x + _tmpTwist.y * tAxis.y + _tmpTwist.z * tAxis.z;
      const twistAngle = 2 * Math.atan2(tProj, _tmpTwist.w);
      if (Math.abs(twistAngle) > this.maxTwistAngle) {
        const excess = clamp(Math.abs(twistAngle) - this.maxTwistAngle, 0, 0.45) * (twistAngle > 0 ? 1 : -1);
        const wax = a.localDirToWorld({ x: 0, y: 0, z: 0 }, tAxis);
        const m = effectiveAngularMass(a, b, wax.x, wax.y, wax.z);
        const lam = m * excess;
        applyAngularPositionalCorrection(a, b, wax.x * lam, wax.y * lam, wax.z * lam);
      }
    }
  }
}

// ==================== HingeJoint (Revolute + Limits + Motor) ====================
export class HingeJoint {
  constructor(id, bodyA, bodyB, anchorA, anchorB, axisA, axisB, opts = {}) {
    this.id = id;
    this.kind = 'hinge';
    this.bodyA = bodyA;
    this.bodyB = bodyB;
    this.localAnchorA = { x: anchorA.x, y: anchorA.y, z: anchorA.z };
    this.localAnchorB = { x: anchorB.x, y: anchorB.y, z: anchorB.z };

    const la = Math.hypot(axisA.x, axisA.y, axisA.z) || 1;
    const lb = Math.hypot(axisB.x, axisB.y, axisB.z) || 1;
    this.localAxisA = { x: axisA.x / la, y: axisA.y / la, z: axisA.z / la };
    this.localAxisB = { x: axisB.x / lb, y: axisB.y / lb, z: axisB.z / lb };

    // Orthogonal reference perpendicular vectors for exact angle measurement
    this.localPerpA = { x: 0, y: 0, z: 0 };
    this.localB2A = { x: 0, y: 0, z: 0 };
    v3Basis(this.localAxisA, this.localPerpA, this.localB2A);

    // Reference angle offset from initial body orientations
    const wPerpA = bodyA.localDirToWorld({ x: 0, y: 0, z: 0 }, this.localPerpA);
    this.localPerpB = bodyB.worldDirToLocal({ x: 0, y: 0, z: 0 }, wPerpA);

    // Angular limits in radians [minAngle, maxAngle] relative to initial pose
    this.enableLimit = !!opts.enableLimit;
    this.minAngle = opts.minAngle !== undefined ? opts.minAngle : -Math.PI;
    this.maxAngle = opts.maxAngle !== undefined ? opts.maxAngle : Math.PI;

    // Motor (target angular speed around hinge axis in rad/s, max torque in N·m)
    this.enableMotor = !!opts.enableMotor;
    this.motorSpeed = opts.motorSpeed || 0;
    this.maxMotorTorque = opts.maxMotorTorque !== undefined ? opts.maxMotorTorque : 10;

    this.tag = opts.tag || '';
    this.isBridge = !!opts.isBridge;

    this.invK = new Float64Array(9);
    this.impulse = { x: 0, y: 0, z: 0 };
    this.angImp1 = 0;
    this.angImp2 = 0;
    this.limitImpulse = 0;
    this.motorImpulse = 0;
    this.limitState = 0; // -1 at min, +1 at max, 0 free
    this.currentAngle = 0;
    this.separation = 0;

    this.wa = { x: 0, y: 0, z: 0 };
    this.wb = { x: 0, y: 0, z: 0 };
    this.wAxisA = { x: 1, y: 0, z: 0 };
    this.wAxisB = { x: 1, y: 0, z: 0 };
    this.wAlign1 = { x: 0, y: 1, z: 0 };
    this.wAlign2 = { x: 0, y: 0, z: 1 };
    this.mAlign1 = 0;
    this.mAlign2 = 0;
    this.mAxis = 0;
    this.rAx = 0; this.rAy = 0; this.rAz = 0;
    this.rBx = 0; this.rBy = 0; this.rBz = 0;
  }

  getSeparation() {
    this.bodyA.localToWorld(this.wa, this.localAnchorA);
    this.bodyB.localToWorld(this.wb, this.localAnchorB);
    return Math.hypot(this.wb.x - this.wa.x, this.wb.y - this.wa.y, this.wb.z - this.wa.z);
  }

  getAngle() {
    this.bodyA.localDirToWorld(this.wAxisA, this.localAxisA);
    const pA = this.bodyA.localDirToWorld({ x: 0, y: 0, z: 0 }, this.localPerpA);
    const b2A = this.bodyA.localDirToWorld({ x: 0, y: 0, z: 0 }, this.localB2A);
    const pB = this.bodyB.localDirToWorld({ x: 0, y: 0, z: 0 }, this.localPerpB);
    const cos = pB.x * pA.x + pB.y * pA.y + pB.z * pA.z;
    const sin = pB.x * b2A.x + pB.y * b2A.y + pB.z * b2A.z;
    return Math.atan2(sin, cos);
  }

  preStep(dt) {
    this.dt = dt;
    const a = this.bodyA, b = this.bodyB;
    a.localToWorld(this.wa, this.localAnchorA);
    b.localToWorld(this.wb, this.localAnchorB);
    this.rAx = this.wa.x - a.pos.x; this.rAy = this.wa.y - a.pos.y; this.rAz = this.wa.z - a.pos.z;
    this.rBx = this.wb.x - b.pos.x; this.rBy = this.wb.y - b.pos.y; this.rBz = this.wb.z - b.pos.z;
    this.separation = Math.hypot(this.wb.x - this.wa.x, this.wb.y - this.wa.y, this.wb.z - this.wa.z);

    buildPointMassMatrix(this.invK, a, b, this.rAx, this.rAy, this.rAz, this.rBx, this.rBy, this.rBz);

    a.localDirToWorld(this.wAxisA, this.localAxisA);
    b.localDirToWorld(this.wAxisB, this.localAxisB);
    v3Basis(this.wAxisA, this.wAlign1, this.wAlign2);
    this.mAlign1 = effectiveAngularMass(a, b, this.wAlign1.x, this.wAlign1.y, this.wAlign1.z);
    this.mAlign2 = effectiveAngularMass(a, b, this.wAlign2.x, this.wAlign2.y, this.wAlign2.z);
    this.mAxis = effectiveAngularMass(a, b, this.wAxisA.x, this.wAxisA.y, this.wAxisA.z);

    this.currentAngle = this.getAngle();
    if (this.enableLimit) {
      if (this.currentAngle <= this.minAngle) this.limitState = -1;
      else if (this.currentAngle >= this.maxAngle) this.limitState = 1;
      else { this.limitState = 0; this.limitImpulse = 0; }
    } else {
      this.limitState = 0;
      this.limitImpulse = 0;
    }

    // Warm start linear impulse
    const ix = this.impulse.x, iy = this.impulse.y, iz = this.impulse.z;
    if (ix !== 0 || iy !== 0 || iz !== 0) {
      if (a.type === BODY_DYNAMIC) a.applyImpulse(ix, iy, iz, this.wa.x, this.wa.y, this.wa.z);
      if (b.type === BODY_DYNAMIC) b.applyImpulse(-ix, -iy, -iz, this.wb.x, this.wb.y, this.wb.z);
    }

    // Warm start alignment impulses
    if (this.angImp1 !== 0) {
      const tx = this.wAlign1.x * this.angImp1, ty = this.wAlign1.y * this.angImp1, tz = this.wAlign1.z * this.angImp1;
      a.applyWorldAngularImpulse(tx, ty, tz);
      b.applyWorldAngularImpulse(-tx, -ty, -tz);
    }
    if (this.angImp2 !== 0) {
      const tx = this.wAlign2.x * this.angImp2, ty = this.wAlign2.y * this.angImp2, tz = this.wAlign2.z * this.angImp2;
      a.applyWorldAngularImpulse(tx, ty, tz);
      b.applyWorldAngularImpulse(-tx, -ty, -tz);
    }
    if (this.enableMotor && this.motorImpulse !== 0) {
      const tx = this.wAxisA.x * this.motorImpulse, ty = this.wAxisA.y * this.motorImpulse, tz = this.wAxisA.z * this.motorImpulse;
      a.applyWorldAngularImpulse(tx, ty, tz);
      b.applyWorldAngularImpulse(-tx, -ty, -tz);
    }
  }

  solveVelocity() {
    const a = this.bodyA, b = this.bodyB;

    // 1. Point-to-point 3-DOF
    const vAx = a.vel.x + (a.angVel.y * this.rAz - a.angVel.z * this.rAy);
    const vAy = a.vel.y + (a.angVel.z * this.rAx - a.angVel.x * this.rAz);
    const vAz = a.vel.z + (a.angVel.x * this.rAy - a.angVel.y * this.rAx);
    const vBx = b.vel.x + (b.angVel.y * this.rBz - b.angVel.z * this.rBy);
    const vBy = b.vel.y + (b.angVel.z * this.rBx - b.angVel.x * this.rBz);
    const vBz = b.vel.z + (b.angVel.x * this.rBy - b.angVel.y * this.rBx);
    const rvx = vBx - vAx, rvy = vBy - vAy, rvz = vBz - vAz;
    const K = this.invK;
    const dx = K[0] * rvx + K[1] * rvy + K[2] * rvz;
    const dy = K[3] * rvx + K[4] * rvy + K[5] * rvz;
    const dz = K[6] * rvx + K[7] * rvy + K[8] * rvz;
    this.impulse.x += dx; this.impulse.y += dy; this.impulse.z += dz;
    if (a.type === BODY_DYNAMIC) a.applyImpulse(dx, dy, dz, this.wa.x, this.wa.y, this.wa.z);
    if (b.type === BODY_DYNAMIC) b.applyImpulse(-dx, -dy, -dz, this.wb.x, this.wb.y, this.wb.z);

    // 2. Angular axis alignment 2-DOF (locks rotation perpendicular to hinge axis)
    const wx = b.angVel.x - a.angVel.x;
    const wy = b.angVel.y - a.angVel.y;
    const wz = b.angVel.z - a.angVel.z;
    if (this.mAlign1 > 0) {
      const imp1 = this.mAlign1 * (wx * this.wAlign1.x + wy * this.wAlign1.y + wz * this.wAlign1.z);
      this.angImp1 += imp1;
      a.applyWorldAngularImpulse(this.wAlign1.x * imp1, this.wAlign1.y * imp1, this.wAlign1.z * imp1);
      b.applyWorldAngularImpulse(-this.wAlign1.x * imp1, -this.wAlign1.y * imp1, -this.wAlign1.z * imp1);
    }
    const wx2 = b.angVel.x - a.angVel.x;
    const wy2 = b.angVel.y - a.angVel.y;
    const wz2 = b.angVel.z - a.angVel.z;
    if (this.mAlign2 > 0) {
      const imp2 = this.mAlign2 * (wx2 * this.wAlign2.x + wy2 * this.wAlign2.y + wz2 * this.wAlign2.z);
      this.angImp2 += imp2;
      a.applyWorldAngularImpulse(this.wAlign2.x * imp2, this.wAlign2.y * imp2, this.wAlign2.z * imp2);
      b.applyWorldAngularImpulse(-this.wAlign2.x * imp2, -this.wAlign2.y * imp2, -this.wAlign2.z * imp2);
    }

    // 3. Motor around hinge axis
    if (this.enableMotor && this.mAxis > 0) {
      const ax = this.wAxisA;
      const wAxis = (b.angVel.x - a.angVel.x) * ax.x + (b.angVel.y - a.angVel.y) * ax.y + (b.angVel.z - a.angVel.z) * ax.z;
      const maxImp = this.maxMotorTorque * this.dt;
      const delta = this.mAxis * (wAxis - this.motorSpeed);
      const next = clamp(this.motorImpulse + delta, -maxImp, maxImp);
      const d = next - this.motorImpulse;
      this.motorImpulse = next;
      a.applyWorldAngularImpulse(ax.x * d, ax.y * d, ax.z * d);
      b.applyWorldAngularImpulse(-ax.x * d, -ax.y * d, -ax.z * d);
    }

    // 4. Angular limit stop around hinge axis
    if (this.limitState !== 0 && this.mAxis > 0) {
      const ax = this.wAxisA;
      const wAxis = (b.angVel.x - a.angVel.x) * ax.x + (b.angVel.y - a.angVel.y) * ax.y + (b.angVel.z - a.angVel.z) * ax.z;
      const delta = this.mAxis * wAxis;
      const old = this.limitImpulse;
      let next = old + delta;
      if (this.limitState === -1) next = Math.min(0, next); // prevent decreasing further below minAngle
      else next = Math.max(0, next);                        // prevent increasing further above maxAngle
      const d = next - old;
      this.limitImpulse = next;
      a.applyWorldAngularImpulse(ax.x * d, ax.y * d, ax.z * d);
      b.applyWorldAngularImpulse(-ax.x * d, -ax.y * d, -ax.z * d);
    }
  }

  solvePosition() {
    const a = this.bodyA, b = this.bodyB;
    // 1. Anchor separation NGS correction
    a.localToWorld(this.wa, this.localAnchorA);
    b.localToWorld(this.wb, this.localAnchorB);
    const errX = this.wb.x - this.wa.x;
    const errY = this.wb.y - this.wa.y;
    const errZ = this.wb.z - this.wa.z;
    const dist = Math.hypot(errX, errY, errZ);
    this.separation = dist;
    if (dist > 1e-5) {
      const rAx = this.wa.x - a.pos.x, rAy = this.wa.y - a.pos.y, rAz = this.wa.z - a.pos.z;
      const rBx = this.wb.x - b.pos.x, rBy = this.wb.y - b.pos.y, rBz = this.wb.z - b.pos.z;
      buildPointMassMatrix(this.invK, a, b, rAx, rAy, rAz, rBx, rBy, rBz);
      const K = this.invK;
      const lx = K[0] * errX + K[1] * errY + K[2] * errZ;
      const ly = K[3] * errX + K[4] * errY + K[5] * errZ;
      const lz = K[6] * errX + K[7] * errY + K[8] * errZ;
      applyPositionalImpulse(a, b, lx, ly, lz, 0.5 * (this.wa.x + this.wb.x), 0.5 * (this.wa.y + this.wb.y), 0.5 * (this.wa.z + this.wb.z));
    }

    // 2. Axis alignment NGS correction
    a.localDirToWorld(this.wAxisA, this.localAxisA);
    b.localDirToWorld(this.wAxisB, this.localAxisB);
    const cx = this.wAxisB.y * this.wAxisA.z - this.wAxisB.z * this.wAxisA.y;
    const cy = this.wAxisB.z * this.wAxisA.x - this.wAxisB.x * this.wAxisA.z;
    const cz = this.wAxisB.x * this.wAxisA.y - this.wAxisB.y * this.wAxisA.x;
    const errLen = Math.hypot(cx, cy, cz);
    if (errLen > 1e-4) {
      const ax = cx / errLen, ay = cy / errLen, az = cz / errLen;
      const m = effectiveAngularMass(a, b, ax, ay, az);
      const corr = Math.min(errLen, 0.35) * m;
      // Rotate A toward B and B toward A: cross(axisB, axisA) rotates B->A
      applyAngularPositionalCorrection(a, b, -ax * corr, -ay * corr, -az * corr);
    }

    // 3. Hard angular limit NGS correction (knees & elbows NEVER bend backwards!)
    if (this.enableLimit) {
      const angle = this.getAngle();
      let excess = 0;
      if (angle < this.minAngle) excess = angle - this.minAngle; // negative
      else if (angle > this.maxAngle) excess = angle - this.maxAngle; // positive
      if (Math.abs(excess) > 1e-3) {
        a.localDirToWorld(this.wAxisA, this.localAxisA);
        const m = effectiveAngularMass(a, b, this.wAxisA.x, this.wAxisA.y, this.wAxisA.z);
        const corr = clamp(excess, -0.45, 0.45) * m;
        applyAngularPositionalCorrection(a, b, this.wAxisA.x * corr, this.wAxisA.y * corr, this.wAxisA.z * corr);
      }
    }
  }
}
