// 3-column Photo Grid with progressive procedural canvas rendering,
// interruptible Spring2D FLIP long-press drag-to-reorder, edge auto-scroll,
// Pull-to-Refresh, and exact viewport rect reporting for hero transitions.

import { Spring1D, Spring2D, SPRING_PRESETS, clamp } from '../physics/spring.js';
import { VelocityTracker } from '../physics/velocityTracker.js';
import { GestureArbitrator, GESTURE_SLOP_PX } from '../gestures/gestureArbitrator.js';
import { PhysicsScroller } from './scroller.js';

const GRID_COLS = 3;
const GRID_GAP = 6;
const GRID_PAD = 10;
const LONG_PRESS_MS = 320;
const EDGE_AUTOSCROLL_ZONE = 74;
const MAX_AUTOSCROLL_SPEED = 620;

export class PhotoGridView {
  constructor({
    rootEl,
    appEl,
    renderer,
    sound,
    arbitrator,
    getEntries,
    onReorder,
    onSelectPhoto,
    onRefresh,
    isReducedMotion,
    onChapterChange,
  }) {
    this.rootEl = rootEl;
    this.appEl = appEl;
    this.renderer = renderer;
    this.sound = sound;
    this.arbitrator = arbitrator;
    this.getEntries = getEntries;
    this.onReorder = onReorder;
    this.onSelectPhoto = onSelectPhoto;
    this.onRefresh = onRefresh;
    this.isReducedMotion = isReducedMotion;
    this.onChapterChange = onChapterChange;

    this.viewportEl = rootEl.querySelector('.grid-viewport');
    this.contentEl = rootEl.querySelector('.grid-content');
    this.tilesLayerEl = rootEl.querySelector('.grid-tiles');
    this.refreshEl = rootEl.querySelector('.ptr-indicator');
    this.bannerEl = rootEl.querySelector('.grid-banner');

    this.scroller = new PhysicsScroller({
      viewportEl: this.viewportEl,
      contentEl: this.contentEl,
      refreshEl: this.refreshEl,
      sound,
      arbitrator,
      onRefresh: () => this._handleRefresh(),
      isReducedMotion,
      name: 'grid',
    });

    this.tileMap = new Map(); // entryId -> { el, canvas, painted, offset: Spring2D, scale: Spring1D, baseX, baseY }
    this.tileSize = 110;
    this.bannerHeight = 68;
    this.hiddenEntryId = null;
    this.focusedIndex = 0;

    // Pointer / drag / reorder state
    this.velocity = new VelocityTracker(90);
    this._activePointerId = null;
    this._startX = 0;
    this._startY = 0;
    this._prevY = 0;
    this._downEntryId = null;
    this._downTime = 0;
    this._longPressTimer = null;
    this._mode = 'idle'; // 'idle' | 'pending' | 'scroll' | 'reorder'

    // Active drag-reorder floating state
    this.dragState = {
      active: false,
      dropping: false,
      entryId: null,
      pointerX: 0,
      pointerY: 0,
      grabOffsetX: 0,
      grabOffsetY: 0,
      pos: new Spring2D(0, 0, SPRING_PRESETS.DROP, 'reorder.drag'),
      scale: new Spring1D(1, SPRING_PRESETS.DROP, 'reorder.scale'),
      tilt: new Spring1D(0, SPRING_PRESETS.REORDER, 'reorder.tilt'),
    };

    this._lastChapter = '';
    this._paintQueue = [];
    this._bindEvents();
    this.scroller.onScroll(() => this._onScrollUpdate());
  }

  _handleRefresh() {
    const badge = this.bannerEl?.querySelector('.banner-sync');
    if (badge) {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const ss = String(now.getSeconds()).padStart(2, '0');
      badge.textContent = `방금 동기화 · ${hh}:${mm}:${ss}`;
    }
    this.onRefresh?.();
  }

  mount() {
    this.syncEntries(true);
    this.layout();
    this._enqueueVisiblePaint(24);
  }

