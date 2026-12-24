// Interactive Factory Editor & Input Controller:
// - Smart belt drag-to-build (auto-orient & auto-curve + Shift axis lock)
// - Rotation (R / Shift+R) for ghost, placed building, and whole blueprints
// - Pipette / Eyedropper (Q)
// - Area Copy/Cut/Paste Blueprints (Ctrl+C / Ctrl+X / Ctrl+V)
// - Batched Undo / Redo (Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z)
// - Smooth WASD/Arrow pan, Space/Middle/Empty-left drag pan, wheel zoom to cursor

import {
  DX, DY, BUILDINGS, getFootprint,
  ENT_BELT, ENT_FAST_BELT, ENT_UG_IN, ENT_UG_OUT, ENT_FAST_UG_IN, ENT_FAST_UG_OUT,
  ENT_ASSEMBLER, ENT_FURNACE, ENT_LANDING_POD,
} from './constants.js';
import { ensureRebuilt } from './simulation.js';

export class FactoryEditor {
  constructor(world, renderer, sound, callbacks = {}) {
    this.world = world;
    this.renderer = renderer;
    this.sound = sound;
    this.cb = callbacks; // { onSelect, onToolChange, onToast, onToggleBottleneck, onToggleTech, onUndoRedoChange }

    // Current cursor tool state
    this.tool = null;           // building type string or null (inspect/pan mode)
    this.dir = 1;               // default East
    this.toolRecipeId = -1;     // remembered recipe when pipetting an assembler
    this.selectedEntId = -1;
    this.hoverTile = null;

    // Blueprint / Copy-Cut state
    this.copyMode = null;       // null | 'copy' | 'cut'
    this.copyBox = null;        // { x0, y0, x1, y1 }
    this.clipboard = null;      // { w, h, items: [{ rx, ry, type, dir, recipeId }] }
    this.blueprint = null;      // active blueprint attached to cursor
    this.savedBlueprints = [null, null, null];

    // Undo / Redo history
    this.undoStack = [];
    this.redoStack = [];
    this.maxHistory = 100;
    this._activeBatch = null;

    // Pointer drag states
    this.keys = new Set();
    this.isPanning = false;
    this.panStartMouse = null;
    this.panStartCam = null;
    this.panMoved = false;

    this.isBuilding = false;
    this.isErasing = false;
    this.lastDragTile = null;
    this.dragAnchorTile = null;
    this.dragAxisLock = null; // null | 'x' | 'y'
    this.lastPlacedBeltId = -1;

    this.minimapDragging = false;

    this._bindEvents();
  }

  setWorld(newWorld) {
    this.world = newWorld;
    this.selectedEntId = -1;
    this.undoStack = [];
    this.redoStack = [];
    this._activeBatch = null;
    this._notifyUndoRedo();
    if (this.cb.onSelect) this.cb.onSelect(null);
  }

  selectTool(type, dir = null, recipeId = -1) {
    if (type && !this.world.isTechUnlocked(BUILDINGS[type]?.tech)) {
      this.sound.playError();
      this._toast('아직 연구로 해금되지 않은 건물입니다.');
      return;
    }
    this.tool = type;
    if (dir !== null) this.dir = dir & 3;
    this.toolRecipeId = recipeId;
    this.blueprint = null;
    this.copyMode = null;
    this.copyBox = null;
    if (this.cb.onToolChange) this.cb.onToolChange(this.tool);
  }

  clearCursor() {
    this.tool = null;
    this.blueprint = null;
    this.copyMode = null;
    this.copyBox = null;
    this.toolRecipeId = -1;
    if (this.cb.onToolChange) this.cb.onToolChange(null);
  }

  startCopyMode(mode = 'copy') {
    this.tool = null;
    this.blueprint = null;
    this.copyMode = mode;
    this.copyBox = null;
    if (this.cb.onToolChange) this.cb.onToolChange(null);
    this._toast(mode === 'cut' ? '잘라낼 영역을 드래그하세요 (Esc 취소)' : '복사할 영역을 드래그하세요 (Esc 취소)');
  }

