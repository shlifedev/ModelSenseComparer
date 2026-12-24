// 3-Detent Spring Bottom Sheet with Seamless Single-Gesture Drag <-> Inner Scroll Handoff.
// Dragging UP from Peek -> Half -> Expanded smoothly transfers remaining delta into innerScrollY
// in the exact same frame without lifting the finger; dragging DOWN past scrollTop=0 seamlessly
// pulls the sheet back down with zero jump or velocity spike.

import {
  Spring1D,
  SPRING_PRESETS,
  rubberBand,
  invRubberBand,
  projectVelocity,
  stepDeceleration,
  clamp,
} from '../physics/spring.js';
import { VelocityTracker } from '../physics/velocityTracker.js';
import { GESTURE_SLOP_PX } from '../gestures/gestureArbitrator.js';

export class DiaryBottomSheet {
  constructor({
    sheetEl,
    appEl,
    sound,
    arbitrator,
    isReducedMotion,
    onDetentChange,
    onNavigatePhoto,
  }) {
    this.sheetEl = sheetEl;
    this.appEl = appEl;
    this.sound = sound;
    this.arbitrator = arbitrator;
    this.isReducedMotion = isReducedMotion;
    this.onDetentChange = onDetentChange;
    this.onNavigatePhoto = onNavigatePhoto;

    this.handleEl = sheetEl.querySelector('.sheet-handle-area');
    this.scrollViewportEl = sheetEl.querySelector('.sheet-scroll-viewport');
    this.scrollContentEl = sheetEl.querySelector('.sheet-scroll-content');
    this.peekTitleEl = sheetEl.querySelector('.sheet-peek-title');
    this.peekSubEl = sheetEl.querySelector('.sheet-peek-sub');
    this.bodyEl = sheetEl.querySelector('.sheet-diary-body');
    this.detentBadgeEl = sheetEl.querySelector('.sheet-detent-dots');

    this.viewportH = 740;
    this.detents = [648, 360, 104]; // [PEEK (0), HALF (1), EXPANDED (2)] in Y from app top
    this.detentIndex = 0;

    this.sheetY = new Spring1D(this.detents[0], SPRING_PRESETS.SHEET, 'sheet.y');
    this.innerScrollY = 0;
    this.innerScrollVel = 0;
    this.innerOverscroll = new Spring1D(0, SPRING_PRESETS.OVERSCROLL, 'sheet.innerOver');
    this.maxInnerScroll = 0;

    // Live drag state
    this.velocity = new VelocityTracker(90);
    this._activePointerId = null;
    this._startX = 0;
    this._startY = 0;
    this._prevY = 0;
    this._dragging = false;
    this._dragPhase = 'idle'; // 'idle' | 'pending' | 'sheet-drag' | 'sheet-scroll'
    this._fromHandle = false;
    this._rawBottomOver = 0;
    this._rawTopOver = 0;
    this._rawInnerOver = 0;
    this._visible = false;
    this._wheelSnapTimer = null;

    this._bindEvents();
  }

  get peekY() { return this.detents[0]; }
  get halfY() { return this.detents[1]; }
  get expandedY() { return this.detents[2]; }

  setViewportHeight(h) {
    this.viewportH = Math.max(460, h);
    const prevDetent = this.detentIndex;
    this.detents = [
      Math.round(this.viewportH - 94),       // 0: Peek
      Math.round(this.viewportH * 0.49),     // 1: Half
      Math.round(this.viewportH * 0.17),     // 2: Expanded
    ];
    this.sheetEl.style.height = `${this.viewportH - this.expandedY + 48}px`;
    if (!this._dragging) {
      this.sheetY.setImmediate(this.detents[prevDetent]);
    }
    this._measureInner();
    this._applyVisuals();
  }

  setVisible(flag) {
    this._visible = flag;
    if (!flag) {
      this.resetToPeek(true);
    }
    this.sheetEl.style.pointerEvents = flag ? 'auto' : 'none';
  }

