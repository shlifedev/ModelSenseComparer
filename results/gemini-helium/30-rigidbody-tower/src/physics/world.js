// PhysicsWorld: orchestrates fixed-timestep simulation, broadphase, persistent manifolds,
// narrowphase (including multi-cluster static trimesh BVH), warm-started SGS velocity solver,
// split-impulse contact position correction, NGS joint projection, CCD, islands/sleeping,
// raycasting, mouse grab spring, deterministic hashing, and impact events for audio/FX.

import { qIntegrateWorldVec } from '../math/quat.js';
import { StateHasher } from '../math/prng.js';
import { BODY_DYNAMIC, BODY_KINEMATIC, RigidBody } from './body.js';
import { Broadphase } from './broadphase.js';
import { resolveCCDStep } from './ccd.js';
import { IslandManager } from './islands.js';
import { BallJoint, DistanceJoint, HingeJoint } from './joints.js';
import { ContactManifold } from './manifold.js';
import { createNarrowResult, narrowphasePair, narrowphaseTrimeshClusters } from './narrowphase.js';
import { SHAPE_BOX, SHAPE_CAPSULE, SHAPE_CONVEX, SHAPE_PLANE, SHAPE_SPHERE, SHAPE_TRIMESH } from './shapes.js';
import {
  integrateGyroscopicRK4,
  prepareManifolds,
  solveContactPositions,
  solveJointPositions,
  solveVelocityConstraints,
} from './solver.js';

export class PhysicsWorld {
  constructor(opts = {}) {
    this.gravity = opts.gravity ? { x: opts.gravity.x, y: opts.gravity.y, z: opts.gravity.z } : { x: 0, y: -9.81, z: 0 };
    this.fixedDt = opts.fixedDt !== undefined ? opts.fixedDt : 1 / 60;
    this.substeps = opts.substeps !== undefined ? opts.substeps : 2;
    this.velocityIterations = opts.velocityIterations !== undefined ? opts.velocityIterations : 20;
    this.positionIterations = opts.positionIterations !== undefined ? opts.positionIterations : 6;
    this.jointPositionIterations = opts.jointPositionIterations !== undefined ? opts.jointPositionIterations : 16;
    this.warmStart = opts.warmStart !== undefined ? opts.warmStart : true;
    this.warmScale = opts.warmScale !== undefined ? opts.warmScale : 1.0;
    this.allowSleep = opts.allowSleep !== undefined ? opts.allowSleep : true;
    this.sleepLinVel = opts.sleepLinVel !== undefined ? opts.sleepLinVel : 0.035;
    this.sleepAngVel = opts.sleepAngVel !== undefined ? opts.sleepAngVel : 0.035;
    this.sleepTime = opts.sleepTime !== undefined ? opts.sleepTime : 0.6;
    this.slop = opts.slop !== undefined ? opts.slop : 0.002;
    this.positionPercent = opts.positionPercent !== undefined ? opts.positionPercent : 0.42;
    this.restitutionSlop = opts.restitutionSlop !== undefined ? opts.restitutionSlop : 0.6;
    this.symmetricSolver = opts.symmetricSolver !== undefined ? opts.symmetricSolver : true;
    this.enableCCD = opts.enableCCD !== undefined ? opts.enableCCD : true;
    this.broadphaseCellSize = opts.broadphaseCellSize !== undefined ? opts.broadphaseCellSize : 0.85;

    this.bodies = [];
    this.joints = [];
    this.manifoldMap = new Map();
    this.manifolds = []; // canonically sorted array every step!

    this.broadphase = new Broadphase(this.broadphaseCellSize);
    this.islands = new IslandManager();
    this.pairBuf = [];
    this.narrowRes = createNarrowResult();
    this.clusterBuf = [];
    this.hasher = new StateHasher();

    this.stepCount = 0;
    this.simTime = 0;

    // Optional hooks (for audio, bullet impact rings, scene scripts)
    this.onImpact = null;
    this.onPreSubstep = null;
    this.onPostSubstep = null;
    this.emitImpactEvents = true;
    this.impactEvents = []; // drained each frame by renderer/audio

    // Telemetry
    this.stats = {
      stepMs: 0,
      bodies: 0,
      awake: 0,
      sleeping: 0,
      manifolds: 0,
      contacts: 0,
      pairs: 0,
      joints: 0,
      maxJointSep: 0,
    };

    // Cached body-joint adjacency flag for Velocity Verlet free-flight vs constrained stepping
    this._bodyHasJoint = new Uint8Array(256);
    this._lastContacts = new Uint8Array(256);
  }