  equipClipboard() {
    if (!this.clipboard || this.clipboard.items.length === 0) {
      this._toast('복사된 블루프린트가 없습니다 (Ctrl+C로 영역 복사)');
      return;
    }
    this.tool = null;
    this.copyMode = null;
    this.copyBox = null;
    this.blueprint = this._cloneBlueprint(this.clipboard);
    if (this.cb.onToolChange) this.cb.onToolChange(null);
  }

  saveBlueprintSlot(slotIdx) {
    const bp = this.blueprint || this.clipboard;
    if (!bp || bp.items.length === 0) {
      this._toast('먼저 Ctrl+C로 영역을 복사하세요.');
      return;
    }
    this.savedBlueprints[slotIdx] = this._cloneBlueprint(bp);
    this._toast(`블루프린트 슬롯 ${slotIdx + 1} 저장 (${bp.items.length}개 건물)`);
  }

  loadBlueprintSlot(slotIdx) {
    const bp = this.savedBlueprints[slotIdx];
    if (!bp) {
      this._toast(`블루프린트 슬롯 ${slotIdx + 1}이 비어 있습니다.`);
      return;
    }
    this.tool = null;
    this.copyMode = null;
    this.copyBox = null;
    this.blueprint = this._cloneBlueprint(bp);
    if (this.cb.onToolChange) this.cb.onToolChange(null);
  }

  _cloneBlueprint(bp) {
    return {
      w: bp.w,
      h: bp.h,
      items: bp.items.map(it => ({ ...it })),
    };
  }

  rotateBlueprint(delta = 1) {
    if (!this.blueprint) return;
    const steps = ((delta % 4) + 4) % 4;
    for (let s = 0; s < steps; s++) {
      const oldW = this.blueprint.w;
      const oldH = this.blueprint.h;
      const nextItems = this.blueprint.items.map(it => {
        const def = BUILDINGS[it.type];
        const fp = getFootprint(it.type, it.dir);
        const newDir = def.rotatable ? ((it.dir + 1) & 3) : 0;
        // 90 deg clockwise rotation in (+X right, +Y down) space:
        // Tile rectangle [rx .. rx+fp.w-1] x [ry .. ry+fp.h-1] inside [0..oldW-1] x [0..oldH-1]
        // maps to newX = oldH - (ry + fp.h), newY = rx
        const nx = oldH - (it.ry + fp.h);
        const ny = it.rx;
        return { ...it, rx: nx, ry: ny, dir: newDir };
      });
      this.blueprint = { w: oldH, h: oldW, items: nextItems };
    }
    this.sound.playRotate();
  }

  // --- Undo / Redo Batch Engine ---
  _beginBatch() {
    if (!this._activeBatch) this._activeBatch = [];
  }

  _commitBatch() {
    if (this._activeBatch && this._activeBatch.length > 0) {
      this.undoStack.push(this._activeBatch);
      if (this.undoStack.length > this.maxHistory) this.undoStack.shift();
      this.redoStack.length = 0;
      this._notifyUndoRedo();
    }
    this._activeBatch = null;
  }

  _notifyUndoRedo() {
    if (this.cb.onUndoRedoChange) {
      this.cb.onUndoRedoChange(this.undoStack.length > 0, this.redoStack.length > 0);
    }
  }

  _doPlace(type, x, y, dir, recipeId = -1) {
    const ent = this.world.placeEntity(type, x, y, dir, recipeId >= 0 ? { recipeId } : null);
    if (!ent) return null;
    if (this._activeBatch) {
      this._activeBatch.push({ op: 'place', x, y, type, dir: ent.dir, recipeId: ent.recipeId ?? -1 });
    }
    return ent;
  }

