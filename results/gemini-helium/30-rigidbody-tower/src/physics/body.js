// Rigid body representation with exact world inertia, sleep state, CCD flags, and visual metadata.

import { m3Identity, m3TransformDiagInertia } from '../math/mat3.js';
import { qId, qNorm, qToMat3 } from '../math/quat.js';
import { SHAPE_BOX, SHAPE_CAPSULE, SHAPE_CONVEX, SHAPE_PLANE, SHAPE_SPHERE, SHAPE_TRIMESH } from './shapes.js';

export const BODY_STATIC = 0;
export const BODY_DYNAMIC = 1;
export const BODY_KINEMATIC = 2;

export class RigidBody {
  constructor(id, shape, opts = {}) {
    this.id = id;
    this.shape = shape;
    this.type = opts.type !== undefined ? opts.type : (opts.mass === 0 ? BODY_STATIC : BODY_DYNAMIC);

    this.pos = opts.pos ? { x: opts.pos.x, y: opts.pos.y, z: opts.pos.z } : { x: 0, y: 0, z: 0 };
    this.quat = opts.quat ? qNorm({ x: opts.quat.x, y: opts.quat.y, z: opts.quat.z, w: opts.quat.w }, opts.quat) : qId();
    this.vel = opts.vel ? { x: opts.vel.x, y: opts.vel.y, z: opts.vel.z } : { x: 0, y: 0, z: 0 };
    this.angVel = opts.angVel ? { x: opts.angVel.x, y: opts.angVel.y, z: opts.angVel.z } : { x: 0, y: 0, z: 0 };

    // Pseudo-velocities for split-impulse position correction (zero energy leak!)
    this.pseudoVel = { x: 0, y: 0, z: 0 };
    this.pseudoAngVel = { x: 0, y: 0, z: 0 };

    this.force = { x: 0, y: 0, z: 0 };
    this.torque = { x: 0, y: 0, z: 0 };

    // Material properties
    this.friction = opts.friction !== undefined ? opts.friction : 0.5;
    this.restitution = opts.restitution !== undefined ? opts.restitution : 0.15;
    this.linearDamping = opts.linearDamping !== undefined ? opts.linearDamping : 0.01;
    this.angularDamping = opts.angularDamping !== undefined ? opts.angularDamping : 0.02;
    this.gravityScale = opts.gravityScale !== undefined ? opts.gravityScale : 1.0;

    // Mass & principal inertia tensor (diagonal in local frame)
    if (this.type !== BODY_DYNAMIC) {
      this.mass = 0;
      this.invMass = 0;
      this.inertiaDiag = { x: 0, y: 0, z: 0 };
      this.invInertiaDiag = { x: 0, y: 0, z: 0 };
    } else {
      const m = opts.mass !== undefined ? opts.mass : Math.max(0.1, (shape.volume || 1) * (opts.density || 1));
      this.mass = m;
      this.invMass = 1 / m;
      const diag = opts.inertiaDiag
        ? { ix: opts.inertiaDiag.x, iy: opts.inertiaDiag.y, iz: opts.inertiaDiag.z }
        : shape.computeInertia(m);
      this.inertiaDiag = { x: diag.ix, y: diag.iy, z: diag.iz };
      this.invInertiaDiag = {
        x: diag.ix > 1e-12 ? 1 / diag.ix : 0,
        y: diag.iy > 1e-12 ? 1 / diag.iy : 0,
        z: diag.iz > 1e-12 ? 1 / diag.iz : 0,
      };
    }

    // Whether principal moments differ significantly (triggers exact RK4 gyroscopic step!)
    this.anisotropic = this.type === BODY_DYNAMIC && (
      Math.abs(this.inertiaDiag.x - this.inertiaDiag.y) > 1e-5 * (this.inertiaDiag.x + this.inertiaDiag.y + 1) ||
      Math.abs(this.inertiaDiag.y - this.inertiaDiag.z) > 1e-5 * (this.inertiaDiag.y + this.inertiaDiag.z + 1)
    );
    this.gyroscopic = opts.gyroscopic !== undefined ? opts.gyroscopic : true;

    // Cached world rotation matrix and world inverse inertia tensor
    this.rotMat = new Float64Array(9);
    this.invInertiaWorld = new Float64Array(9);
    this.inertiaWorld = new Float64Array(9);
    m3Identity(this.rotMat);
    m3Identity(this.invInertiaWorld);
    m3Identity(this.inertiaWorld);

    // Axis-aligned bounding box
    this.aabb = { minX: 0, minY: 0, minZ: 0, maxX: 0, maxY: 0, maxZ: 0 };

    // Previous position (for swept CCD)
    this.prevPos = { x: this.pos.x, y: this.pos.y, z: this.pos.z };
    this.prevQuat = { x: this.quat.x, y: this.quat.y, z: this.quat.z, w: this.quat.w };

    // Flags & collision filtering
    this.collisionGroup = opts.collisionGroup !== undefined ? opts.collisionGroup : 1;
    this.collisionMask = opts.collisionMask !== undefined ? opts.collisionMask : 0xffffffff;
    this.noCollide = opts.noCollide ? new Set(opts.noCollide) : null;
    this.allowSleep = opts.allowSleep !== undefined ? opts.allowSleep : true;
    this.sleeping = !!(opts.sleeping && this.type === BODY_DYNAMIC);
    this.sleepTimer = this.sleeping ? 1.0 : 0;
    this.ccd = !!opts.ccd;
    this.isBullet = !!opts.isBullet;
    this.hasContact = false;
    this.contactCount = 0;

    // Island solver scratch fields
    this.islandId = -1;
    this.active = this.type === BODY_DYNAMIC && !this.sleeping;

    // Visual & semantic metadata (kept cleanly separate from physics math)
    this.label = opts.label || '';
    this.tag = opts.tag || '';
    this.color = opts.color || [0.78, 0.80, 0.84, 1.0];
    this.material = opts.material || 'matte'; // 'wood', 'metal', 'stone', 'ceramic', 'glass', 'rubber', 'studio', 'domino', 'brass', 'crate'
    this.metalness = opts.metalness !== undefined ? opts.metalness : 0.05;
    this.roughness = opts.roughness !== undefined ? opts.roughness : 0.55;
    this.renderMesh = opts.renderMesh || null; // optional custom mesh name (e.g. 'thandle')
    this.noShadowCast = !!opts.noShadowCast;
    this.noPick = !!opts.noPick;
    this.hidden = !!opts.hidden;
    this.uvScale = opts.uvScale || 1.0;

    this.syncTransforms();
  }

