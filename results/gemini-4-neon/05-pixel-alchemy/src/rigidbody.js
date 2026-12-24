// Exact Pixel-Shape 2D Rigid Body Physics Engine
// - Detects detached solid terrain islands via local BFS flood-fill
// - Preserves exact pixel mask, color grain, mass, center of mass, and moment of inertia
// - Rolls, tumbles, bounces, and stacks via perimeter-pixel impulse + friction solver
// - Floats/sinks in liquids (wood & ice float on water; stone & metal sink)
// - Burns, melts, corrodes pixel-by-pixel, dynamically updates shape/COM/inertia,
//   and splits into independently moving RigidBody fragments when severed!

import {
  MAT,
  MAT_SOLID,
  MAT_LIQUID,
  MAT_DETACHABLE,
  MAT_DENSITY,
  MAT_MASS,
  MAT_FLAMMABLE,
  MAT_BLAST_RESIST,
} from './materials.js';

const MAX_BODIES = 48;
const MAX_DETACH_PIXELS = 1800;
const MIN_BODY_PIXELS = 5;
const MIN_FRAG_PIXELS = 3;
const GRAVITY = 0.16;

let nextBodyId = 1;

export class RigidBody {
  constructor(x, y, w, h, cells, colorVar, angle = 0, vx = 0, vy = 0, omega = 0) {
    this.id = nextBodyId++;
    this.x = x; // world center of mass X
    this.y = y; // world center of mass Y
    this.vx = vx;
    this.vy = vy;
    this.angle = angle;
    this.omega = omega;

    this.w = w;
    this.h = h;
    this.cells = cells; // Uint8Array(w * h)
    this.colorVar = colorVar; // Uint8Array(w * h)
    this.burnTimer = new Uint8Array(w * h);

    // Initialize burn timers for any pre-existing EMBER pixels
    for (let i = 0; i < cells.length; i++) {
      if (cells[i] === MAT.EMBER) {
        this.burnTimer[i] = 55 + ((i * 17) & 31);
      }
    }

    this.comX = w * 0.5;
    this.comY = h * 0.5;
    this.pixelCount = 0;
    this.mass = 1;
    this.invMass = 1;
    this.inertia = 1;
    this.invInertia = 1;
    this.avgDensity = 1.5;
    this.radius = 4;
    this.restitution = 0.22;
    this.friction = 0.55;
    this.isBurning = false;
    this.mutated = false;
    this.sleepFrames = 0;
    this.alive = true;

    // Surface/perimeter pixels in local COM-relative coordinates
    this.perimCount = 0;
    this.perimLX = new Float32Array(0);
    this.perimLY = new Float32Array(0);
    this.perimNX = new Float32Array(0);
    this.perimNY = new Float32Array(0);
    this.perimIdx = new Int32Array(0);

    this.recomputeProperties(false);
  }

  // Recompute COM, mass, moment of inertia, bounding radius, and perimeter collision pixels.
  // If shiftWorldPos=true, adjusts (x, y) so remaining pixels stay at their exact world positions!
  recomputeProperties(shiftWorldPos = true) {
    const w = this.w;
    const h = this.h;
    const cells = this.cells;
    let totalMass = 0;
    let sumX = 0;
    let sumY = 0;
    let count = 0;
    let burning = false;

    for (let ly = 0; ly < h; ly++) {
      const row = ly * w;
      for (let lx = 0; lx < w; lx++) {
        const m = cells[row + lx];
        if (m === 0) continue;
        const pm = MAT_MASS[m] || 1.0;
        totalMass += pm;
        sumX += (lx + 0.5) * pm;
        sumY += (ly + 0.5) * pm;
        count++;
        if (m === MAT.EMBER) burning = true;
      }
    }

    this.pixelCount = count;
    this.isBurning = burning;
    if (count < MIN_FRAG_PIXELS || totalMass <= 0) {
      this.alive = false;
      return;
    }

    const oldComX = this.comX;
    const oldComY = this.comY;
    const newComX = sumX / totalMass;
    const newComY = sumY / totalMass;

    if (shiftWorldPos) {
      const dcx = newComX - oldComX;
      const dcy = newComY - oldComY;
      const c = Math.cos(this.angle);
      const s = Math.sin(this.angle);
      this.x += dcx * c - dcy * s;
      this.y += dcx * s + dcy * c;
    }

    this.comX = newComX;
    this.comY = newComY;
    this.mass = totalMass;
    this.invMass = 1 / totalMass;
    this.avgDensity = totalMass / count;

    // Second pass: moment of inertia, bounding radius, and exact perimeter pixels
    let inertia = 0;
    let maxR2 = 1;
    const pLX = [];
    const pLY = [];
    const pNX = [];
    const pNY = [];
    const pIdx = [];

    for (let ly = 0; ly < h; ly++) {
      const row = ly * w;
      for (let lx = 0; lx < w; lx++) {
        const idx = row + lx;
        const m = cells[idx];
        if (m === 0) continue;
        const rx = lx + 0.5 - newComX;
        const ry = ly + 0.5 - newComY;
        const r2 = rx * rx + ry * ry;
        const pm = MAT_MASS[m] || 1.0;
        inertia += pm * (r2 + 0.167);
        if (r2 > maxR2) maxR2 = r2;

        // Check if on perimeter (any 4-neighbor outside bounds or empty)
        const upEmpty = ly === 0 || cells[idx - w] === 0;
        const dnEmpty = ly === h - 1 || cells[idx + w] === 0;
        const lfEmpty = lx === 0 || cells[idx - 1] === 0;
        const rtEmpty = lx === w - 1 || cells[idx + 1] === 0;
        if (upEmpty || dnEmpty || lfEmpty || rtEmpty) {
          // Compute outward local normal from 3x3 empty occupancy
          let nx = 0, ny = 0;
          for (let oy = -1; oy <= 1; oy++) {
            const ny2 = ly + oy;
            for (let ox = -1; ox <= 1; ox++) {
              if (ox === 0 && oy === 0) continue;
              const nx2 = lx + ox;
              if (nx2 < 0 || nx2 >= w || ny2 < 0 || ny2 >= h || cells[ny2 * w + nx2] === 0) {
                nx += ox;
                ny += oy;
              }
            }
          }
          const nl = Math.hypot(nx, ny);
          if (nl > 0.001) { nx /= nl; ny /= nl; }
          else {
            const rl = Math.hypot(rx, ry) || 1;
            nx = rx / rl; ny = ry / rl;
          }
          pLX.push(rx);
          pLY.push(ry);
          pNX.push(nx);
          pNY.push(ny);
          pIdx.push(idx);
        }
      }
    }

    this.inertia = Math.max(inertia, totalMass * 2.0);
    this.invInertia = 1 / this.inertia;
    this.radius = Math.sqrt(maxR2) + 1.0;

    this.perimCount = pLX.length;
    this.perimLX = Float32Array.from(pLX);
    this.perimLY = Float32Array.from(pLY);
    this.perimNX = Float32Array.from(pNX);
    this.perimNY = Float32Array.from(pNY);
    this.perimIdx = Int32Array.from(pIdx);
  }

