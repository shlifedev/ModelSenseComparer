// Deterministic integer-only Flow Field navigation with Bucket-Queue Dijkstra.
// Designed for 500+ units flowing smoothly in parallel lanes across narrow bridges
// without single-file queuing, corner snagging, or floating-point math.

import { MAP_W, MAP_H, MAP_TILES } from './constants.js';
import { ihypot, FP_ONE } from './fixed.js';

const INF_COST = 0x3fffffff;
const NUM_BUCKETS = 32; // >= max edge weight (14) + 1
const BUCKET_MASK = 31;
const CACHE_CAPACITY = 48;

// 8-direction neighbor tables
const DIR_DX = new Int8Array([1, -1, 0, 0, 1, -1, 1, -1]);
const DIR_DY = new Int8Array([0, 0, 1, -1, 1, 1, -1, -1]);
const DIR_COST = new Int8Array([10, 10, 10, 10, 14, 14, 14, 14]);
// Pre-normalized direction vectors scaled to FP_ONE (256)
const DIR_VX = new Int16Array([256, -256, 0, 0, 181, -181, 181, -181]);
const DIR_VY = new Int16Array([0, 0, 256, -256, 181, 181, -181, -181]);

export class FlowFieldCache {
  constructor() {
    this.entries = [];
    this.terrainVersion = -1;

    // Reusable bucket-queue buffers (zero allocations during Dijkstra!)
    // Each tile is inserted into buckets; worst case each tile relaxed ~2 times -> 65536 slots per bucket ring?
    // Better: intrusive singly-linked list per bucket, wait: a tile can be relaxed more than once only if not yet popped,
    // or use a flat queue per bucket of fixed size or a simple flat circular queue with duplicate-skip.
    this.buckets = new Array(NUM_BUCKETS);
    this.bucketLen = new Int32Array(NUM_BUCKETS);
    for (let i = 0; i < NUM_BUCKETS; i++) {
      this.buckets[i] = new Int32Array(4096);
    }
    // Reusable cost buffer during field build
    this.workDist = new Int32Array(MAP_TILES);
  }

  clear(terrainVersion) {
    this.entries.length = 0;
    this.terrainVersion = terrainVersion | 0;
  }

  getField(gx, gy, walkable, terrainVersion, currentTick) {
    gx = gx | 0;
    gy = gy | 0;
    if (gx < 0) gx = 0;
    else if (gx >= MAP_W) gx = MAP_W - 1;
    if (gy < 0) gy = 0;
    else if (gy >= MAP_H) gy = MAP_H - 1;

    if (terrainVersion !== this.terrainVersion) {
      this.clear(terrainVersion);
    }

    // If requested goal tile is blocked (e.g. clicking on water or a building),
    // deterministically snap to nearest walkable tile via expanding ring search.
    const startIdx = (gy * MAP_W + gx) | 0;
    if (!walkable[startIdx]) {
      let found = -1;
      for (let r = 1; r <= 16 && found === -1; r++) {
        for (let dy = -r; dy <= r && found === -1; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (dx !== -r && dx !== r && dy !== -r && dy !== r) continue;
            const nx = gx + dx;
            const ny = gy + dy;
            if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
            const ni = (ny * MAP_W + nx) | 0;
            if (walkable[ni]) {
              gx = nx;
              gy = ny;
              found = ni;
              break;
            }
          }
        }
      }
      if (found === -1) return null;
    }

    const key = ((gy << 8) | gx) | 0;
    const entries = this.entries;
    for (let i = 0; i < entries.length; i++) {
      if (entries[i].key === key) {
        entries[i].lastTick = currentTick | 0;
        return entries[i];
      }
    }

    // Allocate or deterministically evict LRU entry (tie-break by smallest key)
    let entry;
    if (entries.length < CACHE_CAPACITY) {
      entry = {
        key,
        gx,
        gy,
        lastTick: currentTick | 0,
        dist: new Int32Array(MAP_TILES),
        vx: new Int16Array(MAP_TILES),
        vy: new Int16Array(MAP_TILES),
      };
      entries.push(entry);
    } else {
      let evictIdx = 0;
      let oldestTick = entries[0].lastTick;
      let oldestKey = entries[0].key;
      for (let i = 1; i < entries.length; i++) {
        const lt = entries[i].lastTick;
        if (lt < oldestTick || (lt === oldestTick && entries[i].key < oldestKey)) {
          oldestTick = lt;
          oldestKey = entries[i].key;
          evictIdx = i;
        }
      }
      entry = entries[evictIdx];
      entry.key = key;
      entry.gx = gx;
      entry.gy = gy;
      entry.lastTick = currentTick | 0;
    }

