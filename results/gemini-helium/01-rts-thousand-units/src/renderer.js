// 60fps interpolated Canvas2D renderer with zero per-unit save/restore overhead.
import { FP, FP_SHIFT, FP_HALF } from './sim/fp.js';
import {
  MAP_W, MAP_H, WORLD_W, WORLD_H,
  FOG_UNEXPLORED, FOG_SHROUD, FOG_VISIBLE,
  RES_MINERAL, RES_GAS,
  U_WORKER, U_RANGER, U_VANGUARD, U_TANK, U_ARTILLERY, UNIT_DEFS,
  B_TURRET, BUILDING_DEFS,
  PROJ_BULLET, PROJ_RAIL, PROJ_AUTO, PROJ_SHELL, PROJ_MORTAR, PROJ_TURRET,
  ORD_NONE, ORD_MOVE, ORD_ATTACK_MOVE, ORD_PATROL, ORD_HARVEST,
} from './sim/defs.js';
import { TILE_PX, UNIT_DIRS, SPR_CELL, bakeTerrainCanvas, bakeMinimapTerrain, bakeSpriteAtlases } from './sprites.js';

export class Renderer {
  constructor(canvas, minimapCanvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.miniCanvas = minimapCanvas;
    this.miniCtx = minimapCanvas.getContext('2d');

    this.atlases = bakeSpriteAtlases();
    this.terrainCanvas = null;
    this.miniTerrain = null;
    this.currentMapId = null;

    // Low-res fog canvas (128x128 smoothed onto screen)
    this.fogCanvas = document.createElement('canvas');
    this.fogCanvas.width = MAP_W;
    this.fogCanvas.height = MAP_H;
    this.fogCtx = this.fogCanvas.getContext('2d');
    this.fogImg = this.fogCtx.createImageData(MAP_W, MAP_H);
    this.lastFogTick = -1;
    this.lastFogTeam = -99;

    // Camera state (world pixel coords centered at screen center)
    this.camX = (MAP_W * TILE_PX) / 2;
    this.camY = (MAP_H * TILE_PX) / 2;
    this.zoom = 1.0;
    this.viewW = 1280;
    this.viewH = 720;

    // Transient visual effects (decals, explosions, flashes, floating MISS)
    this.fxParticles = [];
    this.fxRings = [];
    this.fxDecals = [];
    this.fxTexts = [];
    this.fxPings = [];
  }

  ensureMapAssets(sim) {
    if (this.currentMapId !== sim.map.id) {
      this.currentMapId = sim.map.id;
      this.terrainCanvas = bakeTerrainCanvas(sim.map);
      this.miniTerrain = bakeMinimapTerrain(sim.map);
      this.fxParticles.length = 0;
      this.fxRings.length = 0;
      this.fxDecals.length = 0;
      this.fxTexts.length = 0;
      this.fxPings.length = 0;
      this.lastFogTick = -1;
    }
  }

