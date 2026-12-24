// Shared-Element Hero Detail Viewer:
// - Interruptible spring open/close (catch mid-open OR mid-close with zero jump)
// - Visible-cell & offscreen-cell contextual dismiss
// - Continuous world-space virtualized carousel (bulletproof rapid multi-swipe!)
// - Two-finger focal-point pinch-to-zoom & pan, double-tap zoom
// - Seamless zoomed edge-push into next/previous photo
// - Reduced-motion calm crossfade mode
// - Full desktop mouse, trackpad pinch/scroll, and keyboard support

import {
  Spring1D,
  SPRING_PRESETS,
  rubberBand,
  invRubberBand,
  rubberBandClamp,
  projectVelocity,
  clamp,
} from '../physics/spring.js';
import { VelocityTracker, getPinchGeometry } from '../physics/velocityTracker.js';
import { GestureArbitrator, GESTURE_SLOP_PX } from '../gestures/gestureArbitrator.js';

const PAGE_GAP = 24;
const MIN_ZOOM = 1.0;
const MAX_ZOOM = 4.0;
const DOUBLE_TAP_ZOOM = 2.5;
const DOUBLE_TAP_MS = 290;
const DOUBLE_TAP_DIST = 32;

export class DetailView {
  constructor({
    overlayEl,
    appEl,
    renderer,
    sound,
    arbitrator,
    bottomSheet,
    getEntries,
    getOriginRect,
    onSetHiddenGridId,
    isReducedMotion,
    onCloseComplete,
  }) {
    this.overlayEl = overlayEl;
    this.appEl = appEl;
    this.renderer = renderer;
    this.sound = sound;
    this.arbitrator = arbitrator;
    this.bottomSheet = bottomSheet;
    this.getEntries = getEntries;
    this.getOriginRect = getOriginRect;
    this.onSetHiddenGridId = onSetHiddenGridId;
    this.isReducedMotion = isReducedMotion;
    this.onCloseComplete = onCloseComplete;

    this.backdropEl = overlayEl.querySelector('.detail-backdrop');
    this.chromeEl = overlayEl.querySelector('.detail-topbar');
    this.counterEl = overlayEl.querySelector('.detail-counter');
    this.zoomBadgeEl = overlayEl.querySelector('.detail-zoom-badge');
    this.backBtnEl = overlayEl.querySelector('.detail-back-btn');
    this.stageEl = overlayEl.querySelector('.detail-stage');
    this.carouselTrackEl = overlayEl.querySelector('.detail-carousel-track');
    this.heroEl = overlayEl.querySelector('.detail-hero');
    this.heroCanvas = overlayEl.querySelector('.detail-hero-canvas');

    this.state = 'closed'; // 'closed' | 'opening' | 'open' | 'dragging-dismiss' | 'closing'
    this.originSource = 'grid'; // 'grid' | 'list'
    this.targetIndex = 0;
    this.activeEntryId = null;

    // Viewport & photo display box geometry
    this.vpW = 390;
    this.vpH = 780;
    this.stageRect = { x: 0, y: 60, w: 390, h: 520 };
    this.pageStride = 414;

    // Live hero rect springs (always continuous!)
    this.heroX = new Spring1D(0, SPRING_PRESETS.HERO, 'hero.x');
    this.heroY = new Spring1D(0, SPRING_PRESETS.HERO, 'hero.y');
    this.heroW = new Spring1D(120, SPRING_PRESETS.HERO, 'hero.w');
    this.heroH = new Spring1D(120, SPRING_PRESETS.HERO, 'hero.h');
    this.heroRadius = new Spring1D(10, SPRING_PRESETS.HERO, 'hero.r');
    this.heroOpacity = new Spring1D(1, SPRING_PRESETS.ALPHA, 'hero.op');
    this.backdropAlpha = new Spring1D(0, SPRING_PRESETS.ALPHA, 'backdrop.a');
    this.chromeAlpha = new Spring1D(0, SPRING_PRESETS.ALPHA, 'chrome.a');

    // Continuous world-space carousel coordinate
    this.carouselX = new Spring1D(0, SPRING_PRESETS.CAROUSEL, 'carousel.x');

    // Zoom & pan springs for active slide
    this.zoomScale = new Spring1D(1, SPRING_PRESETS.ZOOM, 'zoom.s');
    this.panX = new Spring1D(0, SPRING_PRESETS.PAN, 'zoom.px');
    this.panY = new Spring1D(0, SPRING_PRESETS.PAN, 'zoom.py');

    // Reusable 5-slide pool for zero-jank rapid swiping
    this.slidePool = [];
    this._initSlidePool();

    // Pointer / multi-touch / gesture tracking
    this.pointers = new Map(); // pointerId -> { x, y, startX, startY, prevX, prevY }
    this.velocity = new VelocityTracker(90);
    this._gestureMode = 'idle'; // 'idle' | 'pending' | 'swipe' | 'dismiss' | 'pan' | 'pinch' | 'sheet'
    this._primaryId = null;
    this._startX = 0;
    this._startY = 0;
    this._prevX = 0;
    this._prevY = 0;
    this._downTime = 0;
    this._swipeStartCarouselRaw = 0;
    this._baseIndexOnDown = 0;
    this._panCarouselOverflow = false;
    this._closingOffscreen = false;

    // Catch-mid-flight state for hero open/close
    this._catchStartX = 0;
    this._catchStartY = 0;
    this._catchHeroX = 0;
    this._catchHeroY = 0;
    this._catchHeroW = 0;
    this._catchHeroH = 0;
    this._catchRadius = 0;
    this._catchFromState = 'open';

    // Pinch state
    this._pinchStartDist = 1;
    this._pinchStartMidX = 0;
    this._pinchStartMidY = 0;
    this._pinchStartScale = 1;
    this._pinchStartPanX = 0;
    this._pinchStartPanY = 0;

    // Double-tap detector
    this._lastTapTime = 0;
    this._lastTapX = 0;
    this._lastTapY = 0;

    // Wheel debounce for carousel / zoom
    this._wheelCarouselTimer = null;
    this._wheelZoomTimer = null;

    this._bindEvents();
    this.resize();
  }

  _initSlidePool() {
    this.carouselTrackEl.innerHTML = '';
    for (let i = 0; i < 5; i++) {
      const slot = document.createElement('div');
      slot.className = 'carousel-slide';
      const inner = document.createElement('div');
      inner.className = 'carousel-slide-inner';
      const canvas = document.createElement('canvas');
      canvas.className = 'carousel-canvas';
      inner.appendChild(canvas);
      slot.appendChild(inner);
      this.carouselTrackEl.appendChild(slot);
      this.slidePool.push({ slot, inner, canvas, assignedIdx: -1, entryId: -1 });
    }
  }

  resize() {
    const rect = this.appEl.getBoundingClientRect();
    this.vpW = Math.max(280, rect.width || 390);
    this.vpH = Math.max(460, rect.height || 780);
    this.pageStride = this.vpW + PAGE_GAP;

    const topSafe = 58;
    const bottomPeek = 104;
    const availH = Math.max(240, this.vpH - topSafe - bottomPeek);
    const photoW = this.vpW;
    const photoH = Math.min(availH, Math.round(photoW * 1.18));
    const photoY = Math.round(topSafe + (availH - photoH) * 0.5);

    this.stageRect = { x: 0, y: photoY, w: photoW, h: photoH };
    this.bottomSheet.setViewportHeight(this.vpH);

    if (this.state === 'open') {
      this.carouselX.setImmediate(this.targetIndex * this.pageStride);
      this._renderCarouselSlots(true);
    }
  }

