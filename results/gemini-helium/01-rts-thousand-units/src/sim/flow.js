// Deterministic integer Flow-Field pathfinder using Dial's algorithm
// with exact doubly-linked bucket lists (O(N), zero corruption, zero allocations per query).
import { MAP_W, MAP_H, MAP_TILES } from './defs.js';

const INF = 0x3fffffff;
const BUCKET_COUNT = 32; // strictly > max edge weight (14)
const CACHE_MAX = 32;

const DX8 = new Int8Array([1, -1, 0, 0, 1, 1, -1, -1]);
const DY8 = new Int8Array([0, 0, 1, -1, 1, -1, 1, -1]);
const DC8 = new Uint8Array([10, 10, 10, 10, 14, 14, 14, 14]);

export class FlowField {
  constructor() {
    this.goalKey = -1;
    this.terrainVersion = -1;
    this.lastUsed = 0;
    this.goalX = 0;
    this.goalY = 0;
    this.dist = new Int32Array(MAP_TILES);
    this.vx = new Int8Array(MAP_TILES);
    this.vy = new Int8Array(MAP_TILES);
  }
}

export class FlowCache {
  constructor() {
    this.fields = [];
    for (let i = 0; i < CACHE_MAX; i++) this.fields.push(new FlowField());
    this.useCounter = 0;

    // Doubly-linked circular bucket queue for exact O(1) decrease-key
    this.bucketHead = new Int32Array(BUCKET_COUNT);
    this.prevNode = new Int32Array(MAP_TILES);
    this.nextNode = new Int32Array(MAP_TILES);
    this.nodeBucket = new Int8Array(MAP_TILES);

    // BFS scratch for nearest walkable fallback
    this.bfsQueue = new Int32Array(MAP_TILES);
    this.bfsSeen = new Uint32Array(MAP_TILES);
    this.bfsStamp = 1;
  }

  clear() {
    for (let i = 0; i < CACHE_MAX; i++) {
      this.fields[i].goalKey = -1;
      this.fields[i].terrainVersion = -1;
      this.fields[i].lastUsed = 0;
    }
    this.useCounter = 0;
  }

  findNearestWalkable(walkable, gx, gy) {
    if (gx < 0) gx = 0;
    if (gy < 0) gy = 0;
    if (gx >= MAP_W) gx = MAP_W - 1;
    if (gy >= MAP_H) gy = MAP_H - 1;
    const startIdx = gy * MAP_W + gx;
    if (walkable[startIdx]) return startIdx;

    this.bfsStamp = (this.bfsStamp + 1) >>> 0;
    if (this.bfsStamp === 0) {
      this.bfsSeen.fill(0);
      this.bfsStamp = 1;
    }
    const stamp = this.bfsStamp;
    const q = this.bfsQueue;
    const seen = this.bfsSeen;
    let head = 0;
    let tail = 0;
    q[tail++] = startIdx;
    seen[startIdx] = stamp;

    while (head < tail) {
      const idx = q[head++];
      const x = idx % MAP_W;
      const y = (idx / MAP_W) | 0;
      for (let d = 0; d < 8; d++) {
        const nx = x + DX8[d];
        const ny = y + DY8[d];
        if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
        const ni = ny * MAP_W + nx;
        if (seen[ni] === stamp) continue;
        if (walkable[ni]) return ni;
        seen[ni] = stamp;
        q[tail++] = ni;
      }
    }
    return startIdx;
  }

  get(walkable, terrainVersion, rawGx, rawGy) {
    const gx = rawGx < 0 ? 0 : (rawGx >= MAP_W ? MAP_W - 1 : rawGx);
    const gy = rawGy < 0 ? 0 : (rawGy >= MAP_H ? MAP_H - 1 : rawGy);
    const goalKey = gy * MAP_W + gx;
    this.useCounter++;

    let oldest = this.fields[0];
    for (let i = 0; i < CACHE_MAX; i++) {
      const f = this.fields[i];
      if (f.goalKey === goalKey && f.terrainVersion === terrainVersion) {
        f.lastUsed = this.useCounter;
        return f;
      }
      if (f.lastUsed < oldest.lastUsed) oldest = f;
    }

    oldest.goalKey = goalKey;
    oldest.terrainVersion = terrainVersion;
    oldest.lastUsed = this.useCounter;
    this._build(oldest, walkable, gx, gy);
    return oldest;
  }

