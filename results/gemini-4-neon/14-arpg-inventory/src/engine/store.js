// Central Reactive State Store for Saltwork ARPG Inventory
// Manages 12 equipment slots, 10x6 backpack, 4x 10x6 stash tabs,
// single & multi-item carry tray, gem socketing, auto-sort, discard/dismantle undo recovery,
// tri-modal input state, and live search.

import { WORLD, RARITIES, EQUIP_SLOT_MAP, STASH_TABS } from '../data/world.js';
import { generateInitialWorldState } from '../data/generator.js';
import {
  evaluateSinglePlacement, findFirstFit, planBundlePlacement,
  computeAutoSortLayout, canSocketGemInto,
} from './grid.js';
import { parseSearchQuery } from './search.js';

export class InventoryStore {
  constructor() {
    const init = generateInitialWorldState();
    this.equipped = init.equipped;
    this.backpack = init.backpack;
    this.stashes = init.stashes;
    this.materials = init.materials;

    this.activeStashTab = 0;
    this.mobileTab = 'bag'; // 'equip' | 'bag' | 'stash' | 'compare'

    // Carried item(s) — supports both single grab AND multi-item grab bundle!
    // Each entry: { item, origin: { container, slot?, x?, y?, rotated? } }
    this.carry = [];

    // Selection & comparison focus
    this.selectedItemId = this.backpack[0]?.id || null;
    this.hoverItemId = null;
    this.preferredRingSlot = null; // null = auto-recommend, or 'ring1' | 'ring2'
    this.multiGrabMode = false;

    // Undo / Recovery stack (stores discarded or dismantled items with original coordinates)
    this.recoveryStack = [];

    // Search
    this.searchQuery = '';
    this.parsedSearch = parseSearchQuery('');

    // Tri-Modal Input Mode: 'kbm' | 'gamepad' | 'touch'
    this.inputMode = 'kbm';
    this.gamepadEmulatorEnabled = false;
    this.focusTarget = { container: 'backpack', x: 0, y: 0 };

    // Accessibility & UI Preferences
    this.fontScaleStep = 0; // 0 = 보통(1.0), 1 = 크게(1.16), 2 = 아주 크게(1.32)
    this.colorblindBoost = false;
    this.soundMuted = false;
    this.sortMode = 'compact';

    // Toasts / status feedback
    this.lastToast = null;

    this.listeners = new Set();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(event = { type: 'change' }) {
    for (const fn of this.listeners) fn(event, this);
  }

  toast(message, tone = 'info') {
    this.lastToast = { id: Date.now() + Math.random(), message, tone };
    this.emit({ type: 'toast', toast: this.lastToast });
  }

  getAllItemsCount() {
    const eq = Object.values(this.equipped).filter(Boolean).length;
    const bag = this.backpack.length;
    const st = this.stashes.reduce((s, tab) => s + tab.length, 0);
    const car = this.carry.length;
    return eq + bag + st + car;
  }

  getGrid(containerId) {
    if (containerId === 'backpack') {
      return { items: this.backpack, cols: WORLD.backpackCols, rows: WORLD.backpackRows };
    }
    if (containerId.startsWith('stash-')) {
      const idx = Number(containerId.split('-')[1]);
      return { items: this.stashes[idx], cols: WORLD.stashCols, rows: WORLD.stashRows, stashIndex: idx };
    }
    return null;
  }

  findItemLocation(itemId) {
    if (!itemId) return null;
    for (const [slotId, it] of Object.entries(this.equipped)) {
      if (it && it.id === itemId) return { container: 'equipped', slot: slotId, item: it };
    }
    const bagItem = this.backpack.find(i => i.id === itemId);
    if (bagItem) return { container: 'backpack', item: bagItem };

    for (let t = 0; t < this.stashes.length; t++) {
      const stItem = this.stashes[t].find(i => i.id === itemId);
      if (stItem) return { container: `stash-${t}`, stashIndex: t, item: stItem };
    }

    const carryEntry = this.carry.find(c => c.item.id === itemId);
    if (carryEntry) return { container: 'carry', item: carryEntry.item, origin: carryEntry.origin };

    return null;
  }

  getActiveInspectItem() {
    if (this.carry.length > 0) return this.carry[0].item;
    if (this.hoverItemId) {
      const loc = this.findItemLocation(this.hoverItemId);
      if (loc) return loc.item;
    }
    if (this.selectedItemId) {
      const loc = this.findItemLocation(this.selectedItemId);
      if (loc) return loc.item;
    }
    return null;
  }

  setInputMode(mode) {
    if (this.inputMode === mode) return;
    this.inputMode = mode;
    this.emit({ type: 'input-mode', mode });
  }

  setGamepadEmulator(enabled) {
    this.gamepadEmulatorEnabled = enabled;
    if (enabled) {
      this.inputMode = 'gamepad';
    }
    this.emit({ type: 'change' });
  }

  setFontScaleStep(step) {
    this.fontScaleStep = Math.max(0, Math.min(2, step));
    this.emit({ type: 'prefs' });
  }

  toggleColorblindBoost() {
    this.colorblindBoost = !this.colorblindBoost;
    this.emit({ type: 'prefs' });
  }

  toggleSoundMuted() {
    this.soundMuted = !this.soundMuted;
    this.emit({ type: 'prefs' });
  }

  setActiveStashTab(idx) {
    const clamped = Math.max(0, Math.min(STASH_TABS.length - 1, idx));
    if (this.activeStashTab === clamped) return;
    this.activeStashTab = clamped;
    this.emit({ type: 'change' });
  }

  setMobileTab(tab) {
    if (this.mobileTab === tab) return;
    this.mobileTab = tab;
    this.emit({ type: 'change' });
  }

  setSearchQuery(q) {
    this.searchQuery = q;
    this.parsedSearch = parseSearchQuery(q);
    this.emit({ type: 'search' });
  }

  selectItem(itemId, resetRing = true) {
    this.selectedItemId = itemId;
    if (resetRing) this.preferredRingSlot = null;
    this.emit({ type: 'select' });
  }

  setHoverItem(itemId) {
    if (this.hoverItemId === itemId) return;
    this.hoverItemId = itemId;
    this.emit({ type: 'hover' });
  }

  toggleRingCompareSlot() {
    if (this.preferredRingSlot === 'ring1') this.preferredRingSlot = 'ring2';
    else if (this.preferredRingSlot === 'ring2') this.preferredRingSlot = 'ring1';
    else this.preferredRingSlot = 'ring2';
    this.emit({ type: 'select' });
  }

  setRingCompareSlot(slotId) {
    this.preferredRingSlot = slotId;
    this.emit({ type: 'select' });
  }

  // Remove item from its container without touching carry
  _detachItem(loc) {
    if (!loc) return null;
    if (loc.container === 'equipped') {
      const it = this.equipped[loc.slot];
      this.equipped[loc.slot] = null;
      return it;
    }
    const grid = this.getGrid(loc.container);
    if (grid) {
      const idx = grid.items.findIndex(i => i.id === loc.item.id);
      if (idx !== -1) return grid.items.splice(idx, 1)[0];
    }
    return null;
  }

  // Pick up single item OR add to multi-grab carry bundle!
  pickupItem(itemId, addToBundle = false) {
    const loc = this.findItemLocation(itemId);
    if (!loc || loc.container === 'carry') return false;

    if (!addToBundle && this.carry.length > 0) {
      // Return existing carry first if single pickup called directly
      this.cancelCarry();
    }

    const origin = {
      container: loc.container,
      slot: loc.slot || null,
      x: loc.item.x,
      y: loc.item.y,
      rotated: Boolean(loc.item.rotated),
    };
    const item = this._detachItem(loc);
    if (!item) return false;

    this.carry.push({ item, origin });
    this.selectedItemId = item.id;
    this.emit({ type: 'pickup', item, count: this.carry.length });
    return true;
  }

  // Rotate carried item (or rotate focused item in place if it fits!)
  rotateActiveItem(itemId = null) {
    if (this.carry.length > 0) {
      const primary = this.carry[0].item;
      if (primary.w === primary.h) {
        this.toast('정사각형 아이템은 회전해도 크기가 같아요.', 'info');
        return false;
      }
      primary.rotated = !primary.rotated;
      this.emit({ type: 'rotate', item: primary });
      return true;
    }

    const targetId = itemId || this.selectedItemId;
    const loc = this.findItemLocation(targetId);
    if (!loc || loc.container === 'equipped') return false;
    const item = loc.item;
    if (item.w === item.h) {
      this.toast('정사각형 아이템은 회전해도 크기가 같아요.', 'info');
      return false;
    }

    const grid = this.getGrid(loc.container);
    if (!grid) return false;

    // Try rotating in-place first
    const prevRot = Boolean(item.rotated);
    item.rotated = !prevRot;
    const check = evaluateSinglePlacement(
      grid.items, grid.cols, grid.rows, item, item.x, item.y, new Set([item.id])
    );
    if (check.status === 'place') {
      this.emit({ type: 'rotate', item });
      return true;
    }

    // Doesn't fit in place -> pick up rotated so user can immediately drop where it fits!
    item.rotated = prevRot;
    this.pickupItem(item.id, false);
    if (this.carry[0]) {
      this.carry[0].item.rotated = !prevRot;
      this.emit({ type: 'rotate', item: this.carry[0].item });
      this.toast('제자리 회전 공간이 좁아 회전 상태로 들었어요. 놓을 칸을 골라주세요.', 'info');
      return true;
    }
    return false;
  }

  // Cancel carry and return all carried items back to original positions (or first fit)
  cancelCarry() {
    if (this.carry.length === 0) return false;
    const returning = [...this.carry];
    this.carry = [];

    for (const entry of returning) {
      const { item, origin } = entry;
      item.rotated = Boolean(origin.rotated);

      if (origin.container === 'equipped' && origin.slot && !this.equipped[origin.slot]) {
        this.equipped[origin.slot] = item;
        continue;
      }

      const origGrid = this.getGrid(origin.container);
      if (origGrid && origin.x !== undefined && origin.y !== undefined) {
        const check = evaluateSinglePlacement(origGrid.items, origGrid.cols, origGrid.rows, item, origin.x, origin.y);
        if (check.status === 'place') {
          item.x = origin.x;
          item.y = origin.y;
          origGrid.items.push(item);
          continue;
        }
      }

      // Fallback: first fit in origin grid, then backpack, then any stash
      const searchGrids = [
        origGrid,
        this.getGrid('backpack'),
        ...this.stashes.map((_, i) => this.getGrid(`stash-${i}`)),
      ].filter(Boolean);

      let restored = false;
      for (const g of searchGrids) {
        const fit = findFirstFit(g.items, g.cols, g.rows, item, true);
        if (fit) {
          item.x = fit.x;
          item.y = fit.y;
          item.rotated = fit.rotated;
          g.items.push(item);
          restored = true;
          break;
        }
      }
      if (!restored) {
        // Put back into carry if truly nowhere to go
        this.carry.push(entry);
      }
    }

    this.emit({ type: 'cancel-carry' });
    return true;
  }

  // Drop carried item(s) onto a grid cell (handles Place, 1-to-1 Swap, Gem Socket, and Multi-Bundle Place!)
  dropOnGrid(containerId, x, y) {
    if (this.carry.length === 0) return { ok: false };
    const grid = this.getGrid(containerId);
    if (!grid) return { ok: false };

    // Case A: Multi-item bundle
    if (this.carry.length > 1) {
      const bundleItems = this.carry.map(c => c.item);
      const plan = planBundlePlacement(grid.items, grid.cols, grid.rows, bundleItems, x, y);
      if (!plan.allFit) {
        this.toast(`빈칸이 부족해 ${plan.missingCount}개를 놓을 수 없어요.`, 'warn');
        this.emit({ type: 'invalid' });
        return { ok: false };
      }
      for (const p of plan.placements) {
        p.item.x = p.x;
        p.item.y = p.y;
        p.item.rotated = p.rotated;
        grid.items.push(p.item);
      }
      const count = this.carry.length;
      this.selectedItemId = this.carry[0].item.id;
      this.carry = [];
      this.multiGrabMode = false;
      this.toast(`${count}개 아이템을 한꺼번에 놓았어요.`, 'good');
      this.emit({ type: 'drop-bundle', containerId, count });
      return { ok: true, action: 'bundle' };
    }

    // Case B: Single carried item
    const entry = this.carry[0];
    const item = entry.item;
    const evalRes = evaluateSinglePlacement(grid.items, grid.cols, grid.rows, item, x, y);

    if (evalRes.status === 'place') {
      item.x = x;
      item.y = y;
      grid.items.push(item);
      this.carry = [];
      this.selectedItemId = item.id;
      this.emit({ type: 'drop', item, containerId });
      return { ok: true, action: 'place' };
    }

    if (evalRes.status === 'socket') {
      const host = evalRes.targetItem;
      host.gems = host.gems || [];
      host.gems.push(item);
      this.carry = [];
      this.selectedItemId = host.id;
      this.toast(`[${item.name}]을(를) [${host.name}] 소켓에 장착했어요.`, 'good');
      this.emit({ type: 'socket', gem: item, host });
      return { ok: true, action: 'socket' };
    }

    if (evalRes.status === 'swap') {
      const displaced = evalRes.targetItem;
      const dIdx = grid.items.findIndex(i => i.id === displaced.id);
      if (dIdx !== -1) grid.items.splice(dIdx, 1);

      item.x = x;
      item.y = y;
      grid.items.push(item);

      // Displaced item seamlessly enters player's hand!
      this.carry = [{
        item: displaced,
        origin: { container: containerId, x: displaced.x, y: displaced.y, rotated: Boolean(displaced.rotated) },
      }];
      this.selectedItemId = displaced.id;
      this.toast(`[${item.name}] 놓고 [${displaced.name}]과(와) 교환했어요.`, 'info');
      this.emit({ type: 'swap', placed: item, picked: displaced, containerId });
      return { ok: true, action: 'swap' };
    }

    this.toast(evalRes.reason || '여기에 놓을 수 없어요.', 'warn');
    this.emit({ type: 'invalid' });
    return { ok: false };
  }

  canEquipInSlot(item, slotId) {
    if (!item || item.kind !== 'equipment') return false;
    const slotDef = EQUIP_SLOT_MAP[slotId];
    if (!slotDef) return false;
    return slotDef.accepts.includes(item.slotType);
  }

  // Drop carried item onto Equipment slot (also handles gem socketing directly into equipped gear!)
  dropOnEquipSlot(slotId) {
    if (this.carry.length !== 1) {
      if (this.carry.length > 1) {
        this.toast('여러 개를 들고 있을 때는 격자 칸에만 놓을 수 있어요.', 'warn');
        this.emit({ type: 'invalid' });
      }
      return { ok: false };
    }

    const entry = this.carry[0];
    const item = entry.item;

    // Socket gem straight onto an equipped item!
    if (item.kind === 'gem' && this.equipped[slotId] && canSocketGemInto(item, this.equipped[slotId])) {
      const host = this.equipped[slotId];
      host.gems = host.gems || [];
      host.gems.push(item);
      this.carry = [];
      this.selectedItemId = host.id;
      this.toast(`장착 중인 [${host.name}]에 [${item.name}]을(를) 박았어요.`, 'good');
      this.emit({ type: 'socket', gem: item, host });
      return { ok: true, action: 'socket' };
    }

    if (!this.canEquipInSlot(item, slotId)) {
      this.toast(`[${EQUIP_SLOT_MAP[slotId]?.name}] 칸에 장착할 수 없는 종류예요.`, 'warn');
      this.emit({ type: 'invalid' });
      return { ok: false };
    }

    // Special 2H <-> 1H+OffHand rules
    if (slotId === 'mainHand' && item.handed === '2h' && this.equipped.mainHand && this.equipped.offHand) {
      // Both mainHand and offHand occupied: put offHand into first available backpack cell, put mainHand in hand
      const offItem = this.equipped.offHand;
      const fit = findFirstFit(this.backpack, WORLD.backpackCols, WORLD.backpackRows, offItem, true);
      if (!fit) {
        this.toast('양손 무기를 끼려면 보조장비를 보관할 가방 빈칸이 필요해요.', 'warn');
        this.emit({ type: 'invalid' });
        return { ok: false };
      }
      offItem.x = fit.x;
      offItem.y = fit.y;
      offItem.rotated = fit.rotated;
      this.backpack.push(offItem);

      const prevMain = this.equipped.mainHand;
      item.rotated = false;
      this.equipped.mainHand = item;
      this.equipped.offHand = null;
      this.carry = [{ item: prevMain, origin: { container: 'equipped', slot: 'mainHand', rotated: false } }];
      this.selectedItemId = item.id;
      this.toast(`양손 무기 장착! 보조장비 [${offItem.name}]는 가방으로 옮겼어요.`, 'info');
      this.emit({ type: 'equip', item, slotId });
      return { ok: true, action: 'equip-2h-swap' };
    }

    if (slotId === 'mainHand' && item.handed === '2h' && !this.equipped.mainHand && this.equipped.offHand) {
      const prevOff = this.equipped.offHand;
      item.rotated = false;
      this.equipped.mainHand = item;
      this.equipped.offHand = null;
      this.carry = [{ item: prevOff, origin: { container: 'equipped', slot: 'offHand', rotated: false } }];
      this.selectedItemId = item.id;
      this.emit({ type: 'equip', item, slotId });
      return { ok: true, action: 'equip' };
    }

    if (slotId === 'offHand' && this.equipped.mainHand && this.equipped.mainHand.handed === '2h') {
      const prev2H = this.equipped.mainHand;
      item.rotated = false;
      this.equipped.mainHand = null;
      this.equipped.offHand = item;
      this.carry = [{ item: prev2H, origin: { container: 'equipped', slot: 'mainHand', rotated: false } }];
      this.selectedItemId = item.id;
      this.toast(`보조장비를 장착하며 양손 무기 [${prev2H.name}]를 해제했어요.`, 'info');
      this.emit({ type: 'equip', item, slotId });
      return { ok: true, action: 'equip' };
    }

    // Standard equip / swap
    const prev = this.equipped[slotId];
    item.rotated = false;
    this.equipped[slotId] = item;
    if (prev) {
      this.carry = [{ item: prev, origin: { container: 'equipped', slot: slotId, rotated: false } }];
      this.selectedItemId = item.id;
      this.toast(`[${item.name}] 장착, [${prev.name}]을(를) 손에 들었어요.`, 'good');
    } else {
      this.carry = [];
      this.selectedItemId = item.id;
      this.toast(`[${item.name}]을(를) 장착했어요.`, 'good');
    }
    this.emit({ type: 'equip', item, slotId });
    return { ok: true, action: 'equip' };
  }

  // Quick Right-Click / Button Equip or Unequip
  quickEquipOrUnequip(itemId, explicitSlot = null) {
    const loc = this.findItemLocation(itemId);
    if (!loc || loc.container === 'carry') return false;
    const item = loc.item;

    // Unequip to backpack
    if (loc.container === 'equipped') {
      const fit = findFirstFit(this.backpack, WORLD.backpackCols, WORLD.backpackRows, item, true);
      if (!fit) {
        this.toast('가방에 빈칸이 없어 해제할 수 없어요.', 'warn');
        this.emit({ type: 'invalid' });
        return false;
      }
      this.equipped[loc.slot] = null;
      item.x = fit.x;
      item.y = fit.y;
      item.rotated = fit.rotated;
      this.backpack.push(item);
      this.selectedItemId = item.id;
      this.toast(`[${item.name}]을(를) 가방으로 해제했어요.`, 'info');
      this.emit({ type: 'equip', item, slotId: loc.slot });
      return true;
    }

    if (item.kind === 'gem') {
      // Quick-socket into the first equipped item with an open socket
      const host = Object.values(this.equipped).find(eq => eq && canSocketGemInto(item, eq));
      if (!host) {
        this.toast('빈 소켓이 있는 장착 장비가 없어요. 소켓 장비 위로 직접 옮겨 주세요.', 'warn');
        this.emit({ type: 'invalid' });
        return false;
      }
      this._detachItem(loc);
      host.gems = host.gems || [];
      host.gems.push(item);
      this.selectedItemId = host.id;
      this.toast(`[${item.name}]을(를) [${host.name}]에 장착했어요.`, 'good');
      this.emit({ type: 'socket', gem: item, host });
      return true;
    }

    // Determine target equipment slot
    let slotId = explicitSlot;
    if (!slotId) {
      if (item.slotType === 'ring') {
        slotId = this.preferredRingSlot || (!this.equipped.ring1 ? 'ring1' : !this.equipped.ring2 ? 'ring2' : 'ring1');
      } else if (item.slotType === 'weapon1h' || item.slotType === 'weapon2h') {
        slotId = 'mainHand';
      } else {
        slotId = item.slotType;
      }
    }

    // Check space if swapping out 1 or 2 items back into origin container / backpack
    const originGrid = this.getGrid(loc.container) || this.getGrid('backpack');
    const displaced = [];
    if (slotId === 'mainHand' && item.handed === '2h') {
      if (this.equipped.mainHand) displaced.push(this.equipped.mainHand);
      if (this.equipped.offHand) displaced.push(this.equipped.offHand);
    } else if (slotId === 'offHand' && this.equipped.mainHand?.handed === '2h') {
      displaced.push(this.equipped.mainHand);
    } else if (this.equipped[slotId]) {
      displaced.push(this.equipped[slotId]);
    }

    // Temporarily detach item from origin grid to check fit for displaced items
    const origX = item.x;
    const origY = item.y;
    const origRot = Boolean(item.rotated);
    this._detachItem(loc);

    const placements = [];
    const tempItems = [...originGrid.items];
    let allDisplacedFit = true;
    for (const d of displaced) {
      // First try exact slot vacated by item if single
      const fit = findFirstFit(tempItems, originGrid.cols, originGrid.rows, d, true);
      if (!fit) {
        allDisplacedFit = false;
        break;
      }
      placements.push({ item: d, fit });
      tempItems.push({ ...d, x: fit.x, y: fit.y, rotated: fit.rotated });
    }

    if (!allDisplacedFit) {
      // Roll back
      item.x = origX;
      item.y = origY;
      item.rotated = origRot;
      originGrid.items.push(item);
      this.toast('교체된 장비를 넣을 빈칸이 부족해요.', 'warn');
      this.emit({ type: 'invalid' });
      return false;
    }

    // Commit equipment swap!
    if (slotId === 'mainHand' && item.handed === '2h') {
      this.equipped.mainHand = item;
      this.equipped.offHand = null;
    } else if (slotId === 'offHand' && this.equipped.mainHand?.handed === '2h') {
      this.equipped.mainHand = null;
      this.equipped.offHand = item;
    } else {
      this.equipped[slotId] = item;
    }
    item.rotated = false;

    for (const p of placements) {
      p.item.x = p.fit.x;
      p.item.y = p.fit.y;
      p.item.rotated = p.fit.rotated;
      originGrid.items.push(p.item);
    }

    this.selectedItemId = item.id;
    this.toast(`[${item.name}] 장착 완료!`, 'good');
    this.emit({ type: 'equip', item, slotId });
    return true;
  }

  // Unsocket a gem from an item back into backpack (or stash)
  unsocketGem(hostItemId, gemIndex) {
    const loc = this.findItemLocation(hostItemId);
    if (!loc || !loc.item.gems || !loc.item.gems[gemIndex]) return false;

    const gem = loc.item.gems[gemIndex];
    const fit = findFirstFit(this.backpack, WORLD.backpackCols, WORLD.backpackRows, gem, false);
    if (!fit) {
      this.toast('가방에 빈칸이 없어 보석을 분리할 수 없어요.', 'warn');
      this.emit({ type: 'invalid' });
      return false;
    }

    loc.item.gems.splice(gemIndex, 1);
    gem.x = fit.x;
    gem.y = fit.y;
    gem.rotated = false;
    this.backpack.push(gem);
    this.toast(`[${gem.name}]을(를) 분리해 가방에 보관했어요.`, 'info');
    this.emit({ type: 'unsocket', gem, host: loc.item });
    return true;
  }

  // Socket a specific gem (by ID) into a specific host item (by ID)
  socketGemById(gemId, hostItemId) {
    const gemLoc = this.findItemLocation(gemId);
    const hostLoc = this.findItemLocation(hostItemId);
    if (!gemLoc || !hostLoc) return false;
    if (!canSocketGemInto(gemLoc.item, hostLoc.item)) return false;

    const gem = this._detachItem(gemLoc);
    hostLoc.item.gems = hostLoc.item.gems || [];
    hostLoc.item.gems.push(gem);
    this.toast(`[${gem.name}]을(를) [${hostLoc.item.name}]에 장착했어요.`, 'good');
    this.emit({ type: 'socket', gem, host: hostLoc.item });
    return true;
  }

  // Auto-Sort container ('backpack' or 'stash-N'), returning movement map for FLIP trajectory animation!
  autoSort(containerId) {
    const grid = this.getGrid(containerId);
    if (!grid) return null;

    const result = computeAutoSortLayout(grid.items, grid.cols, grid.rows, this.sortMode);
    if (result.positions.length === 0) return result;

    const posMap = new Map(result.positions.map(p => [p.id, p]));
    for (const item of grid.items) {
      const p = posMap.get(item.id);
      if (p) {
        item.x = p.x;
        item.y = p.y;
        item.rotated = p.rotated;
      }
    }

    const gain = result.afterQuality.maxRectArea - result.beforeQuality.maxRectArea;
    const gainText = gain > 0
      ? `연속 빈칸 영역 +${gain}칸 확보`
      : `최대 연속 빈칸 ${result.afterQuality.maxRectArea}칸 유지`;
    this.toast(`자동 정렬 완료 · ${result.movedCount}개 이동 (${gainText})`, 'good');
    this.emit({ type: 'auto-sort', containerId, result });
    return result;
  }

  // Discard or Dismantle item (or entire carried bundle!) -> pushed onto Undo/Recovery stack!
  discardOrDismantle(targetItemId = null, mode = 'discard') {
    const entries = [];

    if (!targetItemId && this.carry.length > 0) {
      for (const c of this.carry) {
        entries.push({ item: c.item, origin: c.origin });
      }
      this.carry = [];
    } else if (targetItemId) {
      const loc = this.findItemLocation(targetItemId);
      if (!loc) return false;
      if (loc.container === 'carry') {
        const idx = this.carry.findIndex(c => c.item.id === targetItemId);
        if (idx !== -1) {
          entries.push(this.carry.splice(idx, 1)[0]);
        }
      } else {
        const origin = {
          container: loc.container,
          slot: loc.slot || null,
          x: loc.item.x,
          y: loc.item.y,
          rotated: Boolean(loc.item.rotated),
        };
        const item = this._detachItem(loc);
        if (item) entries.push({ item, origin });
      }
    }

    if (entries.length === 0) return false;

    const gained = { brass: 0, glaze: 0, crystal: 0 };
    for (const entry of entries) {
      const y = mode === 'dismantle' ? RARITIES[entry.item.rarity].dismantleYield : { brass: 0, glaze: 0, crystal: 0 };
      gained.brass += y.brass;
      gained.glaze += y.glaze;
      gained.crystal += y.crystal;
      this.materials.brass += y.brass;
      this.materials.glaze += y.glaze;
      this.materials.crystal += y.crystal;

      this.recoveryStack.unshift({
        id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        mode,
        item: entry.item,
        origin: entry.origin,
        yield: y,
        timestamp: Date.now(),
      });
    }
    if (this.recoveryStack.length > 30) this.recoveryStack.length = 30;

    if (this.selectedItemId && entries.some(e => e.item.id === this.selectedItemId)) {
      this.selectedItemId = this.backpack[0]?.id || Object.values(this.equipped).find(Boolean)?.id || null;
    }

    if (mode === 'dismantle') {
      const parts = [];
      if (gained.brass) parts.push(`황동 +${gained.brass}`);
      if (gained.glaze) parts.push(`유약 +${gained.glaze}`);
      if (gained.crystal) parts.push(`결정 +${gained.crystal}`);
      const label = entries.length === 1 ? `[${entries[0].item.name}] 분해 완료` : `${entries.length}개 일괄 분해 완료`;
      this.toast(`${label} (${parts.join(', ')}) · 되돌리기 가능`, 'warn');
      this.emit({ type: 'dismantle', entries, gained });
    } else {
      const label = entries.length === 1 ? `[${entries[0].item.name}] 버림` : `${entries.length}개 버림`;
      this.toast(`${label} · Ctrl+Z 또는 복구 버튼으로 되돌릴 수 있어요.`, 'info');
      this.emit({ type: 'discard', entries });
    }
    return true;
  }

  // Restore latest (or specific) discarded/dismantled item
  undoLastRemoval(recordId = null) {
    if (this.recoveryStack.length === 0) {
      this.toast('되돌릴 항목이 없어요.', 'info');
      return false;
    }
    const idx = recordId ? this.recoveryStack.findIndex(r => r.id === recordId) : 0;
    if (idx === -1) return false;
    const rec = this.recoveryStack[idx];
    const { item, origin } = rec;

    // Try original equipment slot if free
    let placed = false;
    if (origin.container === 'equipped' && origin.slot && !this.equipped[origin.slot]) {
      this.equipped[origin.slot] = item;
      placed = true;
    }

    if (!placed) {
      const origGrid = this.getGrid(origin.container);
      if (origGrid && origin.x !== undefined && origin.y !== undefined) {
        item.rotated = Boolean(origin.rotated);
        const evalRes = evaluateSinglePlacement(origGrid.items, origGrid.cols, origGrid.rows, item, origin.x, origin.y);
        if (evalRes.status === 'place') {
          item.x = origin.x;
          item.y = origin.y;
          origGrid.items.push(item);
          placed = true;
        }
      }
      if (!placed) {
        const searchGrids = [
          origGrid,
          this.getGrid('backpack'),
          ...this.stashes.map((_, i) => this.getGrid(`stash-${i}`)),
        ].filter(Boolean);
        for (const g of searchGrids) {
          const fit = findFirstFit(g.items, g.cols, g.rows, item, true);
          if (fit) {
            item.x = fit.x;
            item.y = fit.y;
            item.rotated = fit.rotated;
            g.items.push(item);
            placed = true;
            break;
          }
        }
      }
    }

    if (!placed) {
      this.toast('복구할 빈칸이 부족해요.', 'warn');
      this.emit({ type: 'invalid' });
      return false;
    }

    // Refund dismantled materials cleanly
    if (rec.mode === 'dismantle' && rec.yield) {
      this.materials.brass = Math.max(0, this.materials.brass - rec.yield.brass);
      this.materials.glaze = Math.max(0, this.materials.glaze - rec.yield.glaze);
      this.materials.crystal = Math.max(0, this.materials.crystal - rec.yield.crystal);
    }

    this.recoveryStack.splice(idx, 1);
    this.selectedItemId = item.id;
    this.toast(`[${item.name}]을(를) 복구했어요.`, 'good');
    this.emit({ type: 'undo', item });
    return true;
  }
}