  get isOpenOrTransitioning() {
    return this.state !== 'closed';
  }

  get currentEntry() {
    const entries = this.getEntries();
    return entries[clamp(this.targetIndex, 0, Math.max(0, entries.length - 1))] || null;
  }

  open(entryId, originSource = 'grid') {
    const entries = this.getEntries();
    const idx = entries.findIndex((e) => e.id === entryId);
    if (idx < 0) return;

    this.resize();
    this.originSource = originSource;
    this.targetIndex = idx;
    this.activeEntryId = entryId;
    const entry = entries[idx];

    this.carouselX.setImmediate(idx * this.pageStride);
    this.zoomScale.setImmediate(1);
    this.panX.setImmediate(0);
    this.panY.setImmediate(0);
    this._panCarouselOverflow = false;
    this._closingOffscreen = false;

    const origin = this.getOriginRect(entryId, originSource);
    const st = this.stageRect;

    this.renderer.paintTarget(this.heroCanvas, entry, true);
    this._renderCarouselSlots(true);
    this._updateChromeInfo();
    this.bottomSheet.setEntry(entry, idx, entries.length);
    this.bottomSheet.resetToPeek(true);
    this.bottomSheet.setVisible(true);

    this.overlayEl.classList.add('is-active');
    this.overlayEl.setAttribute('aria-hidden', 'false');

    if (this.isReducedMotion()) {
      // Distinct calm crossfade without large spatial morph for prefers-reduced-motion
      this.heroX.setImmediate(st.x);
      this.heroY.setImmediate(st.y);
      this.heroW.setImmediate(st.w);
      this.heroH.setImmediate(st.h);
      this.heroRadius.setImmediate(0);
      this.heroOpacity.configure(SPRING_PRESETS.REDUCED).setImmediate(0).animateTo(1);
      this.backdropAlpha.configure(SPRING_PRESETS.REDUCED).setImmediate(0).animateTo(1);
      this.chromeAlpha.configure(SPRING_PRESETS.REDUCED).setImmediate(0).animateTo(1);
    } else {
      this.heroX.configure(SPRING_PRESETS.HERO).setImmediate(origin.x).animateTo(st.x);
      this.heroY.configure(SPRING_PRESETS.HERO).setImmediate(origin.y).animateTo(st.y);
      this.heroW.configure(SPRING_PRESETS.HERO).setImmediate(origin.w).animateTo(st.w);
      this.heroH.configure(SPRING_PRESETS.HERO).setImmediate(origin.h).animateTo(st.h);
      this.heroRadius.configure(SPRING_PRESETS.HERO).setImmediate(origin.radius ?? 10).animateTo(0);
      this.heroOpacity.configure(SPRING_PRESETS.ALPHA).setImmediate(1);
      this.backdropAlpha.configure(SPRING_PRESETS.ALPHA).setImmediate(0).animateTo(1);
      this.chromeAlpha.configure(SPRING_PRESETS.ALPHA).setImmediate(0).animateTo(1);
      if (originSource === 'grid' && origin.visible) {
        this.onSetHiddenGridId(entryId);
      }
    }

    this.state = 'opening';
    this.sound?.pop(460);
    this._applyVisuals();
  }

  dismiss(releaseVx = 0, releaseVy = 0) {
    if (this.state === 'closed' || this.state === 'closing') return;
    const entry = this.currentEntry;
    if (!entry) return;

    // Ensure hero layer starts seamlessly at exact visual position if currently in 'open'
    if (this.state === 'open') {
      this._syncHeroToStage(entry);
    }

    this.bottomSheet.resetToPeek(false);
    this.bottomSheet.setVisible(false);

    const origin = this.getOriginRect(entry.id, this.originSource);
    const st = this.stageRect;

    if (this.isReducedMotion()) {
      this._closingOffscreen = true;
      this.onSetHiddenGridId(null);
      this.heroOpacity.configure(SPRING_PRESETS.REDUCED).animateTo(0, 0);
      this.backdropAlpha.configure(SPRING_PRESETS.REDUCED).animateTo(0, 0);
      this.chromeAlpha.configure(SPRING_PRESETS.REDUCED).animateTo(0, 0);
    } else if (origin.visible) {
      // Target cell is in viewport -> spring directly into exact thumbnail rect!
      this._closingOffscreen = false;
      if (this.originSource === 'grid') {
        this.onSetHiddenGridId(entry.id);
      }
      this.heroX.configure(SPRING_PRESETS.HERO).animateTo(origin.x, releaseVx);
      this.heroY.configure(SPRING_PRESETS.HERO).animateTo(origin.y, releaseVy);
      this.heroW.configure(SPRING_PRESETS.HERO).animateTo(origin.w, 0);
      this.heroH.configure(SPRING_PRESETS.HERO).animateTo(origin.h, 0);
      this.heroRadius.configure(SPRING_PRESETS.HERO).animateTo(origin.radius ?? 10, 0);
      this.heroOpacity.configure(SPRING_PRESETS.ALPHA).animateTo(1, 0);
      this.backdropAlpha.configure(SPRING_PRESETS.ALPHA).animateTo(0, 0);
      this.chromeAlpha.configure(SPRING_PRESETS.ALPHA).animateTo(0, 0);
    } else {
      // OFFSCREEN TARGET CELL: graceful contextual shrink + soft drift toward cell's edge + opacity fade
      // Prevents violent offscreen rocketing or jarring grid teleports!
      this._closingOffscreen = true;
      this.onSetHiddenGridId(null);

      const targetW = Math.max(96, this.heroW.value * 0.6);
      const targetH = Math.max(96, this.heroH.value * 0.6);
      const centerX = this.heroX.value + this.heroW.value * 0.5;
      const centerY = this.heroY.value + this.heroH.value * 0.5;

      const driftDir = origin.edgeDirection === 'above' ? -1 : 1;
      const driftY = Math.abs(releaseVy) > 120 ? clamp(releaseVy * 0.08, -75, 95) : driftDir * 68;
      const driftX = clamp(releaseVx * 0.07, -55, 55);

      const targetCenterX = clamp(centerX + driftX, targetW * 0.5 + 16, this.vpW - targetW * 0.5 - 16);
      const targetCenterY = clamp(centerY + driftY, targetH * 0.5 + 32, this.vpH - targetH * 0.5 - 32);

      this.heroX.configure(SPRING_PRESETS.HERO).animateTo(targetCenterX - targetW * 0.5, releaseVx * 0.4);
      this.heroY.configure(SPRING_PRESETS.HERO).animateTo(targetCenterY - targetH * 0.5, releaseVy * 0.4);
      this.heroW.configure(SPRING_PRESETS.HERO).animateTo(targetW, 0);
      this.heroH.configure(SPRING_PRESETS.HERO).animateTo(targetH, 0);
      this.heroRadius.configure(SPRING_PRESETS.HERO).animateTo(18, 0);
      this.heroOpacity.configure(SPRING_PRESETS.ALPHA).animateTo(0, 0);
      this.backdropAlpha.configure(SPRING_PRESETS.ALPHA).animateTo(0, 0);
      this.chromeAlpha.configure(SPRING_PRESETS.ALPHA).animateTo(0, 0);
    }

    this.state = 'closing';
    this.sound?.whoosh(Math.hypot(releaseVx, releaseVy) || 650);
    this._applyVisuals();
  }