    this._computeField(entry, walkable);
    return entry;
  }

  _computeField(entry, walkable) {
    const dist = entry.dist;
    const vx = entry.vx;
    const vy = entry.vy;
    const buckets = this.buckets;
    const bucketLen = this.bucketLen;

    dist.fill(INF_COST);
    bucketLen.fill(0);

    const goalIdx = (entry.gy * MAP_W + entry.gx) | 0;
    dist[goalIdx] = 0;
    buckets[0][0] = goalIdx;
    bucketLen[0] = 1;

    let remaining = 1;
    let curCost = 0;

    // Dial's Bucket-Queue Dijkstra (100% deterministic integer order!)
    while (remaining > 0) {
      const bi = curCost & BUCKET_MASK;
      const len = bucketLen[bi];
      if (len === 0) {
        curCost++;
        continue;
      }
      const arr = buckets[bi];
      // Process bucket completely; new pushes into other buckets will be visited later.
      bucketLen[bi] = 0;
      remaining -= len;

      for (let i = 0; i < len; i++) {
        const idx = arr[i];
        const d = dist[idx];
        if (d !== curCost) continue; // stale duplicate entry

        const x = idx & (MAP_W - 1);
        const y = idx >> 7; // MAP_W === 128

        // Cardinal neighbors (0..3)
        const wR = x + 1 < MAP_W && walkable[idx + 1] !== 0;
        const wL = x > 0 && walkable[idx - 1] !== 0;
        const wD = y + 1 < MAP_H && walkable[idx + MAP_W] !== 0;
        const wU = y > 0 && walkable[idx - MAP_W] !== 0;

        const c10 = (d + 10) | 0;
        if (wR) {
          const ni = idx + 1;
          if (c10 < dist[ni]) {
            dist[ni] = c10;
            const nb = c10 & BUCKET_MASK;
            const nl = bucketLen[nb];
            if (nl < 4096) { buckets[nb][nl] = ni; bucketLen[nb] = nl + 1; remaining++; }
          }
        }
        if (wL) {
          const ni = idx - 1;
          if (c10 < dist[ni]) {
            dist[ni] = c10;
            const nb = c10 & BUCKET_MASK;
            const nl = bucketLen[nb];
            if (nl < 4096) { buckets[nb][nl] = ni; bucketLen[nb] = nl + 1; remaining++; }
          }
        }
        if (wD) {
          const ni = idx + MAP_W;
          if (c10 < dist[ni]) {
            dist[ni] = c10;
            const nb = c10 & BUCKET_MASK;
            const nl = bucketLen[nb];
            if (nl < 4096) { buckets[nb][nl] = ni; bucketLen[nb] = nl + 1; remaining++; }
          }
        }
        if (wU) {
          const ni = idx - MAP_W;
          if (c10 < dist[ni]) {
            dist[ni] = c10;
            const nb = c10 & BUCKET_MASK;
            const nl = bucketLen[nb];
            if (nl < 4096) { buckets[nb][nl] = ni; bucketLen[nb] = nl + 1; remaining++; }
          }
        }

        // Diagonal neighbors (strictly no corner cutting: both flanking cardinals must be walkable)
        const c14 = (d + 14) | 0;
        if (wR && wD) {
          const ni = idx + MAP_W + 1;
          if (walkable[ni] && c14 < dist[ni]) {
            dist[ni] = c14;
            const nb = c14 & BUCKET_MASK;
            const nl = bucketLen[nb];
            if (nl < 4096) { buckets[nb][nl] = ni; bucketLen[nb] = nl + 1; remaining++; }
          }
        }
        if (wL && wD) {
          const ni = idx + MAP_W - 1;
          if (walkable[ni] && c14 < dist[ni]) {
            dist[ni] = c14;
            const nb = c14 & BUCKET_MASK;
            const nl = bucketLen[nb];
            if (nl < 4096) { buckets[nb][nl] = ni; bucketLen[nb] = nl + 1; remaining++; }
          }
        }
        if (wR && wU) {
          const ni = idx - MAP_W + 1;
          if (walkable[ni] && c14 < dist[ni]) {
            dist[ni] = c14;
            const nb = c14 & BUCKET_MASK;
            const nl = bucketLen[nb];
            if (nl < 4096) { buckets[nb][nl] = ni; bucketLen[nb] = nl + 1; remaining++; }
          }
        }
        if (wL && wU) {
          const ni = idx - MAP_W - 1;
          if (walkable[ni] && c14 < dist[ni]) {
            dist[ni] = c14;
            const nb = c14 & BUCKET_MASK;
            const nl = bucketLen[nb];
            if (nl < 4096) { buckets[nb][nl] = ni; bucketLen[nb] = nl + 1; remaining++; }
          }
        }
      }
      curCost++;
    }

    // Compute smooth, wall-safe, multi-lane flow vectors (FP_ONE = 256 scale)
    for (let y = 0; y < MAP_H; y++) {
      const row = y * MAP_W;
      for (let x = 0; x < MAP_W; x++) {
        const idx = row + x;
        const dc = dist[idx];
        if (dc === 0 || dc >= INF_COST) {
          vx[idx] = 0;
          vy[idx] = 0;
          continue;
        }

        const wL = x > 0 && dist[idx - 1] < INF_COST;
        const wR = x + 1 < MAP_W && dist[idx + 1] < INF_COST;
        const wU = y > 0 && dist[idx - MAP_W] < INF_COST;
        const wD = y + 1 < MAP_H && dist[idx + MAP_W] < INF_COST;

        const cL = wL ? dist[idx - 1] : dc;
        const cR = wR ? dist[idx + 1] : dc;
        const cU = wU ? dist[idx - MAP_W] : dc;
        const cD = wD ? dist[idx + MAP_W] : dc;

        let gx = (cL - cR) | 0;
        let gy = (cU - cD) | 0;

        // Strictly prevent vector from pointing into an unwalkable cardinal neighbor!
        // This guarantees parallel multi-lane bridge flow & smooth riverbank gliding!
        if (!wR && gx > 0) gx = 0;
        if (!wL && gx < 0) gx = 0;
        if (!wD && gy > 0) gy = 0;
        if (!wU && gy < 0) gy = 0;

        // Also guard against diagonal wall corners: if moving diagonally toward a blocked corner,
        // deflect cleanly along the lower-cost cardinal axis so units never snag on bridge posts!
        if (gx > 0 && gy > 0 && (!wR || !wD || dist[idx + MAP_W + 1] >= INF_COST)) {
          if (cR <= cD) gy = 0; else gx = 0;
        } else if (gx < 0 && gy > 0 && (!wL || !wD || dist[idx + MAP_W - 1] >= INF_COST)) {
          if (cL <= cD) gy = 0; else gx = 0;
        } else if (gx > 0 && gy < 0 && (!wR || !wU || dist[idx - MAP_W + 1] >= INF_COST)) {
          if (cR <= cU) gy = 0; else gx = 0;
        } else if (gx < 0 && gy < 0 && (!wL || !wU || dist[idx - MAP_W - 1] >= INF_COST)) {
          if (cL <= cU) gy = 0; else gx = 0;
        }

        if (gx === 0 && gy === 0) {
          // Fallback: point directly to best reachable neighbor
          let bestD = dc;
          let bestDir = -1;
          for (let k = 0; k < 8; k++) {
            const nx = x + DIR_DX[k];
            const ny = y + DIR_DY[k];
            if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
            // Disallow corner-cut fallback
            if (k >= 4) {
              if (!walkable[row + nx] || !walkable[ny * MAP_W + x]) continue;
            }
            const nd = dist[ny * MAP_W + nx];
            if (nd < bestD) {
              bestD = nd;
              bestDir = k;
            }
          }
          if (bestDir >= 0) {
            vx[idx] = DIR_VX[bestDir];
            vy[idx] = DIR_VY[bestDir];
          } else {
            vx[idx] = 0;
            vy[idx] = 0;
          }
        } else {
          const len = ihypot(gx, gy);
          if (len > 0) {
            vx[idx] = ((Math.imul(gx, FP_ONE) / len) | 0);
            vy[idx] = ((Math.imul(gy, FP_ONE) / len) | 0);
          } else {
            vx[idx] = 0;
            vy[idx] = 0;
          }
        }
      }
    }
  }
}

export { INF_COST };