  syncEntries(initial = false) {
    const entries = this.getEntries();
    const aliveIds = new Set(entries.map((e) => e.id));

    // Remove deleted tiles
    for (const [id, tile] of this.tileMap.entries()) {
      if (!aliveIds.has(id)) {
        tile.el.remove();
        this.tileMap.delete(id);
      }
    }

    // Create missing tiles
    entries.forEach((entry) => {
      if (!this.tileMap.has(entry.id)) {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'grid-tile';
        el.dataset.entryId = String(entry.id);
        el.setAttribute('aria-label', `${entry.region} ${entry.location} - ${entry.title}`);

        const canvas = document.createElement('canvas');
        canvas.className = 'tile-canvas';
        el.appendChild(canvas);

        const caption = document.createElement('div');
        caption.className = 'tile-caption';
        caption.innerHTML = `<span class="tile-region">${entry.region}</span><span class="tile-weather">${entry.weather}</span>`;
        el.appendChild(caption);

        this.tilesLayerEl.appendChild(el);
        this.tileMap.set(entry.id, {
          el,
          canvas,
          painted: false,
          offset: new Spring2D(0, 0, SPRING_PRESETS.REORDER, `tile${entry.id}`),
          baseX: 0,
          baseY: 0,
        });
      }
    });

    if (!initial) {
      this.layout(true);
    }
    this._updateBannerCount();
  }

  _updateBannerCount() {
    const entries = this.getEntries();
    const countEl = this.bannerEl?.querySelector('.banner-count');
    if (countEl) {
      countEl.textContent = `사진 ${entries.length}장 · 10개 지역`;
    }
  }

  layout(animateFlip = false) {
    const rect = this.viewportEl.getBoundingClientRect();
    const vw = Math.max(260, rect.width || this.appEl.clientWidth || 390);
    const vh = Math.max(300, rect.height || this.appEl.clientHeight - 56 || 700);
    this.tileSize = (vw - GRID_PAD * 2 - GRID_GAP * (GRID_COLS - 1)) / GRID_COLS;
    this.bannerHeight = this.bannerEl ? this.bannerEl.offsetHeight || 68 : 68;

    const entries = this.getEntries();
    entries.forEach((entry, idx) => {
      const tile = this.tileMap.get(entry.id);
      if (!tile) return;
      const col = idx % GRID_COLS;
      const row = Math.floor(idx / GRID_COLS);
      const nextX = GRID_PAD + col * (this.tileSize + GRID_GAP);
      const nextY = GRID_PAD + row * (this.tileSize + GRID_GAP);

      if (animateFlip && (tile.baseX !== 0 || tile.baseY !== 0)) {
        const dx = tile.baseX - nextX;
        const dy = tile.baseY - nextY;
        if ((Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) && entry.id !== this.dragState.entryId) {
          if (this.isReducedMotion()) {
            tile.offset.setImmediate(0, 0);
          } else {
            tile.offset.x.value += dx;
            tile.offset.y.value += dy;
            tile.offset.animateTo(0, 0);
          }
        }
      }

      tile.baseX = nextX;
      tile.baseY = nextY;
      tile.el.style.width = `${this.tileSize.toFixed(2)}px`;
      tile.el.style.height = `${this.tileSize.toFixed(2)}px`;
      tile.el.classList.toggle('is-focused', idx === this.focusedIndex);
      this._applyTileTransform(entry.id, tile);
    });

    const totalRows = Math.ceil(entries.length / GRID_COLS);
    const tilesHeight = GRID_PAD * 2 + totalRows * (this.tileSize + GRID_GAP) + 32;
    this.tilesLayerEl.style.height = `${tilesHeight}px`;
    this.scroller.setMetrics(vh, this.bannerHeight + tilesHeight);
    this._onScrollUpdate();
  }

