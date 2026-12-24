// Optimized Canvas2D Fallback Renderer (used automatically only if WebGL2 is unavailable).

import {
  MAP_W, MAP_H, FOG_VISIBLE, FOG_EXPLORED,
  RES_CRYSTAL, U_RAILWALKER, U_ARTILLERY, B_TURRET,
  UNIT_DEFS, BUILDING_DEFS,
} from '../sim/constants.js';
import { FP_ONE, TILE_PX, ANGLE_COUNT } from '../sim/fixed.js';

const INV_FP = 1 / FP_ONE;
const ANG_TO_RAD = (Math.PI * 2) / ANGLE_COUNT;

export class Canvas2DRenderer {
  constructor(canvas, atlas, terrainCanvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.atlas = atlas;
    this.sprites = atlas.sprites;
    this.terrainCanvas = terrainCanvas;
    this.backend = 'Canvas2D';
    this.fogCanvas = document.createElement('canvas');
    this.fogCanvas.width = MAP_W;
    this.fogCanvas.height = MAP_H;
    this.fogCtx = this.fogCanvas.getContext('2d');
    this.fogImg = this.fogCtx.createImageData(MAP_W, MAP_H);
    this.particles = [];
  }

  updateTerrainTexture(terrainCanvas) {
    this.terrainCanvas = terrainCanvas;
  }

  ingestSimEvents(events) {
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (ev.type === 'explode' || ev.type === 'die') {
        this.particles.push({
          x: ev.x * INV_FP, y: ev.y * INV_FP,
          r: ev.big ? 45 : 18, life: 0.25, maxLife: 0.25,
        });
      }
    }
    if (this.particles.length > 300) this.particles.splice(0, this.particles.length - 300);
  }

  stepParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      this.particles[i].life -= dt;
      if (this.particles[i].life <= 0) this.particles.splice(i, 1);
    }
  }

  render(sim, cam, alpha, selection, viewTeam) {
    const ctx = this.ctx;
    const vw = this.canvas.width;
    const vh = this.canvas.height;
    ctx.fillStyle = '#0a121c';
    ctx.fillRect(0, 0, vw, vh);

    ctx.save();
    ctx.translate(vw * 0.5, vh * 0.5);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);

    const worldW = MAP_W * TILE_PX;
    const worldH = MAP_H * TILE_PX;
    ctx.drawImage(this.terrainCanvas, 0, 0, worldW, worldH);

    const fog = (viewTeam >= 0 && sim.enableFog) ? sim.fog[viewTeam] : null;
    const sp = this.sprites;
    const ac = this.atlas.canvas;

    const drawSpr = (uv, x, y, w, h, rot) => {
      if (rot === 0) {
        ctx.drawImage(ac, uv.px, uv.py, uv.pw, uv.ph, x - w * 0.5, y - h * 0.5, w, h);
      } else {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.drawImage(ac, uv.px, uv.py, uv.pw, uv.ph, -w * 0.5, -h * 0.5, w, h);
        ctx.restore();
      }
    };

    for (let r = 0; r < sim.resourceCount; r++) {
      if (!sim.rAlive[r]) continue;
      if (fog && fog[sim.rTileY[r] * MAP_W + sim.rTileX[r]] === 0) continue;
      const uv = sim.rType[r] === RES_CRYSTAL ? sp.crystal : sp.geyser;
      const sz = sim.rType[r] === RES_CRYSTAL ? 34 : 52;
      drawSpr(uv, sim.rX[r] * INV_FP, sim.rY[r] * INV_FP, sz, sz, 0);
    }

    for (let b = 0; b < sim.buildingHighWater; b++) {
      if (!sim.bAlive[b]) continue;
      const bTeam = sim.bTeam[b];
      if (fog && bTeam !== viewTeam && fog[sim.bTileY[b] * MAP_W + sim.bTileX[b]] === 0) continue;
      const def = BUILDING_DEFS[sim.bType[b]];
      const sz = def.size * TILE_PX;
      const bx = sim.bX[b] * INV_FP;
      const by = sim.bY[b] * INV_FP;
      drawSpr(sp.building[bTeam][sim.bType[b]], bx, by, sz, sz, 0);
      if (sim.bType[b] === B_TURRET && sim.bBuilt[b]) {
        drawSpr(sp.bTurret[bTeam], bx, by, 42, 42, sim.bAngle[b] * ANG_TO_RAD);
      }
    }

    for (let u = 0; u < sim.unitHighWater; u++) {
      if (!sim.uAlive[u]) continue;
      const team = sim.uTeam[u];
      if (fog && team !== viewTeam) {
        const tx = Math.max(0, Math.min(MAP_W - 1, sim.uX[u] >> 13));
        const ty = Math.max(0, Math.min(MAP_H - 1, sim.uY[u] >> 13));
        if (fog[ty * MAP_W + tx] !== FOG_VISIBLE) continue;
      }
      const wx = (sim.uPrevX[u] + (sim.uX[u] - sim.uPrevX[u]) * alpha) * INV_FP;
      const wy = (sim.uPrevY[u] + (sim.uY[u] - sim.uPrevY[u]) * alpha) * INV_FP;
      const ut = sim.uType[u];
      const sz = (UNIT_DEFS[ut].radius * INV_FP) * 2.55;
      drawSpr(sp.unit[team][ut], wx, wy, sz, sz, sim.uAngle[u] * ANG_TO_RAD);
      if (ut === U_RAILWALKER || ut === U_ARTILLERY) {
        drawSpr(sp.turret[team][ut], wx, wy, sz, sz, sim.uTurretAngle[u] * ANG_TO_RAD);
      }
    }

    for (let p = 0; p < sim.projHighWater; p++) {
      if (!sim.pAlive[p]) continue;
      const px = (sim.pPrevX[p] + (sim.pX[p] - sim.pPrevX[p]) * alpha) * INV_FP;
      const py = (sim.pPrevY[p] + (sim.pY[p] - sim.pPrevY[p]) * alpha) * INV_FP;
      ctx.fillStyle = '#ffd966';
      ctx.fillRect(px - 3, py - 3, 6, 6);
    }

    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      ctx.fillStyle = `rgba(255,140,40,${(pt.life / pt.maxLife) * 0.7})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (fog) {
      const d = this.fogImg.data;
      for (let i = 0; i < MAP_W * MAP_H; i++) {
        const o = i * 4;
        d[o] = 8; d[o + 1] = 12; d[o + 2] = 20;
        d[o + 3] = fog[i] === FOG_VISIBLE ? 0 : fog[i] === FOG_EXPLORED ? 132 : 235;
      }
      this.fogCtx.putImageData(this.fogImg, 0, 0);
      ctx.drawImage(this.fogCanvas, 0, 0, worldW, worldH);
    }

    ctx.restore();
  }
}