  setChromeAlpha(alpha) {
    this.sheetEl.style.opacity = String(clamp(alpha, 0, 1));
    // Gently slide sheet down a bit as detail dismisses
    const extraOffset = (1 - clamp(alpha, 0, 1)) * 72;
    this._dismissOffset = extraOffset;
    this._applyVisuals();
  }

  setEntry(entry, index, total) {
    if (!entry) return;
    this.peekTitleEl.textContent = entry.title;
    this.peekSubEl.textContent = `${entry.region} · ${entry.location} · ${entry.date} · ${entry.weather} ${entry.temp}`;

    const moodChips = entry.mood.map((m) => `<span class="mood-chip">#${m}</span>`).join('');
    const paragraphsHtml = entry.story.map((p) => `<p class="diary-para">${p}</p>`).join('');

    this.bodyEl.innerHTML = `
      <div class="diary-meta-grid">
        <div class="meta-pill"><span class="meta-k">장소</span><span class="meta-v">${entry.region}, ${entry.location}</span></div>
        <div class="meta-pill"><span class="meta-k">시간·날씨</span><span class="meta-v">${entry.timeOfDay} · ${entry.weather} (${entry.temp})</span></div>
        <div class="meta-pill"><span class="meta-k">좌표</span><span class="meta-v">${entry.coords}</span></div>
        <div class="meta-pill"><span class="meta-k">기록</span><span class="meta-v">${entry.cameraNote}</span></div>
      </div>
      <div class="diary-mood-row">${moodChips}</div>
      <div class="diary-story">${paragraphsHtml}</div>
      <div class="diary-field-card">
        <div class="field-card-title">현장 노트 · ${entry.region}</div>
        <p class="field-card-text">
          ${entry.date} ${entry.timeOfDay}, ${entry.location}에서 ${entry.weather} 날씨(${entry.temp}) 속에 기록한 장면이에요.
          카메라 설정은 ${entry.cameraNote}였으며, 좌표 ${entry.coords} 부근에서 빛이 가장 머무르던 순간을 남겼어요.
        </p>
        <div class="field-card-row">
          <span>계절 감각</span><strong>${entry.mood.join(' · ')}</strong>
        </div>
        <div class="field-card-row">
          <span>풍경 테마</span><strong>${entry.archetype}</strong>
        </div>
      </div>
      <div class="diary-footer-nav">
        <button type="button" class="sheet-nav-btn" data-nav="-1" ${index <= 0 ? 'disabled' : ''}>← 이전 사진</button>
        <span class="sheet-counter">${index + 1} / ${total}</span>
        <button type="button" class="sheet-nav-btn" data-nav="1" ${index >= total - 1 ? 'disabled' : ''}>다음 사진 →</button>
      </div>
    `;

    this.innerScrollY = 0;
    this.innerScrollVel = 0;
    this.innerOverscroll.setImmediate(0);
    this._measureInner();
    this._applyVisuals();
  }

  _measureInner() {
    if (!this.scrollViewportEl || !this.scrollContentEl) return;
    const headerH = this.handleEl ? this.handleEl.offsetHeight || 90 : 90;
    const availH = Math.max(160, this.viewportH - this.expandedY - headerH - 12);
    this.scrollViewportEl.style.height = `${availH}px`;
    const contentH = this.scrollContentEl.scrollHeight || 0;
    this.maxInnerScroll = Math.max(0, contentH - availH + 24);
  }

  resetToPeek(immediate = false) {
    this.detentIndex = 0;
    this.innerScrollY = 0;
    this.innerScrollVel = 0;
    this.innerOverscroll.setImmediate(0);
    if (immediate || this.isReducedMotion()) {
      this.sheetY.setImmediate(this.peekY);
    } else {
      this.sheetY.animateTo(this.peekY);
    }
    this._updateDetentDots();
    this._applyVisuals();
  }

  snapToDetent(index, releaseVy = 0) {
    const next = clamp(index, 0, 2);
    const changed = next !== this.detentIndex;
    this.detentIndex = next;
    if (next < 2) {
      this.innerScrollVel = 0;
    }
    if (this.isReducedMotion()) {
      this.sheetY.configure(SPRING_PRESETS.REDUCED).animateTo(this.detents[next], 0);
    } else {
      this.sheetY.configure(SPRING_PRESETS.SHEET).animateTo(this.detents[next], releaseVy);
    }
    if (changed) {
      this.sound?.tick(720 + next * 140, 0.04);
      this.onDetentChange?.(next);
    }
    this._updateDetentDots();
  }

