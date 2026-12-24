import { RNG, hash2D } from './rng.js';
import {
  MAT,
  MAT_COUNT,
  STATE_EMPTY,
  STATE_SOLID,
  STATE_POWDER,
  STATE_LIQUID,
  STATE_GAS,
  MAT_STATE,
  MAT_DENSITY,
  MAT_DISPERSION,
  MAT_FLAGS,
  MAT_DEFAULT_LIFE,
  MAT_PALETTE_32,
  MAT_HARDNESS,
  FLAG_OPAQUE,
  FLAG_RIGID_OK,
  FLAG_FRAGILE,
  FLAG_FLAMMABLE,
  COMPILED_REACTIONS,
  REACTION_LUT,
  packABGR,
} from './materials.js';

export const WORLD_W = 2048;
export const WORLD_H = 1024;
export const CHUNK_SIZE = 32;
export const CHUNKS_X = WORLD_W / CHUNK_SIZE;
export const CHUNKS_Y = WORLD_H / CHUNK_SIZE;
export const TOTAL_CHUNKS = CHUNKS_X * CHUNKS_Y;

// Explosion queue cap per tick so massive chains feel awesome without freezing
const MAX_EXPLOSIONS_PER_TICK = 24;

export class World {
  constructor(width = WORLD_W, height = WORLD_H, seed = 42069) {
    this.w = width;
    this.h = height;
    this.size = width * height;
    this.chunkShift = 5; // 32
    this.chunkSize = 32;
    this.chunksX = Math.ceil(width / 32);
    this.chunksY = Math.ceil(height / 32);
    this.chunkCount = this.chunksX * this.chunksY;

    this.mat = new Uint8Array(this.size);
    this.colorVar = new Uint8Array(this.size);
    this.life = new Uint8Array(this.size);
    this.pixels32 = new Uint32Array(this.size);
    this.updated = new Uint16Array(this.size);

    // Double-buffered dirty bounding box per chunk (local coords 0..31)
    this.curActive = new Uint8Array(this.chunkCount);
    this.nxtActive = new Uint8Array(this.chunkCount);
    this.curMinX = new Uint8Array(this.chunkCount);
    this.curMaxX = new Uint8Array(this.chunkCount);
    this.curMinY = new Uint8Array(this.chunkCount);
    this.curMaxY = new Uint8Array(this.chunkCount);
    this.nxtMinX = new Uint8Array(this.chunkCount);
    this.nxtMaxX = new Uint8Array(this.chunkCount);
    this.nxtMinY = new Uint8Array(this.chunkCount);
    this.nxtMaxY = new Uint8Array(this.chunkCount);

    this.tick = 0;
    this.stamp = 1;
    this.rng = new RNG(seed);
    this.activeChunksLast = 0;
    this.lastStepMs = 0;
    this.reactionsTriggered = 0;
    this.reactionCounts = {};
    this.pendingExplosions = [];
    this.structuralDirtyRects = [];
    this.onExplosion = null; // callback(x, y, radius)
    this.onReaction = null; // callback(tag, x, y)
    this.enableSpontaneous = true;
    this.disableExplosions = false;
  }

  clear() {
    this.mat.fill(0);
    this.colorVar.fill(0);
    this.life.fill(0);
    this.pixels32.fill(0);
    this.updated.fill(0);
    this.curActive.fill(0);
    this.nxtActive.fill(0);
    this.pendingExplosions.length = 0;
    this.structuralDirtyRects.length = 0;
    this.activeChunksLast = 0;
    this.tick = 0;
    this.stamp = 1;
    this.reactionsTriggered = 0;
  }

  inBounds(x, y) {
    return x >= 0 && x < this.w && y >= 0 && y < this.h;
  }

  get(x, y) {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return MAT.OBSIDIAN;
    return this.mat[y * this.w + x];
  }

  isSolid(x, y) {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return true;
    return MAT_STATE[this.mat[y * this.w + x]] === STATE_SOLID;
  }

  isOpaque(x, y) {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return true;
    return (MAT_FLAGS[this.mat[y * this.w + x]] & FLAG_OPAQUE) !== 0;
  }

  isEmpty(x, y) {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return false;
    return this.mat[y * this.w + x] === MAT.EMPTY;
  }

  wake(x, y) {
    const cx = x >> 5;
    const cy = y >> 5;
    if (cx < 0 || cx >= this.chunksX || cy < 0 || cy >= this.chunksY) return;
    const lx = x & 31;
    const ly = y & 31;
    const ci = cy * this.chunksX + cx;
    const x0 = lx > 0 ? lx - 1 : 0;
    const x1 = lx < 31 ? lx + 1 : 31;
    const y0 = ly > 0 ? ly - 1 : 0;
    const y1 = ly < 31 ? ly + 1 : 31;
    if (!this.nxtActive[ci]) {
      this.nxtActive[ci] = 1;
      this.nxtMinX[ci] = x0;
      this.nxtMaxX[ci] = x1;
      this.nxtMinY[ci] = y0;
      this.nxtMaxY[ci] = y1;
    } else {
      if (x0 < this.nxtMinX[ci]) this.nxtMinX[ci] = x0;
      if (x1 > this.nxtMaxX[ci]) this.nxtMaxX[ci] = x1;
      if (y0 < this.nxtMinY[ci]) this.nxtMinY[ci] = y0;
      if (y1 > this.nxtMaxY[ci]) this.nxtMaxY[ci] = y1;
    }
    // Wake border neighbors when touching chunk edge
    if (lx === 0 && cx > 0) this._wakeCellRaw(cx - 1, cy, 31, ly);
    else if (lx === 31 && cx < this.chunksX - 1) this._wakeCellRaw(cx + 1, cy, 0, ly);
    if (ly === 0 && cy > 0) this._wakeCellRaw(cx, cy - 1, lx, 31);
    else if (ly === 31 && cy < this.chunksY - 1) this._wakeCellRaw(cx, cy + 1, lx, 0);
  }

