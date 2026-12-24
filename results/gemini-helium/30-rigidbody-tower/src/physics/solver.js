// Constraint Solver:
// - Warm-started Symmetric Projected Gauss-Seidel (SGS) velocity solver
// - Circular isotropic Coulomb friction cone (hypot(Jt1, Jt2) <= mu * Jn)
// - Split-Impulse pseudo-velocity position correction for contacts (zero resting bounce energy!)
// - Non-Linear Gauss-Seidel (NGS) projection for joints (zero rubbery stretch!)
// - Exact world-angular-momentum-preserving RK4 gyroscopic drift step (for exact Dzhanibekov flips!)

import { m3AngularTerm } from '../math/mat3.js';
import { qIntegrateWorldVec, qNorm, qToMat3 } from '../math/quat.js';
import { v3Basis } from '../math/vec3.js';
import { BODY_DYNAMIC } from './body.js';

const _t1 = { x: 0, y: 0, z: 0 };
const _t2 = { x: 0, y: 0, z: 0 };
const _n = { x: 0, y: 1, z: 0 };
const _qTmp = { x: 0, y: 0, z: 0, w: 1 };
const _rotTmp = new Float64Array(9);

// Given conserved world angular momentum (Lx, Ly, Lz) and orientation quaternion q,
// compute world angular velocity omega = R * invI_local * R^T * L.
function omegaFromWorldL(q, invIDiag, Lx, Ly, Lz, out) {
  qToMat3(_rotTmp, q);
  const R = _rotTmp;
  const llx = (R[0] * Lx + R[3] * Ly + R[6] * Lz) * invIDiag.x;
  const lly = (R[1] * Lx + R[4] * Ly + R[7] * Lz) * invIDiag.y;
  const llz = (R[2] * Lx + R[5] * Ly + R[8] * Lz) * invIDiag.z;
  out.x = R[0] * llx + R[1] * lly + R[2] * llz;
  out.y = R[3] * llx + R[4] * lly + R[5] * llz;
  out.z = R[6] * llx + R[7] * lly + R[8] * llz;
}

// Compute quaternion derivative dq/dt = 0.5 * (0, omega_world) * q
function qDeriv(q, w, out) {
  const wx = w.x, wy = w.y, wz = w.z;
  const qx = q.x, qy = q.y, qz = q.z, qw = q.w;
  out.x = 0.5 * (wx * qw + wy * qz - wz * qy);
  out.y = 0.5 * (wy * qw + wz * qx - wx * qz);
  out.z = 0.5 * (wz * qw + wx * qy - wy * qx);
  out.w = 0.5 * (-wx * qx - wy * qy - wz * qz);
}

const _w1 = { x: 0, y: 0, z: 0 }, _w2 = { x: 0, y: 0, z: 0 }, _w3 = { x: 0, y: 0, z: 0 }, _w4 = { x: 0, y: 0, z: 0 };
const _k1 = { x: 0, y: 0, z: 0, w: 0 }, _k2 = { x: 0, y: 0, z: 0, w: 0 };
const _k3 = { x: 0, y: 0, z: 0, w: 0 }, _k4 = { x: 0, y: 0, z: 0, w: 0 };