  cycleDetent(delta = 1) {
    const next = (this.detentIndex + delta + 3) % 3;
    this.snapToDetent(next, 0);
  }

  // Called by DetailView when user drags upward from the photo canvas at zoom 1!
  beginExternalDrag(initialY) {
    this._dragging = true;
    this._dragPhase = 'sheet-drag';
    this._fromHandle = true;
    this._prevY = initialY;
    this._rawBottomOver = 0;
    this._rawTopOver = 0;
    this.sheetY.track(this.sheetY.value, 0);
    this.innerScrollVel = 0;
  }

  applyExternalDrag(dy, vy) {
    this._applyUnifiedVerticalDelta(dy, vy, true);
  }

  endExternalDrag(vy) {
    this._dragging = false;
    this._finishDrag(vy);
  }

  _bindEvents() {
    this.sheetEl.addEventListener('pointerdown', (e) => this._onPointerDown(e));
    window.addEventListener('pointermove', (e) => this._onPointerMove(e));
    window.addEventListener('pointerup', (e) => this._onPointerUp(e));
    window.addEventListener('pointercancel', (e) => this._onPointerUp(e));

    this.sheetEl.addEventListener('click', (e) => {
      const navBtn = e.target.closest?.('.sheet-nav-btn');
      if (navBtn && !navBtn.disabled) {
        const dir = Number(navBtn.dataset.nav);
        this.onNavigatePhoto?.(dir);
      }
    });

    // Seamless desktop wheel/trackpad scrolling on the sheet
    this.sheetEl.addEventListener(
      'wheel',
      (e) => {
        if (!this._visible) return;
        e.preventDefault();
        e.stopPropagation();
        this._measureInner();
        // Wheel deltaY > 0 means scroll DOWN -> moves sheet UP (dy < 0) or scrolls content down!
        const dy = -e.deltaY;
        this.innerScrollVel = 0;
        this._applyUnifiedVerticalDelta(dy, 0, false);

        if (this.sheetY.value > this.expandedY + 1) {
          clearTimeout(this._wheelSnapTimer);
          this._wheelSnapTimer = setTimeout(() => {
            if (this._dragging) return;
            const cur = this.sheetY.value;
            let best = 0;
            let bestDist = Infinity;
            this.detents.forEach((d, idx) => {
              const dist = Math.abs(cur - d);
              if (dist < bestDist) {
                bestDist = dist;
                best = idx;
              }
            });
            this.snapToDetent(best, 0);
          }, 140);
        }
      },
      { passive: false }
    );
  }

  _onPointerDown(e) {
    if (!this._visible) return;
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest?.('.sheet-nav-btn')) return;
    if (this._activePointerId !== null) return;

    e.stopPropagation();
    this.sound?.unlock();
    this._measureInner();

    const appRect = this.appEl.getBoundingClientRect();
    const x = e.clientX - appRect.left;
    const y = e.clientY - appRect.top;
    const now = performance.now();

    this.arbitrator.trackPointerDown(e.pointerId, x, y, now);
    this._activePointerId = e.pointerId;
    this._startX = x;
    this._startY = y;
    this._prevY = y;
    this._fromHandle = Boolean(e.target.closest?.('.sheet-grabber-hit'));
    this._fromHeader = Boolean(e.target.closest?.('.sheet-handle-area'));
    this.velocity.reset(x, y, now);

    // Immediately catch sheet spring OR inner scroll momentum at exact live value!
    this.innerScrollVel = 0;
    this.sheetY.track(this.sheetY.value, 0);
    this.innerOverscroll.track(this.innerOverscroll.value, 0);

    this._rawBottomOver = this.sheetY.value > this.peekY
      ? invRubberBand(this.sheetY.value - this.peekY, 180, 0.42)
      : 0;
    this._rawTopOver = this.sheetY.value < this.expandedY
      ? invRubberBand(this.sheetY.value - this.expandedY, 180, 0.35)
      : 0;
    this._rawInnerOver = invRubberBand(this.innerOverscroll.value, 220, 0.45);

