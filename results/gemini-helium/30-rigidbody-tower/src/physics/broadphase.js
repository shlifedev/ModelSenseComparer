// Deterministic zero-allocation Broadphase: 3D Spatial Hash Grid + oversized body list.
// Static planes and trimeshes are placed in `alwaysBodies` and tested cleanly per dynamic body.
// Produces canonical sorted pairs `(idA < idB)` with zero hash-iteration nondeterminism.

import { BODY_DYNAMIC } from './body.js';
import { SHAPE_PLANE, SHAPE_TRIMESH } from './shapes.js';

const TABLE_SIZE = 16384; // power of 2
const TABLE_MASK = TABLE_SIZE - 1;

function hashCell(cx, cy, cz) {
  let h = (Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663) ^ Math.imul(cz, 83492791)) >>> 0;
  return h & TABLE_MASK;
}

export class Broadphase {
  constructor(cellSize = 0.85) {
    this.cellSize = cellSize;
    this.invCellSize = 1 / cellSize;

    // Flat linked list storage for cell entries (zero heap alloc after warmup)
    this.bucketHead = new Int32Array(TABLE_SIZE);
    this.entryBody = new Int32Array(32768);
    this.entryNext = new Int32Array(32768);
    this.entryCount = 0;

    // Per-body dedup stamp array
    this.stamp = new Int32Array(8192);
    this.curStamp = 1;

    this.oversized = [];
    this.alwaysStatic = []; // planes & trimeshes
    this.pairBuf = [];
    this.localHits = [];
  }

  setCellSize(size) {
    this.cellSize = size;
    this.invCellSize = 1 / size;
  }

  _ensureCapacity(bodyCount, neededEntries) {
    if (bodyCount > this.stamp.length) {
      let sz = this.stamp.length;
      while (sz < bodyCount) sz *= 2;
      this.stamp = new Int32Array(sz);
    }
    if (neededEntries > this.entryBody.length) {
      let sz = this.entryBody.length;
      while (sz < neededEntries) sz *= 2;
      const nb = new Int32Array(sz);
      const nn = new Int32Array(sz);
      nb.set(this.entryBody);
      nn.set(this.entryNext);
      this.entryBody = nb;
      this.entryNext = nn;
    }
  }

  _canPair(a, b) {
    if (a.type !== BODY_DYNAMIC && b.type !== BODY_DYNAMIC) return false;
    if ((a.collisionMask & b.collisionGroup) === 0 || (b.collisionMask & a.collisionGroup) === 0) return false;
    if (a.sleeping && b.sleeping) return false;
    if (a.sleeping && b.type !== BODY_DYNAMIC) return false;
    if (b.sleeping && a.type !== BODY_DYNAMIC) return false;
    if (a.noCollide && a.noCollide.has(b.id)) return false;
    if (b.noCollide && b.noCollide.has(a.id)) return false;
    return true;
  }

