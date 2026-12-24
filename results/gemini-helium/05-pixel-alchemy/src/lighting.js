import { MAT, MAT_DEFS, MAT_FLAGS, FLAG_EMISSIVE } from './materials.js';

// Fast 1/4-resolution raycasted dynamic lighting engine.
// Terrain opaque pixels (stone, dirt, wood, metal, obsidian, sand) genuinely block light!
// Glass, water, steam, smoke, and empty space let rays shine right through!
export class LightingEngine {
  constructor(scale = 4) {
    this.scale = scale;
    this.canvas = null;
    this.ctx = null;
    this.w = 0;
    this.h = 0;
    this.flashes = [];
    this.rayCount = 36;
    this.rayCos = new Float32Array(this.rayCount);
    this.raySin = new Float32Array(this.rayCount);
    for (let i = 0; i < this.rayCount; i++) {
      const a = (i / this.rayCount) * Math.PI * 2;
      this.rayCos[i] = Math.cos(a);
      this.raySin[i] = Math.sin(a);
    }
  }

  addFlash(x, y, radius, r = 255, g = 210, b = 120, life = 0.25) {
    if (this.flashes.length > 24) this.flashes.shift();
    this.flashes.push({ x, y, radius, r, g, b, life, maxLife: life });
  }

  step(dt) {
    let w = 0;
    for (let i = 0; i < this.flashes.length; i++) {
      const f = this.flashes[i];
      f.life -= dt;
      if (f.life > 0) this.flashes[w++] = f;
    }
    this.flashes.length = w;
  }

  ensureCanvas(viewW, viewH) {
    const lw = Math.max(16, Math.ceil(viewW / this.scale));
    const lh = Math.max(16, Math.ceil(viewH / this.scale));
    if (!this.canvas || this.w !== lw || this.h !== lh) {
      this.canvas = document.createElement('canvas');
      this.canvas.width = lw;
      this.canvas.height = lh;
      this.ctx = this.canvas.getContext('2d');
      this.w = lw;
      this.h = lh;
    }
  }

  render(targetCtx, world, camX, camY, viewW, viewH, ambientRGB, extraLights = []) {
    this.ensureCanvas(viewW, viewH);
    const lctx = this.ctx;
    const sc = this.scale;
    const lw = this.w;
    const lh = this.h;

    // 1. Fill base biome ambient light
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = `rgb(${ambientRGB[0]},${ambientRGB[1]},${ambientRGB[2]})`;
    lctx.fillRect(0, 0, lw, lh);

    // 2. Collect visible emissive material light clusters on a 20×20 world grid (super fast!)
    const lights = [];
    const pad = 80;
    const sx0 = Math.max(0, Math.floor(camX - pad));
    const sx1 = Math.min(world.w - 1, Math.ceil(camX + viewW + pad));
    const sy0 = Math.max(0, Math.floor(camY - pad));
    const sy1 = Math.min(world.h - 1, Math.ceil(camY + viewH + pad));
    const cellStep = 20;
    const mat = world.mat;
    const w = world.w;
    const flick = Math.sin(world.tick * 0.27) * 6;

    for (let cy = sy0; cy <= sy1; cy += cellStep) {
      for (let cx = sx0; cx <= sx1; cx += cellStep) {
        if (lights.length >= 34) break;
        let foundMat = 0;
        let sumX = 0, sumY = 0, cnt = 0;
        const maxY = Math.min(world.h - 1, cy + cellStep);
        const maxX = Math.min(world.w - 1, cx + cellStep);
        for (let y = cy; y < maxY; y += 4) {
          const row = y * w;
          for (let x = cx; x < maxX; x += 4) {
            const m = mat[row + x];
            if (m !== 0 && (MAT_FLAGS[m] & FLAG_EMISSIVE) !== 0 && m !== MAT.GOLD) {
              foundMat = m;
              sumX += x;
              sumY += y;
              cnt++;
            }
          }
        }
        const minCnt = (foundMat === MAT.ACID || foundMat === MAT.POISON) ? 2 : 1;
        if (cnt >= minCnt && foundMat > 0) {
          const def = MAT_DEFS[foundMat];
          const intensity = Math.min(1.0, 0.42 + cnt * 0.15);
          lights.push({
            x: sumX / cnt,
            y: sumY / cnt,
            radius: Math.max(24, (def.lightRad || 48) + (foundMat === MAT.FIRE ? flick : flick * 0.3)),
            r: def.lightR || 255,
            g: def.lightG || 160,
            b: def.lightB || 70,
            alpha: intensity,
          });
        }
      }
    }

    // Extra dynamic lights (player lantern, projectiles, boss core, burning rigid bodies)
    for (let i = 0; i < extraLights.length; i++) {
      lights.push(extraLights[i]);
    }
    // Brief explosion flash lights
    for (let i = 0; i < this.flashes.length; i++) {
      const f = this.flashes[i];
      const a = Math.max(0, f.life / f.maxLife);
      lights.push({
        x: f.x,
        y: f.y,
        radius: f.radius * (1.2 - a * 0.25),
        r: f.r,
        g: f.g,
        b: f.b,
        alpha: a,
      });
    }

    // 3. Draw each light using terrain-occluded visibility polygon!
    lctx.globalCompositeOperation = 'lighter';
    const rc = this.rayCount;
    const rCos = this.rayCos;
    const rSin = this.raySin;
    const maxStep = 3.0;

    for (let li = 0; li < lights.length; li++) {
      const L = lights[li];
      const lx = (L.x - camX) / sc;
      const ly = (L.y - camY) / sc;
      const radW = L.radius;
      const radS = radW / sc;
      if (lx + radS < -4 || lx - radS > lw + 4 || ly + radS < -4 || ly - radS > lh + 4) continue;

      lctx.save();
      lctx.beginPath();
      for (let i = 0; i < rc; i++) {
        const dx = rCos[i];
        const dy = rSin[i];
        let dist = 0;
        while (dist < radW) {
          dist += maxStep;
          const wx = L.x + dx * dist;
          const wy = L.y + dy * dist;
          if (world.isOpaque(wx | 0, wy | 0)) {
            // Allow light to penetrate slightly into the surface edge so walls catch warm rim glow!
            dist = Math.min(radW, dist + 5);
            break;
          }
        }
        const px = lx + (dx * dist) / sc;
        const py = ly + (dy * dist) / sc;
        if (i === 0) lctx.moveTo(px, py);
        else lctx.lineTo(px, py);
      }
      lctx.closePath();

      const grad = lctx.createRadialGradient(lx, ly, 0.5, lx, ly, radS);
      const a = Math.max(0, Math.min(1, L.alpha != null ? L.alpha : 0.95));
      grad.addColorStop(0, `rgba(${L.r},${L.g},${L.b},${a.toFixed(2)})`);
      grad.addColorStop(0.32, `rgba(${L.r},${L.g},${L.b},${(a * 0.62).toFixed(2)})`);
      grad.addColorStop(0.68, `rgba(${L.r},${L.g},${L.b},${(a * 0.22).toFixed(2)})`);
      grad.addColorStop(1, `rgba(${L.r},${L.g},${L.b},0)`);
      lctx.fillStyle = grad;
      lctx.fill();
      lctx.restore();
    }

    // 4. Multiply lightmap cleanly across the pixel scene (rich shadows, zero gray haze!)
    targetCtx.save();
    targetCtx.imageSmoothingEnabled = true;
    targetCtx.globalCompositeOperation = 'multiply';
    targetCtx.drawImage(this.canvas, 0, 0, viewW, viewH);
    targetCtx.restore();
  }
}
