// Tactical 2D Overlay (selection drag box, Shift-waypoints, rally flags, build ghost, click pings)
// + Interactive Minimap renderer.

import {
  MAP_W, MAP_H, MAX_ORDERS, FOG_VISIBLE, FOG_EXPLORED,
  ORD_MOVE, ORD_ATTACK_MOVE, ORD_PATROL, ORD_BUILD,
  RES_CRYSTAL, BUILDING_DEFS,
} from '../sim/constants.js';
import { FP_ONE, TILE_PX, TILE_FP } from '../sim/fixed.js';

const INV_FP = 1 / FP_ONE;

export class TacticalOverlay {
  constructor(overlayCanvas, minimapCanvas, minimapTerrainCanvas) {
    this.canvas = overlayCanvas;
    this.ctx = overlayCanvas.getContext('2d');
    this.miniCanvas = minimapCanvas;
    this.mctx = minimapCanvas.getContext('2d');
    this.miniTerrain = minimapTerrainCanvas;
    this.pings = []; // { x, y, color, life, maxLife }
  }

  setMinimapTerrain(miniTerrain) {
    this.miniTerrain = miniTerrain;
  }

  addPing(worldX, worldY, color = '#45ff8a') {
    this.pings.push({ x: worldX, y: worldY, color, life: 0.45, maxLife: 0.45 });
  }

  step(dt) {
    for (let i = this.pings.length - 1; i >= 0; i--) {
      this.pings[i].life -= dt;
      if (this.pings[i].life <= 0) this.pings.splice(i, 1);
    }
  }

  worldToScreen(wx, wy, cam, vw, vh) {
    return {
      x: (wx - cam.x) * cam.zoom + vw * 0.5,
      y: (wy - cam.y) * cam.zoom + vh * 0.5,
    };
  }