  resize(w, h, dpr) {
    this.viewW = w;
    this.viewH = h;
    this.canvas.width = Math.max(1, Math.floor(w * dpr));
    this.canvas.height = Math.max(1, Math.floor(h * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  clampCamera() {
    const mapPxW = MAP_W * TILE_PX;
    const mapPxH = MAP_H * TILE_PX;
    const halfW = this.viewW / (2 * this.zoom);
    const halfH = this.viewH / (2 * this.zoom);
    if (halfW * 2 >= mapPxW) this.camX = mapPxW / 2;
    else this.camX = Math.max(halfW - 60, Math.min(mapPxW - halfW + 60, this.camX));
    if (halfH * 2 >= mapPxH) this.camY = mapPxH / 2;
    else this.camY = Math.max(halfH - 60, Math.min(mapPxH - halfH + 80, this.camY));
  }

  screenToWorldFP(sx, sy) {
    const wx = (sx - this.viewW / 2) / this.zoom + this.camX;
    const wy = (sy - this.viewH / 2) / this.zoom + this.camY;
    return {
      x: Math.round((wx / TILE_PX) * FP),
      y: Math.round((wy / TILE_PX) * FP),
    };
  }

  worldFPToScreen(fx, fy) {
    const wx = (fx / FP) * TILE_PX;
    const wy = (fy / FP) * TILE_PX;
    return {
      x: (wx - this.camX) * this.zoom + this.viewW / 2,
      y: (wy - this.camY) * this.zoom + this.viewH / 2,
    };
  }

  addPing(fx, fy, color) {
    this.fxPings.push({
      x: (fx / FP) * TILE_PX,
      y: (fy / FP) * TILE_PX,
      color,
      life: 0.7,
      maxLife: 0.7,
    });
  }

  // Drain sim events into visual particles/rings/decals and trigger throttled audio
  consumeEvents(sim, audio, viewTeam) {
    const evs = sim.events;
    if (!evs.length) return;
    const maxDist = Math.max(this.viewW, this.viewH) / this.zoom * 0.85;
    for (let i = 0; i < evs.length; i++) {
      const e = evs[i];
      const wx = (e.x / FP) * TILE_PX;
      const wy = (e.y / FP) * TILE_PX;
      const dx = wx - this.camX;
      const dy = wy - this.camY;
      const d = Math.hypot(dx, dy);
      const onScreen = d < maxDist;
      const distScale = Math.max(0.08, 1 - d / (maxDist * 1.4));

      if (e.k === 'shot') {
        if (onScreen && audio) audio.playShot(e.type, distScale);
      } else if (e.k === 'blast') {
        const big = e.type === PROJ_MORTAR;
        if (onScreen && audio) audio.playBlast(big, distScale);
        if (this.fxRings.length < 180) {
          this.fxRings.push({ x: wx, y: wy, r: big ? 48 : 30, color: big ? '#ff9d3b' : '#ffc864', life: big ? 0.42 : 0.28, maxLife: big ? 0.42 : 0.28 });
        }
        if (this.fxDecals.length < 120) {
          this.fxDecals.push({ x: wx, y: wy, r: big ? 18 : 11, alpha: 0.35 });
        } else if (Math.random() < 0.2) {
          this.fxDecals[Math.floor(Math.random() * this.fxDecals.length)] = { x: wx, y: wy, r: big ? 18 : 11, alpha: 0.35 };
        }
        const nP = big ? 8 : 4;
        for (let p = 0; p < nP && this.fxParticles.length < 400; p++) {
          const a = Math.random() * Math.PI * 2;
          const sp = (big ? 50 : 35) + Math.random() * 55;
          this.fxParticles.push({ x: wx, y: wy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: big ? 4 : 2.5, color: p % 2 ? '#ffae42' : '#ff5522', life: 0.35 + Math.random() * 0.2, maxLife: 0.5 });
        }
      } else if (e.k === 'hit') {
        if (onScreen && this.fxParticles.length < 400) {
          this.fxParticles.push({ x: wx, y: wy, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40, r: 2, color: e.type === PROJ_RAIL ? '#7bfaff' : '#ffe680', life: 0.16, maxLife: 0.16 });
        }
      } else if (e.k === 'miss') {
        if (onScreen && this.zoom >= 0.7 && this.fxTexts.length < 40) {
          this.fxTexts.push({ x: wx, y: wy - 8, text: 'MISS', color: '#cbd5e1', life: 0.65, maxLife: 0.65 });
        }
      } else if (e.k === 'death') {
        const heavy = e.type >= U_TANK;
        if (onScreen && audio) audio.playDeath(heavy, distScale);
        if (heavy && this.fxRings.length < 180) {
          this.fxRings.push({ x: wx, y: wy, r: 34, color: '#ff7034', life: 0.35, maxLife: 0.35 });
        }
        const nP = heavy ? 10 : 3;
        for (let p = 0; p < nP && this.fxParticles.length < 400; p++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 25 + Math.random() * 65;
          this.fxParticles.push({ x: wx, y: wy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: heavy ? 3.8 : 2.2, color: p === 0 ? '#ffd166' : (e.team === 0 ? '#55b2ff' : '#ff6b57'), life: 0.35 + Math.random() * 0.2, maxLife: 0.55 });
        }
      } else if (e.k === 'bldgDeath') {
        if (audio) audio.playBlast(true, distScale);
        this.fxRings.push({ x: wx, y: wy, r: e.w * TILE_PX * 0.9, color: '#ff7b29', life: 0.6, maxLife: 0.6 });
        this.fxDecals.push({ x: wx, y: wy, r: e.w * 10, alpha: 0.5 });
      } else if (e.k === 'bldgDone') {
        if (e.team === viewTeam && audio) audio.playBuildDone();
      }
    }
    if (audio && viewTeam >= 0 && sim.alerts.length > 0) {
      const latest = sim.alerts[sim.alerts.length - 1];
      if (latest.team === viewTeam && sim.tick - latest.tick <= 2) {
        audio.playAlert();
      }
    }
  }

  updateFx(dt) {
    for (let i = this.fxParticles.length - 1; i >= 0; i--) {
      const p = this.fxParticles[i];
      p.life -= dt;
      if (p.life <= 0) { this.fxParticles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
    }
    for (let i = this.fxRings.length - 1; i >= 0; i--) {
      this.fxRings[i].life -= dt;
      if (this.fxRings[i].life <= 0) this.fxRings.splice(i, 1);
    }
    for (let i = this.fxTexts.length - 1; i >= 0; i--) {
      const t = this.fxTexts[i];
      t.life -= dt;
      t.y -= 18 * dt;
      if (t.life <= 0) this.fxTexts.splice(i, 1);
    }
    for (let i = this.fxPings.length - 1; i >= 0; i--) {
      this.fxPings[i].life -= dt;
      if (this.fxPings[i].life <= 0) this.fxPings.splice(i, 1);
    }
  }

  _updateFogTexture(sim, viewTeam) {
    if (viewTeam < 0) return;
    if (this.lastFogTick === sim.tick && this.lastFogTeam === viewTeam) return;
    this.lastFogTick = sim.tick;
    this.lastFogTeam = viewTeam;
    const f = sim.fog[viewTeam];
    const data = this.fogImg.data;
    for (let i = 0; i < MAP_W * MAP_H; i++) {
      const st = f[i];
      const p = i * 4;
      if (st === FOG_VISIBLE) {
        data[p] = 0; data[p + 1] = 0; data[p + 2] = 0; data[p + 3] = 0;
      } else if (st === FOG_SHROUD) {
        data[p] = 10; data[p + 1] = 15; data[p + 2] = 22; data[p + 3] = 142;
      } else {
        data[p] = 6; data[p + 1] = 10; data[p + 2] = 16; data[p + 3] = 238;
      }
    }
    this.fogCtx.putImageData(this.fogImg, 0, 0);
  }

  render(sim, alpha, uiState, timeSec) {
    this.ensureMapAssets(sim);
    this.clampCamera();
    const ctx = this.ctx;
    const viewTeam = sim.fogOverride; // -1 = show all (demo/stress/spectator), 0/1 = team fog

    // Clear outer backdrop
    ctx.fillStyle = '#090d12';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Visible world bounds in pixels
    const halfW = this.viewW / (2 * this.zoom);
    const halfH = this.viewH / (2 * this.zoom);
    const minWX = this.camX - halfW - 60;
    const maxWX = this.camX + halfW + 60;
    const minWY = this.camY - halfH - 60;
    const maxWY = this.camY + halfH + 60;

    ctx.save();
    ctx.translate(this.viewW / 2, this.viewH / 2);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.camX, -this.camY);

    // 1. Baked terrain canvas (single drawImage!)
    ctx.drawImage(this.terrainCanvas, 0, 0);

    // 2. Subtle animated water shimmer bands
    ctx.fillStyle = 'rgba(130, 210, 240, 0.08)';
    const waveShift = ((timeSec * 14) % 24);
    const bx0 = Math.max(0, Math.floor(minWX / TILE_PX));
    const bx1 = Math.min(MAP_W - 1, Math.ceil(maxWX / TILE_PX));
    const by0 = Math.max(0, Math.floor(minWY / TILE_PX));
    const by1 = Math.min(MAP_H - 1, Math.ceil(maxWY / TILE_PX));
    const ttArr = sim.tileType;
    for (let y = by0; y <= by1; y += 2) {
      const row = y * MAP_W;
      for (let x = bx0; x <= bx1; x++) {
        if (ttArr[row + x] === 1) {
          ctx.fillRect(x * TILE_PX + 2, y * TILE_PX + waveShift, TILE_PX - 4, 2);
        }
      }
    }

    // 3. Scorch decals
    if (this.fxDecals.length > 0) {
      ctx.fillStyle = 'rgba(15, 13, 12, 0.42)';
      for (let i = 0; i < this.fxDecals.length; i++) {
        const dc = this.fxDecals[i];
        if (dc.x < minWX || dc.x > maxWX || dc.y < minWY || dc.y > maxWY) continue;
        ctx.beginPath();
        ctx.arc(dc.x, dc.y, dc.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 4. Resources (Mineral crystals & Gas geysers)
    for (let i = 0; i < sim.rCount; i++) {
      if (!sim.rActive[i]) continue;
      const rType = sim.rType[i];
      const wx = sim.rTx[i] * TILE_PX;
      const wy = sim.rTy[i] * TILE_PX;
      if (wx + 48 < minWX || wx > maxWX || wy + 48 < minWY || wy > maxWY) continue;
      if (viewTeam >= 0 && sim.fog[viewTeam][sim.rTy[i] * MAP_W + sim.rTx[i]] === FOG_UNEXPLORED) continue;

      if (rType === RES_MINERAL) {
        const ratio = Math.max(0.35, sim.rAmount[i] / sim.rMaxAmount[i]);
        const cx = wx + TILE_PX / 2;
        const cy = wy + TILE_PX / 2;
        const s = 9 * ratio;
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath(); ctx.ellipse(cx + 2, cy + 4, s + 2, s * 0.7, 0, 0, Math.PI * 2); ctx.fill();
        // Faceted azure crystal cluster
        ctx.fillStyle = '#2596e8';
        ctx.beginPath();
        ctx.moveTo(cx - s, cy + s * 0.4);
        ctx.lineTo(cx - s * 0.3, cy - s * 1.1);
        ctx.lineTo(cx + s * 0.5, cy - s * 0.7);
        ctx.lineTo(cx + s, cy + s * 0.5);
        ctx.lineTo(cx, cy + s * 0.9);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#7de3ff';
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.2, cy - s * 0.95);
        ctx.lineTo(cx + s * 0.35, cy - s * 0.5);
        ctx.lineTo(cx - s * 0.05, cy + s * 0.35);
        ctx.lineTo(cx - s * 0.6, cy + s * 0.1);
        ctx.closePath();
        ctx.fill();
      } else {
        // Bubbling emerald gas geyser
        const cx = wx + TILE_PX;
        const cy = wy + TILE_PX;
        const pulse = 0.85 + 0.15 * Math.sin(timeSec * 3.5 + i);
        ctx.fillStyle = '#1f2e28';
        ctx.beginPath(); ctx.arc(cx, cy, 18, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgba(48, 224, 132, ${0.55 * pulse})`;
        ctx.beginPath(); ctx.arc(cx, cy, 12 * pulse, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#9cffc5';
        ctx.beginPath(); ctx.arc(cx - 2, cy - 2, 5, 0, Math.PI * 2); ctx.fill();
      }
    }

    // 5. Buildings + Ghost enemy buildings under fog
    const selBldgs = uiState.selectedBldgs;
    for (let i = 0; i < sim.bCount; i++) {
      if (!sim.bAlive[i]) continue;
      const team = sim.bTeam[i];
      const bt = sim.bType[i];
      const d = BUILDING_DEFS[bt];
      if (viewTeam >= 0 && team !== viewTeam && !sim.isRectVisible(viewTeam, sim.bTx[i], sim.bTy[i], d.w, d.h)) continue;
      const wx = sim.bTx[i] * TILE_PX;
      const wy = sim.bTy[i] * TILE_PX;
      const pw = d.w * TILE_PX;
      const ph = d.h * TILE_PX;
      if (wx + pw < minWX || wx > maxWX || wy + ph < minWY || wy > maxWY) continue;

      const isSel = selBldgs.has(sim.bId[i]);
      if (isSel) {
        ctx.strokeStyle = '#53ff9f';
        ctx.lineWidth = 2;
        ctx.strokeRect(wx - 2, wy - 2, pw + 4, ph + 4);
      }

      if (sim.bBuilt[i]) {
        ctx.drawImage(this.atlases.bldgCanvases[team][bt], wx, wy);
        if (bt === B_TURRET) {
          // Rotating turret gun barrel
          const ang = (sim.bTurretAngle[i] / 256) * Math.PI * 2;
          ctx.save();
          ctx.translate(wx + pw / 2 - 1, wy + ph / 2 - 1);
          ctx.rotate(ang);
          ctx.fillStyle = '#cfdce8';
          ctx.fillRect(0, -3.2, 19, 6.4);
          ctx.strokeStyle = '#0d1218';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(0, -3.2, 19, 6.4);
          if (sim.bFlash[i] > 0) {
            ctx.fillStyle = '#fff099';
            ctx.beginPath(); ctx.arc(20, 0, 5, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }
      } else {
        // Under construction scaffold
        ctx.globalAlpha = 0.52;
        ctx.drawImage(this.atlases.bldgCanvases[team][bt], wx, wy);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#eab308';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(wx + 2, wy + 2, pw - 4, ph - 4);
        ctx.setLineDash([]);
        // Build progress bar
        const pct = Math.min(1, sim.bBuildProg[i] / d.buildTicks);
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(wx + 4, wy + ph - 9, pw - 8, 5);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(wx + 5, wy + ph - 8, (pw - 10) * pct, 3);
      }

      // Production queue progress bar on selected / active own buildings
      if (sim.bBuilt[i] && sim.bQLen[i] > 0 && (team === viewTeam || viewTeam < 0)) {
        const uType = sim.bQTypes[i * 5];
        const pct = Math.min(1, sim.bTrainProg[i] / UNIT_DEFS[uType].buildTicks);
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(wx + 4, wy + ph - 7, pw - 8, 4);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(wx + 5, wy + ph - 6, (pw - 10) * pct, 2);
      }

      // Building HP bar if damaged or selected
      if (isSel || sim.bHp[i] < d.hp) {
        const ratio = Math.max(0, sim.bHp[i] / d.hp);
        ctx.fillStyle = 'rgba(0,0,0,0.8)';
        ctx.fillRect(wx + 2, wy - 7, pw - 4, 5);
        ctx.fillStyle = ratio > 0.5 ? '#22c55e' : (ratio > 0.25 ? '#eab308' : '#ef4444');
        ctx.fillRect(wx + 3, wy - 6, (pw - 6) * ratio, 3);
      }

      // Rally line for selected own buildings
      if (isSel && sim.bRallyType[i] > 0) {
        const rx = (sim.bRallyX[i] / FP) * TILE_PX;
        const ry = (sim.bRallyY[i] / FP) * TILE_PX;
        ctx.strokeStyle = sim.bRallyType[i] === 2 ? 'rgba(56, 224, 255, 0.7)' : 'rgba(83, 255, 159, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(wx + pw / 2, wy + ph / 2);
        ctx.lineTo(rx, ry);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = sim.bRallyType[i] === 2 ? '#38e0ff' : '#53ff9f';
        ctx.beginPath(); ctx.arc(rx, ry, 4, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Ghost enemy buildings under fog shroud
    if (viewTeam >= 0) {
      const ghosts = sim.ghostBuildings[viewTeam];
      for (let i = 0; i < ghosts.length; i++) {
        const g = ghosts[i];
        const wx = g.tx * TILE_PX;
        const wy = g.ty * TILE_PX;
        ctx.globalAlpha = 0.42;
        ctx.drawImage(this.atlases.bldgCanvases[g.team][g.type], wx, wy);
        ctx.globalAlpha = 1;
      }
    }

    // 6. Selected unit order/shift waypoint lines
    const selUnits = uiState.selectedUnits;
    if (selUnits.size > 0 && selUnits.size <= 160) {
      ctx.lineWidth = 1.25;
      for (const uid of selUnits) {
        const si = sim.unitIdToIdx.get(uid);
        if (si === undefined || !sim.uAlive[si]) continue;
        const ord = sim.uOrder[si];
        if (ord === ORD_NONE && sim.uQLen[si] === 0) continue;
        const ux = ((sim.uPrevX[si] + (sim.uX[si] - sim.uPrevX[si]) * alpha) / FP) * TILE_PX;
        const uy = ((sim.uPrevY[si] + (sim.uY[si] - sim.uPrevY[si]) * alpha) / FP) * TILE_PX;
        if (ord === ORD_MOVE || ord === ORD_ATTACK_MOVE || ord === ORD_PATROL) {
          const ox = (sim.uOrderX[si] / FP) * TILE_PX;
          const oy = (sim.uOrderY[si] / FP) * TILE_PX;
          ctx.strokeStyle = ord === ORD_ATTACK_MOVE ? 'rgba(255,95,82,0.5)' : (ord === ORD_PATROL ? 'rgba(90,210,255,0.5)' : 'rgba(83,255,159,0.45)');
          ctx.beginPath(); ctx.moveTo(ux, uy); ctx.lineTo(ox, oy); ctx.stroke();
          let px = ox, py = oy;
          const base = si * 5;
          for (let q = 0; q < sim.uQLen[si]; q++) {
            const qx = (sim.uQX[base + q] / FP) * TILE_PX;
            const qy = (sim.uQY[base + q] / FP) * TILE_PX;
            const qOrd = sim.uQOrd[base + q];
            ctx.strokeStyle = qOrd === ORD_ATTACK_MOVE ? 'rgba(255,95,82,0.55)' : 'rgba(83,255,159,0.5)';
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(qx, qy); ctx.stroke();
            ctx.fillStyle = qOrd === ORD_ATTACK_MOVE ? '#ff5f52' : '#53ff9f';
            ctx.beginPath(); ctx.arc(qx, qy, 3, 0, Math.PI * 2); ctx.fill();
            px = qx; py = qy;
          }
        }
      }
    }

    // 7. Selection rings (fast pass before sprites)
    if (selUnits.size > 0) {
      ctx.strokeStyle = '#53ff9f';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (const uid of selUnits) {
        const si = sim.unitIdToIdx.get(uid);
        if (si === undefined || !sim.uAlive[si]) continue;
        const px = ((sim.uPrevX[si] + (sim.uX[si] - sim.uPrevX[si]) * alpha) / FP) * TILE_PX;
        const py = ((sim.uPrevY[si] + (sim.uY[si] - sim.uPrevY[si]) * alpha) / FP) * TILE_PX;
        const r = sim.uType[si] >= U_TANK ? 13 : 8.5;
        ctx.moveTo(px + r, py + 1);
        ctx.ellipse(px, py + 1, r, r * 0.72, 0, 0, Math.PI * 2);
      }
      ctx.stroke();
    }

    // 8. Units pass — ZERO save/rotate/restore! Pure axis-aligned drawImage from pre-rotated atlas!
    const atlas = this.atlases.unitAtlas;
    const fpToPx = TILE_PX / FP;
    const halfCell = SPR_CELL / 2;
    const uc = sim.uCount;
    const showHpAlwaysZoom = this.zoom >= 0.72;
    const hpDrawQueue = [];

    for (let i = 0; i < uc; i++) {
      if (!sim.uAlive[i]) continue;
      const team = sim.uTeam[i];
      if (viewTeam >= 0 && team !== viewTeam && !sim.isUnitVisibleTo(viewTeam, i)) continue;

      const xFP = sim.uPrevX[i] + (sim.uX[i] - sim.uPrevX[i]) * alpha;
      const yFP = sim.uPrevY[i] + (sim.uY[i] - sim.uPrevY[i]) * alpha;
      const px = xFP * fpToPx;
      const py = yFP * fpToPx;
      if (px < minWX || px > maxWX || py < minWY || py > maxWY) continue;

      const uType = sim.uType[i];
      // Quantize angle to 0..31 sprite index
      const aDir = ((sim.uAngle[i] + 4) >> 3) & (UNIT_DIRS - 1);
      const sx = aDir * SPR_CELL;
      const sy = (team * 7 + uType) * SPR_CELL;
      const scale = uType === U_TANK || uType === U_ARTILLERY ? 1.0 : (uType === U_VANGUARD ? 0.92 : 0.85);
      const drawSize = SPR_CELL * scale;
      const dHalf = drawSize * 0.5;
      ctx.drawImage(atlas, sx, sy, SPR_CELL, SPR_CELL, px - dHalf, py - dHalf, drawSize, drawSize);

      // Tank rotating turret second drawImage
      if (uType === U_TANK) {
        const tDir = ((sim.uTurretAngle[i] + 4) >> 3) & (UNIT_DIRS - 1);
        const tsx = tDir * SPR_CELL;
        const tsy = (team * 7 + 6) * SPR_CELL;
        ctx.drawImage(atlas, tsx, tsy, SPR_CELL, SPR_CELL, px - dHalf, py - dHalf, drawSize, drawSize);
      }

      // Worker cargo glow dot
      if (uType === U_WORKER && sim.uCargoAmt[i] > 0) {
        ctx.fillStyle = sim.uCargoType[i] === RES_GAS ? '#4dff9a' : '#6ce7ff';
        ctx.fillRect(px - 2.5, py - 2.5, 5, 5);
      }

      // Muzzle flash
      if (sim.uFlash[i] > 0) {
        const aRad = (sim.uTurretAngle[i] / 256) * Math.PI * 2;
        const distM = uType >= U_TANK ? 14 : (uType === U_RANGER ? 11 : 8);
        ctx.fillStyle = uType === U_RANGER ? '#8ef8ff' : '#fff099';
        ctx.beginPath();
        ctx.arc(px + Math.cos(aRad) * distM, py + Math.sin(aRad) * distM, uType >= U_TANK ? 4.5 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Queue damaged/selected HP bar
      const maxHp = UNIT_DEFS[uType].hp;
      if (showHpAlwaysZoom && (sim.uHp[i] < maxHp || selUnits.has(sim.uId[i]))) {
        hpDrawQueue.push(px, py, sim.uHp[i] / maxHp, uType >= U_TANK ? 20 : 12);
      }
    }

    // Batched HP bars (super fast fillRect pass)
    if (hpDrawQueue.length > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      for (let k = 0; k < hpDrawQueue.length; k += 4) {
        const x = hpDrawQueue[k], y = hpDrawQueue[k + 1], w = hpDrawQueue[k + 3];
        ctx.fillRect(x - w / 2, y - w * 0.55 - 5, w, 3);
      }
      for (let k = 0; k < hpDrawQueue.length; k += 4) {
        const x = hpDrawQueue[k], y = hpDrawQueue[k + 1], r = Math.max(0, hpDrawQueue[k + 2]), w = hpDrawQueue[k + 3];
        ctx.fillStyle = r > 0.55 ? '#22c55e' : (r > 0.25 ? '#eab308' : '#ef4444');
        ctx.fillRect(x - w / 2, y - w * 0.55 - 5, w * r, 3);
      }
    }

    // 9. Projectiles & Ballistic Artillery Arcs
    const pc = sim.pCount;
    for (let i = 0; i < pc; i++) {
      if (!sim.pActive[i]) continue;
      const pt = sim.pType[i];
      const px = (sim.pPrevX[i] + (sim.pX[i] - sim.pPrevX[i]) * alpha) * fpToPx;
      const py = (sim.pPrevY[i] + (sim.pY[i] - sim.pPrevY[i]) * alpha) * fpToPx;
      if (px < minWX || px > maxWX || py < minWY || py > maxWY) continue;
      if (viewTeam >= 0 && sim.pTeam[i] !== viewTeam) {
        const tx = Math.max(0, Math.min(MAP_W - 1, Math.floor(px / TILE_PX)));
        const ty = Math.max(0, Math.min(MAP_H - 1, Math.floor(py / TILE_PX)));
        if (sim.fog[viewTeam][ty * MAP_W + tx] !== FOG_VISIBLE) continue;
      }

      if (pt === PROJ_RAIL) {
        const sx = sim.pStartX[i] * fpToPx;
        const sy = sim.pStartY[i] * fpToPx;
        ctx.strokeStyle = sim.pTeam[i] === 0 ? '#6ef2ff' : '#ff9f43';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px + (sx - px) * 0.25, py + (sy - py) * 0.25);
        ctx.lineTo(px, py);
        ctx.stroke();
      } else if (pt === PROJ_MORTAR) {
        const t = Math.min(1, (sim.pProg[i] + alpha) / sim.pDur[i]);
        const arcH = Math.sin(t * Math.PI) * 58;
        // Ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath(); ctx.ellipse(px, py, 4, 2.5, 0, 0, Math.PI * 2); ctx.fill();
        // Elevated glowing mortar shell
        ctx.fillStyle = '#ffdf73';
        ctx.beginPath(); ctx.arc(px, py - arcH, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff5722';
        ctx.beginPath(); ctx.arc(px, py - arcH + 1.5, 2.5, 0, Math.PI * 2); ctx.fill();
      } else if (pt === PROJ_SHELL) {
        ctx.fillStyle = '#ffd166';
        ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fill();
      } else {
        // Bullet / Autocannon / Turret tracer
        const pvx = sim.pPrevX[i] * fpToPx;
        const pvy = sim.pPrevY[i] * fpToPx;
        ctx.strokeStyle = pt === PROJ_AUTO ? '#ffbe4a' : (sim.pTeam[i] === 0 ? '#c4f0ff' : '#ffd2a8');
        ctx.lineWidth = pt === PROJ_AUTO ? 1.8 : 1.3;
        ctx.beginPath(); ctx.moveTo(pvx, pvy); ctx.lineTo(px, py); ctx.stroke();
      }
    }

    // 10. Explosions, Shockwave Rings & Floating MISS Texts
    for (let i = 0; i < this.fxRings.length; i++) {
      const r = this.fxRings[i];
      const t = 1 - r.life / r.maxLife;
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2.5 * (1 - t * 0.6);
      ctx.beginPath();
      ctx.arc(r.x, r.y, 4 + r.r * t, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < this.fxParticles.length; i++) {
      const p = this.fxParticles[i];
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r);
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < this.fxPings.length; i++) {
      const pg = this.fxPings[i];
      const t = 1 - pg.life / pg.maxLife;
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = pg.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pg.x, pg.y, 6 + t * 24, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    if (this.fxTexts.length > 0) {
      ctx.font = 'bold 11px ui-monospace, Menlo, monospace';
      ctx.textAlign = 'center';
      for (let i = 0; i < this.fxTexts.length; i++) {
        const ft = this.fxTexts[i];
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.fillStyle = '#000';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;
    }

    // 11. Build placement ghost preview
    if (uiState.buildMode >= 0 && uiState.mouseWorldFP) {
      const bt = uiState.buildMode;
      const bd = BUILDING_DEFS[bt];
      let tx = Math.floor(uiState.mouseWorldFP.x / FP) - Math.floor(bd.w / 2);
      let ty = Math.floor(uiState.mouseWorldFP.y / FP) - Math.floor(bd.h / 2);
      // Snap refinery onto nearest gas geyser under cursor
      if (bd.onGeyser) {
        let bestD = 3.5;
        for (let r = 0; r < sim.rCount; r++) {
          if (!sim.rActive[r] || sim.rType[r] !== RES_GAS || sim.rHasRefinery[r]) continue;
          const d = Math.hypot(sim.rTx[r] + 1 - uiState.mouseWorldFP.x / FP, sim.rTy[r] + 1 - uiState.mouseWorldFP.y / FP);
          if (d < bestD) { bestD = d; tx = sim.rTx[r]; ty = sim.rTy[r]; }
        }
      }
      const valid = sim.canPlaceBuilding(0, bt, tx, ty) && sim.minerals[0] >= bd.minerals && sim.gas[0] >= bd.gas;
      const px = tx * TILE_PX;
      const py = ty * TILE_PX;
      ctx.globalAlpha = 0.65;
      ctx.drawImage(this.atlases.bldgCanvases[0][bt], px, py);
      ctx.globalAlpha = 1;
      ctx.fillStyle = valid ? 'rgba(34, 197, 94, 0.28)' : 'rgba(239, 68, 68, 0.35)';
      ctx.fillRect(px, py, bd.w * TILE_PX, bd.h * TILE_PX);
      ctx.strokeStyle = valid ? '#4ade80' : '#f87171';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, py, bd.w * TILE_PX, bd.h * TILE_PX);
      if (bd.range > 0) {
        ctx.strokeStyle = 'rgba(100, 220, 255, 0.45)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(px + (bd.w * TILE_PX) / 2, py + (bd.h * TILE_PX) / 2, (bd.range / FP) * TILE_PX, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 12. Fog of War smooth overlay
    if (viewTeam >= 0) {
      this._updateFogTexture(sim, viewTeam);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.fogCanvas, 0, 0, MAP_W * TILE_PX, MAP_H * TILE_PX);
    }

    ctx.restore();

    // 13. Drag selection box (screen space)
    if (uiState.dragBox) {
      const b = uiState.dragBox;
      ctx.fillStyle = 'rgba(83, 255, 159, 0.14)';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = '#53ff9f';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    }

    // 14. Render Minimap
    this.renderMinimap(sim, viewTeam, timeSec);
  }

  renderMinimap(sim, viewTeam, timeSec) {
    if (!this.miniTerrain) return;
    const mc = this.miniCtx;
    const mw = this.miniCanvas.width;
    const mh = this.miniCanvas.height;
    const sx = mw / MAP_W;
    const sy = mh / MAP_H;

    mc.drawImage(this.miniTerrain, 0, 0, mw, mh);

    // Resources
    for (let i = 0; i < sim.rCount; i++) {
      if (!sim.rActive[i]) continue;
      if (viewTeam >= 0 && sim.fog[viewTeam][sim.rTy[i] * MAP_W + sim.rTx[i]] === FOG_UNEXPLORED) continue;
      mc.fillStyle = sim.rType[i] === RES_GAS ? '#34d399' : '#38bdf8';
      mc.fillRect(sim.rTx[i] * sx, sim.rTy[i] * sy, Math.max(2, sx * (sim.rType[i] === RES_GAS ? 2 : 1.2)), Math.max(2, sy * (sim.rType[i] === RES_GAS ? 2 : 1.2)));
    }

    // Buildings
    for (let i = 0; i < sim.bCount; i++) {
      if (!sim.bAlive[i]) continue;
      const t = sim.bTeam[i];
      const d = BUILDING_DEFS[sim.bType[i]];
      if (viewTeam >= 0 && t !== viewTeam && !sim.isRectVisible(viewTeam, sim.bTx[i], sim.bTy[i], d.w, d.h)) continue;
      mc.fillStyle = t === 0 ? '#3b9eff' : '#ff5547';
      mc.fillRect(sim.bTx[i] * sx, sim.bTy[i] * sy, Math.max(3, d.w * sx), Math.max(3, d.h * sy));
    }
    if (viewTeam >= 0) {
      const gs = sim.ghostBuildings[viewTeam];
      for (let i = 0; i < gs.length; i++) {
        const g = gs[i];
        const d = BUILDING_DEFS[g.type];
        mc.fillStyle = g.team === 0 ? 'rgba(59,158,255,0.45)' : 'rgba(255,85,71,0.45)';
        mc.fillRect(g.tx * sx, g.ty * sy, Math.max(2, d.w * sx), Math.max(2, d.h * sy));
      }
    }

    // Units
    for (let i = 0; i < sim.uCount; i++) {
      if (!sim.uAlive[i]) continue;
      const t = sim.uTeam[i];
      if (viewTeam >= 0 && t !== viewTeam && !sim.isUnitVisibleTo(viewTeam, i)) continue;
      mc.fillStyle = t === 0 ? '#74c7ff' : '#ff7b70';
      const x = (sim.uX[i] / FP) * sx;
      const y = (sim.uY[i] / FP) * sy;
      mc.fillRect(x - 0.8, y - 0.8, 2.2, 2.2);
    }

    // Fog overlay on minimap
    if (viewTeam >= 0) {
      mc.drawImage(this.fogCanvas, 0, 0, mw, mh);
    }

    // Alert pulse rings on minimap
    for (let i = 0; i < sim.alerts.length; i++) {
      const a = sim.alerts[i];
      if (viewTeam >= 0 && a.team !== viewTeam) continue;
      const age = sim.tick - a.tick;
      if (age > 90) continue;
      const x = (a.x / FP) * sx;
      const y = (a.y / FP) * sy;
      const r = 3 + ((timeSec * 22 + age) % 14);
      mc.strokeStyle = '#ffdf4d';
      mc.lineWidth = 1.4;
      mc.beginPath(); mc.arc(x, y, r, 0, Math.PI * 2); mc.stroke();
    }

    // Camera viewport rectangle
    const halfW = (this.viewW / (2 * this.zoom)) / TILE_PX;
    const halfH = (this.viewH / (2 * this.zoom)) / TILE_PX;
    const cx = this.camX / TILE_PX;
    const cy = this.camY / TILE_PX;
    mc.strokeStyle = '#f8fafc';
    mc.lineWidth = 1.25;
    mc.strokeRect((cx - halfW) * sx, (cy - halfH) * sy, halfW * 2 * sx, halfH * 2 * sy);
  }
}
