(function (global) {
  'use strict';

  const KILN = (global.KILN = global.KILN || {});
  const { EQUIP_SLOTS, getItemSize, isSlotCompatible } = KILN.const;

  function createStore(initial) {
    const state = {
      seed: initial.seed,
      items: initial.items,
      equipped: initial.equipped,
      bag: initial.bag,
      stash: initial.stash,
      activeStashTab: 0,

      // UI / Interaction state
      selectedId: null, // Inspected item
      hoveredId: null,
      preferredRingSlot: null, // 'ring1' | 'ring2' | null (auto-recommend)
      multiSelectIds: [],
      multiMode: false,

      // Carried item(s) (mouse drag OR gamepad carry OR click-pickup)
      carried: null, // { ids: [id,...], anchorId, from: { zone, tabIdx, x, y, slot, rotated }, ghost: { zone, tabIdx, x, y, slot, status, overlapIds } }

      // Discard / Undo stack
      discarded: [], // [{ item, origin, reason, timestamp }]

      // Search
      searchQuery: '',
      parsedSearch: { raw: '', active: false, chips: [] },

      // Modality & preferences
      modality: 'kbm', // 'kbm' | 'gamepad' | 'touch'
      gamepadEmu: false,
      fontScale: 0, // 0=보통, 1=크게, 2=아주 크게
      sortMode: 'compact', // 'compact' | 'type' | 'rarity'
      mobileTab: 'bag', // 'equip' | 'bag' | 'stash' | 'compare'
      contrastBoost: false,
      showTrashDrawer: false,

      // Focus (gamepad spatial navigation)
      focusKey: null, // e.g. 'bag:0:0', 'eq:mainhand', 'stash:0:2:1', 'tab:1', 'act:sort'
      holdProgress: 0, // 0..1 hold-to-salvage ring
      holdTargetId: null,

      // Ephemeral UI feedback
      toasts: [],
      lastSortSummary: null,
      demoActive: false,
      demoCaption: '',
      demoStep: '',
    };

    const listeners = new Set();
    let toastSeq = 1;

    function emit(reason = 'change') {
      for (const fn of listeners) fn(state, reason);
    }

    function subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }

    function pushToast(text, kind = 'info', undoAction = false) {
      const id = toastSeq++;
      state.toasts = [{ id, text, kind, undoAction }, ...state.toasts].slice(0, 3);
      emit('toast');
      setTimeout(() => {
        const before = state.toasts.length;
        state.toasts = state.toasts.filter((t) => t.id !== id);
        if (state.toasts.length !== before) emit('toast');
      }, undoAction ? 5500 : 3000);
    }

    function getContainer(zone, tabIdx) {
      if (zone === 'bag') return state.bag;
      if (zone === 'stash') return state.stash[tabIdx ?? state.activeStashTab];
      return null;
    }

    function buildMatrix(container, excludeIds = []) {
      const excl = new Set(excludeIds);
      const matrix = Array.from({ length: container.rows }, () => Array(container.cols).fill(null));
      for (const p of container.placements) {
        if (excl.has(p.itemId)) continue;
        const it = state.items[p.itemId];
        if (!it) continue;
        const { w, h } = getItemSize(it);
        for (let dy = 0; dy < h; dy++) {
          for (let dx = 0; dx < w; dx++) {
            const tx = p.x + dx;
            const ty = p.y + dy;
            if (tx >= 0 && ty >= 0 && tx < container.cols && ty < container.rows) {
              matrix[ty][tx] = it.id;
            }
          }
        }
      }
      return matrix;
    }

    function findItemLocation(itemId) {
      for (const s of EQUIP_SLOTS) {
        if (state.equipped[s.id] === itemId) return { zone: 'equip', slot: s.id };
      }
      const bp = state.bag.placements.find((p) => p.itemId === itemId);
      if (bp) return { zone: 'bag', x: bp.x, y: bp.y };
      for (let t = 0; t < state.stash.length; t++) {
        const sp = state.stash[t].placements.find((p) => p.itemId === itemId);
        if (sp) return { zone: 'stash', tabIdx: t, x: sp.x, y: sp.y };
      }
      return null;
    }

    function removeFromLocation(itemId) {
      for (const s of EQUIP_SLOTS) {
        if (state.equipped[s.id] === itemId) {
          delete state.equipped[s.id];
          return { zone: 'equip', slot: s.id };
        }
      }
      const bi = state.bag.placements.findIndex((p) => p.itemId === itemId);
      if (bi >= 0) {
        const [p] = state.bag.placements.splice(bi, 1);
        return { zone: 'bag', x: p.x, y: p.y };
      }
      for (let t = 0; t < state.stash.length; t++) {
        const si = state.stash[t].placements.findIndex((p) => p.itemId === itemId);
        if (si >= 0) {
          const [p] = state.stash[t].placements.splice(si, 1);
          return { zone: 'stash', tabIdx: t, x: p.x, y: p.y };
        }
      }
      return null;
    }

    function evaluateGridDrop(zone, tabIdx, item, x, y, excludeIds = []) {
      const container = getContainer(zone, tabIdx);
      if (!container || !item) return { status: 'invalid', overlapIds: [] };
      const { w, h } = getItemSize(item);
      if (x < 0 || y < 0 || x + w > container.cols || y + h > container.rows) {
        return { status: 'invalid', overlapIds: [] };
      }
      const matrix = buildMatrix(container, excludeIds);
      const overlaps = new Set();
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          const occ = matrix[y + dy][x + dx];
          if (occ) overlaps.add(occ);
        }
      }
      const overlapIds = [...overlaps];
      if (overlapIds.length === 0) return { status: 'valid', overlapIds: [] };
      if (overlapIds.length === 1) {
        const target = state.items[overlapIds[0]];
        // Socketing preview! Dragging a gem onto an item with an empty socket
        if (item.isGem && target && !target.isGem && target.sockets.length < target.maxSockets) {
          return { status: 'socket', overlapIds };
        }
        return { status: 'swap', overlapIds };
      }
      return { status: 'invalid', overlapIds };
    }

    function findFreeSpotIn(zone, tabIdx, item, excludeIds = []) {
      const container = getContainer(zone, tabIdx);
      if (!container || !item) return null;
      const matrix = buildMatrix(container, excludeIds);
      const orients = [
        { w: getItemSize(item).w, h: getItemSize(item).h, rotated: Boolean(item.rotated) },
        ...(item.w !== item.h
          ? [{ w: getItemSize(item).h, h: getItemSize(item).w, rotated: !item.rotated }]
          : []),
      ];
      for (const o of orients) {
        for (let y = 0; y <= container.rows - o.h; y++) {
          for (let x = 0; x <= container.cols - o.w; x++) {
            let ok = true;
            for (let dy = 0; dy < o.h && ok; dy++) {
              for (let dx = 0; dx < o.w; dx++) {
                if (matrix[y + dy][x + dx]) {
                  ok = false;
                  break;
                }
              }
            }
            if (ok) return { x, y, rotated: o.rotated };
          }
        }
      }
      return null;
    }

    function canDropAt(zone, tabIdx, item, x, y, excludeIds = []) {
      const res = evaluateGridDrop(zone, tabIdx, item, x, y, excludeIds);
      return res.status === 'valid';
    }

    function placeInGrid(zone, tabIdx, itemId, x, y, rotated) {
      const container = getContainer(zone, tabIdx);
      const item = state.items[itemId];
      if (!container || !item) return false;
      if (typeof rotated === 'boolean') item.rotated = rotated;
      container.placements.push({ itemId, x, y });
      return true;
    }

    function startCarry(anchorId, extraIds = null) {
      const loc = findItemLocation(anchorId);
      if (!loc) return false;
      const item = state.items[anchorId];
      const ids = extraIds && extraIds.length > 0 && extraIds.includes(anchorId)
        ? [...extraIds]
        : state.multiSelectIds.includes(anchorId) && state.multiSelectIds.length > 1
          ? [...state.multiSelectIds]
          : [anchorId];
      state.carried = {
        ids,
        anchorId,
        from: { ...loc, rotated: Boolean(item.rotated) },
        ghost: null,
      };
      state.selectedId = anchorId;
      KILN.audio.pickup(item);
      emit('carry');
      return true;
    }

    function cancelCarry(restoreRotation = true) {
      if (!state.carried) return false;
      if (restoreRotation && state.carried.ids.length === 1) {
        const it = state.items[state.carried.anchorId];
        if (it && state.carried.from) it.rotated = Boolean(state.carried.from.rotated);
      }
      state.carried = null;
      emit('carry');
      return true;
    }

    function rotateItem(itemId) {
      const item = state.items[itemId];
      if (!item || item.w === item.h) {
        if (item) pushToast('정사각형 아이템은 회전해도 모양이 같아요.', 'info');
        return false;
      }

      // If currently carrying this item, rotate freely in-hand!
      if (state.carried && state.carried.anchorId === itemId && state.carried.ids.length === 1) {
        item.rotated = !item.rotated;
        KILN.audio.rotate();
        emit('rotate');
        return true;
      }

      const loc = findItemLocation(itemId);
      if (!loc || loc.zone === 'equip') {
        item.rotated = !item.rotated;
        KILN.audio.rotate();
        emit('rotate');
        return true;
      }

      const container = getContainer(loc.zone, loc.tabIdx);
      const prevRot = item.rotated;
      item.rotated = !prevRot;

      // Try in-place first, then gentle nearby nudge (-1..+1)
      const candidates = [
        { x: loc.x, y: loc.y },
        { x: loc.x - 1, y: loc.y },
        { x: loc.x, y: loc.y - 1 },
        { x: loc.x - 1, y: loc.y - 1 },
        { x: loc.x + 1, y: loc.y },
      ];
      for (const c of candidates) {
        if (canDropAt(loc.zone, loc.tabIdx, item, c.x, c.y, [item.id])) {
          const p = container.placements.find((pl) => pl.itemId === item.id);
          p.x = c.x;
          p.y = c.y;
          KILN.audio.rotate();
          emit('rotate');
          return true;
        }
      }

      // Restore if no room
      item.rotated = prevRot;
      KILN.audio.invalid();
      pushToast('회전할 공간이 부족해요. 옆으로 살짝 옮겨 주세요.', 'warn');
      emit('invalid');
      return false;
    }

    function socketGemInto(gemId, targetItemId) {
      const gem = state.items[gemId];
      const target = state.items[targetItemId];
      if (!gem || !gem.isGem || !target || target.isGem) return false;
      if (target.sockets.length >= target.maxSockets) {
        KILN.audio.invalid();
        pushToast('빈 소켓이 없어요.', 'warn');
        return false;
      }
      removeFromLocation(gemId);
      delete state.items[gemId];
      target.sockets.push(gem);
      state.carried = null;
      state.multiSelectIds = state.multiSelectIds.filter((id) => id !== gemId);
      state.selectedId = targetItemId;
      KILN.audio.socket();
      pushToast(`[${gem.name}]을(를) [${target.name}]에 박았어요.`, 'ok');
      emit('socket');
      return true;
    }

    function unsocketGem(targetItemId, socketIndex) {
      const target = state.items[targetItemId];
      if (!target || !target.sockets[socketIndex]) return false;
      const gem = target.sockets[socketIndex];
      const spot = findFreeSpotIn('bag', 0, gem);
      if (!spot) {
        KILN.audio.invalid();
        pushToast('보석을 뺄 가방 빈칸이 없어요.', 'warn');
        return false;
      }
      target.sockets.splice(socketIndex, 1);
      state.items[gem.id] = gem;
      placeInGrid('bag', 0, gem.id, spot.x, spot.y, false);
      KILN.audio.pickup(gem);
      pushToast(`[${gem.name}]을(를) 가방으로 분리했어요.`, 'ok');
      emit('unsocket');
      return true;
    }

    function dropCarriedOnGrid(zone, tabIdx, x, y) {
      if (!state.carried) return false;
      const ids = state.carried.ids;
      const anchor = state.items[state.carried.anchorId];
      if (!anchor) return false;

      // Multi-item bundle transfer! Pack all selected items starting near (x,y)
      if (ids.length > 1) {
        const origins = ids.map((id) => ({ id, loc: findItemLocation(id), rot: Boolean(state.items[id]?.rotated) }));
        const validIds = origins.filter((o) => o.loc && state.items[o.id]).map((o) => o.id);
        // Remove all temporarily
        for (const id of validIds) removeFromLocation(id);

        const placedNow = [];
        let allPlaced = true;
        for (const id of validIds) {
          const it = state.items[id];
          let spot = null;
          if (placedNow.length === 0 && canDropAt(zone, tabIdx, it, x, y)) {
            spot = { x, y, rotated: it.rotated };
          } else {
            spot = findFreeSpotIn(zone, tabIdx, it);
          }
          if (!spot) {
            allPlaced = false;
            break;
          }
          placeInGrid(zone, tabIdx, id, spot.x, spot.y, spot.rotated);
          placedNow.push(id);
        }

        if (!allPlaced) {
          // Roll back cleanly!
          for (const id of placedNow) removeFromLocation(id);
          for (const o of origins) {
            if (!o.loc) continue;
            state.items[o.id].rotated = o.rot;
            if (o.loc.zone === 'equip') state.equipped[o.loc.slot] = o.id;
            else placeInGrid(o.loc.zone, o.loc.tabIdx, o.id, o.loc.x, o.loc.y, o.rot);
          }
          KILN.audio.invalid();
          pushToast('선택한 물건을 모두 놓을 공간이 부족해요.', 'warn');
          state.carried = null;
          emit('invalid');
          return false;
        }

        state.carried = null;
        state.multiSelectIds = [];
        KILN.audio.sortCascade(validIds.length);
        pushToast(`${validIds.length}개 아이템을 함께 옮겼어요.`, 'ok');
        emit('move_multi');
        return true;
      }

      // Single item drop / swap / socket
      const evalRes = evaluateGridDrop(zone, tabIdx, anchor, x, y, [anchor.id]);
      if (evalRes.status === 'invalid') {
        KILN.audio.invalid();
        pushToast('겹치는 물건이 많거나 칸을 벗어났어요.', 'warn');
        emit('invalid');
        return false;
      }
      if (evalRes.status === 'socket') {
        return socketGemInto(anchor.id, evalRes.overlapIds[0]);
      }

      const from = state.carried.from;
      const fromLoc = removeFromLocation(anchor.id);

      if (evalRes.status === 'valid') {
        placeInGrid(zone, tabIdx, anchor.id, x, y, anchor.rotated);
        state.carried = null;
        state.selectedId = anchor.id;
        KILN.audio.place(anchor);
        emit('place');
        return true;
      }

      // SWAP with single overlapping item!
      const otherId = evalRes.overlapIds[0];
      const other = state.items[otherId];
      const otherLoc = removeFromLocation(otherId);
      placeInGrid(zone, tabIdx, anchor.id, x, y, anchor.rotated);

      // Put displaced item into anchor's old location if it fits, else find free spot in old container, else swap container
      let placedOther = false;
      if (fromLoc && fromLoc.zone !== 'equip') {
        if (canDropAt(fromLoc.zone, fromLoc.tabIdx, other, fromLoc.x, fromLoc.y)) {
          placeInGrid(fromLoc.zone, fromLoc.tabIdx, otherId, fromLoc.x, fromLoc.y, other.rotated);
          placedOther = true;
        } else {
          const fallback = findFreeSpotIn(fromLoc.zone, fromLoc.tabIdx, other);
          if (fallback) {
            placeInGrid(fromLoc.zone, fromLoc.tabIdx, otherId, fallback.x, fallback.y, fallback.rotated);
            placedOther = true;
          }
        }
      } else if (fromLoc && fromLoc.zone === 'equip' && isSlotCompatible(fromLoc.slot, other)) {
        state.equipped[fromLoc.slot] = otherId;
        placedOther = true;
      }

      if (!placedOther) {
        const fbAny = findFreeSpotIn(zone, tabIdx, other) || findFreeSpotIn('bag', 0, other);
        if (fbAny) {
          const tz = findFreeSpotIn(zone, tabIdx, other) ? zone : 'bag';
          placeInGrid(tz, tz === 'stash' ? tabIdx : 0, otherId, fbAny.x, fbAny.y, fbAny.rotated);
          placedOther = true;
        }
      }

      if (!placedOther) {
        // Complete fallback: pick up the displaced item (classic Diablo swap-to-cursor!)
        state.carried = {
          ids: [otherId],
          anchorId: otherId,
          from: otherLoc || { zone, tabIdx, x, y, rotated: other.rotated },
          ghost: null,
        };
        state.selectedId = otherId;
        KILN.audio.swap();
        pushToast(`[${other.name}]을(를) 손에 들었어요.`, 'info');
        emit('swap');
        return true;
      }

      state.carried = null;
      state.selectedId = anchor.id;
      KILN.audio.swap();
      pushToast(`[${anchor.name}] ↔ [${other.name}] 교환`, 'ok');
      emit('swap');
      return true;
    }

    function equipItem(itemId, explicitSlot = null) {
      const item = state.items[itemId];
      if (!item || item.isGem) {
        KILN.audio.invalid();
        pushToast('이 물건은 장비 칸에 낄 수 없어요.', 'warn');
        return false;
      }

      let targetSlot = explicitSlot;
      if (!targetSlot) {
        if (item.slotType === 'ring') {
          const cmp = KILN.stats.compareCandidate(state, item, state.preferredRingSlot);
          targetSlot = cmp.chosenSlot || 'ring1';
        } else if (item.slotType === 'weapon2h' || item.slotType === 'weapon1h') {
          targetSlot = 'mainhand';
        } else {
          const def = EQUIP_SLOTS.find((s) => s.accept.includes(item.slotType));
          targetSlot = def ? def.id : null;
        }
      }

      if (!targetSlot || !isSlotCompatible(targetSlot, item)) {
        KILN.audio.invalid();
        pushToast('맞지 않는 장비 칸이에요.', 'warn');
        return false;
      }

      const prevBefore = KILN.stats.computeLoadoutStats(state.items, state.equipped);
      const fromLoc = removeFromLocation(itemId);
      const displaced = [];

      if (item.slotType === 'weapon2h') {
        if (state.equipped.mainhand) {
          displaced.push(state.items[state.equipped.mainhand]);
          delete state.equipped.mainhand;
        }
        if (state.equipped.offhand) {
          displaced.push(state.items[state.equipped.offhand]);
          delete state.equipped.offhand;
        }
        state.equipped.mainhand = itemId;
      } else if (item.slotType === 'offhand') {
        if (state.equipped.offhand) {
          displaced.push(state.items[state.equipped.offhand]);
          delete state.equipped.offhand;
        }
        if (state.equipped.mainhand && state.items[state.equipped.mainhand]?.slotType === 'weapon2h') {
          displaced.push(state.items[state.equipped.mainhand]);
          delete state.equipped.mainhand;
        }
        state.equipped.offhand = itemId;
      } else {
        if (state.equipped[targetSlot]) {
          displaced.push(state.items[state.equipped[targetSlot]]);
          delete state.equipped[targetSlot];
        }
        state.equipped[targetSlot] = itemId;
      }

      // Return displaced item(s) to original spot if it fits, else best free spot in bag, else stash!
      const placedBack = [];
      let failedBack = false;
      for (let i = 0; i < displaced.length; i++) {
        const d = displaced[i];
        let done = false;
        if (i === 0 && fromLoc && fromLoc.zone !== 'equip' && canDropAt(fromLoc.zone, fromLoc.tabIdx, d, fromLoc.x, fromLoc.y)) {
          placeInGrid(fromLoc.zone, fromLoc.tabIdx, d.id, fromLoc.x, fromLoc.y, d.rotated);
          done = true;
        }
        if (!done) {
          const spot = findFreeSpotIn('bag', 0, d);
          if (spot) {
            placeInGrid('bag', 0, d.id, spot.x, spot.y, spot.rotated);
            done = true;
          }
        }
        if (!done && fromLoc && fromLoc.zone === 'stash') {
          const stSpot = findFreeSpotIn('stash', fromLoc.tabIdx, d);
          if (stSpot) {
            placeInGrid('stash', fromLoc.tabIdx, d.id, stSpot.x, stSpot.y, stSpot.rotated);
            done = true;
          }
        }
        if (done) placedBack.push(d);
        else failedBack = true;
      }

      if (failedBack) {
        // Revert cleanly so zero items are lost!
        delete state.equipped[targetSlot];
        for (const d of placedBack) removeFromLocation(d.id);
        for (const d of displaced) {
          if (d.slotType === 'offhand') state.equipped.offhand = d.id;
          else if (d.slotType === 'weapon2h' || d.slotType === 'weapon1h') state.equipped.mainhand = d.id;
          else state.equipped[targetSlot] = d.id;
        }
        if (fromLoc) {
          if (fromLoc.zone === 'equip') state.equipped[fromLoc.slot] = itemId;
          else placeInGrid(fromLoc.zone, fromLoc.tabIdx, itemId, fromLoc.x, fromLoc.y, item.rotated);
        }
        KILN.audio.invalid();
        pushToast('교체한 장비를 둘 가방 공간이 부족해요.', 'warn');
        emit('invalid');
        return false;
      }

      state.carried = null;
      state.selectedId = itemId;
      state.multiSelectIds = state.multiSelectIds.filter((id) => id !== itemId);

      const after = KILN.stats.computeLoadoutStats(state.items, state.equipped);
      const gainedSet = after.activeSetBonuses.length > prevBefore.activeSetBonuses.length;
      if (gainedSet) KILN.audio.setActivated();
      else KILN.audio.place(item);

      const slotLabel = EQUIP_SLOTS.find((s) => s.id === targetSlot)?.label || '';
      pushToast(
        gainedSet
          ? `[${item.name}] 장착 — 세트 효과 활성!`
          : `[${item.name}] ${slotLabel} 장착`,
        'ok'
      );
      emit('equip');
      return true;
    }

    function unequipItem(slotId) {
      const id = state.equipped[slotId];
      if (!id) return false;
      const item = state.items[id];
      const spot = findFreeSpotIn('bag', 0, item);
      if (!spot) {
        KILN.audio.invalid();
        pushToast('가방에 빈칸이 없어 해제할 수 없어요.', 'warn');
        return false;
      }
      delete state.equipped[slotId];
      placeInGrid('bag', 0, id, spot.x, spot.y, spot.rotated);
      state.selectedId = id;
      KILN.audio.pickup(item);
      emit('unequip');
      return true;
    }

    function quickTransfer(itemId) {
      const loc = findItemLocation(itemId);
      const item = state.items[itemId];
      if (!loc || !item) return false;
      const destZone = loc.zone === 'bag' ? 'stash' : 'bag';
      const destTab = destZone === 'stash' ? state.activeStashTab : 0;
      const spot = findFreeSpotIn(destZone, destTab, item);
      if (!spot) {
        KILN.audio.invalid();
        pushToast(destZone === 'stash' ? '현재 창고 탭이 가득 찼어요.' : '가방이 가득 찼어요.', 'warn');
        return false;
      }
      removeFromLocation(itemId);
      placeInGrid(destZone, destTab, itemId, spot.x, spot.y, spot.rotated);
      KILN.audio.place(item);
      pushToast(`[${item.name}] → ${destZone === 'stash' ? KILN.data.STASH_TABS[destTab].name : '가방'}`, 'ok');
      emit('transfer');
      return true;
    }

    function discardItem(itemId, reason = '버림') {
      const item = state.items[itemId];
      const loc = findItemLocation(itemId);
      if (!item || !loc) return false;

      // Prevent discarding while multi-selected differently
      removeFromLocation(itemId);
      delete state.items[itemId];
      state.discarded.unshift({
        item,
        origin: { ...loc, rotated: Boolean(item.rotated) },
        reason,
        timestamp: Date.now(),
      });
      if (state.discarded.length > 20) state.discarded.pop();

      if (state.selectedId === itemId) state.selectedId = null;
      state.multiSelectIds = state.multiSelectIds.filter((id) => id !== itemId);
      if (state.carried && state.carried.anchorId === itemId) state.carried = null;

      if (reason === '분해') KILN.audio.salvage();
      else KILN.audio.invalid();

      pushToast(`[${item.name}] ${reason} — 되돌릴 수 있어요`, 'warn', true);
      emit('discard');
      return true;
    }

    function undoDiscard(index = 0) {
      if (!state.discarded.length || !state.discarded[index]) {
        pushToast('되돌릴 아이템이 없어요.', 'info');
        return false;
      }
      const entry = state.discarded[index];
      const { item, origin } = entry;
      state.items[item.id] = item;
      item.rotated = Boolean(origin.rotated);

      let restored = false;
      if (origin.zone === 'equip' && !state.equipped[origin.slot]) {
        state.equipped[origin.slot] = item.id;
        restored = true;
      } else if (origin.zone !== 'equip' && canDropAt(origin.zone, origin.tabIdx, item, origin.x, origin.y)) {
        placeInGrid(origin.zone, origin.tabIdx, item.id, origin.x, origin.y, item.rotated);
        if (origin.zone === 'stash') state.activeStashTab = origin.tabIdx;
        restored = true;
      }
      if (!restored) {
        const spot = findFreeSpotIn('bag', 0, item) || findFreeSpotIn('stash', state.activeStashTab, item);
        if (spot) {
          const z = findFreeSpotIn('bag', 0, item) ? 'bag' : 'stash';
          placeInGrid(z, z === 'stash' ? state.activeStashTab : 0, item.id, spot.x, spot.y, spot.rotated);
          restored = true;
        }
      }
      if (!restored) {
        delete state.items[item.id];
        pushToast('복구할 빈 공간이 없어요.', 'warn');
        return false;
      }

      state.discarded.splice(index, 1);
      state.selectedId = item.id;
      KILN.audio.undo();
      pushToast(`[${item.name}] 복구 완료!`, 'ok');
      emit('undo');
      return true;
    }

    function sortContainer(zone, tabIdx, mode = null) {
      const container = getContainer(zone, tabIdx);
      if (!container) return null;
      const useMode = mode || state.sortMode || 'compact';
      const result = KILN.pack.computeOptimalPack(container.cols, container.rows, container.placements, state.items, useMode);
      if (!result.ok) {
        KILN.audio.invalid();
        pushToast('정렬 계산에 실패했어요.', 'warn');
        return null;
      }

      container.placements = result.placements.map((p) => {
        if (state.items[p.itemId]) state.items[p.itemId].rotated = p.rotated;
        return { itemId: p.itemId, x: p.x, y: p.y };
      });
      state.lastSortSummary = {
        zone,
        tabIdx,
        before: result.before,
        after: result.after,
        movedIds: result.movedIds,
        ts: Date.now(),
      };
      KILN.audio.sortCascade(Math.max(4, result.movedIds.length));
      const gain = result.after.largestPocket - result.before.largestPocket;
      const rectGain = result.after.maxRect - result.before.maxRect;
      pushToast(
        `자동 정렬 완료 · 최대 연속 빈칸 ${result.before.largestPocket}→${result.after.largestPocket}칸${gain > 0 ? ` (+${gain})` : ''}${rectGain > 0 ? ` · 큰 사각 +${rectGain}` : ''}`,
        'ok'
      );
      emit('sort');
      return result;
    }

    function toggleMultiSelect(itemId) {
      if (!itemId || !state.items[itemId]) return;
      const idx = state.multiSelectIds.indexOf(itemId);
      if (idx >= 0) state.multiSelectIds.splice(idx, 1);
      else state.multiSelectIds.push(itemId);
      state.selectedId = itemId;
      KILN.audio.tick();
      emit('multiselect');
    }

    function clearMultiSelect() {
      if (state.multiSelectIds.length === 0) return;
      state.multiSelectIds = [];
      emit('multiselect');
    }

    function setSearch(q) {
      state.searchQuery = q;
      state.parsedSearch = KILN.search.parseQuery(q);
      if (state.parsedSearch.active) KILN.audio.searchPing();
      emit('search');
    }

    function addFreshLoot() {
      const it = KILN.generator.createLootItem(Math.floor(Math.random() * 10000));
      state.items[it.id] = it;
      const spot = findFreeSpotIn('bag', 0, it) || findFreeSpotIn('stash', state.activeStashTab, it);
      if (!spot) {
        delete state.items[it.id];
        KILN.audio.invalid();
        pushToast('가방과 현재 창고에 빈칸이 없어요.', 'warn');
        return false;
      }
      const z = findFreeSpotIn('bag', 0, it) ? 'bag' : 'stash';
      placeInGrid(z, z === 'stash' ? state.activeStashTab : 0, it.id, spot.x, spot.y, spot.rotated);
      state.selectedId = it.id;
      KILN.audio.place(it);
      pushToast(`새 표본 [${it.name}] 입고 (${z === 'bag' ? '가방' : KILN.data.STASH_TABS[state.activeStashTab].name})`, 'ok');
      emit('loot');
      return true;
    }

    return {
      state,
      emit,
      subscribe,
      pushToast,
      getContainer,
      findItemLocation,
      evaluateGridDrop,
      findFreeSpotIn,
      startCarry,
      cancelCarry,
      rotateItem,
      socketGemInto,
      unsocketGem,
      dropCarriedOnGrid,
      equipItem,
      unequipItem,
      quickTransfer,
      discardItem,
      undoDiscard,
      sortContainer,
      toggleMultiSelect,
      clearMultiSelect,
      setSearch,
      addFreshLoot,
    };
  }

  KILN.store = { createStore };
})(window);
