// Travel Diary List with interruptible horizontal swipe-to-delete,
// spring row collapse/expansion, multi-level Undo toast, Pull-to-Refresh,
// and strict horizontal/vertical gesture disambiguation.

import { Spring1D, SPRING_PRESETS, rubberBand, projectVelocity, clamp } from '../physics/spring.js';
import { VelocityTracker } from '../physics/velocityTracker.js';
import { GestureArbitrator, GESTURE_SLOP_PX } from '../gestures/gestureArbitrator.js';
import { PhysicsScroller } from './scroller.js';

const ROW_HEIGHT = 104;
const ROW_GAP = 10;
const DELETE_ARM_X = -88;
const DELETE_COMMIT_X = -112;

export class DiaryListView {
  constructor({
    rootEl,
    appEl,
    renderer,
    sound,
    arbitrator,
    getEntries,
    onDeleteEntry,
    onUndoDelete,
    onSelectPhoto,
    onRefresh,
    isReducedMotion,
  }) {
    this.rootEl = rootEl;
    this.appEl = appEl;
    this.renderer = renderer;
    this.sound = sound;
    this.arbitrator = arbitrator;
    this.getEntries = getEntries;
    this.onDeleteEntry = onDeleteEntry;
    this.onUndoDelete = onUndoDelete;
    this.onSelectPhoto = onSelectPhoto;
    this.onRefresh = onRefresh;
    this.isReducedMotion = isReducedMotion;

    this.viewportEl = rootEl.querySelector('.list-viewport');
    this.contentEl = rootEl.querySelector('.list-content');
    this.rowsEl = rootEl.querySelector('.list-rows');
    this.refreshEl = rootEl.querySelector('.ptr-indicator');
    this.headerEl = rootEl.querySelector('.list-header');

    this.scroller = new PhysicsScroller({
      viewportEl: this.viewportEl,
      contentEl: this.contentEl,
      refreshEl: this.refreshEl,
      sound,
      arbitrator,
      onRefresh: () => this._handleRefresh(),
      isReducedMotion,
      name: 'list',
    });

    this.rowMap = new Map(); // entryId -> { wrapEl, cardEl, bgEl, iconEl, thumbCanvas, painted, swipeX: Spring1D, height: Spring1D, deleting: bool, armed: bool }
    this.focusedIndex = 0;

    // Gesture state
    this.velocity = new VelocityTracker(90);
    this._activePointerId = null;
    this._startX = 0;
    this._startY = 0;
    this._prevX = 0;
    this._prevY = 0;
    this._mode = 'idle'; // 'idle' | 'pending' | 'scroll' | 'swipe'
    this._swipingEntryId = null;
    this._swipeStartOffset = 0;

    this._bindEvents();
  }