  computePairs(bodies, outPairs) {
    outPairs.length = 0;
    const n = bodies.length;
    this._ensureCapacity(n, n * 8);

    this.bucketHead.fill(-1);
    this.entryCount = 0;
    this.oversized.length = 0;
    this.alwaysStatic.length = 0;

    const invC = this.invCellSize;
    const maxCellsPerBody = 27;

    // Step 1: insert bodies into spatial hash, oversized, or alwaysStatic
    for (let i = 0; i < n; i++) {
      const b = bodies[i];
      if (b.shape.type === SHAPE_PLANE || b.shape.type === SHAPE_TRIMESH) {
        this.alwaysStatic.push(i);
        continue;
      }
      const bb = b.aabb;
      const minCX = Math.floor(bb.minX * invC);
      const minCY = Math.floor(bb.minY * invC);
      const minCZ = Math.floor(bb.minZ * invC);
      const maxCX = Math.floor(bb.maxX * invC);
      const maxCY = Math.floor(bb.maxY * invC);
      const maxCZ = Math.floor(bb.maxZ * invC);
      const span = (maxCX - minCX + 1) * (maxCY - minCY + 1) * (maxCZ - minCZ + 1);
      if (span > maxCellsPerBody || span <= 0) {
        this.oversized.push(i);
        continue;
      }
      // Guarantee enough capacity before pushing
      if (this.entryCount + span >= this.entryBody.length) {
        this._ensureCapacity(n, (this.entryCount + span) * 2);
      }
      for (let cx = minCX; cx <= maxCX; cx++) {
        for (let cy = minCY; cy <= maxCY; cy++) {
          for (let cz = minCZ; cz <= maxCZ; cz++) {
            const h = hashCell(cx, cy, cz);
            const e = this.entryCount++;
            this.entryBody[e] = i;
            this.entryNext[e] = this.bucketHead[h];
            this.bucketHead[h] = e;
          }
        }
      }
    }

    const head = this.bucketHead;
    const eBody = this.entryBody;
    const eNext = this.entryNext;
    const stamp = this.stamp;
    const localHits = this.localHits;

    // Step 2: query each dynamic body in canonical ascending index order `i`
    for (let i = 0; i < n; i++) {
      const a = bodies[i];
      if (a.type !== BODY_DYNAMIC) continue;
      if (a.sleeping) continue;
      const ab = a.aabb;

      // 2a: always-static planes and trimeshes
      for (let k = 0; k < this.alwaysStatic.length; k++) {
        const j = this.alwaysStatic[k];
        const b = bodies[j];
        if (!this._canPair(a, b)) continue;
        if (b.shape.type !== SHAPE_PLANE) {
          const bb = b.aabb;
          if (ab.maxX < bb.minX || ab.minX > bb.maxX ||
              ab.maxY < bb.minY || ab.minY > bb.maxY ||
              ab.maxZ < bb.minZ || ab.minZ > bb.maxZ) continue;
        }
        outPairs.push(i < j ? i * 65536 + j : j * 65536 + i);
      }

      // 2b: oversized bodies (canonicalized: only emit if other is static/sleeping or j > i)
      for (let k = 0; k < this.oversized.length; k++) {
        const j = this.oversized[k];
        if (j === i) continue;
        const b = bodies[j];
        if (b.type === BODY_DYNAMIC && !b.sleeping && j < i) continue;
        if (!this._canPair(a, b)) continue;
        const bb = b.aabb;
        if (ab.maxX < bb.minX || ab.minX > bb.maxX ||
            ab.maxY < bb.minY || ab.minY > bb.maxY ||
            ab.maxZ < bb.minZ || ab.minZ > bb.maxZ) continue;
        outPairs.push(i < j ? i * 65536 + j : j * 65536 + i);
      }

      // 2c: spatial hash cells (skip if `a` itself is oversized — already checked against everything below? No, check!)
      const minCX = Math.floor(ab.minX * invC);
      const minCY = Math.floor(ab.minY * invC);
      const minCZ = Math.floor(ab.minZ * invC);
      const maxCX = Math.floor(ab.maxX * invC);
      const maxCY = Math.floor(ab.maxY * invC);
      const maxCZ = Math.floor(ab.maxZ * invC);
      const span = (maxCX - minCX + 1) * (maxCY - minCY + 1) * (maxCZ - minCZ + 1);
      if (span > maxCellsPerBody || span <= 0) {
        // Oversized dynamic body: scan all bodies once
        for (let j = 0; j < n; j++) {
          if (j === i) continue;
          const b = bodies[j];
          if (b.shape.type === SHAPE_PLANE || b.shape.type === SHAPE_TRIMESH) continue;
          if (b.type === BODY_DYNAMIC && !b.sleeping && j < i) continue;
          if (!this._canPair(a, b)) continue;
          const bb = b.aabb;
          if (ab.maxX < bb.minX || ab.minX > bb.maxX ||
              ab.maxY < bb.minY || ab.minY > bb.maxY ||
              ab.maxZ < bb.minZ || ab.minZ > bb.maxZ) continue;
          // Wait: avoid duplicating if both are oversized (already handled in 2b)
          const bMinCX = Math.floor(bb.minX * invC);
          const bMinCY = Math.floor(bb.minY * invC);
          const bMinCZ = Math.floor(bb.minZ * invC);
          const bMaxCX = Math.floor(bb.maxX * invC);
          const bMaxCY = Math.floor(bb.maxY * invC);
          const bMaxCZ = Math.floor(bb.maxZ * invC);
          const bSpan = (bMaxCX - bMinCX + 1) * (bMaxCY - bMinCY + 1) * (bMaxCZ - bMinCZ + 1);
          if (bSpan > maxCellsPerBody || bSpan <= 0) continue;
          outPairs.push(i < j ? i * 65536 + j : j * 65536 + i);
        }
        continue;
      }

      const st = ++this.curStamp;
      if (st > 0x70000000) {
        this.stamp.fill(0);
        this.curStamp = 1;
      }
      localHits.length = 0;
      for (let cx = minCX; cx <= maxCX; cx++) {
        for (let cy = minCY; cy <= maxCY; cy++) {
          for (let cz = minCZ; cz <= maxCZ; cz++) {
            let e = head[hashCell(cx, cy, cz)];
            while (e !== -1) {
              const j = eBody[e];
              e = eNext[e];
              if (j === i) continue;
              if (stamp[j] === st) continue;
              stamp[j] = st;
              const b = bodies[j];
              if (b.type === BODY_DYNAMIC && !b.sleeping && j < i) continue;
              if (!this._canPair(a, b)) continue;
              const bb = b.aabb;
              if (ab.maxX < bb.minX || ab.minX > bb.maxX ||
                  ab.maxY < bb.minY || ab.minY > bb.maxY ||
                  ab.maxZ < bb.minZ || ab.minZ > bb.maxZ) continue;
              localHits.push(j);
            }
          }
        }
      }
      if (localHits.length > 1) {
        // Insertion sort small hit list for canonical deterministic pair order!
        for (let p = 1; p < localHits.length; p++) {
          const val = localHits[p];
          let q = p - 1;
          while (q >= 0 && localHits[q] > val) {
            localHits[q + 1] = localHits[q];
            q--;
          }
          localHits[q + 1] = val;
        }
      }
      for (let p = 0; p < localHits.length; p++) {
        const j = localHits[p];
        outPairs.push(i < j ? i * 65536 + j : j * 65536 + i);
      }
    }

    // Final canonical sort guarantees total determinism regardless of insertion branch
    if (outPairs.length > 1) {
      outPairs.sort((a, b) => a - b);
    }
    return outPairs;
  }
}