  _applyTileTransform(entryId, tile) {
    if (this.dragState.entryId === entryId && (this.dragState.active || this.dragState.dropping)) {
      const x = this.dragState.pos.x.value;
      const y = this.dragState.pos.y.value + this.scroller.scrollY - this.bannerHeight;
      const s = this.dragState.scale.value;
      const rot = this.isReducedMotion() ? 0 : this.dragState.tilt.value;
      tile.el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${s.toFixed(4)}) rotate(${rot.toFixed(2)}deg)`;
      tile.el.style.zIndex = '40';
      tile.el.classList.add('is-dragging');
    } else {
      const x = tile.baseX + tile.offset.x.value;
      const y = tile.baseY + tile.offset.y.value;
      tile.el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
      tile.el.style.zIndex = tile.offset.resting ? '' : '10';
      tile.el.classList.remove('is-dragging');
    }
    tile.el.style.visibility = entryId === this.hiddenEntryId ? 'hidden' : 'visible';
  }

  setHiddenEntryId(id) {
    const prev = this.hiddenEntryId;
    this.hiddenEntryId = id;
    if (prev !== null) {
      const pt = this.tileMap.get(prev);
      if (pt) pt.el.style.visibility = 'visible';
    }
    if (id !== null) {
      const nt = this.tileMap.get(id);
      if (nt) nt.el.style.visibility = 'hidden';
    }
  }

  // Returns exact tile rect relative to #app, plus visibility info for offscreen dismiss!
  getCellViewportRect(entryId) {
    const tile = this.tileMap.get(entryId);
    const appRect = this.appEl.getBoundingClientRect();
    const vpRect = this.viewportEl.getBoundingClientRect();
    if (!tile) {
      return {
        x: appRect.width * 0.5 - 50,
        y: appRect.height * 0.5 - 50,
        w: 100,
        h: 100,
        radius: 10,
        visible: false,
        edgeDirection: 'below',
      };
    }

    const vpOffsetY = vpRect.top - appRect.top;
    const x = tile.baseX + tile.offset.x.value;
    const y = vpOffsetY + this.bannerHeight + tile.baseY + tile.offset.y.value - this.scroller.scrollY + this.scroller.visualOverscroll;
    const w = this.tileSize;
    const h = this.tileSize;

    const topBound = vpOffsetY - 4;
    const botBound = vpOffsetY + vpRect.height + 4;
    const visible = y + h > topBound + 12 && y < botBound - 12;
    const edgeDirection = y + h <= topBound + 12 ? 'above' : 'below';

    return { x, y, w, h, radius: 10, visible, edgeDirection };
  }

  setFocusedIndex(idx, scrollIntoView = true) {
    const entries = this.getEntries();
    if (!entries.length) return;
    this.focusedIndex = clamp(idx, 0, entries.length - 1);
    entries.forEach((e, i) => {
      const t = this.tileMap.get(e.id);
      if (t) t.el.classList.toggle('is-focused', i === this.focusedIndex);
    });
    if (scrollIntoView) {
      const tile = this.tileMap.get(entries[this.focusedIndex].id);
      if (tile) {
        const top = this.bannerHeight + tile.baseY;
        this.scroller.ensureRangeVisible(top, top + this.tileSize, 18);
      }
    }
  }

  moveFocusedByKeyboard(deltaIdx) {
    const entries = this.getEntries();
    const targetIdx = clamp(this.focusedIndex + deltaIdx, 0, entries.length - 1);
    if (targetIdx === this.focusedIndex) return;
    this.onReorder(this.focusedIndex, targetIdx);
    this.focusedIndex = targetIdx;
    this.sound?.tick(1060, 0.04);
    this.layout(true);
    this.setFocusedIndex(targetIdx, true);
  }

  _bindEvents() {
    this.viewportEl.addEventListener('pointerdown', (e) => this._onPointerDown(e));
    window.addEventListener('pointermove', (e) => this._onPointerMove(e));
    window.addEventListener('pointerup', (e) => this._onPointerUp(e));
    window.addEventListener('pointercancel', (e) => this._onPointerUp(e));

    this.viewportEl.addEventListener(
      'wheel',
      (e) => {
        if (!this.rootEl.classList.contains('is-active')) return;
        e.preventDefault();
        this.scroller.handleWheel(e.deltaY);
      },
      { passive: false }
    );
  }

  _toViewportCoords(e) {
    const rect = this.viewportEl.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  _onPointerDown(e) {
    if (!this.rootEl.classList.contains('is-active')) return;
    if (e.button !== undefined && e.button !== 0) return;
    if (this._activePointerId !== null) return;

    this.sound?.unlock();
    const { x, y } = this._toViewportCoords(e);
    const appRect = this.appEl.getBoundingClientRect();
    this.arbitrator.trackPointerDown(e.pointerId, e.clientX - appRect.left, e.clientY - appRect.top);

    this._activePointerId = e.pointerId;
    this._startX = x;
    this._startY = y;
    this._prevY = y;
    this._downTime = performance.now();
    this.velocity.reset(x, y, this._downTime);

    const tileEl = e.target.closest?.('.grid-tile');
    this._downEntryId = tileEl ? Number(tileEl.dataset.entryId) : null;

    // Catch a dropping tile mid-flight!
    if (this.dragState.dropping && this._downEntryId === this.dragState.entryId) {
      this._catchDroppingTile(x, y);
      return;
    }

    // Catch scrolling momentum immediately without jump
    const wasFastScrolling = Math.abs(this.scroller.velocityY) > 45;
    this.scroller.stopMomentum();

    this._mode = 'pending';
    this.arbitrator.setState('pending', 'grid-touch');

    if (this._downEntryId !== null && !wasFastScrolling) {
      this._clearLongPress();
      this._longPressTimer = setTimeout(() => {
        if (this._mode === 'pending' && this._activePointerId === e.pointerId) {
          this._startReorder(this._downEntryId, this._startX, this._startY);
        }
      }, LONG_PRESS_MS);
    }
  }

  _catchDroppingTile(x, y) {
    this._clearLongPress();
    this._mode = 'reorder';
    this.dragState.active = true;
    this.dragState.dropping = false;
    this.dragState.grabOffsetX = x - this.dragState.pos.x.value;
    this.dragState.grabOffsetY = y - this.dragState.pos.y.value;
    this.dragState.pos.track(this.dragState.pos.x.value, this.dragState.pos.y.value);
    this.dragState.scale.animateTo(1.08);
    this.arbitrator.setState('reorder', 'caught-mid-drop');
    this.sound?.tick(780, 0.045);
  }

  _startReorder(entryId, x, y) {
    const tile = this.tileMap.get(entryId);
    if (!tile) return;
    this._mode = 'reorder';
    this.dragState.active = true;
    this.dragState.dropping = false;
    this.dragState.entryId = entryId;
    this.dragState.pointerX = x;
    this.dragState.pointerY = y;

    const currentTileVpX = tile.baseX + tile.offset.x.value;
    const currentTileVpY = this.bannerHeight + tile.baseY + tile.offset.y.value - this.scroller.scrollY;
    tile.offset.setImmediate(0, 0);

    this.dragState.grabOffsetX = x - currentTileVpX;
    this.dragState.grabOffsetY = y - currentTileVpY;
    this.dragState.pos.track(currentTileVpX, currentTileVpY, 0, 0);
    this.dragState.scale.animateTo(this.isReducedMotion() ? 1.02 : 1.08);
    this.dragState.tilt.animateTo(0);

    this.arbitrator.setState('reorder', 'long-press');
    this.sound?.tick(740, 0.055);
    this._applyTileTransform(entryId, tile);
  }

  _onPointerMove(e) {
    if (e.pointerId !== this._activePointerId) return;
    const { x, y } = this._toViewportCoords(e);
    const appRect = this.appEl.getBoundingClientRect();
    const now = performance.now();
    this.arbitrator.trackPointerMove(e.pointerId, e.clientX - appRect.left, e.clientY - appRect.top, now);
    this.velocity.addSample(x, y, now);
    const vel = this.velocity.getVelocity(now);
    this.arbitrator.setTelemetry(vel.vx, vel.vy);

    const dx = x - this._startX;
    const dyTotal = y - this._startY;

    if (this._mode === 'pending') {
      if (Math.hypot(dx, dyTotal) > GESTURE_SLOP_PX) {
        this._clearLongPress();
        this._mode = 'scroll';
        this.scroller.beginDrag();
        this.arbitrator.setState(
          this.scroller.scrollY <= 0 && dyTotal > 0 ? 'pull-refresh' : 'grid-scroll',
          'vertical-drag'
        );
        this.scroller.dragBy(y - this._prevY, vel.vy);
      }
    } else if (this._mode === 'scroll') {
      const dy = y - this._prevY;
      this.scroller.dragBy(dy, vel.vy);
      this.arbitrator.setState(
        this.scroller.visualOverscroll > 2 ? 'pull-refresh' : 'grid-scroll',
        this.scroller.refreshState
      );
    } else if (this._mode === 'reorder') {
      this.dragState.pointerX = x;
      this.dragState.pointerY = y;
      const nextX = x - this.dragState.grabOffsetX;
      const nextY = y - this.dragState.grabOffsetY;
      this.dragState.pos.track(nextX, nextY, vel.vx, vel.vy);
      this.dragState.tilt.animateTo(clamp(vel.vx * 0.008, -6, 6));

      this._updateEdgeAutoScroll(y);
      this._checkReorderSwap();
      const tile = this.tileMap.get(this.dragState.entryId);
      if (tile) this._applyTileTransform(this.dragState.entryId, tile);
    }

    this._prevY = y;
  }

  _updateEdgeAutoScroll(vpY) {
    const vh = this.scroller.viewportHeight;
    if (vpY < EDGE_AUTOSCROLL_ZONE && this.scroller.scrollY > 0) {
      const t = clamp((EDGE_AUTOSCROLL_ZONE - vpY) / EDGE_AUTOSCROLL_ZONE, 0, 1);
      this.scroller.setAutoScrollVelocity(-MAX_AUTOSCROLL_SPEED * t * t);
    } else if (vpY > vh - EDGE_AUTOSCROLL_ZONE && this.scroller.scrollY < this.scroller.maxScroll) {
      const t = clamp((vpY - (vh - EDGE_AUTOSCROLL_ZONE)) / EDGE_AUTOSCROLL_ZONE, 0, 1);
      this.scroller.setAutoScrollVelocity(MAX_AUTOSCROLL_SPEED * t * t);
    } else {
      this.scroller.setAutoScrollVelocity(0);
    }
  }

  _checkReorderSwap() {
    if (!this.dragState.active || this.dragState.entryId === null) return;
    const entries = this.getEntries();
    const curIdx = entries.findIndex((e) => e.id === this.dragState.entryId);
    if (curIdx < 0) return;

    const centerX = this.dragState.pos.x.value + this.tileSize * 0.5;
    const centerYInTiles = this.dragState.pos.y.value + this.tileSize * 0.5 + this.scroller.scrollY - this.bannerHeight;

    const col = clamp(Math.floor((centerX - GRID_PAD) / (this.tileSize + GRID_GAP)), 0, GRID_COLS - 1);
    const maxRow = Math.floor((entries.length - 1) / GRID_COLS);
    const row = clamp(Math.floor((centerYInTiles - GRID_PAD) / (this.tileSize + GRID_GAP)), 0, maxRow);
    const targetIdx = clamp(row * GRID_COLS + col, 0, entries.length - 1);

    if (targetIdx !== curIdx) {
      this.onReorder(curIdx, targetIdx);
      this.focusedIndex = targetIdx;
      this.sound?.tick(1060, 0.036);
      this.layout(true);
    }
  }

  _onPointerUp(e) {
    if (e.pointerId !== this._activePointerId) return;
    this._clearLongPress();
    this._activePointerId = null;

    const now = performance.now();
    const vel = this.velocity.getVelocity(now);
    this.arbitrator.trackPointerUp(e.pointerId);

    if (this._mode === 'pending') {
      // Quick tap -> open photo detail!
      if (this._downEntryId !== null) {
        const entries = this.getEntries();
        const idx = entries.findIndex((item) => item.id === this._downEntryId);
        if (idx >= 0) {
          this.focusedIndex = idx;
          this.onSelectPhoto(this._downEntryId);
        }
      }
    } else if (this._mode === 'scroll') {
      this.scroller.endDrag(vel.vy);
    } else if (this._mode === 'reorder') {
      this.scroller.setAutoScrollVelocity(0);
      this.dragState.active = false;
      this.dragState.dropping = true;
      const tile = this.tileMap.get(this.dragState.entryId);
      if (tile) {
        const targetVpX = tile.baseX;
        const targetVpY = this.bannerHeight + tile.baseY - this.scroller.scrollY;
        this.dragState.pos.animateTo(targetVpX, targetVpY, vel.vx * 0.45, vel.vy * 0.45);
        this.dragState.scale.animateTo(1, 0);
        this.dragState.tilt.animateTo(0, 0);
      }
      this.sound?.tick(640, 0.04);
    }

    this._mode = 'idle';
    this._downEntryId = null;
    this.arbitrator.clearIfIdle();
  }

  _clearLongPress() {
    if (this._longPressTimer) {
      clearTimeout(this._longPressTimer);
      this._longPressTimer = null;
    }
  }

  _onScrollUpdate() {
    this._enqueueVisiblePaint(15);
    const entries = this.getEntries();
    if (!entries.length) return;
    const rowH = this.tileSize + GRID_GAP;
    const topRow = Math.max(0, Math.floor((this.scroller.scrollY - this.bannerHeight + 40) / rowH));
    const idx = clamp(topRow * GRID_COLS, 0, entries.length - 1);
    const entry = entries[idx];
    if (entry && entry.region !== this._lastChapter) {
      this._lastChapter = entry.region;
      this.onChapterChange?.(entry.region, entry.date);
    }
  }

  _enqueueVisiblePaint(batchLimit = 6) {
    const entries = this.getEntries();
    const rowH = this.tileSize + GRID_GAP;
    const startRow = Math.max(0, Math.floor((this.scroller.scrollY - this.bannerHeight - 240) / rowH));
    const endRow = Math.ceil((this.scroller.scrollY + this.scroller.viewportHeight + 360) / rowH);
    let painted = 0;

    for (let i = startRow * GRID_COLS; i < Math.min(entries.length, (endRow + 1) * GRID_COLS); i++) {
      const entry = entries[i];
      const tile = this.tileMap.get(entry.id);
      if (tile && !tile.painted) {
        this.renderer.paintTarget(tile.canvas, entry, false);
        tile.painted = true;
        painted++;
        if (painted >= batchLimit) return;
      }
    }
    // Paint remaining offscreen tiles gently 2 per frame so all 60 are crisp quickly
    if (painted < 2) {
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        const tile = this.tileMap.get(entry.id);
        if (tile && !tile.painted) {
          this.renderer.paintTarget(tile.canvas, entry, false);
          tile.painted = true;
          painted++;
          if (painted >= 2) return;
        }
      }
    }
  }

  step(dt) {
    const scrolled = this.scroller.step(dt);
    if (scrolled && this.dragState.active) {
      this._checkReorderSwap();
    }

    // Progressive painting of remaining thumbnails (keeps boot instant)
    this._enqueueVisiblePaint(3);

    // Step FLIP tile springs
    for (const [entryId, tile] of this.tileMap.entries()) {
      let dirty = false;
      if (!tile.offset.resting) {
        tile.offset.step(dt);
        dirty = true;
      }
      if (this.dragState.entryId === entryId && (this.dragState.active || this.dragState.dropping)) {
        if (this.dragState.dropping) {
          const targetVpX = tile.baseX;
          const targetVpY = this.bannerHeight + tile.baseY - this.scroller.scrollY;
          this.dragState.pos.x.target = targetVpX;
          this.dragState.pos.y.target = targetVpY;
          this.dragState.pos.step(dt);
        }
        this.dragState.scale.step(dt);
        this.dragState.tilt.step(dt);
        dirty = true;
        if (this.dragState.dropping && this.dragState.pos.resting && this.dragState.scale.resting) {
          this.dragState.dropping = false;
          this.dragState.entryId = null;
        }
      }
      if (dirty) this._applyTileTransform(entryId, tile);
    }
  }

  getActiveSprings() {
    const out = this.scroller.getActiveSprings();
    if (this.dragState.active || this.dragState.dropping) {
      out.push(this.dragState.pos.x.inspectSnapshot());
      out.push(this.dragState.pos.y.inspectSnapshot());
      out.push(this.dragState.scale.inspectSnapshot());
    }
    return out;
  }
}