// Integrate torque-free rigid body rotation while conserving exact world angular momentum L!
// Achieves 4th-order accuracy on the Dzhanibekov intermediate-axis flip period and energy.
export function integrateGyroscopicRK4(body, dt) {
  const wx = body.angVel.x, wy = body.angVel.y, wz = body.angVel.z;
  const wSq = wx * wx + wy * wy + wz * wz;
  if (wSq < 1e-16) return;

  if (!body.anisotropic || !body.gyroscopic) {
    // Isotropic body: L || omega, exact closed-form exponential map!
    qIntegrateWorldVec(body.quat, body.quat, wx * dt, wy * dt, wz * dt);
    return;
  }

  // Conserved world angular momentum L = I_w * omega
  const R = body.rotMat;
  const llx = (R[0] * wx + R[3] * wy + R[6] * wz) * body.inertiaDiag.x;
  const lly = (R[1] * wx + R[4] * wy + R[7] * wz) * body.inertiaDiag.y;
  const llz = (R[2] * wx + R[5] * wy + R[8] * wz) * body.inertiaDiag.z;
  const Lx = R[0] * llx + R[1] * lly + R[2] * llz;
  const Ly = R[3] * llx + R[4] * lly + R[5] * llz;
  const Lz = R[6] * llx + R[7] * lly + R[8] * llz;

  // Substep RK4 automatically if angular speed is high so rotation angle per RK4 step stays < 0.08 rad
  const angle = Math.sqrt(wSq) * dt;
  const steps = Math.max(1, Math.min(8, Math.ceil(angle / 0.08)));
  const h = dt / steps;
  const q = body.quat;
  const invI = body.invInertiaDiag;

  for (let s = 0; s < steps; s++) {
    omegaFromWorldL(q, invI, Lx, Ly, Lz, _w1);
    qDeriv(q, _w1, _k1);

    _qTmp.x = q.x + _k1.x * h * 0.5;
    _qTmp.y = q.y + _k1.y * h * 0.5;
    _qTmp.z = q.z + _k1.z * h * 0.5;
    _qTmp.w = q.w + _k1.w * h * 0.5;
    qNorm(_qTmp, _qTmp);
    omegaFromWorldL(_qTmp, invI, Lx, Ly, Lz, _w2);
    qDeriv(_qTmp, _w2, _k2);

    _qTmp.x = q.x + _k2.x * h * 0.5;
    _qTmp.y = q.y + _k2.y * h * 0.5;
    _qTmp.z = q.z + _k2.z * h * 0.5;
    _qTmp.w = q.w + _k2.w * h * 0.5;
    qNorm(_qTmp, _qTmp);
    omegaFromWorldL(_qTmp, invI, Lx, Ly, Lz, _w3);
    qDeriv(_qTmp, _w3, _k3);

    _qTmp.x = q.x + _k3.x * h;
    _qTmp.y = q.y + _k3.y * h;
    _qTmp.z = q.z + _k3.z * h;
    _qTmp.w = q.w + _k3.w * h;
    qNorm(_qTmp, _qTmp);
    omegaFromWorldL(_qTmp, invI, Lx, Ly, Lz, _w4);
    qDeriv(_qTmp, _w4, _k4);

    const h6 = h / 6;
    q.x += (_k1.x + 2 * _k2.x + 2 * _k3.x + _k4.x) * h6;
    q.y += (_k1.y + 2 * _k2.y + 2 * _k3.y + _k4.y) * h6;
    q.z += (_k1.z + 2 * _k2.z + 2 * _k3.z + _k4.z) * h6;
    q.w += (_k1.w + 2 * _k2.w + 2 * _k3.w + _k4.w) * h6;
    qNorm(q, q);
  }

  // Update omega from exact conserved L at the new orientation!
  omegaFromWorldL(q, invI, Lx, Ly, Lz, body.angVel);
}