  _doRemove(ent) {
    if (!ent) return false;
    const snap = {
      op: 'remove',
      x: ent.x,
      y: ent.y,
      type: ent.type,
      dir: ent.dir,
      recipeId: ent.recipeId != null ? ent.recipeId : -1,
    };
    const removed = this.world.removeEntity(ent.id);
    if (!removed) return false;
    if (this.selectedEntId === ent.id) {
      this.selectedEntId = -1;
      if (this.cb.onSelect) this.cb.onSelect(null);
    }
    if (this._activeBatch) this._activeBatch.push(snap);
    return true;
  }

  _doRotate(ent, delta = 1) {
    if (!ent) return false;
    const oldDir = ent.dir;
    if (!this.world.rotateEntity(ent.id, delta)) return false;
    if (this._activeBatch) {
      this._activeBatch.push({ op: 'rotate', x: ent.x, y: ent.y, oldDir, newDir: ent.dir });
    }
    return true;
  }

  setEntityRecipe(ent, recipeId) {
    if (!ent) return;
    const oldRecipe = ent.recipeId;
    if (oldRecipe === recipeId) return;
    this._beginBatch();
    if (this.world.setRecipe(ent.id, recipeId)) {
      this._activeBatch.push({ op: 'recipe', x: ent.x, y: ent.y, oldRecipe, newRecipe: recipeId });
    }
    this._commitBatch();
    this.sound.playRotate();
  }

  undo() {
    if (this.undoStack.length === 0) return;
    const batch = this.undoStack.pop();
    for (let i = batch.length - 1; i >= 0; i--) {
      const a = batch[i];
      if (a.op === 'place') {
        const ent = this.world.getEntityAt(a.x, a.y);
        if (ent && ent.type === a.type) this.world.removeEntity(ent.id);
      } else if (a.op === 'remove') {
        this.world.placeEntity(a.type, a.x, a.y, a.dir, a.recipeId >= 0 ? { recipeId: a.recipeId } : null);
      } else if (a.op === 'rotate') {
        const ent = this.world.getEntityAt(a.x, a.y);
        if (ent) this.world.rotateEntity(ent.id, (a.oldDir - ent.dir + 4) & 3);
      } else if (a.op === 'recipe') {
        const ent = this.world.getEntityAt(a.x, a.y);
        if (ent) this.world.setRecipe(ent.id, a.oldRecipe);
      }
    }
    ensureRebuilt(this.world);
    this.redoStack.push(batch);
    this.sound.playRotate();
    this._notifyUndoRedo();
    this._toast('실행 취소 (Undo)');
  }

  redo() {
    if (this.redoStack.length === 0) return;
    const batch = this.redoStack.pop();
    for (let i = 0; i < batch.length; i++) {
      const a = batch[i];
      if (a.op === 'place') {
        this.world.placeEntity(a.type, a.x, a.y, a.dir, a.recipeId >= 0 ? { recipeId: a.recipeId } : null);
      } else if (a.op === 'remove') {
        const ent = this.world.getEntityAt(a.x, a.y);
        if (ent && ent.type === a.type) this.world.removeEntity(ent.id);
      } else if (a.op === 'rotate') {
        const ent = this.world.getEntityAt(a.x, a.y);
        if (ent) this.world.rotateEntity(ent.id, (a.newDir - ent.dir + 4) & 3);
      } else if (a.op === 'recipe') {
        const ent = this.world.getEntityAt(a.x, a.y);
        if (ent) this.world.setRecipe(ent.id, a.newRecipe);
      }
    }
    ensureRebuilt(this.world);
    this.undoStack.push(batch);
    this.sound.playRotate();
    this._notifyUndoRedo();
    this._toast('다시 실행 (Redo)');
  }

  _toast(msg) {
    if (this.cb.onToast) this.cb.onToast(msg);
  }

