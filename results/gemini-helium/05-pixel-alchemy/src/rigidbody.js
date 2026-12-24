import {
  MAT,
  STATE_SOLID,
  STATE_LIQUID,
  MAT_STATE,
  MAT_MASS,
  MAT_FLAGS,
  MAT_DENSITY,
  MAT_PALETTE_32,
  FLAG_RIGID_OK,
  FLAG_FLAMMABLE,
  FLAG_CORRODIBLE,
  FLAG_FRAGILE,
  packABGR,
} from './materials.js';

const MAX_RIGID_BODIES = 64;
const MAX_DETACH_PIXELS = 2600;
const MAX_DETACH_SPAN = 84;
const MIN_DETACH_PIXELS = 8;

let NEXT_RB_ID = 1;

export class RigidBody {
  constructor(x, y, w, h, mat, colorVar, vx = 0, vy = 0, angle = 0, omega = 0) {
    this.id = NEXT_RB_ID++;
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.angle = angle;
    this.omega = omega;
    this.w = w;
    this.h = h;
    this.mat = mat;           // Uint8Array(w * h)
    this.colorVar = colorVar; // Uint8Array(w * h)
    this.burn = new Uint8Array(w * h);
    this.cx = w * 0.5;
    this.cy = h * 0.5;
    this.mass = 1;
    this.invMass = 1;
    this.inertia = 1;
    this.invInertia = 1;
    this.radius = 4;
    this.pixelCount = 0;
    this.avgDensity = 1;
    this.edges = []; // Int32Array or flat [lx, ly, lx, ly, ...]
    this.samplePts = [];
    this.burning = false;
    this.dirtyRender = true;
    this.needsSplit = false;
    this.canvas = null;
    this.alive = true;
    this.restTimer = 0;
    this.lastImpactSpeed = 0;
    this.recomputeMassProps();
  }

  recomputeMassProps() {
    const { w, h, mat } = this;
    let totalMass = 0;
    let sumX = 0;
    let sumY = 0;
    let count = 0;
    let maxD2 = 0;

    for (let ly = 0; ly < h; ly++) {
      const row = ly * w;
      for (let lx = 0; lx < w; lx++) {
        const m = mat[row + lx];
        if (m === 0) continue;
        const pm = MAT_MASS[m] || 1;
        totalMass += pm;
        sumX += (lx + 0.5) * pm;
        sumY += (ly + 0.5) * pm;
        count++;
      }
    }
    this.pixelCount = count;
    if (count === 0 || totalMass <= 0) {
      this.alive = false;
      return;
    }

    const oldCx = this.cx;
    const oldCy = this.cy;
    this.cx = sumX / totalMass;
    this.cy = sumY / totalMass;
    this.avgDensity = totalMass / count;

    // Keep world visual position stable if CoM shifted due to burning/erosion
    const dcx = this.cx - oldCx;
    const dcy = this.cy - oldCy;
    if ((dcx !== 0 || dcy !== 0) && this.edges.length > 0) {
      const c = Math.cos(this.angle);
      const s = Math.sin(this.angle);
      this.x += dcx * c - dcy * s;
      this.y += dcx * s + dcy * c;
    }

    let inertia = 0;
    const edges = [];
    for (let ly = 0; ly < h; ly++) {
      const row = ly * w;
      for (let lx = 0; lx < w; lx++) {
        const m = mat[row + lx];
        if (m === 0) continue;
        const rx = (lx + 0.5) - this.cx;
        const ry = (ly + 0.5) - this.cy;
        const d2 = rx * rx + ry * ry;
        if (d2 > maxD2) maxD2 = d2;
        inertia += (MAT_MASS[m] || 1) * (d2 + 0.33);

        const isEdge =
          lx === 0 || lx === w - 1 || ly === 0 || ly === h - 1 ||
          mat[row + lx - 1] === 0 || mat[row + lx + 1] === 0 ||
          mat[row - w + lx] === 0 || mat[row + w + lx] === 0;
        if (isEdge) edges.push(lx, ly);
      }
    }

    this.mass = Math.max(2, totalMass);
    this.invMass = 1 / this.mass;
    this.inertia = Math.max(24, inertia);
    this.invInertia = 1 / this.inertia;
    this.radius = Math.sqrt(maxD2) + 1;
    this.edges = edges;

    // Subsample perimeter points for fast collision & buoyancy
    const edgeCount = edges.length / 2;
    const stride = Math.max(1, Math.floor(edgeCount / 48));
    this.samplePts = [];
    for (let i = 0; i < edgeCount; i += stride) {
      this.samplePts.push(edges[i * 2], edges[i * 2 + 1]);
    }
    this.dirtyRender = true;
  }