  // Query material at world point (wx, wy); returns 0 if outside or empty
  sampleWorld(wx, wy) {
    const dx = wx - this.x;
    const dy = wy - this.y;
    if (dx * dx + dy * dy > this.radius * this.radius) return 0;
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    const lx = Math.floor(dx * c + dy * s + this.comX);
    const ly = Math.floor(-dx * s + dy * c + this.comY);
    if (lx < 0 || lx >= this.w || ly < 0 || ly >= this.h) return 0;
    return this.cells[ly * this.w + lx];
  }

  applyImpulse(jx, jy, rx, ry) {
    this.vx += jx * this.invMass;
    this.vy += jy * this.invMass;
    this.omega += (rx * jy - ry * jx) * this.invInertia;
    this.sleepFrames = 0;
  }
}

export class RigidBodyManager {
  constructor(world) {
    this.world = world;
    this.bodies = [];
    this.rng = 0x12345678;

    // Reusable scratch buffers for terrain detachment BFS (zero allocation)
    this._searchMaxSide = 192;
    this._visited = new Uint8Array(this._searchMaxSide * this._searchMaxSide);
    this._queue = new Int32Array(this._searchMaxSide * this._searchMaxSide);
    this._compX = new Int16Array(MAX_DETACH_PIXELS + 8);
    this._compY = new Int16Array(MAX_DETACH_PIXELS + 8);
  }

  clear() {
    this.bodies.length = 0;
  }

  _rand() {
    let r = this.rng;
    r ^= r << 13; r ^= r >>> 17; r ^= r << 5;
    this.rng = r;
    return (r >>> 0) / 4294967296;
  }

  // Direct helper to spawn a custom pixel-grid rigid body (used by sandbox & demo)
  spawnFromGrid(centerX, centerY, w, h, cells, colorVar = null, angle = 0, vx = 0, vy = 0, omega = 0) {
    if (this.bodies.length >= MAX_BODIES) {
      // Remove oldest sleeping or smallest body to keep count bounded
      this.bodies.shift();
    }
    const cv = colorVar || new Uint8Array(w * h);
    if (!colorVar) {
      for (let i = 0; i < cv.length; i++) cv[i] = (i * 13 + 7) & 31;
    }
    const b = new RigidBody(centerX, centerY, w, h, cells, cv, angle, vx, vy, omega);
    if (b.alive) {
      this.bodies.push(b);
      return b;
    }
    return null;
  }