  _build(field, walkable, gx, gy) {
    const dist = field.dist;
    dist.fill(INF);

    const startIdx = this.findNearestWalkable(walkable, gx, gy);
    field.goalX = startIdx % MAP_W;
    field.goalY = (startIdx / MAP_W) | 0;

    const bHead = this.bucketHead;
    const prev = this.prevNode;
    const next = this.nextNode;
    const nBkt = this.nodeBucket;
    bHead.fill(-1);
    nBkt.fill(-1);

    // Insert goal into bucket 0
    dist[startIdx] = 0;
    prev[startIdx] = -1;
    next[startIdx] = -1;
    bHead[0] = startIdx;
    nBkt[startIdx] = 0;

    let remaining = 1;
    let curDist = 0;

    while (remaining > 0) {
      let bIdx = curDist & (BUCKET_COUNT - 1);
      while (bHead[bIdx] === -1) {
        curDist++;
        bIdx = curDist & (BUCKET_COUNT - 1);
      }
      // Pop head of bucket bIdx
      const idx = bHead[bIdx];
      const after = next[idx];
      bHead[bIdx] = after;
      if (after !== -1) prev[after] = -1;
      nBkt[idx] = -1;
      remaining--;

      const d0 = dist[idx];
      const x = idx % MAP_W;
      const y = (idx / MAP_W) | 0;

      for (let d = 0; d < 8; d++) {
        const nx = x + DX8[d];
        const ny = y + DY8[d];
        if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
        const ni = ny * MAP_W + nx;
        if (!walkable[ni]) continue;

        if (d >= 4) {
          if (!walkable[y * MAP_W + nx] || !walkable[ny * MAP_W + x]) continue;
        }

        const nd = d0 + DC8[d];
        if (nd < dist[ni]) {
          // Remove ni from previous bucket if queued
          const oldB = nBkt[ni];
          if (oldB !== -1) {
            const p = prev[ni];
            const n = next[ni];
            if (p !== -1) next[p] = n;
            else bHead[oldB] = n;
            if (n !== -1) prev[n] = p;
          } else {
            remaining++;
          }
          dist[ni] = nd;
          const nb = nd & (BUCKET_COUNT - 1);
          const oldHead = bHead[nb];
          prev[ni] = -1;
          next[ni] = oldHead;
          if (oldHead !== -1) prev[oldHead] = ni;
          bHead[nb] = ni;
          nBkt[ni] = nb;
        }
      }
    }

    // Build smooth integer flow vectors from exact integration field
    const vx = field.vx;
    const vy = field.vy;
    for (let y = 0; y < MAP_H; y++) {
      const row = y * MAP_W;
      for (let x = 0; x < MAP_W; x++) {
        const idx = row + x;
        const d0 = dist[idx];
        if (!walkable[idx] || d0 === INF || d0 === 0) {
          vx[idx] = 0;
          vy[idx] = 0;
          continue;
        }

        let bestD = d0;
        let bestX = 0;
        let bestY = 0;
        for (let d = 0; d < 8; d++) {
          const nx = x + DX8[d];
          const ny = y + DY8[d];
          if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
          const ni = ny * MAP_W + nx;
          if (!walkable[ni]) continue;
          if (d >= 4 && (!walkable[row + nx] || !walkable[ny * MAP_W + x])) continue;
          const nd = dist[ni];
          if (nd < bestD) {
            bestD = nd;
            bestX = DX8[d];
            bestY = DY8[d];
          }
        }

        const wL = x > 0 && walkable[idx - 1];
        const wR = x < MAP_W - 1 && walkable[idx + 1];
        const wU = y > 0 && walkable[idx - MAP_W];
        const wD = y < MAP_H - 1 && walkable[idx + MAP_W];

        let gxVal = 0;
        let gyVal = 0;
        if (wL && wR && dist[idx - 1] < INF && dist[idx + 1] < INF) {
          gxVal = dist[idx - 1] - dist[idx + 1];
        } else if (wL && dist[idx - 1] < INF && dist[idx - 1] < d0) {
          gxVal = dist[idx - 1] - d0;
        } else if (wR && dist[idx + 1] < INF && dist[idx + 1] < d0) {
          gxVal = d0 - dist[idx + 1];
        }

        if (wU && wD && dist[idx - MAP_W] < INF && dist[idx + MAP_W] < INF) {
          gyVal = dist[idx - MAP_W] - dist[idx + MAP_W];
        } else if (wU && dist[idx - MAP_W] < INF && dist[idx - MAP_W] < d0) {
          gyVal = dist[idx - MAP_W] - d0;
        } else if (wD && dist[idx + MAP_W] < INF && dist[idx + MAP_W] < d0) {
          gyVal = d0 - dist[idx + MAP_W];
        }

        const dot = gxVal * bestX + gyVal * bestY;
        if (dot <= 0) {
          gxVal = bestX * 10;
          gyVal = bestY * 10;
        } else if (bestX !== 0 && bestY === 0 && !wU && !wD) {
          gyVal = 0;
        } else if (bestY !== 0 && bestX === 0 && !wL && !wR) {
          gxVal = 0;
        }

        const ax = gxVal < 0 ? -gxVal : gxVal;
        const ay = gyVal < 0 ? -gyVal : gyVal;
        if (ax === 0 && ay === 0) {
          vx[idx] = bestX * 100;
          vy[idx] = bestY * 100;
        } else {
          const mx = ax > ay ? ax : ay;
          const mn = ax > ay ? ay : ax;
          const len = mx + ((mn * 3) >> 3);
          vx[idx] = ((gxVal * 100) / len) | 0;
          vy[idx] = ((gyVal * 100) / len) | 0;
        }
      }
    }
  }
}