  localToWorld(lx, ly) {
    const rx = (lx + 0.5) - this.cx;
    const ry = (ly + 0.5) - this.cy;
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    return {
      x: this.x + rx * c - ry * s,
      y: this.y + rx * s + ry * c,
    };
  }

  worldToLocal(wx, wy) {
    const dx = wx - this.x;
    const dy = wy - this.y;
    const c = Math.cos(-this.angle);
    const s = Math.sin(-this.angle);
    return {
      lx: Math.floor(dx * c - dy * s + this.cx),
      ly: Math.floor(dx * s + dy * c + this.cy),
    };
  }

  sampleMatAtWorld(wx, wy) {
    const dx = wx - this.x;
    const dy = wy - this.y;
    if (dx * dx + dy * dy > this.radius * this.radius) return 0;
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    const lx = Math.floor(dx * c + dy * s + this.cx);
    const ly = Math.floor(-dx * s + dy * c + this.cy);
    if (lx < 0 || lx >= this.w || ly < 0 || ly >= this.h) return 0;
    return this.mat[ly * this.w + lx];
  }

  igniteAtLocal(lx, ly, power = 18) {
    const i = ly * this.w + lx;
    if (this.mat[i] === 0) return;
    if (MAT_FLAGS[this.mat[i]] & FLAG_FLAMMABLE) {
      this.burn[i] = Math.max(this.burn[i], power);
      this.burning = true;
      this.dirtyRender = true;
    }
  }

  damageWorldCircle(cx, cy, radius, power, world) {
    const r2 = radius * radius;
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    let removed = 0;

    for (let ly = 0; ly < this.h; ly++) {
      const row = ly * this.w;
      const rly = (ly + 0.5) - this.cy;
      for (let lx = 0; lx < this.w; lx++) {
        const li = row + lx;
        const m = this.mat[li];
        if (m === 0) continue;
        const rlx = (lx + 0.5) - this.cx;
        const wx = this.x + rlx * c - rly * s;
        const wy = this.y + rlx * s + rly * c;
        const dx = wx - cx;
        const dy = wy - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 <= r2) {
          if (m === MAT.OBSIDIAN && power < 6) continue;
          if (m === MAT.METAL && power < 5) continue;
          this.mat[li] = 0;
          this.burn[li] = 0;
          removed++;
          if (world && (Math.random() < 0.35)) {
            const drop = m === MAT.WOOD ? MAT.EMBER : m === MAT.ICE ? MAT.WATER : m === MAT.GLASS ? MAT.EMPTY : MAT.ASH;
            if (drop !== MAT.EMPTY) world.set(wx | 0, wy | 0, drop, true);
          }
        } else if (d2 <= r2 * 2.2 && (MAT_FLAGS[m] & FLAG_FLAMMABLE)) {
          this.burn[li] = Math.max(this.burn[li], 20);
          this.burning = true;
        }
      }
    }

    // Apply blast impulse & torque
    const bdx = this.x - cx;
    const bdy = this.y - cy;
    const dist = Math.hypot(bdx, bdy);
    if (dist < radius + this.radius + 20 && dist > 0.01) {
      const falloff = 1 - dist / (radius + this.radius + 20);
      const imp = falloff * 180 * power * 0.25;
      this.vx += (bdx / dist) * imp * Math.sqrt(this.invMass) * 0.45;
      this.vy += (bdy / dist) * imp * Math.sqrt(this.invMass) * 0.45 - 32 * falloff;
      this.omega += ((Math.random() - 0.5) * 4) * falloff;
      this.restTimer = 0;
    }

    if (removed > 0) {
      this.recomputeMassProps();
      this.needsSplit = true;
      this.restTimer = 0;
    }
    return removed;
  }

  ensureCanvas() {
    if (typeof document === 'undefined') return null;
    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
      this.canvas.width = this.w;
      this.canvas.height = this.h;
    }
    if (this.dirtyRender) {
      const ctx = this.canvas.getContext('2d');
      const img = ctx.createImageData(this.w, this.h);
      const d32 = new Uint32Array(img.data.buffer);
      const { w, h, mat, colorVar, burn } = this;
      for (let i = 0; i < w * h; i++) {
        const m = mat[i];
        if (m === 0) {
          d32[i] = 0;
          continue;
        }
        let col = MAT_PALETTE_32[m][colorVar[i]];
        const b = burn[i];
        if (b > 0) {
          // Charred orange glow near burning rim
          const r = col & 255;
          const g = (col >>> 8) & 255;
          const bl = (col >>> 16) & 255;
          const charF = Math.min(1, b / 85);
          if (b > 42 && ((i + b) & 3) === 0) {
            col = packABGR(255, Math.floor(140 - charF * 50), 24, 255);
          } else {
            const nr = Math.max(16, Math.floor(r * (1 - charF * 0.72) + charF * 34));
            const ng = Math.max(12, Math.floor(g * (1 - charF * 0.8)));
            const nb = Math.max(10, Math.floor(bl * (1 - charF * 0.82)));
            col = packABGR(nr, ng, nb, 255);
          }
        }
        d32[i] = col;
      }
      ctx.putImageData(img, 0, 0);
      this.dirtyRender = false;
    }
    return this.canvas;
  }
}