// Precompute solver terms for all active contact manifolds and apply warm-started impulses.
export function prepareManifolds(manifolds, dt, params) {
  const restitutionSlop = params.restitutionSlop !== undefined ? params.restitutionSlop : 0.8;
  const warmScale = params.warmStart ? (params.warmScale !== undefined ? params.warmScale : 1.0) : 0.0;

  // PASS 1: Compute geometry, effective masses, and restitution biases for ALL manifolds
  // BEFORE applying ANY warm-start impulses! (Otherwise manifold k's warm start fakes a huge
  // impact velocity in manifold k+1, launching stacked towers into the air!)
  for (let mi = 0; mi < manifolds.length; mi++) {
    const m = manifolds[mi];
    if (m.count === 0) continue;
    const a = m.bodyA, b = m.bodyB;
    if (a.type !== BODY_DYNAMIC && b.type !== BODY_DYNAMIC) continue;
    if (a.sleeping && b.sleeping) continue;

    const nx = m.nx, ny = m.ny, nz = m.nz;
    _n.x = nx; _n.y = ny; _n.z = nz;
    v3Basis(_n, _t1, _t2);

    const dynA = a.type === BODY_DYNAMIC;
    const dynB = b.type === BODY_DYNAMIC;
    const invMA = dynA ? a.invMass : 0;
    const invMB = dynB ? b.invMass : 0;
    const IA = a.invInertiaWorld;
    const IB = b.invInertiaWorld;

    for (let ci = 0; ci < m.count; ci++) {
      const c = m.points[ci];
      c.rAx = c.x - a.pos.x; c.rAy = c.y - a.pos.y; c.rAz = c.z - a.pos.z;
      c.rBx = c.x - b.pos.x; c.rBy = c.y - b.pos.y; c.rBz = c.z - b.pos.z;

      const kn = invMA + invMB
        + (dynA ? m3AngularTerm(IA, c.rAx, c.rAy, c.rAz, nx, ny, nz) : 0)
        + (dynB ? m3AngularTerm(IB, c.rBx, c.rBy, c.rBz, nx, ny, nz) : 0);
      c.normalMass = kn > 1e-12 ? 1 / kn : 0;

      c.t1x = _t1.x; c.t1y = _t1.y; c.t1z = _t1.z;
      c.t2x = _t2.x; c.t2y = _t2.y; c.t2z = _t2.z;

      const kt1 = invMA + invMB
        + (dynA ? m3AngularTerm(IA, c.rAx, c.rAy, c.rAz, _t1.x, _t1.y, _t1.z) : 0)
        + (dynB ? m3AngularTerm(IB, c.rBx, c.rBy, c.rBz, _t1.x, _t1.y, _t1.z) : 0);
      c.tangentMass1 = kt1 > 1e-12 ? 1 / kt1 : 0;

      const kt2 = invMA + invMB
        + (dynA ? m3AngularTerm(IA, c.rAx, c.rAy, c.rAz, _t2.x, _t2.y, _t2.z) : 0)
        + (dynB ? m3AngularTerm(IB, c.rBx, c.rBy, c.rBz, _t2.x, _t2.y, _t2.z) : 0);
      c.tangentMass2 = kt2 > 1e-12 ? 1 / kt2 : 0;

      const vAx = a.vel.x + (a.angVel.y * c.rAz - a.angVel.z * c.rAy);
      const vAy = a.vel.y + (a.angVel.z * c.rAx - a.angVel.x * c.rAz);
      const vAz = a.vel.z + (a.angVel.x * c.rAy - a.angVel.y * c.rAx);
      const vBx = b.vel.x + (b.angVel.y * c.rBz - b.angVel.z * c.rBy);
      const vBy = b.vel.y + (b.angVel.z * c.rBx - b.angVel.x * c.rBz);
      const vBz = b.vel.z + (b.angVel.x * c.rBy - b.angVel.y * c.rBx);
      const vn = (vBx - vAx) * nx + (vBy - vAy) * ny + (vBz - vAz) * nz;
      if (c.depth < -0.0008) {
        c.restitutionBias = (c.depth + 0.0005) / dt;
      } else {
        c.restitutionBias = vn < -restitutionSlop ? -m.restitution * vn : 0;
      }

      c.normalImpulse *= warmScale;
      c.tangentImpulse1 *= warmScale;
      c.tangentImpulse2 *= warmScale;
      c.pseudoImpulse = 0;

      if (c.depth < -0.0015) {
        c.normalImpulse = 0;
        c.tangentImpulse1 = 0;
        c.tangentImpulse2 = 0;
      }
    }
  }

  // PASS 2: Apply warm-start impulses cleanly once all biases are finalized
  if (warmScale > 0) {
    for (let mi = 0; mi < manifolds.length; mi++) {
      const m = manifolds[mi];
      if (m.count === 0) continue;
      const a = m.bodyA, b = m.bodyB;
      if (a.type !== BODY_DYNAMIC && b.type !== BODY_DYNAMIC) continue;
      if (a.sleeping && b.sleeping) continue;
      const dynA = a.type === BODY_DYNAMIC;
      const dynB = b.type === BODY_DYNAMIC;
      const nx = m.nx, ny = m.ny, nz = m.nz;
      for (let ci = 0; ci < m.count; ci++) {
        const c = m.points[ci];
        if (c.normalImpulse !== 0 || c.tangentImpulse1 !== 0 || c.tangentImpulse2 !== 0) {
          const jx = nx * c.normalImpulse + c.t1x * c.tangentImpulse1 + c.t2x * c.tangentImpulse2;
          const jy = ny * c.normalImpulse + c.t1y * c.tangentImpulse1 + c.t2y * c.tangentImpulse2;
          const jz = nz * c.normalImpulse + c.t1z * c.tangentImpulse1 + c.t2z * c.tangentImpulse2;
          if (dynA) a.applyImpulse(-jx, -jy, -jz, c.x, c.y, c.z);
          if (dynB) b.applyImpulse(jx, jy, jz, c.x, c.y, c.z);
        }
      }
    }
  }
  void dt;
}