  _snapBackToOpen(releaseVx = 0, releaseVy = 0) {
    const st = this.stageRect;
    this.heroX.configure(SPRING_PRESETS.HERO).animateTo(st.x, releaseVx);
    this.heroY.configure(SPRING_PRESETS.HERO).animateTo(st.y, releaseVy);
    this.heroW.configure(SPRING_PRESETS.HERO).animateTo(st.w, 0);
    this.heroH.configure(SPRING_PRESETS.HERO).animateTo(st.h, 0);
    this.heroRadius.configure(SPRING_PRESETS.HERO).animateTo(0, 0);
    this.heroOpacity.configure(SPRING_PRESETS.ALPHA).animateTo(1, 0);
    this.backdropAlpha.configure(SPRING_PRESETS.ALPHA).animateTo(1, 0);
    this.chromeAlpha.configure(SPRING_PRESETS.ALPHA).animateTo(1, 0);
    this.bottomSheet.setVisible(true);
    this.state = 'opening';
    this._applyVisuals();
  }

  _syncHeroToStage(entry) {
    const st = this.stageRect;
    this.renderer.paintTarget(this.heroCanvas, entry, true);
    this.heroX.setImmediate(st.x);
    this.heroY.setImmediate(st.y);
    this.heroW.setImmediate(st.w);
    this.heroH.setImmediate(st.h);
    this.heroRadius.setImmediate(0);
    this.heroOpacity.setImmediate(1);
    this.backdropAlpha.setImmediate(1);
    this.chromeAlpha.setImmediate(1);
  }

  // Programmatic / keyboard navigation (completely interruptible!)
  goToIndex(nextIdx, initialCarouselVel = null) {
    const entries = this.getEntries();
    if (!entries.length) return;
    const clamped = clamp(nextIdx, 0, entries.length - 1);
    const changed = clamped !== this.targetIndex;
    this.targetIndex = clamped;
    this.activeEntryId = entries[clamped].id;

    // Reset zoom when switching photos
    if (changed) {
      this.zoomScale.animateTo(1, 0);
      this.panX.animateTo(0, 0);
      this.panY.animateTo(0, 0);
      this.sound?.whoosh(Math.abs(initialCarouselVel || 800));
    }

    if (this.isReducedMotion()) {
      this.carouselX.setImmediate(clamped * this.pageStride);
    } else {
      this.carouselX.configure(SPRING_PRESETS.CAROUSEL).animateTo(clamped * this.pageStride, initialCarouselVel);
    }

    this._onIndexCommitted();
  }

  stepPhoto(delta) {
    if (this.state === 'closed') return;
    if (this.state === 'opening') {
      // Allow instant paging even while still opening!
      this.heroX.setImmediate(this.stageRect.x);
      this.heroY.setImmediate(this.stageRect.y);
      this.heroW.setImmediate(this.stageRect.w);
      this.heroH.setImmediate(this.stageRect.h);
      this.heroRadius.setImmediate(0);
      this.backdropAlpha.setImmediate(1);
      this.chromeAlpha.setImmediate(1);
      this.state = 'open';
      this.onSetHiddenGridId(null);
    }
    this.goToIndex(this.targetIndex + delta);
  }

  // Keyboard zoom & pan support
  adjustZoomByKeyboard(factor) {
    if (this.state !== 'open') return;
    const next = clamp(this.zoomScale.target * factor, MIN_ZOOM, MAX_ZOOM);
    if (next <= 1.04) {
      this.resetZoom();
    } else {
      const b = this._getPanBounds(next);
      this.zoomScale.animateTo(next);
      this.panX.animateTo(clamp(this.panX.target, -b.maxX, b.maxX));
      this.panY.animateTo(clamp(this.panY.target, -b.maxY, b.maxY));
      this._updateZoomBadge();
    }
  }

  panByKeyboard(dx, dy) {
    if (this.state !== 'open' || this.zoomScale.value <= 1.04) return;
    const b = this._getPanBounds(this.zoomScale.value);
    const nextX = this.panX.target + dx;
    if (nextX < -b.maxX - 18 && this.targetIndex < this.getEntries().length - 1) {
      this.goToIndex(this.targetIndex + 1);
      return;
    }
    if (nextX > b.maxX + 18 && this.targetIndex > 0) {
      this.goToIndex(this.targetIndex - 1);
      return;
    }
    this.panX.animateTo(clamp(nextX, -b.maxX, b.maxX));
    this.panY.animateTo(clamp(this.panY.target + dy, -b.maxY, b.maxY));
  }

  resetZoom() {
    this.zoomScale.animateTo(1, 0);
    this.panX.animateTo(0, 0);
    this.panY.animateTo(0, 0);
    this._updateZoomBadge();
  }

  _onIndexCommitted() {
    const entries = this.getEntries();
    const entry = entries[this.targetIndex];
    if (!entry) return;
    this.bottomSheet.setEntry(entry, this.targetIndex, entries.length);
    this._updateChromeInfo();
    this._renderCarouselSlots(true);
  }

  _updateChromeInfo() {
    const entries = this.getEntries();
    const entry = entries[this.targetIndex];
    if (this.counterEl && entry) {
      this.counterEl.textContent = `${entry.region} · ${this.targetIndex + 1} / ${entries.length}`;
    }
    this._updateZoomBadge();
  }

  _updateZoomBadge() {
    if (!this.zoomBadgeEl) return;
    const s = this.zoomScale.value;
    if (s > 1.05) {
      this.zoomBadgeEl.textContent = `${s.toFixed(1)}×`;
      this.zoomBadgeEl.classList.add('is-visible');
    } else {
      this.zoomBadgeEl.classList.remove('is-visible');
    }
  }

  _getPanBounds(scale = this.zoomScale.value) {
    return {
      maxX: Math.max(0, (this.stageRect.w * (scale - 1)) * 0.5),
      maxY: Math.max(0, (this.stageRect.h * (scale - 1)) * 0.5),
    };
  }

