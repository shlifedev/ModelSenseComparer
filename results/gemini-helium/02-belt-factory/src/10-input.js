/* 10-input.js — Pan/zoom, smart drag-belt pathing, rotate, pipette, blueprint copy/paste, undo/redo */
'use strict';

class InputController {
  constructor(app, canvas) {
    this.app = app;
    this.canvas = canvas;
    this.keys = new Set();

    this.draggingPan = false;
    this.draggingBuild = false;
    this.draggingRemove = false;
    this.draggingCopy = false;
    this.lastScreenX = 0;
    this.lastScreenY = 0;
    this.lastDragTile = null;
    this.activeBatchOps = null; // accumulates drag-belt / drag-remove into ONE undo step!
    this.ugPlaceToggle = false; // auto-flip ug_in -> ug_out after placing entrance!

    this._bind();
  }

  screenToTile(sx, sy) {
    const r = this.canvas.getBoundingClientRect();
    const cx = sx - r.left - r.width * 0.5;
    const cy = sy - r.top - r.height * 0.5;
    const wx = this.app.cam.x + cx / this.app.cam.zoom;
    const wy = this.app.cam.y + cy / this.app.cam.zoom;
    return { x: Math.floor(wx), y: Math.floor(wy), wx, wy };
  }

  _bind() {
    const c = this.canvas;
    c.addEventListener('contextmenu', (e) => e.preventDefault());

    c.addEventListener('pointerdown', (e) => {
      SFX.unlock();
      c.setPointerCapture(e.pointerId);
      const t = this.screenToTile(e.clientX, e.clientY);
      this.app.uiState.hoverTile = { x: t.x, y: t.y };
      this.lastScreenX = e.clientX;
      this.lastScreenY = e.clientY;

      // Middle mouse OR Alt+Click pans
      if (e.button === 1 || (e.button === 0 && e.altKey)) {
        if (e.button === 1 && e.shiftKey) { this.app.pipetteAt(t.x, t.y); return; }
        this.draggingPan = true;
        return;
      }

      // Right mouse removes (deconstructs) or cancels active tool/paste
      if (e.button === 2) {
        if (this.app.uiState.pasteMode || this.app.uiState.tool === 'copy') {
          this.app.uiState.pasteMode = false;
          this.app.uiState.copyRect = null;
          this.app.setTool(ENT_NONE);
          return;
        }
        if (this.app.uiState.tool !== ENT_NONE) {
          this.app.setTool(ENT_NONE);
          return;
        }
        this.draggingRemove = true;
        this.activeBatchOps = [];
        this._removeTile(t.x, t.y);
        return;
      }

      // Left click
      if (e.button === 0) {
        const us = this.app.uiState;
        if (us.tool === 'copy') {
          this.draggingCopy = true;
          us.copyRect = { x0: t.x, y0: t.y, x1: t.x, y1: t.y };
          return;
        }
        if (us.pasteMode && us.blueprint) {
          this.app.stampBlueprintAt(t.x, t.y);
          return;
        }
        if (us.tool === 'deconstruct') {
          this.draggingRemove = true;
          this.activeBatchOps = [];
          this._removeTile(t.x, t.y);
          return;
        }
        if (us.tool !== ENT_NONE) {
          this.draggingBuild = true;
          this.lastDragTile = { x: t.x, y: t.y };
          this.activeBatchOps = [];
          this._placeToolAt(t.x, t.y, null);
          return;
        }

        // Empty-hand left click: select entity (inspect!) OR hand-mine ore OR pan!
        const eid = inBounds(t.x, t.y) ? this.app.world.entityGrid[tileIdx(t.x, t.y)] : -1;
        if (eid !== -1) {
          us.selectedEntityId = eid;
          this.app.ui.renderInspector();
          SFX.playClick();
          return;
        }
        // Check ore tile under click -> quick hand mine!
        if (inBounds(t.x, t.y) && this.app.world.oreKind[tileIdx(t.x, t.y)] !== 0) {
          const idx = tileIdx(t.x, t.y);
          const ok = this.app.world.oreKind[idx];
          const itemId = ITEM_ID[ORE_TO_ITEM[ok]];
          this.app.world.oreAmount[idx]--;
          if (this.app.world.oreAmount[idx] <= 0) { this.app.world.oreKind[idx] = 0; this.app.world.terrainDirty = true; }
          addProduced(this.app.world, itemId, 1);
          this.app.world.playerInv[itemId] = (this.app.world.playerInv[itemId] || 0) + 1;
          this.app.world.salvageCount += 1;
          SFX.playBeltPlace();
          this.app.spawnPop(t.x + 0.5, t.y + 0.5, 220, 200, 120);
          return;
        }
        us.selectedEntityId = -1;
        this.app.ui.renderInspector();
        this.draggingPan = true;
      }
    });

    c.addEventListener('pointermove', (e) => {
      const t = this.screenToTile(e.clientX, e.clientY);
      this.app.uiState.hoverTile = { x: t.x, y: t.y };

      if (this.draggingPan) {
        const dx = e.clientX - this.lastScreenX;
        const dy = e.clientY - this.lastScreenY;
        this.app.cam.x -= dx / this.app.cam.zoom;
        this.app.cam.y -= dy / this.app.cam.zoom;
        this.app.clampCam();
        this.lastScreenX = e.clientX;
        this.lastScreenY = e.clientY;
        return;
      }

      if (this.draggingCopy && this.app.uiState.copyRect) {
        this.app.uiState.copyRect.x1 = t.x;
        this.app.uiState.copyRect.y1 = t.y;
        return;
      }

      if (this.draggingRemove) {
        this._removeTile(t.x, t.y);
        return;
      }

      if (this.draggingBuild && this.lastDragTile) {
        if (t.x !== this.lastDragTile.x || t.y !== this.lastDragTile.y) {
          // Interpolate Manhattan path so fast dragging NEVER skips a belt tile!
          let cx = this.lastDragTile.x, cy = this.lastDragTile.y;
          const maxSteps = 40;
          for (let s = 0; s < maxSteps && (cx !== t.x || cy !== t.y); s++) {
            const dx = t.x - cx, dy = t.y - cy;
            let stepDir;
            let nx = cx, ny = cy;
            if (Math.abs(dx) >= Math.abs(dy)) {
              nx += Math.sign(dx);
              stepDir = dx > 0 ? 1 : 3;
            } else {
              ny += Math.sign(dy);
              stepDir = dy > 0 ? 2 : 0;
            }
            if (isPlainBeltKind(this.app.uiState.tool)) {
              // Update previous dragged belt's direction so turning creates crisp curves automatically!
              this.app.uiState.dir = stepDir;
              const prevIdx = tileIdx(cx, cy);
              const prevEid = this.app.world.entityGrid[prevIdx];
              if (prevEid !== -1 && isPlainBeltKind(this.app.world.tileKind[prevIdx])) {
                const pe = this.app.world.entities[prevEid];
                if (pe && pe.dir !== stepDir) {
                  const before = { x: pe.x, y: pe.y, dir: pe.dir, recipeId: null, splitPriority: 0 };
                  pe.dir = stepDir;
                  this.app.world.tileDir[prevIdx] = stepDir;
                  this.app.world.beltDirty = true;
                  const after = { x: pe.x, y: pe.y, dir: stepDir, recipeId: null, splitPriority: 0 };
                  if (this.activeBatchOps) this.activeBatchOps.push({ type: 'mutate', invType: 'mutate', before, after });
                }
              }
            }
            this._placeToolAt(nx, ny, stepDir);
            cx = nx; cy = ny;
          }
          this.lastDragTile = { x: cx, y: cy };
        }
      }
    });

    const endDrag = () => {
      if (this.draggingCopy && this.app.uiState.copyRect) {
        const r = this.app.uiState.copyRect;
        const bp = captureBlueprint(this.app.world, r.x0, r.y0, r.x1, r.y1);
        this.app.uiState.copyRect = null;
        this.draggingCopy = false;
        if (bp) {
          this.app.uiState.blueprint = bp;
          this.app.uiState.pasteMode = true;
          this.app.uiState.tool = ENT_NONE;
          this.app.ui.showToast(`블루프린트 복사됨 (${bp.entities.length}개) — R 회전, 클릭 붙여넣기`);
          SFX.playPipette();
        } else {
          this.app.setTool(ENT_NONE);
          this.app.ui.showToast('선택 영역에 복사할 시설이 없습니다');
        }
      }
      if ((this.draggingBuild || this.draggingRemove) && this.activeBatchOps && this.activeBatchOps.length > 0) {
        pushUndo(this.app.world, { ops: this.activeBatchOps });
      }
      this.activeBatchOps = null;
      this.draggingPan = false;
      this.draggingBuild = false;
      this.draggingRemove = false;
      this.lastDragTile = null;
    };
    c.addEventListener('pointerup', endDrag);
    c.addEventListener('pointercancel', endDrag);

    // Wheel zooms smoothly toward cursor
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      const before = this.screenToTile(e.clientX, e.clientY);
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      this.app.cam.zoom = Math.max(4, Math.min(72, this.app.cam.zoom * factor));
      const after = this.screenToTile(e.clientX, e.clientY);
      this.app.cam.x += before.wx - after.wx;
      this.app.cam.y += before.wy - after.wy;
      this.app.clampCam();
    }, { passive: false });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      SFX.unlock();
      const k = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;

      if (mod && k === 'z') {
        e.preventDefault();
        if (e.shiftKey) this.app.doRedo();
        else this.app.doUndo();
        return;
      }
      if (mod && k === 'y') { e.preventDefault(); this.app.doRedo(); return; }
      if (mod && k === 'c') { e.preventDefault(); this.app.startCopyMode(); return; }
      if (mod && k === 'v') { e.preventDefault(); this.app.startPasteMode(); return; }
      if (mod && k === 's') { e.preventDefault(); this.app.saveToLocal(); return; }

      if (k === 'r') { e.preventDefault(); this.app.rotateAction(e.shiftKey ? -1 : 1); return; }
      if (k === 'q') {
        e.preventDefault();
        const ht = this.app.uiState.hoverTile;
        if (ht) this.app.pipetteAt(ht.x, ht.y);
        else this.app.setTool(ENT_NONE);
        return;
      }
      if (k === 'c') { this.app.startCopyMode(); return; }
      if (k === 'v') { this.app.startPasteMode(); return; }
      if (k === 'x') { this.app.setTool(this.app.uiState.tool === 'deconstruct' ? ENT_NONE : 'deconstruct'); return; }
      if (k === 'f' || k === 'o') { this.app.toggleBottleneck(); return; }
      if (k === 'p') { this.app.togglePowerOverlay(); return; }
      if (k === 't') { this.app.ui.toggleTechDrawer(); return; }
      if (k === 'alt') { e.preventDefault(); this.app.toggleAltInfo(); return; }
      if (k === ' ') { e.preventDefault(); this.app.togglePause(); return; }
      if (k === 'escape') {
        this.app.uiState.pasteMode = false;
        this.app.uiState.copyRect = null;
        this.app.uiState.selectedEntityId = -1;
        this.app.setTool(ENT_NONE);
        this.app.ui.toggleTechDrawer(false);
        return;
      }
      if (k === 'home') { this.app.zoomOverview(); return; }

      // Hotkeys 1..9, 0
      const hotkeyMap = {
        '1': ENT_BELT, '2': ENT_BELT2, '3': ENT_SPLITTER, '4': ENT_UG_IN, '5': ENT_INSERTER,
        '6': ENT_FAST_INSERTER, '7': ENT_CHEST, '8': ENT_DRILL, '9': ENT_FURNACE, '0': ENT_ASSEMBLER,
      };
      if (hotkeyMap[k] !== undefined) {
        const kind = hotkeyMap[k];
        const spec = ENTITY_SPECS[kind];
        if (spec.reqTech && !this.app.world.unlockedTechs[spec.reqTech] && !this.app.world.sandboxMode) {
          SFX.playError();
          this.app.ui.showToast(`'${TECH_BY_ID[spec.reqTech].name}' 연구가 필요합니다`);
          return;
        }
        this.app.setTool(kind);
        SFX.playClick();
        return;
      }

      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
  }

  _placeToolAt(x, y, forceDir) {
    const app = this.app;
    const w = app.world;
    const us = app.uiState;
    const kind = us.tool;
    if (!inBounds(x, y) || typeof kind !== 'number' || kind === ENT_NONE) return;
    const dir = forceDir !== null ? forceDir : us.dir;

    // Allow replacing/rotating an existing plain belt when dragging belts
    if (isPlainBeltKind(kind) && isPlainBeltKind(w.tileKind[tileIdx(x, y)])) {
      const idx = tileIdx(x, y);
      const ex = w.entities[w.entityGrid[idx]];
      if (ex && (ex.dir !== dir || ex.kind !== kind)) {
        const before = { x: ex.x, y: ex.y, dir: ex.dir, recipeId: null, splitPriority: 0 };
        if (ex.kind === kind) {
          ex.dir = dir;
          w.tileDir[idx] = dir;
          w.beltDirty = true;
          const after = { x: ex.x, y: ex.y, dir, recipeId: null, splitPriority: 0 };
          if (this.activeBatchOps) this.activeBatchOps.push({ type: 'mutate', invType: 'mutate', before, after });
          SFX.playBeltPlace();
        }
      }
      return;
    }

    if (!canPlaceEntity(w, kind, x, y, dir, false)) return;

    // Check building cost (play mode only; sandbox bypasses)
    if (!w.sandboxMode && !app.canAffordAndConsume(kind)) {
      SFX.playError();
      app.ui.showToast(`${ENTITY_SPECS[kind].name} 재료가 부족합니다 (자유건설 토글 가능)`);
      this.draggingBuild = false;
      return;
    }

    const opts = {};
    if (kind === ENT_ASSEMBLER) opts.recipeId = us.toolRecipeId || 'gear';
    const e = addEntity(w, kind, x, y, dir, opts);
    if (!e) return;

    const snap = { kind, x, y, dir, recipeId: e.recipeId, splitPriority: 0 };
    if (this.activeBatchOps) {
      this.activeBatchOps.push({ type: 'add', invType: 'remove', before: snap, after: snap });
    }
    if (isBeltKind(kind)) SFX.playBeltPlace();
    else SFX.playMachinePlace();
    app.spawnPop(x + 0.5, y + 0.5, 250, 210, 120);

    // Auto-flip UG entrance <-> exit for effortless tunnel laying!
    if (kind === ENT_UG_IN) { us.tool = ENT_UG_OUT; this.ugPlaceToggle = true; }
    else if (kind === ENT_UG_OUT) { us.tool = ENT_UG_IN; this.ugPlaceToggle = false; }
    else if (kind === ENT_UG2_IN) { us.tool = ENT_UG2_OUT; this.ugPlaceToggle = true; }
    else if (kind === ENT_UG2_OUT) { us.tool = ENT_UG2_IN; this.ugPlaceToggle = false; }
  }

  _removeTile(x, y) {
    if (!inBounds(x, y)) return;
    const eid = this.app.world.entityGrid[tileIdx(x, y)];
    if (eid === -1) return;
    const e = this.app.world.entities[eid];
    if (!e || e.kind === ENT_SRC || e.kind === ENT_SINK) return;
    const snap = { kind: e.kind, x: e.x, y: e.y, dir: e.dir, recipeId: e.recipeId, splitPriority: e.splitPriority };
    removeEntity(this.app.world, eid, true);
    if (this.activeBatchOps) {
      this.activeBatchOps.push({ type: 'remove', invType: 'add', before: snap, after: snap });
    }
    if (this.app.uiState.selectedEntityId === eid) this.app.uiState.selectedEntityId = -1;
    SFX.playRemove();
    this.app.spawnPop(x + 0.5, y + 0.5, 240, 110, 90);
  }

  updateCamera(dt) {
    let vx = 0, vy = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) vy -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) vy += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) vx -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) vx += 1;
    if (vx !== 0 || vy !== 0) {
      const len = Math.hypot(vx, vy);
      const speed = (520 / this.app.cam.zoom) * dt;
      this.app.cam.x += (vx / len) * speed;
      this.app.cam.y += (vy / len) * speed;
      this.app.clampCam();
    }
  }
}
