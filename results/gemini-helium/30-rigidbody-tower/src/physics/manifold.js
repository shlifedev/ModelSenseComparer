// Persistent Contact Manifold cache with warm-starting impulse transfer & 4-point reduction.

export const MAX_CONTACTS = 4;

export function createContactPoint() {
  return {
    id: 0,           // stable geometric feature ID for warm starting across frames
    x: 0, y: 0, z: 0, // world contact point (shared midpoint for exact L conservation)
    pxA: 0, pyA: 0, pzA: 0, // point on body A
    pxB: 0, pyB: 0, pzB: 0, // point on body B
    localAx: 0, localAy: 0, localAz: 0,
    localBx: 0, localBy: 0, localBz: 0,
    depth: 0,        // penetration depth (> 0 means overlapping)
    normalImpulse: 0,
    tangentImpulse1: 0,
    tangentImpulse2: 0,
    pseudoImpulse: 0,
    // Precomputed solver terms per step
    rAx: 0, rAy: 0, rAz: 0,
    rBx: 0, rBy: 0, rBz: 0,
    normalMass: 0,
    tangentMass1: 0,
    tangentMass2: 0,
    restitutionBias: 0,
    t1x: 0, t1y: 0, t1z: 0,
    t2x: 0, t2y: 0, t2z: 0,
    life: 0,
  };
}

export class ContactManifold {
  constructor(key, bodyA, bodyB) {
    this.key = key;
    this.bodyA = bodyA;
    this.bodyB = bodyB;
    // Normal points from body A toward body B
    this.nx = 0; this.ny = 1; this.nz = 0;
    this.points = [];
    this.count = 0;
    this.friction = Math.sqrt(bodyA.friction * bodyB.friction);
    this.restitution = Math.max(bodyA.restitution, bodyB.restitution);
    this.satAxisCache = -1;
    this.lastStep = 0;
    this.touched = false;
  }

  // Merge newly generated contact candidates into persistent manifold, keeping warm-started impulses
  update(newPts, newCount, nx, ny, nz, stepIndex) {
    const oldCount = this.count;
    const oldPts = this.points;

    // Save old impulses & ids briefly without allocating
    const saved = [];
    for (let i = 0; i < oldCount; i++) {
      const op = oldPts[i];
      saved.push({
        id: op.id,
        px: op.x, py: op.y, pz: op.z,
        ni: op.normalImpulse,
        t1: op.tangentImpulse1,
        t2: op.tangentImpulse2,
        life: op.life,
      });
    }

    // Reduce to at most 4 points maximizing support area if needed
    let finalCount = newCount;
    let useIndices = null;
    if (newCount > MAX_CONTACTS) {
      useIndices = reduceToFourPoints(newPts, newCount, nx, ny, nz);
      finalCount = 4;
    }

    this.nx = nx; this.ny = ny; this.nz = nz;
    this.friction = Math.sqrt(this.bodyA.friction * this.bodyB.friction);
    this.restitution = Math.max(this.bodyA.restitution, this.bodyB.restitution);
    this.lastStep = stepIndex;
    this.touched = true;

    const matchDistSq = 0.06 * 0.06;
    while (oldPts.length < finalCount) oldPts.push(createContactPoint());

    for (let i = 0; i < finalCount; i++) {
      const src = useIndices ? newPts[useIndices[i]] : newPts[i];
      const dst = oldPts[i];
      dst.id = src.id;
      dst.x = 0.5 * (src.pxA + src.pxB);
      dst.y = 0.5 * (src.pyA + src.pyB);
      dst.z = 0.5 * (src.pzA + src.pzB);
      dst.pxA = src.pxA; dst.pyA = src.pyA; dst.pzA = src.pzA;
      dst.pxB = src.pxB; dst.pyB = src.pyB; dst.pzB = src.pzB;
      dst.depth = src.depth;
      dst.normalImpulse = 0;
      dst.tangentImpulse1 = 0;
      dst.tangentImpulse2 = 0;
      dst.pseudoImpulse = 0;
      dst.life = 1;

      // Match against old contact points first by exact feature ID, then by proximity
      let matched = -1;
      if (src.id !== 0) {
        for (let j = 0; j < saved.length; j++) {
          if (saved[j].id === src.id) {
            matched = j;
            break;
          }
        }
      }
      if (matched === -1) {
        let bestD2 = matchDistSq;
        for (let j = 0; j < saved.length; j++) {
          const dx = dst.x - saved[j].px;
          const dy = dst.y - saved[j].py;
          const dz = dst.z - saved[j].pz;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < bestD2) {
            bestD2 = d2;
            matched = j;
          }
        }
      }
      if (matched !== -1) {
        const s = saved[matched];
        dst.normalImpulse = s.ni;
        dst.tangentImpulse1 = s.t1;
        dst.tangentImpulse2 = s.t2;
        dst.life = s.life + 1;
        // Consume old point so two new points don't steal the same impulse
        saved[matched] = saved[saved.length - 1];
        saved.pop();
      }
    }
    this.count = finalCount;
  }
}

