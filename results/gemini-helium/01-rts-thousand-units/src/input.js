// StarCraft-level input handler: box select, double-click same type, Ctrl+0..9 groups,
// smart right-click, A-move, Patrol, Hold, Stop, Shift queue, Rally, Build ghost, Minimap cmds.
import { FP } from './sim/fp.js';
import {
  MAP_W, MAP_H, WORLD_W, WORLD_H,
  UNIT_DEFS, BUILDING_DEFS,
  U_WORKER, U_RIFLE, U_RANGER, U_VANGUARD, U_TANK, U_ARTILLERY,
  B_CC, B_DEPOT, B_REFINERY, B_BARRACKS, B_FACTORY, B_TURRET,
  RES_GAS,
  CMD_MOVE, CMD_ATTACK_MOVE, CMD_ATTACK_UNIT, CMD_ATTACK_BLDG, CMD_PATROL,
  CMD_HOLD, CMD_STOP, CMD_HARVEST, CMD_BUILD, CMD_REPAIR, CMD_TRAIN,
  CMD_RALLY,
} from './sim/defs.js';
import { TILE_PX } from './sprites.js';

export class InputController {
  constructor(canvas, minimapCanvas, renderer, getContext) {
    this.canvas = canvas;
    this.mini = minimapCanvas;
    this.renderer = renderer;
    this.getContext = getContext; // returns { sim, issuePlayerCmd, mode, audio, onStateChange }

    this.selectedUnits = new Set();
    this.selectedBldgs = new Set();
    this.controlGroups = Array.from({ length: 10 }, () => ({ units: [], bldgs: [] }));
    this.activeSubType = -1; // -1 all

    this.commandMode = null; // null | 'attack' | 'move' | 'patrol'
    this.buildMode = -1;     // -1 | B_*
    this.dragStart = null;
    this.dragBox = null;
    this.panning = false;
    this.panLast = null;
    this.miniDragging = false;
    this.mouseScreen = { x: 0, y: 0 };
    this.mouseWorldFP = null;
    this.mouseInside = false;

    this.keys = new Set();
    this.lastClickTime = 0;
    this.lastClickUnitId = -1;
    this.lastGroupTap = { num: -1, time: 0 };

    this._bind();
  }

  clearSelection() {
    this.selectedUnits.clear();
    this.selectedBldgs.clear();
    this.commandMode = null;
    this.buildMode = -1;
    this.activeSubType = -1;
  }

  pruneDead(sim) {
    for (const id of this.selectedUnits) {
      const idx = sim.unitIdToIdx.get(id);
      if (idx === undefined || !sim.uAlive[idx]) this.selectedUnits.delete(id);
    }
    for (const id of this.selectedBldgs) {
      const idx = sim.bldgIdToIdx.get(id);
      if (idx === undefined || !sim.bAlive[idx]) this.selectedBldgs.delete(id);
    }
  }

  getUiState() {
    return {
      selectedUnits: this.selectedUnits,
      selectedBldgs: this.selectedBldgs,
      dragBox: this.dragBox,
      buildMode: this.buildMode,
      commandMode: this.commandMode,
      mouseWorldFP: this.mouseWorldFP,
    };
  }

  _bind() {
    this.canvas.addEventListener('contextmenu', e => e.preventDefault());
    this.mini.addEventListener('contextmenu', e => e.preventDefault());

    this.canvas.addEventListener('mousedown', e => this._onMouseDown(e));
    window.addEventListener('mousemove', e => this._onMouseMove(e));
    window.addEventListener('mouseup', e => this._onMouseUp(e));
    this.canvas.addEventListener('mouseenter', () => { this.mouseInside = true; });
    this.canvas.addEventListener('mouseleave', () => { this.mouseInside = false; });
    this.canvas.addEventListener('wheel', e => this._onWheel(e), { passive: false });

    this.mini.addEventListener('mousedown', e => this._onMiniMouseDown(e));
    window.addEventListener('keydown', e => this._onKeyDown(e));
    window.addEventListener('keyup', e => { this.keys.delete(e.code); });
  }