  // Spawn a preset shape (plank, boulder, L-beam, crate, iceBlock)
  spawnPreset(shape, material, cx, cy, size = 14, vx = 0, vy = 0, omega = 0) {
    let w = size, h = size;
    if (shape === 'plank') { w = Math.max(12, size * 2); h = Math.max(5, Math.round(size * 0.45)); }
    else if (shape === 'pillar') { w = Math.max(6, Math.round(size * 0.5)); h = Math.max(14, size * 2); }
    const cells = new Uint8Array(w * h);
    const cv = new Uint8Array(w * h);
    const rx = (w - 1) * 0.5;
    const ry = (h - 1) * 0.5;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let fill = false;
        if (shape === 'box' || shape === 'plank' || shape === 'pillar') {
          fill = true;
        } else if (shape === 'boulder') {
          const dx = (x - rx) / (rx + 0.5);
          const dy = (y - ry) / (ry + 0.5);
          const ang = Math.atan2(dy, dx);
          const wobble = 0.85 + 0.14 * Math.sin(ang * 3 + 1.1) + 0.08 * Math.cos(ang * 5);
          fill = (dx * dx + dy * dy) <= wobble * wobble;
        } else if (shape === 'L') {
          fill = x < Math.max(4, Math.floor(w * 0.4)) || y >= h - Math.max(4, Math.floor(h * 0.4));
        } else if (shape === 'hollowCrate') {
          const border = 2;
          fill = x < border || x >= w - border || y < border || y >= h - border || (Math.abs(x - y) <= 1);
        }
        if (fill) {
          cells[y * w + x] = material;
          cv[y * w + x] = Math.floor(this._rand() * 32);
        }
      }
    }
    return this.spawnFromGrid(cx, cy, w, h, cells, cv, 0, vx, vy, omega);
  }

  // Detect any solid terrain islands detached around (minX..maxX, minY..maxY) and convert them to RigidBodies!
  checkDetachment(minX, minY, maxX, maxY) {
    if (this.bodies.length >= MAX_BODIES) return 0;

    const world = this.world;
    const W = world.width;
    const H = world.height;
    const mat = world.mat;
    const cv = world.colorVar;

    const margin = 72;
    const bx0 = Math.max(1, Math.min(W - 2, (minX - margin) | 0));
    const by0 = Math.max(1, Math.min(H - 2, (minY - margin) | 0));
    let bx1 = Math.max(1, Math.min(W - 2, (maxX + margin) | 0));
    let by1 = Math.max(1, Math.min(H - 2, (maxY + margin) | 0));

    // Clamp search window to scratch buffer size
    const maxS = this._searchMaxSide;
    if (bx1 - bx0 + 1 > maxS) bx1 = bx0 + maxS - 1;
    if (by1 - by0 + 1 > maxS) by1 = by0 + maxS - 1;

    const sw = bx1 - bx0 + 1;
    const sh = by1 - by0 + 1;
    const visited = this._visited;
    visited.fill(0, 0, sw * sh);

    const queue = this._queue;
    const compX = this._compX;
    const compY = this._compY;

    // Seed scan only within slightly expanded carved zone (fast & catches newly severed neighbors)
    const sx0 = Math.max(bx0 + 1, (minX - 4) | 0);
    const sx1 = Math.min(bx1 - 1, (maxX + 4) | 0);
    const sy0 = Math.max(by0 + 1, (minY - 4) | 0);
    const sy1 = Math.min(by1 - 1, (maxY + 4) | 0);

    let spawned = 0;

    for (let sy = sy0; sy <= sy1; sy++) {
      const wRow = sy * W;
      const lRow = (sy - by0) * sw;
      for (let sx = sx0; sx <= sx1; sx++) {
        const m0 = mat[wRow + sx];
        if (!MAT_DETACHABLE[m0]) continue;
        const lIdx0 = lRow + (sx - bx0);
        if (visited[lIdx0]) continue;

        // BFS connected structural solid component
        let qHead = 0;
        let qTail = 0;
        visited[lIdx0] = 1;
        queue[qTail++] = lIdx0;

        let anchored = false;
        let count = 0;
        let cMinX = sx, cMaxX = sx, cMinY = sy, cMaxY = sy;

        while (qHead < qTail) {
          const cur = queue[qHead++];
          const ly = (cur / sw) | 0;
          const lx = cur - ly * sw;
          const wx = bx0 + lx;
          const wy = by0 + ly;

          if (lx === 0 || lx === sw - 1 || ly === 0 || ly === sh - 1) {
            anchored = true;
          }

          if (!anchored) {
            if (count >= MAX_DETACH_PIXELS) {
              anchored = true;
            } else {
              compX[count] = wx;
              compY[count] = wy;
              count++;
              if (wx < cMinX) cMinX = wx;
              if (wx > cMaxX) cMaxX = wx;
              if (wy < cMinY) cMinY = wy;
              if (wy > cMaxY) cMaxY = wy;
            }
          }

          // Explore 4 neighbors (structural solids: detachable OR bedrock)
          // Left
          if (lx > 0) {
            const ni = cur - 1;
            if (!visited[ni]) {
              const nm = mat[wy * W + (wx - 1)];
              if (nm === MAT.BEDROCK) anchored = true;
              else if (MAT_DETACHABLE[nm]) { visited[ni] = 1; queue[qTail++] = ni; }
            }
          }
          // Right
          if (lx < sw - 1) {
            const ni = cur + 1;
            if (!visited[ni]) {
              const nm = mat[wy * W + (wx + 1)];
              if (nm === MAT.BEDROCK) anchored = true;
              else if (MAT_DETACHABLE[nm]) { visited[ni] = 1; queue[qTail++] = ni; }
            }
          }
          // Up
          if (ly > 0) {
            const ni = cur - sw;
            if (!visited[ni]) {
              const nm = mat[(wy - 1) * W + wx];
              if (nm === MAT.BEDROCK) anchored = true;
              else if (MAT_DETACHABLE[nm]) { visited[ni] = 1; queue[qTail++] = ni; }
            }
          }
          // Down
          if (ly < sh - 1) {
            const ni = cur + sw;
            if (!visited[ni]) {
              const nm = mat[(wy + 1) * W + wx];
              if (nm === MAT.BEDROCK) anchored = true;
              else if (MAT_DETACHABLE[nm]) { visited[ni] = 1; queue[qTail++] = ni; }
            }
          }
        }

        if (anchored || count === 0) continue;

        // Detached island found!
        if (count < MIN_BODY_PIXELS) {
          // Crumble tiny specks into powder/water/smoke so nothing floats weirdly
          for (let i = 0; i < count; i++) {
            const px = compX[i], py = compY[i];
            const idx = py * W + px;
            const pm = mat[idx];
            if (pm === MAT.ICE) mat[idx] = MAT.WATER;
            else if (pm === MAT.WOOD || pm === MAT.MOSS || pm === MAT.EMBER) mat[idx] = MAT.SMOKE;
            else mat[idx] = MAT.SAND;
            world.life[idx] = 0;
          }
          world.wakeRect(cMinX - 1, cMinY - 1, cMaxX + 1, cMaxY + 1);
          continue;
        }

        // Convert exact detached pixel shape into a RigidBody!
        const bw = cMaxX - cMinX + 1;
        const bh = cMaxY - cMinY + 1;
        const bCells = new Uint8Array(bw * bh);
        const bCV = new Uint8Array(bw * bh);

        for (let i = 0; i < count; i++) {
          const px = compX[i], py = compY[i];
          const wIdx = py * W + px;
          const bIdx = (py - cMinY) * bw + (px - cMinX);
          bCells[bIdx] = mat[wIdx];
          bCV[bIdx] = cv[wIdx];
          mat[wIdx] = MAT.EMPTY;
          world.life[wIdx] = 0;
        }
        world.wakeRect(cMinX - 2, cMinY - 2, cMaxX + 2, cMaxY + 2);

        // Create RigidBody aligned with exact original world pixel coordinates
        const temp = new RigidBody(0, 0, bw, bh, bCells, bCV, 0, 0, 0.25, (this._rand() - 0.5) * 0.04);
        temp.x = cMinX + temp.comX;
        temp.y = cMinY + temp.comY;
        if (temp.alive) {
          if (this.bodies.length >= MAX_BODIES) this.bodies.shift();
          this.bodies.push(temp);
          spawned++;
        }
      }
    }

    return spawned;
  }

  // Blast or ignite rigid bodies inside a world circle (e.g. from explosions & spells)
  damageInRadius(cx, cy, radius, power = 1.0, ignite = false, knockback = 3.2) {
    const r2 = radius * radius;
    const newlyCreated = [];
    for (let bi = 0; bi < this.bodies.length; bi++) {
      const b = this.bodies[bi];
      if (!b.alive) continue;
      const dx = b.x - cx;
      const dy = b.y - cy;
      const reach = radius + b.radius + 2;
      if (dx * dx + dy * dy > reach * reach) continue;

      const c = Math.cos(b.angle);
      const s = Math.sin(b.angle);
      const w = b.w;
      const h = b.h;
      const cells = b.cells;

      // Apply impulse from blast center
      const dist = Math.hypot(dx, dy) || 1;
      const falloff = Math.max(0, 1 - dist / (radius + b.radius + 8));
      if (falloff > 0 && knockback > 0) {
        const imp = knockback * falloff * power * Math.min(b.mass * 0.45, 35);
        b.applyImpulse((dx / dist) * imp, (dy / dist) * imp - imp * 0.25, -dx * 0.25, -dy * 0.25);
      }

      // Carve / ignite individual pixels on the rigid body
      let hitAny = false;
      for (let ly = 0; ly < h; ly++) {
        const row = ly * w;
        const lry = ly + 0.5 - b.comY;
        for (let lx = 0; lx < w; lx++) {
          const idx = row + lx;
          const m = cells[idx];
          if (m === 0) continue;
          const lrx = lx + 0.5 - b.comX;
          const wx = b.x + lrx * c - lry * s;
          const wy = b.y + lrx * s + lry * c;
          const pdx = wx - cx;
          const pdy = wy - cy;
          const pd2 = pdx * pdx + pdy * pdy;
          if (pd2 > r2) continue;

          const norm = Math.sqrt(pd2) / Math.max(1, radius);
          const force = (1.15 - norm) * power;
          if (force > MAT_BLAST_RESIST[m]) {
            cells[idx] = 0;
            b.burnTimer[idx] = 0;
            hitAny = true;
            if (ignite && this._rand() < 0.35) {
              this.world.set(wx | 0, wy | 0, MAT.FIRE, 28);
            }
          } else if (ignite && MAT_FLAMMABLE[m]) {
            cells[idx] = MAT.EMBER;
            b.burnTimer[idx] = 50 + Math.floor(this._rand() * 40);
            b.isBurning = true;
          }
        }
      }
      if (hitAny) {
        b.mutated = true;
      }
    }
    // Immediately resolve any fragmentation
    this._resolveMutations(newlyCreated);
  }

  // Ignite pixels of any rigid body overlapping point (wx, wy)
  igniteAt(wx, wy, radius = 4) {
    const r2 = radius * radius;
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i];
      if (!b.alive) continue;
      const dx = b.x - wx;
      const dy = b.y - wy;
      const reach = radius + b.radius;
      if (dx * dx + dy * dy > reach * reach) continue;
      const c = Math.cos(b.angle);
      const s = Math.sin(b.angle);
      for (let ly = 0; ly < b.h; ly++) {
        const lry = ly + 0.5 - b.comY;
        const row = ly * b.w;
        for (let lx = 0; lx < b.w; lx++) {
          const idx = row + lx;
          const m = b.cells[idx];
          if (m === 0 || !MAT_FLAMMABLE[m]) continue;
          const lrx = lx + 0.5 - b.comX;
          const px = b.x + lrx * c - lry * s;
          const py = b.y + lrx * s + lry * c;
          const pdx = px - wx, pdy = py - wy;
          if (pdx * pdx + pdy * pdy <= r2) {
            b.cells[idx] = MAT.EMBER;
            b.burnTimer[idx] = 45 + Math.floor(this._rand() * 35);
            b.isBurning = true;
            b.sleepFrames = 0;
          }
        }
      }
    }
  }

  // Query if any rigid body occupies world point (wx, wy) — used by projectiles & player footing
  samplePoint(wx, wy) {
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i];
      if (!b.alive) continue;
      const m = b.sampleWorld(wx, wy);
      if (m !== 0) return { body: b, mat: m };
    }
    return null;
  }

  // Compute smooth outward normal from world CA terrain around (wx, wy)
  _terrainNormal(wx, wy) {
    const world = this.world;
    let nx = 0, ny = 0;
    const ix = wx | 0;
    const iy = wy | 0;
    for (let oy = -2; oy <= 2; oy++) {
      for (let ox = -2; ox <= 2; ox++) {
        if (ox === 0 && oy === 0) continue;
        if (!world.isSolid(ix + ox, iy + oy)) {
          nx += ox;
          ny += oy;
        }
      }
    }
    const len = Math.hypot(nx, ny);
    if (len > 0.001) return [nx / len, ny / len];
    return [0, -1];
  }

  // Step alchemy reactions on rigid body pixels: burning, melting, acid corrosion
  _stepAlchemy() {
    const world = this.world;
    const W = world.width;
    const H = world.height;
    const wMat = world.mat;

    for (let bi = 0; bi < this.bodies.length; bi++) {
      const b = this.bodies[bi];
      if (!b.alive) continue;

      const c = Math.cos(b.angle);
      const s = Math.sin(b.angle);
      const w = b.w;
      const h = b.h;
      const cells = b.cells;
      const timers = b.burnTimer;

      // 1. Check perimeter pixels interacting with world CA materials (FIRE, LAVA, ACID, WATER)
      const pc = b.perimCount;
      const pLX = b.perimLX;
      const pLY = b.perimLY;
      const pIdx = b.perimIdx;

      for (let i = 0; i < pc; i++) {
        const idx = pIdx[i];
        const m = cells[idx];
        if (m === 0) continue;

        const wx = Math.round(b.x + pLX[i] * c - pLY[i] * s);
        const wy = Math.round(b.y + pLX[i] * s + pLY[i] * c);
        if (wx <= 1 || wx >= W - 2 || wy <= 1 || wy >= H - 2) continue;

        const wCenter = wy * W + wx;
        // Sample center & 4 immediate world neighbors
        const n0 = wMat[wCenter];
        const n1 = wMat[wCenter - W];
        const n2 = wMat[wCenter + W];
        const n3 = wMat[wCenter - 1];
        const n4 = wMat[wCenter + 1];

        const touchesHeat =
          n0 === MAT.FIRE || n0 === MAT.LAVA || n0 === MAT.EMBER ||
          n1 === MAT.FIRE || n1 === MAT.LAVA ||
          n2 === MAT.FIRE || n2 === MAT.LAVA ||
          n3 === MAT.FIRE || n3 === MAT.LAVA ||
          n4 === MAT.FIRE || n4 === MAT.LAVA;

        const touchesAcid = n0 === MAT.ACID || n1 === MAT.ACID || n2 === MAT.ACID || n3 === MAT.ACID || n4 === MAT.ACID;
        const touchesWater = n0 === MAT.WATER || n1 === MAT.WATER || n2 === MAT.WATER;

        // Flammable wood/moss catches fire!
        if (touchesHeat && MAT_FLAMMABLE[m] && !touchesWater) {
          if (this._rand() < 0.28) {
            cells[idx] = MAT.EMBER;
            timers[idx] = 42 + Math.floor(this._rand() * 34);
            b.isBurning = true;
            b.sleepFrames = 0;
          }
        }

        // Ice melts near heat -> spawns WATER into world and shrinks shape!
        if (m === MAT.ICE && touchesHeat && this._rand() < 0.24) {
          cells[idx] = 0;
          b.mutated = true;
          world.set(wx, wy, MAT.WATER);
          continue;
        }

        // Acid corrodes rigid body pixels!
        if (touchesAcid && m !== MAT.BEDROCK) {
          const prob = m === MAT.METAL ? 0.06 : 0.26;
          if (this._rand() < prob) {
            cells[idx] = 0;
            timers[idx] = 0;
            b.mutated = true;
            // Consume adjacent acid into toxic gas
            if (n0 === MAT.ACID) world.set(wx, wy, MAT.TOXIC_GAS);
            else if (n1 === MAT.ACID) world.set(wx, wy - 1, MAT.TOXIC_GAS);
            else if (n2 === MAT.ACID) world.set(wx, wy + 1, MAT.TOXIC_GAS);
            continue;
          }
        }

        // Water extinguishes burning EMBER on rigid body
        if (m === MAT.EMBER && touchesWater && this._rand() < 0.35) {
          cells[idx] = MAT.WOOD;
          timers[idx] = 0;
          world.set(wx, wy - 1, MAT.STEAM);
        }
      }

      // 2. Advance internal EMBER burning, fire spread along body, and pixel burn-away!
      if (b.isBurning) {
        let stillBurning = false;
        for (let ly = 0; ly < h; ly++) {
          const row = ly * w;
          const lry = ly + 0.5 - b.comY;
          for (let lx = 0; lx < w; lx++) {
            const idx = row + lx;
            if (cells[idx] !== MAT.EMBER) continue;
            stillBurning = true;

            const lrx = lx + 0.5 - b.comX;
            const wx = Math.round(b.x + lrx * c - lry * s);
            const wy = Math.round(b.y + lrx * s + lry * c);

            // Emit FIRE & SMOKE into world (so burning rigid bodies ignite oil/wood/enemies!)
            if (this._rand() < 0.14 && wy > 2 && wx > 1 && wx < W - 2) {
              if (wMat[(wy - 1) * W + wx] === MAT.EMPTY) {
                world.set(wx, wy - 1, this._rand() < 0.72 ? MAT.FIRE : MAT.SMOKE);
              }
            }

            // Spread fire to adjacent flammable pixels on the SAME rigid body
            if (this._rand() < 0.065) {
              const dir = Math.floor(this._rand() * 4);
              const nx = lx + (dir === 0 ? 1 : dir === 1 ? -1 : 0);
              const ny = ly + (dir === 2 ? 1 : dir === 3 ? -1 : 0);
              if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
                const nIdx = ny * w + nx;
                if (MAT_FLAMMABLE[cells[nIdx]]) {
                  cells[nIdx] = MAT.EMBER;
                  timers[nIdx] = 42 + Math.floor(this._rand() * 34);
                }
              }
            }

            // Decrement burn timer -> pixel burns away and changes body shape!
            let t = timers[idx];
            if (t <= 1) {
              cells[idx] = 0;
              timers[idx] = 0;
              b.mutated = true;
              b.sleepFrames = 0;
              if (wx > 1 && wx < W - 2 && wy > 1 && wy < H - 2 && wMat[wy * W + wx] === MAT.EMPTY) {
                world.set(wx, wy, MAT.SMOKE);
              }
            } else {
              timers[idx] = t - 1;
            }
          }
        }
        b.isBurning = stillBurning;
      }
    }
  }

  // Recompute shape & split any mutated RigidBody into disconnected fragments!
  _resolveMutations() {
    const newFragments = [];

    for (let bi = 0; bi < this.bodies.length; bi++) {
      const b = this.bodies[bi];
      if (!b.alive || !b.mutated) continue;
      b.mutated = false;

      const w = b.w;
      const h = b.h;
      const cells = b.cells;
      const total = w * h;
      const vis = new Uint8Array(total);
      const q = new Int32Array(total);
      const components = [];

      for (let i = 0; i < total; i++) {
        if (cells[i] === 0 || vis[i]) continue;
        let head = 0, tail = 0;
        vis[i] = 1;
        q[tail++] = i;
        const pixels = [];
        let minX = w, maxX = 0, minY = h, maxY = 0;

        while (head < tail) {
          const cur = q[head++];
          pixels.push(cur);
          const py = (cur / w) | 0;
          const px = cur - py * w;
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;

          if (px > 0 && cells[cur - 1] && !vis[cur - 1]) { vis[cur - 1] = 1; q[tail++] = cur - 1; }
          if (px < w - 1 && cells[cur + 1] && !vis[cur + 1]) { vis[cur + 1] = 1; q[tail++] = cur + 1; }
          if (py > 0 && cells[cur - w] && !vis[cur - w]) { vis[cur - w] = 1; q[tail++] = cur - w; }
          if (py < h - 1 && cells[cur + w] && !vis[cur + w]) { vis[cur + w] = 1; q[tail++] = cur + w; }
        }
        components.push({ pixels, minX, maxX, minY, maxY });
      }

      if (components.length === 0) {
        b.alive = false;
        continue;
      }

      if (components.length === 1) {
        // Single surviving piece: trim & shift COM cleanly
        const comp = components[0];
        if (comp.pixels.length < MIN_FRAG_PIXELS) {
          b.alive = false;
          continue;
        }
        b.recomputeProperties(true);
        continue;
      }

      // SPLIT INTO SEPARATE INDEPENDENTLY MOVING FRAGMENTS!
      const c = Math.cos(b.angle);
      const s = Math.sin(b.angle);
      b.alive = false;

      for (let ci = 0; ci < components.length; ci++) {
        const comp = components[ci];
        if (comp.pixels.length < MIN_FRAG_PIXELS) continue;
        const fw = comp.maxX - comp.minX + 1;
        const fh = comp.maxY - comp.minY + 1;
        const fCells = new Uint8Array(fw * fh);
        const fCV = new Uint8Array(fw * fh);
        const fBurn = new Uint8Array(fw * fh);

        for (let k = 0; k < comp.pixels.length; k++) {
          const oldIdx = comp.pixels[k];
          const oy = (oldIdx / w) | 0;
          const ox = oldIdx - oy * w;
          const nIdx = (oy - comp.minY) * fw + (ox - comp.minX);
          fCells[nIdx] = cells[oldIdx];
          fCV[nIdx] = b.colorVar[oldIdx];
          fBurn[nIdx] = b.burnTimer[oldIdx];
        }

        const frag = new RigidBody(0, 0, fw, fh, fCells, fCV, b.angle, 0, 0, b.omega);
        frag.burnTimer = fBurn;
        if (!frag.alive) continue;

        // Compute fragment COM offset relative to parent's old COM
        const localOffX = (comp.minX + frag.comX) - b.comX;
        const localOffY = (comp.minY + frag.comY) - b.comY;
        const worldOffX = localOffX * c - localOffY * s;
        const worldOffY = localOffX * s + localOffY * c;

        frag.x = b.x + worldOffX;
        frag.y = b.y + worldOffY;
        // Preserve tangential velocity v + omega x r + tiny crisp separation impulse
        const offLen = Math.hypot(worldOffX, worldOffY) || 1;
        frag.vx = b.vx - b.omega * worldOffY + (worldOffX / offLen) * 0.35;
        frag.vy = b.vy + b.omega * worldOffX + (worldOffY / offLen) * 0.2;
        frag.omega = b.omega + (this._rand() - 0.5) * 0.05;
        frag.isBurning = b.isBurning;
        newFragments.push(frag);
      }
    }

    // Compact dead bodies and append new fragments
    if (newFragments.length > 0 || this.bodies.some((b) => !b.alive)) {
      let write = 0;
      for (let i = 0; i < this.bodies.length; i++) {
        if (this.bodies[i].alive) this.bodies[write++] = this.bodies[i];
      }
      this.bodies.length = write;
      for (let i = 0; i < newFragments.length && this.bodies.length < MAX_BODIES; i++) {
        this.bodies.push(newFragments[i]);
      }
    }
  }

  // Main rigid body physics + fluid + terrain/stacking + alchemy update
  step() {
    if (this.bodies.length === 0) return;

    const world = this.world;
    const W = world.width;
    const H = world.height;
    const substeps = 2;
    const dt = 1 / substeps;

    // 1. Alchemy interaction (every 2 ticks for performance & organic burn pace)
    if ((world.tick & 1) === 0) {
      this._stepAlchemy();
      this._resolveMutations();
    }

    const bodies = this.bodies;
    const n = bodies.length;
    if (n === 0) return;

    for (let sub = 0; sub < substeps; sub++) {
      // 2. Forces (gravity + fluid buoyancy/drag) & integration
      for (let i = 0; i < n; i++) {
        const b = bodies[i];
        if (!b.alive) continue;

        // Check simple fluid submersion along perimeter
        let subCount = 0;
        let fluidDensitySum = 0;
        const stepSample = Math.max(1, (b.perimCount / 12) | 0);
        const c = Math.cos(b.angle);
        const s = Math.sin(b.angle);
        let sampled = 0;
        for (let k = 0; k < b.perimCount; k += stepSample) {
          const wx = (b.x + b.perimLX[k] * c - b.perimLY[k] * s) | 0;
          const wy = (b.y + b.perimLX[k] * s + b.perimLY[k] * c) | 0;
          const wm = world.get(wx, wy);
          sampled++;
          if (MAT_LIQUID[wm]) {
            subCount++;
            fluidDensitySum += MAT_DENSITY[wm] * 0.05; // WATER=20 -> 1.0
          }
        }
        const subFrac = sampled > 0 ? subCount / sampled : 0;

        b.vy += GRAVITY * dt;

        if (subFrac > 0.05) {
          const avgFluidD = fluidDensitySum / Math.max(1, subCount);
          const buoyancy = GRAVITY * (avgFluidD / Math.max(0.3, b.avgDensity)) * subFrac * 1.15;
          b.vy -= buoyancy * dt;
          const drag = 1 - 0.075 * subFrac * dt;
          b.vx *= drag;
          b.vy *= drag;
          b.omega *= (1 - 0.09 * subFrac * dt);
          b.sleepFrames = 0;
        } else {
          b.vx *= 0.996;
          b.vy *= 0.998;
          b.omega *= 0.992;
        }

        // Clamp extreme speeds to avoid tunneling
        const maxV = 9.0;
        if (b.vx > maxV) b.vx = maxV; else if (b.vx < -maxV) b.vx = -maxV;
        if (b.vy > maxV) b.vy = maxV; else if (b.vy < -maxV) b.vy = -maxV;
        if (b.omega > 0.35) b.omega = 0.35; else if (b.omega < -0.35) b.omega = -0.35;

        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.angle += b.omega * dt;

        // World bounds clamp
        if (b.x < b.radius + 4) { b.x = b.radius + 4; if (b.vx < 0) b.vx = -b.vx * 0.3; }
        else if (b.x > W - b.radius - 4) { b.x = W - b.radius - 4; if (b.vx > 0) b.vx = -b.vx * 0.3; }
        if (b.y < b.radius + 4) { b.y = b.radius + 4; if (b.vy < 0) b.vy = -b.vy * 0.3; }
        else if (b.y > H - b.radius - 4) { b.y = H - b.radius - 4; if (b.vy > 0) b.vy = -b.vy * 0.2; }
      }

      // 3. Terrain collision (exact perimeter pixels vs world CA grid)
      for (let i = 0; i < n; i++) {
        const b = bodies[i];
        if (!b.alive) continue;
        const c = Math.cos(b.angle);
        const s = Math.sin(b.angle);
        const pc = b.perimCount;
        const pLX = b.perimLX;
        const pLY = b.perimLY;

        let hitCount = 0;
        let avgRX = 0, avgRY = 0;
        let sumNX = 0, sumNY = 0;

        for (let k = 0; k < pc; k++) {
          const rx = pLX[k] * c - pLY[k] * s;
          const ry = pLX[k] * s + pLY[k] * c;
          const wx = b.x + rx;
          const wy = b.y + ry;
          const ix = wx | 0;
          const iy = wy | 0;
          if (!world.isSolid(ix, iy)) continue;

          const [nx, ny] = this._terrainNormal(wx, wy);
          hitCount++;
          avgRX += rx;
          avgRY += ry;
          sumNX += nx;
          sumNY += ny;

          // Per-contact impulse (weighted by expected contact cluster to stay stable & roll!)
          const vpx = b.vx - b.omega * ry;
          const vpy = b.vy + b.omega * rx;
          const vn = vpx * nx + vpy * ny;

          if (vn < 0) {
            const rCrossN = rx * ny - ry * nx;
            const denom = b.invMass + rCrossN * rCrossN * b.invInertia;
            const e = vn < -1.1 ? b.restitution : 0.0;
            // Distribute softly across multi-pixel contact patch
            const j = (-(1 + e) * vn / denom) * 0.35;
            b.vx += j * nx * b.invMass;
            b.vy += j * ny * b.invMass;
            b.omega += rCrossN * j * b.invInertia;

            // Tangential Coulomb friction -> generates rolling torque!
            const tx = -ny;
            const ty = nx;
            const vt = vpx * tx + vpy * ty;
            const rCrossT = rx * ty - ry * tx;
            const denomT = b.invMass + rCrossT * rCrossT * b.invInertia;
            let jt = (-vt / denomT) * 0.35;
            const maxJt = j * b.friction;
            if (jt > maxJt) jt = maxJt;
            else if (jt < -maxJt) jt = -maxJt;
            b.vx += jt * tx * b.invMass;
            b.vy += jt * ty * b.invMass;
            b.omega += rCrossT * jt * b.invInertia;
          }
        }

        if (hitCount > 0) {
          const nLen = Math.hypot(sumNX, sumNY) || 1;
          const nx = sumNX / nLen;
          const ny = sumNY / nLen;
          // Push out smoothly proportional to contact depth
          const push = Math.min(2.6, 0.32 + hitCount * 0.065);
          b.x += nx * push;
          b.y += ny * push;

          // Extra settling damping when nearly stationary on terrain
          if (Math.hypot(b.vx, b.vy) < 0.16 && Math.abs(b.omega) < 0.015) {
            b.vx *= 0.8;
            b.vy *= 0.8;
            b.omega *= 0.78;
            b.sleepFrames++;
          } else {
            b.sleepFrames = 0;
          }
        }
      }

      // 4. Body-to-Body Collision (Pixel-exact Stacking & Rolling on each other!)
      for (let iter = 0; iter < 2; iter++) {
        for (let i = 0; i < n; i++) {
          const A = bodies[i];
          if (!A.alive) continue;
          for (let j = i + 1; j < n; j++) {
            const B = bodies[j];
            if (!B.alive) continue;
            const dx = B.x - A.x;
            const dy = B.y - A.y;
            const rSum = A.radius + B.radius + 1;
            if (dx * dx + dy * dy > rSum * rSum) continue;

            this._resolvePair(A, B);
          }
        }
      }
    }
  }

  _resolvePair(A, B) {
    const cA = Math.cos(A.angle), sA = Math.sin(A.angle);
    const cB = Math.cos(B.angle), sB = Math.sin(B.angle);

    let hits = 0;
    let cxSum = 0, cySum = 0;
    let nxSum = 0, nySum = 0;

    // Test A's perimeter inside B's local pixel mask
    const wB = B.w, hB = B.h, cellsB = B.cells;
    for (let k = 0; k < A.perimCount; k++) {
      const rxA = A.perimLX[k] * cA - A.perimLY[k] * sA;
      const ryA = A.perimLX[k] * sA + A.perimLY[k] * cA;
      const wx = A.x + rxA;
      const wy = A.y + ryA;

      const dxb = wx - B.x;
      const dyb = wy - B.y;
      const lxB = Math.floor(dxb * cB + dyb * sB + B.comX);
      const lyB = Math.floor(-dxb * sB + dyb * cB + B.comY);
      if (lxB < 0 || lxB >= wB || lyB < 0 || lyB >= hB) continue;
      if (cellsB[lyB * wB + lxB] === 0) continue;

      // Normal pointing from A toward B using A's outward perimeter normal
      const nx = A.perimNX[k] * cA - A.perimNY[k] * sA;
      const ny = A.perimNX[k] * sA + A.perimNY[k] * cA;
      cxSum += wx; cySum += wy;
      nxSum += nx; nySum += ny;
      hits++;
    }

    // Also test B's perimeter inside A's local pixel mask
    const wA = A.w, hA = A.h, cellsA = A.cells;
    for (let k = 0; k < B.perimCount; k++) {
      const rxB = B.perimLX[k] * cB - B.perimLY[k] * sB;
      const ryB = B.perimLX[k] * sB + B.perimLY[k] * cB;
      const wx = B.x + rxB;
      const wy = B.y + ryB;

      const dxa = wx - A.x;
      const dya = wy - A.y;
      const lxA = Math.floor(dxa * cA + dya * sA + A.comX);
      const lyA = Math.floor(-dxa * sA + dya * cA + A.comY);
      if (lxA < 0 || lxA >= wA || lyA < 0 || lyA >= hA) continue;
      if (cellsA[lyA * wA + lxA] === 0) continue;

      // Invert B's outward normal so it points from A toward B
      const nx = -(B.perimNX[k] * cB - B.perimNY[k] * sB);
      const ny = -(B.perimNX[k] * sB + B.perimNY[k] * cB);
      cxSum += wx; cySum += wy;
      nxSum += nx; nySum += ny;
      hits++;
    }

    if (hits === 0) return;

    const cpX = cxSum / hits;
    const cpY = cySum / hits;
    let nLen = Math.hypot(nxSum, nySum);
    let nx, ny;
    if (nLen > 0.05) {
      nx = nxSum / nLen;
      ny = nySum / nLen;
    } else {
      const d = Math.hypot(B.x - A.x, B.y - A.y) || 1;
      nx = (B.x - A.x) / d;
      ny = (B.y - A.y) / d;
    }
    // Ensure normal consistently points from A to B
    if (nx * (B.x - A.x) + ny * (B.y - A.y) < 0) {
      nx = -nx; ny = -ny;
    }

    const rAx = cpX - A.x, rAy = cpY - A.y;
    const rBx = cpX - B.x, rBy = cpY - B.y;

    // Relative velocity at contact point (B - A)
    const rvX = (B.vx - B.omega * rBy) - (A.vx - A.omega * rAy);
    const rvY = (B.vy + B.omega * rBx) - (A.vy + A.omega * rAx);
    const vn = rvX * nx + rvY * ny;

    const totalInvMass = A.invMass + B.invMass;
    if (totalInvMass <= 0) return;

    if (vn < 0) {
      const rACrossN = rAx * ny - rAy * nx;
      const rBCrossN = rBx * ny - rBy * nx;
      const denom = totalInvMass + rACrossN * rACrossN * A.invInertia + rBCrossN * rBCrossN * B.invInertia;
      const e = vn < -0.9 ? Math.min(A.restitution, B.restitution) : 0.0;
      const j = -(1 + e) * vn / denom;

      A.vx -= j * nx * A.invMass;
      A.vy -= j * ny * A.invMass;
      A.omega -= rACrossN * j * A.invInertia;
      B.vx += j * nx * B.invMass;
      B.vy += j * ny * B.invMass;
      B.omega += rBCrossN * j * B.invInertia;

      // Friction impulse between stacked bodies
      const tx = -ny, ty = nx;
      const vt = rvX * tx + rvY * ty;
      const rACrossT = rAx * ty - rAy * tx;
      const rBCrossT = rBx * ty - rBy * tx;
      const denomT = totalInvMass + rACrossT * rACrossT * A.invInertia + rBCrossT * rBCrossT * B.invInertia;
      let jt = -vt / denomT;
      const mu = Math.sqrt(A.friction * B.friction);
      const maxJt = j * mu;
      if (jt > maxJt) jt = maxJt;
      else if (jt < -maxJt) jt = -maxJt;

      A.vx -= jt * tx * A.invMass;
      A.vy -= jt * ty * A.invMass;
      A.omega -= rACrossT * jt * A.invInertia;
      B.vx += jt * tx * B.invMass;
      B.vy += jt * ty * B.invMass;
      B.omega += rBCrossT * jt * B.invInertia;
    }

    // Positional separation (weighted by invMass so heavy stone stays put under light wood)
    const sep = Math.min(2.2, 0.35 + hits * 0.09);
    const sepA = sep * (A.invMass / totalInvMass);
    const sepB = sep * (B.invMass / totalInvMass);
    A.x -= nx * sepA;
    A.y -= ny * sepA;
    B.x += nx * sepB;
    B.y += ny * sepB;
  }
}
