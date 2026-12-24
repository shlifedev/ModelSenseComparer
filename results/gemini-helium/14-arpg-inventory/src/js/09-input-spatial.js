(function (global) {
  'use strict';

  const KILN = (global.KILN = global.KILN || {});
  const { EQUIP_SLOTS, getItemSize } = KILN.const;

  function initInput(store, renderer) {
    const { state } = store;

    let pointerState = null; // { id, pointerType, itemId, startX, startY, dragging, offsetY, holdTimer }
    let holdAnimFrame = null;
    let holdStart = 0;
    let holdTargetId = null;
    let holdKeyHeld = false;
    const HOLD_DURATION_MS = 650;

    // Real Web Gamepad polling state
    let lastPadDirs = { up: false, down: false, left: false, right: false };
    let lastPadBtns = {};
    let dirRepeatTimer = 0;
    let lastPadFrame = 0;

    function setModality(mod) {
      if (state.modality !== mod) {
        state.modality = mod;
        store.emit('modality');
      }
    }

    // ------------------------------------------------------------------
    // Spatial Focus Geometry (true 2D visible-layout matching!)
    // ------------------------------------------------------------------
    function collectFocusTargets() {
      const nodes = [...document.querySelectorAll('[data-focus-key]')];
      const out = [];
      for (const el of nodes) {
        const rect = el.getBoundingClientRect();
        if (rect.width < 4 || rect.height < 4) continue;
        // Skip clipped/off-screen hidden items inside hidden mobile tabs
        const style = global.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) === 0) continue;
        out.push({
          key: el.dataset.focusKey,
          el,
          rect,
          cx: rect.left + rect.width / 2,
          cy: rect.top + rect.height / 2,
        });
      }
      return out;
    }

    function ensureInitialFocus() {
      if (state.focusKey && document.querySelector(`[data-focus-key="${CSS.escape(state.focusKey)}"]`)) return;
      const firstBag = state.bag.placements[0];
      if (firstBag) state.focusKey = `bag:${firstBag.x}:${firstBag.y}`;
      else state.focusKey = 'bag:0:0';
    }

    function parseCellKey(key) {
      if (!key) return null;
      const parts = key.split(':');
      if (parts[0] === 'bag') return { zone: 'bag', tabIdx: 0, x: Number(parts[1]), y: Number(parts[2]) };
      if (parts[0] === 'stash') return { zone: 'stash', tabIdx: Number(parts[1]), x: Number(parts[2]), y: Number(parts[3]) };
      if (parts[0] === 'eq') return { zone: 'equip', slot: parts[1] };
      return null;
    }

    function itemAtCellKey(key) {
      const info = parseCellKey(key);
      if (!info) return null;
      if (info.zone === 'equip') return state.equipped[info.slot] || null;
      const container = store.getContainer(info.zone, info.tabIdx);
      if (!container) return null;
      for (const p of container.placements) {
        const it = state.items[p.itemId];
        if (!it) continue;
        const { w, h } = getItemSize(it);
        if (info.x >= p.x && info.x < p.x + w && info.y >= p.y && info.y < p.y + h) return it.id;
      }
      return null;
    }

    function syncCarryGhostToFocus() {
      if (!state.carried) return;
      const info = parseCellKey(state.focusKey);
      const anchor = state.items[state.carried.anchorId];
      if (!info || !anchor) {
        state.carried.ghost = null;
        return;
      }
      if (info.zone === 'equip') {
        const ok = KILN.const.isSlotCompatible(info.slot, anchor);
        state.carried.ghost = { zone: 'equip', slot: info.slot, status: ok ? (state.equipped[info.slot] ? 'swap' : 'valid') : 'invalid', overlapIds: [] };
      } else {
        const ev = store.evaluateGridDrop(info.zone, info.tabIdx, anchor, info.x, info.y, state.carried.ids);
        state.carried.ghost = { zone: info.zone, tabIdx: info.tabIdx, x: info.x, y: info.y, status: ev.status, overlapIds: ev.overlapIds };
      }
    }

    function moveFocus(dx, dy) {
      ensureInitialFocus();
      const targets = collectFocusTargets();
      if (!targets.length) return;
      const current = targets.find((t) => t.key === state.focusKey);

      // Special fast step when inside a grid and carrying/stepping cell-by-cell
      const curInfo = parseCellKey(state.focusKey);
      if (curInfo && (curInfo.zone === 'bag' || curInfo.zone === 'stash')) {
        const container = store.getContainer(curInfo.zone, curInfo.tabIdx);
        // When NOT carrying and stepping off an item, jump cleanly across its footprint!
        let nx = curInfo.x + dx;
        let ny = curInfo.y + dy;
        if (!state.carried) {
          const curItemId = itemAtCellKey(state.focusKey);
          if (curItemId) {
            const loc = store.findItemLocation(curItemId);
            const it = state.items[curItemId];
            if (loc && it && loc.zone === curInfo.zone) {
              const sz = getItemSize(it);
              if (dx > 0) nx = loc.x + sz.w;
              else if (dx < 0) nx = loc.x - 1;
              if (dy > 0) ny = loc.y + sz.h;
              else if (dy < 0) ny = loc.y - 1;
            }
          }
        }
        if (nx >= 0 && nx < container.cols && ny >= 0 && ny < container.rows) {
          const nextKey = curInfo.zone === 'bag' ? `bag:${nx}:${ny}` : `stash:${curInfo.tabIdx}:${nx}:${ny}`;
          focusKeyDirect(nextKey);
          return;
        }
      }

      if (!current) {
        focusKeyDirect(targets[0].key);
        return;
      }

      // True 2D spatial directional scoring across visible boxes (equip <-> bag <-> stash <-> tabs!)
      let best = null;
      let bestScore = Infinity;

      for (const cand of targets) {
        if (cand.key === current.key) continue;
        // Skip cells of the exact same item we are currently focused on when not carrying
        if (!state.carried) {
          const curItem = itemAtCellKey(current.key);
          const candItem = itemAtCellKey(cand.key);
          if (curItem && candItem && curItem === candItem) continue;
        }

        const vx = cand.cx - current.cx;
        const vy = cand.cy - current.cy;

        // Primary axis must be positive in direction pressed
        const primary = dx !== 0 ? vx * Math.sign(dx) : vy * Math.sign(dy);
        const ortho = dx !== 0 ? Math.abs(vy) : Math.abs(vx);
        if (primary < 8) continue;

        // Overlap bonus on perpendicular axis matches natural eye expectations!
        const overlapsOrtho =
          dx !== 0
            ? cand.rect.bottom > current.rect.top + 2 && cand.rect.top < current.rect.bottom - 2
            : cand.rect.right > current.rect.left + 2 && cand.rect.left < current.rect.right - 2;

        const score = primary + ortho * (overlapsOrtho ? 0.55 : 2.15);
        if (score < bestScore) {
          bestScore = score;
          best = cand;
        }
      }

      if (best) {
        focusKeyDirect(best.key);
      }
    }

    function focusKeyDirect(key) {
      state.focusKey = key;
      const itemId = itemAtCellKey(key);
      if (itemId && !state.carried) {
        state.selectedId = itemId;
      }
      syncCarryGhostToFocus();
      KILN.audio.tick();
      store.emit('focus');
      const el = document.querySelector(`[data-focus-key="${CSS.escape(key)}"]`);
      if (el && el.scrollIntoView) {
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    }

    function gamepadActionA() {
      ensureInitialFocus();
      const key = state.focusKey;
      if (!key) return;

      // Button / Tab focusables
      if (key.startsWith('tab:')) {
        state.activeStashTab = Number(key.split(':')[1]);
        KILN.audio.tick();
        store.emit('tab');
        return;
      }
      if (key.startsWith('act:')) {
        const el = document.querySelector(`[data-focus-key="${CSS.escape(key)}"]`);
        if (el) el.click();
        return;
      }

      const info = parseCellKey(key);
      if (!info) return;

      if (state.carried) {
        if (info.zone === 'equip') {
          store.equipItem(state.carried.anchorId, info.slot);
        } else {
          store.dropCarriedOnGrid(info.zone, info.tabIdx, info.x, info.y);
        }
        syncCarryGhostToFocus();
        return;
      }

      const itemId = itemAtCellKey(key);
      if (!itemId) return;
      if (state.multiMode) {
        store.toggleMultiSelect(itemId);
      } else {
        store.startCarry(itemId);
        syncCarryGhostToFocus();
      }
    }

    function gamepadActionB() {
      if (state.carried) {
        store.cancelCarry(true);
        KILN.audio.tick();
        return;
      }
      if (state.multiSelectIds.length > 0) {
        store.clearMultiSelect();
        return;
      }
      if (state.showTrashDrawer) {
        state.showTrashDrawer = false;
        store.emit('ui');
        return;
      }
      if (state.searchQuery) {
        store.setSearch('');
        const si = document.getElementById('searchInput');
        if (si) si.value = '';
        return;
      }
    }

    function gamepadActionY() {
      const targetId = state.carried ? state.carried.anchorId : itemAtCellKey(state.focusKey) || state.selectedId;
      if (targetId) {
        store.rotateItem(targetId);
        syncCarryGhostToFocus();
      }
    }

    function cycleStashTab(delta) {
      state.activeStashTab = (state.activeStashTab + delta + 4) % 4;
      KILN.audio.tick();
      store.emit('tab');
    }

    // ------------------------------------------------------------------
    // Hold-to-Salvage (radial progress ring + rising audio grind!)
    // ------------------------------------------------------------------
    function startHoldSalvage(targetId) {
      if (!targetId || !state.items[targetId]) return;
      if (holdTargetId === targetId && holdAnimFrame) return;
      holdTargetId = targetId;
      holdStart = performance.now();
      state.holdTargetId = targetId;
      state.holdProgress = 0;

      const tick = (now) => {
        if (!holdTargetId) return;
        const p = Math.min(1, (now - holdStart) / HOLD_DURATION_MS);
        state.holdProgress = p;
        KILN.audio.updateHold(p);
        renderer.updateHoldOverlay(holdTargetId, p);
        if (p >= 1) {
          const victim = holdTargetId;
          stopHoldSalvage();
          store.discardItem(victim, '분해');
          return;
        }
        holdAnimFrame = requestAnimationFrame(tick);
      };
      holdAnimFrame = requestAnimationFrame(tick);
    }

    function stopHoldSalvage() {
      if (holdAnimFrame) {
        cancelAnimationFrame(holdAnimFrame);
        holdAnimFrame = null;
      }
      holdTargetId = null;
      state.holdTargetId = null;
      state.holdProgress = 0;
      KILN.audio.stopHold();
      renderer.updateHoldOverlay(null, 0);
    }

    // ------------------------------------------------------------------
    // Unified Pointer Events (Mouse + Touch — zero bolted-on feel!)
    // ------------------------------------------------------------------
    function hitGridCell(clientX, clientY, carryItem) {
      const gridEls = document.querySelectorAll('.inv-grid[data-zone]');
      for (const gridEl of gridEls) {
        const rect = gridEl.getBoundingClientRect();
        if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) continue;
        const cols = Number(gridEl.dataset.cols);
        const rows = Number(gridEl.dataset.rows);
        const cellW = rect.width / cols;
        const cellH = rect.height / rows;
        const sz = carryItem ? getItemSize(carryItem) : { w: 1, h: 1 };
        let x = Math.floor((clientX - rect.left) / cellW - (sz.w - 1) * 0.35);
        let y = Math.floor((clientY - rect.top) / cellH - (sz.h - 1) * 0.35);
        x = Math.max(0, Math.min(cols - sz.w, x));
        y = Math.max(0, Math.min(rows - sz.h, y));
        return {
          zone: gridEl.dataset.zone,
          tabIdx: Number(gridEl.dataset.tabIdx || 0),
          x,
          y,
        };
      }
      return null;
    }

    function hitEquipSlot(clientX, clientY) {
      const slots = document.querySelectorAll('.equip-slot[data-slot]');
      for (const el of slots) {
        const rect = el.getBoundingClientRect();
        if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) {
          return el.dataset.slot;
        }
      }
      return null;
    }

    function updateGhostFromPoint(clientX, clientY) {
      if (!state.carried) return;
      const anchor = state.items[state.carried.anchorId];
      if (!anchor) return;
      const isTouch = state.modality === 'touch';
      const py = isTouch ? clientY - 34 : clientY; // Lift preview above thumb!

      const slotHit = hitEquipSlot(clientX, py);
      if (slotHit && state.carried.ids.length === 1) {
        const ok = KILN.const.isSlotCompatible(slotHit, anchor);
        state.carried.ghost = {
          zone: 'equip',
          slot: slotHit,
          status: ok ? (state.equipped[slotHit] ? 'swap' : 'valid') : 'invalid',
          overlapIds: [],
        };
        renderer.renderGhost(state.carried.ghost, clientX, py);
        return;
      }

      const cellHit = hitGridCell(clientX, py, state.carried.ids.length === 1 ? anchor : null);
      if (cellHit) {
        if (state.carried.ids.length > 1) {
          state.carried.ghost = { zone: cellHit.zone, tabIdx: cellHit.tabIdx, x: cellHit.x, y: cellHit.y, status: 'valid', overlapIds: [] };
        } else {
          const ev = store.evaluateGridDrop(cellHit.zone, cellHit.tabIdx, anchor, cellHit.x, cellHit.y, state.carried.ids);
          state.carried.ghost = { ...cellHit, status: ev.status, overlapIds: ev.overlapIds };
        }
        renderer.renderGhost(state.carried.ghost, clientX, py);
        return;
      }

      state.carried.ghost = null;
      renderer.renderGhost(null, clientX, py);
    }

    document.addEventListener('pointerdown', (ev) => {
      if (ev.target.closest('input, textarea, select')) return;
      if (state.demoActive && ev.isTrusted) renderer.stopDemo && renderer.stopDemo();

      if (ev.pointerType === 'touch') setModality('touch');
      else setModality('kbm');

      // Right-click quick equip or transfer
      if (ev.button === 2) {
        const itemEl = ev.target.closest('[data-item-id]');
        if (itemEl) {
          ev.preventDefault();
          const itemId = itemEl.dataset.itemId;
          const loc = store.findItemLocation(itemId);
          if (loc && loc.zone === 'equip') store.unequipItem(loc.slot);
          else if (ev.shiftKey) store.quickTransfer(itemId);
          else if (!state.items[itemId].isGem) store.equipItem(itemId);
          else store.quickTransfer(itemId);
        }
        return;
      }

      const itemEl = ev.target.closest('[data-item-id]');
      if (!itemEl) {
        // Clicking empty cell while carrying via click-pickup places item
        if (state.carried && ev.target.closest('.inv-grid, .equip-slot')) {
          const isTouch = ev.pointerType === 'touch';
          const py = isTouch ? ev.clientY - 34 : ev.clientY;
          const slotHit = hitEquipSlot(ev.clientX, py);
          if (slotHit) store.equipItem(state.carried.anchorId, slotHit);
          else {
            const cellHit = hitGridCell(ev.clientX, py, state.items[state.carried.anchorId]);
            if (cellHit) store.dropCarriedOnGrid(cellHit.zone, cellHit.tabIdx, cellHit.x, cellHit.y);
          }
          renderer.renderGhost(null, 0, 0);
        }
        return;
      }

      const itemId = itemEl.dataset.itemId;

      // Multi-select toggle (Shift/Ctrl/Meta + click OR Multi mode)
      if ((ev.shiftKey || ev.ctrlKey || ev.metaKey || state.multiMode) && !state.carried) {
        ev.preventDefault();
        store.toggleMultiSelect(itemId);
        return;
      }

      // Already carrying? Drop directly onto clicked item (swap / socket!)
      if (state.carried && state.carried.anchorId !== itemId) {
        ev.preventDefault();
        const loc = store.findItemLocation(itemId);
        if (loc && loc.zone === 'equip') store.equipItem(state.carried.anchorId, loc.slot);
        else if (loc) store.dropCarriedOnGrid(loc.zone, loc.tabIdx, loc.x, loc.y);
        renderer.renderGhost(null, 0, 0);
        return;
      }

      pointerState = {
        pointerId: ev.pointerId,
        pointerType: ev.pointerType,
        itemId,
        startX: ev.clientX,
        startY: ev.clientY,
        dragging: false,
      };
    });

    document.addEventListener('pointermove', (ev) => {
      if (ev.pointerType === 'mouse' && !state.gamepadEmu && state.modality !== 'kbm' && !state.demoActive) {
        setModality('kbm');
      }

      if (pointerState && ev.pointerId === pointerState.pointerId) {
        const dist = Math.hypot(ev.clientX - pointerState.startX, ev.clientY - pointerState.startY);
        const threshold = pointerState.pointerType === 'touch' ? 9 : 5;
        if (!pointerState.dragging && dist > threshold) {
          pointerState.dragging = true;
          store.startCarry(pointerState.itemId);
        }
        if (pointerState.dragging && state.carried) {
          updateGhostFromPoint(ev.clientX, ev.clientY);
        }
        return;
      }

      if (state.carried && !state.demoActive) {
        updateGhostFromPoint(ev.clientX, ev.clientY);
        return;
      }

      const itemEl = ev.target.closest('[data-item-id]');
      const hoverId = itemEl ? itemEl.dataset.itemId : null;
      if (hoverId !== state.hoveredId) {
        state.hoveredId = hoverId;
        if (hoverId) {
          state.selectedId = hoverId;
          store.emit('hover');
        }
      }
    });

    document.addEventListener('pointerup', (ev) => {
      if (!pointerState || ev.pointerId !== pointerState.pointerId) return;
      const ps = pointerState;
      pointerState = null;

      if (ps.dragging && state.carried) {
        const py = ps.pointerType === 'touch' ? ev.clientY - 34 : ev.clientY;
        const slotHit = hitEquipSlot(ev.clientX, py);
        if (slotHit && state.carried.ids.length === 1) {
          store.equipItem(state.carried.anchorId, slotHit);
        } else {
          const cellHit = hitGridCell(ev.clientX, py, state.carried.ids.length === 1 ? state.items[state.carried.anchorId] : null);
          if (cellHit) store.dropCarriedOnGrid(cellHit.zone, cellHit.tabIdx, cellHit.x, cellHit.y);
          else store.cancelCarry(true);
        }
        renderer.renderGhost(null, 0, 0);
      } else if (ps.itemId && state.selectedId !== ps.itemId) {
        state.selectedId = ps.itemId;
        store.emit('select');
      }
    });

    document.addEventListener('pointercancel', () => {
      if (pointerState && pointerState.dragging) {
        store.cancelCarry(true);
        renderer.renderGhost(null, 0, 0);
      }
      pointerState = null;
      stopHoldSalvage();
    });

    document.addEventListener('contextmenu', (ev) => {
      if (ev.target.closest('[data-item-id], .inv-grid, .equip-slot')) {
        ev.preventDefault();
      }
    });

    // Double-click equips / transfers quickly
    document.addEventListener('dblclick', (ev) => {
      const itemEl = ev.target.closest('[data-item-id]');
      if (!itemEl) return;
      const id = itemEl.dataset.itemId;
      const loc = store.findItemLocation(id);
      if (!loc) return;
      if (loc.zone === 'equip') store.unequipItem(loc.slot);
      else if (state.items[id] && !state.items[id].isGem) store.equipItem(id);
      else store.quickTransfer(id);
    });

    // Hold-to-salvage button support (mouse + touch!)
    document.addEventListener('pointerdown', (ev) => {
      const holdBtn = ev.target.closest('[data-hold-salvage]');
      if (!holdBtn) return;
      ev.preventDefault();
      const targetId = holdBtn.dataset.holdSalvage || state.selectedId;
      if (targetId) startHoldSalvage(targetId);
    });
    document.addEventListener('pointerup', () => {
      if (holdTargetId && !holdKeyHeld) stopHoldSalvage();
    });

    // ------------------------------------------------------------------
    // Keyboard + Gamepad Emulation Mode!
    // ------------------------------------------------------------------
    document.addEventListener('keydown', (ev) => {
      if (state.demoActive && ev.isTrusted && ev.key !== 'F9') {
        renderer.stopDemo && renderer.stopDemo();
      }

      const inInput = Boolean(ev.target.closest('input, textarea, select'));
      if (inInput) {
        if (ev.key === 'Escape') {
          ev.target.blur();
        }
        return;
      }

      // Global shortcuts (work in both KBM & emu)
      if ((ev.ctrlKey || ev.metaKey) && (ev.key.toLowerCase() === 'z')) {
        ev.preventDefault();
        store.undoDiscard(0);
        return;
      }
      if (ev.key === '/') {
        ev.preventDefault();
        const si = document.getElementById('searchInput');
        if (si) si.focus();
        return;
      }
      if (ev.key === 'F9' || (!ev.ctrlKey && !ev.metaKey && ev.key.toLowerCase() === 'g')) {
        ev.preventDefault();
        toggleGamepadEmu();
        return;
      }

      // Gamepad Emulation mappings
      if (state.gamepadEmu) {
        setModality('gamepad');
        const k = ev.key.toLowerCase();
        if (ev.key === 'ArrowLeft' || k === 'a') { ev.preventDefault(); moveFocus(-1, 0); return; }
        if (ev.key === 'ArrowRight' || k === 'd') { ev.preventDefault(); moveFocus(1, 0); return; }
        if (ev.key === 'ArrowUp' || k === 'w') { ev.preventDefault(); moveFocus(0, -1); return; }
        if (ev.key === 'ArrowDown' || k === 's') { ev.preventDefault(); moveFocus(0, 1); return; }
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); gamepadActionA(); return; }
        if (ev.key === 'Escape' || ev.key === 'Backspace') { ev.preventDefault(); gamepadActionB(); return; }
        if (k === 'y' || k === 'r') { ev.preventDefault(); gamepadActionY(); return; }
        if (k === 'q') { ev.preventDefault(); cycleStashTab(-1); return; }
        if (k === 'e') { ev.preventDefault(); cycleStashTab(1); return; }
        if (k === 'c') { ev.preventDefault(); renderer.runAnimatedSort('bag', 0); return; }
        if (k === 'v') { ev.preventDefault(); state.multiMode = !state.multiMode; store.emit('ui'); return; }
        if (k === 'x') {
          ev.preventDefault();
          if (!holdKeyHeld) {
            holdKeyHeld = true;
            const targetId = state.carried ? state.carried.anchorId : itemAtCellKey(state.focusKey) || state.selectedId;
            if (targetId) startHoldSalvage(targetId);
          }
          return;
        }
      }

      // Standard KBM shortcuts
      setModality('kbm');
      const k = ev.key.toLowerCase();
      if (k === 'r') {
        const target = state.carried ? state.carried.anchorId : state.hoveredId || state.selectedId;
        if (target) {
          ev.preventDefault();
          store.rotateItem(target);
          if (state.carried) renderer.renderGhost(state.carried.ghost);
        }
      } else if (k === 'u') {
        ev.preventDefault();
        store.undoDiscard(0);
      } else if (k === 'm') {
        state.multiMode = !state.multiMode;
        store.pushToast(state.multiMode ? '다중 집기 모드 켜짐' : '다중 집기 모드 꺼짐', 'info');
        store.emit('ui');
      } else if (k === 'escape') {
        gamepadActionB();
      } else if (ev.key === 'Delete' || ev.key === 'Backspace') {
        if (state.selectedId && !state.carried) {
          ev.preventDefault();
          store.discardItem(state.selectedId, '버림');
        }
      } else if (ev.key === 'Tab') {
        const item = state.selectedId ? state.items[state.selectedId] : null;
        if (item && item.slotType === 'ring') {
          ev.preventDefault();
          state.preferredRingSlot = state.preferredRingSlot === 'ring1' ? 'ring2' : 'ring1';
          store.emit('compare');
        }
      } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight' || ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
        ev.preventDefault();
        const map = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        const [dx, dy] = map[ev.key];
        moveFocus(dx, dy);
      }
    });

    document.addEventListener('keyup', (ev) => {
      if (ev.key.toLowerCase() === 'x' && holdKeyHeld) {
        holdKeyHeld = false;
        stopHoldSalvage();
      }
    });

    function toggleGamepadEmu(force) {
      const next = typeof force === 'boolean' ? force : !state.gamepadEmu;
      state.gamepadEmu = next;
      if (next) {
        setModality('gamepad');
        ensureInitialFocus();
        store.pushToast('게임패드 모의 모드 켜짐 — 방향키 이동 · Enter 집기 · X 길게 분해', 'info');
      } else {
        setModality('kbm');
        stopHoldSalvage();
        store.pushToast('게임패드 모의 모드 꺼짐', 'info');
      }
      store.emit('modality');
    }

    // ------------------------------------------------------------------
    // Real Hardware Web Gamepad API Polling
    // ------------------------------------------------------------------
    function pollGamepad(now) {
      const pads = global.navigator && global.navigator.getGamepads ? global.navigator.getGamepads() : [];
      const pad = pads && [...pads].find((p) => p && p.connected);
      if (pad) {
        const dt = now - lastPadFrame;
        lastPadFrame = now;
        const axX = pad.axes[0] || 0;
        const axY = pad.axes[1] || 0;
        const dirs = {
          up: Boolean(pad.buttons[12]?.pressed) || axY < -0.55,
          down: Boolean(pad.buttons[13]?.pressed) || axY > 0.55,
          left: Boolean(pad.buttons[14]?.pressed) || axX < -0.55,
          right: Boolean(pad.buttons[15]?.pressed) || axX > 0.55,
        };
        const anyDir = dirs.up || dirs.down || dirs.left || dirs.right;
        const anyBtn = pad.buttons.some((b) => b && b.pressed);
        if (anyDir || anyBtn) setModality('gamepad');

        const changedDir =
          dirs.up !== lastPadDirs.up || dirs.down !== lastPadDirs.down || dirs.left !== lastPadDirs.left || dirs.right !== lastPadDirs.right;
        if (anyDir) {
          dirRepeatTimer = changedDir ? 260 : dirRepeatTimer - dt;
          if (changedDir || dirRepeatTimer <= 0) {
            if (dirs.left) moveFocus(-1, 0);
            else if (dirs.right) moveFocus(1, 0);
            else if (dirs.up) moveFocus(0, -1);
            else if (dirs.down) moveFocus(0, 1);
            if (!changedDir) dirRepeatTimer = 115;
          }
        }
        lastPadDirs = dirs;

        const btnEdge = (idx) => {
          const pressed = Boolean(pad.buttons[idx]?.pressed);
          const was = Boolean(lastPadBtns[idx]);
          lastPadBtns[idx] = pressed;
          return pressed && !was;
        };

        if (btnEdge(0)) gamepadActionA(); // A
        if (btnEdge(1)) gamepadActionB(); // B
        if (btnEdge(3)) gamepadActionY(); // Y
        if (btnEdge(4)) cycleStashTab(-1); // LB
        if (btnEdge(5)) cycleStashTab(1); // RB
        if (btnEdge(6)) renderer.runAnimatedSort('bag', 0); // LT
        if (btnEdge(7)) { state.multiMode = !state.multiMode; store.emit('ui'); } // RT

        const xPressed = Boolean(pad.buttons[2]?.pressed);
        if (xPressed) {
          const targetId = state.carried ? state.carried.anchorId : itemAtCellKey(state.focusKey) || state.selectedId;
          if (targetId) startHoldSalvage(targetId);
        } else if (lastPadBtns[2]) {
          stopHoldSalvage();
        }
        lastPadBtns[2] = xPressed;
      }
      requestAnimationFrame(pollGamepad);
    }
    requestAnimationFrame(pollGamepad);

    return {
      setModality,
      moveFocus,
      focusKeyDirect,
      gamepadActionA,
      gamepadActionB,
      gamepadActionY,
      cycleStashTab,
      startHoldSalvage,
      stopHoldSalvage,
      toggleGamepadEmu,
      updateGhostFromPoint,
      itemAtCellKey,
      ensureInitialFocus,
    };
  }

  KILN.input = { initInput };
})(window);
