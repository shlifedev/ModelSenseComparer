// Auto-Battle Camera for ?demo=1 (AI vs AI spectator mode).
// Tracks active combat clusters smoothly without jarring whip-panning.

import { MAP_W, MAP_H } from '../sim/constants.js';
import { FP_ONE, TILE_PX, TILE_FP_SHIFT } from '../sim/fixed.js';

const INV_FP = 1 / FP_ONE;

export class AutoBattleCamera {
  constructor() {
    this.targetX = (MAP_W * TILE_PX) * 0.5;
    this.targetY = (MAP_H * TILE_PX) * 0.5;
    this.targetZoom = 0.78;
    this.holdTimer = 0;
    this.heat = new Float32Array(16 * 16); // 16x16 sector combat heat map
  }

  ingestEvents(events) {
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      let w = 0;
      if (ev.type === 'die') w = 6.0;
      else if (ev.type === 'explode') w = ev.big ? 20.0 : 4.5;
      else if (ev.type === 'fire') w = 0.8;
      if (w <= 0) continue;
      const sx = Math.max(0, Math.min(15, (ev.x >> 13) >> 3));
      const sy = Math.max(0, Math.min(15, (ev.y >> 13) >> 3));
      this.heat[sy * 16 + sx] += w;
    }
  }

  update(sim, cam, dt) {
    // Decay heat
    const decay = Math.exp(-dt * 0.55);
    let bestHeat = 0;
    let bestSx = -1, bestSy = -1;
    for (let i = 0; i < 256; i++) {
      this.heat[i] *= decay;
      if (this.heat[i] > bestHeat) {
        bestHeat = this.heat[i];
        bestSx = i & 15;
        bestSy = i >> 4;
      }
    }

    this.holdTimer -= dt;
    if (this.holdTimer <= 0) {
      if (bestHeat > 3.5 && bestSx >= 0) {
        // Compute exact centroid of fighting units around hottest sector
        const cx = (bestSx + 0.5) * 8 * TILE_PX;
        const cy = (bestSy + 0.5) * 8 * TILE_PX;
        let sumX = 0, sumY = 0, cnt = 0;
        for (let u = 0; u < sim.unitHighWater; u++) {
          if (!sim.uAlive[u]) continue;
          const ux = sim.uX[u] * INV_FP;
          const uy = sim.uY[u] * INV_FP;
          if (Math.abs(ux - cx) < 420 && Math.abs(uy - cy) < 420) {
            sumX += ux; sumY += uy; cnt++;
          }
        }
        if (cnt > 0) {
          this.targetX = sumX / cnt;
          this.targetY = sumY / cnt;
          this.targetZoom = cnt > 45 ? 0.62 : cnt > 20 ? 0.74 : 0.86;
          this.holdTimer = 3.2;
        }
      } else {
        // No hot battle right now: alternate watching expanding bases & marching armies!
        const phase = Math.floor(sim.tick / 160) % 3;
        if (phase === 2) {
          this.targetX = (MAP_W * TILE_PX) * 0.5;
          this.targetY = (MAP_H * TILE_PX) * 0.5;
          this.targetZoom = 0.68;
        } else {
          // Track leading combat unit of team `phase`
          let sumX = 0, sumY = 0, cnt = 0;
          for (let u = 0; u < sim.unitHighWater; u++) {
            if (!sim.uAlive[u] || sim.uTeam[u] !== phase || sim.uType[u] === 0) continue;
            sumX += sim.uX[u] * INV_FP;
            sumY += sim.uY[u] * INV_FP;
            cnt++;
          }
          if (cnt > 0) {
            this.targetX = sumX / cnt;
            this.targetY = sumY / cnt;
            this.targetZoom = 0.82;
          } else {
            this.targetX = phase === 0 ? 16 * TILE_PX : 111 * TILE_PX;
            this.targetY = phase === 0 ? 16 * TILE_PX : 111 * TILE_PX;
            this.targetZoom = 0.9;
          }
        }
        this.holdTimer = 3.0;
      }
    }

    const smooth = 1 - Math.exp(-dt * 2.6);
    cam.x += (this.targetX - cam.x) * smooth;
    cam.y += (this.targetY - cam.y) * smooth;
    cam.zoom += (this.targetZoom - cam.zoom) * smooth;
  }
}
