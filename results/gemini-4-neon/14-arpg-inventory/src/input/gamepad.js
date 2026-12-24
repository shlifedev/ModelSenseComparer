// Gamepad API + Keyboard Gamepad Emulator + Geometric Spatial Navigation + Hold-to-Dismantle
// Ensures gamepad focus movement ALWAYS matches the visible layout across 1280x720, 4K, and Mobile!

import { WORLD, EQUIP_SLOTS, STASH_TABS } from '../data/world.js';
import { buildOccupancy, getItemDims } from '../engine/grid.js';

export const DISMANTLE_HOLD_MS = 750;

export class GamepadController {
  constructor(store, audio, callbacks) {
    this.store = store;
    this.audio = audio;
    this.callbacks = callbacks; // { onRenderFocus, onDismantleProgress, onButtonFlash, getContainerRects }

    this.rafId = null;
    this.prevButtons = [];
    this.dirHold = { dir: null, start: 0, lastRepeat: 0 };

    // Hold-to-dismantle state
    this.dismantleHold = {
      active: false,
      itemId: null,
      startedAt: 0,
      progress: 0,
      source: null, // 'gamepad' | 'emu' | 'pointer'
    };

    // Keyboard emulator key map
    this.emuKeysHeld = new Set();
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._loop = this._loop.bind(this);
  }