  wake() {
    if (this.type !== BODY_DYNAMIC) return;
    if (this.sleeping) {
      this.sleeping = false;
      this.active = true;
    }
    this.sleepTimer = 0;
  }

  sleep() {
    if (this.type !== BODY_DYNAMIC || !this.allowSleep) return;
    this.sleeping = true;
    this.active = false;
    this.vel.x = 0; this.vel.y = 0; this.vel.z = 0;
    this.angVel.x = 0; this.angVel.y = 0; this.angVel.z = 0;
    this.pseudoVel.x = 0; this.pseudoVel.y = 0; this.pseudoVel.z = 0;
    this.pseudoAngVel.x = 0; this.pseudoAngVel.y = 0; this.pseudoAngVel.z = 0;
  }

  syncTransforms() {
    qToMat3(this.rotMat, this.quat);
    if (this.type === BODY_DYNAMIC) {
      m3TransformDiagInertia(
        this.invInertiaWorld,
        this.rotMat,
        this.invInertiaDiag.x,
        this.invInertiaDiag.y,
        this.invInertiaDiag.z,
      );
      if (this.anisotropic) {
        m3TransformDiagInertia(
          this.inertiaWorld,
          this.rotMat,
          this.inertiaDiag.x,
          this.inertiaDiag.y,
          this.inertiaDiag.z,
        );
      }
    }
    this.updateAABB();
  }