export class RigidBodyManager {
  constructor() {
    this.bodies = [];
    this.onImpact = null; // callback(rb, speed)
    this.onSplit = null;  // callback(count)
    this._splitCount = 0;
    this._tempVisited = null;
  }

  clear() {
    this.bodies.length = 0;
    this._splitCount = 0;
  }

  addBody(rb) {
    if (!rb || !rb.alive || rb.pixelCount < 4) return null;
    if (this.bodies.length >= MAX_RIGID_BODIES) {
      // Remove oldest sleeping or smallest body
      let dropIdx = 0;
      let minScore = Infinity;
      for (let i = 0; i < this.bodies.length; i++) {
        const s = this.bodies[i].pixelCount + (this.bodies[i].burning ? 500 : 0);
        if (s < minScore) { minScore = s; dropIdx = i; }
      }
      this.bodies.splice(dropIdx, 1);
    }
    this.bodies.push(rb);
    return rb;
  }

  // Create a custom pixel rigid body (crates, boulders, bridges, test blocks!)
  createRectBody(cx, cy, w, h, m, varSeed = 1, vx = 0, vy = 0) {
    const mat = new Uint8Array(w * h);
    const cv = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        mat[i] = m;
        // Subtle wood plank / stone grain pattern
        if (m === MAT.WOOD) {
          const border = x === 0 || x === w - 1 || y === 0 || y === h - 1 || (Math.abs(x - y) === 0 && w === h);
          cv[i] = border ? 3 : ((y * 7 + x + varSeed) & 255);
        } else {
          cv[i] = ((x * 31 + y * 17 + varSeed * 13) & 255);
        }
      }
    }
    const rb = new RigidBody(cx, cy, w, h, mat, cv, vx, vy);
    return this.addBody(rb);
  }

  // Check world dirty structural rects and detach completely disconnected solid islands!
  scanWorldStructural(world, maxRects = 2) {
    if (world.structuralDirtyRects.length === 0) return 0;
    let detached = 0;
    const processed = Math.min(maxRects, world.structuralDirtyRects.length);
    for (let r = 0; r < processed; r++) {
      const rect = world.structuralDirtyRects.shift();
      detached += this._scanRect(world, rect.x0, rect.y0, rect.x1, rect.y1);
    }
    return detached;
  }

  forceDetachRect(world, x0, y0, x1, y1) {
    return this._scanRect(world, Math.max(1, x0 | 0), Math.max(1, y0 | 0), Math.min(world.w - 2, x1 | 0), Math.min(world.h - 2, y1 | 0), true);
  }

  _scanRect(world, rx0, ry0, rx1, ry1, allowWide = false) {
    const w = world.w;
    const h = world.h;
    const mat = world.mat;
    const cv = world.colorVar;
    const span = allowWide ? 110 : MAX_DETACH_SPAN;
    const maxPx = allowWide ? 4500 : MAX_DETACH_PIXELS;

    // Sparse visited tracker via Map-free local boxed stamp
    const sx0 = Math.max(1, rx0);
    const sy0 = Math.max(1, ry0);
    const sx1 = Math.min(w - 2, rx1);
    const sy1 = Math.min(h - 2, ry1);

    const visitedAnchored = new Set();
    let detached = 0;

    // Sample every 2 pixels along solid edges bordering non-solid space
    for (let y = sy0; y <= sy1; y += 2) {
      for (let x = sx0; x <= sx1; x += 2) {
        const idx = y * w + x;
        const m = mat[idx];
        if ((MAT_FLAGS[m] & FLAG_RIGID_OK) === 0) continue;
        if (visitedAnchored.has(idx)) continue;

        // Only start BFS at exposed boundary pixels
        const exposed =
          (MAT_FLAGS[mat[idx - 1]] & FLAG_RIGID_OK) === 0 ||
          (MAT_FLAGS[mat[idx + 1]] & FLAG_RIGID_OK) === 0 ||
          (MAT_FLAGS[mat[idx - w]] & FLAG_RIGID_OK) === 0 ||
          (MAT_FLAGS[mat[idx + w]] & FLAG_RIGID_OK) === 0;
        if (!exposed) continue;

        // Bounded flood fill
        const qx = [x];
        const qy = [y];
        const comp = [idx];
        const localSeen = new Set([idx]);
        let anchored = false;
        let minX = x, maxX = x, minY = y, maxY = y;

        for (let head = 0; head < qx.length; head++) {
          const cx = qx[head];
          const cy = qy[head];
          if (cx <= 2 || cx >= w - 3 || cy <= 2 || cy >= h - 4) {
            anchored = true;
            break;
          }
          if (Math.abs(cx - x) > span || Math.abs(cy - y) > span || comp.length > maxPx) {
            anchored = true;
            break;
          }
          if (cx < minX) minX = cx;
          if (cx > maxX) maxX = cx;
          if (cy < minY) minY = cy;
          if (cy > maxY) maxY = cy;

          const nbrs = [
            [cx - 1, cy],
            [cx + 1, cy],
            [cx, cy - 1],
            [cx, cy + 1],
          ];
          for (let k = 0; k < 4; k++) {
            const nx = nbrs[k][0];
            const ny = nbrs[k][1];
            const ni = ny * w + nx;
            if (localSeen.has(ni)) continue;
            if (visitedAnchored.has(ni)) {
              anchored = true;
              break;
            }
            if ((MAT_FLAGS[mat[ni]] & FLAG_RIGID_OK) !== 0) {
              localSeen.add(ni);
              qx.push(nx);
              qy.push(ny);
              comp.push(ni);
            }
          }
          if (anchored) break;
        }

        if (anchored) {
          for (const id of localSeen) visitedAnchored.add(id);
          continue;
        }

        if (comp.length < MIN_DETACH_PIXELS) continue;

        // Extract exact pixel shape into RigidBody!
        const bw = maxX - minX + 1;
        const bh = maxY - minY + 1;
        const bMat = new Uint8Array(bw * bh);
        const bVar = new Uint8Array(bw * bh);
        for (let i = 0; i < comp.length; i++) {
          const id = comp[i];
          const px = id % w;
          const py = (id / w) | 0;
          const li = (py - minY) * bw + (px - minX);
          bMat[li] = mat[id];
          bVar[li] = cv[id];
          world.set(px, py, MAT.EMPTY, true);
        }
        const rb = new RigidBody(
          minX + bw * 0.5,
          minY + bh * 0.5,
          bw,
          bh,
          bMat,
          bVar,
          (Math.random() - 0.5) * 18,
          6,
          0,
          (Math.random() - 0.5) * 0.65
        );
        this.addBody(rb);
        detached++;
      }
    }
    return detached;
  }

  step(world, dt, entities = null) {
    // Process any newly carved world geometry
    this.scanWorldStructural(world, 2);

    const gravity = 285;
    const bodies = this.bodies;
    const newSplits = [];

    for (let i = 0; i < bodies.length; i++) {
      const rb = bodies[i];
      if (!rb.alive) continue;

      // 1. World material interaction (burn, melt, acid corrosion, buoyancy!)
      const c = Math.cos(rb.angle);
      const s = Math.sin(rb.angle);
      let submergedCount = 0;
      let liquidDensitySum = 0;
      let liquidDrag = 0;
      let removedThisTick = 0;

      const pts = rb.samplePts;
      const ptCount = pts.length / 2;
      for (let p = 0; p < ptCount; p++) {
        const lx = pts[p * 2];
        const ly = pts[p * 2 + 1];
        const li = ly * rb.w + lx;
        const m = rb.mat[li];
        if (m === 0) continue;
        const rx = (lx + 0.5) - rb.cx;
        const ry = (ly + 0.5) - rb.cy;
        const wx = (rb.x + rx * c - ry * s) | 0;
        const wy = (rb.y + rx * s + ry * c) | 0;
        const wm = world.get(wx, wy);

        if (MAT_STATE[wm] === STATE_LIQUID) {
          submergedCount++;
          liquidDensitySum += MAT_DENSITY[wm] * 0.01;
          liquidDrag += wm === MAT.LAVA ? 0.14 : 0.06;
        }

        // Fire / Lava / Ember ignite flammable rigid body pixels
        if ((wm === MAT.FIRE || wm === MAT.LAVA || wm === MAT.EMBER) && (MAT_FLAGS[m] & FLAG_FLAMMABLE)) {
          rb.burn[li] = Math.max(rb.burn[li], wm === MAT.LAVA ? 28 : 12);
          rb.burning = true;
          rb.dirtyRender = true;
        }
        // Water extinguishes burning pixels on rigid body!
        if (wm === MAT.WATER && rb.burn[li] > 0) {
          rb.burn[li] = Math.max(0, rb.burn[li] - 18);
          rb.dirtyRender = true;
          if (Math.random() < 0.25) world.set(wx, wy, MAT.STEAM, true);
        }
        // Ice melts near fire/lava/steam
        if (m === MAT.ICE && (wm === MAT.FIRE || wm === MAT.LAVA || wm === MAT.STEAM)) {
          rb.mat[li] = 0;
          removedThisTick++;
          world.set(wx, wy, MAT.WATER, true);
        }
        // Acid dissolves corrodible rigid body pixels (not Glass/Obsidian)
        if (wm === MAT.ACID && (MAT_FLAGS[m] & FLAG_CORRODIBLE)) {
          const chance = m === MAT.METAL ? 0.04 : m === MAT.STONE ? 0.08 : 0.22;
          if (Math.random() < chance) {
            rb.mat[li] = 0;
            rb.burn[li] = 0;
            removedThisTick++;
            world.set(wx, wy, MAT.TOXIC_GAS, true);
          }
        }
      }

      // Advance burning across the rigid body bitmap & erode burned-out pixels
      if (rb.burning) {
        let anyBurning = false;
        const w = rb.w;
        const h = rb.h;
        for (let ly = 0; ly < h; ly++) {
          const row = ly * w;
          for (let lx = 0; lx < w; lx++) {
            const li = row + lx;
            const b = rb.burn[li];
            if (b === 0) continue;
            const m = rb.mat[li];
            if (m === 0) { rb.burn[li] = 0; continue; }
            anyBurning = true;
            // Increment burn timer
            if (Math.random() < 0.55) {
              rb.burn[li] = Math.min(255, b + 1 + (Math.random() < 0.35 ? 1 : 0));
              rb.dirtyRender = true;
            }
            // Emit live fire / smoke into world grid!
            if (Math.random() < 0.08) {
              const rx = (lx + 0.5) - rb.cx;
              const ry = (ly + 0.5) - rb.cy;
              const wx = (rb.x + rx * c - ry * s) | 0;
              const wy = (rb.y + rx * s + ry * c) | 0;
              if (world.isEmpty(wx, wy - 1)) {
                world.set(wx, wy - 1, Math.random() < 0.72 ? MAT.FIRE : MAT.SMOKE, true, 26);
              }
            }
            // Spread fire to adjacent flammable pixels inside the rigid body!
            if (b > 28 && Math.random() < 0.05) {
              const d = (Math.random() * 4) | 0;
              const nx = lx + (d === 0 ? -1 : d === 1 ? 1 : 0);
              const ny = ly + (d === 2 ? -1 : d === 3 ? 1 : 0);
              if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
                const ni = ny * w + nx;
                if (rb.burn[ni] === 0 && (MAT_FLAGS[rb.mat[ni]] & FLAG_FLAMMABLE)) {
                  rb.burn[ni] = 10;
                }
              }
            }
            // Burned through! Erase pixel & change shape!
            if (rb.burn[li] >= 100) {
              const rx = (lx + 0.5) - rb.cx;
              const ry = (ly + 0.5) - rb.cy;
              const wx = (rb.x + rx * c - ry * s) | 0;
              const wy = (rb.y + rx * s + ry * c) | 0;
              rb.mat[li] = 0;
              rb.burn[li] = 0;
              removedThisTick++;
              if (world.isEmpty(wx, wy) && Math.random() < 0.55) {
                world.set(wx, wy, Math.random() < 0.4 ? MAT.EMBER : MAT.ASH, true);
              }
            }
          }
        }
        rb.burning = anyBurning;
        if (removedThisTick > 0) rb.restTimer = 0;
      }

      if (removedThisTick > 0) {
        rb.recomputeMassProps();
        rb.needsSplit = true;
      }

      if (!rb.alive) continue;

      // 2. Split disconnected components when burning/acid/blasts cut a body in two!
      if (rb.needsSplit) {
        rb.needsSplit = false;
        const frags = this.splitBody(rb, world);
        if (frags.length > 0) {
          for (const f of frags) newSplits.push(f);
          rb.alive = false;
          continue;
        }
      }

      // Skip heavy physics integration if soundly resting
      if (rb.restTimer > 0.75 && !rb.burning && submergedCount === 0) {
        // Still wake up if floor below vanished
        const below = world.isSolid(rb.x | 0, (rb.y + rb.radius * 0.65) | 0);
        if (below) continue;
        rb.restTimer = 0;
      }

      // 3. Forces: gravity, buoyancy, drag
      let ay = gravity;
      if (submergedCount > 0 && ptCount > 0) {
        const subRatio = Math.min(1, (submergedCount / ptCount) * 1.4);
        const avgLiqDens = liquidDensitySum / submergedCount;
        // Wood floats in water (0.72 < 1.0); stone sinks (3.0 > 1.0)!
        const buoy = (avgLiqDens / Math.max(0.25, rb.avgDensity)) * subRatio;
        ay = gravity * (1 - buoy * 1.18);
        const damp = Math.max(0.84, 1 - liquidDrag * 0.5);
        rb.vx *= damp;
        rb.vy *= damp;
        rb.omega *= Math.max(0.86, damp);
      } else {
        rb.vx *= 0.996;
        rb.vy *= 0.998;
        rb.omega *= 0.985;
      }

      rb.vy += ay * dt;
      // Clamp extreme velocities for tunneling safety
      const spd = Math.hypot(rb.vx, rb.vy);
      if (spd > 340) {
        const s2 = 340 / spd;
        rb.vx *= s2;
        rb.vy *= s2;
      }
      rb.omega = Math.max(-7, Math.min(7, rb.omega));

      rb.x += rb.vx * dt;
      rb.y += rb.vy * dt;
      rb.angle += rb.omega * dt;

      // 4. Multi-point collision against world pixel terrain with torque!
      const cn = Math.cos(rb.angle);
      const sn = Math.sin(rb.angle);
      let contactX = 0;
      let contactY = 0;
      let pushX = 0;
      let pushY = 0;
      let hits = 0;

      const edgeCount = rb.edges.length / 2;
      const eStep = Math.max(1, Math.floor(edgeCount / 56));
      for (let e = 0; e < edgeCount; e += eStep) {
        const lx = rb.edges[e * 2];
        const ly = rb.edges[e * 2 + 1];
        const rx = (lx + 0.5) - rb.cx;
        const ry = (ly + 0.5) - rb.cy;
        const wx = rb.x + rx * cn - ry * sn;
        const wy = rb.y + rx * sn + ry * cn;
        if (world.isSolid(wx | 0, wy | 0)) {
          hits++;
          contactX += wx;
          contactY += wy;
          // Push direction points from solid neighbor toward CoM
          const dx = rb.x - wx;
          const dy = rb.y - wy;
          const dl = Math.hypot(dx, dy) || 1;
          // Estimate local surface normal from surrounding 4 world cells
          let nx = (world.isSolid((wx - 2) | 0, wy | 0) ? 1 : 0) - (world.isSolid((wx + 2) | 0, wy | 0) ? 1 : 0);
          let ny = (world.isSolid(wx | 0, (wy - 2) | 0) ? 1 : 0) - (world.isSolid(wx | 0, (wy + 2) | 0) ? 1 : 0);
          const nl = Math.hypot(nx, ny);
          if (nl > 0.1) {
            pushX += nx / nl;
            pushY += ny / nl;
          } else {
            pushX += dx / dl;
            pushY += dy / dl;
          }
        }
      }

      if (hits > 0) {
        const avgX = contactX / hits;
        const avgY = contactY / hits;
        const pLen = Math.hypot(pushX, pushY) || 1;
        const nx = pushX / pLen;
        const ny = pushY / pLen;

        // Positional separation proportional to hit count
        const pushMag = Math.min(4.5, 0.8 + hits * 0.25);
        rb.x += nx * pushMag;
        rb.y += ny * pushMag;

        const rx = avgX - rb.x;
        const ry = avgY - rb.y;
        const vpx = rb.vx - rb.omega * ry;
        const vpy = rb.vy + rb.omega * rx;
        const vn = vpx * nx + vpy * ny;

        if (vn < 0) {
          const impactSpeed = -vn;
          rb.lastImpactSpeed = impactSpeed;
          if (impactSpeed > 75 && this.onImpact) {
            this.onImpact(rb, impactSpeed);
          }
          // Crush damage to enemies hit by heavy falling rigid bodies!
          if (entities && impactSpeed > 95 && rb.mass > 40) {
            for (const ent of entities) {
              if (!ent.alive || ent.isPlayer) continue;
              if (Math.hypot(ent.x - rb.x, ent.y - rb.y) < rb.radius + 10) {
                ent.takeDamage(Math.min(45, impactSpeed * 0.15 * (rb.avgDensity * 0.4)), 'crush', world);
              }
            }
          }

          const rnCross = rx * ny - ry * nx;
          const denom = rb.invMass + rnCross * rnCross * rb.invInertia;
          const e = impactSpeed > 45 ? 0.22 : 0.0;
          const j = -(1 + e) * vn / denom;
          rb.vx += j * nx * rb.invMass;
          rb.vy += j * ny * rb.invMass;
          rb.omega += rnCross * j * rb.invInertia;

          // Tangential friction -> rolling down slopes!
          const tx = -ny;
          const ty = nx;
          const vt = vpx * tx + vpy * ty;
          const rtCross = rx * ty - ry * tx;
          const tDenom = rb.invMass + rtCross * rtCross * rb.invInertia;
          const jt = Math.max(-j * 0.55, Math.min(j * 0.55, -vt / tDenom));
          rb.vx += jt * tx * rb.invMass;
          rb.vy += jt * ty * rb.invMass;
          rb.omega += rtCross * jt * rb.invInertia;
        }

        // Fragile glass shatters on hard impact
        if (rb.lastImpactSpeed > 180) {
          let hasGlass = false;
          for (let k = 0; k < rb.mat.length; k++) {
            if (MAT_FLAGS[rb.mat[k]] & FLAG_FRAGILE) { hasGlass = true; break; }
          }
          if (hasGlass) {
            rb.damageWorldCircle(rb.x, rb.y, rb.radius + 2, 4, world);
          }
        }

        if (Math.hypot(rb.vx, rb.vy) < 12 && Math.abs(rb.omega) < 0.22) {
          rb.restTimer += dt;
        } else {
          rb.restTimer = 0;
        }
      } else {
        rb.restTimer = 0;
      }

      // Clamp inside world bounds
      if (rb.x < 8) { rb.x = 8; rb.vx = Math.abs(rb.vx) * 0.3; }
      if (rb.x > world.w - 8) { rb.x = world.w - 8; rb.vx = -Math.abs(rb.vx) * 0.3; }
      if (rb.y < 8) { rb.y = 8; rb.vy = Math.abs(rb.vy) * 0.3; }
      if (rb.y > world.h - 8) { rb.y = world.h - 8; rb.vy = -Math.abs(rb.vy) * 0.2; }
    }

    // 5. Rigid-body vs rigid-body stacking & clattering collision!
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const maxR = a.radius + b.radius;
        if (dx * dx + dy * dy > maxR * maxR) continue;
        if (a.restTimer > 0.75 && b.restTimer > 0.75) continue;

        // Check actual rotated pixel overlap between A's sample points and B's bitmap
        const ca = Math.cos(a.angle);
        const sa = Math.sin(a.angle);
        let ovX = 0, ovY = 0, ovCount = 0;
        for (let p = 0; p < a.samplePts.length; p += 2) {
          const lx = a.samplePts[p];
          const ly = a.samplePts[p + 1];
          const rx = (lx + 0.5) - a.cx;
          const ry = (ly + 0.5) - a.cy;
          const wx = a.x + rx * ca - ry * sa;
          const wy = a.y + rx * sa + ry * ca;
          if (b.sampleMatAtWorld(wx, wy) !== 0) {
            ovX += wx;
            ovY += wy;
            ovCount++;
          }
        }
        if (ovCount === 0) continue;

        const d = Math.hypot(dx, dy) || 1;
        const nx = dx / d;
        const ny = dy / d;
        const sep = Math.min(3.5, 0.7 + ovCount * 0.3);
        const totalInv = a.invMass + b.invMass;
        a.x -= nx * sep * (a.invMass / totalInv);
        a.y -= ny * sep * (a.invMass / totalInv);
        b.x += nx * sep * (b.invMass / totalInv);
        b.y += ny * sep * (b.invMass / totalInv);

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          const imp = -(1.15 * vn) / totalInv;
          a.vx -= imp * nx * a.invMass;
          a.vy -= imp * ny * a.invMass;
          b.vx += imp * nx * b.invMass;
          b.vy += imp * ny * b.invMass;
          const cxp = ovX / ovCount;
          const cyp = ovY / ovCount;
          a.omega -= ((cxp - a.x) * ny - (cyp - a.y) * nx) * imp * a.invInertia * 0.6;
          b.omega += ((cxp - b.x) * ny - (cyp - b.y) * nx) * imp * b.invInertia * 0.6;
          a.restTimer = 0;
          b.restTimer = 0;
        }
      }
    }

    // Remove dead bodies & append split fragments
    let write = 0;
    for (let i = 0; i < bodies.length; i++) {
      if (bodies[i].alive) bodies[write++] = bodies[i];
    }
    bodies.length = write;
    for (const f of newSplits) {
      this.addBody(f);
    }
  }

  // Split a rigid body into separate independent RigidBodies if pixels disconnected!
  splitBody(rb, world) {
    const { w, h, mat, colorVar, burn } = rb;
    const seen = new Uint8Array(w * h);
    const comps = [];

    for (let ly = 0; ly < h; ly++) {
      for (let lx = 0; lx < w; lx++) {
        const start = ly * w + lx;
        if (mat[start] === 0 || seen[start]) continue;
        const q = [start];
        seen[start] = 1;
        let minX = lx, maxX = lx, minY = ly, maxY = ly;
        for (let head = 0; head < q.length; head++) {
          const cur = q[head];
          const cx = cur % w;
          const cy = (cur / w) | 0;
          if (cx < minX) minX = cx;
          if (cx > maxX) maxX = cx;
          if (cy < minY) minY = cy;
          if (cy > maxY) maxY = cy;
          if (cx > 0 && mat[cur - 1] && !seen[cur - 1]) { seen[cur - 1] = 1; q.push(cur - 1); }
          if (cx < w - 1 && mat[cur + 1] && !seen[cur + 1]) { seen[cur + 1] = 1; q.push(cur + 1); }
          if (cy > 0 && mat[cur - w] && !seen[cur - w]) { seen[cur - w] = 1; q.push(cur - w); }
          if (cy < h - 1 && mat[cur + w] && !seen[cur + w]) { seen[cur + w] = 1; q.push(cur + w); }
        }
        comps.push({ q, minX, maxX, minY, maxY });
      }
    }

    if (comps.length <= 1) return [];

    const c = Math.cos(rb.angle);
    const s = Math.sin(rb.angle);
    const out = [];

    for (const comp of comps) {
      if (comp.q.length < 4) {
        // Crumble tiny shard into world pixels
        for (const id of comp.q) {
          const lx = id % w;
          const ly = (id / w) | 0;
          const wp = rb.localToWorld(lx, ly);
          const m = mat[id];
          const drop = m === MAT.WOOD ? (burn[id] > 20 ? MAT.EMBER : MAT.ASH) : m === MAT.ICE ? MAT.WATER : MAT.SAND;
          if (world && world.isEmpty(wp.x | 0, wp.y | 0)) world.set(wp.x | 0, wp.y | 0, drop, true);
        }
        continue;
      }
      const nw = comp.maxX - comp.minX + 1;
      const nh = comp.maxY - comp.minY + 1;
      const nMat = new Uint8Array(nw * nh);
      const nVar = new Uint8Array(nw * nh);
      const nBurn = new Uint8Array(nw * nh);
      let anyBurn = false;
      for (const id of comp.q) {
        const lx = id % w;
        const ly = (id / w) | 0;
        const ni = (ly - comp.minY) * nw + (lx - comp.minX);
        nMat[ni] = mat[id];
        nVar[ni] = colorVar[id];
        nBurn[ni] = burn[id];
        if (burn[id] > 0) anyBurn = true;
      }
      // Compute world position of new fragment center
      const fLocalCx = comp.minX + nw * 0.5 - rb.cx;
      const fLocalCy = comp.minY + nh * 0.5 - rb.cy;
      const wx = rb.x + fLocalCx * c - fLocalCy * s;
      const wy = rb.y + fLocalCx * s + fLocalCy * c;
      const rx = wx - rb.x;
      const ry = wy - rb.y;
      const frag = new RigidBody(
        wx, wy, nw, nh, nMat, nVar,
        rb.vx - rb.omega * ry + (Math.random() - 0.5) * 28,
        rb.vy + rb.omega * rx - 14,
        rb.angle,
        rb.omega + (Math.random() - 0.5) * 1.4
      );
      frag.burn = nBurn;
      frag.burning = anyBurn;
      out.push(frag);
    }
    this._splitCount += out.length;
    if (this.onSplit) this.onSplit(out.length);
    return out;
  }

  sampleSolidAtWorld(wx, wy) {
    for (let i = 0; i < this.bodies.length; i++) {
      const rb = this.bodies[i];
      if (!rb.alive) continue;
      if (rb.sampleMatAtWorld(wx, wy) !== 0) return rb;
    }
    return null;
  }

  damageCircle(cx, cy, radius, power, world) {
    for (let i = 0; i < this.bodies.length; i++) {
      const rb = this.bodies[i];
      if (!rb.alive) continue;
      if (Math.hypot(rb.x - cx, rb.y - cy) < radius + rb.radius + 18) {
        rb.damageWorldCircle(cx, cy, radius, power, world);
      }
    }
  }

  render(ctx, camX, camY, viewW, viewH) {
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < this.bodies.length; i++) {
      const rb = this.bodies[i];
      if (!rb.alive) continue;
      if (rb.x + rb.radius < camX - 8 || rb.x - rb.radius > camX + viewW + 8 ||
          rb.y + rb.radius < camY - 8 || rb.y - rb.radius > camY + viewH + 8) {
        continue;
      }
      const cv = rb.ensureCanvas();
      if (!cv) continue;
      ctx.save();
      ctx.translate(rb.x - camX, rb.y - camY);
      ctx.rotate(rb.angle);
      ctx.drawImage(cv, -rb.cx, -rb.cy);
      ctx.restore();
    }
  }
}