  _canvasPos(e) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  _miniPosToFP(e) {
    const r = this.mini.getBoundingClientRect();
    const u = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const v = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    return { x: Math.round(u * WORLD_W), y: Math.round(v * WORLD_H) };
  }

  _isInteractivePlay() {
    const ctx = this.getContext();
    return ctx && ctx.mode === 'play' && ctx.sim && ctx.sim.winner === -1;
  }

  _onMouseDown(e) {
    const ctx = this.getContext();
    if (!ctx || !ctx.sim) return;
    if (ctx.audio) ctx.audio.unlock();
    const pos = this._canvasPos(e);
    this.mouseScreen = pos;
    this.mouseWorldFP = this.renderer.screenToWorldFP(pos.x, pos.y);

    // Middle mouse camera pan works in ALL live modes (play, demo, stress, replay)
    if (e.button === 1) {
      e.preventDefault();
      this.panning = true;
      this.panLast = pos;
      return;
    }

    if (!this._isInteractivePlay()) return;

    if (e.button === 2) {
      // Cancel targeting/build mode first, otherwise smart right-click order
      if (this.commandMode || this.buildMode >= 0) {
        this.commandMode = null;
        this.buildMode = -1;
        ctx.onStateChange();
        return;
      }
      this._issueSmartOrder(this.mouseWorldFP.x, this.mouseWorldFP.y, e.shiftKey);
      return;
    }

    if (e.button === 0) {
      if (this.buildMode >= 0) {
        this._tryPlaceBuilding(this.mouseWorldFP.x, this.mouseWorldFP.y, e.shiftKey);
        return;
      }
      if (this.commandMode) {
        this._executeTargetedCommand(this.mouseWorldFP.x, this.mouseWorldFP.y, e.shiftKey);
        return;
      }
      this.dragStart = pos;
      this.dragBox = { x: pos.x, y: pos.y, w: 0, h: 0 };
    }
  }

  _onMouseMove(e) {
    const pos = this._canvasPos(e);
    this.mouseScreen = pos;
    if (this.panning && this.panLast) {
      const dx = (pos.x - this.panLast.x) / this.renderer.zoom;
      const dy = (pos.y - this.panLast.y) / this.renderer.zoom;
      this.renderer.camX -= dx;
      this.renderer.camY -= dy;
      this.panLast = pos;
      const ctx = this.getContext();
      if (ctx && ctx.onCameraManual) ctx.onCameraManual();
      return;
    }
    if (this.miniDragging) {
      const fp = this._miniPosToFP(e);
      this.renderer.camX = (fp.x / FP) * TILE_PX;
      this.renderer.camY = (fp.y / FP) * TILE_PX;
      const ctx = this.getContext();
      if (ctx && ctx.onCameraManual) ctx.onCameraManual();
      return;
    }
    this.mouseWorldFP = this.renderer.screenToWorldFP(pos.x, pos.y);
    if (this.dragStart) {
      this.dragBox = {
        x: Math.min(this.dragStart.x, pos.x),
        y: Math.min(this.dragStart.y, pos.y),
        w: Math.abs(pos.x - this.dragStart.x),
        h: Math.abs(pos.y - this.dragStart.y),
      };
    }
  }

  _onMouseUp(e) {
    if (e.button === 1) { this.panning = false; this.panLast = null; return; }
    if (this.miniDragging) { this.miniDragging = false; return; }
    if (e.button === 0 && this.dragStart) {
      const box = this.dragBox;
      this.dragStart = null;
      this.dragBox = null;
      if (!this._isInteractivePlay()) return;
      if (box.w < 6 && box.h < 6) {
        this._singleClickSelect(this.mouseScreen.x, this.mouseScreen.y, e.shiftKey, e.ctrlKey || e.metaKey);
      } else {
        this._boxSelect(box, e.shiftKey);
      }
      this.getContext().onStateChange();
    }
  }