  addBody(shape, opts = {}) {
    const body = new RigidBody(this.bodies.length, shape, opts);
    this.bodies.push(body);
    if (this.bodies.length > this._bodyHasJoint.length) {
      let sz = this._bodyHasJoint.length * 2;
      while (sz < this.bodies.length) sz *= 2;
      const nj = new Uint8Array(sz);
      nj.set(this._bodyHasJoint);
      this._bodyHasJoint = nj;
      const nc = new Uint8Array(sz);
      nc.set(this._lastContacts);
      this._lastContacts = nc;
    }
    return body;
  }

  addBallJoint(bodyA, bodyB, anchorA, anchorB, opts = {}) {
    const j = new BallJoint(this.joints.length, bodyA, bodyB, anchorA, anchorB, opts);
    this.joints.push(j);
    this._bodyHasJoint[bodyA.id] = 1;
    this._bodyHasJoint[bodyB.id] = 1;
    if (opts.disableCollision !== false) this._disablePairCollision(bodyA, bodyB);
    return j;
  }

  addHingeJoint(bodyA, bodyB, anchorA, anchorB, axisA, axisB, opts = {}) {
    const j = new HingeJoint(this.joints.length, bodyA, bodyB, anchorA, anchorB, axisA, axisB, opts);
    this.joints.push(j);
    this._bodyHasJoint[bodyA.id] = 1;
    this._bodyHasJoint[bodyB.id] = 1;
    if (opts.disableCollision !== false) this._disablePairCollision(bodyA, bodyB);
    return j;
  }

  addDistanceJoint(bodyA, bodyB, anchorA, anchorB, opts = {}) {
    const j = new DistanceJoint(this.joints.length, bodyA, bodyB, anchorA, anchorB, opts);
    this.joints.push(j);
    this._bodyHasJoint[bodyA.id] = 1;
    this._bodyHasJoint[bodyB.id] = 1;
    if (opts.disableCollision) this._disablePairCollision(bodyA, bodyB);
    return j;
  }

  _disablePairCollision(a, b) {
    if (!a.noCollide) a.noCollide = new Set();
    if (!b.noCollide) b.noCollide = new Set();
    a.noCollide.add(b.id);
    b.noCollide.add(a.id);
  }

  wakeAll() {
    for (let i = 0; i < this.bodies.length; i++) {
      this.bodies[i].wake();
    }
  }

  clearContacts() {
    this.manifoldMap.clear();
    this.manifolds.length = 0;
  }

  // Advance one full fixed simulation frame (`fixedDt`, divided into `substeps` substeps)
  step(dtOverride = null) {
    const totalDt = dtOverride !== null ? dtOverride : this.fixedDt;
    const substeps = this.substeps;
    const dt = totalDt / substeps;
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;

    for (let s = 0; s < substeps; s++) {
      if (this.onPreSubstep) this.onPreSubstep(this, dt, s);
      this._substep(dt);
      if (this.onPostSubstep) this.onPostSubstep(this, dt, s);
    }

    this.stepCount++;
    const t1 = typeof performance !== 'undefined' ? performance.now() : 0;
    this.stats.stepMs = t1 - t0;
    this._updateStats();
  }