  _bindEvents() {
    this.stageEl.addEventListener('pointerdown', (e) => this._onPointerDown(e));
    window.addEventListener('pointermove', (e) => this._onPointerMove(e));
    window.addEventListener('pointerup', (e) => this._onPointerUp(e));
    window.addEventListener('pointercancel', (e) => this._onPointerUp(e));

    this.backBtnEl?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.dismiss(0, 120);
    });

    this.zoomBadgeEl?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.resetZoom();
      this.sound?.tick(740, 0.04);
    });

    // Desktop trackpad pinch (ctrl+wheel) & horizontal swipe wheel!
    this.stageEl.addEventListener(
      'wheel',
      (e) => {
        if (this.state === 'closed' || this.state === 'closing') return;
        if (this.state === 'opening') {
          // Never force user to wait for opening animation before trackpad zoom/swipe!
          this.heroX.setImmediate(this.stageRect.x);
          this.heroY.setImmediate(this.stageRect.y);
          this.heroW.setImmediate(this.stageRect.w);
          this.heroH.setImmediate(this.stageRect.h);
          this.heroRadius.setImmediate(0);
          this.heroOpacity.setImmediate(1);
          this.backdropAlpha.setImmediate(1);
          this.chromeAlpha.setImmediate(1);
          this.state = 'open';
          this.onSetHiddenGridId(null);
          this._renderCarouselSlots(true);
        }
        e.preventDefault();
        const appRect = this.appEl.getBoundingClientRect();
        const cx = e.clientX - appRect.left;
        const cy = e.clientY - appRect.top;

        if (e.ctrlKey || e.metaKey) {
          // Trackpad pinch-to-zoom around cursor!
          const zoomFactor = Math.exp(-e.deltaY * 0.01);
          const prevS = this.zoomScale.value;
          const nextS = clamp(prevS * zoomFactor, 0.78, 4.6);
          const centerX = this.stageRect.x + this.stageRect.w * 0.5;
          const centerY = this.stageRect.y + this.stageRect.h * 0.5;
          const ratio = nextS / prevS;
          const relX = cx - centerX;
          const relY = cy - centerY;
          const nextPx = relX - (relX - this.panX.value) * ratio;
          const nextPy = relY - (relY - this.panY.value) * ratio;
          const b = this._getPanBounds(Math.max(1, nextS));
          this.zoomScale.track(nextS, 0);
          this.panX.track(clamp(nextPx, -b.maxX - 40, b.maxX + 40), 0);
          this.panY.track(clamp(nextPy, -b.maxY - 40, b.maxY + 40), 0);
          this._updateZoomBadge();
          this._applyVisuals();

          clearTimeout(this._wheelZoomTimer);
          this._wheelZoomTimer = setTimeout(() => {
            const clampedS = clamp(this.zoomScale.value, MIN_ZOOM, MAX_ZOOM);
            if (clampedS < 1.04) {
              this.resetZoom();
            } else {
              const bb = this._getPanBounds(clampedS);
              this.zoomScale.animateTo(clampedS);
              this.panX.animateTo(clamp(this.panX.value, -bb.maxX, bb.maxX));
              this.panY.animateTo(clamp(this.panY.value, -bb.maxY, bb.maxY));
            }
          }, 120);
          return;
        }

        // Horizontal two-finger trackpad scroll -> carousel paging or zoomed pan!
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.1 && Math.abs(e.deltaX) > 2) {
          if (this.zoomScale.value > 1.04) {
            this._applyZoomedDelta(-e.deltaX, -e.deltaY, 0, 0);
            clearTimeout(this._wheelCarouselTimer);
            this._wheelCarouselTimer = setTimeout(() => this._finishZoomedPan(0, 0), 140);
          } else {
            const entries = this.getEntries();
            const maxX = Math.max(0, (entries.length - 1) * this.pageStride);
            const next = rubberBandClamp(this.carouselX.value + e.deltaX * 1.15, 0, maxX, this.vpW, 0.45);
            this.carouselX.track(next, 0);
            this._applyVisuals();
            clearTimeout(this._wheelCarouselTimer);
            this._wheelCarouselTimer = setTimeout(() => {
              const targetIdx = clamp(Math.round(this.carouselX.value / this.pageStride), 0, entries.length - 1);
              this.goToIndex(targetIdx, 0);
            }, 130);
          }
        }
      },
      { passive: false }
    );
  }

  _onPointerDown(e) {
    if (this.state === 'closed') return;
    if (e.button !== undefined && e.button !== 0) return;

    this.sound?.unlock();
    const appRect = this.appEl.getBoundingClientRect();
    const x = e.clientX - appRect.left;
    const y = e.clientY - appRect.top;
    const now = performance.now();

    this.pointers.set(e.pointerId, { x, y, startX: x, startY: y, prevX: x, prevY: y });
    this.arbitrator.trackPointerDown(e.pointerId, x, y, now);

    // === TWO-FINGER PINCH OVERRIDE (Never confused with swipe or dismiss!) ===
    if (this.pointers.size === 2) {
      if (this.state === 'opening' || this.state === 'closing' || this.state === 'dragging-dismiss') {
        // Settle hero cleanly into open stage before pinching
        this.heroX.setImmediate(this.stageRect.x);
        this.heroY.setImmediate(this.stageRect.y);
        this.heroW.setImmediate(this.stageRect.w);
        this.heroH.setImmediate(this.stageRect.h);
        this.heroRadius.setImmediate(0);
        this.heroOpacity.setImmediate(1);
        this.backdropAlpha.setImmediate(1);
        this.chromeAlpha.setImmediate(1);
        this.state = 'open';
        this.onSetHiddenGridId(null);
      }
      // Settle any tiny partial carousel displacement cleanly back to current index
      this.carouselX.animateTo(this.targetIndex * this.pageStride, 0);
      this._beginPinch();
      return;
    }

    if (this.pointers.size > 2) return;

    this._primaryId = e.pointerId;
    this._startX = x;
    this._startY = y;
    this._prevX = x;
    this._prevY = y;
    this._downTime = now;
    this.velocity.reset(x, y, now);

    // === INTERRUPTIBLE MID-FLIGHT CATCH (during opening OR closing!) ===
    if (this.state === 'opening' || this.state === 'closing') {
      const prevState = this.state;
      this._catchFromState = prevState;
      this._catchStartX = x;
      this._catchStartY = y;
      this._catchHeroX = this.heroX.value;
      this._catchHeroY = this.heroY.value;
      this._catchHeroW = this.heroW.value;
      this._catchHeroH = this.heroH.value;
      this._catchRadius = this.heroRadius.value;

      // Stop all hero springs IN PLACE with ZERO jump!
      this.heroX.track(this.heroX.value, this.heroX.velocity);
      this.heroY.track(this.heroY.value, this.heroY.velocity);
      this.heroW.track(this.heroW.value, this.heroW.velocity);
      this.heroH.track(this.heroH.value, this.heroH.velocity);
      this.heroRadius.track(this.heroRadius.value, 0);
      // If caught mid-offscreen-fade, bring opacity smoothly back to 1
      if (this.heroOpacity.value < 0.99) {
        this.heroOpacity.animateTo(1, 0);
      }
      this.backdropAlpha.track(this.backdropAlpha.value, 0);
      this.chromeAlpha.track(this.chromeAlpha.value, 0);

      this.state = 'dragging-dismiss';
      this._gestureMode = 'dismiss';
      this.arbitrator.setState('detail-dismiss', `caught-mid-${prevState}`);
      return;
    }

    // === INTERRUPTIBLE CAROUSEL CATCH (mid-flight rapid double-swipe!) ===
    this._baseIndexOnDown = this.targetIndex;
    const entries = this.getEntries();
    const maxCarouselX = Math.max(0, (entries.length - 1) * this.pageStride);
    const liveCarousel = this.carouselX.value;
    if (liveCarousel < 0) {
      this._swipeStartCarouselRaw = invRubberBand(liveCarousel, this.vpW, 0.48);
    } else if (liveCarousel > maxCarouselX) {
      this._swipeStartCarouselRaw = maxCarouselX + invRubberBand(liveCarousel - maxCarouselX, this.vpW, 0.48);
    } else {
      this._swipeStartCarouselRaw = liveCarousel;
    }

    const carouselInFlight = !this.carouselX.resting && Math.abs(this.carouselX.value - this.targetIndex * this.pageStride) > 6;
    if (carouselInFlight && this.zoomScale.value <= 1.04) {
      // Catch moving carousel immediately at exact live position & velocity!
      this.carouselX.track(this.carouselX.value, this.carouselX.velocity);
      this._gestureMode = 'swipe';
      this.arbitrator.setState('detail-swipe', 'caught-mid-flight');
      return;
    }

    // Catch moving zoom/pan springs cleanly
    if (this.zoomScale.value > 1.04) {
      this.zoomScale.track(this.zoomScale.value, 0);
      this.panX.track(this.panX.value, 0);
      this.panY.track(this.panY.value, 0);
      this._panCarouselOverflow = false;
    }

    this._gestureMode = 'pending';
    this.arbitrator.setState('pending', 'detail-touch');
  }

  _beginPinch() {
    const pts = Array.from(this.pointers.values());
    if (pts.length < 2) return;
    const geom = getPinchGeometry(pts[0], pts[1]);
    this._gestureMode = 'pinch';
    this._pinchStartDist = geom.dist;
    this._pinchStartMidX = geom.midX;
    this._pinchStartMidY = geom.midY;
    this._pinchStartScale = this.zoomScale.value;
    this._pinchStartPanX = this.panX.value;
    this._pinchStartPanY = this.panY.value;

    this.zoomScale.track(this.zoomScale.value, 0);
    this.panX.track(this.panX.value, 0);
    this.panY.track(this.panY.value, 0);
    this.arbitrator.setState('detail-pinch', 'two-finger');
  }

  _onPointerMove(e) {
    const rec = this.pointers.get(e.pointerId);
    if (!rec) return;

    const appRect = this.appEl.getBoundingClientRect();
    const x = e.clientX - appRect.left;
    const y = e.clientY - appRect.top;
    const now = performance.now();

    rec.prevX = rec.x;
    rec.prevY = rec.y;
    rec.x = x;
    rec.y = y;

    this.arbitrator.trackPointerMove(e.pointerId, x, y, now);

    // === TWO-FINGER PINCH-TO-ZOOM & PAN ===
    if (this._gestureMode === 'pinch' && this.pointers.size >= 2) {
      const pts = Array.from(this.pointers.values());
      const geom = getPinchGeometry(pts[0], pts[1]);
      const rawScale = this._pinchStartScale * (geom.dist / this._pinchStartDist);
      const visualScale = rubberBandClamp(rawScale, MIN_ZOOM, MAX_ZOOM, 2.2, 0.42);
      const scaleRatio = visualScale / Math.max(0.2, this._pinchStartScale);

      const centerX = this.stageRect.x + this.stageRect.w * 0.5;
      const centerY = this.stageRect.y + this.stageRect.h * 0.5;
      const relStartX = this._pinchStartMidX - centerX;
      const relStartY = this._pinchStartMidY - centerY;
      const relCurrX = geom.midX - centerX;
      const relCurrY = geom.midY - centerY;

      const rawPanX = relCurrX - (relStartX - this._pinchStartPanX) * scaleRatio;
      const rawPanY = relCurrY - (relStartY - this._pinchStartPanY) * scaleRatio;
      const bounds = this._getPanBounds(Math.max(1, visualScale));

      const visualPanX = rubberBandClamp(rawPanX, -bounds.maxX, bounds.maxX, this.stageRect.w * 0.55, 0.45);
      const visualPanY = rubberBandClamp(rawPanY, -bounds.maxY, bounds.maxY, this.stageRect.h * 0.55, 0.45);

      this.zoomScale.track(visualScale, 0);
      this.panX.track(visualPanX, 0);
      this.panY.track(visualPanY, 0);
      this.arbitrator.setTelemetry(0, 0);
      this._updateZoomBadge();
      this._applyVisuals();
      return;
    }

    if (e.pointerId !== this._primaryId) return;

    this.velocity.addSample(x, y, now);
    const vel = this.velocity.getVelocity(now);
    const dxTotal = x - this._startX;
    const dyTotal = y - this._startY;
    const dx = x - this._prevX;
    const dy = y - this._prevY;
    this._prevX = x;
    this._prevY = y;

    // === DISAMBIGUATE GESTURE FROM PENDING ===
    if (this._gestureMode === 'pending') {
      if (this.zoomScale.value > 1.04) {
        if (Math.hypot(dxTotal, dyTotal) >= GESTURE_SLOP_PX * 0.75) {
          this._gestureMode = 'pan';
          this.arbitrator.setState('detail-pan', 'zoomed-drag');
        }
      } else {
        const axis = GestureArbitrator.classifyAxis(dxTotal, dyTotal, GESTURE_SLOP_PX);
        if (axis === 'horizontal') {
          this._gestureMode = 'swipe';
          this.arbitrator.setState('detail-swipe', 'horizontal-lock');
        } else if (axis === 'vertical') {
          if (dyTotal > 0 && this.bottomSheet.detentIndex === 0) {
            // Pull DOWN to dismiss!
            this._enterInteractiveDismiss(x, y);
          } else if (dyTotal < 0) {
            // Drag UP on photo pulls up the diary bottom sheet!
            this._gestureMode = 'sheet';
            this.bottomSheet.beginExternalDrag(y);
            this.arbitrator.setState('sheet-drag', 'photo-pull-up');
          }
        }
      }
    }

    // === EXECUTE LOCKED GESTURE ===
    if (this._gestureMode === 'swipe') {
      const entries = this.getEntries();
      const maxX = Math.max(0, (entries.length - 1) * this.pageStride);
      const rawCarousel = this._swipeStartCarouselRaw - (x - this._startX);
      const visualCarousel = rubberBandClamp(rawCarousel, 0, maxX, this.vpW, 0.48);
      this.carouselX.track(visualCarousel, -vel.vx);

      const projDx = clamp(projectVelocity(vel.vx, 0.996), -220, 220);
      this.arbitrator.setTelemetry(vel.vx, vel.vy, { x: x + projDx, y });
      this._applyVisuals();
    } else if (this._gestureMode === 'dismiss') {
      this._updateInteractiveDismiss(x, y, vel);
    } else if (this._gestureMode === 'pan') {
      this._applyZoomedDelta(dx, dy, vel.vx, vel.vy);
      this.arbitrator.setTelemetry(vel.vx, vel.vy);
      this._applyVisuals();
    } else if (this._gestureMode === 'sheet') {
      this.bottomSheet.applyExternalDrag(dy, vel.vy);
      this.arbitrator.setTelemetry(vel.vx, vel.vy);
    }
  }

  _enterInteractiveDismiss(x, y) {
    const entry = this.currentEntry;
    if (!entry) return;
    this._syncHeroToStage(entry);
    const origin = this.getOriginRect(entry.id, this.originSource);
    if (this.originSource === 'grid' && origin.visible && !this.isReducedMotion()) {
      this.onSetHiddenGridId(entry.id);
    }
    this._catchFromState = 'open';
    this._catchStartX = x;
    this._catchStartY = y;
    this._catchHeroX = this.heroX.value;
    this._catchHeroY = this.heroY.value;
    this._catchHeroW = this.heroW.value;
    this._catchHeroH = this.heroH.value;
    this._catchRadius = 0;

    this.state = 'dragging-dismiss';
    this._gestureMode = 'dismiss';
    this.arbitrator.setState('detail-dismiss', 'vertical-pull-down');
  }

  _updateInteractiveDismiss(x, y, vel) {
    const st = this.stageRect;
    const dx = x - this._catchStartX;
    const dy = y - this._catchStartY;

    // Smooth scale curve relative to caught size -> zero jump at catch moment!
    const pullDown = Math.max(0, dy);
    const scaleFactor = this.isReducedMotion()
      ? 1 - clamp(pullDown / 1600, 0, 0.08)
      : clamp(1 - pullDown / (this.vpH * 1.45), 0.54, 1.0);

    // If caught mid-opening (smaller than stageW) and user drags UP, expand smoothly back toward stage!
    let nextW = this._catchHeroW * scaleFactor;
    let nextH = this._catchHeroH * scaleFactor;
    if (dy < 0 && this._catchHeroW < st.w) {
      const expandT = clamp(-dy / 160, 0, 1);
      nextW = this._catchHeroW + (st.w - this._catchHeroW) * expandT;
      nextH = this._catchHeroH + (st.h - this._catchHeroH) * expandT;
    }

    // Keep hero anchored smoothly around its caught center + finger translation
    const startCenterX = this._catchHeroX + this._catchHeroW * 0.5;
    const startCenterY = this._catchHeroY + this._catchHeroH * 0.5;
    const nextCenterX = startCenterX + dx;
    const nextCenterY = startCenterY + dy;

    const nextX = nextCenterX - nextW * 0.5;
    const nextY = nextCenterY - nextH * 0.5;

    const dismissProgress = clamp((nextY - st.y) / (this.vpH * 0.42), 0, 1);
    const nextRadius = this._catchRadius + (18 - this._catchRadius) * dismissProgress;
    const nextBackdrop = clamp(1 - dismissProgress * 0.92, 0.08, 1);
    const nextChrome = clamp(1 - dismissProgress * 2.2, 0, 1);

    this.heroX.track(nextX, vel.vx);
    this.heroY.track(nextY, vel.vy);
    this.heroW.track(nextW, 0);
    this.heroH.track(nextH, 0);
    this.heroRadius.track(nextRadius, 0);
    this.backdropAlpha.track(nextBackdrop, 0);
    this.chromeAlpha.track(nextChrome, 0);

    const projY = clamp(y + projectVelocity(vel.vy, 0.996), 20, this.vpH - 20);
    this.arbitrator.setTelemetry(vel.vx, vel.vy, { x: x + clamp(projectVelocity(vel.vx, 0.996), -120, 120), y: projY });
    this._applyVisuals();
  }

  // Zoomed pan with SEAMLESS edge-push into next/previous photo!
  _applyZoomedDelta(dx, dy, vx, vy) {
    const entries = this.getEntries();
    const baseCarousel = this.targetIndex * this.pageStride;
    const bounds = this._getPanBounds(this.zoomScale.value);

    // Vertical pan (clamped with gentle rubber-band)
    const nextPanY = rubberBandClamp(this.panY.value + dy, -bounds.maxY, bounds.maxY, this.stageRect.h * 0.45, 0.4);
    this.panY.track(nextPanY, vy);

    // Horizontal pan <-> seamless carousel overflow
    const curCarouselOff = this.carouselX.value - baseCarousel;

    if (Math.abs(curCarouselOff) > 0.5) {
      // Currently pushing into adjacent slide via carousel!
      const nextCarousel = this.carouselX.value - dx;
      const nextOff = nextCarousel - baseCarousel;
      // Did finger reverse back across baseCarousel into the zoomed image?
      if ((curCarouselOff > 0 && nextOff <= 0) || (curCarouselOff < 0 && nextOff >= 0)) {
        const leftoverDx = -nextOff; // transfers smoothly back into panX
        this.carouselX.track(baseCarousel, 0);
        this._panCarouselOverflow = false;
        this.panX.track(clamp(this.panX.value + leftoverDx, -bounds.maxX, bounds.maxX), vx);
        this.arbitrator.setState('detail-pan', 'zoomed-pan');
      } else {
        const maxC = Math.max(0, (entries.length - 1) * this.pageStride);
        this.carouselX.track(rubberBandClamp(nextCarousel, 0, maxC, this.vpW, 0.48), -vx);
        this._panCarouselOverflow = true;
        this.arbitrator.setState('detail-swipe', 'zoom-edge-push');
      }
      return;
    }

    const rawPanX = this.panX.value + dx;
    if (rawPanX < -bounds.maxX && this.targetIndex < entries.length - 1) {
      // Hit RIGHT edge of zoomed photo -> overflow pushes seamlessly to NEXT photo!
      const overflow = rawPanX - -bounds.maxX; // negative -> increases carouselX!
      this.panX.track(-bounds.maxX, 0);
      this.carouselX.track(baseCarousel - overflow, -vx);
      this._panCarouselOverflow = true;
      this.arbitrator.setState('detail-swipe', 'zoom-edge-next');
    } else if (rawPanX > bounds.maxX && this.targetIndex > 0) {
      // Hit LEFT edge of zoomed photo -> overflow pushes seamlessly to PREVIOUS photo!
      const overflow = rawPanX - bounds.maxX; // positive -> decreases carouselX!
      this.panX.track(bounds.maxX, 0);
      this.carouselX.track(baseCarousel - overflow, -vx);
      this._panCarouselOverflow = true;
      this.arbitrator.setState('detail-swipe', 'zoom-edge-prev');
    } else {
      const clampedPanX = rubberBandClamp(rawPanX, -bounds.maxX, bounds.maxX, this.stageRect.w * 0.4, 0.4);
      this.panX.track(clampedPanX, vx);
      this._panCarouselOverflow = false;
      this.arbitrator.setState('detail-pan', 'zoomed-pan');
    }
  }

  _finishZoomedPan(vx, vy) {
    const entries = this.getEntries();
    const baseCarousel = this.targetIndex * this.pageStride;
    const carouselOff = this.carouselX.value - baseCarousel;

    if (this._panCarouselOverflow || Math.abs(carouselOff) > 2) {
      const predicted = this.carouselX.value + projectVelocity(-vx, 0.996);
      let nextIdx = this.targetIndex;
      if (predicted > baseCarousel + this.pageStride * 0.24 || (carouselOff > 24 && vx < -220)) {
        nextIdx = Math.min(entries.length - 1, this.targetIndex + 1);
      } else if (predicted < baseCarousel - this.pageStride * 0.24 || (carouselOff < -24 && vx > 220)) {
        nextIdx = Math.max(0, this.targetIndex - 1);
      }
      this._panCarouselOverflow = false;
      if (nextIdx !== this.targetIndex) {
        this.goToIndex(nextIdx, -vx);
        return;
      }
      this.carouselX.animateTo(baseCarousel, -vx * 0.5);
    }

    const b = this._getPanBounds(this.zoomScale.value);
    const projX = clamp(this.panX.value + projectVelocity(vx, 0.993), -b.maxX, b.maxX);
    const projY = clamp(this.panY.value + projectVelocity(vy, 0.993), -b.maxY, b.maxY);
    this.panX.animateTo(projX, vx * 0.65);
    this.panY.animateTo(projY, vy * 0.65);
  }

  _onPointerUp(e) {
    if (!this.pointers.has(e.pointerId)) return;
    const rec = this.pointers.get(e.pointerId);
    this.pointers.delete(e.pointerId);
    this.arbitrator.trackPointerUp(e.pointerId);

    const now = performance.now();
    const vel = this.velocity.getVelocity(now);

    // If lifting 1 finger out of a 2-finger pinch -> seamlessly hand over to 1-finger pan!
    if (this._gestureMode === 'pinch') {
      if (this.pointers.size === 1) {
        const [remId, remPt] = this.pointers.entries().next().value;
        this._primaryId = remId;
        this._startX = remPt.x;
        this._startY = remPt.y;
        this._prevX = remPt.x;
        this._prevY = remPt.y;
        this.velocity.reset(remPt.x, remPt.y, now);
        if (this.zoomScale.value > 1.04) {
          this._gestureMode = 'pan';
          this.arbitrator.setState('detail-pan', 'pinch-handoff');
        } else {
          this._gestureMode = 'idle';
          this.zoomScale.animateTo(1, 0);
          this.panX.animateTo(0, 0);
          this.panY.animateTo(0, 0);
        }
        return;
      }

      // All pinch fingers lifted -> settle zoom into [1, 4] and clamp pan cleanly!
      const targetScale = clamp(this.zoomScale.value, MIN_ZOOM, MAX_ZOOM);
      if (targetScale < 1.05) {
        this.resetZoom();
      } else {
        const b = this._getPanBounds(targetScale);
        this.zoomScale.animateTo(targetScale, 0);
        this.panX.animateTo(clamp(this.panX.value, -b.maxX, b.maxX), 0);
        this.panY.animateTo(clamp(this.panY.value, -b.maxY, b.maxY), 0);
      }
      this._gestureMode = 'idle';
      this._primaryId = null;
      this.arbitrator.clearIfIdle();
      return;
    }

    if (e.pointerId !== this._primaryId) return;
    this._primaryId = null;

    if (this._gestureMode === 'pending') {
      // Check double-tap to zoom!
      const moveDist = Math.hypot(rec.x - rec.startX, rec.y - rec.startY);
      const elapsed = now - this._downTime;
      if (moveDist < 12 && elapsed < 260 && this.state === 'open') {
        const sinceLast = now - this._lastTapTime;
        const tapDist = Math.hypot(rec.x - this._lastTapX, rec.y - this._lastTapY);
        if (sinceLast <= DOUBLE_TAP_MS && tapDist <= DOUBLE_TAP_DIST) {
          this._lastTapTime = 0;
          this._handleDoubleTap(rec.x, rec.y);
        } else {
          this._lastTapTime = now;
          this._lastTapX = rec.x;
          this._lastTapY = rec.y;
        }
      }
    } else if (this._gestureMode === 'swipe') {
      this._finishCarouselSwipe(vel.vx);
    } else if (this._gestureMode === 'dismiss') {
      this._finishInteractiveDismiss(vel.vx, vel.vy, rec.y - this._catchStartY);
    } else if (this._gestureMode === 'pan') {
      this._finishZoomedPan(vel.vx, vel.vy);
    } else if (this._gestureMode === 'sheet') {
      this.bottomSheet.endExternalDrag(vel.vy);
    }

    this._gestureMode = 'idle';
    this.arbitrator.clearIfIdle();
  }

  _handleDoubleTap(tapX, tapY) {
    if (this.zoomScale.value > 1.08) {
      this.resetZoom();
      this.sound?.tick(640, 0.045);
      return;
    }
    const s = DOUBLE_TAP_ZOOM;
    const centerX = this.stageRect.x + this.stageRect.w * 0.5;
    const centerY = this.stageRect.y + this.stageRect.h * 0.5;
    const ox = tapX - centerX;
    const oy = tapY - centerY;
    const b = this._getPanBounds(s);
    const tx = clamp(-ox * (s - 1), -b.maxX, b.maxX);
    const ty = clamp(-oy * (s - 1), -b.maxY, b.maxY);

    if (this.isReducedMotion()) {
      this.zoomScale.configure(SPRING_PRESETS.REDUCED).animateTo(s);
      this.panX.configure(SPRING_PRESETS.REDUCED).animateTo(tx);
      this.panY.configure(SPRING_PRESETS.REDUCED).animateTo(ty);
    } else {
      this.zoomScale.configure(SPRING_PRESETS.ZOOM).animateTo(s);
      this.panX.configure(SPRING_PRESETS.PAN).animateTo(tx);
      this.panY.configure(SPRING_PRESETS.PAN).animateTo(ty);
    }
    this.sound?.pop(560);
    this._updateZoomBadge();
  }

  _finishCarouselSwipe(vx) {
    const entries = this.getEntries();
    const maxIdx = Math.max(0, entries.length - 1);
    const base = this._baseIndexOnDown;
    const predictedX = this.carouselX.value + projectVelocity(-vx, 0.996);

    let nextIdx = base;
    // Rapid flick left -> advance +1 from baseIndexOnDown (supports rapid double-flick 0->1->2!)
    if (vx < -220 || predictedX > (base + 0.34) * this.pageStride) {
      nextIdx = Math.min(maxIdx, base + 1);
    } else if (vx > 220 || predictedX < (base - 0.34) * this.pageStride) {
      nextIdx = Math.max(0, base - 1);
    } else {
      nextIdx = clamp(Math.round(predictedX / this.pageStride), 0, maxIdx);
    }

    this.goToIndex(nextIdx, -vx);
  }

  _finishInteractiveDismiss(vx, vy, dragDy) {
    const st = this.stageRect;
    const displacedY = this.heroY.value - st.y;
    const predictedDisplacedY = displacedY + projectVelocity(vy, 0.996);

    let shouldDismiss = false;
    if (predictedDisplacedY > 110) {
      shouldDismiss = true;
    } else if (vy > 420 && (displacedY > 10 || dragDy > 14)) {
      shouldDismiss = true;
    } else if (this._catchFromState === 'opening' && dragDy > 22 && vy > -80) {
      // Caught mid-opening and pulled downward -> cleanly reverse & close!
      shouldDismiss = true;
    } else if (this._catchFromState === 'closing' && dragDy > -16 && vy > -220) {
      shouldDismiss = true;
    }

    if (shouldDismiss) {
      this.dismiss(vx, vy);
    } else {
      this._snapBackToOpen(vx, vy);
    }
  }

  _renderCarouselSlots(forceRepaint = false) {
    const entries = this.getEntries();
    if (!entries.length) return;
    const centerIdx = clamp(Math.round(this.carouselX.value / this.pageStride), 0, entries.length - 1);
    const needed = [];
    for (let d = -2; d <= 2; d++) {
      const idx = centerIdx + d;
      if (idx >= 0 && idx < entries.length) needed.push(idx);
    }

    // Reuse already-assigned slots if still needed, freeing the rest
    const neededSet = new Set(needed);
    const assignedSet = new Set();
    const freeSlots = [];

    this.slidePool.forEach((item) => {
      const entry = entries[item.assignedIdx];
      if (neededSet.has(item.assignedIdx) && entry && item.entryId === entry.id) {
        assignedSet.add(item.assignedIdx);
      } else {
        item.assignedIdx = -1;
        item.entryId = -1;
        freeSlots.push(item);
      }
    });

    needed.forEach((idx) => {
      if (assignedSet.has(idx)) return;
      const slotItem = freeSlots.pop();
      if (!slotItem) return;
      const entry = entries[idx];
      slotItem.assignedIdx = idx;
      slotItem.entryId = entry.id;
      this.renderer.paintTarget(slotItem.canvas, entry, true);
    });

    const st = this.stageRect;
    this.slidePool.forEach((item) => {
      if (item.assignedIdx < 0) {
        item.slot.style.display = 'none';
        return;
      }
      item.slot.style.display = 'block';
      const x = item.assignedIdx * this.pageStride - this.carouselX.value;
      item.slot.style.width = `${st.w}px`;
      item.slot.style.height = `${st.h}px`;
      item.slot.style.transform = `translate3d(${x.toFixed(2)}px, ${st.y}px, 0)`;

      if (item.assignedIdx === this.targetIndex) {
        item.inner.style.transform = `translate3d(${this.panX.value.toFixed(2)}px, ${this.panY.value.toFixed(2)}px, 0) scale(${this.zoomScale.value.toFixed(4)})`;
      } else {
        item.inner.style.transform = 'translate3d(0, 0, 0) scale(1)';
      }
    });
  }

  _applyVisuals() {
    if (this.state === 'closed') {
      this.overlayEl.classList.remove('is-active');
      this.overlayEl.setAttribute('aria-hidden', 'true');
      return;
    }

    const useHero = this.state === 'opening' || this.state === 'dragging-dismiss' || this.state === 'closing';
    this.backdropEl.style.opacity = String(clamp(this.backdropAlpha.value, 0, 1));
    this.chromeEl.style.opacity = String(clamp(this.chromeAlpha.value, 0, 1));
    this.bottomSheet.setChromeAlpha(this.chromeAlpha.value);

    if (useHero) {
      this.heroEl.style.display = 'block';
      this.carouselTrackEl.style.visibility = 'hidden';
      this.heroEl.style.transform = `translate3d(${this.heroX.value.toFixed(2)}px, ${this.heroY.value.toFixed(2)}px, 0)`;
      this.heroEl.style.width = `${Math.max(1, this.heroW.value).toFixed(2)}px`;
      this.heroEl.style.height = `${Math.max(1, this.heroH.value).toFixed(2)}px`;
      this.heroEl.style.borderRadius = `${Math.max(0, this.heroRadius.value).toFixed(2)}px`;
      this.heroEl.style.opacity = String(clamp(this.heroOpacity.value, 0, 1));
    } else {
      this.heroEl.style.display = 'none';
      this.carouselTrackEl.style.visibility = 'visible';
      this._renderCarouselSlots(false);
    }
  }

  step(dt) {
    if (this.state === 'closed') return;

    let dirty = false;

    if (this.state === 'opening' || this.state === 'closing') {
      // Continuously update live closing target if grid shifted while closing to visible cell
      if (this.state === 'closing' && !this._closingOffscreen && !this.isReducedMotion()) {
        const entry = this.currentEntry;
        if (entry) {
          const liveOrigin = this.getOriginRect(entry.id, this.originSource);
          if (liveOrigin.visible) {
            this.heroX.target = liveOrigin.x;
            this.heroY.target = liveOrigin.y;
          }
        }
      }

      const springs = [
        this.heroX,
        this.heroY,
        this.heroW,
        this.heroH,
        this.heroRadius,
        this.heroOpacity,
        this.backdropAlpha,
        this.chromeAlpha,
      ];
      springs.forEach((s) => {
        if (!s.resting) {
          s.step(dt);
          dirty = true;
        }
      });

      const allResting = springs.every((s) => s.resting);
      if (allResting) {
        if (this.state === 'opening') {
          this.state = 'open';
          this.onSetHiddenGridId(null);
          this._renderCarouselSlots(true);
          dirty = true;
        } else if (this.state === 'closing') {
          this.state = 'closed';
          this.onSetHiddenGridId(null);
          this.onCloseComplete?.();
          dirty = true;
        }
      }
    } else if (this.state === 'dragging-dismiss') {
      if (!this.heroOpacity.resting) {
        this.heroOpacity.step(dt);
        dirty = true;
      }
    } else if (this.state === 'open') {
      if (!this.carouselX.resting) {
        this.carouselX.step(dt);
        dirty = true;
      }
      if (!this.zoomScale.resting) {
        this.zoomScale.step(dt);
        this._updateZoomBadge();
        dirty = true;
      }
      if (!this.panX.resting) {
        this.panX.step(dt);
        dirty = true;
      }
      if (!this.panY.resting) {
        this.panY.step(dt);
        dirty = true;
      }
    }

    if (dirty) {
      this._applyVisuals();
    }
  }

  getVisualSnapshot() {
    const isHero = this.state === 'opening' || this.state === 'dragging-dismiss' || this.state === 'closing';
    return {
      state: this.state,
      heroX: isHero ? this.heroX.value : this.stageRect.x,
      heroY: isHero ? this.heroY.value : this.stageRect.y,
      heroW: isHero ? this.heroW.value : this.stageRect.w,
      heroH: isHero ? this.heroH.value : this.stageRect.h,
      heroVx: isHero ? this.heroX.velocity : 0,
      heroVy: isHero ? this.heroY.velocity : 0,
      heroOpacity: this.heroOpacity.value,
      carouselX: this.carouselX.value,
      carouselV: this.carouselX.velocity,
      targetIndex: this.targetIndex,
      activeEntryId: this.activeEntryId,
      zoomScale: this.zoomScale.value,
      panX: this.panX.value,
      panY: this.panY.value,
      sheetY: this.bottomSheet.sheetY.value,
      sheetV: this.bottomSheet.sheetY.velocity,
      innerScrollY: this.bottomSheet.innerScrollY,
      detentIndex: this.bottomSheet.detentIndex,
    };
  }

  getActiveSprings() {
    if (this.state === 'closed') return [];
    const out = [];
    if (this.state !== 'open') {
      out.push(
        this.heroX.inspectSnapshot(),
        this.heroY.inspectSnapshot(),
        this.heroW.inspectSnapshot(),
        this.heroH.inspectSnapshot()
      );
    } else {
      out.push(this.carouselX.inspectSnapshot());
      if (this.zoomScale.value > 1.01 || !this.zoomScale.resting) {
        out.push(
          this.zoomScale.inspectSnapshot(),
          this.panX.inspectSnapshot(),
          this.panY.inspectSnapshot()
        );
      }
    }
    return out;
  }
}