  _onWheel(e) {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    this.renderer.zoom = Math.max(0.45, Math.min(2.2, this.renderer.zoom * factor));
  }

  _onMiniMouseDown(e) {
    const ctx = this.getContext();
    if (!ctx || !ctx.sim) return;
    if (ctx.audio) ctx.audio.unlock();
    const fp = this._miniPosToFP(e);
    if (e.button === 0) {
      if (this._isInteractivePlay() && this.commandMode) {
        this._executeTargetedCommand(fp.x, fp.y, e.shiftKey);
        return;
      }
      this.miniDragging = true;
      this.renderer.camX = (fp.x / FP) * TILE_PX;
      this.renderer.camY = (fp.y / FP) * TILE_PX;
      if (ctx.onCameraManual) ctx.onCameraManual();
    } else if (e.button === 2 && this._isInteractivePlay()) {
      if (this.selectedBldgs.size > 0 && this.selectedUnits.size === 0) {
        ctx.issuePlayerCmd({ type: CMD_RALLY, bldgIds: Array.from(this.selectedBldgs), x: fp.x, y: fp.y });
        this.renderer.addPing(fp.x, fp.y, '#53ff9f');
        if (ctx.audio) ctx.audio.playOrder(false);
      } else if (this.selectedUnits.size > 0) {
        ctx.issuePlayerCmd({ type: CMD_MOVE, unitIds: Array.from(this.selectedUnits), x: fp.x, y: fp.y, queue: e.shiftKey });
        this.renderer.addPing(fp.x, fp.y, '#53ff9f');
        if (ctx.audio) ctx.audio.playOrder(false);
      }
    }
  }