// Bullet/Erin Catto style 4-point reduction maximizing contact quadrilateral area
const _sel = [0, 0, 0, 0];
function reduceToFourPoints(pts, count, nx, ny, nz) {
  // 1. Deepest point
  let i0 = 0;
  let maxDepth = pts[0].depth;
  for (let i = 1; i < count; i++) {
    if (pts[i].depth > maxDepth) {
      maxDepth = pts[i].depth;
      i0 = i;
    }
  }
  const p0 = pts[i0];
  // 2. Farthest from p0
  let i1 = 0, maxD2 = -1;
  for (let i = 0; i < count; i++) {
    const dx = pts[i].pxA - p0.pxA, dy = pts[i].pyA - p0.pyA, dz = pts[i].pzA - p0.pzA;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > maxD2) { maxD2 = d2; i1 = i; }
  }
  const p1 = pts[i1];
  // 3. Maximize triangle area (p0, p1, p2) projected along normal
  const e01x = p1.pxA - p0.pxA, e01y = p1.pyA - p0.pyA, e01z = p1.pzA - p0.pzA;
  let i2 = 0, maxArea = -1;
  for (let i = 0; i < count; i++) {
    if (i === i0 || i === i1) continue;
    const e02x = pts[i].pxA - p0.pxA, e02y = pts[i].pyA - p0.pyA, e02z = pts[i].pzA - p0.pzA;
    const cx = e01y * e02z - e01z * e02y;
    const cy = e01z * e02x - e01x * e02z;
    const cz = e01x * e02y - e01y * e02x;
    const area = Math.abs(cx * nx + cy * ny + cz * nz);
    if (area > maxArea) { maxArea = area; i2 = i; }
  }
  const p2 = pts[i2];
  // 4. Maximize distance outside triangle (p0, p1, p2) to form largest quad
  let i3 = 0, maxScore = -1;
  for (let i = 0; i < count; i++) {
    if (i === i0 || i === i1 || i === i2) continue;
    const a = pts[i];
    // Minimum squared distance to triangle vertices (simple fast heuristic + signed area check)
    const d0 = (a.pxA - p0.pxA) ** 2 + (a.pyA - p0.pyA) ** 2 + (a.pzA - p0.pzA) ** 2;
    const d1 = (a.pxA - p1.pxA) ** 2 + (a.pyA - p1.pyA) ** 2 + (a.pzA - p1.pzA) ** 2;
    const d2 = (a.pxA - p2.pxA) ** 2 + (a.pyA - p2.pyA) ** 2 + (a.pzA - p2.pzA) ** 2;
    const s = Math.min(d0, d1, d2);
    if (s > maxScore) { maxScore = s; i3 = i; }
  }
  _sel[0] = i0; _sel[1] = i1; _sel[2] = i2; _sel[3] = i3;
  // Sort deterministically so contact ordering is invariant
  _sel.sort((a, b) => a - b);
  return _sel;
}