  // Called once per render frame for smooth WASD camera panning
  updateCamera(dtSec) {
    let vx = 0;
    let vy = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) vy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) vy += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) vx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) vx += 1;
    if (vx !== 0 || vy !== 0) {
      const len = Math.hypot(vx, vy);
      const speed = (650 / this.renderer.zoom) * dtSec;
      this.renderer.camX = Math.max(0, Math.min(this.world.w, this.renderer.camX + (vx / len) * speed));
      this.renderer.camY = Math.max(0, Math.min(this.world.h, this.renderer.camY + (vy / len) * speed));
    }
  }

  jumpTo(wx, wy, targetZoom = null) {
    this.renderer.camX = Math.max(0, Math.min(this.world.w, wx));
    this.renderer.camY = Math.max(0, Math.min(this.world.h, wy));
    if (targetZoom !== null) this.renderer.zoom = targetZoom;
  }

  // --- Event Binding ---
  _bindEvents() {
    const canvas = this.renderer.overlayCanvas;

    const getTileFromEvent = (e) => {
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const w = this.renderer.screenToWorld(sx, sy);
      return { x: Math.floor(w.x), y: Math.floor(w.y), sx, sy };
    };

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('pointerdown', (e) => {
      this.sound.unlock();
      const t = getTileFromEvent(e);
      this.hoverTile = { x: t.x, y: t.y };

      // Middle mouse OR Space+Left -> Pan
      if (e.button === 1 || (e.button === 0 && this.keys.has('Space'))) {
        this.isPanning = true;
        this.panStartMouse = { x: e.clientX, y: e.clientY };
        this.panStartCam = { x: this.renderer.camX, y: this.renderer.camY };
        this.panMoved = false;
        canvas.setPointerCapture(e.pointerId);
        return;
      }

      // Right mouse -> Delete (or Shift+Right -> Copy recipe, or cancel active tool/blueprint!)
      if (e.button === 2) {
        if (this.copyMode || this.blueprint) {
          this.clearCursor();
          return;
        }
        const ent = this.world.getEntityAt(t.x, t.y);
        if (e.shiftKey && ent && ent.type === ENT_ASSEMBLER && ent.recipeId >= 0) {
          this.toolRecipeId = ent.recipeId;
          this.sound.playPipette();
          this._toast('조립기 레시피 복사됨 (Shift+좌클릭으로 붙여넣기)');
          return;
        }
        if (ent) {
          this.isErasing = true;
          this._beginBatch();
          if (this._doRemove(ent)) this.sound.playDelete();
          canvas.setPointerCapture(e.pointerId);
        } else if (this.tool) {
          // Right click on empty ground cancels active tool smoothly
          this.clearCursor();
        }
        return;
      }

      if (e.button !== 0) return;

      // Copy / Cut marquee start
      if (this.copyMode) {
        this.copyBox = { x0: t.x, y0: t.y, x1: t.x, y1: t.y };
        canvas.setPointerCapture(e.pointerId);
        return;
      }

      // Blueprint paste click!
      if (this.blueprint) {
        this._stampBlueprint(t.x, t.y);
        return;
      }

      // Shift+LeftClick on Assembler -> Paste copied recipe!
      if (e.shiftKey && this.toolRecipeId >= 0) {
        const ent = this.world.getEntityAt(t.x, t.y);
        if (ent && ent.type === ENT_ASSEMBLER) {
          this.setEntityRecipe(ent, this.toolRecipeId);
          this._toast('조립기 레시피 적용됨');
          return;
        }
      }

      // Active placement tool
      if (this.tool) {
        this.isBuilding = true;
        this.lastDragTile = { x: t.x, y: t.y };
        this.dragAnchorTile = { x: t.x, y: t.y };
        this.dragAxisLock = null;
        this.lastPlacedBeltId = -1;
        this._beginBatch();
        this._tryPlaceAt(t.x, t.y, true);
        canvas.setPointerCapture(e.pointerId);
        return;
      }

      // No tool active: Left click selects machine OR left-drag pans the camera!
      this.isPanning = true;
      this.panStartMouse = { x: e.clientX, y: e.clientY };
      this.panStartCam = { x: this.renderer.camX, y: this.renderer.camY };
      this.panMoved = false;
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener('pointermove', (e) => {
      const t = getTileFromEvent(e);
      this.hoverTile = { x: t.x, y: t.y };

      if (this.isPanning && this.panStartMouse) {
        const dx = e.clientX - this.panStartMouse.x;
        const dy = e.clientY - this.panStartMouse.y;
        if (Math.hypot(dx, dy) > 4) this.panMoved = true;
        this.renderer.camX = Math.max(0, Math.min(this.world.w, this.panStartCam.x - dx / this.renderer.zoom));
        this.renderer.camY = Math.max(0, Math.min(this.world.h, this.panStartCam.y - dy / this.renderer.zoom));
        return;
      }

      if (this.copyMode && this.copyBox) {
        this.copyBox.x1 = t.x;
        this.copyBox.y1 = t.y;
        return;
      }

      if (this.isErasing) {
        const ent = this.world.getEntityAt(t.x, t.y);
        if (ent && this._doRemove(ent)) {
          this.sound.playDelete();
        }
        return;
      }

      if (this.isBuilding && this.tool) {
        this._handleBuildDrag(t.x, t.y, e.shiftKey);
      }
    });

    const endPointer = (e) => {
      if (this.isPanning) {
        const wasClick = !this.panMoved && e.button === 0 && !this.tool && !this.copyMode && !this.blueprint;
        this.isPanning = false;
        this.panStartMouse = null;
        if (wasClick) {
          const t = getTileFromEvent(e);
          const ent = this.world.getEntityAt(t.x, t.y);
          this.selectedEntId = ent ? ent.id : -1;
          if (this.cb.onSelect) this.cb.onSelect(ent || null);
        }
      }

      if (this.copyMode && this.copyBox) {
        this._finishCopyBox();
      }

      if (this.isBuilding || this.isErasing) {
        this.isBuilding = false;
        this.isErasing = false;
        this.lastDragTile = null;
        this.dragAnchorTile = null;
        this.dragAxisLock = null;
        this.lastPlacedBeltId = -1;
        this._commitBatch();
      }
    };

    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);

    // Smooth Zoom to Cursor
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const before = this.renderer.screenToWorld(sx, sy);

      const factor = e.deltaY < 0 ? 1.14 : (1 / 1.14);
      this.renderer.zoom = Math.max(5.5, Math.min(110, this.renderer.zoom * factor));

      const after = this.renderer.screenToWorld(sx, sy);
      this.renderer.camX = Math.max(0, Math.min(this.world.w, this.renderer.camX + (before.x - after.x)));
      this.renderer.camY = Math.max(0, Math.min(this.world.h, this.renderer.camY + (before.y - after.y)));
    }, { passive: false });

    // Minimap navigation
    if (this.renderer.minimapCanvas) {
      const mm = this.renderer.minimapCanvas;
      const jumpMM = (e) => {
        const rect = mm.getBoundingClientRect();
        const fx = (e.clientX - rect.left) / rect.width;
        const fy = (e.clientY - rect.top) / rect.height;
        this.jumpTo(fx * this.world.w, fy * this.world.h);
      };
      mm.addEventListener('pointerdown', (e) => {
        this.minimapDragging = true;
        jumpMM(e);
        mm.setPointerCapture(e.pointerId);
      });
      mm.addEventListener('pointermove', (e) => {
        if (this.minimapDragging) jumpMM(e);
      });
      mm.addEventListener('pointerup', () => { this.minimapDragging = false; });
    }

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      this.keys.add(e.code);

      const mod = e.ctrlKey || e.metaKey;

      // Undo / Redo
      if (mod && e.code === 'KeyZ' && !e.shiftKey) {
        e.preventDefault();
        this.undo();
        return;
      }
      if (mod && (e.code === 'KeyY' || (e.code === 'KeyZ' && e.shiftKey))) {
        e.preventDefault();
        this.redo();
        return;
      }

      // Copy / Cut / Paste Blueprints
      if (mod && e.code === 'KeyC') {
        e.preventDefault();
        this.startCopyMode('copy');
        return;
      }
      if (mod && e.code === 'KeyX') {
        e.preventDefault();
        this.startCopyMode('cut');
        return;
      }
      if (mod && e.code === 'KeyV') {
        e.preventDefault();
        this.equipClipboard();
        return;
      }

      if (mod) return;

      // Rotate (R / Shift+R)
      if (e.code === 'KeyR') {
        e.preventDefault();
        const delta = e.shiftKey ? -1 : 1;
        if (this.blueprint) {
          this.rotateBlueprint(delta);
        } else if (!this.tool && this.hoverTile) {
          const ent = this.world.getEntityAt(this.hoverTile.x, this.hoverTile.y);
          if (ent && BUILDINGS[ent.type].rotatable) {
            this._beginBatch();
            if (this._doRotate(ent, delta)) this.sound.playRotate();
            this._commitBatch();
          }
        } else {
          // If hovering an existing rotatable building of same/any type while holding a tool?
          // Rotate ghost direction (standard Factorio behavior!)
          this.dir = (this.dir + delta + 4) & 3;
          this.sound.playRotate();
        }
        return;
      }

      // Flip underground in/out (F)
      if (e.code === 'KeyF') {
        if (this.tool === ENT_UG_IN) this.selectTool(ENT_UG_OUT, this.dir);
        else if (this.tool === ENT_UG_OUT) this.selectTool(ENT_UG_IN, this.dir);
        else if (this.tool === ENT_FAST_UG_IN) this.selectTool(ENT_FAST_UG_OUT, this.dir);
        else if (this.tool === ENT_FAST_UG_OUT) this.selectTool(ENT_FAST_UG_IN, this.dir);
        this.sound.playRotate();
        return;
      }

      // Pipette / Eyedropper (Q)
      if (e.code === 'KeyQ') {
        e.preventDefault();
        if (this.tool || this.blueprint || this.copyMode) {
          this.clearCursor();
          return;
        }
        if (this.hoverTile) {
          const ent = this.world.getEntityAt(this.hoverTile.x, this.hoverTile.y);
          if (ent && ent.type !== ENT_LANDING_POD) {
            this.selectTool(ent.type, ent.dir, ent.recipeId != null ? ent.recipeId : -1);
            this.sound.playPipette();
            this._toast(`스포이드: ${BUILDINGS[ent.type].name}`);
          }
        }
        return;
      }

      // Escape: clear cursor / close selection
      if (e.code === 'Escape') {
        if (this.tool || this.blueprint || this.copyMode) {
          this.clearCursor();
        } else if (this.selectedEntId !== -1) {
          this.selectedEntId = -1;
          if (this.cb.onSelect) this.cb.onSelect(null);
        }
        return;
      }

      // Bottleneck Overlay toggle (B)
      if (e.code === 'KeyB') {
        if (this.cb.onToggleBottleneck) this.cb.onToggleBottleneck();
        return;
      }

      // Tech tree toggle (T)
      if (e.code === 'KeyT') {
        if (this.cb.onToggleTech) this.cb.onToggleTech();
        return;
      }

      // Power grid overlay toggle (P)
      if (e.code === 'KeyP') {
        this.renderer.showPowerGrid = !this.renderer.showPowerGrid;
        this._toast(this.renderer.showPowerGrid ? '전력망 범위 표시 켜짐' : '전력망 범위 표시 꺼짐');
        return;
      }

      // Number hotkeys 1..9, 0
      if (e.key >= '0' && e.key <= '9') {
        for (const def of Object.values(BUILDINGS)) {
          if (def.hotkey === e.key) {
            this.selectTool(def.type);
            break;
          }
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  _tryPlaceAt(tx, ty, isFirstClick = false) {
    const type = this.tool;
    const def = BUILDINGS[type];
    if (!def) return null;

    // Special smart-upgrade or rotate-in-place if placing belt over same-tier belt
    if (def.isBelt && !def.isUG) {
      const existing = this.world.getEntityAt(tx, ty);
      if (existing && existing.type === type && existing.dir !== this.dir) {
        if (this._doRotate(existing, (this.dir - existing.dir + 4) & 3)) {
          this.sound.playBeltPlace();
        }
        return existing;
      }
      // Fast upgrade yellow belt -> fast belt directly!
      if (existing && existing.type === ENT_BELT && type === ENT_FAST_BELT) {
        const keepDir = isFirstClick ? this.dir : existing.dir;
        this._doRemove(existing);
        const up = this._doPlace(type, tx, ty, keepDir);
        if (up) this.sound.playBeltPlace();
        return up;
      }
    }

    const recipe = (type === ENT_ASSEMBLER && this.toolRecipeId >= 0) ? this.toolRecipeId : -1;
    const ent = this._doPlace(type, tx, ty, this.dir, recipe);
    if (ent) {
      if (def.isBelt && !def.isUG) {
        this.lastPlacedBeltId = ent.id;
        this.sound.playBeltPlace();
      } else {
        this.sound.playPlaceHeavy();
      }
      // Auto-flip Underground IN <-> OUT after placing so 2 clicks make a complete tunnel!
      if (isFirstClick && def.isUG) {
        if (type === ENT_UG_IN) this.tool = ENT_UG_OUT;
        else if (type === ENT_UG_OUT) this.tool = ENT_UG_IN;
        else if (type === ENT_FAST_UG_IN) this.tool = ENT_FAST_UG_OUT;
        else if (type === ENT_FAST_UG_OUT) this.tool = ENT_FAST_UG_IN;
        if (this.cb.onToolChange) this.cb.onToolChange(this.tool);
      }
      return ent;
    } else if (isFirstClick) {
      this.sound.playError();
    }
    return null;
  }

  _handleBuildDrag(rawX, rawY, shiftAxisLock) {
    if (!this.lastDragTile) return;
    let tx = rawX;
    let ty = rawY;

    // Optional Shift axis-locking for straight lines
    if (shiftAxisLock && this.dragAnchorTile) {
      const adx = Math.abs(tx - this.dragAnchorTile.x);
      const ady = Math.abs(ty - this.dragAnchorTile.y);
      if (!this.dragAxisLock && (adx > 0 || ady > 0)) {
        this.dragAxisLock = adx >= ady ? 'x' : 'y';
      }
      if (this.dragAxisLock === 'x') ty = this.dragAnchorTile.y;
      else if (this.dragAxisLock === 'y') tx = this.dragAnchorTile.x;
    } else {
      this.dragAxisLock = null;
    }

    if (tx === this.lastDragTile.x && ty === this.lastDragTile.y) return;

    const def = BUILDINGS[this.tool];
    const isDraggableBelt = def && def.isBelt && !def.isUG;

    if (isDraggableBelt) {
      // Walk Manhattan steps from lastDragTile to (tx, ty) so fast mouse drags NEVER leave belt gaps!
      let cx = this.lastDragTile.x;
      let cy = this.lastDragTile.y;
      let steps = 0;
      while ((cx !== tx || cy !== ty) && steps < 64) {
        steps++;
        const dx = tx - cx;
        const dy = ty - cy;
        let stepDir;
        if (Math.abs(dx) >= Math.abs(dy)) {
          stepDir = dx > 0 ? 1 : 3;
        } else {
          stepDir = dy > 0 ? 2 : 0;
        }

        // Rotate the previous tile's belt so corners seamlessly connect into curves!
        const prevEnt = this.world.getEntityAt(cx, cy);
        if (prevEnt && prevEnt.type === this.tool && prevEnt.dir !== stepDir) {
          this._doRotate(prevEnt, (stepDir - prevEnt.dir + 4) & 3);
        }

        cx += DX[stepDir];
        cy += DY[stepDir];
        this.dir = stepDir;
        this._tryPlaceAt(cx, cy, false);
      }
      this.lastDragTile = { x: cx, y: cy };
    } else if (def && def.isPole) {
      // Auto-space poles near max wire reach when dragging!
      const dx = tx - this.lastDragTile.x;
      const dy = ty - this.lastDragTile.y;
      const spacing = Math.max(1, def.wireReach - 1);
      if (dx * dx + dy * dy >= spacing * spacing) {
        if (this._tryPlaceAt(tx, ty, false)) {
          this.lastDragTile = { x: tx, y: ty };
        }
      }
    } else if (def && !def.isUG) {
      // Allow dragging rows of inserters, chests, furnaces, miners, assemblers!
      const fp = getFootprint(this.tool, this.dir);
      if (Math.abs(tx - this.lastDragTile.x) >= fp.w || Math.abs(ty - this.lastDragTile.y) >= fp.h) {
        if (this._tryPlaceAt(tx, ty, false)) {
          this.lastDragTile = { x: tx, y: ty };
        }
      }
    }
  }

  _finishCopyBox() {
    const box = this.copyBox;
    const mode = this.copyMode;
    this.copyBox = null;
    this.copyMode = null;

    const x0 = Math.min(box.x0, box.x1);
    const y0 = Math.min(box.y0, box.y1);
    const x1 = Math.max(box.x0, box.x1);
    const y1 = Math.max(box.y0, box.y1);

    const seen = new Set();
    const captured = [];
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const ent = this.world.getEntityAt(x, y);
        if (!ent || seen.has(ent.id)) continue;
        if (BUILDINGS[ent.type].indestructible) continue;
        seen.add(ent.id);
        captured.push(ent);
      }
    }

    if (captured.length === 0) {
      this._toast('선택 영역에 복사할 건물이 없습니다.');
      return;
    }

    // Normalize bounding box to tightly hug captured buildings
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const e of captured) {
      if (e.x < minX) minX = e.x;
      if (e.y < minY) minY = e.y;
      if (e.x + e.w > maxX) maxX = e.x + e.w;
      if (e.y + e.h > maxY) maxY = e.y + e.h;
    }

    const items = captured.map(e => ({
      rx: e.x - minX,
      ry: e.y - minY,
      type: e.type,
      dir: e.dir,
      recipeId: (e.type === ENT_ASSEMBLER || e.type === ENT_FURNACE) ? e.recipeId : -1,
    }));

    this.clipboard = { w: maxX - minX, h: maxY - minY, items };
    this.blueprint = this._cloneBlueprint(this.clipboard);

    if (mode === 'cut') {
      this._beginBatch();
      for (const e of captured) this._doRemove(e);
      this._commitBatch();
      this.sound.playDelete();
      this._toast(`${items.length}개 건물 잘라내기 완료 (R 회전, 클릭 붙여넣기)`);
    } else {
      this.sound.playBlueprint();
      this._toast(`${items.length}개 건물 복사 완료 (R 회전, 클릭 붙여넣기)`);
    }
  }

  _stampBlueprint(ox, oy) {
    if (!this.blueprint) return;
    this._beginBatch();
    let placedCount = 0;
    let lockedCount = 0;

    for (const item of this.blueprint.items) {
      const def = BUILDINGS[item.type];
      if (!this.world.isTechUnlocked(def.tech)) {
        lockedCount++;
        continue;
      }
      const ent = this._doPlace(item.type, ox + item.rx, oy + item.ry, item.dir, item.recipeId);
      if (ent) placedCount++;
    }
    this._commitBatch();

    if (placedCount > 0) {
      this.sound.playBlueprint();
      this._toast(`블루프린트 배치 완료 (${placedCount}개${lockedCount ? `, 미해금 ${lockedCount}개 제외` : ''})`);
    } else {
      this.sound.playError();
      this._toast(lockedCount > 0 ? '미해금 건물이 포함되어 배치할 수 없습니다.' : '공간이 막혀 배치할 수 없습니다.');
    }
  }
}