  _findUnitAt(sim, wxFP, wyFP, teamFilter) {
    let best = -1;
    let bestD = 820;
    for (let i = 0; i < sim.uCount; i++) {
      if (!sim.uAlive[i]) continue;
      if (teamFilter >= 0 && sim.uTeam[i] !== teamFilter) continue;
      if (teamFilter < 0 && sim.uTeam[i] !== 0 && !sim.isUnitVisibleTo(0, i)) continue;
      const d = Math.hypot(sim.uX[i] - wxFP, sim.uY[i] - wyFP);
      const hitR = UNIT_DEFS[sim.uType[i]].radius + 320;
      if (d <= hitR && d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  _findBldgAt(sim, wxFP, wyFP, teamFilter) {
    const tx = wxFP / FP;
    const ty = wyFP / FP;
    for (let i = 0; i < sim.bCount; i++) {
      if (!sim.bAlive[i]) continue;
      if (teamFilter >= 0 && sim.bTeam[i] !== teamFilter) continue;
      const d = BUILDING_DEFS[sim.bType[i]];
      if (teamFilter < 0 && sim.bTeam[i] !== 0 && !sim.isRectVisible(0, sim.bTx[i], sim.bTy[i], d.w, d.h)) continue;
      if (tx >= sim.bTx[i] && tx <= sim.bTx[i] + d.w && ty >= sim.bTy[i] && ty <= sim.bTy[i] + d.h) return i;
    }
    return -1;
  }

  _findResourceAt(sim, wxFP, wyFP) {
    const tx = wxFP / FP;
    const ty = wyFP / FP;
    for (let i = 0; i < sim.rCount; i++) {
      if (!sim.rActive[i]) continue;
      const sz = sim.rType[i] === RES_GAS ? 2 : 1;
      if (tx >= sim.rTx[i] - 0.35 && tx <= sim.rTx[i] + sz + 0.35 && ty >= sim.rTy[i] - 0.35 && ty <= sim.rTy[i] + sz + 0.35) {
        return i;
      }
    }
    return -1;
  }

  _singleClickSelect(sx, sy, shift, ctrl) {
    const ctx = this.getContext();
    const sim = ctx.sim;
    const fp = this.renderer.screenToWorldFP(sx, sy);
    const ui = this._findUnitAt(sim, fp.x, fp.y, 0);

    if (ui >= 0) {
      const uId = sim.uId[ui];
      const uType = sim.uType[ui];
      const now = performance.now();
      const isDouble = ctrl || (this.lastClickUnitId === uId && now - this.lastClickTime < 360);
      this.lastClickUnitId = uId;
      this.lastClickTime = now;

      if (!shift) {
        this.selectedUnits.clear();
        this.selectedBldgs.clear();
      }
      if (isDouble) {
        // Select all own units of the SAME type visible on screen!
        for (let i = 0; i < sim.uCount; i++) {
          if (!sim.uAlive[i] || sim.uTeam[i] !== 0 || sim.uType[i] !== uType) continue;
          const sp = this.renderer.worldFPToScreen(sim.uX[i], sim.uY[i]);
          if (sp.x >= 0 && sp.x <= this.renderer.viewW && sp.y >= 0 && sp.y <= this.renderer.viewH) {
            this.selectedUnits.add(sim.uId[i]);
          }
        }
      } else if (shift && this.selectedUnits.has(uId)) {
        this.selectedUnits.delete(uId);
      } else {
        this.selectedUnits.add(uId);
      }
      this.activeSubType = -1;
      if (ctx.audio) ctx.audio.playSelect();
      return;
    }

    const bi = this._findBldgAt(sim, fp.x, fp.y, 0);
    if (bi >= 0) {
      const bId = sim.bId[bi];
      const bType = sim.bType[bi];
      const now = performance.now();
      const isDouble = ctrl || (this.lastClickUnitId === (100000 + bId) && now - this.lastClickTime < 360);
      this.lastClickUnitId = 100000 + bId;
      this.lastClickTime = now;
      if (!shift) {
        this.selectedUnits.clear();
        this.selectedBldgs.clear();
      }
      if (isDouble) {
        for (let i = 0; i < sim.bCount; i++) {
          if (sim.bAlive[i] && sim.bTeam[i] === 0 && sim.bType[i] === bType) {
            this.selectedBldgs.add(sim.bId[i]);
          }
        }
      } else {
        this.selectedBldgs.add(bId);
      }
      if (ctx.audio) ctx.audio.playSelect();
      return;
    }

    if (!shift) {
      this.selectedUnits.clear();
      this.selectedBldgs.clear();
    }
  }

  _boxSelect(box, shift) {
    const ctx = this.getContext();
    const sim = ctx.sim;
    const combat = [];
    const workers = [];
    const bldgs = [];

    for (let i = 0; i < sim.uCount; i++) {
      if (!sim.uAlive[i] || sim.uTeam[i] !== 0) continue;
      const sp = this.renderer.worldFPToScreen(sim.uX[i], sim.uY[i]);
      if (sp.x >= box.x && sp.x <= box.x + box.w && sp.y >= box.y && sp.y <= box.y + box.h) {
        if (UNIT_DEFS[sim.uType[i]].isWorker) workers.push(sim.uId[i]);
        else combat.push(sim.uId[i]);
      }
    }
    if (combat.length === 0 && workers.length === 0) {
      for (let i = 0; i < sim.bCount; i++) {
        if (!sim.bAlive[i] || sim.bTeam[i] !== 0) continue;
        const d = BUILDING_DEFS[sim.bType[i]];
        const cx = (sim.bTx[i] + d.w / 2) * FP;
        const cy = (sim.bTy[i] + d.h / 2) * FP;
        const sp = this.renderer.worldFPToScreen(cx, cy);
        if (sp.x >= box.x && sp.x <= box.x + box.w && sp.y >= box.y && sp.y <= box.y + box.h) {
          bldgs.push(sim.bId[i]);
        }
      }
    }

    if (!shift) {
      this.selectedUnits.clear();
      this.selectedBldgs.clear();
    }
    // StarCraft-style priority: combat units override workers in box unless Shift-adding
    const pick = combat.length > 0 && !shift ? combat : (combat.length > 0 ? combat.concat(workers) : workers);
    if (pick.length > 0) {
      for (const id of pick) this.selectedUnits.add(id);
      this.selectedBldgs.clear();
      this.activeSubType = -1;
      if (ctx.audio) ctx.audio.playSelect();
    } else if (bldgs.length > 0 && this.selectedUnits.size === 0) {
      for (const id of bldgs) this.selectedBldgs.add(id);
      if (ctx.audio) ctx.audio.playSelect();
    }
  }

  _issueSmartOrder(wxFP, wyFP, queue) {
    const ctx = this.getContext();
    const sim = ctx.sim;
    this.pruneDead(sim);

    // Building rally point!
    if (this.selectedBldgs.size > 0 && this.selectedUnits.size === 0) {
      const resIdx = this._findResourceAt(sim, wxFP, wyFP);
      ctx.issuePlayerCmd({
        type: CMD_RALLY,
        bldgIds: Array.from(this.selectedBldgs),
        x: wxFP, y: wyFP,
        resIdx: resIdx >= 0 ? resIdx : -1,
      });
      this.renderer.addPing(wxFP, wyFP, resIdx >= 0 ? '#38e0ff' : '#53ff9f');
      if (ctx.audio) ctx.audio.playOrder(false);
      return;
    }

    if (this.selectedUnits.size === 0) return;
    const ids = Array.from(this.selectedUnits);

    // Check enemy unit
    const eu = this._findUnitAt(sim, wxFP, wyFP, 1);
    if (eu >= 0) {
      ctx.issuePlayerCmd({ type: CMD_ATTACK_UNIT, unitIds: ids, targetId: sim.uId[eu], queue });
      this.renderer.addPing(sim.uX[eu], sim.uY[eu], '#ff5f52');
      if (ctx.audio) ctx.audio.playOrder(true);
      return;
    }

    // Check enemy building
    const eb = this._findBldgAt(sim, wxFP, wyFP, 1);
    if (eb >= 0) {
      ctx.issuePlayerCmd({ type: CMD_ATTACK_BLDG, unitIds: ids, targetId: sim.bId[eb], queue });
      this.renderer.addPing(wxFP, wyFP, '#ff5f52');
      if (ctx.audio) ctx.audio.playOrder(true);
      return;
    }

    // Check resource patch (workers harvest)
    const rIdx = this._findResourceAt(sim, wxFP, wyFP);
    if (rIdx >= 0 && ids.some(id => {
      const si = sim.unitIdToIdx.get(id);
      return si !== undefined && UNIT_DEFS[sim.uType[si]].isWorker;
    })) {
      ctx.issuePlayerCmd({ type: CMD_HARVEST, unitIds: ids, resIdx: rIdx, queue });
      this.renderer.addPing(wxFP, wyFP, '#38e0ff');
      if (ctx.audio) ctx.audio.playOrder(false);
      return;
    }

    // Check friendly damaged building/unit for repair
    const fb = this._findBldgAt(sim, wxFP, wyFP, 0);
    if (fb >= 0 && sim.bHp[fb] < BUILDING_DEFS[sim.bType[fb]].hp) {
      ctx.issuePlayerCmd({ type: CMD_REPAIR, unitIds: ids, targetId: sim.bId[fb], isBldg: 1, queue });
      this.renderer.addPing(wxFP, wyFP, '#facc15');
      if (ctx.audio) ctx.audio.playOrder(false);
      return;
    }

    // Ground move
    ctx.issuePlayerCmd({ type: CMD_MOVE, unitIds: ids, x: wxFP, y: wyFP, queue });
    this.renderer.addPing(wxFP, wyFP, '#53ff9f');
    if (ctx.audio) ctx.audio.playOrder(false);
  }

  _executeTargetedCommand(wxFP, wyFP, queue) {
    const ctx = this.getContext();
    const sim = ctx.sim;
    const ids = Array.from(this.selectedUnits);
    if (ids.length === 0) { this.commandMode = null; return; }

    if (this.commandMode === 'attack') {
      const eu = this._findUnitAt(sim, wxFP, wyFP, 1);
      const eb = eu < 0 ? this._findBldgAt(sim, wxFP, wyFP, 1) : -1;
      if (eu >= 0) ctx.issuePlayerCmd({ type: CMD_ATTACK_UNIT, unitIds: ids, targetId: sim.uId[eu], queue });
      else if (eb >= 0) ctx.issuePlayerCmd({ type: CMD_ATTACK_BLDG, unitIds: ids, targetId: sim.bId[eb], queue });
      else ctx.issuePlayerCmd({ type: CMD_ATTACK_MOVE, unitIds: ids, x: wxFP, y: wyFP, queue });
      this.renderer.addPing(wxFP, wyFP, '#ff5f52');
      if (ctx.audio) ctx.audio.playOrder(true);
    } else if (this.commandMode === 'patrol') {
      ctx.issuePlayerCmd({ type: CMD_PATROL, unitIds: ids, x: wxFP, y: wyFP, queue });
      this.renderer.addPing(wxFP, wyFP, '#38bdf8');
      if (ctx.audio) ctx.audio.playOrder(false);
    } else if (this.commandMode === 'move') {
      ctx.issuePlayerCmd({ type: CMD_MOVE, unitIds: ids, x: wxFP, y: wyFP, queue });
      this.renderer.addPing(wxFP, wyFP, '#53ff9f');
      if (ctx.audio) ctx.audio.playOrder(false);
    }
    if (!queue) this.commandMode = null;
    ctx.onStateChange();
  }

  _tryPlaceBuilding(wxFP, wyFP, shift) {
    const ctx = this.getContext();
    const sim = ctx.sim;
    const bt = this.buildMode;
    const bd = BUILDING_DEFS[bt];
    let tx = Math.floor(wxFP / FP) - Math.floor(bd.w / 2);
    let ty = Math.floor(wyFP / FP) - Math.floor(bd.h / 2);
    if (bd.onGeyser) {
      let bestD = 3.5;
      for (let r = 0; r < sim.rCount; r++) {
        if (!sim.rActive[r] || sim.rType[r] !== RES_GAS || sim.rHasRefinery[r]) continue;
        const d = Math.hypot(sim.rTx[r] + 1 - wxFP / FP, sim.rTy[r] + 1 - wyFP / FP);
        if (d < bestD) { bestD = d; tx = sim.rTx[r]; ty = sim.rTy[r]; }
      }
    }
    const ok = ctx.issuePlayerCmd({
      type: CMD_BUILD,
      unitIds: Array.from(this.selectedUnits),
      bType: bt, tx, ty, queue: shift,
    });
    if (ok) {
      this.renderer.addPing((tx + bd.w / 2) * FP, (ty + bd.h / 2) * FP, '#facc15');
      if (ctx.audio) ctx.audio.playOrder(false);
      if (!shift) this.buildMode = -1;
    } else {
      if (ctx.audio) ctx.audio.playError();
    }
    ctx.onStateChange();
  }

  triggerCommandKey(action) {
    const ctx = this.getContext();
    if (!this._isInteractivePlay()) return;
    const sim = ctx.sim;
    this.pruneDead(sim);
    const ids = Array.from(this.selectedUnits);

    if (action === 'attack') { if (ids.length) { this.commandMode = 'attack'; this.buildMode = -1; } }
    else if (action === 'move') { if (ids.length) { this.commandMode = 'move'; this.buildMode = -1; } }
    else if (action === 'patrol') { if (ids.length) { this.commandMode = 'patrol'; this.buildMode = -1; } }
    else if (action === 'hold') {
      if (ids.length) {
        ctx.issuePlayerCmd({ type: CMD_HOLD, unitIds: ids });
        if (ctx.audio) ctx.audio.playOrder(false);
      }
    } else if (action === 'stop') {
      if (ids.length) {
        ctx.issuePlayerCmd({ type: CMD_STOP, unitIds: ids });
        if (ctx.audio) ctx.audio.playOrder(false);
      }
    } else if (action.startsWith('build:')) {
      const bt = parseInt(action.slice(6), 10);
      this.buildMode = bt;
      this.commandMode = null;
    } else if (action.startsWith('train:')) {
      const ut = parseInt(action.slice(6), 10);
      if (this.selectedBldgs.size > 0) {
        const ok = ctx.issuePlayerCmd({ type: CMD_TRAIN, bldgIds: Array.from(this.selectedBldgs), unitType: ut });
        if (ctx.audio) ok ? ctx.audio.playSelect() : ctx.audio.playError();
      }
    }
    ctx.onStateChange();
  }

  _onKeyDown(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    this.keys.add(e.code);
    const ctx = this.getContext();
    if (!ctx || !ctx.sim) return;
    if (ctx.audio) ctx.audio.unlock();

    // Replay/Demo pause shortcut
    if (e.code === 'Space' && !this._isInteractivePlay()) {
      e.preventDefault();
      if (ctx.onTogglePause) ctx.onTogglePause();
      return;
    }

    if (!this._isInteractivePlay()) return;
    const sim = ctx.sim;
    const k = e.key.toUpperCase();

    if (e.code === 'Escape') {
      this.commandMode = null;
      this.buildMode = -1;
      ctx.onStateChange();
      return;
    }

    // Space: jump camera to latest player alert or Command Center
    if (e.code === 'Space') {
      e.preventDefault();
      for (let i = sim.alerts.length - 1; i >= 0; i--) {
        if (sim.alerts[i].team === 0 && sim.tick - sim.alerts[i].tick < 200) {
          this.renderer.camX = (sim.alerts[i].x / FP) * TILE_PX;
          this.renderer.camY = (sim.alerts[i].y / FP) * TILE_PX;
          return;
        }
      }
      for (let i = 0; i < sim.bCount; i++) {
        if (sim.bAlive[i] && sim.bTeam[i] === 0 && sim.bType[i] === B_CC) {
          this.renderer.camX = (sim.bTx[i] + 1.5) * TILE_PX;
          this.renderer.camY = (sim.bTy[i] + 1.5) * TILE_PX;
          return;
        }
      }
      return;
    }

    // F2: select all combat units
    if (e.code === 'F2') {
      e.preventDefault();
      this.selectedUnits.clear();
      this.selectedBldgs.clear();
      for (let i = 0; i < sim.uCount; i++) {
        if (sim.uAlive[i] && sim.uTeam[i] === 0 && !UNIT_DEFS[sim.uType[i]].isWorker) {
          this.selectedUnits.add(sim.uId[i]);
        }
      }
      if (ctx.audio) ctx.audio.playSelect();
      ctx.onStateChange();
      return;
    }

    // Control groups 0..9
    if (e.code.startsWith('Digit')) {
      const num = parseInt(e.code.slice(5), 10);
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        this.controlGroups[num] = {
          units: Array.from(this.selectedUnits),
          bldgs: Array.from(this.selectedBldgs),
        };
        if (ctx.audio) ctx.audio.playSelect();
        ctx.onStateChange();
      } else if (e.shiftKey) {
        const g = this.controlGroups[num];
        for (const id of this.selectedUnits) if (!g.units.includes(id)) g.units.push(id);
        for (const id of this.selectedBldgs) if (!g.bldgs.includes(id)) g.bldgs.push(id);
        ctx.onStateChange();
      } else {
        const g = this.controlGroups[num];
        const aliveU = g.units.filter(id => { const i = sim.unitIdToIdx.get(id); return i !== undefined && sim.uAlive[i]; });
        const aliveB = g.bldgs.filter(id => { const i = sim.bldgIdToIdx.get(id); return i !== undefined && sim.bAlive[i]; });
        g.units = aliveU; g.bldgs = aliveB;
        if (aliveU.length || aliveB.length) {
          this.selectedUnits = new Set(aliveU);
          this.selectedBldgs = new Set(aliveB);
          const now = performance.now();
          if (this.lastGroupTap.num === num && now - this.lastGroupTap.time < 350) {
            // Double tap centers camera on group
            let cx = 0, cy = 0, n = 0;
            for (const id of aliveU) { const i = sim.unitIdToIdx.get(id); cx += sim.uX[i]; cy += sim.uY[i]; n++; }
            if (n === 0) for (const id of aliveB) { const i = sim.bldgIdToIdx.get(id); cx += (sim.bTx[i] + 1) * FP; cy += (sim.bTy[i] + 1) * FP; n++; }
            if (n > 0) {
              this.renderer.camX = (cx / n / FP) * TILE_PX;
              this.renderer.camY = (cy / n / FP) * TILE_PX;
            }
          }
          this.lastGroupTap = { num, time: now };
          if (ctx.audio) ctx.audio.playSelect();
          ctx.onStateChange();
        }
      }
      return;
    }

    // Tab: cycle subgroup type
    if (e.code === 'Tab' && this.selectedUnits.size > 0) {
      e.preventDefault();
      const types = new Set();
      for (const id of this.selectedUnits) {
        const si = sim.unitIdToIdx.get(id);
        if (si !== undefined && sim.uAlive[si]) types.add(sim.uType[si]);
      }
      const list = Array.from(types).sort((a, b) => a - b);
      if (list.length > 1) {
        const pos = list.indexOf(this.activeSubType);
        this.activeSubType = list[(pos + 1) % list.length];
        ctx.onStateChange();
      }
      return;
    }

    // Unit hotkeys
    if (this.selectedUnits.size > 0) {
      const hasWorker = Array.from(this.selectedUnits).some(id => {
        const i = sim.unitIdToIdx.get(id);
        return i !== undefined && sim.uAlive[i] && UNIT_DEFS[sim.uType[i]].isWorker;
      });
      if (k === 'A') { this.triggerCommandKey('attack'); return; }
      if (k === 'M') { this.triggerCommandKey('move'); return; }
      if (k === 'P') { this.triggerCommandKey('patrol'); return; }
      if (k === 'H') { this.triggerCommandKey('hold'); return; }
      if (k === 'S') { this.triggerCommandKey('stop'); return; }
      if (hasWorker) {
        for (const bd of BUILDING_DEFS) {
          if (bd.hotkey === k) { this.triggerCommandKey('build:' + bd.id); return; }
        }
      }
    }

    // Building train hotkeys
    if (this.selectedBldgs.size > 0) {
      const firstId = Array.from(this.selectedBldgs)[0];
      const bi = sim.bldgIdToIdx.get(firstId);
      if (bi !== undefined && sim.bAlive[bi]) {
        const bDef = BUILDING_DEFS[sim.bType[bi]];
        for (const ut of bDef.trains) {
          if (UNIT_DEFS[ut].hotkey === k) {
            this.triggerCommandKey('train:' + ut);
            return;
          }
        }
      }
    }
  }

  updateCamera(dt, allowEdgeScroll) {
    const speed = (680 / this.renderer.zoom) * dt;
    let moved = false;
    if (this.keys.has('ArrowLeft')) { this.renderer.camX -= speed; moved = true; }
    if (this.keys.has('ArrowRight')) { this.renderer.camX += speed; moved = true; }
    if (this.keys.has('ArrowUp')) { this.renderer.camY -= speed; moved = true; }
    if (this.keys.has('ArrowDown')) { this.renderer.camY += speed; moved = true; }

    if (allowEdgeScroll && this.mouseInside && !this.dragStart && !this.panning) {
      const m = 14;
      if (this.mouseScreen.x < m) { this.renderer.camX -= speed; moved = true; }
      if (this.mouseScreen.x > this.renderer.viewW - m) { this.renderer.camX += speed; moved = true; }
      if (this.mouseScreen.y < m) { this.renderer.camY -= speed; moved = true; }
      if (this.mouseScreen.y > this.renderer.viewH - m) { this.renderer.camY += speed; moved = true; }
    }
    if (moved) {
      const ctx = this.getContext();
      if (ctx && ctx.onCameraManual) ctx.onCameraManual();
    }
  }
}