  _substep(dt) {
    const bodies = this.bodies;
    const n = bodies.length;
    const gx = this.gravity.x, gy = this.gravity.y, gz = this.gravity.z;
    const isConstrainedStep = this.manifolds.length > 0 || this.joints.length > 0;

    // 1. Save previous transforms & apply external forces / gravity
    const dampLin = dt;
    for (let i = 0; i < n; i++) {
      const b = bodies[i];
      if (b.type === BODY_KINEMATIC) {
        b.prevPos.x = b.pos.x; b.prevPos.y = b.pos.y; b.prevPos.z = b.pos.z;
        b.pos.x += b.vel.x * dt;
        b.pos.y += b.vel.y * dt;
        b.pos.z += b.vel.z * dt;
        qIntegrateWorldVec(b.quat, b.quat, b.angVel.x * dt, b.angVel.y * dt, b.angVel.z * dt);
        b.syncTransforms();
        continue;
      }
      if (b.type !== BODY_DYNAMIC || b.sleeping) continue;

      b.prevPos.x = b.pos.x; b.prevPos.y = b.pos.y; b.prevPos.z = b.pos.z;
      b.prevQuat.x = b.quat.x; b.prevQuat.y = b.quat.y; b.prevQuat.z = b.quat.z; b.prevQuat.w = b.quat.w;
      b.pseudoVel.x = 0; b.pseudoVel.y = 0; b.pseudoVel.z = 0;
      b.pseudoAngVel.x = 0; b.pseudoAngVel.y = 0; b.pseudoAngVel.z = 0;

      // Exact free-flight Velocity Verlet flag: zero damping & no contact/joint last frame
      const freeAccel = !this._lastContacts[i] && !this._bodyHasJoint[i] && b.linearDamping === 0;
      b._freeVerlet = freeAccel;

      const ax = b.force.x * b.invMass + gx * b.gravityScale;
      const ay = b.force.y * b.invMass + gy * b.gravityScale;
      const az = b.force.z * b.invMass + gz * b.gravityScale;
      b._ax = ax; b._ay = ay; b._az = az;

      if (freeAccel) {
        // Kick half-step (position gets exact 0.5*a*dt^2 during integration)
        b.vel.x += ax * (dt * 0.5);
        b.vel.y += ay * (dt * 0.5);
        b.vel.z += az * (dt * 0.5);
      } else {
        b.vel.x += ax * dt;
        b.vel.y += ay * dt;
        b.vel.z += az * dt;
      }

      if (b.torque.x !== 0 || b.torque.y !== 0 || b.torque.z !== 0) {
        const I = b.invInertiaWorld;
        b.angVel.x += (I[0] * b.torque.x + I[1] * b.torque.y + I[2] * b.torque.z) * dt;
        b.angVel.y += (I[3] * b.torque.x + I[4] * b.torque.y + I[5] * b.torque.z) * dt;
        b.angVel.z += (I[6] * b.torque.x + I[7] * b.torque.y + I[8] * b.torque.z) * dt;
      }

      // Linear & angular damping (exponential/linear stable clamp)
      if (b.linearDamping > 0) {
        const ld = Math.max(0, 1 - b.linearDamping * dampLin);
        b.vel.x *= ld; b.vel.y *= ld; b.vel.z *= ld;
      }
      if (b.angularDamping > 0) {
        const ad = Math.max(0, 1 - b.angularDamping * dampLin);
        b.angVel.x *= ad; b.angVel.y *= ad; b.angVel.z *= ad;
      }

      b.force.x = 0; b.force.y = 0; b.force.z = 0;
      b.torque.x = 0; b.torque.y = 0; b.torque.z = 0;
      b.contactCount = 0;
      b.hasContact = false;
    }

    // 2. Broadphase & Narrowphase (persistent contact manifold update)
    const pairs = this.broadphase.computePairs(bodies, this.pairBuf);
    this.stats.pairs = pairs.length;

    const map = this.manifoldMap;
    for (let i = 0; i < this.manifolds.length; i++) {
      this.manifolds[i].touched = false;
    }

    const res = this.narrowRes;
    const clusters = this.clusterBuf;
    const stepIdx = this.stepCount * this.substeps;

    for (let pi = 0; pi < pairs.length; pi++) {
      const code = pairs[pi];
      const ia = Math.floor(code / 65536);
      const ib = code - ia * 65536;
      const a = bodies[ia];
      const b = bodies[ib];

      // Handle trimesh pairs with multi-normal clusters (concave bowl, stairs!)
      if (b.shape.type === SHAPE_TRIMESH || a.shape.type === SHAPE_TRIMESH) {
        const dyn = a.shape.type === SHAPE_TRIMESH ? b : a;
        const mesh = a.shape.type === SHAPE_TRIMESH ? a : b;
        narrowphaseTrimeshClusters(dyn, mesh, clusters);
        for (let ci = 0; ci < clusters.length; ci++) {
          const cl = clusters[ci];
          const key = code * 8 + cl.id;
          let m = map.get(key);
          if (!m) {
            m = new ContactManifold(key, dyn, mesh);
            map.set(key, m);
          }
          m.update(cl.points, cl.points.length, cl.nx, cl.ny, cl.nz, stepIdx);
          dyn.hasContact = true;
          dyn.contactCount += m.count;
        }
        continue;
      }

      if (narrowphasePair(res, a, b)) {
        const key = code * 8;
        let m = map.get(key);
        if (!m) {
          m = new ContactManifold(key, a, b);
          map.set(key, m);
        }
        m.update(res.points, res.count, res.nx, res.ny, res.nz, stepIdx);
        a.hasContact = true; b.hasContact = true;
        a.contactCount += m.count; b.contactCount += m.count;
        // Wake sleeping partner immediately on real penetration contact!
        if (a.type === BODY_DYNAMIC && b.type === BODY_DYNAMIC) {
          if (a.sleeping && !b.sleeping) a.wake();
          else if (b.sleeping && !a.sleeping) b.wake();
        }
      }
    }

    // 3. Collect touched manifolds in strict deterministic key order (keep sleeping-island manifolds cached)
    const activeManifolds = this.manifolds;
    activeManifolds.length = 0;
    const toDelete = [];
    for (const [key, m] of map) {
      if (m.touched) {
        activeManifolds.push(m);
      } else if (m.bodyA.sleeping && m.bodyB.sleeping) {
        // Keep dormant manifold warm for instant wake-up fidelity
        activeManifolds.push(m);
      } else {
        toDelete.push(key);
      }
    }
    for (let i = 0; i < toDelete.length; i++) map.delete(toDelete[i]);
    if (activeManifolds.length > 1) {
      activeManifolds.sort((a, b) => a.key - b.key);
    }

    // 4. Prepare manifolds & joints + warm starting
    prepareManifolds(activeManifolds, dt, this);
    const joints = this.joints;
    for (let i = 0; i < joints.length; i++) {
      const j = joints[i];
      if (!(j.bodyA.sleeping && j.bodyB.sleeping)) j.preStep(dt);
    }

    // 5. Solve velocity constraints (Symmetric PGS + circular Coulomb friction)
    solveVelocityConstraints(activeManifolds, joints, this.velocityIterations, this.symmetricSolver);

    // Emit impact sound/spark events for new significant impulses
    if (this.emitImpactEvents && (this.onImpact || this.impactEvents.length < 24)) {
      for (let i = 0; i < activeManifolds.length; i++) {
        const m = activeManifolds[i];
        if (m.bodyA.sleeping && m.bodyB.sleeping) continue;
        let maxImp = 0;
        let bestP = null;
        for (let ci = 0; ci < m.count; ci++) {
          const p = m.points[ci];
          if (p.life === 1 && p.normalImpulse > maxImp) {
            maxImp = p.normalImpulse;
            bestP = p;
          }
        }
        if (bestP && maxImp > 0.35) {
          const evt = {
            bodyA: m.bodyA,
            bodyB: m.bodyB,
            x: bestP.x, y: bestP.y, z: bestP.z,
            nx: m.nx, ny: m.ny, nz: m.nz,
            impulse: maxImp,
            isCCD: false,
          };
          if (this.onImpact) this.onImpact(evt);
          if (this.impactEvents.length < 24) this.impactEvents.push(evt);
        }
      }
    }

    // 6. Solve contact split-impulse pseudo-velocity positions
    solveContactPositions(activeManifolds, this.positionIterations, dt, this.slop, this.positionPercent);

    // 7. Integrate positions & orientations (CCD for fast bodies + RK4 gyroscopic drift!)
    for (let i = 0; i < n; i++) {
      const b = bodies[i];
      if (b.type !== BODY_DYNAMIC) continue;
      this._lastContacts[i] = b.hasContact ? 1 : 0;
      if (b.sleeping) continue;

      const minExt = b.shape.minExtent || 0.1;
      const vx = b.vel.x, vy = b.vel.y, vz = b.vel.z;
      const speedSq = vx * vx + vy * vy + vz * vz;
      const moveDist = Math.sqrt(speedSq) * dt;

      if (this.enableCCD && (b.ccd || moveDist > minExt * 0.45)) {
        resolveCCDStep(b, dt, bodies, (evt) => {
          if (this.onImpact) this.onImpact(evt);
          if (this.impactEvents.length < 24) this.impactEvents.push(evt);
        });
      } else {
        b.pos.x += (vx + b.pseudoVel.x) * dt;
        b.pos.y += (vy + b.pseudoVel.y) * dt;
        b.pos.z += (vz + b.pseudoVel.z) * dt;
      }

      // Finish second half of Velocity Verlet gravity kick if free-flight
      if (b._freeVerlet) {
        b.vel.x += b._ax * (dt * 0.5);
        b.vel.y += b._ay * (dt * 0.5);
        b.vel.z += b._az * (dt * 0.5);
      }

      // Angular integration: exact RK4 gyroscopic torque-free motion conserving L!
      integrateGyroscopicRK4(b, dt);
      if (b.pseudoAngVel.x !== 0 || b.pseudoAngVel.y !== 0 || b.pseudoAngVel.z !== 0) {
        qIntegrateWorldVec(
          b.quat, b.quat,
          b.pseudoAngVel.x * dt,
          b.pseudoAngVel.y * dt,
          b.pseudoAngVel.z * dt,
        );
      }
      b.syncTransforms();
    }

    // 8. Non-Linear Gauss-Seidel (NGS) joint position & hard angular limit projection
    if (joints.length > 0) {
      solveJointPositions(joints, this.jointPositionIterations);
    }

    // 9. Update islands & sleep state
    if (this.allowSleep) {
      this.islands.updateSleeping(bodies, activeManifolds, joints, dt, this);
    }

    this.simTime += dt;
    void isConstrainedStep;
  }