function solveManifoldVelocity(m, rev = false) {
  const a = m.bodyA, b = m.bodyB;
  const dynA = a.type === BODY_DYNAMIC;
  const dynB = b.type === BODY_DYNAMIC;
  if (!dynA && !dynB) return;
  const nx = m.nx, ny = m.ny, nz = m.nz;
  const mu = m.friction;
  const count = m.count;
  const pts = m.points;

  for (let k = 0; k < count; k++) {
    const ci = rev ? count - 1 - k : k;
    const c = pts[ci];
    const rAx = c.rAx, rAy = c.rAy, rAz = c.rAz;
    const rBx = c.rBx, rBy = c.rBy, rBz = c.rBz;

    // 1. Normal constraint (non-penetration + restitution)
    let vAx = a.vel.x + (a.angVel.y * rAz - a.angVel.z * rAy);
    let vAy = a.vel.y + (a.angVel.z * rAx - a.angVel.x * rAz);
    let vAz = a.vel.z + (a.angVel.x * rAy - a.angVel.y * rAx);
    let vBx = b.vel.x + (b.angVel.y * rBz - b.angVel.z * rBy);
    let vBy = b.vel.y + (b.angVel.z * rBx - b.angVel.x * rBz);
    let vBz = b.vel.z + (b.angVel.x * rBy - b.angVel.y * rBx);

    const vn = (vBx - vAx) * nx + (vBy - vAy) * ny + (vBz - vAz) * nz;
    let djn = (c.restitutionBias - vn) * c.normalMass;
    const oldN = c.normalImpulse;
    let nextN = oldN + djn;
    if (nextN < 0) nextN = 0;
    djn = nextN - oldN;
    c.normalImpulse = nextN;

    if (djn !== 0) {
      const jx = nx * djn, jy = ny * djn, jz = nz * djn;
      if (dynA) a.applyImpulse(-jx, -jy, -jz, c.x, c.y, c.z);
      if (dynB) b.applyImpulse(jx, jy, jz, c.x, c.y, c.z);
    }

    // 2. Circular Coulomb friction cone (jointly clamped so 3D angle is isotropic = atan(mu)!)
    if (mu > 0 && nextN > 0) {
      vAx = a.vel.x + (a.angVel.y * rAz - a.angVel.z * rAy);
      vAy = a.vel.y + (a.angVel.z * rAx - a.angVel.x * rAz);
      vAz = a.vel.z + (a.angVel.x * rAy - a.angVel.y * rAx);
      vBx = b.vel.x + (b.angVel.y * rBz - b.angVel.z * rBy);
      vBy = b.vel.y + (b.angVel.z * rBx - b.angVel.x * rBz);
      vBz = b.vel.z + (b.angVel.x * rBy - b.angVel.y * rBx);
      const rvx = vBx - vAx, rvy = vBy - vAy, rvz = vBz - vAz;

      const vt1 = rvx * c.t1x + rvy * c.t1y + rvz * c.t1z;
      const vt2 = rvx * c.t2x + rvy * c.t2y + rvz * c.t2z;

      const old1 = c.tangentImpulse1;
      const old2 = c.tangentImpulse2;
      let next1 = old1 - vt1 * c.tangentMass1;
      let next2 = old2 - vt2 * c.tangentMass2;

      const maxF = mu * nextN;
      const lenSq = next1 * next1 + next2 * next2;
      if (lenSq > maxF * maxF) {
        const s = maxF / Math.sqrt(lenSq);
        next1 *= s;
        next2 *= s;
      }

      const d1 = next1 - old1;
      const d2 = next2 - old2;
      c.tangentImpulse1 = next1;
      c.tangentImpulse2 = next2;

      if (d1 !== 0 || d2 !== 0) {
        const jx = c.t1x * d1 + c.t2x * d2;
        const jy = c.t1y * d1 + c.t2y * d2;
        const jz = c.t1z * d1 + c.t2z * d2;
        if (dynA) a.applyImpulse(-jx, -jy, -jz, c.x, c.y, c.z);
        if (dynB) b.applyImpulse(jx, jy, jz, c.x, c.y, c.z);
      }
    }
  }
}

export function solveVelocityConstraints(manifolds, joints, iterations, symmetric = true) {
  const mLen = manifolds.length;
  const jLen = joints.length;
  for (let it = 0; it < iterations; it++) {
    const rev = symmetric && (it & 1) === 1;
    if (!rev) {
      for (let i = 0; i < mLen; i++) {
        const m = manifolds[i];
        if (m.count > 0 && !(m.bodyA.sleeping && m.bodyB.sleeping)) solveManifoldVelocity(m, false);
      }
      for (let i = 0; i < jLen; i++) {
        const j = joints[i];
        if (!(j.bodyA.sleeping && j.bodyB.sleeping)) j.solveVelocity();
      }
    } else {
      for (let i = jLen - 1; i >= 0; i--) {
        const j = joints[i];
        if (!(j.bodyA.sleeping && j.bodyB.sleeping)) j.solveVelocity();
      }
      for (let i = mLen - 1; i >= 0; i--) {
        const m = manifolds[i];
        if (m.count > 0 && !(m.bodyA.sleeping && m.bodyB.sleeping)) solveManifoldVelocity(m, true);
      }
    }
  }
}