  _handleRefresh() {
    const sync = this.headerEl?.querySelector('.list-sync');
    if (sync) {
      const now = new Date();
      sync.textContent = `방금 새로고침 · ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    }
    this.onRefresh?.();
  }

  mount() {
    this.syncEntries(false);
    this.layout();
  }

  syncEntries(animateRestoreId = null) {
    const entries = this.getEntries();
    const aliveIds = new Set(entries.map((e) => e.id));

    // Clean up any non-animating removed rows
    for (const [id, row] of this.rowMap.entries()) {
      if (!aliveIds.has(id) && !row.deleting) {
        row.wrapEl.remove();
        this.rowMap.delete(id);
      }
    }

    // Ensure order in DOM matches entries (keeping deleting rows in place briefly while collapsing)
    const frag = document.createDocumentFragment();
    entries.forEach((entry) => {
      let row = this.rowMap.get(entry.id);
      if (!row) {
        row = this._createRow(entry, entry.id === animateRestoreId);
        this.rowMap.set(entry.id, row);
      } else if (row.deleting) {
        // Restored mid-collapse! Interrupt seamlessly!
        row.deleting = false;
        row.height.animateTo(ROW_HEIGHT + ROW_GAP);
        row.swipeX.animateTo(0);
      }
      frag.appendChild(row.wrapEl);
    });

    // Preserve any rows currently mid-collapse so their spring finishes cleanly
    for (const [, row] of this.rowMap.entries()) {
      if (row.deleting && row.wrapEl.parentNode !== this.rowsEl) {
        frag.appendChild(row.wrapEl);
      }
    }

    this.rowsEl.appendChild(frag);
    this._updateHeaderCount();
    this.layout();
    this._paintVisible(14);
  }

  _createRow(entry, animateExpand = false) {
    const wrapEl = document.createElement('div');
    wrapEl.className = 'diary-row-wrap';
    wrapEl.dataset.entryId = String(entry.id);

    const bgEl = document.createElement('div');
    bgEl.className = 'diary-row-delete-bg';
    bgEl.innerHTML = `<span class="delete-pill"><span class="delete-icon" aria-hidden="true">✕</span><span>지우기</span></span>`;

    const cardEl = document.createElement('div');
    cardEl.className = 'diary-row-card';
    cardEl.innerHTML = `
      <div class="diary-thumb-wrap"><canvas class="diary-thumb"></canvas></div>
      <div class="diary-meta">
        <div class="diary-top">
          <span class="diary-loc">${entry.region} · ${entry.location}</span>
          <span class="diary-date">${entry.date}</span>
        </div>
        <h3 class="diary-title">${entry.title}</h3>
        <p class="diary-excerpt">${entry.excerpt}</p>
      </div>
    `;

    wrapEl.appendChild(bgEl);
    wrapEl.appendChild(cardEl);

    const fullH = ROW_HEIGHT + ROW_GAP;
    const heightSpring = new Spring1D(
      animateExpand && !this.isReducedMotion() ? 0 : fullH,
      SPRING_PRESETS.COLLAPSE,
      `row${entry.id}.h`
    );
    const swipeSpring = new Spring1D(
      animateExpand && !this.isReducedMotion() ? -48 : 0,
      SPRING_PRESETS.SWIPE,
      `row${entry.id}.x`
    );
    if (animateExpand) {
      heightSpring.animateTo(fullH);
      swipeSpring.animateTo(0);
    }

    const row = {
      entryId: entry.id,
      wrapEl,
      cardEl,
      bgEl,
      iconEl: bgEl.querySelector('.delete-pill'),
      thumbCanvas: cardEl.querySelector('.diary-thumb'),
      painted: false,
      swipeX: swipeSpring,
      height: heightSpring,
      deleting: false,
      armed: false,
    };
    this._applyRowStyle(row);
    return row;
  }

  _updateHeaderCount() {
    const countEl = this.headerEl?.querySelector('.list-count');
    if (countEl) {
      countEl.textContent = `일기 ${this.getEntries().length}편 · 왼쪽으로 밀어 지우기`;
    }
  }

  layout() {
    const rect = this.viewportEl.getBoundingClientRect();
    const vh = Math.max(300, rect.height || this.appEl.clientHeight - 56 || 700);
    const headerH = this.headerEl ? this.headerEl.offsetHeight || 58 : 58;
    let totalH = headerH + 28;
    for (const [, row] of this.rowMap.entries()) {
      totalH += Math.max(0, row.height.value);
    }
    this.scroller.setMetrics(vh, totalH);
    this._applyFocusHighlight();
  }

  _applyRowStyle(row) {
    const x = row.swipeX.value;
    const h = Math.max(0, row.height.value);
    row.wrapEl.style.height = `${h.toFixed(2)}px`;
    row.wrapEl.style.opacity = h < 44 ? String(clamp(h / 44, 0, 1)) : '1';
    row.cardEl.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;

    const progress = clamp(-x / Math.abs(DELETE_ARM_X), 0, 1.4);
    row.bgEl.style.opacity = x < -2 ? String(clamp(progress * 1.15, 0, 1)) : '0';
    if (row.iconEl) {
      const s = row.armed ? 1.12 : 0.8 + Math.min(progress, 1) * 0.2;
      row.iconEl.style.transform = `scale(${s.toFixed(3)})`;
      row.bgEl.classList.toggle('is-armed', row.armed);
    }
  }

  _applyFocusHighlight() {
    const entries = this.getEntries();
    entries.forEach((e, i) => {
      const r = this.rowMap.get(e.id);
      if (r) r.cardEl.classList.toggle('is-focused', i === this.focusedIndex);
    });
  }

  setFocusedIndex(idx) {
    const entries = this.getEntries();
    if (!entries.length) return;
    this.focusedIndex = clamp(idx, 0, entries.length - 1);
    this._applyFocusHighlight();
    const headerH = this.headerEl ? this.headerEl.offsetHeight || 58 : 58;
    const top = headerH + this.focusedIndex * (ROW_HEIGHT + ROW_GAP);
    this.scroller.ensureRangeVisible(top, top + ROW_HEIGHT, 16);
  }

  deleteEntryById(entryId, releaseVx = -650) {
    const row = this.rowMap.get(entryId);
    if (!row || row.deleting) return;
    row.deleting = true;
    const vw = this.viewportEl.clientWidth || 390;
    if (this.isReducedMotion()) {
      row.swipeX.setImmediate(-vw);
      row.height.animateTo(0);
    } else {
      row.swipeX.animateTo(-vw - 24, Math.min(releaseVx, -480));
      row.height.animateTo(0, 0);
    }
    this.sound?.deleteChime();
    this.onDeleteEntry(entryId);
    this._updateHeaderCount();
  }

  getRowThumbViewportRect(entryId) {
    const row = this.rowMap.get(entryId);
    const appRect = this.appEl.getBoundingClientRect();
    const vpRect = this.viewportEl.getBoundingClientRect();
    if (!row || !row.thumbCanvas) {
      return { x: 20, y: 120, w: 76, h: 76, radius: 10, visible: false, edgeDirection: 'above' };
    }
    const r = row.thumbCanvas.getBoundingClientRect();
    const x = r.left - appRect.left;
    const y = r.top - appRect.top;
    const vpTop = vpRect.top - appRect.top;
    const vpBot = vpTop + vpRect.height;
    const visible = y + r.height > vpTop + 8 && y < vpBot - 8;
    return {
      x,
      y,
      w: r.width || 76,
      h: r.height || 76,
      radius: 10,
      visible,
      edgeDirection: y + r.height <= vpTop + 8 ? 'above' : 'below',
    };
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
        // Horizontal trackpad swipe over a row -> swipe-to-delete!
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.4 && Math.abs(e.deltaX) > 4) {
          const wrap = e.target.closest?.('.diary-row-wrap');
          if (wrap) {
            const id = Number(wrap.dataset.entryId);
            const row = this.rowMap.get(id);
            if (row && !row.deleting) {
              const next = clamp(row.swipeX.value - e.deltaX * 1.2, -260, 0);
              row.swipeX.track(next, 0);
              row.armed = next <= DELETE_ARM_X;
              this._applyRowStyle(row);
              clearTimeout(row._wheelTimer);
              row._wheelTimer = setTimeout(() => {
                if (row.deleting) return;
                if (row.swipeX.value <= DELETE_COMMIT_X) {
                  this.deleteEntryById(id, -700);
                } else {
                  row.armed = false;
                  row.swipeX.animateTo(0);
                }
              }, 160);
              return;
            }
          }
        }
        this.scroller.handleWheel(e.deltaY);
      },
      { passive: false }
    );
  }

  _onPointerDown(e) {
    if (!this.rootEl.classList.contains('is-active')) return;
    if (e.button !== undefined && e.button !== 0) return;
    if (this._activePointerId !== null) return;

    this.sound?.unlock();
    const appRect = this.appEl.getBoundingClientRect();
    const x = e.clientX - appRect.left;
    const y = e.clientY - appRect.top;
    const now = performance.now();

    this.arbitrator.trackPointerDown(e.pointerId, x, y, now);
    this._activePointerId = e.pointerId;
    this._startX = x;
    this._startY = y;
    this._prevX = x;
    this._prevY = y;
    this.velocity.reset(x, y, now);

    const wrap = e.target.closest?.('.diary-row-wrap');
    this._swipingEntryId = wrap ? Number(wrap.dataset.entryId) : null;
    this.scroller.stopMomentum();

    // Catch a row mid-flight (snapping back or starting to slide)!
    if (this._swipingEntryId !== null) {
      const row = this.rowMap.get(this._swipingEntryId);
      if (row && !row.deleting && Math.abs(row.swipeX.value) > 2) {
        this._mode = 'swipe';
        this._swipeStartOffset = row.swipeX.value;
        row.swipeX.track(row.swipeX.value, 0);
        this.arbitrator.setState('swipe-delete', 'caught-mid-flight');
        return;
      }
    }

    this._mode = 'pending';
    this.arbitrator.setState('pending', 'list-touch');
  }

  _onPointerMove(e) {
    if (e.pointerId !== this._activePointerId) return;
    const appRect = this.appEl.getBoundingClientRect();
    const x = e.clientX - appRect.left;
    const y = e.clientY - appRect.top;
    const now = performance.now();

    this.arbitrator.trackPointerMove(e.pointerId, x, y, now);
    this.velocity.addSample(x, y, now);
    const vel = this.velocity.getVelocity(now);
    this.arbitrator.setTelemetry(vel.vx, vel.vy);

    const dxTotal = x - this._startX;
    const dyTotal = y - this._startY;

    if (this._mode === 'pending') {
      const axis = GestureArbitrator.classifyAxis(dxTotal, dyTotal, GESTURE_SLOP_PX);
      if (axis === 'horizontal' && this._swipingEntryId !== null) {
        const row = this.rowMap.get(this._swipingEntryId);
        if (row && !row.deleting) {
          this._mode = 'swipe';
          this._swipeStartOffset = row.swipeX.value;
          // Close any other partially open rows
          for (const [id, r] of this.rowMap.entries()) {
            if (id !== this._swipingEntryId && !r.deleting && Math.abs(r.swipeX.value) > 0.5) {
              r.swipeX.animateTo(0);
            }
          }
          this.arbitrator.setState('swipe-delete', 'horizontal-lock');
        }
      } else if (axis === 'vertical') {
        this._mode = 'scroll';
        this.scroller.beginDrag();
        this.arbitrator.setState(
          this.scroller.scrollY <= 0 && dyTotal > 0 ? 'pull-refresh' : 'grid-scroll',
          'vertical-lock'
        );
      }
    }

    if (this._mode === 'swipe' && this._swipingEntryId !== null) {
      const row = this.rowMap.get(this._swipingEntryId);
      if (row && !row.deleting) {
        const rawX = this._swipeStartOffset + (x - this._startX);
        const visualX = rawX > 0 ? rubberBand(rawX, 110, 0.28) : rawX;
        row.swipeX.track(visualX, vel.vx);
        const wasArmed = row.armed;
        row.armed = visualX <= DELETE_ARM_X;
        if (row.armed !== wasArmed) {
          this.sound?.tick(row.armed ? 880 : 620, 0.045);
        }
        const projected = visualX + projectVelocity(vel.vx, 0.995);
        this.arbitrator.setTelemetry(vel.vx, vel.vy, {
          x: x + clamp(projected - visualX, -180, 180),
          y,
        });
        this._applyRowStyle(row);
      }
    } else if (this._mode === 'scroll') {
      this.scroller.dragBy(y - this._prevY, vel.vy);
      this.arbitrator.setState(
        this.scroller.visualOverscroll > 2 ? 'pull-refresh' : 'grid-scroll',
        this.scroller.refreshState
      );
    }

    this._prevX = x;
    this._prevY = y;
  }

  _onPointerUp(e) {
    if (e.pointerId !== this._activePointerId) return;
    this._activePointerId = null;
    const now = performance.now();
    const vel = this.velocity.getVelocity(now);
    this.arbitrator.trackPointerUp(e.pointerId);

    if (this._mode === 'pending') {
      if (this._swipingEntryId !== null) {
        const entries = this.getEntries();
        const idx = entries.findIndex((item) => item.id === this._swipingEntryId);
        if (idx >= 0) {
          this.focusedIndex = idx;
          this._applyFocusHighlight();
          this.onSelectPhoto(this._swipingEntryId, 'list');
        }
      }
    } else if (this._mode === 'scroll') {
      this.scroller.endDrag(vel.vy);
    } else if (this._mode === 'swipe' && this._swipingEntryId !== null) {
      const row = this.rowMap.get(this._swipingEntryId);
      if (row && !row.deleting) {
        const curX = row.swipeX.value;
        const vw = this.viewportEl.clientWidth || 390;
        const predictedX = curX + projectVelocity(vel.vx, 0.995);
        const shouldDelete =
          predictedX <= DELETE_COMMIT_X ||
          (curX <= -64 && vel.vx <= -280) ||
          curX <= -vw * 0.45;
        if (shouldDelete) {
          this.deleteEntryById(this._swipingEntryId, vel.vx);
        } else {
          row.armed = false;
          row.swipeX.animateTo(0, vel.vx);
        }
      }
    }

    this._mode = 'idle';
    this._swipingEntryId = null;
    this.arbitrator.clearIfIdle();
  }

  _paintVisible(limit = 6) {
    const entries = this.getEntries();
    const startIdx = Math.max(0, Math.floor((this.scroller.scrollY - 220) / (ROW_HEIGHT + ROW_GAP)));
    const endIdx = Math.min(entries.length, startIdx + 16);
    let count = 0;
    for (let i = startIdx; i < endIdx; i++) {
      const entry = entries[i];
      const row = this.rowMap.get(entry.id);
      if (row && !row.painted) {
        this.renderer.paintTarget(row.thumbCanvas, entry, false);
        row.painted = true;
        count++;
        if (count >= limit) return;
      }
    }
  }

  step(dt) {
    const scrolled = this.scroller.step(dt);
    if (scrolled) this._paintVisible(4);

    let layoutDirty = false;
    const toRemove = [];
    for (const [id, row] of this.rowMap.entries()) {
      let dirty = false;
      if (!row.swipeX.resting) {
        row.swipeX.step(dt);
        dirty = true;
      }
      if (!row.height.resting) {
        row.height.step(dt);
        dirty = true;
        layoutDirty = true;
      }
      if (dirty) this._applyRowStyle(row);
      if (row.deleting && row.height.resting && row.height.value <= 0.5) {
        toRemove.push(id);
      }
    }

    for (const id of toRemove) {
      const row = this.rowMap.get(id);
      if (row) {
        row.wrapEl.remove();
        this.rowMap.delete(id);
        layoutDirty = true;
      }
    }
    if (layoutDirty) this.layout();
  }

  getActiveSprings() {
    const out = this.scroller.getActiveSprings();
    for (const [, row] of this.rowMap.entries()) {
      if (!row.swipeX.resting || Math.abs(row.swipeX.value) > 0.5) {
        out.push(row.swipeX.inspectSnapshot());
      }
      if (!row.height.resting) {
        out.push(row.height.inspectSnapshot());
      }
    }
    return out;
  }
}