  _updateStats() {
    let awake = 0, sleeping = 0, contacts = 0, maxJointSep = 0;
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i];
      if (b.type === BODY_DYNAMIC) {
        if (b.sleeping) sleeping++;
        else awake++;
      }
    }
    for (let i = 0; i < this.manifolds.length; i++) {
      contacts += this.manifolds[i].count;
    }
    for (let i = 0; i < this.joints.length; i++) {
      const s = this.joints[i].getSeparation();
      if (s > maxJointSep) maxJointSep = s;
    }
    this.stats.bodies = this.bodies.length;
    this.stats.awake = awake;
    this.stats.sleeping = sleeping;
    this.stats.manifolds = this.manifolds.length;
    this.stats.contacts = contacts;
    this.stats.joints = this.joints.length;
    this.stats.maxJointSep = maxJointSep;
  }

  // Exact bit-level FNV-1a state hash for determinism verification
  computeStateHash() {
    const h = this.hasher;
    h.reset();
    h.addU32(this.stepCount);
    h.addU32(this.bodies.length);
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i];
      if (b.type !== BODY_DYNAMIC) continue;
      h.addF64(b.pos.x); h.addF64(b.pos.y); h.addF64(b.pos.z);
      h.addF64(b.quat.x); h.addF64(b.quat.y); h.addF64(b.quat.z); h.addF64(b.quat.w);
      h.addF64(b.vel.x); h.addF64(b.vel.y); h.addF64(b.vel.z);
      h.addF64(b.angVel.x); h.addF64(b.angVel.y); h.addF64(b.angVel.z);
      h.addU32(b.sleeping ? 1 : 0);
    }
    return h.hex();
  }

  // Compute total linear momentum P and angular momentum L about origin (for conservation checks)
  computeMomenta() {
    let px = 0, py = 0, pz = 0;
    let lx = 0, ly = 0, lz = 0;
    const tmp = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i];
      if (b.type !== BODY_DYNAMIC) continue;
      px += b.mass * b.vel.x;
      py += b.mass * b.vel.y;
      pz += b.mass * b.vel.z;
      b.getTotalAngularMomentumAboutOrigin(tmp);
      lx += tmp.x; ly += tmp.y; lz += tmp.z;
    }
    return { P: { x: px, y: py, z: pz }, L: { x: lx, y: ly, z: lz } };
  }

  // Raycast against all pickable dynamic/static bodies (for mouse grab & shoot!)
  raycast(origin, dir, maxDist = 200, dynamicOnly = false) {
    let best = null;
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i];
      if (b.noPick || b.hidden) continue;
      if (dynamicOnly && b.type !== BODY_DYNAMIC) continue;
      const st = b.shape.type;
      if (st === SHAPE_PLANE || st === SHAPE_TRIMESH) continue;

      let t = -1;
      if (st === SHAPE_SPHERE) {
        const mx = origin.x - b.pos.x, my = origin.y - b.pos.y, mz = origin.z - b.pos.z;
        const B = mx * dir.x + my * dir.y + mz * dir.z;
        const C = mx * mx + my * my + mz * mz - b.shape.radius * b.shape.radius;
        const disc = B * B - C;
        if (disc >= 0) {
          const hit = -B - Math.sqrt(disc);
          if (hit >= 0) t = hit;
        }
      } else if (st === SHAPE_BOX || st === SHAPE_CAPSULE || st === SHAPE_CONVEX) {
        // Transform ray to body local frame & test OBB/bounding box slab
        const R = b.rotMat;
        const rx = origin.x - b.pos.x, ry = origin.y - b.pos.y, rz = origin.z - b.pos.z;
        const ox = R[0] * rx + R[3] * ry + R[6] * rz;
        const oy = R[1] * rx + R[4] * ry + R[7] * rz;
        const oz = R[2] * rx + R[5] * ry + R[8] * rz;
        const dx = R[0] * dir.x + R[3] * dir.y + R[6] * dir.z;
        const dy = R[1] * dir.x + R[4] * dir.y + R[7] * dir.z;
        const dz = R[2] * dir.x + R[5] * dir.y + R[8] * dir.z;
        const hx = st === SHAPE_BOX ? b.shape.hx : (st === SHAPE_CAPSULE ? b.shape.radius : b.shape.boundingRadius * 0.85);
        const hy = st === SHAPE_BOX ? b.shape.hy : (st === SHAPE_CAPSULE ? b.shape.halfHeight + b.shape.radius : b.shape.boundingRadius * 0.85);
        const hz = st === SHAPE_BOX ? b.shape.hz : (st === SHAPE_CAPSULE ? b.shape.radius : b.shape.boundingRadius * 0.85);
        const h = [hx, hy, hz];
        const o = [ox, oy, oz];
        const d = [dx, dy, dz];
        let tmin = 0, tmax = maxDist;
        let ok = true;
        for (let k = 0; k < 3; k++) {
          if (Math.abs(d[k]) < 1e-8) {
            if (o[k] < -h[k] || o[k] > h[k]) { ok = false; break; }
          } else {
            const inv = 1 / d[k];
            let t1 = (-h[k] - o[k]) * inv;
            let t2 = (h[k] - o[k]) * inv;
            if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
            if (t1 > tmin) tmin = t1;
            if (t2 < tmax) tmax = t2;
            if (tmin > tmax) { ok = false; break; }
          }
        }
        if (ok && tmin >= 0) t = tmin;
      }

      if (t >= 0 && t < maxDist && (!best || t < best.t)) {
        best = {
          body: b,
          t,
          point: {
            x: origin.x + dir.x * t,
            y: origin.y + dir.y * t,
            z: origin.z + dir.z * t,
          },
        };
      }
    }
    return best;
  }
}