// Split-impulse pseudo-velocity solver for contacts (resolves overlap WITHOUT adding bounce energy!)
export function solveContactPositions(manifolds, iterations, dt, slop = 0.0025, percent = 0.42, maxCorrVel = 2.0) {
  const mLen = manifolds.length;
  if (mLen === 0 || iterations <= 0) return;
  const invDt = 1 / dt;

  for (let it = 0; it < iterations; it++) {
    const rev = (it & 1) === 1;
    for (let k = 0; k < mLen; k++) {
      const mi = rev ? mLen - 1 - k : k;
      const m = manifolds[mi];
      if (m.count === 0) continue;
      const a = m.bodyA, b = m.bodyB;
      if (a.sleeping && b.sleeping) continue;
      const dynA = a.type === BODY_DYNAMIC;
      const dynB = b.type === BODY_DYNAMIC;
      if (!dynA && !dynB) continue;

      const nx = m.nx, ny = m.ny, nz = m.nz;
      for (let pk = 0; pk < m.count; pk++) {
        const ci = rev ? m.count - 1 - pk : pk;
        const c = m.points[ci];
        const depth = c.depth - slop;
        if (depth <= 0) continue;

        const rAx = c.rAx, rAy = c.rAy, rAz = c.rAz;
        const rBx = c.rBx, rBy = c.rBy, rBz = c.rBz;
        const pAx = a.pseudoVel.x + (a.pseudoAngVel.y * rAz - a.pseudoAngVel.z * rAy);
        const pAy = a.pseudoVel.y + (a.pseudoAngVel.z * rAx - a.pseudoAngVel.x * rAz);
        const pAz = a.pseudoVel.z + (a.pseudoAngVel.x * rAy - a.pseudoAngVel.y * rAx);
        const pBx = b.pseudoVel.x + (b.pseudoAngVel.y * rBz - b.pseudoAngVel.z * rBy);
        const pBy = b.pseudoVel.y + (b.pseudoAngVel.z * rBx - b.pseudoAngVel.x * rBz);
        const pBz = b.pseudoVel.z + (b.pseudoAngVel.x * rBy - b.pseudoAngVel.y * rBx);

        const pvn = (pBx - pAx) * nx + (pBy - pAy) * ny + (pBz - pAz) * nz;
        const bias = Math.min(maxCorrVel, depth * percent * invDt);
        let dp = (bias - pvn) * c.normalMass;
        const oldP = c.pseudoImpulse;
        let nextP = oldP + dp;
        if (nextP < 0) nextP = 0;
        dp = nextP - oldP;
        c.pseudoImpulse = nextP;

        if (dp !== 0) {
          const jx = nx * dp, jy = ny * dp, jz = nz * dp;
          if (dynA) {
            a.pseudoVel.x -= jx * a.invMass;
            a.pseudoVel.y -= jy * a.invMass;
            a.pseudoVel.z -= jz * a.invMass;
            const tx = rAy * (-jz) - rAz * (-jy);
            const ty = rAz * (-jx) - rAx * (-jz);
            const tz = rAx * (-jy) - rAy * (-jx);
            const IA = a.invInertiaWorld;
            a.pseudoAngVel.x += IA[0] * tx + IA[1] * ty + IA[2] * tz;
            a.pseudoAngVel.y += IA[3] * tx + IA[4] * ty + IA[5] * tz;
            a.pseudoAngVel.z += IA[6] * tx + IA[7] * ty + IA[8] * tz;
          }
          if (dynB) {
            b.pseudoVel.x += jx * b.invMass;
            b.pseudoVel.y += jy * b.invMass;
            b.pseudoVel.z += jz * b.invMass;
            const tx = rBy * jz - rBz * jy;
            const ty = rBz * jx - rBx * jz;
            const tz = rBx * jy - rBy * jx;
            const IB = b.invInertiaWorld;
            b.pseudoAngVel.x += IB[0] * tx + IB[1] * ty + IB[2] * tz;
            b.pseudoAngVel.y += IB[3] * tx + IB[4] * ty + IB[5] * tz;
            b.pseudoAngVel.z += IB[6] * tx + IB[7] * ty + IB[8] * tz;
          }
        }
      }
    }
  }
}

export function solveJointPositions(joints, iterations) {
  const jLen = joints.length;
  if (jLen === 0 || iterations <= 0) return;
  for (let it = 0; it < iterations; it++) {
    const rev = (it & 1) === 1;
    for (let k = 0; k < jLen; k++) {
      const i = rev ? jLen - 1 - k : k;
      const j = joints[i];
      if (j.bodyA.sleeping && j.bodyB.sleeping) continue;
      j.solvePosition();
    }
  }
}
