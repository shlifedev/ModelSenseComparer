// Deterministic Union-Find island management for accurate island sleeping & waking.

import { BODY_DYNAMIC } from './body.js';

export class IslandManager {
  constructor() {
    this.parent = new Int32Array(8192);
    this.rank = new Int32Array(8192);
    this.islandKE = new Float64Array(8192);
    this.islandAwakeCount = new Int32Array(8192);
    this.islandSleepReady = new Uint8Array(8192);
  }

  _ensure(n) {
    if (n <= this.parent.length) return;
    let sz = this.parent.length;
    while (sz < n) sz *= 2;
    this.parent = new Int32Array(sz);
    this.rank = new Int32Array(sz);
    this.islandKE = new Float64Array(sz);
    this.islandAwakeCount = new Int32Array(sz);
    this.islandSleepReady = new Uint8Array(sz);
  }

  _find(x) {
    const p = this.parent;
    let root = x;
    while (p[root] !== root) root = p[root];
    while (p[x] !== root) {
      const next = p[x];
      p[x] = root;
      x = next;
    }
    return root;
  }

  _union(a, b) {
    let ra = this._find(a);
    let rb = this._find(b);
    if (ra === rb) return;
    // Always merge higher index into lower index for strict determinism
    if (ra > rb) { const tmp = ra; ra = rb; rb = tmp; }
    this.parent[rb] = ra;
  }

  updateSleeping(bodies, manifolds, joints, dt, params) {
    const n = bodies.length;
    this._ensure(n);
    const parent = this.parent;
    const awakeCount = this.islandAwakeCount;
    const ready = this.islandSleepReady;

    for (let i = 0; i < n; i++) {
      parent[i] = i;
      awakeCount[i] = 0;
      ready[i] = 1;
    }

    // Union connected dynamic bodies across active manifolds and joints
    for (let i = 0; i < manifolds.length; i++) {
      const m = manifolds[i];
      if (m.count === 0) continue;
      const a = m.bodyA, b = m.bodyB;
      if (a.type === BODY_DYNAMIC && b.type === BODY_DYNAMIC) {
        if (a.sleeping && !b.sleeping) { a.wake(); }
        else if (b.sleeping && !a.sleeping) { b.wake(); }
        this._union(a.id, b.id);
      }
    }
    for (let i = 0; i < joints.length; i++) {
      const j = joints[i];
      const a = j.bodyA, b = j.bodyB;
      if (a.type === BODY_DYNAMIC && b.type === BODY_DYNAMIC) {
        if (a.sleeping && !b.sleeping) a.wake();
        else if (b.sleeping && !a.sleeping) b.wake();
        this._union(a.id, b.id);
      }
    }

    const linThreshSq = params.sleepLinVel * params.sleepLinVel;
    const angThreshSq = params.sleepAngVel * params.sleepAngVel;
    const sleepTime = params.sleepTime;

    // Step 1: update individual sleep timers
    for (let i = 0; i < n; i++) {
      const b = bodies[i];
      if (b.type !== BODY_DYNAMIC) continue;
      const root = this._find(i);
      b.islandId = root;
      if (b.sleeping) continue;
      awakeCount[root]++;
      if (!b.allowSleep) {
        ready[root] = 0;
        b.sleepTimer = 0;
        continue;
      }
      const v2 = b.vel.x * b.vel.x + b.vel.y * b.vel.y + b.vel.z * b.vel.z;
      const w2 = b.angVel.x * b.angVel.x + b.angVel.y * b.angVel.y + b.angVel.z * b.angVel.z;
      if (v2 > linThreshSq || w2 > angThreshSq) {
        b.sleepTimer = 0;
        ready[root] = 0;
      } else {
        b.sleepTimer += dt;
        if (b.sleepTimer < sleepTime) ready[root] = 0;
      }
    }

    // Step 2: put entire calm islands to sleep cleanly
    for (let i = 0; i < n; i++) {
      const b = bodies[i];
      if (b.type !== BODY_DYNAMIC || b.sleeping) continue;
      const root = b.islandId;
      if (awakeCount[root] > 0 && ready[root] === 1) {
        b.sleep();
      }
    }
  }
}
