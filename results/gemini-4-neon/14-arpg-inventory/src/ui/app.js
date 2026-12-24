// Main Tactile UI Renderer & Unified Tri-Modal Interaction Controller
// Supports Keyboard+Mouse, Native Gamepad + Keyboard Emulator, and Touch as true first-class inputs.

import {
  WORLD, RARITIES, EQUIP_SLOTS, EQUIP_SLOT_MAP, STASH_TABS, SETS,
  GEM_FAMILIES, formatStatLine,
} from '../data/world.js';
import { renderItemSvg, renderSlotPlaceholderSvg } from '../render/icons.js';
import {
  getItemDims, evaluateSinglePlacement, planBundlePlacement, canSocketGemInto,
} from '../engine/grid.js';
import { computeCharacterStats, computeItemStandaloneDps, getGemBonusForItem } from '../engine/stats.js';
import { compareItem } from '../engine/compare.js';
import { matchesParsedQuery, SEARCH_PRESETS } from '../engine/search.js';
import { GamepadController } from '../input/gamepad.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class SaltworkApp {
  constructor(rootEl, store, audio) {
    this.root = rootEl;
    this.store = store;
    this.audio = audio;

    // Transient UI state
    this.pointerPos = { x: -999, y: -999 };
    this.hoverGridCell = null; // { containerId, x, y }
    this.hoverEquipSlot = null;
    this.dragSession = null; // { pointerId, pointerType, itemId, startX, startY, startedDrag, pickedOnDown }
    this.dismantleProgress = { itemId: null, value: 0 };
    this.showRecoveryDrawer = false;
    this.showSocketModalFor = null; // itemId when picking a gem to socket via click/touch/gamepad
    this.showMobileSettings = false;
    this.vpadCollapsed = false;
    this.vpadFlashes = new Set();
    this.toastTimer = null;

    // Gamepad + Spatial Navigator
    this.gamepad = new GamepadController(store, audio, {
      onRenderFocus: () => this.renderFocusAndPreview(),
      onDismantleProgress: (itemId, progress) => this._handleDismantleProgress(itemId, progress),
      onButtonFlash: (btn, on) => this._flashVpadButton(btn, on),
      getContainerRects: () => this._getContainerRects(),
      getFocusedCellRect: () => this._getFocusedCellRect(),
      onTriggerAutoSort: (cid) => this.runAutoSortWithAnimation(cid),
    });

    this._buildShell();
    this._bindGlobalEvents();
    this.store.subscribe((ev) => this._onStoreEvent(ev));
    this.applyPreferences();
    this.renderAll();
    this.gamepad.start();
  }

  _buildShell() {
    this.root.innerHTML = `
      <div class="app-shell" data-input-mode="kbm">
        <!-- TOP HEADER BAR -->
        <header class="topbar" role="banner">
          <div class="brand-block">
            <div class="brand-seal" aria-hidden="true">염</div>
            <div class="brand-titles">
              <div class="brand-name">${WORLD.title} <span class="brand-code">SALTWORK</span></div>
              <div class="brand-sub">${WORLD.subtitle}</div>
            </div>
          </div>

          <div class="search-cluster">
            <div class="search-input-wrap">
              <span class="search-glyph" aria-hidden="true">⌕</span>
              <input
                type="search"
                id="search-input"
                class="search-input"
                placeholder="말하듯 검색: 화염 저항 20 이상 반지, 소켓 2개 이상 양손, 업그레이드..."
                aria-label="자연어 아이템 검색"
                autocomplete="off"
              />
              <button type="button" id="btn-search-clear" class="icon-btn-mini hidden" title="검색 지우기" aria-label="검색 지우기">✕</button>
            </div>
            <div class="search-presets" id="search-presets" aria-label="추천 검색 예시"></div>
            <div class="search-chips hidden" id="search-chips" aria-live="polite"></div>
          </div>

          <div class="toolbar-controls" id="toolbar-controls">
            <div class="seg-group" role="group" aria-label="글자 크기 3단계">
              <button type="button" class="seg-btn" data-font-step="0" title="글자 보통">가</button>
              <button type="button" class="seg-btn" data-font-step="1" title="글자 크게">가+</button>
              <button type="button" class="seg-btn" data-font-step="2" title="글자 아주 크게">가++</button>
            </div>
            <button type="button" id="btn-cb-boost" class="tool-btn" title="색약 표식 강조 (등급 도형·패턴 확대)">
              <span class="tool-glyph">◎</span><span class="tool-label">등급표식</span>
            </button>
            <button type="button" id="btn-gamepad-emu" class="tool-btn" title="키보드로 게임패드 흉내내기 (단축키 G)">
              <span class="tool-glyph">⊞</span><span class="tool-label">패드 흉내</span>
            </button>
            <button type="button" id="btn-sound" class="tool-btn" title="효과음 켜기/끄기">
              <span class="tool-glyph">♪</span><span class="tool-label">소리</span>
            </button>
            <button type="button" id="btn-demo" class="tool-btn tool-btn-accent" title="심사용 자동 시연 실행">
              <span class="tool-glyph">▶</span><span class="tool-label">시연</span>
            </button>
          </div>

          <button type="button" id="btn-mobile-settings" class="mobile-only-btn" aria-label="화면·입력 설정">⚙</button>
        </header>

        <!-- MOBILE SETTINGS POPOVER -->
        <div id="mobile-settings-drawer" class="mobile-settings-drawer hidden"></div>

        <!-- MOBILE MINI STAT RIBBON + VIEW TABS -->
        <div class="mobile-chrome" id="mobile-chrome">
          <div class="mobile-stat-ribbon" id="mobile-stat-ribbon"></div>
          <nav class="mobile-nav" id="mobile-nav" aria-label="화면 전환">
            <button type="button" class="mnav-btn" data-mtab="equip">장비 (12)</button>
            <button type="button" class="mnav-btn active" data-mtab="bag">가방</button>
            <button type="button" class="mnav-btn" data-mtab="stash">창고</button>
            <button type="button" class="mnav-btn" data-mtab="compare">비교</button>
          </nav>
        </div>

        <!-- DEMO CHOREOGRAPHER BAR (inline so it never overlaps panels!) -->
        <div class="demo-banner hidden" id="demo-banner"></div>

        <!-- MAIN WORKSPACE -->
        <main class="workspace" id="workspace">
          <!-- ZONE 1: EQUIPMENT PAPERDOLL (12 SLOTS) + CHARACTER LEDGER -->
          <section class="panel panel-equip" data-pane="equip" aria-label="장착 장비 및 캐릭터 능력치">
            <div class="panel-head">
              <h2 class="panel-title">장비 <span class="panel-badge" id="equip-count-badge">12/12</span></h2>
              <div class="panel-head-right">
                <span class="materials-pill" id="materials-pill" title="분해 획득 자재 (황동 / 유약 / 결정)"></span>
              </div>
            </div>
            <div class="equip-body">
              <div class="paperdoll-grid" id="paperdoll-grid"></div>
              <div class="char-ledger" id="char-ledger"></div>
            </div>
          </section>

          <!-- ZONE 2: BACKPACK GRID (10x6) -->
          <section class="panel panel-bag" data-pane="bag" aria-label="원정 가방">
            <div class="panel-head">
              <h2 class="panel-title">가방 <span class="panel-badge" id="bag-count-badge"></span></h2>
              <div class="panel-actions">
                <button type="button" id="btn-multi-toggle" class="mini-btn" title="다중 집기 모드 (Shift+클릭)">다중 집기</button>
                <button type="button" id="btn-sort-bag" class="mini-btn mini-btn-primary" title="빈칸 최소화 자동 정렬 (단축키 S)">자동 정렬</button>
                <button type="button" id="btn-undo-bar" class="mini-btn" title="버린/분해한 아이템 되돌리기 (Ctrl+Z)">복구 <span id="undo-count-badge">0</span></button>
              </div>
            </div>
            <div class="grid-stage" id="bag-stage">
              <div class="grid-rulers-x" aria-hidden="true">${'ABCDEFGHIJ'.split('').map(c => `<span>${c}</span>`).join('')}</div>
              <div class="grid-row-wrap">
                <div class="grid-rulers-y" aria-hidden="true">${[1,2,3,4,5,6].map(n => `<span>${n}</span>`).join('')}</div>
                <div class="inv-grid" id="grid-backpack" data-container="backpack">
                  <div class="grid-cells" id="cells-backpack"></div>
                  <div class="grid-preview-layer" id="preview-backpack"></div>
                  <div class="grid-items-layer" id="items-backpack"></div>
                  <svg class="grid-trail-svg" id="trail-backpack" aria-hidden="true"></svg>
                  <div class="grid-focus-bracket hidden" id="focus-backpack"></div>
                </div>
              </div>
            </div>
            <div class="bag-bench">
              <div class="discard-well" id="discard-well" title="여기에 아이템을 놓아 버립니다 (되돌리기 가능)">
                <span class="discard-icon">⌫</span>
                <span class="discard-text">염전 폐기구 (놓아서 버리기 · 복구 가능)</span>
              </div>
              <button type="button" id="btn-recovery-drawer" class="mini-btn" title="버리거나 분해한 항목 목록 열기">복구함</button>
            </div>
          </section>

          <!-- ZONE 3: STASH (4 TABS x 10x6) -->
          <section class="panel panel-stash" data-pane="stash" aria-label="원정대 창고">
            <div class="panel-head stash-head">
              <div class="stash-tabs" id="stash-tabs" role="tablist" aria-label="창고 탭 4개"></div>
              <div class="panel-actions">
                <button type="button" id="btn-sort-stash" class="mini-btn mini-btn-primary" title="현재 창고 탭 자동 정렬">정렬</button>
              </div>
            </div>
            <div class="grid-stage" id="stash-stage">
              <div class="grid-rulers-x" aria-hidden="true">${'ABCDEFGHIJ'.split('').map(c => `<span>${c}</span>`).join('')}</div>
              <div class="grid-row-wrap">
                <div class="grid-rulers-y" aria-hidden="true">${[1,2,3,4,5,6].map(n => `<span>${n}</span>`).join('')}</div>
                <div class="inv-grid" id="grid-stash" data-container="stash-0">
                  <div class="grid-cells" id="cells-stash"></div>
                  <div class="grid-preview-layer" id="preview-stash"></div>
                  <div class="grid-items-layer" id="items-stash"></div>
                  <svg class="grid-trail-svg" id="trail-stash" aria-hidden="true"></svg>
                  <div class="grid-focus-bracket hidden" id="focus-stash"></div>
                </div>
              </div>
            </div>
            <div class="stash-foot" id="stash-foot"></div>
          </section>

          <!-- ZONE 4: 2-SECOND CONCLUSION-FIRST COMPARISON & INSPECTOR -->
          <aside class="panel panel-inspector" data-pane="compare" aria-label="장비 비교 및 상세 감정">
            <div class="inspector-scroll" id="inspector-content"></div>
          </aside>
        </main>

        <!-- MOBILE QUICK COMPARISON & TOUCH ACTION BAR -->
        <div class="mobile-quick-bar" id="mobile-quick-bar"></div>

        <!-- CONTEXTUAL TRI-MODAL FOOTER HUD -->
        <footer class="hud-footer" id="hud-footer" role="contentinfo"></footer>

        <!-- FLOATING COMPACT CARRY TRAY (zero grid layout shift on pickup!) -->
        <div class="carry-dock hidden" id="carry-dock"></div>

        <!-- FLOATING POINTER CARRY GHOST -->
        <div class="carry-ghost hidden" id="carry-ghost" aria-hidden="true"></div>

        <!-- VIRTUAL GAMEPAD HUD (shown when Keyboard Gamepad Emulator is active) -->
        <div class="vpad-hud hidden" id="vpad-hud" aria-label="가상 게임패드 에뮬레이터"></div>

        <!-- RECOVERY / SOCKET OVERLAY DRAWER -->
        <div class="modal-backdrop hidden" id="modal-backdrop">
          <div class="modal-sheet" id="modal-sheet" role="dialog" aria-modal="true"></div>
        </div>

        <!-- DEMO CURSOR LAYER -->
        <div class="demo-cursor hidden" id="demo-cursor" aria-hidden="true">
          <svg viewBox="0 0 28 32" width="26" height="30">
            <path d="M3,2 L24,15 L14,17 L18,27 L13,29 L9,19 L3,25 Z" fill="#FFF8EE" stroke="#1F2429" stroke-width="2.4" stroke-linejoin="round"/>
            <circle cx="8" cy="10" r="2.2" fill="#C48422"/>
          </svg>
          <span class="demo-keycap hidden" id="demo-keycap"></span>
        </div>

        <!-- TOAST FEEDBACK -->
        <div class="toast-region" id="toast-region" aria-live="polite"></div>
      </div>
    `;

    // Cache key elements
    this.el = {
      shell: this.root.querySelector('.app-shell'),
      searchInput: this.root.querySelector('#search-input'),
      searchClear: this.root.querySelector('#btn-search-clear'),
      searchPresets: this.root.querySelector('#search-presets'),
      searchChips: this.root.querySelector('#search-chips'),
      paperdoll: this.root.querySelector('#paperdoll-grid'),
      charLedger: this.root.querySelector('#char-ledger'),
      equipBadge: this.root.querySelector('#equip-count-badge'),
      materialsPill: this.root.querySelector('#materials-pill'),
      bagBadge: this.root.querySelector('#bag-count-badge'),
      undoBadge: this.root.querySelector('#undo-count-badge'),
      carryDock: this.root.querySelector('#carry-dock'),
      gridBackpack: this.root.querySelector('#grid-backpack'),
      cellsBackpack: this.root.querySelector('#cells-backpack'),
      previewBackpack: this.root.querySelector('#preview-backpack'),
      itemsBackpack: this.root.querySelector('#items-backpack'),
      trailBackpack: this.root.querySelector('#trail-backpack'),
      focusBackpack: this.root.querySelector('#focus-backpack'),
      discardWell: this.root.querySelector('#discard-well'),
      stashTabs: this.root.querySelector('#stash-tabs'),
      gridStash: this.root.querySelector('#grid-stash'),
      cellsStash: this.root.querySelector('#cells-stash'),
      previewStash: this.root.querySelector('#preview-stash'),
      itemsStash: this.root.querySelector('#items-stash'),
      trailStash: this.root.querySelector('#trail-stash'),
      focusStash: this.root.querySelector('#focus-stash'),
      stashFoot: this.root.querySelector('#stash-foot'),
      inspector: this.root.querySelector('#inspector-content'),
      hudFooter: this.root.querySelector('#hud-footer'),
      carryGhost: this.root.querySelector('#carry-ghost'),
      vpadHud: this.root.querySelector('#vpad-hud'),
      modalBackdrop: this.root.querySelector('#modal-backdrop'),
      modalSheet: this.root.querySelector('#modal-sheet'),
      mobileStatRibbon: this.root.querySelector('#mobile-stat-ribbon'),
      mobileNav: this.root.querySelector('#mobile-nav'),
      mobileQuickBar: this.root.querySelector('#mobile-quick-bar'),
      mobileSettingsDrawer: this.root.querySelector('#mobile-settings-drawer'),
      toastRegion: this.root.querySelector('#toast-region'),
      btnMultiToggle: this.root.querySelector('#btn-multi-toggle'),
      btnCbBoost: this.root.querySelector('#btn-cb-boost'),
      btnGamepadEmu: this.root.querySelector('#btn-gamepad-emu'),
      btnSound: this.root.querySelector('#btn-sound'),
      btnDemo: this.root.querySelector('#btn-demo'),
    };

    // Populate static 60 cells for both grids once
    this._populateCells(this.el.cellsBackpack, WORLD.backpackCols, WORLD.backpackRows);
    this._populateCells(this.el.cellsStash, WORLD.stashCols, WORLD.stashRows);

    // Populate search preset buttons
    this.el.searchPresets.innerHTML = SEARCH_PRESETS.map(q =>
      `<button type="button" class="preset-chip" data-preset="${esc(q)}">${esc(q)}</button>`
    ).join('');
  }

  _populateCells(container, cols, rows) {
    let html = '';
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        html += `<div class="grid-cell" data-x="${x}" data-y="${y}"></div>`;
      }
    }
    container.innerHTML = html;
  }

  _bindGlobalEvents() {
    // Font size 3-step controls, presets, and mobile view tabs
    this.root.addEventListener('click', (e) => {
      const fontBtn = e.target.closest('button[data-font-step]');
      if (fontBtn) {
        this.store.setFontScaleStep(Number(fontBtn.dataset.fontStep));
        this.audio.playTick(0.6);
        return;
      }
      const presetBtn = e.target.closest('button[data-preset]');
      if (presetBtn) {
        const q = presetBtn.dataset.preset;
        this.el.searchInput.value = q;
        this.store.setSearchQuery(q);
        this.audio.playTick(0.8);
        return;
      }
      const mtabBtn = e.target.closest('button[data-mtab]');
      if (mtabBtn) {
        this.store.setMobileTab(mtabBtn.dataset.mtab);
        this.audio.playTick(0.5);
        return;
      }
    });

    this.el.searchInput.addEventListener('input', (e) => {
      this.store.setSearchQuery(e.target.value);
    });
    this.el.searchClear.addEventListener('click', () => {
      this.el.searchInput.value = '';
      this.store.setSearchQuery('');
      this.el.searchInput.blur();
    });

    this.el.btnCbBoost.addEventListener('click', () => {
      this.store.toggleColorblindBoost();
      this.audio.playTick(0.9);
      this.store.toast(
        this.store.colorblindBoost
          ? '등급 표식 강조 켜짐 · 모든 타일에 도형·코드·패턴을 크게 표시해요.'
          : '등급 표식 강조를 기본 단계로 되돌렸어요.',
        'info'
      );
    });

    this.el.btnGamepadEmu.addEventListener('click', () => {
      this.store.setGamepadEmulator(!this.store.gamepadEmulatorEnabled);
      this.audio.playTick(1.1);
      this.gamepad.syncSelectionToFocus();
    });

    this.el.btnSound.addEventListener('click', () => {
      this.store.toggleSoundMuted();
      this.audio.setMuted(this.store.soundMuted);
      if (!this.store.soundMuted) this.audio.playTick(1.0);
    });

    this.root.querySelector('#btn-mobile-settings').addEventListener('click', () => {
      this.showMobileSettings = !this.showMobileSettings;
      this.renderMobileSettings();
    });

    this.el.btnMultiToggle.addEventListener('click', () => {
      this.store.multiGrabMode = !this.store.multiGrabMode;
      this.audio.playTick(0.7);
      this.store.toast(
        this.store.multiGrabMode
          ? '다중 집기 모드 켜짐 · 여러 아이템을 차례로 클릭해 한꺼번에 담으세요.'
          : '다중 집기 모드 꺼짐.',
        'info'
      );
      this.renderAll();
    });

    this.root.querySelector('#btn-sort-bag').addEventListener('click', () => {
      this.runAutoSortWithAnimation('backpack');
    });
    this.root.querySelector('#btn-sort-stash').addEventListener('click', () => {
      this.runAutoSortWithAnimation(`stash-${this.store.activeStashTab}`);
    });
    this.root.querySelector('#btn-undo-bar').addEventListener('click', () => {
      if (this.store.undoLastRemoval()) this.audio.playUndo();
    });
    this.root.querySelector('#btn-recovery-drawer').addEventListener('click', () => {
      this.showRecoveryDrawer = true;
      this.showSocketModalFor = null;
      this.renderModal();
    });

    this.el.modalBackdrop.addEventListener('click', (e) => {
      if (e.target === this.el.modalBackdrop) {
        this.showRecoveryDrawer = false;
        this.showSocketModalFor = null;
        this.renderModal();
      }
    });

    // Discard well drop & click
    this.el.discardWell.addEventListener('pointerup', () => {
      if (this.store.carry.length > 0) {
        if (this.store.discardOrDismantle(null, 'discard')) {
          this.audio.playDiscard();
        }
        this._endDragSession();
      }
    });
    this.el.discardWell.addEventListener('click', () => {
      if (this.store.carry.length > 0) {
        if (this.store.discardOrDismantle(null, 'discard')) {
          this.audio.playDiscard();
        }
      }
    });

    // Stash Tab clicks
    this.el.stashTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-stash-idx]');
      if (!btn) return;
      this.store.setActiveStashTab(Number(btn.dataset.stashIdx));
      this.audio.playTick(0.7);
    });

    // Grid & Paperdoll unified Pointer Events (Mouse + Touch first-class!)
    this._bindGridPointerEvents(this.el.gridBackpack, () => 'backpack');
    this._bindGridPointerEvents(this.el.gridStash, () => `stash-${this.store.activeStashTab}`);
    this._bindPaperdollPointerEvents();

    // Global Pointer Move / Up for smooth Drag Ghost & Touch Offset Preview
    window.addEventListener('pointermove', (e) => this._onGlobalPointerMove(e));
    window.addEventListener('pointerup', (e) => this._onGlobalPointerUp(e));
    window.addEventListener('pointercancel', () => this._endDragSession());

    // Keyboard Shortcuts for KBM mode
    window.addEventListener('keydown', (e) => this._onKbmKeyDown(e));
  }

  _bindGridPointerEvents(gridEl, getContainerId) {
    gridEl.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (this.store.carry.length > 0) {
        this.store.cancelCarry();
        this.audio.playDrop();
        return;
      }
      const tile = e.target.closest('.item-tile');
      if (tile) {
        if (this.store.quickEquipOrUnequip(tile.dataset.itemId)) {
          this.audio.playEquip();
        } else {
          this.audio.playInvalid();
        }
      }
    });

    gridEl.addEventListener('pointerdown', (e) => {
      if (e.button === 2) return;
      const isTouch = e.pointerType === 'touch';
      this.store.setInputMode(isTouch ? 'touch' : 'kbm');
      this.pointerPos = { x: e.clientX, y: e.clientY };

      const tile = e.target.closest('.item-tile');
      const containerId = getContainerId();
      const cell = this._clientToGridCell(gridEl, e.clientX, e.clientY, isTouch);

      // Update spatial focus target so switching to gamepad resumes right here!
      if (cell) {
        this.store.focusTarget = { container: containerId, x: cell.x, y: cell.y };
      }

      // If ALREADY carrying item(s)
      if (this.store.carry.length > 0) {
        // Shift+Click or MultiGrab mode on another item -> add to bundle!
        if (tile && (e.shiftKey || this.store.multiGrabMode)) {
          if (this.store.pickupItem(tile.dataset.itemId, true)) {
            this.audio.playPickup(this.store.carry[this.store.carry.length - 1]?.item);
            this._updateCarryGhostPosition();
          }
          return;
        }
        // Otherwise drop at this cell!
        if (cell) {
          const dropCoords = this._computeDropOrigin(containerId, cell.x, cell.y);
          const res = this.store.dropOnGrid(containerId, dropCoords.x, dropCoords.y);
          this._playDropSound(res);
          this._updateCarryGhostPosition();
        }
        return;
      }

      // Not carrying: clicked an item tile
      if (tile) {
        const itemId = tile.dataset.itemId;
        this.store.selectItem(itemId);

        // Shift+Click or MultiGrab mode -> add directly into carry bundle!
        if (e.shiftKey || this.store.multiGrabMode) {
          if (this.store.pickupItem(itemId, true)) {
            this.audio.playPickup(this.store.carry[this.store.carry.length - 1]?.item);
            this._updateCarryGhostPosition();
          }
          return;
        }

        // Start drag-or-click session (on touch: tap selects for action bar, drag lifts!)
        this.dragSession = {
          pointerId: e.pointerId,
          pointerType: e.pointerType,
          itemId,
          startX: e.clientX,
          startY: e.clientY,
          startedDrag: false,
          sourceContainer: containerId,
        };

        // On desktop mouse: immediate classic Diablo pickup if quick click, or smooth drag if moved
        if (!isTouch) {
          if (this.store.pickupItem(itemId, false)) {
            this.audio.playPickup(this.store.carry[0]?.item);
            this.dragSession.pickedOnDown = true;
            this._updateCarryGhostPosition();
          }
        }
      }
    });

    gridEl.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && this.store.inputMode === 'gamepad' && (Math.abs(e.movementX) > 4 || Math.abs(e.movementY) > 4)) {
        if (!this.store.gamepadEmulatorEnabled) {
          this.store.setInputMode('kbm');
        }
      }
      const tile = e.target.closest('.item-tile');
      if (this.store.carry.length === 0) {
        this.store.setHoverItem(tile ? tile.dataset.itemId : null);
      }
    });

    gridEl.addEventListener('pointerleave', () => {
      if (this.hoverGridCell && this.hoverGridCell.containerId === getContainerId()) {
        this.hoverGridCell = null;
        this.renderPreviews();
      }
      if (this.store.carry.length === 0) {
        this.store.setHoverItem(null);
      }
    });
  }

  _bindPaperdollPointerEvents() {
    this.el.paperdoll.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (this.store.carry.length > 0) {
        this.store.cancelCarry();
        this.audio.playDrop();
        return;
      }
      const slotEl = e.target.closest('.equip-slot');
      const itemId = slotEl?.dataset.itemId;
      if (itemId) {
        if (this.store.quickEquipOrUnequip(itemId)) this.audio.playEquip();
        else this.audio.playInvalid();
      }
    });

    this.el.paperdoll.addEventListener('pointerdown', (e) => {
      if (e.button === 2) return;
      const isTouch = e.pointerType === 'touch';
      this.store.setInputMode(isTouch ? 'touch' : 'kbm');
      this.pointerPos = { x: e.clientX, y: e.clientY };

      const slotEl = e.target.closest('.equip-slot');
      if (!slotEl) return;
      const slotId = slotEl.dataset.slotId;
      this.store.focusTarget = { container: 'equipped', slot: slotId };

      if (this.store.carry.length > 0) {
        const res = this.store.dropOnEquipSlot(slotId);
        if (res.ok) {
          if (res.action === 'socket') this.audio.playSocket();
          else this.audio.playEquip();
        } else {
          this.audio.playInvalid();
        }
        this._updateCarryGhostPosition();
        return;
      }

      const item = this.store.equipped[slotId];
      if (item) {
        this.store.selectItem(item.id);
        this.dragSession = {
          pointerId: e.pointerId,
          pointerType: e.pointerType,
          itemId: item.id,
          startX: e.clientX,
          startY: e.clientY,
          startedDrag: false,
          sourceContainer: 'equipped',
        };
        if (!isTouch) {
          if (this.store.pickupItem(item.id, false)) {
            this.audio.playPickup(item);
            this.dragSession.pickedOnDown = true;
            this._updateCarryGhostPosition();
          }
        }
      }
    });

    this.el.paperdoll.addEventListener('pointermove', (e) => {
      const slotEl = e.target.closest('.equip-slot');
      const slotId = slotEl?.dataset.slotId || null;
      if (this.store.carry.length === 0) {
        this.store.setHoverItem(slotId ? this.store.equipped[slotId]?.id || null : null);
      }
    });

    this.el.paperdoll.addEventListener('pointerleave', () => {
      this.hoverEquipSlot = null;
      if (this.store.carry.length === 0) this.store.setHoverItem(null);
      this.renderPreviews();
    });
  }

  _onGlobalPointerMove(e) {
    this.pointerPos = { x: e.clientX, y: e.clientY };
    const isTouch = e.pointerType === 'touch';

    // Touch drag initiation after moving > 10px
    if (this.dragSession && !this.dragSession.startedDrag) {
      const dist = Math.hypot(e.clientX - this.dragSession.startX, e.clientY - this.dragSession.startY);
      if (dist > (isTouch ? 10 : 7)) {
        this.dragSession.startedDrag = true;
        if (!this.dragSession.pickedOnDown && this.store.carry.length === 0) {
          if (this.store.pickupItem(this.dragSession.itemId, false)) {
            this.audio.playPickup(this.store.carry[0]?.item);
          }
        }
      }
    }

    if (this.store.carry.length > 0) {
      this._updateCarryGhostPosition(isTouch);
      this._updateHoverTargetFromPointer(e.clientX, e.clientY, isTouch);
    }
  }

  _onGlobalPointerUp(e) {
    if (!this.dragSession) return;
    const session = this.dragSession;
    const isTouch = e.pointerType === 'touch';

    // If user dragged and released over a target -> drop immediately!
    if (session.startedDrag && this.store.carry.length > 0) {
      this._updateHoverTargetFromPointer(e.clientX, e.clientY, isTouch);

      // Check discard well first
      const discardRect = this.el.discardWell.getBoundingClientRect();
      if (
        e.clientX >= discardRect.left && e.clientX <= discardRect.right &&
        e.clientY >= discardRect.top && e.clientY <= discardRect.bottom
      ) {
        if (this.store.discardOrDismantle(null, 'discard')) {
          this.audio.playDiscard();
        }
        this._endDragSession();
        return;
      }

      if (this.hoverEquipSlot) {
        const res = this.store.dropOnEquipSlot(this.hoverEquipSlot);
        if (res.ok) {
          if (res.action === 'socket') this.audio.playSocket();
          else this.audio.playEquip();
        } else {
          this.audio.playInvalid();
          this.store.cancelCarry();
        }
      } else if (this.hoverGridCell) {
        const dropCoords = this._computeDropOrigin(this.hoverGridCell.containerId, this.hoverGridCell.x, this.hoverGridCell.y);
        const res = this.store.dropOnGrid(this.hoverGridCell.containerId, dropCoords.x, dropCoords.y);
        this._playDropSound(res);
        if (!res.ok) this.store.cancelCarry();
      } else {
        // Released outside any drop target -> return cleanly
        this.store.cancelCarry();
        this.audio.playDrop();
      }
    }

    this._endDragSession();
  }

  _endDragSession() {
    this.dragSession = null;
    this.el.discardWell.classList.remove('drag-over');
    this.renderPreviews();
  }

  _playDropSound(res) {
    if (!res?.ok) { this.audio.playInvalid(); return; }
    if (res.action === 'socket') this.audio.playSocket();
    else if (res.action === 'swap') this.audio.playSwap();
    else this.audio.playDrop(this.store.getActiveInspectItem());
  }

  _updateHoverTargetFromPointer(clientX, clientY, isTouch = false) {
    // On touch, sample 44px above the finger so the user's thumb doesn't cover the preview!
    const sampleY = isTouch ? clientY - 44 : clientY;

    // Discard well highlight
    const dRect = this.el.discardWell.getBoundingClientRect();
    const overDiscard = clientX >= dRect.left && clientX <= dRect.right && sampleY >= dRect.top && sampleY <= dRect.bottom;
    this.el.discardWell.classList.toggle('drag-over', overDiscard);

    // Check grids
    let foundGrid = null;
    for (const [el, cid] of [
      [this.el.gridBackpack, 'backpack'],
      [this.el.gridStash, `stash-${this.store.activeStashTab}`],
    ]) {
      const cell = this._clientToGridCell(el, clientX, sampleY, false);
      if (cell) {
        foundGrid = { containerId: cid, x: cell.x, y: cell.y };
        break;
      }
    }

    // Check equipment slots
    let foundSlot = null;
    if (!foundGrid) {
      const slots = this.el.paperdoll.querySelectorAll('.equip-slot');
      for (const s of slots) {
        const r = s.getBoundingClientRect();
        if (clientX >= r.left && clientX <= r.right && sampleY >= r.top && sampleY <= r.bottom) {
          foundSlot = s.dataset.slotId;
          break;
        }
      }
    }

    const changed =
      this.hoverGridCell?.containerId !== foundGrid?.containerId ||
      this.hoverGridCell?.x !== foundGrid?.x ||
      this.hoverGridCell?.y !== foundGrid?.y ||
      this.hoverEquipSlot !== foundSlot;

    this.hoverGridCell = foundGrid;
    this.hoverEquipSlot = foundSlot;
    if (changed) this.renderPreviews();
  }

  _clientToGridCell(gridEl, clientX, clientY, applyTouchOffset = false) {
    const r = gridEl.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return null;
    const py = applyTouchOffset ? clientY - 44 : clientY;
    if (clientX < r.left || clientX > r.right || py < r.top || py > r.bottom) return null;
    const cols = WORLD.backpackCols;
    const rows = WORLD.backpackRows;
    const x = Math.max(0, Math.min(cols - 1, Math.floor(((clientX - r.left) / r.width) * cols)));
    const y = Math.max(0, Math.min(rows - 1, Math.floor(((py - r.top) / r.height) * rows)));
    return { x, y };
  }

  // Center the footprint nicely under the cursor when carrying a multi-cell item
  _computeDropOrigin(containerId, cursorX, cursorY) {
    if (this.store.carry.length !== 1) return { x: cursorX, y: cursorY };
    const dims = getItemDims(this.store.carry[0].item);
    const grid = this.store.getGrid(containerId);
    const ox = cursorX - Math.floor((dims.w - 1) / 2);
    const oy = cursorY - Math.floor((dims.h - 1) / 2);
    return {
      x: Math.max(0, Math.min(grid.cols - dims.w, ox)),
      y: Math.max(0, Math.min(grid.rows - dims.h, oy)),
    };
  }

  _onKbmKeyDown(e) {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') {
      if (e.key === 'Escape') {
        this.el.searchInput.blur();
      }
      return;
    }

    // Undo (works in both KBM and Emulator!)
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (this.store.undoLastRemoval()) this.audio.playUndo();
      return;
    }

    // Focus search with '/' or 'f'
    if ((e.key === '/' || (e.key.toLowerCase() === 'f' && !this.store.gamepadEmulatorEnabled)) && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      this.el.searchInput.focus();
      this.el.searchInput.select();
      return;
    }

    // When Gamepad Emulator is active, GamepadController handles its keys
    if (this.store.gamepadEmulatorEnabled) return;

    const k = e.key.toLowerCase();
    if (k === 'r') {
      e.preventDefault();
      this.store.setInputMode('kbm');
      const targetId = this.store.carry[0]?.item.id || this.store.hoverItemId || this.store.selectedItemId;
      if (this.store.rotateActiveItem(targetId)) {
        this.audio.playRotate();
        this._updateCarryGhostPosition();
        this.renderPreviews();
      }
      return;
    }

    if (k === 'escape') {
      if (this.showRecoveryDrawer || this.showSocketModalFor) {
        this.showRecoveryDrawer = false;
        this.showSocketModalFor = null;
        this.renderModal();
        return;
      }
      if (this.store.carry.length > 0) {
        this.store.cancelCarry();
        this.audio.playDrop();
        return;
      }
      if (this.store.searchQuery) {
        this.el.searchInput.value = '';
        this.store.setSearchQuery('');
      }
      return;
    }

    if (['1', '2', '3', '4'].includes(k)) {
      this.store.setActiveStashTab(Number(k) - 1);
      this.audio.playTick(0.7);
      return;
    }

    if (k === 'c' || k === 'tab') {
      const inspect = this.store.getActiveInspectItem();
      if (inspect && inspect.slotType === 'ring') {
        e.preventDefault();
        this.store.toggleRingCompareSlot();
        this.audio.playTick(1.0);
      }
      return;
    }

    if (k === 's') {
      e.preventDefault();
      this.runAutoSortWithAnimation('backpack');
      return;
    }

    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      const targetId = this.store.carry.length > 0 ? null : (this.store.hoverItemId || this.store.selectedItemId);
      if (this.store.discardOrDismantle(targetId, 'discard')) {
        this.audio.playDiscard();
      }
      return;
    }
  }

  _onStoreEvent(ev) {
    if (ev.type === 'prefs') {
      this.applyPreferences();
      this.renderMobileSettings();
      return;
    }
    if (ev.type === 'toast') {
      this.showToast(ev.toast.message, ev.toast.tone);
      return;
    }
    if (ev.type === 'hover') {
      this.renderInspector();
      this.renderMobileQuickBar();
      return;
    }
    if (ev.type === 'select') {
      this.renderSelectionHighlight();
      this.renderInspector();
      this.renderMobileQuickBar();
      return;
    }
    if (ev.type === 'input-mode') {
      this.el.shell.dataset.inputMode = this.store.inputMode;
      this.renderHudFooter();
      this.renderFocusAndPreview();
      return;
    }
    this.renderAll();
  }

  applyPreferences() {
    const scales = [1, 1.15, 1.3];
    const scale = scales[this.store.fontScaleStep] || 1;
    document.documentElement.style.setProperty('--font-scale', String(scale));
    this.el.shell.dataset.activeFontStep = String(this.store.fontScaleStep);
    this.el.shell.classList.toggle('cb-boost', this.store.colorblindBoost);

    this.root.querySelectorAll('button[data-font-step]').forEach(btn => {
      btn.classList.toggle('active', Number(btn.dataset.fontStep) === this.store.fontScaleStep);
    });
    this.el.btnCbBoost.classList.toggle('active', this.store.colorblindBoost);
    this.el.btnGamepadEmu.classList.toggle('active', this.store.gamepadEmulatorEnabled);
    this.el.btnSound.classList.toggle('muted', this.store.soundMuted);
    this.el.btnSound.querySelector('.tool-label').textContent = this.store.soundMuted ? '음소거' : '소리';
  }

  renderAll() {
    this.el.shell.dataset.inputMode = this.store.inputMode;
    this.el.shell.dataset.mobileTab = this.store.mobileTab;
    this.el.btnMultiToggle.classList.toggle('active', this.store.multiGrabMode);
    this.el.btnGamepadEmu.classList.toggle('active', this.store.gamepadEmulatorEnabled);

    this.renderSearchUI();
    this.renderPaperdoll();
    this.renderCharLedger();
    this.renderGrid('backpack', this.el.itemsBackpack);
    this.renderStashTabs();
    this.el.gridStash.dataset.container = `stash-${this.store.activeStashTab}`;
    this.renderGrid(`stash-${this.store.activeStashTab}`, this.el.itemsStash);
    this.renderCarryDock();
    this.renderCarryGhost();
    this.renderInspector();
    this.renderHudFooter();
    this.renderVirtualGamepad();
    this.renderFocusAndPreview();
    this.renderMobileChrome();
    this.renderMobileQuickBar();
    this.renderModal();
  }

  renderSearchUI() {
    const parsed = this.store.parsedSearch;
    this.el.searchClear.classList.toggle('hidden', !this.store.searchQuery);

    if (parsed.empty) {
      this.el.searchChips.classList.add('hidden');
      this.el.searchPresets.classList.remove('hidden');
      return;
    }

    this.el.searchPresets.classList.add('hidden');
    this.el.searchChips.classList.remove('hidden');

    // Count matches across all containers
    const ctx = { equipped: this.store.equipped };
    let totalMatches = 0;
    for (const it of Object.values(this.store.equipped)) {
      if (it && matchesParsedQuery(it, parsed, ctx)) totalMatches++;
    }
    for (const it of this.store.backpack) {
      if (matchesParsedQuery(it, parsed, ctx)) totalMatches++;
    }
    for (const tab of this.store.stashes) {
      for (const it of tab) {
        if (matchesParsedQuery(it, parsed, ctx)) totalMatches++;
      }
    }

    this.el.searchChips.innerHTML =
      parsed.chips.map(c => `<span class="filter-chip">${esc(c)}</span>`).join('') +
      `<span class="filter-count ${totalMatches === 0 ? 'zero' : ''}">일치 ${totalMatches}개</span>`;
  }

  renderPaperdoll() {
    const equipped = this.store.equipped;
    const parsed = this.store.parsedSearch;
    const ctx = { equipped };
    const is2H = equipped.mainHand?.handed === '2h';

    let equippedCount = 0;
    this.el.paperdoll.innerHTML = EQUIP_SLOTS.map(slot => {
      const item = equipped[slot.id];
      if (item) equippedCount++;
      const lockedBy2H = slot.id === 'offHand' && is2H && !item;
      const isSelected = item && item.id === this.store.selectedItemId;
      const isFocused = this.store.inputMode === 'gamepad' &&
        this.store.focusTarget?.container === 'equipped' &&
        this.store.focusTarget?.slot === slot.id;
      const matches = !item || parsed.empty || matchesParsedQuery(item, parsed, ctx);

      // Compatibility highlight when carrying an item
      let carryHint = '';
      if (this.store.carry.length === 1) {
        const held = this.store.carry[0].item;
        if (held.kind === 'gem' && item && canSocketGemInto(held, item)) {
          carryHint = 'hint-socket';
        } else if (this.store.canEquipInSlot(held, slot.id)) {
          carryHint = 'hint-compat';
        } else if (slot.id === 'offHand' && held.handed === '2h' && item) {
          carryHint = 'hint-displace';
        }
      }

      const rar = item ? RARITIES[item.rarity] : null;
      const socketDots = item && item.sockets > 0 ? this._renderSocketDots(item) : '';

      return `
        <div
          class="equip-slot ${item ? `rarity-${item.rarity}` : 'is-empty'} ${lockedBy2H ? 'is-2h-locked' : ''} ${isSelected ? 'is-selected' : ''} ${isFocused ? 'is-focused' : ''} ${!matches ? 'search-dim' : (!parsed.empty && item ? 'search-hit' : '')} ${carryHint}"
          data-slot-id="${slot.id}"
          data-item-id="${item ? item.id : ''}"
          title="${item ? `${item.name} (${rar.name})` : slot.name}"
        >
          <span class="slot-label">${slot.short}</span>
          ${item ? `
            <span class="rarity-stamp" style="color:${rar.color}" title="${rar.name} (${rar.stampName})">${rar.stamp}<span class="cb-code">${rar.code}</span></span>
            <div class="slot-art">${renderItemSvg(item)}</div>
            ${socketDots}
            ${item.setId ? `<span class="set-pip" title="${esc(SETS[item.setId].name)}">S</span>` : ''}
            ${this._renderDismantleOverlay(item.id)}
          ` : lockedBy2H ? `
            <div class="slot-2h-ghost">
              ${renderItemSvg(equipped.mainHand)}
              <span class="slot-2h-tag">양손 점유</span>
            </div>
          ` : `
            <div class="slot-empty-icon">${renderSlotPlaceholderSvg(slot.id)}</div>
          `}
        </div>
      `;
    }).join('');

    this.el.equipBadge.textContent = `${equippedCount}/12`;
    this.el.materialsPill.innerHTML = `
      <span class="mat-chip" title="황동 파편">황동 <b>${this.store.materials.brass}</b></span>
      <span class="mat-chip" title="유약 가루">유약 <b>${this.store.materials.glaze}</b></span>
      <span class="mat-chip" title="염화 결정">결정 <b>${this.store.materials.crystal}</b></span>
    `;
  }

  renderCharLedger() {
    const st = computeCharacterStats(this.store.equipped);
    const resBar = (r, cls) => {
      const pct = Math.max(0, Math.min(100, (r.effective / r.cap) * 100));
      return `
        <div class="res-row ${cls} ${r.capped ? 'is-capped' : ''}">
          <span class="res-name">${r.name.replace(' 저항', '')}</span>
          <div class="res-track" aria-label="${r.name} ${r.effective}% / 상한 ${r.cap}%">
            <div class="res-fill" style="width:${pct}%"></div>
            <div class="res-cap-tick" title="상한 ${r.cap}%"></div>
          </div>
          <span class="res-val">${r.effective}%${r.capped ? '<em class="cap-tag">상한</em>' : ''}</span>
        </div>
      `;
    };

    const setBadges = Object.values(st.activeSets).map(entry => {
      const activeCount = entry.activeTierCounts.length;
      const maxNeed = entry.set.bonuses[entry.set.bonuses.length - 1].count;
      return `
        <div class="active-set-chip ${activeCount > 0 ? 'is-on' : ''}" title="${esc(entry.set.bonuses.map(b => `(${b.count}세트) ${b.label}`).join(' / '))}">
          <span class="set-glyph">◎</span>
          <span class="set-name">${esc(entry.set.short)}</span>
          <span class="set-cnt">${entry.count}/${maxNeed}</span>
        </div>
      `;
    }).join('');

    this.el.charLedger.innerHTML = `
      <div class="core-metrics">
        <div class="metric-card">
          <span class="metric-lbl">초당 피해</span>
          <strong class="metric-val">${st.dps.toLocaleString()}</strong>
          <span class="metric-sub">치확 ${st.critChance}% · ${st.aps}/s</span>
        </div>
        <div class="metric-card">
          <span class="metric-lbl">유효 생존력</span>
          <strong class="metric-val">${st.ehp.toLocaleString()}</strong>
          <span class="metric-sub">체력 ${st.maxHp} · 방어 ${st.armor}${st.blockChance ? ` · 막기 ${st.blockChance}%` : ''}</span>
        </div>
      </div>
      <div class="resist-panel">
        <div class="resist-head">
          <span>원소 저항</span>
          <span class="resist-cap-note">상한 ${st.resists.fire.cap}%</span>
        </div>
        ${resBar(st.resists.fire, 'res-fire')}
        ${resBar(st.resists.cold, 'res-cold')}
        ${resBar(st.resists.light, 'res-light')}
      </div>
      <div class="sets-panel">
        <div class="sets-head">활성 세트 · 총 아이템 ${this.store.getAllItemsCount()}개</div>
        <div class="sets-list">${setBadges || '<span class="muted-note">장착된 세트 조각 없음</span>'}</div>
      </div>
    `;
  }

  renderGrid(containerId, itemsLayer) {
    const grid = this.store.getGrid(containerId);
    if (!grid) return;

    const parsed = this.store.parsedSearch;
    const ctx = { equipped: this.store.equipped };
    let usedCells = 0;

    itemsLayer.innerHTML = grid.items.map(item => {
      const dims = getItemDims(item);
      usedCells += dims.w * dims.h;
      const rar = RARITIES[item.rarity];
      const isSelected = item.id === this.store.selectedItemId;
      const matches = parsed.empty || matchesParsedQuery(item, parsed, ctx);
      const socketDots = item.sockets > 0 ? this._renderSocketDots(item) : '';

      return `
        <div
          class="item-tile rarity-${item.rarity} pattern-${rar.pattern} ${item.rotated ? 'is-rotated' : ''} ${isSelected ? 'is-selected' : ''} ${!matches ? 'search-dim' : (!parsed.empty ? 'search-hit' : '')}"
          data-item-id="${item.id}"
          data-container="${containerId}"
          style="--ix:${item.x};--iy:${item.y};--iw:${dims.w};--ih:${dims.h};"
          title="${esc(item.name)} (${rar.name} · ${dims.w}×${dims.h})"
        >
          <span class="rarity-stamp" style="color:${rar.color}">${rar.stamp}<span class="cb-code">${rar.code}</span></span>
          ${item.setId ? `<span class="set-pip" title="${esc(SETS[item.setId].name)}">S</span>` : ''}
          ${item.rotated ? `<span class="rot-pip" title="90° 회전됨">↻</span>` : ''}
          <div class="tile-art ${item.rotated ? 'art-rotated' : ''}">${renderItemSvg(item)}</div>
          ${socketDots}
          ${this._renderDismantleOverlay(item.id)}
        </div>
      `;
    }).join('');

    if (containerId === 'backpack') {
      this.el.bagBadge.textContent = `${usedCells}/${grid.cols * grid.rows}칸 · ${grid.items.length}개`;
      this.el.undoBadge.textContent = String(this.store.recoveryStack.length);
      this.root.querySelector('#btn-undo-bar').disabled = this.store.recoveryStack.length === 0;
    } else {
      const tab = STASH_TABS[this.store.activeStashTab];
      this.el.stashFoot.innerHTML = `
        <span>${tab.roman}. ${tab.name} (${tab.subtitle})</span>
        <span class="mono-num">${usedCells}/${grid.cols * grid.rows}칸 · ${grid.items.length}개 보관 중</span>
      `;
    }
  }

  _renderSocketDots(item) {
    const dots = [];
    for (let i = 0; i < (item.sockets || 0); i++) {
      const gem = item.gems?.[i];
      if (gem) {
        const fam = GEM_FAMILIES[gem.gemFamily];
        dots.push(`<span class="socket-dot filled" style="background:${fam.color};border-color:${fam.light}" title="${esc(gem.name)}"></span>`);
      } else {
        dots.push(`<span class="socket-dot empty" title="빈 소켓"></span>`);
      }
    }
    return `<div class="tile-sockets">${dots.join('')}</div>`;
  }

  _renderDismantleOverlay(itemId) {
    if (this.dismantleProgress.itemId !== itemId || this.dismantleProgress.value <= 0) return '';
    const pct = Math.round(this.dismantleProgress.value * 100);
    const dashOffset = 100 - pct;
    return `
      <div class="dismantle-ring-overlay">
        <svg viewBox="0 0 36 36" class="dismantle-ring-svg">
          <circle cx="18" cy="18" r="15" class="ring-bg"/>
          <circle cx="18" cy="18" r="15" class="ring-fg" stroke-dasharray="100" stroke-dashoffset="${dashOffset}"/>
        </svg>
        <span class="dismantle-pct">${pct}%</span>
      </div>
    `;
  }

  renderStashTabs() {
    const parsed = this.store.parsedSearch;
    const ctx = { equipped: this.store.equipped };

    this.el.stashTabs.innerHTML = STASH_TABS.map(tab => {
      const items = this.store.stashes[tab.index];
      const matchCount = parsed.empty
        ? null
        : items.filter(it => matchesParsedQuery(it, parsed, ctx)).length;
      const isActive = tab.index === this.store.activeStashTab;
      return `
        <button
          type="button"
          role="tab"
          aria-selected="${isActive}"
          class="stash-tab-btn ${isActive ? 'active' : ''} ${matchCount > 0 ? 'has-match' : ''}"
          data-stash-idx="${tab.index}"
          title="${tab.roman}. ${tab.name} (${tab.subtitle})"
        >
          <span class="tab-roman">${tab.roman}</span>
          <span class="tab-name">${tab.name}</span>
          ${matchCount !== null ? `<span class="tab-match-badge ${matchCount === 0 ? 'zero' : ''}">${matchCount}</span>` : `<span class="tab-count">${items.length}</span>`}
        </button>
      `;
    }).join('');
  }

  renderCarryDock() {
    if (this.store.carry.length === 0) {
      this.el.carryDock.classList.add('hidden');
      return;
    }
    this.el.carryDock.classList.remove('hidden');
    const thumbs = this.store.carry.map((c, idx) => `
      <span class="carry-pill rarity-${c.item.rarity}" title="${esc(c.item.name)}">
        <span class="carry-pill-svg">${renderItemSvg(c.item)}</span>
        <span class="carry-pill-name">${esc(c.item.name)}</span>
        ${idx === 0 && c.item.w !== c.item.h ? `<span class="carry-dims">${getItemDims(c.item).w}×${getItemDims(c.item).h}</span>` : ''}
      </span>
    `).join('');

    this.el.carryDock.innerHTML = `
      <div class="carry-dock-head">
        <strong>운반 중 (${this.store.carry.length}개)</strong>
        <div class="carry-dock-btns">
          ${this.store.carry.length === 1 && this.store.carry[0].item.w !== this.store.carry[0].item.h
            ? `<button type="button" class="mini-btn" id="btn-carry-rot">회전 (R)</button>` : ''}
          <button type="button" class="mini-btn" id="btn-carry-discard">버리기</button>
          <button type="button" class="mini-btn" id="btn-carry-cancel">취소</button>
        </div>
      </div>
      <div class="carry-dock-items">${thumbs}</div>
    `;

    this.el.carryDock.querySelector('#btn-carry-rot')?.addEventListener('click', () => {
      if (this.store.rotateActiveItem()) {
        this.audio.playRotate();
        this._updateCarryGhostPosition();
        this.renderPreviews();
      }
    });
    this.el.carryDock.querySelector('#btn-carry-discard')?.addEventListener('click', () => {
      if (this.store.discardOrDismantle(null, 'discard')) this.audio.playDiscard();
    });
    this.el.carryDock.querySelector('#btn-carry-cancel')?.addEventListener('click', () => {
      this.store.cancelCarry();
      this.audio.playDrop();
    });
  }

  renderCarryGhost() {
    if (this.store.carry.length === 0 || this.store.inputMode === 'gamepad') {
      this.el.carryGhost.classList.add('hidden');
      return;
    }
    const primary = this.store.carry[0].item;
    const dims = getItemDims(primary);
    const rar = RARITIES[primary.rarity];
    this.el.carryGhost.classList.remove('hidden');
    this.el.carryGhost.className = `carry-ghost rarity-${primary.rarity}`;
    this.el.carryGhost.style.setProperty('--gw', String(dims.w));
    this.el.carryGhost.style.setProperty('--gh', String(dims.h));
    this.el.carryGhost.innerHTML = `
      <div class="ghost-art ${primary.rotated ? 'art-rotated' : ''}">${renderItemSvg(primary)}</div>
      ${this.store.carry.length > 1 ? `<span class="ghost-stack-badge">×${this.store.carry.length}</span>` : ''}
      <span class="ghost-stamp" style="color:${rar.color}">${rar.stamp}</span>
    `;
    this._updateCarryGhostPosition(this.store.inputMode === 'touch');
  }

  _updateCarryGhostPosition(isTouch = false) {
    if (this.store.carry.length === 0 || this.store.inputMode === 'gamepad') {
      this.el.carryGhost.classList.add('hidden');
      return;
    }
    const yOff = isTouch ? -48 : 0;
    this.el.carryGhost.style.transform = `translate3d(${Math.round(this.pointerPos.x)}px, ${Math.round(this.pointerPos.y + yOff)}px, 0) translate(-50%, -50%)`;
  }

  renderSelectionHighlight() {
    this.root.querySelectorAll('.item-tile.is-selected, .equip-slot.is-selected').forEach(n => n.classList.remove('is-selected'));
    if (this.store.selectedItemId) {
      this.root.querySelectorAll(`[data-item-id="${this.store.selectedItemId}"]`).forEach(n => n.classList.add('is-selected'));
    }
  }

  // Render live Placement Preview (single, swap, socket, multi-bundle) AND Gamepad Focus Bracket!
  renderFocusAndPreview() {
    this.renderPreviews();

    // Update Gamepad visual focus bracket
    const isPad = this.store.inputMode === 'gamepad';
    this.el.focusBackpack.classList.add('hidden');
    this.el.focusStash.classList.add('hidden');
    this.el.paperdoll.querySelectorAll('.equip-slot.is-focused').forEach(n => n.classList.remove('is-focused'));

    if (!isPad) return;

    const f = this.store.focusTarget;
    if (!f) return;

    if (f.container === 'equipped') {
      const slotEl = this.el.paperdoll.querySelector(`[data-slot-id="${f.slot}"]`);
      slotEl?.classList.add('is-focused');
      return;
    }

    const isBag = f.container === 'backpack';
    const bracket = isBag ? this.el.focusBackpack : this.el.focusStash;
    const containerId = isBag ? 'backpack' : `stash-${this.store.activeStashTab}`;
    const grid = this.store.getGrid(containerId);

    // Determine bracket footprint: if carrying 1 item -> carried dims; else if over an item -> item dims; else 1x1
    let bx = f.x;
    let by = f.y;
    let bw = 1;
    let bh = 1;
    if (this.store.carry.length === 1) {
      const dims = getItemDims(this.store.carry[0].item);
      bw = dims.w;
      bh = dims.h;
      bx = Math.max(0, Math.min(grid.cols - bw, bx));
      by = Math.max(0, Math.min(grid.rows - bh, by));
    } else if (this.store.carry.length === 0) {
      const hovered = grid.items.find(it => {
        const d = getItemDims(it);
        return f.x >= it.x && f.x < it.x + d.w && f.y >= it.y && f.y < it.y + d.h;
      });
      if (hovered) {
        const d = getItemDims(hovered);
        bx = hovered.x;
        by = hovered.y;
        bw = d.w;
        bh = d.h;
      }
    }

    bracket.classList.remove('hidden');
    bracket.style.setProperty('--ix', String(bx));
    bracket.style.setProperty('--iy', String(by));
    bracket.style.setProperty('--iw', String(bw));
    bracket.style.setProperty('--ih', String(bh));
  }

  renderPreviews() {
    this.el.previewBackpack.innerHTML = '';
    this.el.previewStash.innerHTML = '';
    this.root.querySelectorAll('.item-tile.swap-target, .item-tile.socket-target').forEach(n => {
      n.classList.remove('swap-target', 'socket-target');
    });
    this.el.paperdoll.querySelectorAll('.equip-slot.hover-drop').forEach(n => n.classList.remove('hover-drop'));

    if (this.store.carry.length === 0) return;

    // Determine active target cell from either Pointer hover OR Gamepad focus
    let target = null;
    if (this.store.inputMode === 'gamepad') {
      const f = this.store.focusTarget;
      if (f && f.container === 'equipped') {
        const slotEl = this.el.paperdoll.querySelector(`[data-slot-id="${f.slot}"]`);
        slotEl?.classList.add('hover-drop');
        return;
      }
      if (f && (f.container === 'backpack' || f.container.startsWith('stash-'))) {
        const cid = f.container.startsWith('stash-') ? `stash-${this.store.activeStashTab}` : 'backpack';
        target = { containerId: cid, x: f.x, y: f.y, exactOrigin: true };
      }
    } else {
      if (this.hoverEquipSlot) {
        const slotEl = this.el.paperdoll.querySelector(`[data-slot-id="${this.hoverEquipSlot}"]`);
        slotEl?.classList.add('hover-drop');
        return;
      }
      if (this.hoverGridCell) {
        target = { ...this.hoverGridCell, exactOrigin: false };
      }
    }

    if (!target) return;
    const grid = this.store.getGrid(target.containerId);
    const layer = target.containerId === 'backpack' ? this.el.previewBackpack : this.el.previewStash;

    // Multi-bundle preview
    if (this.store.carry.length > 1) {
      const bundleItems = this.store.carry.map(c => c.item);
      const plan = planBundlePlacement(grid.items, grid.cols, grid.rows, bundleItems, target.x, target.y);
      layer.innerHTML = plan.placements.map((p, i) => `
        <div class="preview-box ${plan.allFit ? 'preview-valid' : 'preview-invalid'}" style="--ix:${p.x};--iy:${p.y};--iw:${p.w};--ih:${p.h};">
          ${i === 0 ? `<span class="preview-badge">${plan.allFit ? `${bundleItems.length}개 일괄 놓기` : `${plan.missingCount}개 공간 부족`}</span>` : ''}
        </div>
      `).join('');
      return;
    }

    // Single item preview
    const held = this.store.carry[0].item;
    const dims = getItemDims(held);
    const origin = target.exactOrigin
      ? { x: Math.max(0, Math.min(grid.cols - dims.w, target.x)), y: Math.max(0, Math.min(grid.rows - dims.h, target.y)) }
      : this._computeDropOrigin(target.containerId, target.x, target.y);

    const evalRes = evaluateSinglePlacement(grid.items, grid.cols, grid.rows, held, origin.x, origin.y);
    const cls = evalRes.status === 'place' ? 'preview-valid'
      : evalRes.status === 'swap' ? 'preview-swap'
      : evalRes.status === 'socket' ? 'preview-socket'
      : 'preview-invalid';

    const badge = evalRes.status === 'swap' ? `교환: ${evalRes.targetItem.name}`
      : evalRes.status === 'socket' ? '보석 장착'
      : evalRes.status === 'invalid' ? '놓기 불가'
      : (this.store.inputMode === 'gamepad' ? '여기에 놓기 (A)' : '');

    if (evalRes.status === 'swap' && evalRes.targetItem) {
      this.root.querySelector(`[data-item-id="${evalRes.targetItem.id}"]`)?.classList.add('swap-target');
    } else if (evalRes.status === 'socket' && evalRes.targetItem) {
      this.root.querySelector(`[data-item-id="${evalRes.targetItem.id}"]`)?.classList.add('socket-target');
    }

    layer.innerHTML = `
      <div class="preview-box ${cls}" style="--ix:${origin.x};--iy:${origin.y};--iw:${dims.w};--ih:${dims.h};">
        ${this.store.inputMode === 'gamepad' ? `<div class="preview-ghost-art ${held.rotated ? 'art-rotated' : ''}">${renderItemSvg(held)}</div>` : ''}
        ${badge ? `<span class="preview-badge">${esc(badge)}</span>` : ''}
      </div>
    `;
  }

  // 2-Second Conclusion-First Comparison & Item Inspector Panel
  renderInspector() {
    const item = this.store.getActiveInspectItem();
    if (!item) {
      this.el.inspector.innerHTML = `
        <div class="inspector-empty">
          <div class="empty-seal">감정 대기</div>
          <p>아이템에 커서를 올리거나 선택하면<br/>현재 장착 장비와 비교한 <strong>결론</strong>을 2초 안에 알려드려요.</p>
        </div>
      `;
      return;
    }

    const cmp = compareItem(this.store.equipped, item, this.store.preferredRingSlot);
    const rar = RARITIES[item.rarity];
    const loc = this.store.findItemLocation(item.id);
    const isEquipped = loc?.container === 'equipped';
    const standaloneDps = computeItemStandaloneDps(item);

    // 1. Verdict Banner (Conclusion FIRST!)
    let verdictHtml = `
      <div class="verdict-banner verdict-${cmp.verdict}">
        <div class="verdict-top">
          <span class="verdict-tag"><span class="v-sym">${cmp.verdictSymbol}</span> ${cmp.verdictLabel}</span>
          ${cmp.mode === 'compare' ? `<span class="verdict-target">비교: ${esc(cmp.targetSlotName)}${cmp.replacedItems.length === 2 ? ' + 보조장비' : ''}</span>` : ''}
        </div>
        <p class="verdict-headline">${esc(cmp.headline)}</p>
        ${cmp.mode === 'compare' ? `
          <div class="delta-chips">
            <div class="delta-chip ${cmp.dpsPct > 0.4 ? 'pos' : cmp.dpsPct < -0.4 ? 'neg' : 'neu'}">
              <span class="dc-lbl">초당 피해</span>
              <strong class="dc-val">${cmp.dpsPct >= 0 ? '+' : ''}${cmp.dpsPct}%</strong>
            </div>
            <div class="delta-chip ${cmp.ehpPct > 0.4 ? 'pos' : cmp.ehpPct < -0.4 ? 'neg' : 'neu'}">
              <span class="dc-lbl">생존력</span>
              <strong class="dc-val">${cmp.ehpPct >= 0 ? '+' : ''}${cmp.ehpPct}%</strong>
            </div>
            <div class="delta-chip ${this._getAlertChipTone(cmp)}">
              <span class="dc-lbl">저항·세트</span>
              <strong class="dc-val">${this._getAlertChipText(cmp)}</strong>
            </div>
          </div>
        ` : ''}
      </div>
    `;

    // 2. Dual Ring Slot Switcher (when comparing a ring!)
    let ringSwitcherHtml = '';
    if (cmp.mode === 'compare' && cmp.isRingPair) {
      const r1 = this.store.equipped.ring1;
      const r2 = this.store.equipped.ring2;
      const keyHint = this.store.inputMode === 'gamepad' ? 'LT' : 'C';
      ringSwitcherHtml = `
        <div class="ring-switcher">
          <div class="rs-head">
            <span>비교 반지 칸 선택</span>
            <span class="rs-hint">단축키 ${keyHint} 전환</span>
          </div>
          <div class="rs-btns">
            <button type="button" class="rs-btn ${cmp.activeSlot === 'ring1' ? 'active' : ''}" data-ring-slot="ring1">
              <span>왼손 반지 ${cmp.recommendedSlot === 'ring1' ? '<em>추천</em>' : ''}</span>
              <small>${esc(r1 ? r1.name : '비어 있음')} (${cmp.ringSims.ring1.dpsPct >= 0 ? '+' : ''}${cmp.ringSims.ring1.dpsPct}%)</small>
            </button>
            <button type="button" class="rs-btn ${cmp.activeSlot === 'ring2' ? 'active' : ''}" data-ring-slot="ring2">
              <span>오른손 반지 ${cmp.recommendedSlot === 'ring2' ? '<em>추천</em>' : ''}</span>
              <small>${esc(r2 ? r2.name : '비어 있음')} (${cmp.ringSims.ring2.dpsPct >= 0 ? '+' : ''}${cmp.ringSims.ring2.dpsPct}%)</small>
            </button>
          </div>
        </div>
      `;
    }

    // 3. Critical Trade-off & Set/2H/Cap Alerts
    let alertsHtml = '';
    if (cmp.mode === 'compare') {
      const alertItems = [];
      for (const sc of cmp.setChanges) {
        if (sc.type === 'broken') {
          alertItems.push(`<li class="alert-row alert-danger"><b>◎ 세트 깨짐</b> ${esc(sc.fullName)} ${sc.tier}세트 해제 (${esc(sc.detail)})</li>`);
        } else {
          alertItems.push(`<li class="alert-row alert-good"><b>◎ 세트 완성</b> ${esc(sc.fullName)} ${sc.tier}세트 발동 (${esc(sc.detail)})</li>`);
        }
      }
      for (const ra of cmp.resistAlerts) {
        if (ra.type === 'cap-breach') {
          alertItems.push(`<li class="alert-row alert-danger"><b>▲ 상한 이탈</b> ${esc(ra.phrase)}</li>`);
        } else if (ra.type === 'cap-reach') {
          alertItems.push(`<li class="alert-row alert-good"><b>✓ 상한 도달</b> ${esc(ra.phrase)}</li>`);
        }
      }
      for (const cn of cmp.contextNotes) {
        alertItems.push(`<li class="alert-row alert-warn"><b>⇄ 양손 비교</b> ${esc(cn)}</li>`);
      }
      for (const gn of cmp.gemNotes) {
        alertItems.push(`<li class="alert-row alert-info"><b>◇ 소켓 참고</b> ${esc(gn)}</li>`);
      }
      if (alertItems.length > 0) {
        alertsHtml = `<ul class="compare-alerts">${alertItems.join('')}</ul>`;
      }
    }

    // 4. Item Archival Spec Sheet
    const affixLines = Object.entries(item.affixes || {}).map(([k, v]) => `<li>${esc(formatStatLine(k, v))}</li>`).join('');

    let gemEffectHtml = '';
    if (item.kind === 'gem') {
      const fam = GEM_FAMILIES[item.gemFamily];
      const t = item.gemTier || 0;
      gemEffectHtml = `
        <ul class="affix-list">
          <li>무기 장착: <strong>${fam.effects.weapon.label} +${fam.effects.weapon.values[t]}</strong></li>
          <li>방어구 장착: <strong>${fam.effects.armor.label} +${fam.effects.armor.values[t]}%</strong></li>
          <li>장신구 장착: <strong>${fam.effects.jewelry.label} +${fam.effects.jewelry.values[t]}${fam.effects.jewelry.stat === 'armor' ? '' : '%'}</strong></li>
        </ul>
      `;
    }

    // Socket Interactive List
    let socketsHtml = '';
    if (item.sockets > 0) {
      const slots = [];
      for (let i = 0; i < item.sockets; i++) {
        const gem = item.gems?.[i];
        if (gem) {
          const b = getGemBonusForItem(gem, item, 1);
          slots.push(`
            <div class="socket-row filled">
              <span class="socket-mini-art">${renderItemSvg(gem)}</span>
              <span class="socket-desc"><b>${esc(gem.name)}</b> <small>${b ? formatStatLine(b.stat, b.value) : ''}</small></span>
              <button type="button" class="mini-btn" data-unsocket-host="${item.id}" data-unsocket-idx="${i}">분리</button>
            </div>
          `);
        } else {
          slots.push(`
            <div class="socket-row empty">
              <span class="socket-empty-ring">◯</span>
              <span class="socket-desc">빈 소켓</span>
              <button type="button" class="mini-btn mini-btn-primary" data-open-socket="${item.id}">보석 장착</button>
            </div>
          `);
        }
      }
      socketsHtml = `<div class="sockets-section"><div class="sub-head">소켓 (${item.gems?.length || 0}/${item.sockets})</div>${slots.join('')}</div>`;
    }

    // Set Lore & Bonuses block
    let setSectionHtml = '';
    if (item.setId && SETS[item.setId]) {
      const sDef = SETS[item.setId];
      const st = computeCharacterStats(this.store.equipped);
      const curCount = st.activeSets[item.setId]?.count || 0;
      setSectionHtml = `
        <div class="set-info-box">
          <div class="set-info-head">◎ ${esc(sDef.name)} <span>(${curCount}조각 장착 중)</span></div>
          <ul class="set-bonus-list">
            ${sDef.bonuses.map(b => `<li class="${curCount >= b.count ? 'active' : ''}">(${b.count}세트) ${esc(b.label)}</li>`).join('')}
          </ul>
        </div>
      `;
    }

    // Compact Stat Diff Table
    let diffTableHtml = '';
    if (cmp.mode === 'compare' && cmp.statDiffs.length > 0) {
      diffTableHtml = `
        <div class="diff-section">
          <div class="sub-head">핵심 수치 변화 (현재 → 교체 후)</div>
          <div class="diff-rows">
            ${cmp.statDiffs.map(d => `
              <div class="diff-row">
                <span class="dr-lbl">${esc(d.label)}</span>
                <span class="dr-vals">${d.before}${d.unit} → <b>${d.after}${d.unit}</b>${esc(d.suffix)}</span>
                <span class="dr-delta ${d.diff > 0 ? 'pos' : 'neg'}">${d.diff > 0 ? '+' : ''}${d.diff}${d.unit}</span>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    // Direct Action Buttons (first-class for Touch + Mouse + Keyboard!)
    const canRot = item.w !== item.h && !isEquipped;
    const actionsHtml = `
      <div class="inspector-actions">
        ${item.kind === 'equipment' ? `
          <button type="button" class="act-btn act-primary" data-act="equip" data-item-id="${item.id}">
            ${isEquipped ? '가방으로 해제' : (cmp.isRingPair ? `${EQUIP_SLOT_MAP[cmp.activeSlot].short} 교체` : '장착 / 교체')}
          </button>
        ` : `
          <button type="button" class="act-btn act-primary" data-act="equip" data-item-id="${item.id}">빈 소켓에 바로 장착</button>
        `}
        <button type="button" class="act-btn" data-act="pickup" data-item-id="${item.id}">들기</button>
        ${canRot ? `<button type="button" class="act-btn" data-act="rotate" data-item-id="${item.id}">회전 (R)</button>` : ''}
        ${!isEquipped ? `<button type="button" class="act-btn" data-act="multi" data-item-id="${item.id}">다중 담기</button>` : ''}
        <button type="button" class="act-btn act-danger hold-dismantle-btn" data-act="hold-dismantle" data-item-id="${item.id}">
          길게 눌러 분해
        </button>
        <button type="button" class="act-btn" data-act="discard" data-item-id="${item.id}">버리기</button>
      </div>
    `;

    this.el.inspector.innerHTML = `
      ${verdictHtml}
      ${ringSwitcherHtml}
      ${alertsHtml}
      <div class="item-card rarity-${item.rarity}">
        <div class="item-card-head">
          <div class="item-card-art">${renderItemSvg(item)}</div>
          <div class="item-card-meta">
            <div class="ic-rarity-row">
              <span class="ic-rarity-pill" style="color:${rar.color};border-color:${rar.border};background:${rar.bg}">${rar.stamp} ${rar.name} · ${rar.materialName}</span>
              <span class="ic-size-pill">${getItemDims(item).w}×${getItemDims(item).h}</span>
              <span class="ic-lvl-pill">Lv.${item.level}</span>
            </div>
            <h3 class="ic-name">${esc(item.name)}</h3>
            <div class="ic-sub">${esc(item.subtypeLabel)}</div>
          </div>
        </div>
        <div class="ic-primary-stats">
          ${standaloneDps > 0 ? `<div class="primary-stat"><span>무기 초당 피해</span><strong>${standaloneDps}</strong> <small>(${item.baseMinDmg}–${item.baseMaxDmg}, ${item.baseAps}/s)</small></div>` : ''}
          ${item.baseArmor ? `<div class="primary-stat"><span>기본 방어도</span><strong>${item.baseArmor}</strong>${item.baseBlock ? ` <small>· 막기 ${item.baseBlock}%</small>` : ''}</div>` : ''}
        </div>
        ${affixLines ? `<ul class="affix-list">${affixLines}</ul>` : gemEffectHtml}
        ${item.uniqueNote ? `<p class="unique-note">⬢ ${esc(item.uniqueNote)}</p>` : ''}
        ${item.flavor ? `<p class="item-flavor">${esc(item.flavor)}</p>` : ''}
        ${socketsHtml}
        ${setSectionHtml}
      </div>
      ${diffTableHtml}
      ${actionsHtml}
    `;

    // Bind dynamic Inspector controls
    this.el.inspector.querySelectorAll('[data-ring-slot]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.store.setRingCompareSlot(btn.dataset.ringSlot);
        this.audio.playTick(0.9);
      });
    });
    this.el.inspector.querySelectorAll('[data-unsocket-host]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (this.store.unsocketGem(btn.dataset.unsocketHost, Number(btn.dataset.unsocketIdx))) {
          this.audio.playDrop();
        } else {
          this.audio.playInvalid();
        }
      });
    });
    this.el.inspector.querySelectorAll('[data-open-socket]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.showSocketModalFor = btn.dataset.openSocket;
        this.showRecoveryDrawer = false;
        this.renderModal();
      });
    });
    this.el.inspector.querySelectorAll('[data-act]').forEach(btn => {
      const act = btn.dataset.act;
      const id = btn.dataset.itemId;
      if (act === 'hold-dismantle') {
        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.gamepad.startDismantleHold('pointer', id);
        });
        btn.addEventListener('pointerup', () => this.gamepad.cancelDismantleHold());
        btn.addEventListener('pointerleave', () => this.gamepad.cancelDismantleHold());
        btn.addEventListener('pointercancel', () => this.gamepad.cancelDismantleHold());
        return;
      }
      btn.addEventListener('click', () => {
        if (act === 'equip') {
          const explicit = cmp.isRingPair ? cmp.activeSlot : null;
          if (this.store.quickEquipOrUnequip(id, explicit)) this.audio.playEquip();
          else this.audio.playInvalid();
        } else if (act === 'pickup') {
          if (this.store.pickupItem(id, false)) {
            this.audio.playPickup(item);
            if (this.store.mobileTab === 'compare') this.store.setMobileTab('bag');
          }
        } else if (act === 'rotate') {
          if (this.store.rotateActiveItem(id)) this.audio.playRotate();
        } else if (act === 'multi') {
          if (this.store.pickupItem(id, true)) {
            this.audio.playPickup(item);
            this.store.toast(`다중 운반함: ${this.store.carry.length}개 담김`, 'info');
          }
        } else if (act === 'discard') {
          if (this.store.discardOrDismantle(id, 'discard')) this.audio.playDiscard();
        }
      });
    });
  }

  _getAlertChipTone(cmp) {
    if (cmp.setChanges.some(s => s.type === 'broken') || cmp.resistAlerts.some(r => r.type === 'cap-breach')) return 'neg';
    if (cmp.setChanges.some(s => s.type === 'activated') || cmp.resistAlerts.some(r => r.type === 'cap-reach')) return 'pos';
    return 'neu';
  }

  _getAlertChipText(cmp) {
    const broken = cmp.setChanges.find(s => s.type === 'broken');
    const breach = cmp.resistAlerts.find(r => r.type === 'cap-breach');
    if (broken && breach) return '세트 깨짐·상한 이탈';
    if (broken) return `${broken.setName} 깨짐`;
    if (breach) return `${breach.name.replace(' 저항', '')} 상한 이탈`;
    const gained = cmp.setChanges.find(s => s.type === 'activated');
    if (gained) return `${gained.setName} 발동!`;
    const reach = cmp.resistAlerts.find(r => r.type === 'cap-reach');
    if (reach) return `${reach.name.replace(' 저항', '')} 상한 도달`;
    return '안정 유지';
  }

  // Contextual Input-Mode Adaptive HUD Footer (morphs live on KBM <-> Gamepad <-> Touch!)
  renderHudFooter() {
    const mode = this.store.inputMode;
    const carrying = this.store.carry.length > 0;
    const inspect = this.store.getActiveInspectItem();
    const isRing = inspect?.slotType === 'ring';

    const modeBadge = mode === 'gamepad'
      ? `<span class="mode-badge mode-pad">⊞ 게임패드${this.store.gamepadEmulatorEnabled ? ' (흉내내기)' : ''}</span>`
      : mode === 'touch'
      ? `<span class="mode-badge mode-touch">◎ 터치 입력</span>`
      : `<span class="mode-badge mode-kbm">⌨ 키보드+마우스</span>`;

    let prompts = [];
    if (mode === 'gamepad') {
      prompts = carrying ? [
        ['D-Pad', '위치 이동'],
        ['A', '놓기/교환'],
        ['LB/RB', '90° 회전'],
        ['B', '취소'],
        ['START', '자동정렬'],
      ] : [
        ['D-Pad', '공간 이동'],
        ['A', '집기'],
        ['Y', '다중 담기'],
        ['X 길게', '분해'],
        ['LB/RB', '창고 탭'],
        [isRing ? 'LT' : 'RT', isRing ? '반지 비교 전환' : '장착/해제'],
        ['START', '자동정렬'],
        ['SELECT', '복구'],
      ];
    } else if (mode === 'touch') {
      prompts = carrying ? [
        ['칸 탭/드래그', '놓기·교환 (손가락 위 미리보기)'],
        ['회전 버튼', '90° 회전'],
        ['상단 탭', '창고/장비로 옮기기'],
      ] : [
        ['탭', '2초 비교 & 액션 바'],
        ['끌기', '바로 옮기기'],
        ['다중 집기', '여러 개 한꺼번에 이동'],
        ['길게 분해', '자재 회수'],
      ];
    } else {
      prompts = carrying ? [
        ['클릭', '놓기/교환/소켓'],
        ['R', '90° 회전'],
        ['Shift+클릭', '추가 다중 집기'],
        ['1–4', '창고 탭 이동'],
        ['Esc/우클릭', '취소'],
      ] : [
        ['클릭/드래그', '집기·교환'],
        ['Shift+클릭', '다중 집기'],
        ['R', '회전'],
        ['우클릭', '빠른 장착/해제'],
        ['S', '자동 정렬'],
        ['Del', '버리기'],
        ['Ctrl+Z', '복구'],
        ['G', '패드 흉내'],
      ];
    }

    this.el.hudFooter.innerHTML = `
      ${modeBadge}
      <div class="hud-prompts">
        ${prompts.map(([k, lbl]) => `<span class="hud-item"><kbd class="hud-key">${k}</kbd><span>${lbl}</span></span>`).join('')}
      </div>
    `;
  }

  // Mini Interactive Virtual Gamepad HUD for Evaluator Keyboard-Gamepad Mode
  renderVirtualGamepad() {
    if (!this.store.gamepadEmulatorEnabled) {
      this.el.vpadHud.classList.add('hidden');
      return;
    }
    this.el.vpadHud.classList.remove('hidden');
    const f = (b) => this.vpadFlashes.has(b) ? 'pressed' : '';

    if (this.vpadCollapsed) {
      this.el.vpadHud.classList.add('is-collapsed');
      this.el.vpadHud.innerHTML = `
        <button type="button" class="vpad-expand-btn" id="btn-vpad-toggle">⊞ 가상 게임패드 펼치기 (WASD · Enter · J 길게)</button>
      `;
      this.el.vpadHud.querySelector('#btn-vpad-toggle').addEventListener('click', () => {
        this.vpadCollapsed = false;
        this.renderVirtualGamepad();
      });
      return;
    }

    this.el.vpadHud.classList.remove('is-collapsed');
    this.el.vpadHud.innerHTML = `
      <div class="vpad-head">
        <span>⊞ 게임패드 흉내내기 <small>(키보드 또는 클릭)</small></span>
        <div class="vpad-head-btns">
          <button type="button" class="vpad-mini" id="btn-vpad-toggle" title="접기">–</button>
          <button type="button" class="vpad-mini" id="btn-vpad-close" title="끄기 (G)">✕</button>
        </div>
      </div>
      <div class="vpad-shoulders">
        <button type="button" class="vp-sh ${f('LT')}" data-vbtn="LT">LT <small>U</small></button>
        <button type="button" class="vp-sh ${f('LB')}" data-vbtn="LB">LB <small>Q</small></button>
        <button type="button" class="vp-sh ${f('RB')}" data-vbtn="RB">RB <small>E</small></button>
        <button type="button" class="vp-sh ${f('RT')}" data-vbtn="RT">RT <small>O</small></button>
      </div>
      <div class="vpad-body">
        <div class="vpad-dpad">
          <span></span>
          <button type="button" class="vp-dir ${f('UP')}" data-vbtn="UP">▲<small>W</small></button>
          <span></span>
          <button type="button" class="vp-dir ${f('LEFT')}" data-vbtn="LEFT">◀<small>A</small></button>
          <span class="vp-center">┼</span>
          <button type="button" class="vp-dir ${f('RIGHT')}" data-vbtn="RIGHT">▶<small>D</small></button>
          <span></span>
          <button type="button" class="vp-dir ${f('DOWN')}" data-vbtn="DOWN">▼<small>S</small></button>
          <span></span>
        </div>
        <div class="vpad-mid">
          <button type="button" class="vp-sys ${f('SELECT')}" data-vbtn="SELECT">복구<small>Z</small></button>
          <button type="button" class="vp-sys ${f('START')}" data-vbtn="START">정렬<small>Tab</small></button>
        </div>
        <div class="vpad-face">
          <span></span>
          <button type="button" class="vp-face vp-y ${f('Y')}" data-vbtn="Y">Y<small>I 다중</small></button>
          <span></span>
          <button type="button" class="vp-face vp-x ${f('X')}" data-vhold="X">X<small>J 길게</small></button>
          <span></span>
          <button type="button" class="vp-face vp-b ${f('B')}" data-vbtn="B">B<small>Esc</small></button>
          <span></span>
          <button type="button" class="vp-face vp-a ${f('A')}" data-vbtn="A">A<small>Enter</small></button>
          <span></span>
        </div>
      </div>
    `;

    this.el.vpadHud.querySelector('#btn-vpad-toggle').addEventListener('click', () => {
      this.vpadCollapsed = true;
      this.renderVirtualGamepad();
    });
    this.el.vpadHud.querySelector('#btn-vpad-close').addEventListener('click', () => {
      this.store.setGamepadEmulator(false);
    });
    this.el.vpadHud.querySelectorAll('[data-vbtn]').forEach(btn => {
      btn.addEventListener('click', () => this.gamepad.pressButton(btn.dataset.vbtn));
    });
    const xBtn = this.el.vpadHud.querySelector('[data-vhold="X"]');
    if (xBtn) {
      xBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.gamepad.startDismantleHold('pointer');
      });
      xBtn.addEventListener('pointerup', () => this.gamepad.cancelDismantleHold());
      xBtn.addEventListener('pointerleave', () => this.gamepad.cancelDismantleHold());
      xBtn.addEventListener('pointercancel', () => this.gamepad.cancelDismantleHold());
    }
  }

  _flashVpadButton(btn, on) {
    if (on) this.vpadFlashes.add(btn);
    else this.vpadFlashes.delete(btn);
    const el = this.el.vpadHud.querySelector(`[data-vbtn="${btn}"], [data-vhold="${btn}"]`);
    if (el) el.classList.toggle('pressed', on);
  }

  _handleDismantleProgress(itemId, progress) {
    this.dismantleProgress = { itemId: progress > 0 ? itemId : null, value: progress };
    // Lightweight targeted overlay update without full DOM rebuild during 60fps hold!
    this.root.querySelectorAll('.dismantle-ring-overlay').forEach(el => el.remove());
    if (progress > 0 && itemId) {
      const host = this.root.querySelector(`[data-item-id="${itemId}"]`);
      if (host) {
        host.insertAdjacentHTML('beforeend', this._renderDismantleOverlay(itemId));
      }
    }
  }

  // Mobile Chrome & Quick Bottom Action Sheet
  renderMobileChrome() {
    const st = computeCharacterStats(this.store.equipped);
    this.el.mobileStatRibbon.innerHTML = `
      <span>초피 <b>${st.dps.toLocaleString()}</b></span>
      <span>생존 <b>${st.ehp.toLocaleString()}</b></span>
      <span class="${st.resists.fire.capped ? 'cap-ok' : ''}">화 <b>${st.resists.fire.effective}%</b></span>
      <span class="${st.resists.cold.capped ? 'cap-ok' : ''}">냉 <b>${st.resists.cold.effective}%</b></span>
      <span class="${st.resists.light.capped ? 'cap-ok' : ''}">번 <b>${st.resists.light.effective}%</b></span>
    `;
    this.el.mobileNav.querySelectorAll('[data-mtab]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mtab === this.store.mobileTab);
    });
  }

  renderMobileQuickBar() {
    const item = this.store.getActiveInspectItem();
    if (!item || this.store.mobileTab === 'compare') {
      this.el.mobileQuickBar.innerHTML = '';
      this.el.mobileQuickBar.classList.add('empty');
      return;
    }
    this.el.mobileQuickBar.classList.remove('empty');
    const cmp = compareItem(this.store.equipped, item, this.store.preferredRingSlot);
    const loc = this.store.findItemLocation(item.id);
    const isEquipped = loc?.container === 'equipped';

    this.el.mobileQuickBar.innerHTML = `
      <div class="mqb-verdict verdict-${cmp.verdict}">
        <span class="mqb-sym">${cmp.verdictSymbol}</span>
        <span class="mqb-text"><b>${esc(item.name)}</b> — ${esc(cmp.headline)}</span>
        <button type="button" class="mqb-detail-btn" id="mqb-open-cmp">상세</button>
      </div>
      <div class="mqb-actions">
        <button type="button" class="mqb-btn mqb-primary" data-mact="equip">${isEquipped ? '해제' : '장착'}</button>
        <button type="button" class="mqb-btn" data-mact="pickup">${this.store.carry.length > 0 ? '취소' : '들기'}</button>
        ${item.w !== item.h && !isEquipped ? `<button type="button" class="mqb-btn" data-mact="rotate">회전</button>` : ''}
        ${!isEquipped ? `<button type="button" class="mqb-btn" data-mact="multi">다중</button>` : ''}
        <button type="button" class="mqb-btn mqb-danger" data-mact="hold-dismantle">길게 분해</button>
      </div>
    `;

    this.el.mobileQuickBar.querySelector('#mqb-open-cmp')?.addEventListener('click', () => {
      this.store.setMobileTab('compare');
    });
    this.el.mobileQuickBar.querySelectorAll('[data-mact]').forEach(btn => {
      const act = btn.dataset.mact;
      if (act === 'hold-dismantle') {
        btn.addEventListener('pointerdown', (e) => { e.preventDefault(); this.gamepad.startDismantleHold('pointer', item.id); });
        btn.addEventListener('pointerup', () => this.gamepad.cancelDismantleHold());
        btn.addEventListener('pointercancel', () => this.gamepad.cancelDismantleHold());
        return;
      }
      btn.addEventListener('click', () => {
        if (act === 'equip') {
          if (this.store.quickEquipOrUnequip(item.id, cmp.isRingPair ? cmp.activeSlot : null)) this.audio.playEquip();
          else this.audio.playInvalid();
        } else if (act === 'pickup') {
          if (this.store.carry.length > 0) { this.store.cancelCarry(); this.audio.playDrop(); }
          else if (this.store.pickupItem(item.id, false)) this.audio.playPickup(item);
        } else if (act === 'rotate') {
          if (this.store.rotateActiveItem(item.id)) this.audio.playRotate();
        } else if (act === 'multi') {
          if (this.store.pickupItem(item.id, true)) this.audio.playPickup(item);
        }
      });
    });
  }

  renderMobileSettings() {
    if (!this.showMobileSettings) {
      this.el.mobileSettingsDrawer.classList.add('hidden');
      return;
    }
    this.el.mobileSettingsDrawer.classList.remove('hidden');
    this.el.mobileSettingsDrawer.innerHTML = `
      <div class="msd-row">
        <span>글자 크기</span>
        <div class="seg-group">
          <button type="button" class="seg-btn ${this.store.fontScaleStep === 0 ? 'active' : ''}" data-font-step="0">보통</button>
          <button type="button" class="seg-btn ${this.store.fontScaleStep === 1 ? 'active' : ''}" data-font-step="1">크게</button>
          <button type="button" class="seg-btn ${this.store.fontScaleStep === 2 ? 'active' : ''}" data-font-step="2">아주 크게</button>
        </div>
      </div>
      <div class="msd-row">
        <button type="button" class="tool-btn ${this.store.colorblindBoost ? 'active' : ''}" id="msd-cb">◎ 등급표식 강조</button>
        <button type="button" class="tool-btn ${this.store.gamepadEmulatorEnabled ? 'active' : ''}" id="msd-pad">⊞ 패드 흉내</button>
        <button type="button" class="tool-btn" id="msd-sound">${this.store.soundMuted ? '🔇 음소거' : '♪ 소리 켜짐'}</button>
        <button type="button" class="tool-btn tool-btn-accent" id="msd-demo">▶ 시연</button>
      </div>
    `;
    this.el.mobileSettingsDrawer.querySelector('#msd-cb').addEventListener('click', () => this.store.toggleColorblindBoost());
    this.el.mobileSettingsDrawer.querySelector('#msd-pad').addEventListener('click', () => {
      this.store.setGamepadEmulator(!this.store.gamepadEmulatorEnabled);
      this.showMobileSettings = false;
      this.renderMobileSettings();
    });
    this.el.mobileSettingsDrawer.querySelector('#msd-sound').addEventListener('click', () => {
      this.store.toggleSoundMuted();
      this.audio.setMuted(this.store.soundMuted);
    });
    this.el.mobileSettingsDrawer.querySelector('#msd-demo').addEventListener('click', () => {
      this.showMobileSettings = false;
      this.renderMobileSettings();
      this.onRequestDemo?.();
    });
  }

  // Recovery Drawer & Socket Picker Modal
  renderModal() {
    if (!this.showRecoveryDrawer && !this.showSocketModalFor) {
      this.el.modalBackdrop.classList.add('hidden');
      return;
    }
    this.el.modalBackdrop.classList.remove('hidden');

    if (this.showRecoveryDrawer) {
      const list = this.store.recoveryStack;
      this.el.modalSheet.innerHTML = `
        <div class="modal-head">
          <h3>복구함 · 최근 버림/분해 기록 (${list.length})</h3>
          <button type="button" class="mini-btn" id="btn-modal-close">닫기</button>
        </div>
        <div class="modal-body">
          ${list.length === 0 ? '<p class="muted-note">최근 버리거나 분해한 아이템이 없어요.</p>' : list.map(r => `
            <div class="rec-row">
              <span class="rec-art">${renderItemSvg(r.item)}</span>
              <div class="rec-info">
                <strong>${esc(r.item.name)}</strong>
                <small>${r.mode === 'dismantle' ? '분해됨' : '버려짐'} · ${RARITIES[r.item.rarity].name}</small>
              </div>
              <button type="button" class="mini-btn mini-btn-primary" data-restore-id="${r.id}">복구</button>
            </div>
          `).join('')}
        </div>
      `;
      this.el.modalSheet.querySelector('#btn-modal-close').addEventListener('click', () => {
        this.showRecoveryDrawer = false;
        this.renderModal();
      });
      this.el.modalSheet.querySelectorAll('[data-restore-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (this.store.undoLastRemoval(btn.dataset.restoreId)) this.audio.playUndo();
        });
      });
      return;
    }

    if (this.showSocketModalFor) {
      const hostLoc = this.store.findItemLocation(this.showSocketModalFor);
      if (!hostLoc) {
        this.showSocketModalFor = null;
        this.renderModal();
        return;
      }
      const host = hostLoc.item;
      const availableGems = [
        ...this.store.backpack.filter(i => i.kind === 'gem').map(g => ({ gem: g, where: '가방' })),
        ...this.store.stashes.flatMap((tab, ti) =>
          tab.filter(i => i.kind === 'gem').map(g => ({ gem: g, where: `창고 ${STASH_TABS[ti].roman}` }))
        ),
      ];
      this.el.modalSheet.innerHTML = `
        <div class="modal-head">
          <h3>[${esc(host.name)}] 보석 장착</h3>
          <button type="button" class="mini-btn" id="btn-modal-close">닫기</button>
        </div>
        <div class="modal-body">
          ${availableGems.length === 0 ? '<p class="muted-note">가방이나 창고에 장착 가능한 보석이 없어요.</p>' : availableGems.slice(0, 24).map(({ gem, where }) => {
            const b = getGemBonusForItem(gem, host, 1);
            return `
              <div class="rec-row">
                <span class="rec-art">${renderItemSvg(gem)}</span>
                <div class="rec-info">
                  <strong>${esc(gem.name)}</strong>
                  <small>${where} · 장착 시 ${b ? esc(formatStatLine(b.stat, b.value)) : ''}</small>
                </div>
                <button type="button" class="mini-btn mini-btn-primary" data-pick-gem="${gem.id}">박기</button>
              </div>
            `;
          }).join('')}
        </div>
      `;
      this.el.modalSheet.querySelector('#btn-modal-close').addEventListener('click', () => {
        this.showSocketModalFor = null;
        this.renderModal();
      });
      this.el.modalSheet.querySelectorAll('[data-pick-gem]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (this.store.socketGemById(btn.dataset.pickGem, host.id)) {
            this.audio.playSocket();
            this.showSocketModalFor = null;
            this.renderModal();
          }
        });
      });
    }
  }

  // FLIP Animated Auto-Sort with Visible Drafting Trajectory Trails!
  runAutoSortWithAnimation(containerId) {
    const itemsLayer = containerId === 'backpack' ? this.el.itemsBackpack : this.el.itemsStash;
    const trailSvg = containerId === 'backpack' ? this.el.trailBackpack : this.el.trailStash;
    const gridRect = itemsLayer.getBoundingClientRect();

    // 1. Capture BEFORE rects (First)
    const beforeRects = new Map();
    itemsLayer.querySelectorAll('.item-tile').forEach(el => {
      beforeRects.set(el.dataset.itemId, el.getBoundingClientRect());
    });

    // 2. Commit Auto-Sort layout
    const result = this.store.autoSort(containerId);
    if (!result || result.movedCount === 0) {
      this.audio.playTick(0.4);
      return result;
    }

    this.audio.playSortCascade(result.movedCount);

    // 3. Measure AFTER rects (Last) & Invert + Play with staggered porcelain glide + SVG trails!
    const trails = [];
    let moveIndex = 0;
    itemsLayer.querySelectorAll('.item-tile').forEach(el => {
      const id = el.dataset.itemId;
      const before = beforeRects.get(id);
      if (!before) return;
      const after = el.getBoundingClientRect();
      const dx = before.left - after.left;
      const dy = before.top - after.top;
      if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;

      const delay = Math.min(260, moveIndex * 18);
      moveIndex++;

      // Record center-to-center dotted trail so user's eyes track where each item went!
      const x1 = (before.left + before.width / 2) - gridRect.left;
      const y1 = (before.top + before.height / 2) - gridRect.top;
      const x2 = (after.left + after.width / 2) - gridRect.left;
      const y2 = (after.top + after.height / 2) - gridRect.top;
      trails.push(`
        <g class="sort-trail-group" style="animation-delay:${delay}ms">
          <circle cx="${x1}" cy="${y1}" r="3.5" fill="#B8731A" opacity="0.65"/>
          <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#1B6B63" stroke-width="2" stroke-dasharray="4 4" opacity="0.72"/>
          <circle cx="${x2}" cy="${y2}" r="4" fill="#1B6B63"/>
        </g>
      `);

      // FLIP Invert
      el.style.transition = 'none';
      el.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(1.04)`;
      el.style.zIndex = '25';
      el.classList.add('is-sorting');

      // FLIP Play on next frame
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          el.style.transition = `transform 420ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms, box-shadow 420ms ease ${delay}ms`;
          el.style.transform = 'translate3d(0, 0, 0) scale(1)';
          setTimeout(() => {
            el.style.transition = '';
            el.style.transform = '';
            el.style.zIndex = '';
            el.classList.remove('is-sorting');
          }, 470 + delay);
        });
      });
    });

    if (trails.length > 0) {
      trailSvg.setAttribute('viewBox', `0 0 ${Math.max(1, gridRect.width)} ${Math.max(1, gridRect.height)}`);
      trailSvg.innerHTML = trails.join('');
      setTimeout(() => {
        trailSvg.innerHTML = '';
      }, 950);
    }

    return result;
  }

  _getContainerRects() {
    return {
      equipped: this.el.paperdoll.getBoundingClientRect(),
      backpack: this.el.gridBackpack.getBoundingClientRect(),
      stash: this.el.gridStash.getBoundingClientRect(),
    };
  }

  _getFocusedCellRect() {
    const f = this.store.focusTarget;
    if (!f) return null;
    if (f.container === 'equipped') {
      return this.el.paperdoll.querySelector(`[data-slot-id="${f.slot}"]`)?.getBoundingClientRect() || null;
    }
    const gridEl = f.container === 'backpack' ? this.el.gridBackpack : this.el.gridStash;
    const cell = gridEl.querySelector(`.grid-cell[data-x="${f.x}"][data-y="${f.y}"]`);
    return cell?.getBoundingClientRect() || null;
  }

  showToast(message, tone = 'info') {
    this.el.toastRegion.innerHTML = `<div class="toast toast-${tone}">${esc(message)}</div>`;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.el.toastRegion.innerHTML = '';
    }, 3400);
  }
}