    this._dragging = true;
    this._dragPhase = 'pending';
    this.arbitrator.setState('pending', 'sheet-touch');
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
    const dy = y - this._prevY;
    this._prevY = y;

    if (this._dragPhase === 'pending') {
      if (Math.hypot(x - this._startX, y - this._startY) < GESTURE_SLOP_PX * 0.75) {
        return;
      }
      // Enter unified vertical control immediately
      this._dragPhase = this._shouldStartInInnerScroll(dy) ? 'sheet-scroll' : 'sheet-drag';
    }

    this._applyUnifiedVerticalDelta(dy, vel.vy, this._fromHandle);

    const projected = this._dragPhase === 'sheet-drag'
      ? { x, y: clamp(this.sheetY.value + projectVelocity(vel.vy, 0.995), this.expandedY, this.peekY) }
      : null;
    this.arbitrator.setTelemetry(vel.vx, vel.vy, projected);
  }

  _shouldStartInInnerScroll(dy) {
    if (this._fromHandle) return false;
    const atExpanded = this.sheetY.value <= this.expandedY + 1;
    if (!atExpanded) return false;
    if (dy < 0) return true; // scrolling further down into content
    if (dy > 0 && this.innerScrollY > 0.5) return true; // scrolling content back toward top
    return false;
  }

  // CORE SEAMLESS BOUNDARY ALGORITHM:
  // Splits single-frame vertical delta across sheetY <-> innerScrollY with ZERO jump and ZERO dead zone!
  _applyUnifiedVerticalDelta(dy, vy, forceSheetOnly) {
    let remaining = dy;

    if (remaining < 0) {
      // === DRAGGING UP (expanding sheet -> then scrolling diary content down) ===

      // 1. Recover from bottom rubber-band below peekY first
      if (this._rawBottomOver > 0) {
        const nextRaw = this._rawBottomOver + remaining;
        if (nextRaw >= 0) {
          this._rawBottomOver = nextRaw;
          this.sheetY.track(this.peekY + rubberBand(nextRaw, 180, 0.42), vy * 0.4);
          this._setPhase('sheet-drag', 'bottom-rubber');
          this._applyVisuals();
          return;
        }
        remaining = nextRaw;
        this._rawBottomOver = 0;
        this.sheetY.track(this.peekY, vy);
      }

      // 2. Move sheet upward toward expandedY
      if (this.sheetY.value > this.expandedY + 0.01) {
        const nextY = this.sheetY.value + remaining;
        if (nextY >= this.expandedY) {
          this.sheetY.track(nextY, vy);
          this._setPhase('sheet-drag', 'expanding');
          this._applyVisuals();
          return;
        }
        // Crossed expandedY boundary in this exact frame!
        remaining = nextY - this.expandedY; // negative overflow
        this.sheetY.track(this.expandedY, 0);
        if (this.detentIndex !== 2) {
          this.detentIndex = 2;
          this._updateDetentDots();
          this.sound?.tick(960, 0.032);
        }
      }

      // 3. Remaining upward delta ALWAYS flows seamlessly into innerScrollY when diary overflows!
      if (this.maxInnerScroll > 0) {
        this._setPhase('sheet-scroll', 'inner-scroll-down');
        const nextScroll = this.innerScrollY - remaining; // -remaining > 0
        if (nextScroll <= this.maxInnerScroll) {
          this.innerScrollY = nextScroll;
          this._rawInnerOver = 0;
          this.innerOverscroll.track(0, 0);
        } else {
          const over = -(nextScroll - this.maxInnerScroll); // negative
          this.innerScrollY = this.maxInnerScroll;
          this._rawInnerOver += over;
          const visualOver = this.isReducedMotion() ? 0 : rubberBand(this._rawInnerOver, 220, 0.45);
          this.innerOverscroll.track(visualOver, vy * 0.35);
        }
      } else {
        // Gentle top rubber-band when content does not overflow
        this._rawTopOver += remaining;
        const visualTop = this.isReducedMotion() ? 0 : rubberBand(this._rawTopOver, 180, 0.35);
        this.sheetY.track(this.expandedY + visualTop, vy * 0.35);
        this._setPhase('sheet-drag', 'top-rubber');
      }
    } else if (remaining > 0) {
      // === DRAGGING DOWN (scrolling diary content back to 0 -> then collapsing sheet!) ===

      // 1. Recover from top rubber-band above expandedY first
      if (this._rawTopOver < 0) {
        const nextRaw = this._rawTopOver + remaining;
        if (nextRaw <= 0) {
          this._rawTopOver = nextRaw;
          this.sheetY.track(this.expandedY + rubberBand(nextRaw, 180, 0.35), vy * 0.35);
          this._setPhase('sheet-drag', 'top-rubber');
          this._applyVisuals();
          return;
        }
        remaining = nextRaw;
        this._rawTopOver = 0;
        this.sheetY.track(this.expandedY, vy);
      }

      // 2. Recover from bottom inner overscroll first
      if (!forceSheetOnly && this._rawInnerOver < 0) {
        const nextRaw = this._rawInnerOver + remaining;
        if (nextRaw <= 0) {
          this._rawInnerOver = nextRaw;
          this.innerOverscroll.track(rubberBand(nextRaw, 220, 0.45), vy * 0.35);
          this._setPhase('sheet-scroll', 'inner-bottom-rubber');
          this._applyVisuals();
          return;
        }
        remaining = nextRaw;
        this._rawInnerOver = 0;
        this.innerOverscroll.track(0, 0);
      }

      // 3. Scroll inner diary content back toward 0
      if (!forceSheetOnly && this.sheetY.value <= this.expandedY + 0.5 && this.innerScrollY > 0.01) {
        const nextScroll = this.innerScrollY - remaining;
        if (nextScroll >= 0) {
          this.innerScrollY = nextScroll;
          this._setPhase('sheet-scroll', 'inner-scroll-up');
          this._applyVisuals();
          return;
        }
        // Crossed innerScrollY === 0 boundary in this exact frame!
        remaining = -nextScroll; // positive downward overflow -> pulls sheet down!
        this.innerScrollY = 0;
        this.innerScrollVel = 0;
      }

      // 4. Remaining downward delta pulls the sheet itself down!
      this._setPhase('sheet-drag', 'collapsing');
      const nextY = this.sheetY.value + remaining;
      if (nextY <= this.peekY) {
        this.sheetY.track(nextY, vy);
      } else {
        const over = nextY - this.peekY;
        this._rawBottomOver += over;
        const visualBottom = this.isReducedMotion() ? 0 : rubberBand(this._rawBottomOver, 180, 0.42);
        this.sheetY.track(this.peekY + visualBottom, vy * 0.4);
      }
    }

    this._applyVisuals();
  }

  _setPhase(phase, reason) {
    this._dragPhase = phase;
    this.arbitrator.setState(phase, reason);
  }

  _onPointerUp(e) {
    if (e.pointerId !== this._activePointerId) return;
    this._activePointerId = null;
    this._dragging = false;

    const now = performance.now();
    const vel = this.velocity.getVelocity(now);
    this.arbitrator.trackPointerUp(e.pointerId);

    if (this._dragPhase === 'pending') {
      // Quick tap on sheet header cycles Peek -> Half -> Expanded -> Peek
      if (this._fromHeader) {
        this.cycleDetent(1);
      }
    } else {
      this._finishDrag(vel.vy);
    }

    this._dragPhase = 'idle';
    this.arbitrator.clearIfIdle();
  }

  _finishDrag(vy) {
    this._rawBottomOver = 0;
    this._rawTopOver = 0;
    this._rawInnerOver = 0;

    if (this._dragPhase === 'sheet-scroll' && this.sheetY.value <= this.expandedY + 1) {
      this.sheetY.animateTo(this.expandedY, 0);
      if (Math.abs(this.innerOverscroll.value) > 0.5) {
        this.innerOverscroll.animateTo(0, vy * 0.3);
        this.innerScrollVel = 0;
      } else {
        this.innerScrollVel = this.isReducedMotion() ? 0 : clamp(-vy, -4200, 4200);
        this._skipNextMomentumFrame = true;
      }
      return;
    }

    // Sheet-drag release: predict landing detent via release velocity projection!
    const curY = this.sheetY.value;
    const projectedY = curY + projectVelocity(vy, 0.995);

    let bestIdx = 0;
    let bestDist = Infinity;
    this.detents.forEach((d, idx) => {
      const dist = Math.abs(projectedY - d);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    });

    // Respect decisive fast flicks even over short distance
    if (vy < -520 && bestIdx <= this.detentIndex && this.detentIndex < 2) {
      bestIdx = this.detentIndex + 1;
    } else if (vy > 520 && bestIdx >= this.detentIndex && this.detentIndex > 0) {
      bestIdx = this.detentIndex - 1;
    }

    this.snapToDetent(bestIdx, vy);
  }

  scrollInnerBy(delta) {
    this._measureInner();
    if (this.detentIndex < 2 && delta > 0) {
      this.snapToDetent(2, 0);
    }
    this.innerScrollY = clamp(this.innerScrollY + delta, 0, this.maxInnerScroll);
    this._applyVisuals();
  }

  _updateDetentDots() {
    if (!this.detentBadgeEl) return;
    const dots = this.detentBadgeEl.querySelectorAll('.detent-dot');
    // Top dot = Expanded (2), Middle dot = Half (1), Bottom dot = Peek (0)
    dots.forEach((d, idx) => {
      d.classList.toggle('is-active', idx === 2 - this.detentIndex);
    });
  }

  _applyVisuals() {
    const dismissOff = this._dismissOffset || 0;
    const y = this.sheetY.value + dismissOff;
    this.sheetEl.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;

    const contentY = -this.innerScrollY + this.innerOverscroll.value;
    this.scrollContentEl.style.transform = `translate3d(0, ${contentY.toFixed(2)}px, 0)`;

    // Progress from peek (0) to expanded (1) subtly rounds top corners & intensifies backdrop blur
    const span = Math.max(1, this.peekY - this.expandedY);
    const openRatio = clamp((this.peekY - this.sheetY.value) / span, 0, 1);
    this.sheetEl.style.setProperty('--sheet-open', openRatio.toFixed(3));
  }

  step(dt) {
    let dirty = false;

    if (!this.sheetY.resting) {
      this.sheetY.step(dt);
      dirty = true;
    }

    if (!this._dragging && Math.abs(this.innerScrollVel) > 1) {
      if (this._skipNextMomentumFrame) {
        this._skipNextMomentumFrame = false;
      } else {
        const next = stepDeceleration(this.innerScrollY, this.innerScrollVel, dt, 0.998);
        if (next.value < 0) {
          this.innerScrollY = 0;
          const bounceVel = -next.velocity * 0.18;
          this.innerScrollVel = 0;
          if (!this.isReducedMotion() && Math.abs(bounceVel) > 18) {
            this.innerOverscroll.animateTo(0, clamp(bounceVel, -900, 900));
          }
        } else if (next.value > this.maxInnerScroll) {
          this.innerScrollY = this.maxInnerScroll;
          const bounceVel = -next.velocity * 0.18;
          this.innerScrollVel = 0;
          if (!this.isReducedMotion() && Math.abs(bounceVel) > 18) {
            this.innerOverscroll.animateTo(0, clamp(bounceVel, -900, 900));
          }
        } else {
          this.innerScrollY = next.value;
          this.innerScrollVel = next.velocity;
        }
        dirty = true;
      }
    }

    if (!this.innerOverscroll.resting) {
      this.innerOverscroll.step(dt);
      dirty = true;
    }

    if (dirty) this._applyVisuals();
  }

  getActiveSprings() {
    const out = [];
    if (this._visible) {
      out.push(this.sheetY.inspectSnapshot());
      if (!this.innerOverscroll.resting || Math.abs(this.innerOverscroll.value) > 0.5) {
        out.push(this.innerOverscroll.inspectSnapshot());
      }
    }
    return out;
  }
}