  updateAABB(margin = 0.002) {
    const s = this.shape;
    const p = this.pos;
    const R = this.rotMat;
    const a = this.aabb;
    if (s.type === SHAPE_SPHERE) {
      const r = s.radius + margin;
      a.minX = p.x - r; a.minY = p.y - r; a.minZ = p.z - r;
      a.maxX = p.x + r; a.maxY = p.y + r; a.maxZ = p.z + r;
    } else if (s.type === SHAPE_BOX) {
      const hx = s.hx, hy = s.hy, hz = s.hz;
      const ex = Math.abs(R[0]) * hx + Math.abs(R[1]) * hy + Math.abs(R[2]) * hz + margin;
      const ey = Math.abs(R[3]) * hx + Math.abs(R[4]) * hy + Math.abs(R[5]) * hz + margin;
      const ez = Math.abs(R[6]) * hx + Math.abs(R[7]) * hy + Math.abs(R[8]) * hz + margin;
      a.minX = p.x - ex; a.minY = p.y - ey; a.minZ = p.z - ez;
      a.maxX = p.x + ex; a.maxY = p.y + ey; a.maxZ = p.z + ez;
    } else if (s.type === SHAPE_CAPSULE) {
      const hh = s.halfHeight;
      const ax = Math.abs(R[1]) * hh;
      const ay = Math.abs(R[4]) * hh;
      const az = Math.abs(R[7]) * hh;
      const r = s.radius + margin;
      a.minX = p.x - ax - r; a.minY = p.y - ay - r; a.minZ = p.z - az - r;
      a.maxX = p.x + ax + r; a.maxY = p.y + ay + r; a.maxZ = p.z + az + r;
    } else if (s.type === SHAPE_CONVEX) {
      const verts = s.verts;
      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      for (let i = 0; i < verts.length; i++) {
        const v = verts[i];
        const wx = R[0] * v.x + R[1] * v.y + R[2] * v.z + p.x;
        const wy = R[3] * v.x + R[4] * v.y + R[5] * v.z + p.y;
        const wz = R[6] * v.x + R[7] * v.y + R[8] * v.z + p.z;
        if (wx < minX) minX = wx;
        if (wy < minY) minY = wy;
        if (wz < minZ) minZ = wz;
        if (wx > maxX) maxX = wx;
        if (wy > maxY) maxY = wy;
        if (wz > maxZ) maxZ = wz;
      }
      a.minX = minX - margin; a.minY = minY - margin; a.minZ = minZ - margin;
      a.maxX = maxX + margin; a.maxY = maxY + margin; a.maxZ = maxZ + margin;
    } else if (s.type === SHAPE_TRIMESH) {
      const b = s.localBounds;
      a.minX = b.minX + p.x - margin;
      a.minY = b.minY + p.y - margin;
      a.minZ = b.minZ + p.z - margin;
      a.maxX = b.maxX + p.x + margin;
      a.maxY = b.maxY + p.y + margin;
      a.maxZ = b.maxZ + p.z + margin;
    } else if (s.type === SHAPE_PLANE) {
      a.minX = -1e9; a.minY = -1e9; a.minZ = -1e9;
      a.maxX = 1e9; a.maxY = 1e9; a.maxZ = 1e9;
    }
  }

  localToWorld(out, lv) {
    const R = this.rotMat;
    out.x = R[0] * lv.x + R[1] * lv.y + R[2] * lv.z + this.pos.x;
    out.y = R[3] * lv.x + R[4] * lv.y + R[5] * lv.z + this.pos.y;
    out.z = R[6] * lv.x + R[7] * lv.y + R[8] * lv.z + this.pos.z;
    return out;
  }

  localDirToWorld(out, lv) {
    const R = this.rotMat;
    out.x = R[0] * lv.x + R[1] * lv.y + R[2] * lv.z;
    out.y = R[3] * lv.x + R[4] * lv.y + R[5] * lv.z;
    out.z = R[6] * lv.x + R[7] * lv.y + R[8] * lv.z;
    return out;
  }