  _wakeCellRaw(cx, cy, lx, ly) {
    const ci = cy * this.chunksX + cx;
    const x0 = lx > 0 ? lx - 1 : 0;
    const x1 = lx < 31 ? lx + 1 : 31;
    const y0 = ly > 0 ? ly - 1 : 0;
    const y1 = ly < 31 ? ly + 1 : 31;
    if (!this.nxtActive[ci]) {
      this.nxtActive[ci] = 1;
      this.nxtMinX[ci] = x0;
      this.nxtMaxX[ci] = x1;
      this.nxtMinY[ci] = y0;
      this.nxtMaxY[ci] = y1;
    } else {
      if (x0 < this.nxtMinX[ci]) this.nxtMinX[ci] = x0;
      if (x1 > this.nxtMaxX[ci]) this.nxtMaxX[ci] = x1;
      if (y0 < this.nxtMinY[ci]) this.nxtMinY[ci] = y0;
      if (y1 > this.nxtMaxY[ci]) this.nxtMaxY[ci] = y1;
    }
  }

  wakeRect(x0, y0, x1, y1) {
    const cx0 = Math.max(0, x0 >> 5);
    const cy0 = Math.max(0, y0 >> 5);
    const cx1 = Math.min(this.chunksX - 1, x1 >> 5);
    const cy1 = Math.min(this.chunksY - 1, y1 >> 5);
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const ci = cy * this.chunksX + cx;
        const lx0 = Math.max(0, x0 - (cx << 5));
        const ly0 = Math.max(0, y0 - (cy << 5));
        const lx1 = Math.min(31, x1 - (cx << 5));
        const ly1 = Math.min(31, y1 - (cy << 5));
        if (!this.nxtActive[ci]) {
          this.nxtActive[ci] = 1;
          this.nxtMinX[ci] = lx0;
          this.nxtMaxX[ci] = lx1;
          this.nxtMinY[ci] = ly0;
          this.nxtMaxY[ci] = ly1;
        } else {
          if (lx0 < this.nxtMinX[ci]) this.nxtMinX[ci] = lx0;
          if (lx1 > this.nxtMaxX[ci]) this.nxtMaxX[ci] = lx1;
          if (ly0 < this.nxtMinY[ci]) this.nxtMinY[ci] = ly0;
          if (ly1 > this.nxtMaxY[ci]) this.nxtMaxY[ci] = ly1;
        }
      }
    }
  }

  wakeAll() {
    for (let ci = 0; ci < this.chunkCount; ci++) {
      this.nxtActive[ci] = 1;
      this.nxtMinX[ci] = 0;
      this.nxtMaxX[ci] = 31;
      this.nxtMinY[ci] = 0;
      this.nxtMaxY[ci] = 31;
    }
  }

  markStructuralDirty(x0, y0, x1, y1) {
    if (this.structuralDirtyRects.length > 32) {
      // Merge into last rect to keep queue bounded
      const last = this.structuralDirtyRects[this.structuralDirtyRects.length - 1];
      last.x0 = Math.min(last.x0, x0);
      last.y0 = Math.min(last.y0, y0);
      last.x1 = Math.max(last.x1, x1);
      last.y1 = Math.max(last.y1, y1);
      return;
    }
    this.structuralDirtyRects.push({
      x0: Math.max(0, x0 | 0),
      y0: Math.max(0, y0 | 0),
      x1: Math.min(this.w - 1, x1 | 0),
      y1: Math.min(this.h - 1, y1 | 0),
    });
  }

  set(x, y, m, wakeIt = true, explicitLife = -1, explicitVar = -1) {
    const ix = x | 0;
    const iy = y | 0;
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return;
    const idx = iy * this.w + ix;
    const v = explicitVar >= 0 ? (explicitVar & 255) : (hash2D(ix, iy, this.tick + 17) & 255);
    this.mat[idx] = m;
    this.colorVar[idx] = v;
    const baseLife = explicitLife >= 0 ? explicitLife : MAT_DEFAULT_LIFE[m];
    this.life[idx] = baseLife > 0 ? Math.min(255, baseLife + (m === MAT.STEAM ? (v & 63) - 20 : (m === MAT.FIRE ? (v & 15) : 0))) : 0;
    this.pixels32[idx] = MAT_PALETTE_32[m][v];
    if (wakeIt) this.wake(ix, iy);
  }

  setRaw(idx, ix, iy, m, v, lifeVal) {
    this.mat[idx] = m;
    this.colorVar[idx] = v;
    this.life[idx] = lifeVal;
    this.pixels32[idx] = MAT_PALETTE_32[m][v];
    this.wake(ix, iy);
  }

  paintCircle(cx, cy, radius, m, onlyEmpty = false, density = 1.0, wakeIt = true) {
    const r = Math.max(0, Math.round(radius));
    const r2 = r * r;
    const x0 = Math.max(0, Math.floor(cx - r));
    const x1 = Math.min(this.w - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const y1 = Math.min(this.h - 1, Math.ceil(cy + r));
    for (let y = y0; y <= y1; y++) {
      const dy = y - cy;
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        if (dx * dx + dy * dy <= r2) {
          if (density < 1 && this.rng.next() > density) continue;
          const idx = y * this.w + x;
          if (onlyEmpty && this.mat[idx] !== MAT.EMPTY) continue;
          this.set(x, y, m, false);
        }
      }
    }
    if (wakeIt) this.wakeRect(x0 - 1, y0 - 1, x1 + 1, y1 + 1);
  }

  fillRect(x0, y0, x1, y1, m, wakeIt = false) {
    const sx = Math.max(0, Math.floor(Math.min(x0, x1)));
    const ex = Math.min(this.w - 1, Math.floor(Math.max(x0, x1)));
    const sy = Math.max(0, Math.floor(Math.min(y0, y1)));
    const ey = Math.min(this.h - 1, Math.floor(Math.max(y0, y1)));
    for (let y = sy; y <= ey; y++) {
      for (let x = sx; x <= ex; x++) {
        this.set(x, y, m, false);
      }
    }
    if (wakeIt) this.wakeRect(sx - 1, sy - 1, ex + 1, ey + 1);
  }

  paintLine(x0, y0, x1, y1, radius, m, onlyEmpty = false, density = 1.0) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / Math.max(1, radius * 0.4)));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      this.paintCircle(x0 + dx * t, y0 + dy * t, radius, m, onlyEmpty, density, true);
    }
  }

  countMaterial(m, x0 = 0, y0 = 0, x1 = this.w - 1, y1 = this.h - 1) {
    let c = 0;
    const sx = Math.max(0, x0 | 0);
    const ex = Math.min(this.w - 1, x1 | 0);
    const sy = Math.max(0, y0 | 0);
    const ey = Math.min(this.h - 1, y1 | 0);
    const mat = this.mat;
    const w = this.w;
    for (let y = sy; y <= ey; y++) {
      const row = y * w;
      for (let x = sx; x <= ex; x++) {
        if (mat[row + x] === m) c++;
      }
    }
    return c;
  }

  queueExplosion(x, y, radius, power = 4) {
    if (this.disableExplosions) return;
    if (this.pendingExplosions.length < 48) {
      this.pendingExplosions.push({ x: x | 0, y: y | 0, radius, power });
    }
  }

  explodeNow(cx, cy, radius, power = 4, silent = false) {
    const r = Math.max(3, radius | 0);
    const r2 = r * r;
    const outer = r + 5;
    const outer2 = outer * outer;
    const x0 = Math.max(1, (cx - outer) | 0);
    const x1 = Math.min(this.w - 2, (cx + outer) | 0);
    const y0 = Math.max(1, (cy - outer) | 0);
    const y1 = Math.min(this.h - 2, (cy + outer) | 0);
    const mat = this.mat;
    const w = this.w;
    let carved = false;

    for (let y = y0; y <= y1; y++) {
      const dy = y - cy;
      const dy2 = dy * dy;
      const row = y * w;
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        const d2 = dx * dx + dy2;
        if (d2 > outer2) continue;
        const idx = row + x;
        const cur = mat[idx];
        const hard = MAT_HARDNESS[cur];
        const flags = MAT_FLAGS[cur];
        if (cur === MAT.GUNPOWDER && d2 <= outer2) {
          this.set(x, y, MAT.FIRE, false, 36);
          if (this.rng.chance(0.08)) {
            this.queueExplosion(x, y, Math.max(10, Math.floor(r * 0.85)), power);
          }
          continue;
        }
        if (d2 <= r2) {
          if (cur === MAT.EMPTY || hard <= power || (flags & FLAG_FRAGILE)) {
            if (MAT_STATE[cur] === STATE_SOLID) carved = true;
            const n = this.rng.nextU32() & 255;
            if (d2 < r2 * 0.55) {
              this.set(x, y, n < 185 ? MAT.FIRE : MAT.SMOKE, false, n < 185 ? 24 + (n & 15) : 70);
            } else if (n < 120) {
              this.set(x, y, MAT.FIRE, false, 18 + (n & 15));
            } else if (n < 200) {
              this.set(x, y, MAT.SMOKE, false, 65 + (n & 31));
            } else {
              this.set(x, y, MAT.EMPTY, false);
            }
          } else if (flags & FLAG_FLAMMABLE) {
            this.set(x, y, MAT.EMBER, false, 90);
          }
        } else {
          // Outer scorch ring
          if (cur === MAT.EMPTY && (this.rng.nextU32() & 7) === 0) {
            this.set(x, y, MAT.EMBER, false, 50);
          } else if (cur === MAT.WOOD || cur === MAT.MOSS || cur === MAT.OIL) {
            this.set(x, y, MAT.FIRE, false, 40);
          }
        }
      }
    }
    this.wakeRect(x0 - 2, y0 - 2, x1 + 2, y1 + 2);
    if (carved) {
      this.markStructuralDirty(cx - r - 28, cy - r - 28, cx + r + 28, cy + r + 28);
    }
    if (!silent && this.onExplosion) {
      this.onExplosion(cx, cy, r, power);
    }
  }

  step() {
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

    // Process queued explosions first
    if (this.pendingExplosions.length > 0) {
      const batch = Math.min(MAX_EXPLOSIONS_PER_TICK, this.pendingExplosions.length);
      for (let i = 0; i < batch; i++) {
        const e = this.pendingExplosions.shift();
        this.explodeNow(e.x, e.y, e.radius, e.power);
      }
    }

    // Swap double-buffered active chunk metadata
    const tmpA = this.curActive; this.curActive = this.nxtActive; this.nxtActive = tmpA;
    const tmpMinX = this.curMinX; this.curMinX = this.nxtMinX; this.nxtMinX = tmpMinX;
    const tmpMaxX = this.curMaxX; this.curMaxX = this.nxtMaxX; this.nxtMaxX = tmpMaxX;
    const tmpMinY = this.curMinY; this.curMinY = this.nxtMinY; this.nxtMinY = tmpMinY;
    const tmpMaxY = this.curMaxY; this.curMaxY = this.nxtMaxY; this.nxtMaxY = tmpMaxY;
    this.nxtActive.fill(0);

    // Advance tick stamp (wrap safely by clearing updated buffer every 65000 ticks)
    this.tick++;
    this.stamp++;
    if (this.stamp >= 65530) {
      this.updated.fill(0);
      this.stamp = 1;
    }

    const w = this.w;
    const h = this.h;
    const chunksX = this.chunksX;
    const chunksY = this.chunksY;
    const curActive = this.curActive;
    const curMinX = this.curMinX;
    const curMaxX = this.curMaxX;
    const curMinY = this.curMinY;
    const curMaxY = this.curMaxY;
    const mat = this.mat;
    const colorVar = this.colorVar;
    const life = this.life;
    const pixels32 = this.pixels32;
    const updated = this.updated;
    const stamp = this.stamp;
    const tick = this.tick;
    const spontaneous = this.enableSpontaneous;

    let rng = this.rng.state;
    // Cycle all 4 combinations of (chunkX order) x (rowX order) so chunk borders never lock in phase!
    const chunkLeftToRight = ((tick >> 1) & 1) === 0;
    const cxStart = chunkLeftToRight ? 0 : chunksX - 1;
    const cxEnd = chunkLeftToRight ? chunksX : -1;
    const cxStep = chunkLeftToRight ? 1 : -1;
    let activeCount = 0;

    // Fast inline local chunk waking arrays
    const nxtActive = this.nxtActive;
    const nxtMinX = this.nxtMinX;
    const nxtMaxX = this.nxtMaxX;
    const nxtMinY = this.nxtMinY;
    const nxtMaxY = this.nxtMaxY;

    // Process chunks bottom-to-top for gravity
    for (let cy = chunksY - 1; cy >= 0; cy--) {
      const baseChunkRow = cy * chunksX;
      const chunkWorldY = cy << 5;

      for (let cx = cxStart; cx !== cxEnd; cx += cxStep) {
        const ci = baseChunkRow + cx;
        if (!curActive[ci]) continue;
        activeCount++;

        const chunkWorldX = cx << 5;
        const ly0 = curMinY[ci];
        const ly1 = curMaxY[ci];
        const lx0 = curMinX[ci];
        const lx1 = curMaxX[ci];
        const yMax = chunkWorldY + ly1 < h ? chunkWorldY + ly1 : h - 1;
        const yMin = chunkWorldY + ly0;
        const xMin = chunkWorldX + lx0;
        const xMax = chunkWorldX + lx1 < w ? chunkWorldX + lx1 : w - 1;

        for (let y = yMax; y >= yMin; y--) {
          const row = y * w;
          const scanRight = ((y + tick) & 1) === 0;
          const xStart = scanRight ? xMin : xMax;
          const xEnd = scanRight ? xMax + 1 : xMin - 1;
          const xStep = scanRight ? 1 : -1;

          for (let x = xStart; x !== xEnd; x += xStep) {
            const idx = row + x;
            if (updated[idx] === stamp) continue;
            const m = mat[idx];
            if (m === 0) continue;
            const state = MAT_STATE[m];

            // Inline xorshift32
            rng ^= rng << 13;
            rng ^= rng >>> 17;
            rng ^= rng << 5;
            const rval = rng >>> 0;

            // --- 1. Reaction check against 4 orthogonal neighbors (fast LUT!) ---
            if (m === MAT.FIRE || m === MAT.LAVA || m === MAT.ACID || m === MAT.WATER ||
                m === MAT.EMBER || m === MAT.STEAM || m === MAT.BLOOD || m === MAT.MOSS) {
              let reacted = false;
              const nStart = rval & 3;
              for (let k = 0; k < 4; k++) {
                const dir = (nStart + k) & 3;
                let nx = x, ny = y;
                if (dir === 0) { if (y <= 0) continue; ny = y - 1; }
                else if (dir === 1) { if (y >= h - 1) continue; ny = y + 1; }
                else if (dir === 2) { if (x <= 0) continue; nx = x - 1; }
                else { if (x >= w - 1) continue; nx = x + 1; }

                const nIdx = ny * w + nx;
                const nm = mat[nIdx];
                if (nm === 0) continue;
                const ri = REACTION_LUT[m * MAT_COUNT + nm];
                if (ri === 0) continue;
                const rule = COMPILED_REACTIONS[ri];
                if (((rval >>> (k * 6)) & 255) < rule.chance) {
                  if (rule.explode > 0) {
                    this.queueExplosion(nx, ny, rule.explode, 5);
                  }
                  if (rule.resA >= 0) {
                    const ra = rule.resA;
                    const va = (rval ^ (idx * 73)) & 255;
                    const la = rule.lifeA > 0 ? rule.lifeA : MAT_DEFAULT_LIFE[ra];
                    mat[idx] = ra;
                    colorVar[idx] = va;
                    life[idx] = la;
                    pixels32[idx] = MAT_PALETTE_32[ra][va];
                    updated[idx] = stamp;
                  } else if (rule.lifeA > 0) {
                    life[idx] = rule.lifeA;
                  }
                  if (rule.resB >= 0) {
                    const rb = rule.resB;
                    const vb = (rval ^ (nIdx * 131)) & 255;
                    const lb = rule.lifeB > 0 ? rule.lifeB : MAT_DEFAULT_LIFE[rb];
                    mat[nIdx] = rb;
                    colorVar[nIdx] = vb;
                    life[nIdx] = lb;
                    pixels32[nIdx] = MAT_PALETTE_32[rb][vb];
                    updated[nIdx] = stamp;
                    if (MAT_STATE[nm] === STATE_SOLID && MAT_STATE[rb] !== STATE_SOLID) {
                      this.markStructuralDirty(nx - 24, ny - 24, nx + 24, ny + 24);
                    }
                  } else if (rule.lifeB > 0) {
                    life[nIdx] = rule.lifeB;
                  }
                  if (rule.spawn > 0) {
                    const sy = y > 0 ? y - 1 : y;
                    const sIdx = sy * w + x;
                    if (mat[sIdx] === 0) {
                      const sp = rule.spawn;
                      const vs = (rval >>> 4) & 255;
                      mat[sIdx] = sp;
                      colorVar[sIdx] = vs;
                      life[sIdx] = MAT_DEFAULT_LIFE[sp];
                      pixels32[sIdx] = MAT_PALETTE_32[sp][vs];
                      updated[sIdx] = stamp;
                      this.wake(x, sy);
                    }
                  }
                  this.wake(x, y);
                  this.wake(nx, ny);
                  this.reactionsTriggered++;
                  if (this.onReaction) this.onReaction(rule.tag, x, y);
                  reacted = true;
                  break;
                }
              }
              if (reacted && mat[idx] !== m) continue;
            }

            // --- 2. Spontaneous life decay / condensation / moss growth ---
            if (spontaneous) {
              if (m === MAT.FIRE) {
                const l = life[idx];
                if (l <= 1) {
                  if ((rval & 3) === 0) {
                    mat[idx] = MAT.SMOKE;
                    life[idx] = 60 + (rval & 31);
                    pixels32[idx] = MAT_PALETTE_32[MAT.SMOKE][colorVar[idx]];
                  } else {
                    mat[idx] = 0; life[idx] = 0; pixels32[idx] = 0;
                  }
                  this.wake(x, y);
                  continue;
                }
                life[idx] = l - ((rval & 1) ? 2 : 1);
                this.wake(x, y);
              } else if (m === MAT.STEAM) {
                const l = life[idx];
                const hitCeil = y > 0 && MAT_STATE[mat[idx - w]] === STATE_SOLID;
                const dec = hitCeil ? 5 : ((rval & 1) === 0 ? 1 : 0);
                if (l <= dec) {
                  const v = colorVar[idx];
                  mat[idx] = MAT.WATER;
                  life[idx] = 0;
                  pixels32[idx] = MAT_PALETTE_32[MAT.WATER][v];
                  updated[idx] = stamp;
                  this.wake(x, y);
                  continue;
                }
                life[idx] = l - dec;
                this.wake(x, y);
              } else if (m === MAT.SMOKE || m === MAT.TOXIC_GAS) {
                const l = life[idx];
                if (l <= 1) {
                  mat[idx] = 0; life[idx] = 0; pixels32[idx] = 0;
                  this.wake(x, y);
                  continue;
                }
                if ((rval & 1) === 0) life[idx] = l - 1;
                this.wake(x, y);
              } else if (m === MAT.EMBER) {
                const l = life[idx];
                if ((rval & 15) === 0 && y > 0 && mat[idx - w] === 0) {
                  const fIdx = idx - w;
                  const fv = rval & 255;
                  mat[fIdx] = MAT.FIRE;
                  colorVar[fIdx] = fv;
                  life[fIdx] = 22 + (rval & 15);
                  pixels32[fIdx] = MAT_PALETTE_32[MAT.FIRE][fv];
                  this.wake(x, y - 1);
                }
                if (l <= 1) {
                  const becomeAsh = (rval & 3) < 2;
                  mat[idx] = becomeAsh ? MAT.ASH : 0;
                  life[idx] = 0;
                  pixels32[idx] = becomeAsh ? MAT_PALETTE_32[MAT.ASH][colorVar[idx]] : 0;
                  this.wake(x, y);
                  continue;
                }
                life[idx] = l - 1;
                this.wake(x, y);
              } else if (m === MAT.MOSS) {
                const l = life[idx];
                if (l > 0) {
                  if ((rval & 63) === 0) {
                    const d = (rval >>> 6) & 3;
                    const nx = d === 0 ? x - 1 : d === 1 ? x + 1 : x;
                    const ny = d === 2 ? y - 1 : d === 3 ? y + 1 : y;
                    if (nx > 1 && nx < w - 2 && ny > 1 && ny < h - 2) {
                      const nIdx = ny * w + nx;
                      if (mat[nIdx] === 0) {
                        const hasAnchor =
                          mat[(ny - 1) * w + nx] === MAT.DIRT ||
                          mat[(ny + 1) * w + nx] === MAT.DIRT ||
                          mat[ny * w + (nx - 1)] === MAT.DIRT ||
                          mat[ny * w + (nx + 1)] === MAT.DIRT ||
                          mat[(ny - 1) * w + nx] === MAT.STONE ||
                          mat[(ny + 1) * w + nx] === MAT.STONE ||
                          mat[(ny - 1) * w + nx] === MAT.WOOD ||
                          mat[(ny + 1) * w + nx] === MAT.WOOD ||
                          (mat[(ny - 1) * w + nx] === MAT.MOSS && (rval & 128) === 0);
                        if (hasAnchor) {
                          const mv = (rval >>> 8) & 255;
                          mat[nIdx] = MAT.MOSS;
                          colorVar[nIdx] = mv;
                          life[nIdx] = Math.max(0, l - 14);
                          pixels32[nIdx] = MAT_PALETTE_32[MAT.MOSS][mv];
                          updated[nIdx] = stamp;
                          this.wake(nx, ny);
                        }
                      }
                    }
                    life[idx] = l - 1;
                  }
                  this.wake(x, y);
                }
                continue;
              }
            }

            if (state === STATE_SOLID) continue;

            // --- 3. Movement rules (strictly unbiased & mass-conserving!) ---
            const density = MAT_DENSITY[m];

            if (state === STATE_POWDER) {
              if (y >= h - 1) continue;
              const downIdx = idx + w;
              const dm = mat[downIdx];
              const dState = MAT_STATE[dm];
              if (dm === 0 || (dState !== STATE_SOLID && dState !== STATE_POWDER && MAT_DENSITY[dm] < density)) {
                this._swapFast(idx, downIdx, x, y, x, y + 1, ci, cx, cy, stamp, nxtActive, nxtMinX, nxtMaxX, nxtMinY, nxtMaxY);
                continue;
              }
              const dir = (rval & 1) ? 1 : -1;
              const x1 = x + dir;
              if (x1 >= 0 && x1 < w) {
                const i1 = downIdx + dir;
                const m1 = mat[i1];
                const s1 = MAT_STATE[m1];
                if (m1 === 0 || (s1 !== STATE_SOLID && s1 !== STATE_POWDER && MAT_DENSITY[m1] < density)) {
                  this._swapFast(idx, i1, x, y, x1, y + 1, ci, cx, cy, stamp, nxtActive, nxtMinX, nxtMaxX, nxtMinY, nxtMaxY);
                  continue;
                }
              }
              const x2 = x - dir;
              if (x2 >= 0 && x2 < w) {
                const i2 = downIdx - dir;
                const m2 = mat[i2];
                const s2 = MAT_STATE[m2];
                if (m2 === 0 || (s2 !== STATE_SOLID && s2 !== STATE_POWDER && MAT_DENSITY[m2] < density)) {
                  this._swapFast(idx, i2, x, y, x2, y + 1, ci, cx, cy, stamp, nxtActive, nxtMinX, nxtMaxX, nxtMinY, nxtMaxY);
                  continue;
                }
              }
            } else if (state === STATE_LIQUID) {
              // Straight down
              if (y < h - 1) {
                const downIdx = idx + w;
                const dm = mat[downIdx];
                const ds = MAT_STATE[dm];
                if (dm === 0 || ((ds === STATE_LIQUID || ds === STATE_GAS) && MAT_DENSITY[dm] < density)) {
                  this._swapFast(idx, downIdx, x, y, x, y + 1, ci, cx, cy, stamp, nxtActive, nxtMinX, nxtMaxX, nxtMinY, nxtMaxY);
                  continue;
                }
                const dir = (rval & 1) ? 1 : -1;
                const x1 = x + dir;
                if (x1 >= 0 && x1 < w) {
                  const i1 = downIdx + dir;
                  const m1 = mat[i1];
                  const s1 = MAT_STATE[m1];
                  if (m1 === 0 || ((s1 === STATE_LIQUID || s1 === STATE_GAS) && MAT_DENSITY[m1] < density)) {
                    this._swapFast(idx, i1, x, y, x1, y + 1, ci, cx, cy, stamp, nxtActive, nxtMinX, nxtMaxX, nxtMinY, nxtMaxY);
                    continue;
                  }
                }
                const x2 = x - dir;
                if (x2 >= 0 && x2 < w) {
                  const i2 = downIdx - dir;
                  const m2 = mat[i2];
                  const s2 = MAT_STATE[m2];
                  if (m2 === 0 || ((s2 === STATE_LIQUID || s2 === STATE_GAS) && MAT_DENSITY[m2] < density)) {
                    this._swapFast(idx, i2, x, y, x2, y + 1, ci, cx, cy, stamp, nxtActive, nxtMinX, nxtMaxX, nxtMinY, nxtMaxY);
                    continue;
                  }
                }
              }

              // Symmetric horizontal dispersion: check BOTH left & right equally!
              const disp = MAT_DISPERSION[m];
              let bestL = 0, bestR = 0;
              let dropL = 0, dropR = 0;
              for (let d = 1; d <= disp; d++) {
                const lx = x - d;
                if (lx < 0) break;
                const lm = mat[row + lx];
                if (lm === 0) {
                  bestL = d;
                  if (y < h - 1 && mat[row + lx + w] === 0 && dropL === 0) dropL = d;
                } else if (MAT_STATE[lm] === STATE_GAS || (MAT_STATE[lm] === STATE_LIQUID && MAT_DENSITY[lm] < density)) {
                  bestL = d;
                  break;
                } else {
                  break;
                }
              }
              for (let d = 1; d <= disp; d++) {
                const rx = x + d;
                if (rx >= w) break;
                const rm = mat[row + rx];
                if (rm === 0) {
                  bestR = d;
                  if (y < h - 1 && mat[row + rx + w] === 0 && dropR === 0) dropR = d;
                } else if (MAT_STATE[rm] === STATE_GAS || (MAT_STATE[rm] === STATE_LIQUID && MAT_DENSITY[rm] < density)) {
                  bestR = d;
                  break;
                } else {
                  break;
                }
              }
              if (bestL === 0 && bestR === 0) continue;
              let tx = x;
              if (dropL > 0 && dropR === 0) tx = x - dropL;
              else if (dropR > 0 && dropL === 0) tx = x + dropR;
              else if (dropL > 0 && dropR > 0) {
                tx = dropL < dropR ? x - dropL : dropR < dropL ? x + dropR : ((rval & 2) ? x + dropR : x - dropL);
              } else if (bestL > 0 && bestR === 0) {
                // Only slide 1 cell on flat surface so pools level calmly & symmetrically without jitter
                tx = x - (bestL > 2 ? 2 : 1);
              } else if (bestR > 0 && bestL === 0) {
                tx = x + (bestR > 2 ? 2 : 1);
              } else {
                const step = bestL > 1 && bestR > 1 ? 2 : 1;
                tx = (rval & 2) ? x + step : x - step;
              }
              if (tx !== x) {
                this._swapFast(idx, row + tx, x, y, tx, y, ci, cx, cy, stamp, nxtActive, nxtMinX, nxtMaxX, nxtMinY, nxtMaxY);
                continue;
              }
            } else if (state === STATE_GAS) {
              const dir = (rval & 1) ? 1 : -1;
              const riseBias = m === MAT.FIRE ? 5 : 4;
              if (y > 0 && ((rval >>> 2) & 7) < riseBias) {
                const upIdx = idx - w;
                const um = mat[upIdx];
                if (um === 0 || (MAT_STATE[um] === STATE_GAS && MAT_DENSITY[um] > density)) {
                  this._swapFast(idx, upIdx, x, y, x, y - 1, ci, cx, cy, stamp, nxtActive, nxtMinX, nxtMaxX, nxtMinY, nxtMaxY);
                  continue;
                }
                const x1 = x + dir;
                if (x1 >= 0 && x1 < w) {
                  const i1 = upIdx + dir;
                  if (mat[i1] === 0) {
                    this._swapFast(idx, i1, x, y, x1, y - 1, ci, cx, cy, stamp, nxtActive, nxtMinX, nxtMaxX, nxtMinY, nxtMaxY);
                    continue;
                  }
                }
                const x2 = x - dir;
                if (x2 >= 0 && x2 < w) {
                  const i2 = upIdx - dir;
                  if (mat[i2] === 0) {
                    this._swapFast(idx, i2, x, y, x2, y - 1, ci, cx, cy, stamp, nxtActive, nxtMinX, nxtMaxX, nxtMinY, nxtMaxY);
                    continue;
                  }
                }
              }
              const tx = x + dir;
              if (tx >= 0 && tx < w && mat[row + tx] === 0) {
                this._swapFast(idx, row + tx, x, y, tx, y, ci, cx, cy, stamp, nxtActive, nxtMinX, nxtMaxX, nxtMinY, nxtMaxY);
                continue;
              }
              const tx2 = x - dir;
              if (tx2 >= 0 && tx2 < w && mat[row + tx2] === 0) {
                this._swapFast(idx, row + tx2, x, y, tx2, y, ci, cx, cy, stamp, nxtActive, nxtMinX, nxtMaxX, nxtMinY, nxtMaxY);
                continue;
              }
            }
          }
        }
      }
    }

    this.rng.state = rng >>> 0;
    this.activeChunksLast = activeCount;
    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.lastStepMs = t1 - t0;
  }

  _swapFast(i1, i2, x1, y1, x2, y2, ci, cx, cy, stamp, nxtActive, nxtMinX, nxtMaxX, nxtMinY, nxtMaxY) {
    const mat = this.mat;
    const cv = this.colorVar;
    const lf = this.life;
    const px = this.pixels32;
    const up = this.updated;

    const tm = mat[i1]; mat[i1] = mat[i2]; mat[i2] = tm;
    const tv = cv[i1]; cv[i1] = cv[i2]; cv[i2] = tv;
    const tl = lf[i1]; lf[i1] = lf[i2]; lf[i2] = tl;
    const tp = px[i1]; px[i1] = px[i2]; px[i2] = tp;
    up[i1] = stamp;
    up[i2] = stamp;

    // Fast path for waking x1,y1 inside current chunk
    const lx1 = x1 & 31;
    const ly1 = y1 & 31;
    const ax0 = lx1 > 0 ? lx1 - 1 : 0;
    const ax1 = lx1 < 31 ? lx1 + 1 : 31;
    const ay0 = ly1 > 0 ? ly1 - 1 : 0;
    const ay1 = ly1 < 31 ? ly1 + 1 : 31;
    if (!nxtActive[ci]) {
      nxtActive[ci] = 1; nxtMinX[ci] = ax0; nxtMaxX[ci] = ax1; nxtMinY[ci] = ay0; nxtMaxY[ci] = ay1;
    } else {
      if (ax0 < nxtMinX[ci]) nxtMinX[ci] = ax0;
      if (ax1 > nxtMaxX[ci]) nxtMaxX[ci] = ax1;
      if (ay0 < nxtMinY[ci]) nxtMinY[ci] = ay0;
      if (ay1 > nxtMaxY[ci]) nxtMaxY[ci] = ay1;
    }
    if (lx1 === 0 && cx > 0) this._wakeCellRaw(cx - 1, cy, 31, ly1);
    else if (lx1 === 31 && cx < this.chunksX - 1) this._wakeCellRaw(cx + 1, cy, 0, ly1);
    if (ly1 === 0 && cy > 0) this._wakeCellRaw(cx, cy - 1, lx1, 31);
    else if (ly1 === 31 && cy < this.chunksY - 1) this._wakeCellRaw(cx, cy + 1, lx1, 0);

    // Fast path for x2,y2 when it stays inside same chunk
    const cx2 = x2 >> 5;
    const cy2 = y2 >> 5;
    if (cx2 === cx && cy2 === cy) {
      const lx2 = x2 & 31;
      const ly2 = y2 & 31;
      const bx0 = lx2 > 0 ? lx2 - 1 : 0;
      const bx1 = lx2 < 31 ? lx2 + 1 : 31;
      const by0 = ly2 > 0 ? ly2 - 1 : 0;
      const by1 = ly2 < 31 ? ly2 + 1 : 31;
      if (bx0 < nxtMinX[ci]) nxtMinX[ci] = bx0;
      if (bx1 > nxtMaxX[ci]) nxtMaxX[ci] = bx1;
      if (by0 < nxtMinY[ci]) nxtMinY[ci] = by0;
      if (by1 > nxtMaxY[ci]) nxtMaxY[ci] = by1;
      if (lx2 === 0 && cx > 0) this._wakeCellRaw(cx - 1, cy, 31, ly2);
      else if (lx2 === 31 && cx < this.chunksX - 1) this._wakeCellRaw(cx + 1, cy, 0, ly2);
      if (ly2 === 0 && cy > 0) this._wakeCellRaw(cx, cy - 1, lx2, 31);
      else if (ly2 === 31 && cy < this.chunksY - 1) this._wakeCellRaw(cx, cy + 1, lx2, 0);
    } else {
      this.wake(x2, y2);
    }
  }

  // Blit visible rectangle directly into an ImageData Uint32Array view with animated shimmer
  renderToBuffer(dest32, viewX, viewY, viewW, viewH) {
    const w = this.w;
    const h = this.h;
    const srcMat = this.mat;
    const srcPx = this.pixels32;
    const srcLife = this.life;
    const t = this.tick;

    const sx0 = Math.floor(viewX);
    const sy0 = Math.floor(viewY);

    for (let dy = 0; dy < viewH; dy++) {
      const wy = sy0 + dy;
      const dstRow = dy * viewW;
      if (wy < 0 || wy >= h) {
        dest32.fill(0xff100d14, dstRow, dstRow + viewW);
        continue;
      }
      const srcRow = wy * w;
      for (let dx = 0; dx < viewW; dx++) {
        const wx = sx0 + dx;
        if (wx < 0 || wx >= w) {
          dest32[dstRow + dx] = 0xff100d14;
          continue;
        }
        const idx = srcRow + wx;
        const m = srcMat[idx];
        if (m === 0) {
          dest32[dstRow + dx] = 0;
          continue;
        }
        let col = srcPx[idx];
        // Lightweight visual shimmer for emissive/liquid/metallic materials inside viewport only
        if (m === MAT.LAVA) {
          const wave = ((wx * 3 + wy * 2 + (t >> 1)) ^ (wx * 7 - wy * 5)) & 31;
          if (wave > 22) col = packABGR(255, 224, 92, 255);
          else if (wave < 5) col = packABGR(214, 52, 16, 255);
        } else if (m === MAT.FIRE) {
          const l = srcLife[idx];
          if (l > 30) col = packABGR(255, 242, 148, 250);
          else if (l > 18) col = packABGR(255, 164, 38, 242);
          else if (l > 8) col = packABGR(242, 82, 20, 220);
          else col = packABGR(164, 40, 22, 175);
        } else if (m === MAT.WATER) {
          if (((wx + (t >> 2) + wy * 3) & 31) === 0 && (wy === 0 || srcMat[idx - w] === 0)) {
            col = packABGR(148, 214, 255, 228);
          }
        } else if (m === MAT.GOLD) {
          if (((wx * 13 + wy * 7 + t) & 63) === 0) {
            col = packABGR(255, 252, 212, 255);
          }
        } else if (m === MAT.ACID) {
          if (((wx * 5 + wy * 11 - (t >> 1)) & 31) === 0) {
            col = packABGR(188, 255, 128, 242);
          }
        }
        dest32[dstRow + dx] = col;
      }
    }
  }
}

export function canDetachMaterial(m) {
  return (MAT_FLAGS[m] & FLAG_RIGID_OK) !== 0;
}
