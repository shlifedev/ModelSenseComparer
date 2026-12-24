// StarCraft-grade RTS input controller:
// Drag box, double-click same type, Ctrl+0-9 control groups, A-move, Patrol, Hold, Stop,
// Shift command queuing, Rally points, Build placement ghost, Minimap left/right clicks, Camera pan/zoom.

import {
  MAP_W, MAP_H, BLD_ID_OFFSET, RES_ID_OFFSET, FOG_VISIBLE,
  RES_FLUX, B_REFINERY,
  CMD_MOVE, CMD_ATTACK_MOVE, CMD_ATTACK_TARGET, CMD_PATROL, CMD_HOLD, CMD_STOP,
  CMD_HARVEST, CMD_BUILD, CMD_TRAIN, CMD_CANCEL_TRAIN, CMD_RALLY,
  UNIT_DEFS, BUILDING_DEFS,
} from '../sim/constants.js';
import { FP_ONE, TILE_PX, TILE_FP } from '../sim/fixed.js';

const INV_FP = 1 / FP_ONE;

export class InputController {
  constructor(app) {
    this.app = app;
    this.playerTeam = 0;

    this.selection = {
      units: new Set(),
      buildings: new Set(),
    };

    // Control groups 0..9
    this.groups = Array.from({ length: 10 }, () => ({ units: [], buildings: [] }));
    this.lastGroupKey = -1;
    this.lastGroupTime = 0;

    // Targeting / build mode
    this.mode = 'normal'; // 'normal' | 'attack_move' | 'patrol' | 'rally' | 'build'
    this.buildType = -1;
    this.hoverTileX = 0;
    this.hoverTileY = 0;

    // Drag state
    this.dragging = false;
    this.dragStartX = 0;
    this.dragStartY = 0;
    this.dragCurX = 0;
    this.dragCurY = 0;

    // Middle-mouse pan
    this.panning = false;
    this.panLastX = 0;
    this.panLastY = 0;

    // Minimap drag
    this.miniDragging = false;

    // Double-click detection
    this.lastClickTime = 0;
    this.lastClickUnit = -1;

    // Keyboard state
    this.keys = new Set();
    this.nexusCycleIdx = 0;

    this._bindEvents();
  }

  get stateForOverlay() {
    return {
      dragging: this.dragging,
      dragStartX: this.dragStartX,
      dragStartY: this.dragStartY,
      dragCurX: this.dragCurX,
      dragCurY: this.dragCurY,
      buildType: this.mode === 'build' ? this.buildType : -1,
      hoverTileX: this.hoverTileX,
      hoverTileY: this.hoverTileY,
      playerTeam: this.playerTeam,
    };
  }