  renderOverlay(sim, cam, inputState, selection, viewTeam) {
    const ctx = this.ctx;
    const vw = this.canvas.width;
    const vh = this.canvas.height;
    ctx.clearRect(0, 0, vw, vh);

    // 1. Shift-queued waypoints for selected units (cap at 40 drawn for perf if 500 selected)
    let drawnWp = 0;
    for (const u of selection.units) {
      if (drawnWp >= 40) break;
      if (!sim.uAlive[u] || sim.uOrderCount[u] === 0) continue;
      const oc = sim.uOrderCount[u];
      const base = u * MAX_ORDERS;
      let prev = this.worldToScreen(sim.uX[u] * INV_FP, sim.uY[u] * INV_FP, cam, vw, vh);
      for (let k = 0; k < oc; k++) {
        const ot = sim.uOrderType[base + k];
        let wx, wy, col;
        if (ot === ORD_MOVE) {
          wx = sim.uOrderX[base + k] * INV_FP;
          wy = sim.uOrderY[base + k] * INV_FP;
          col = '#3cff88';
        } else if (ot === ORD_ATTACK_MOVE) {
          wx = sim.uOrderX[base + k] * INV_FP;
          wy = sim.uOrderY[base + k] * INV_FP;
          col = '#ff4b5c';
        } else if (ot === ORD_PATROL) {
          wx = sim.uOrderX[base + k] * INV_FP;
          wy = sim.uOrderY[base + k] * INV_FP;
          col = '#52c8ff';
        } else if (ot === ORD_BUILD) {
          const def = BUILDING_DEFS[sim.uOrderArg[base + k]];
          wx = (sim.uOrderX[base + k] + def.size * 0.5) * TILE_PX;
          wy = (sim.uOrderY[base + k] + def.size * 0.5) * TILE_PX;
          col = '#ffd24c';
        } else {
          continue;
        }
        const cur = this.worldToScreen(wx, wy, cam, vw, vh);
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(cur.x, cur.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(cur.x, cur.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
        prev = cur;
      }
      drawnWp++;
    }
    ctx.globalAlpha = 1;

    // 2. Rally Point lines & flags for selected buildings
    for (const b of selection.buildings) {
      if (!sim.bAlive[b] || (sim.bRallyX[b] === 0 && sim.bRallyY[b] === 0)) continue;
      if (BUILDING_DEFS[sim.bType[b]].canTrain.length === 0) continue;
      const p0 = this.worldToScreen(sim.bX[b] * INV_FP, sim.bY[b] * INV_FP, cam, vw, vh);
      const p1 = this.worldToScreen(sim.bRallyX[b] * INV_FP, sim.bRallyY[b] * INV_FP, cam, vw, vh);
      ctx.strokeStyle = '#ffdf5e';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
      ctx.setLineDash([]);
      // Flag icon
      ctx.fillStyle = '#ffdf5e';
      ctx.fillRect(p1.x - 1, p1.y - 16, 2, 16);
      ctx.beginPath();
      ctx.moveTo(p1.x + 1, p1.y - 16);
      ctx.lineTo(p1.x + 13, p1.y - 11);
      ctx.lineTo(p1.x + 1, p1.y - 6);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Build placement ghost
    if (inputState.buildType >= 0) {
      const def = BUILDING_DEFS[inputState.buildType];
      const tx = inputState.hoverTileX;
      const ty = inputState.hoverTileY;
      const valid = sim.canPlaceBuilding(inputState.playerTeam, inputState.buildType, tx, ty);
      const tl = this.worldToScreen(tx * TILE_PX, ty * TILE_PX, cam, vw, vh);
      const sz = def.size * TILE_PX * cam.zoom;
      ctx.fillStyle = valid ? 'rgba(50, 255, 130, 0.28)' : 'rgba(255, 60, 75, 0.34)';
      ctx.strokeStyle = valid ? '#42ff96' : '#ff4558';
      ctx.lineWidth = 2;
      ctx.fillRect(tl.x, tl.y, sz, sz);
      ctx.strokeRect(tl.x, tl.y, sz, sz);
      // Sub-tile grid lines
      ctx.strokeStyle = valid ? 'rgba(66,255,150,0.35)' : 'rgba(255,69,88,0.4)';
      ctx.lineWidth = 1;
      for (let i = 1; i < def.size; i++) {
        const off = i * TILE_PX * cam.zoom;
        ctx.beginPath();
        ctx.moveTo(tl.x + off, tl.y); ctx.lineTo(tl.x + off, tl.y + sz);
        ctx.moveTo(tl.x, tl.y + off); ctx.lineTo(tl.x + sz, tl.y + off);
        ctx.stroke();
      }
    }

    // 4. Command click pings
    for (let i = 0; i < this.pings.length; i++) {
      const p = this.pings[i];
      const t = 1 - p.life / p.maxLife;
      const sc = this.worldToScreen(p.x, p.y, cam, vw, vh);
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = 1 - t;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, (8 + t * 22) * cam.zoom, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 5. Drag selection box
    if (inputState.dragging) {
      const x0 = Math.min(inputState.dragStartX, inputState.dragCurX);
      const y0 = Math.min(inputState.dragStartY, inputState.dragCurY);
      const w = Math.abs(inputState.dragCurX - inputState.dragStartX);
      const h = Math.abs(inputState.dragCurY - inputState.dragStartY);
      ctx.fillStyle = 'rgba(66, 255, 140, 0.14)';
      ctx.strokeStyle = '#4bff96';
      ctx.lineWidth = 1.5;
      ctx.fillRect(x0, y0, w, h);
      ctx.strokeRect(x0, y0, w, h);
    }
  }

  renderMinimap(sim, cam, viewWidth, viewHeight, viewTeam) {
    const mctx = this.mctx;
    const mw = this.miniCanvas.width;
    const mh = this.miniCanvas.height;
    const sx = mw / MAP_W;
    const sy = mh / MAP_H;

    // Terrain base
    mctx.imageSmoothingEnabled = false;
    mctx.drawImage(this.miniTerrain, 0, 0, mw, mh);

    const fog = (viewTeam >= 0 && sim.enableFog) ? sim.fog[viewTeam] : null;

    // Resources
    for (let r = 0; r < sim.resourceCount; r++) {
      if (!sim.rAlive[r]) continue;
      if (fog && fog[sim.rTileY[r] * MAP_W + sim.rTileX[r]] === 0) continue;
      mctx.fillStyle = sim.rType[r] === RES_CRYSTAL ? '#29f2ff' : '#4eff7b';
      mctx.fillRect(sim.rTileX[r] * sx, sim.rTileY[r] * sy, 2.5, 2.5);
    }

    // Buildings
    for (let b = 0; b < sim.buildingHighWater; b++) {
      if (!sim.bAlive[b]) continue;
      const bTeam = sim.bTeam[b];
      if (fog && bTeam !== viewTeam && fog[sim.bTileY[b] * MAP_W + sim.bTileX[b]] === 0) continue;
      const sz = BUILDING_DEFS[sim.bType[b]].size;
      mctx.fillStyle = bTeam === 0 ? '#3bb6ff' : '#ff4254';
      mctx.fillRect(sim.bTileX[b] * sx, sim.bTileY[b] * sy, Math.max(3, sz * sx), Math.max(3, sz * sy));
    }

    // Units
    for (let u = 0; u < sim.unitHighWater; u++) {
      if (!sim.uAlive[u]) continue;
      const team = sim.uTeam[u];
      const tx = Math.max(0, Math.min(MAP_W - 1, sim.uX[u] >> 13));
      const ty = Math.max(0, Math.min(MAP_H - 1, sim.uY[u] >> 13));
      if (fog && team !== viewTeam && fog[ty * MAP_W + tx] !== FOG_VISIBLE) continue;
      mctx.fillStyle = team === 0 ? '#78d5ff' : '#ff6b78';
      mctx.fillRect(tx * sx - 0.5, ty * sy - 0.5, 2.2, 2.2);
    }

    // Fog shroud overlay on minimap (fast 2-tile stride)
    if (fog) {
      for (let y = 0; y < MAP_H; y += 2) {
        const row = y * MAP_W;
        for (let x = 0; x < MAP_W; x += 2) {
          const f = fog[row + x];
          if (f === FOG_VISIBLE) continue;
          mctx.fillStyle = f === FOG_EXPLORED ? 'rgba(5,10,18,0.5)' : 'rgba(4,7,12,0.9)';
          mctx.fillRect(x * sx, y * sy, sx * 2 + 0.5, sy * 2 + 0.5);
        }
      }
    }

    // Alert pulse on minimap
    if (viewTeam >= 0 && sim.tick - sim.lastAlertTick[viewTeam] < 60) {
      const ax = (sim.lastAlertX[viewTeam] * INV_FP / TILE_PX) * sx;
      const ay = (sim.lastAlertY[viewTeam] * INV_FP / TILE_PX) * sy;
      const rad = 4 + ((sim.tick % 20) * 0.5);
      mctx.strokeStyle = '#ff3b4e';
      mctx.lineWidth = 2;
      mctx.beginPath();
      mctx.arc(ax, ay, rad, 0, Math.PI * 2);
      mctx.stroke();
    }

    // Camera viewport frame
    const worldW = MAP_W * TILE_PX;
    const worldH = MAP_H * TILE_PX;
    const visW = viewWidth / cam.zoom;
    const visH = viewHeight / cam.zoom;
    const rx = ((cam.x - visW * 0.5) / worldW) * mw;
    const ry = ((cam.y - visH * 0.5) / worldH) * mh;
    const rw = (visW / worldW) * mw;
    const rh = (visH / worldH) * mh;
    mctx.strokeStyle = '#ffffff';
    mctx.lineWidth = 1.5;
    mctx.strokeRect(rx, ry, rw, rh);
  }
}