  start() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    this.rafId = requestAnimationFrame(this._loop);
  }

  stop() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.cancelDismantleHold();
  }

  // Trigger a discrete gamepad button press (from native pad, keyboard emulator, virtual pad UI, or Demo!)
  pressButton(btnName) {
    this.store.setInputMode('gamepad');
    this.callbacks.onButtonFlash?.(btnName, true);
    setTimeout(() => this.callbacks.onButtonFlash?.(btnName, false), 150);

    switch (btnName) {
      case 'UP':    this.navigate('up'); break;
      case 'DOWN':  this.navigate('down'); break;
      case 'LEFT':  this.navigate('left'); break;
      case 'RIGHT': this.navigate('right'); break;
      case 'A':     this.actionConfirm(); break;
      case 'B':     this.actionCancel(); break;
      case 'Y':     this.actionMultiOrSocket(); break;
      case 'LB':    this.actionLeftBumper(); break;
      case 'RB':    this.actionRightBumper(); break;
      case 'LT':    this.actionLeftTrigger(); break;
      case 'RT':    this.actionRightTrigger(); break;
      case 'START': this.actionAutoSort(); break;
      case 'SELECT': this.actionUndo(); break;
      default: break;
    }
  }

  startDismantleHold(source = 'gamepad', explicitItemId = null) {
    const itemId = explicitItemId || this._getFocusedItemId();
    if (!itemId) {
      this.store.toast('분해할 아이템에 포커스를 맞춰 주세요.', 'info');
      return false;
    }
    this.dismantleHold = {
      active: true,
      itemId,
      startedAt: performance.now(),
      progress: 0,
      source,
    };
    this.callbacks.onButtonFlash?.('X', true);
    this.callbacks.onDismantleProgress?.(itemId, 0.01);
    return true;
  }

  cancelDismantleHold() {
    if (!this.dismantleHold.active) return;
    const prevId = this.dismantleHold.itemId;
    this.dismantleHold.active = false;
    this.dismantleHold.progress = 0;
    this.dismantleHold.itemId = null;
    this.audio.stopDismantleCharge();
    this.callbacks.onButtonFlash?.('X', false);
    this.callbacks.onDismantleProgress?.(prevId, 0);
  }

  _getFocusedItemId() {
    const f = this.store.focusTarget;
    if (!f) return this.store.selectedItemId;
    if (f.container === 'equipped') {
      return this.store.equipped[f.slot]?.id || null;
    }
    const grid = this.store.getGrid(f.container);
    if (grid) {
      const occ = buildOccupancy(grid.items, grid.cols, grid.rows);
      return occ[f.y]?.[f.x]?.id || null;
    }
    return this.store.selectedItemId;
  }

  // Sync store selection to current spatial focus target
  syncSelectionToFocus() {
    const f = this.store.focusTarget;
    if (!f) return;
    if (f.container === 'equipped') {
      const it = this.store.equipped[f.slot];
      if (it) this.store.selectItem(it.id);
    } else if (f.container === 'backpack' || f.container.startsWith('stash-')) {
      const grid = this.store.getGrid(f.container);
      if (grid) {
        const occ = buildOccupancy(grid.items, grid.cols, grid.rows);
        const it = occ[f.y]?.[f.x];
        if (it) this.store.selectItem(it.id);
      }
    }
    this.callbacks.onRenderFocus?.();
  }

  // Geometric Spatial Focus Navigation!
  navigate(dir) {
    this.cancelDismantleHold();
    const f = this.store.focusTarget || { container: 'backpack', x: 0, y: 0 };
    const dx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
    const dy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;

    // 1. Inside 3x4 Equipment Paperdoll
    if (f.container === 'equipped') {
      const curSlot = EQUIP_SLOTS.find(s => s.id === f.slot) || EQUIP_SLOTS[0];
      const nextRow = curSlot.row + dy;
      const nextCol = curSlot.col + dx;
      const inSlot = EQUIP_SLOTS.find(s => s.row === nextRow && s.col === nextCol);
      if (inSlot) {
        this.store.focusTarget = { container: 'equipped', slot: inSlot.id };
        this.audio.playTick(0.4);
        this.syncSelectionToFocus();
        return;
      }
      // Cross panel boundary using real screen geometry!
      if (this._jumpAcrossPanels(dir)) return;
      this.audio.playTick(-0.5);
      return;
    }

    // 2. Inside Grid (Backpack or Active Stash Tab)
    if (f.container === 'backpack' || f.container.startsWith('stash-')) {
      const containerId = f.container.startsWith('stash-') ? `stash-${this.store.activeStashTab}` : 'backpack';
      const grid = this.store.getGrid(containerId);
      const occ = buildOccupancy(grid.items, grid.cols, grid.rows);
      const currentOcc = occ[f.y]?.[f.x] || null;
      const carrying = this.store.carry.length > 0;

      // Clamp max x/y if carrying a single multi-cell item so footprint stays valid inside grid
      let maxX = grid.cols - 1;
      let maxY = grid.rows - 1;
      if (this.store.carry.length === 1) {
        const dims = getItemDims(this.store.carry[0].item);
        maxX = Math.max(0, grid.cols - dims.w);
        maxY = Math.max(0, grid.rows - dims.h);
      }

      let nx = f.x + dx;
      let ny = f.y + dy;

      // When NOT carrying, smartly skip remaining cells of the SAME multi-cell item!
      if (!carrying && currentOcc) {
        while (nx >= 0 && nx < grid.cols && ny >= 0 && ny < grid.rows && occ[ny][nx]?.id === currentOcc.id) {
          nx += dx;
          ny += dy;
        }
      }

      if (nx >= 0 && nx <= maxX && ny >= 0 && ny <= maxY) {
        this.store.focusTarget = { container: containerId, x: nx, y: ny };
        this.audio.playTick(0);
        this.syncSelectionToFocus();
        return;
      }

      // Cross panel boundary using live screen geometry!
      if (this._jumpAcrossPanels(dir)) return;
      this.audio.playTick(-0.5);
      return;
    }
  }

  // Real Geometric Bounding-Rect Panel Jumper
  // Reads live DOM rects of the Equipment grid, Backpack grid, and Stash grid so
  // focus transitions ALWAYS match visual placement at 1280x720, 4K, AND vertical Mobile!
  _jumpAcrossPanels(dir) {
    const rects = this.callbacks.getContainerRects?.();
    if (!rects) return false;

    const cur = this.store.focusTarget;
    const curKey = cur.container.startsWith('stash-') ? 'stash' : cur.container;
    const curCellRect = this.callbacks.getFocusedCellRect?.() || rects[curKey];
    if (!curCellRect) return false;

    const cx = curCellRect.left + curCellRect.width / 2;
    const cy = curCellRect.top + curCellRect.height / 2;

    const candidates = ['equipped', 'backpack', 'stash'].filter(k => k !== curKey && rects[k] && rects[k].width > 10 && rects[k].height > 10);

    let bestPanel = null;
    let bestScore = Infinity;

    for (const key of candidates) {
      const r = rects[key];
      const rx = r.left + r.width / 2;
      const ry = r.top + r.height / 2;
      const dx = rx - cx;
      const dy = ry - cy;

      // Directional cone check
      if (dir === 'right' && r.left + 8 < curCellRect.right - 10) continue;
      if (dir === 'left'  && r.right - 8 > curCellRect.left + 10) continue;
      if (dir === 'down'  && r.top + 8 < curCellRect.bottom - 10) continue;
      if (dir === 'up'    && r.bottom - 8 > curCellRect.top + 10) continue;

      const primary = (dir === 'left' || dir === 'right') ? Math.abs(dx) : Math.abs(dy);
      const ortho = (dir === 'left' || dir === 'right') ? Math.abs(dy) : Math.abs(dx);
      const score = primary + ortho * 1.6;
      if (score < bestScore) {
        bestScore = score;
        bestPanel = key;
      }
    }

    if (!bestPanel) return false;

    // Map entry coordinate proportionally from current visual Y or X into the target panel!
    const targetRect = rects[bestPanel];
    const relX = Math.max(0, Math.min(0.999, (cx - targetRect.left) / Math.max(1, targetRect.width)));
    const relY = Math.max(0, Math.min(0.999, (cy - targetRect.top) / Math.max(1, targetRect.height)));

    if (bestPanel === 'equipped') {
      const col = dir === 'left' ? 2 : dir === 'right' ? 0 : Math.min(2, Math.floor(relX * 3));
      const row = dir === 'up' ? 3 : dir === 'down' ? 0 : Math.min(3, Math.floor(relY * 4));
      const slot = EQUIP_SLOTS.find(s => s.row === row && s.col === col) || EQUIP_SLOTS[0];
      this.store.focusTarget = { container: 'equipped', slot: slot.id };
    } else {
      const containerId = bestPanel === 'stash' ? `stash-${this.store.activeStashTab}` : 'backpack';
      const cols = WORLD.backpackCols;
      const rows = WORLD.backpackRows;
      let maxX = cols - 1;
      let maxY = rows - 1;
      if (this.store.carry.length === 1) {
        const dims = getItemDims(this.store.carry[0].item);
        maxX = Math.max(0, cols - dims.w);
        maxY = Math.max(0, rows - dims.h);
      }
      const x = dir === 'left' ? maxX : dir === 'right' ? 0 : Math.min(maxX, Math.floor(relX * cols));
      const y = dir === 'up' ? maxY : dir === 'down' ? 0 : Math.min(maxY, Math.floor(relY * rows));
      this.store.focusTarget = { container: containerId, x, y };
    }

    this.audio.playTick(1.0);
    this.syncSelectionToFocus();
    return true;
  }

  // (A) Pick up / Place / Swap / Socket
  actionConfirm() {
    const f = this.store.focusTarget;
    if (!f) return;

    if (this.store.carry.length > 0) {
      if (f.container === 'equipped') {
        const res = this.store.dropOnEquipSlot(f.slot);
        if (res.ok) this.audio.playEquip();
        else this.audio.playInvalid();
      } else {
        const cid = f.container.startsWith('stash-') ? `stash-${this.store.activeStashTab}` : 'backpack';
        const res = this.store.dropOnGrid(cid, f.x, f.y);
        if (res.ok) {
          if (res.action === 'socket') this.audio.playSocket();
          else if (res.action === 'swap') this.audio.playSwap();
          else this.audio.playDrop(this.store.getActiveInspectItem());
        } else {
          this.audio.playInvalid();
        }
      }
      this.syncSelectionToFocus();
      return;
    }

    // Not carrying -> pick up item at focus!
    const itemId = this._getFocusedItemId();
    if (itemId) {
      const loc = this.store.findItemLocation(itemId);
      if (this.store.pickupItem(itemId, false)) {
        this.audio.playPickup(loc?.item);
        // If grid item, clamp focus x/y to top-left of picked item
        if (loc && loc.container !== 'equipped' && loc.item.x !== undefined) {
          this.store.focusTarget = { container: loc.container, x: loc.item.x, y: loc.item.y };
        }
        this.callbacks.onRenderFocus?.();
      }
    } else {
      this.audio.playTick(-0.6);
    }
  }

  // (B) Cancel carry OR quick equip/unequip when empty-handed? Better: B always cancels carry cleanly!
  actionCancel() {
    if (this.store.carry.length > 0) {
      this.store.cancelCarry();
      this.audio.playDrop();
      this.syncSelectionToFocus();
      return;
    }
    // If search active, clear search
    if (this.store.searchQuery) {
      this.store.setSearchQuery('');
      this.audio.playTick(-0.2);
    }
  }

  // (Y) Multi-Grab toggle/collect OR quick-equip if already selected?
  // Multi-grab add! Adds focused item into carry bundle!
  actionMultiOrSocket() {
    const itemId = this._getFocusedItemId();
    if (!itemId) {
      this.store.toast('다중 집기할 아이템 위로 포커스를 옮겨 주세요.', 'info');
      return;
    }
    const loc = this.store.findItemLocation(itemId);
    if (this.store.pickupItem(itemId, true)) {
      this.audio.playPickup(loc?.item);
      this.store.toast(`다중 운반함: ${this.store.carry.length}개 담김 (A로 한꺼번에 놓기)`, 'info');
      this.callbacks.onRenderFocus?.();
    }
  }

  // (LB) Rotate if carrying, otherwise Previous Stash Tab
  actionLeftBumper() {
    if (this.store.carry.length > 0) {
      if (this.store.rotateActiveItem()) this.audio.playRotate();
      this.callbacks.onRenderFocus?.();
      return;
    }
    const next = (this.store.activeStashTab + STASH_TABS.length - 1) % STASH_TABS.length;
    this.store.setActiveStashTab(next);
    if (this.store.focusTarget.container.startsWith('stash-')) {
      this.store.focusTarget = { ...this.store.focusTarget, container: `stash-${next}` };
    }
    this.audio.playTick(0.6);
    this.syncSelectionToFocus();
  }

  // (RB) Rotate if carrying, otherwise Next Stash Tab
  actionRightBumper() {
    if (this.store.carry.length > 0) {
      if (this.store.rotateActiveItem()) this.audio.playRotate();
      this.callbacks.onRenderFocus?.();
      return;
    }
    const next = (this.store.activeStashTab + 1) % STASH_TABS.length;
    this.store.setActiveStashTab(next);
    if (this.store.focusTarget.container.startsWith('stash-')) {
      this.store.focusTarget = { ...this.store.focusTarget, container: `stash-${next}` };
    }
    this.audio.playTick(0.8);
    this.syncSelectionToFocus();
  }

  // (LT) Toggle Ring Comparison Slot (Ring1 <-> Ring2) or Quick Equip focused item
  actionLeftTrigger() {
    const inspect = this.store.getActiveInspectItem();
    if (inspect && inspect.slotType === 'ring') {
      this.store.toggleRingCompareSlot();
      this.audio.playTick(1.1);
      return;
    }
    // Jump focus cycle backward
    const order = ['equipped', 'backpack', `stash-${this.store.activeStashTab}`];
    const curIdx = order.findIndex(k => k === this.store.focusTarget.container || (k.startsWith('stash-') && this.store.focusTarget.container.startsWith('stash-')));
    const next = order[(curIdx + order.length - 1) % order.length];
    this.store.focusTarget = next === 'equipped'
      ? { container: 'equipped', slot: 'mainHand' }
      : { container: next, x: 0, y: 0 };
    this.audio.playTick(0.9);
    this.syncSelectionToFocus();
  }

  // (RT) Quick Equip / Unequip focused item (or switch ring slot if ring)
  actionRightTrigger() {
    if (this.store.carry.length > 0) {
      this.store.toggleRingCompareSlot();
      this.audio.playTick(1.1);
      return;
    }
    const itemId = this._getFocusedItemId();
    if (itemId && this.store.quickEquipOrUnequip(itemId)) {
      this.audio.playEquip();
      this.syncSelectionToFocus();
    }
  }

  actionAutoSort() {
    const target = this.store.focusTarget?.container?.startsWith('stash-')
      ? `stash-${this.store.activeStashTab}`
      : 'backpack';
    this.callbacks.onTriggerAutoSort?.(target);
  }

  actionUndo() {
    if (this.store.undoLastRemoval()) {
      this.audio.playUndo();
    }
  }

  // Keyboard Gamepad Emulator handler
  _onKeyDown(e) {
    // Do not hijack typing in the search box (except F8 / Escape)!
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') {
      if (e.key === 'Escape') {
        document.activeElement.blur();
        return;
      }
      if (e.key !== 'F8') return;
      document.activeElement.blur();
    }

    // Global shortcut F8 or G toggles Keyboard Gamepad Emulator
    if (e.key === 'F8' || (e.key.toLowerCase() === 'g' && !e.ctrlKey && !e.metaKey && !e.altKey)) {
      e.preventDefault();
      this.store.setGamepadEmulator(!this.store.gamepadEmulatorEnabled);
      this.audio.playTick(1.2);
      this.store.toast(
        this.store.gamepadEmulatorEnabled
          ? '게임패드 흉내내기 켜짐 · WASD/방향키 이동 · Enter(A) 집기 · J(X 길게) 분해 · Q/E(LB/RB) 회전/탭'
          : '게임패드 흉내내기 꺼짐 · 키보드+마우스 모드로 돌아왔어요.',
        'info'
      );
      this.syncSelectionToFocus();
      return;
    }

    if (!this.store.gamepadEmulatorEnabled) return;

    const k = e.key.toLowerCase();
    const map = {
      arrowup: 'UP', w: 'UP',
      arrowdown: 'DOWN', s: 'DOWN',
      arrowleft: 'LEFT', a: 'LEFT',
      arrowright: 'RIGHT', d: 'RIGHT',
      enter: 'A', ' ': 'A',
      backspace: 'B', escape: 'B',
      i: 'Y',
      q: 'LB', e: 'RB',
      u: 'LT', o: 'RT',
      tab: 'START',
      z: 'SELECT',
    };

    if (k === 'j') {
      e.preventDefault();
      if (!e.repeat && !this.dismantleHold.active) {
        this.store.setInputMode('gamepad');
        this.startDismantleHold('emu');
      }
      return;
    }

    const btn = map[k];
    if (btn) {
      e.preventDefault();
      if (['UP', 'DOWN', 'LEFT', 'RIGHT'].includes(btn) || !e.repeat) {
        this.pressButton(btn);
      }
    }
  }

  _onKeyUp(e) {
    if (!this.store.gamepadEmulatorEnabled) return;
    if (e.key.toLowerCase() === 'j' && this.dismantleHold.active && this.dismantleHold.source === 'emu') {
      this.cancelDismantleHold();
    }
  }

  _loop(now) {
    // 1. Update Hold-to-Dismantle Radial Progress
    if (this.dismantleHold.active) {
      const elapsed = now - this.dismantleHold.startedAt;
      const prog = Math.min(1, elapsed / DISMANTLE_HOLD_MS);
      this.dismantleHold.progress = prog;
      this.audio.updateDismantleCharge(prog);
      this.callbacks.onDismantleProgress?.(this.dismantleHold.itemId, prog);

      if (prog >= 1) {
        const targetId = this.dismantleHold.itemId;
        this.dismantleHold.active = false;
        this.dismantleHold.progress = 0;
        this.dismantleHold.itemId = null;
        this.callbacks.onButtonFlash?.('X', false);
        this.callbacks.onDismantleProgress?.(targetId, 0);
        if (this.store.discardOrDismantle(targetId, 'dismantle')) {
          this.audio.playDismantleComplete();
          this.syncSelectionToFocus();
        }
      }
    }

    // 2. Poll Native Gamepad API (Standard Mapping)
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = Array.from(pads || []).find(p => p && p.connected);
    if (pad) {
      const pressed = pad.buttons.map(b => Boolean(b && b.pressed));
      const was = (idx) => Boolean(this.prevButtons[idx]);
      const edge = (idx) => pressed[idx] && !was(idx);

      // Detect any button/axis activity to switch into gamepad mode seamlessly
      const axX = pad.axes[0] || 0;
      const axY = pad.axes[1] || 0;
      let curDir = null;
      if (pressed[12] || axY < -0.45) curDir = 'UP';
      else if (pressed[13] || axY > 0.45) curDir = 'DOWN';
      else if (pressed[14] || axX < -0.45) curDir = 'LEFT';
      else if (pressed[15] || axX > 0.45) curDir = 'RIGHT';

      if (curDir) {
        if (this.dirHold.dir !== curDir) {
          this.dirHold = { dir: curDir, start: now, lastRepeat: now };
          this.pressButton(curDir);
        } else if (now - this.dirHold.start > 260 && now - this.dirHold.lastRepeat > 95) {
          this.dirHold.lastRepeat = now;
          this.pressButton(curDir);
        }
      } else {
        this.dirHold.dir = null;
      }

      if (edge(0)) this.pressButton('A');
      if (edge(1)) this.pressButton('B');
      if (edge(3)) this.pressButton('Y');
      if (edge(4)) this.pressButton('LB');
      if (edge(5)) this.pressButton('RB');
      if (edge(6)) this.pressButton('LT');
      if (edge(7)) this.pressButton('RT');
      if (edge(9)) this.pressButton('START');
      if (edge(8)) this.pressButton('SELECT');

      // Hold X (button 2) for dismantle!
      if (pressed[2] && !was(2)) {
        this.store.setInputMode('gamepad');
        this.startDismantleHold('gamepad');
      } else if (!pressed[2] && was(2) && this.dismantleHold.active && this.dismantleHold.source === 'gamepad') {
        this.cancelDismantleHold();
      }

      this.prevButtons = pressed;
    }

    this.rafId = requestAnimationFrame(this._loop);
  }
}