  _bindEvents() {
    const canvas = this.app.overlayCanvas;
    const mini = this.app.minimapCanvas;

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    mini.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('mousedown', (e) => this._onCanvasMouseDown(e));
    window.addEventListener('mousemove', (e) => this._onWindowMouseMove(e));
    window.addEventListener('mouseup', (e) => this._onWindowMouseUp(e));
    canvas.addEventListener('wheel', (e) => this._onWheel(e), { passive: false });

    mini.addEventListener('mousedown', (e) => this._onMinimapMouseDown(e));

    window.addEventListener('keydown', (e) => this._onKeyDown(e));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.dragging = false;
      this.panning = false;
      this.miniDragging = false;
    });
  }

  screenToWorld(sx, sy) {
    const rect = this.app.overlayCanvas.getBoundingClientRect();
    const dpr = this.app.dpr;
    const px = (sx - rect.left) * dpr;
    const py = (sy - rect.top) * dpr;
    const cam = this.app.cam;
    const vw = this.app.overlayCanvas.width;
    const vh = this.app.overlayCanvas.height;
    return {
      x: (px - vw * 0.5) / cam.zoom + cam.x,
      y: (py - vh * 0.5) / cam.zoom + cam.y,
      px,
      py,
    };
  }

  _updateCursor() {
    const el = this.app.overlayCanvas;
    if (this.mode === 'attack_move') el.style.cursor = 'crosshair';
    else if (this.mode === 'patrol') el.style.cursor = 'cell';
    else if (this.mode === 'rally') el.style.cursor = 'pointer';
    else if (this.mode === 'build') el.style.cursor = 'copy';
    else el.style.cursor = 'default';
  }

  setMode(mode, buildType = -1) {
    this.mode = mode;
    this.buildType = mode === 'build' ? buildType : -1;
    this._updateCursor();
  }

  pruneDeadSelection() {
    const sim = this.app.sim;
    for (const u of this.selection.units) {
      if (!sim.uAlive[u]) this.selection.units.delete(u);
    }
    for (const b of this.selection.buildings) {
      if (!sim.bAlive[b]) this.selection.buildings.delete(b);
    }
  }

  hasSelectedWorker() {
    const sim = this.app.sim;
    for (const u of this.selection.units) {
      if (sim.uAlive[u] && sim.uTeam[u] === this.playerTeam && UNIT_DEFS[sim.uType[u]].isWorker) {
        return true;
      }
    }
    return false;
  }

  _ownedSelectedUnits() {
    const sim = this.app.sim;
    const out = [];
    for (const u of this.selection.units) {
      if (sim.uAlive[u] && sim.uTeam[u] === this.playerTeam) out.push(u);
    }
    return out;
  }

  _ownedSelectedBuildings() {
    const sim = this.app.sim;
    const out = [];
    for (const b of this.selection.buildings) {
      if (sim.bAlive[b] && sim.bTeam[b] === this.playerTeam) out.push(b);
    }
    return out;
  }

  _onCanvasMouseDown(e) {
    this.app.audio.unlock();
    const pos = this.screenToWorld(e.clientX, e.clientY);

    if (e.button === 1) {
      e.preventDefault();
      this.panning = true;
      this.panLastX = e.clientX;
      this.panLastY = e.clientY;
      this.app.autoCamEnabled = false;
      return;
    }

    // Right click: cancel special mode OR issue smart command
    if (e.button === 2) {
      if (this.mode !== 'normal') {
        this.setMode('normal');
        return;
      }
      if (!this.app.canControlPlayer()) return;
      this._issueSmartRightClick(pos.x, pos.y, e.shiftKey);
      return;
    }

    if (e.button !== 0) return;

    // Left click in special command mode
    if (this.mode !== 'normal') {
      if (!this.app.canControlPlayer()) {
        this.setMode('normal');
        return;
      }
      this._executeLeftModeClick(pos.x, pos.y, e.shiftKey);
      return;
    }

    // Start potential drag selection
    this.dragging = true;
    this.dragStartX = pos.px;
    this.dragStartY = pos.py;
    this.dragCurX = pos.px;
    this.dragCurY = pos.py;
  }

  _onWindowMouseMove(e) {
    const pos = this.screenToWorld(e.clientX, e.clientY);

    if (this.panning) {
      const dx = (e.clientX - this.panLastX) * this.app.dpr / this.app.cam.zoom;
      const dy = (e.clientY - this.panLastY) * this.app.dpr / this.app.cam.zoom;
      this.app.cam.x -= dx;
      this.app.cam.y -= dy;
      this.app.clampCamera();
      this.panLastX = e.clientX;
      this.panLastY = e.clientY;
      return;
    }

    if (this.miniDragging) {
      this._panCameraToMinimapClient(e.clientX, e.clientY);
      return;
    }

    if (this.dragging) {
      this.dragCurX = pos.px;
      this.dragCurY = pos.py;
    }

    if (this.mode === 'build' && this.buildType >= 0) {
      const def = BUILDING_DEFS[this.buildType];
      let tx = Math.floor(pos.x / TILE_PX - def.size * 0.5 + 0.5);
      let ty = Math.floor(pos.y / TILE_PX - def.size * 0.5 + 0.5);
      // Auto-snap Refinery to nearest Flux geyser within 4 tiles!
      if (this.buildType === B_REFINERY) {
        const sim = this.app.sim;
        let bestD = 5;
        for (let r = 0; r < sim.resourceCount; r++) {
          if (!sim.rAlive[r] || sim.rType[r] !== RES_FLUX || sim.rRefineryId[r] >= 0) continue;
          const d = Math.hypot(sim.rTileX[r] - (pos.x / TILE_PX), sim.rTileY[r] - (pos.y / TILE_PX));
          if (d < bestD) {
            bestD = d;
            tx = sim.rTileX[r] - 1;
            ty = sim.rTileY[r] - 1;
          }
        }
      }
      this.hoverTileX = Math.max(2, Math.min(MAP_W - def.size - 2, tx));
      this.hoverTileY = Math.max(2, Math.min(MAP_H - def.size - 2, ty));
    }
  }

  _onWindowMouseUp(e) {
    if (e.button === 1) {
      this.panning = false;
      return;
    }
    if (this.miniDragging) {
      this.miniDragging = false;
      return;
    }
    if (!this.dragging || e.button !== 0) return;

    this.dragging = false;
    const dx = Math.abs(this.dragCurX - this.dragStartX);
    const dy = Math.abs(this.dragCurY - this.dragStartY);

    if (dx < 6 && dy < 6) {
      const pos = this.screenToWorld(e.clientX, e.clientY);
      this._selectSingleAt(pos.x, pos.y, e.shiftKey, e.ctrlKey || e.metaKey);
    } else {
      this._selectInBox(this.dragStartX, this.dragStartY, this.dragCurX, this.dragCurY, e.shiftKey);
    }
  }

  _onWheel(e) {
    e.preventDefault();
    const before = this.screenToWorld(e.clientX, e.clientY);
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    this.app.cam.zoom = Math.max(0.36, Math.min(1.65, this.app.cam.zoom * factor));
    const after = this.screenToWorld(e.clientX, e.clientY);
    this.app.cam.x += before.x - after.x;
    this.app.cam.y += before.y - after.y;
    this.app.clampCamera();
  }

  _onMinimapMouseDown(e) {
    this.app.audio.unlock();
    const world = this._minimapClientToWorld(e.clientX, e.clientY);
    if (!world) return;

    if (e.button === 0 && (this.mode === 'attack_move' || this.mode === 'patrol' || this.mode === 'rally')) {
      if (this.app.canControlPlayer()) {
        this._executeLeftModeClick(world.x, world.y, e.shiftKey);
      }
      return;
    }

    if (e.button === 2) {
      if (this.app.canControlPlayer()) {
        this._issueSmartRightClick(world.x, world.y, e.shiftKey);
      }
      return;
    }

    if (e.button === 0) {
      this.miniDragging = true;
      this.app.autoCamEnabled = false;
      this.app.cam.x = world.x;
      this.app.cam.y = world.y;
      this.app.clampCamera();
    }
  }

  _minimapClientToWorld(clientX, clientY) {
    const rect = this.app.minimapCanvas.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    return {
      x: nx * MAP_W * TILE_PX,
      y: ny * MAP_H * TILE_PX,
    };
  }

  _panCameraToMinimapClient(clientX, clientY) {
    const w = this._minimapClientToWorld(clientX, clientY);
    if (!w) return;
    this.app.cam.x = w.x;
    this.app.cam.y = w.y;
    this.app.clampCamera();
  }

  _selectSingleAt(wx, wy, shift, ctrl) {
    const sim = this.app.sim;
    const hitU = this._pickUnitAt(wx, wy);

    if (hitU >= 0) {
      const now = performance.now();
      const isDoubleClick = (now - this.lastClickTime < 340 && this.lastClickUnit === hitU);
      this.lastClickTime = now;
      this.lastClickUnit = hitU;

      // Double-click or Ctrl+click on owned unit -> select all visible same-type owned units on screen!
      if ((isDoubleClick || ctrl) && sim.uTeam[hitU] === this.playerTeam) {
        const targetType = sim.uType[hitU];
        if (!shift) {
          this.selection.units.clear();
          this.selection.buildings.clear();
        }
        const cam = this.app.cam;
        const halfW = (this.app.overlayCanvas.width * 0.5) / cam.zoom;
        const halfH = (this.app.overlayCanvas.height * 0.5) / cam.zoom;
        for (let u = 0; u < sim.unitHighWater; u++) {
          if (!sim.uAlive[u] || sim.uTeam[u] !== this.playerTeam || sim.uType[u] !== targetType) continue;
          const ux = sim.uX[u] * INV_FP;
          const uy = sim.uY[u] * INV_FP;
          if (Math.abs(ux - cam.x) <= halfW && Math.abs(uy - cam.y) <= halfH) {
            this.selection.units.add(u);
          }
        }
        this.app.audio.playUI('click');
        return;
      }

      if (!shift) {
        this.selection.units.clear();
        this.selection.buildings.clear();
        this.selection.units.add(hitU);
      } else {
        this.selection.buildings.clear();
        if (this.selection.units.has(hitU)) this.selection.units.delete(hitU);
        else this.selection.units.add(hitU);
      }
      this.app.audio.playUI('click');
      return;
    }

    const hitB = this._pickBuildingAt(wx, wy);
    if (hitB >= 0) {
      if (!shift) {
        this.selection.units.clear();
        this.selection.buildings.clear();
        this.selection.buildings.add(hitB);
      } else {
        this.selection.units.clear();
        if (this.selection.buildings.has(hitB)) this.selection.buildings.delete(hitB);
        else this.selection.buildings.add(hitB);
      }
      this.app.audio.playUI('click');
      return;
    }

    if (!shift) {
      this.selection.units.clear();
      this.selection.buildings.clear();
    }
  }

  _selectInBox(sx0, sy0, sx1, sy1, shift) {
    const sim = this.app.sim;
    const cam = this.app.cam;
    const vw = this.app.overlayCanvas.width;
    const vh = this.app.overlayCanvas.height;

    const toWorld = (px, py) => ({
      x: (px - vw * 0.5) / cam.zoom + cam.x,
      y: (py - vh * 0.5) / cam.zoom + cam.y,
    });
    const a = toWorld(Math.min(sx0, sx1), Math.min(sy0, sy1));
    const b = toWorld(Math.max(sx0, sx1), Math.max(sy0, sy1));

    const foundUnits = [];
    for (let u = 0; u < sim.unitHighWater; u++) {
      if (!sim.uAlive[u] || sim.uTeam[u] !== this.playerTeam) continue;
      const ux = sim.uX[u] * INV_FP;
      const uy = sim.uY[u] * INV_FP;
      if (ux >= a.x && ux <= b.x && uy >= a.y && uy <= b.y) {
        foundUnits.push(u);
      }
    }

    if (foundUnits.length > 0) {
      if (!shift) {
        this.selection.units.clear();
        this.selection.buildings.clear();
      }
      for (let i = 0; i < foundUnits.length; i++) this.selection.units.add(foundUnits[i]);
      this.app.audio.playUI('click');
      return;
    }

    // Fall back to buildings if no units in box
    const foundB = [];
    for (let bi = 0; bi < sim.buildingHighWater; bi++) {
      if (!sim.bAlive[bi] || sim.bTeam[bi] !== this.playerTeam) continue;
      const bx = sim.bX[bi] * INV_FP;
      const by = sim.bY[bi] * INV_FP;
      if (bx >= a.x && bx <= b.x && by >= a.y && by <= b.y) foundB.push(bi);
    }
    if (foundB.length > 0) {
      if (!shift) {
        this.selection.units.clear();
        this.selection.buildings.clear();
      }
      for (let i = 0; i < foundB.length; i++) this.selection.buildings.add(foundB[i]);
      this.app.audio.playUI('click');
    }
  }

  _pickUnitAt(wx, wy) {
    const sim = this.app.sim;
    const vt = this.app.viewTeam;
    const fog = (vt >= 0 && sim.enableFog) ? sim.fog[vt] : null;
    let best = -1;
    let bestD = 22;
    for (let u = 0; u < sim.unitHighWater; u++) {
      if (!sim.uAlive[u]) continue;
      if (fog && sim.uTeam[u] !== vt) {
        const tx = Math.max(0, Math.min(MAP_W - 1, sim.uX[u] >> 13));
        const ty = Math.max(0, Math.min(MAP_H - 1, sim.uY[u] >> 13));
        if (fog[ty * MAP_W + tx] !== FOG_VISIBLE) continue;
      }
      const rad = Math.max(14, (UNIT_DEFS[sim.uType[u]].radius * INV_FP) * 1.45);
      const d = Math.hypot(sim.uX[u] * INV_FP - wx, sim.uY[u] * INV_FP - wy);
      if (d <= rad && d < bestD) {
        bestD = d;
        best = u;
      }
    }
    return best;
  }

  _pickBuildingAt(wx, wy) {
    const sim = this.app.sim;
    for (let b = 0; b < sim.buildingHighWater; b++) {
      if (!sim.bAlive[b]) continue;
      const half = BUILDING_DEFS[sim.bType[b]].size * TILE_PX * 0.5;
      const bx = sim.bX[b] * INV_FP;
      const by = sim.bY[b] * INV_FP;
      if (Math.abs(wx - bx) <= half && Math.abs(wy - by) <= half) return b;
    }
    return -1;
  }

  _pickResourceAt(wx, wy) {
    const sim = this.app.sim;
    for (let r = 0; r < sim.resourceCount; r++) {
      if (!sim.rAlive[r]) continue;
      const d = Math.hypot(sim.rX[r] * INV_FP - wx, sim.rY[r] * INV_FP - wy);
      if (d <= 24) return r;
    }
    return -1;
  }

  _issueSmartRightClick(wx, wy, shift) {
    const sim = this.app.sim;
    const units = this._ownedSelectedUnits();
    const buildings = this._ownedSelectedBuildings();

    if (buildings.length > 0 && units.length === 0) {
      // Set Rally Point on selected buildings!
      let target = -1;
      const res = this._pickResourceAt(wx, wy);
      if (res >= 0) target = RES_ID_OFFSET + res;
      else {
        const bHit = this._pickBuildingAt(wx, wy);
        if (bHit >= 0 && sim.bTeam[bHit] === this.playerTeam && sim.bType[bHit] === B_REFINERY) {
          target = BLD_ID_OFFSET + bHit;
        }
      }
      this.app.issuePlayerCommand({
        p: this.playerTeam,
        type: CMD_RALLY,
        b: buildings,
        x: Math.round(wx * FP_ONE),
        y: Math.round(wy * FP_ONE),
        target,
      });
      this.app.overlay.addPing(wx, wy, '#ffdf5e');
      this.app.audio.playUI('cmd');
      return;
    }

    if (units.length === 0) return;

    // 1. Right-click enemy unit -> Attack Target
    const hitU = this._pickUnitAt(wx, wy);
    if (hitU >= 0 && sim.uTeam[hitU] !== this.playerTeam) {
      this.app.issuePlayerCommand({
        p: this.playerTeam,
        type: CMD_ATTACK_TARGET,
        u: units,
        target: hitU,
        shift: shift ? 1 : 0,
      });
      this.app.overlay.addPing(sim.uX[hitU] * INV_FP, sim.uY[hitU] * INV_FP, '#ff4558');
      this.app.audio.playUI('cmd');
      return;
    }

    // 2. Right-click building -> Attack if enemy, Harvest if own Refinery (worker), Resume build if own unfinished!
    const hitB = this._pickBuildingAt(wx, wy);
    if (hitB >= 0) {
      if (sim.bTeam[hitB] !== this.playerTeam) {
        this.app.issuePlayerCommand({
          p: this.playerTeam,
          type: CMD_ATTACK_TARGET,
          u: units,
          target: BLD_ID_OFFSET + hitB,
          shift: shift ? 1 : 0,
        });
        this.app.overlay.addPing(sim.bX[hitB] * INV_FP, sim.bY[hitB] * INV_FP, '#ff4558');
        this.app.audio.playUI('cmd');
        return;
      }
      if (this.hasSelectedWorker()) {
        if (!sim.bBuilt[hitB]) {
          this.app.issuePlayerCommand({
            p: this.playerTeam,
            type: CMD_BUILD,
            u: units,
            bType: sim.bType[hitB],
            tx: sim.bTileX[hitB],
            ty: sim.bTileY[hitB],
            shift: shift ? 1 : 0,
          });
          this.app.overlay.addPing(sim.bX[hitB] * INV_FP, sim.bY[hitB] * INV_FP, '#ffd24c');
          this.app.audio.playUI('cmd');
          return;
        }
        if (sim.bType[hitB] === B_REFINERY) {
          this.app.issuePlayerCommand({
            p: this.playerTeam,
            type: CMD_HARVEST,
            u: units,
            target: BLD_ID_OFFSET + hitB,
            shift: shift ? 1 : 0,
          });
          this.app.overlay.addPing(sim.bX[hitB] * INV_FP, sim.bY[hitB] * INV_FP, '#4eff7b');
          this.app.audio.playUI('cmd');
          return;
        }
      }
    }

    // 3. Right-click resource crystal (with worker selected) -> Harvest
    if (this.hasSelectedWorker()) {
      const res = this._pickResourceAt(wx, wy);
      if (res >= 0) {
        this.app.issuePlayerCommand({
          p: this.playerTeam,
          type: CMD_HARVEST,
          u: units,
          target: RES_ID_OFFSET + res,
          shift: shift ? 1 : 0,
        });
        this.app.overlay.addPing(sim.rX[res] * INV_FP, sim.rY[res] * INV_FP, '#2ef2ff');
        this.app.audio.playUI('cmd');
        return;
      }
    }

    // 4. Default -> Move
    this.app.issuePlayerCommand({
      p: this.playerTeam,
      type: CMD_MOVE,
      u: units,
      x: Math.round(wx * FP_ONE),
      y: Math.round(wy * FP_ONE),
      shift: shift ? 1 : 0,
    });
    this.app.overlay.addPing(wx, wy, '#42ff96');
    this.app.audio.playUI('cmd');
  }

  _executeLeftModeClick(wx, wy, shift) {
    const units = this._ownedSelectedUnits();
    const buildings = this._ownedSelectedBuildings();

    if (this.mode === 'attack_move' && units.length > 0) {
      // If clicking directly on enemy, attack target; else attack-move ground!
      const hitU = this._pickUnitAt(wx, wy);
      if (hitU >= 0 && this.app.sim.uTeam[hitU] !== this.playerTeam) {
        this.app.issuePlayerCommand({ p: this.playerTeam, type: CMD_ATTACK_TARGET, u: units, target: hitU, shift: shift ? 1 : 0 });
      } else {
        this.app.issuePlayerCommand({
          p: this.playerTeam, type: CMD_ATTACK_MOVE, u: units,
          x: Math.round(wx * FP_ONE), y: Math.round(wy * FP_ONE), shift: shift ? 1 : 0,
        });
      }
      this.app.overlay.addPing(wx, wy, '#ff4558');
      this.app.audio.playUI('cmd');
      if (!shift) this.setMode('normal');
      return;
    }

    if (this.mode === 'patrol' && units.length > 0) {
      this.app.issuePlayerCommand({
        p: this.playerTeam, type: CMD_PATROL, u: units,
        x: Math.round(wx * FP_ONE), y: Math.round(wy * FP_ONE), shift: shift ? 1 : 0,
      });
      this.app.overlay.addPing(wx, wy, '#52c8ff');
      this.app.audio.playUI('cmd');
      if (!shift) this.setMode('normal');
      return;
    }

    if (this.mode === 'rally' && buildings.length > 0) {
      let target = -1;
      const res = this._pickResourceAt(wx, wy);
      if (res >= 0) target = RES_ID_OFFSET + res;
      this.app.issuePlayerCommand({
        p: this.playerTeam, type: CMD_RALLY, b: buildings,
        x: Math.round(wx * FP_ONE), y: Math.round(wy * FP_ONE), target,
      });
      this.app.overlay.addPing(wx, wy, '#ffdf5e');
      this.app.audio.playUI('cmd');
      this.setMode('normal');
      return;
    }

    if (this.mode === 'build' && this.buildType >= 0 && units.length > 0) {
      const tx = this.hoverTileX;
      const ty = this.hoverTileY;
      if (this.app.sim.canPlaceBuilding(this.playerTeam, this.buildType, tx, ty)) {
        this.app.issuePlayerCommand({
          p: this.playerTeam,
          type: CMD_BUILD,
          u: units,
          bType: this.buildType,
          tx,
          ty,
          shift: shift ? 1 : 0,
        });
        const def = BUILDING_DEFS[this.buildType];
        this.app.overlay.addPing((tx + def.size * 0.5) * TILE_PX, (ty + def.size * 0.5) * TILE_PX, '#ffd24c');
        this.app.audio.playUI('cmd');
        if (!shift) this.setMode('normal');
      } else {
        this.app.audio.playUI('alert');
      }
      return;
    }

    this.setMode('normal');
  }

  triggerUnitCommand(cmdName) {
    if (!this.app.canControlPlayer()) return;
    const units = this._ownedSelectedUnits();
    if (cmdName === 'attack_move') {
      if (units.length > 0) this.setMode('attack_move');
    } else if (cmdName === 'patrol') {
      if (units.length > 0) this.setMode('patrol');
    } else if (cmdName === 'hold') {
      if (units.length > 0) {
        this.app.issuePlayerCommand({ p: this.playerTeam, type: CMD_HOLD, u: units, shift: 0 });
        this.app.audio.playUI('cmd');
      }
    } else if (cmdName === 'stop') {
      if (units.length > 0) {
        this.app.issuePlayerCommand({ p: this.playerTeam, type: CMD_STOP, u: units, shift: 0 });
        this.app.audio.playUI('cmd');
      }
    } else if (cmdName === 'rally') {
      if (this._ownedSelectedBuildings().length > 0) this.setMode('rally');
    }
  }

  triggerTrain(uType) {
    if (!this.app.canControlPlayer()) return;
    const buildings = this._ownedSelectedBuildings();
    if (buildings.length === 0) return;
    this.app.issuePlayerCommand({ p: this.playerTeam, type: CMD_TRAIN, b: buildings, uType });
    this.app.audio.playUI('click');
  }

  triggerCancelTrain(bId, slot) {
    if (!this.app.canControlPlayer()) return;
    this.app.issuePlayerCommand({ p: this.playerTeam, type: CMD_CANCEL_TRAIN, bId, slot });
    this.app.audio.playUI('click');
  }

  triggerBuild(bType) {
    if (!this.app.canControlPlayer()) return;
    if (!this.hasSelectedWorker()) return;
    this.setMode('build', bType);
  }

  handleControlGroup(digit, ctrl, shift) {
    const sim = this.app.sim;
    const grp = this.groups[digit];
    if (ctrl) {
      grp.units = this._ownedSelectedUnits();
      grp.buildings = this._ownedSelectedBuildings();
      this.app.audio.playUI('click');
      return;
    }
    if (shift) {
      const uSet = new Set(grp.units);
      const bSet = new Set(grp.buildings);
      for (const u of this._ownedSelectedUnits()) uSet.add(u);
      for (const b of this._ownedSelectedBuildings()) bSet.add(b);
      grp.units = Array.from(uSet);
      grp.buildings = Array.from(bSet);
      this.app.audio.playUI('click');
      return;
    }

    // Recall group (prune dead)
    grp.units = grp.units.filter((u) => sim.uAlive[u] && sim.uTeam[u] === this.playerTeam);
    grp.buildings = grp.buildings.filter((b) => sim.bAlive[b] && sim.bTeam[b] === this.playerTeam);
    if (grp.units.length === 0 && grp.buildings.length === 0) return;

    this.selection.units = new Set(grp.units);
    this.selection.buildings = new Set(grp.buildings);

    const now = performance.now();
    if (this.lastGroupKey === digit && now - this.lastGroupTime < 360) {
      // Double-tap -> center camera on group centroid!
      let sx = 0, sy = 0, cnt = 0;
      for (const u of grp.units) { sx += sim.uX[u] * INV_FP; sy += sim.uY[u] * INV_FP; cnt++; }
      for (const b of grp.buildings) { sx += sim.bX[b] * INV_FP; sy += sim.bY[b] * INV_FP; cnt++; }
      if (cnt > 0) {
        this.app.autoCamEnabled = false;
        this.app.cam.x = sx / cnt;
        this.app.cam.y = sy / cnt;
        this.app.clampCamera();
      }
    }
    this.lastGroupKey = digit;
    this.lastGroupTime = now;
    this.app.audio.playUI('click');
  }

  _onKeyDown(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    this.app.audio.unlock();
    this.keys.add(e.code);

    // Control groups 0..9 (Ctrl+digit, Shift+digit, or bare digit)
    if (e.code.startsWith('Digit') && e.code.length === 6) {
      const digit = parseInt(e.code[5], 10);
      if (e.ctrlKey || e.metaKey || e.shiftKey) {
        e.preventDefault();
      }
      this.handleControlGroup(digit, e.ctrlKey || e.metaKey, e.shiftKey);
      return;
    }

    if (e.code === 'Escape') {
      if (this.mode !== 'normal') this.setMode('normal');
      else { this.selection.units.clear(); this.selection.buildings.clear(); }
      return;
    }

    if (e.code === 'Space') {
      e.preventDefault();
      const sim = this.app.sim;
      if (sim.lastAlertTick[this.playerTeam] > 0) {
        this.app.autoCamEnabled = false;
        this.app.cam.x = sim.lastAlertX[this.playerTeam] * INV_FP;
        this.app.cam.y = sim.lastAlertY[this.playerTeam] * INV_FP;
        this.app.clampCamera();
      } else {
        this._jumpToNextNexus();
      }
      return;
    }

    if (e.code === 'Home' || e.code === 'Backspace') {
      this._jumpToNextNexus();
      return;
    }

    if (!this.app.canControlPlayer()) return;

    const key = e.key.toUpperCase();
    const units = this._ownedSelectedUnits();
    const buildings = this._ownedSelectedBuildings();

    // Unit hotkeys
    if (units.length > 0) {
      if (key === 'A') { this.triggerUnitCommand('attack_move'); return; }
      if (key === 'P') { this.triggerUnitCommand('patrol'); return; }
      if (key === 'H') { this.triggerUnitCommand('hold'); return; }
      if (key === 'S' && !this.keys.has('ControlLeft')) {
        // Note: S is also camera pan down when nothing selected, or Stop when units selected!
        // Use Arrow keys for pan anytime, and only Stop on S when units selected (Wait: keep WASD panning only when no command conflict, OR let Arrow keys + middle-drag + minimap pan while S = Stop and A = Attack-Move like real StarCraft!).
        this.triggerUnitCommand('stop');
        return;
      }
      // Worker build hotkeys
      if (this.hasSelectedWorker()) {
        for (let bt = 0; bt < BUILDING_DEFS.length; bt++) {
          if (BUILDING_DEFS[bt].hotkey === key) {
            this.triggerBuild(bt);
            return;
          }
        }
      }
    }

    // Building training / rally hotkeys
    if (buildings.length > 0 && units.length === 0) {
      if (key === 'Y') { this.triggerUnitCommand('rally'); return; }
      const bType = this.app.sim.bType[buildings[0]];
      const canTrain = BUILDING_DEFS[bType].canTrain;
      for (let i = 0; i < canTrain.length; i++) {
        const ut = canTrain[i];
        if (UNIT_DEFS[ut].hotkey === key) {
          this.triggerTrain(ut);
          return;
        }
      }
    }
  }

  _jumpToNextNexus() {
    const sim = this.app.sim;
    const nexuses = [];
    for (let b = 0; b < sim.buildingHighWater; b++) {
      if (sim.bAlive[b] && sim.bTeam[b] === this.playerTeam && sim.bType[b] === 0) nexuses.push(b);
    }
    if (nexuses.length === 0) return;
    const b = nexuses[this.nexusCycleIdx % nexuses.length];
    this.nexusCycleIdx++;
    this.app.autoCamEnabled = false;
    this.app.cam.x = sim.bX[b] * INV_FP;
    this.app.cam.y = sim.bY[b] * INV_FP;
    this.app.clampCamera();
  }

  stepCamera(dt) {
    const spd = (900 / this.app.cam.zoom) * dt;
    let dx = 0, dy = 0;
    if (this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('ArrowRight')) dx += 1;
    if (this.keys.has('ArrowUp')) dy -= 1;
    if (this.keys.has('ArrowDown')) dy += 1;

    // Also allow WASD panning when no units are selected (so A/S never conflict with Attack-Move / Stop!)
    if (this.selection.units.size === 0 && this.selection.buildings.size === 0) {
      if (this.keys.has('KeyA')) dx -= 1;
      if (this.keys.has('KeyD')) dx += 1;
      if (this.keys.has('KeyW')) dy -= 1;
      if (this.keys.has('KeyS')) dy += 1;
    }

    if (dx !== 0 || dy !== 0) {
      this.app.autoCamEnabled = false;
      this.app.cam.x += dx * spd;
      this.app.cam.y += dy * spd;
      this.app.clampCamera();
    }
  }
}