  worldDirToLocal(out, wv) {
    const R = this.rotMat;
    out.x = R[0] * wv.x + R[3] * wv.y + R[6] * wv.z;
    out.y = R[1] * wv.x + R[4] * wv.y + R[7] * wv.z;
    out.z = R[2] * wv.x + R[5] * wv.y + R[8] * wv.z;
    return out;
  }

  applyImpulse(jx, jy, jz, px, py, pz) {
    if (this.type !== BODY_DYNAMIC) return;
    this.vel.x += jx * this.invMass;
    this.vel.y += jy * this.invMass;
    this.vel.z += jz * this.invMass;
    const rx = px - this.pos.x, ry = py - this.pos.y, rz = pz - this.pos.z;
    const tx = ry * jz - rz * jy;
    const ty = rz * jx - rx * jz;
    const tz = rx * jy - ry * jx;
    const I = this.invInertiaWorld;
    this.angVel.x += I[0] * tx + I[1] * ty + I[2] * tz;
    this.angVel.y += I[3] * tx + I[4] * ty + I[5] * tz;
    this.angVel.z += I[6] * tx + I[7] * ty + I[8] * tz;
  }

  applyWorldAngularImpulse(tx, ty, tz) {
    if (this.type !== BODY_DYNAMIC) return;
    const I = this.invInertiaWorld;
    this.angVel.x += I[0] * tx + I[1] * ty + I[2] * tz;
    this.angVel.y += I[3] * tx + I[4] * ty + I[5] * tz;
    this.angVel.z += I[6] * tx + I[7] * ty + I[8] * tz;
  }

  getVelocityAtOffset(out, rx, ry, rz) {
    out.x = this.vel.x + (this.angVel.y * rz - this.angVel.z * ry);
    out.y = this.vel.y + (this.angVel.z * rx - this.angVel.x * rz);
    out.z = this.vel.z + (this.angVel.x * ry - this.angVel.y * rx);
    return out;
  }

  getWorldAngularMomentum(out) {
    if (this.type !== BODY_DYNAMIC) {
      out.x = 0; out.y = 0; out.z = 0;
      return out;
    }
    const R = this.rotMat;
    const wx = this.angVel.x, wy = this.angVel.y, wz = this.angVel.z;
    // Transform omega to local, multiply by diagonal inertia, transform back
    const lx = (R[0] * wx + R[3] * wy + R[6] * wz) * this.inertiaDiag.x;
    const ly = (R[1] * wx + R[4] * wy + R[7] * wz) * this.inertiaDiag.y;
    const lz = (R[2] * wx + R[5] * wy + R[8] * wz) * this.inertiaDiag.z;
    out.x = R[0] * lx + R[1] * ly + R[2] * lz;
    out.y = R[3] * lx + R[4] * ly + R[5] * lz;
    out.z = R[6] * lx + R[7] * ly + R[8] * lz;
    return out;
  }

  getTotalAngularMomentumAboutOrigin(out) {
    this.getWorldAngularMomentum(out);
    if (this.type !== BODY_DYNAMIC) return out;
    const px = this.pos.x, py = this.pos.y, pz = this.pos.z;
    const mvx = this.vel.x * this.mass;
    const mvy = this.vel.y * this.mass;
    const mvz = this.vel.z * this.mass;
    out.x += py * mvz - pz * mvy;
    out.y += pz * mvx - px * mvz;
    out.z += px * mvy - py * mvx;
    return out;
  }

  getRotationalKE() {
    if (this.type !== BODY_DYNAMIC) return 0;
    const R = this.rotMat;
    const wx = this.angVel.x, wy = this.angVel.y, wz = this.angVel.z;
    const lx = R[0] * wx + R[3] * wy + R[6] * wz;
    const ly = R[1] * wx + R[4] * wy + R[7] * wz;
    const lz = R[2] * wx + R[5] * wy + R[8] * wz;
    return 0.5 * (
      this.inertiaDiag.x * lx * lx +
      this.inertiaDiag.y * ly * ly +
      this.inertiaDiag.z * lz * lz
    );
  }
}
