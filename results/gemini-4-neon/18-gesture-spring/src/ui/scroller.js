// Custom physics-driven vertical scroller with momentum deceleration,
// iOS rubber-band overscroll, interruptible pull-to-refresh, wheel/trackpad support,
// and edge auto-scroll for drag-to-reorder.

import {
  Spring1D,
  SPRING_PRESETS,
  rubberBand,
  invRubberBand,
  stepDeceleration,
  clamp,
} from '../physics/spring.js';

export const PULL_REFRESH_THRESHOLD = 68;
export const PULL_REFRESH_HOLD = 62;

export class PhysicsScroller {
  constructor({
    viewportEl,
    contentEl,
    refreshEl,
    sound,
    arbitrator,
    onRefresh,
    isReducedMotion,
    name = 'scroll',
  }) {
    this.viewportEl = viewportEl;
    this.contentEl = contentEl;
    this.refreshEl = refreshEl;
    this.sound = sound;
    this.arbitrator = arbitrator;
    this.onRefresh = onRefresh;
    this.isReducedMotion = isReducedMotion || (() => false);
    this.name = name;

    this.scrollY = 0;
    this.velocityY = 0;
    this.contentHeight = 0;
    this.viewportHeight = 600;

    // Positive = pulled down past top (pull-to-refresh); Negative = pulled up past bottom
    this.overscroll = new Spring1D(0, SPRING_PRESETS.OVERSCROLL, `${name}.overscroll`);

    // Raw finger pull accumulator (converted via invRubberBand on catch so zero jump!)
    this._dragging = false;
    this._rawOverscroll = 0;

    // Pull-to-refresh state
    this.refreshState = 'idle'; // 'idle' | 'pulling' | 'armed' | 'refreshing'
    this._refreshTimer = null;

    // Edge auto-scroll velocity (px/s) used during grid drag-to-reorder
    this.autoScrollVel = 0;

    // Listeners notified on scroll position change
    this.onScrollListeners = [];
    this._wheelReleaseTimer = null;
  }

  get maxScroll() {
    return Math.max(0, this.contentHeight - this.viewportHeight);
  }

  get visualOverscroll() {
    return this.overscroll.value;
  }

  setMetrics(viewportHeight, contentHeight) {
    this.viewportHeight = Math.max(100, viewportHeight);
    this.contentHeight = Math.max(0, contentHeight);
    if (!this._dragging && this.scrollY > this.maxScroll) {
      this.scrollY = this.maxScroll;
    }
    this._applyTransform();
  }

  onScroll(fn) {
    this.onScrollListeners.push(fn);
  }

  // Called when finger locks vertical scroll or catches moving momentum/overscroll
  beginDrag() {
    this._dragging = true;
    this.velocityY = 0;
    const dim = Math.max(240, this.viewportHeight * 0.85);
    // Exact inverse rubber-band so catching a rebounding overscroll has ZERO jump!
    this._rawOverscroll = invRubberBand(this.overscroll.value, dim, 0.52);
    this.overscroll.track(this.overscroll.value, 0);
  }

  // Apply incremental vertical drag delta (dy > 0 means finger moves DOWN -> scrollY decreases / pull down)
  dragBy(dy, instVy = 0) {
    if (!this._dragging) this.beginDrag();
    const dim = Math.max(240, this.viewportHeight * 0.85);
    let remaining = dy;

    // 1. If currently in top overscroll (pulling down)
    if (this._rawOverscroll > 0 || (this.scrollY <= 0 && remaining > 0)) {
      const nextRaw = this._rawOverscroll + remaining;
      if (nextRaw >= 0) {
        this._rawOverscroll = nextRaw;
        const visual = this.isReducedMotion()
          ? Math.min(PULL_REFRESH_HOLD + 16, nextRaw * 0.45)
          : rubberBand(nextRaw, dim, 0.52);
        this.overscroll.track(visual, instVy * 0.5);
        this.scrollY = 0;
        this._updateRefreshPullState(visual);
        this._notifyAndApply();
        return;
      } else {
        // Crossed cleanly back to scrollY >= 0 in the same frame!
        remaining = nextRaw; // negative -> scrolls down
        this._rawOverscroll = 0;
        this.overscroll.track(0, 0);
        this._updateRefreshPullState(0);
      }
    }

    // 2. If currently in bottom overscroll
    if (this._rawOverscroll < 0 || (this.scrollY >= this.maxScroll && remaining < 0)) {
      const nextRaw = this._rawOverscroll + remaining;
      if (nextRaw <= 0) {
        this._rawOverscroll = nextRaw;
        const visual = this.isReducedMotion() ? 0 : rubberBand(nextRaw, dim, 0.48);
        this.overscroll.track(visual, instVy * 0.5);
        this.scrollY = this.maxScroll;
        this._notifyAndApply();
        return;
      } else {
        remaining = nextRaw;
        this._rawOverscroll = 0;
        this.overscroll.track(0, 0);
      }
    }

    // 3. Normal scroll inside [0, maxScroll]
    const nextScroll = this.scrollY - remaining;
    if (nextScroll < 0) {
      const over = -nextScroll;
      this.scrollY = 0;
      this._rawOverscroll = over;
      const visual = this.isReducedMotion()
        ? Math.min(PULL_REFRESH_HOLD + 16, over * 0.45)
        : rubberBand(over, dim, 0.52);
      this.overscroll.track(visual, instVy * 0.5);
      this._updateRefreshPullState(visual);
    } else if (nextScroll > this.maxScroll) {
      const over = -(nextScroll - this.maxScroll);
      this.scrollY = this.maxScroll;
      this._rawOverscroll = over;
      const visual = this.isReducedMotion() ? 0 : rubberBand(over, dim, 0.48);
      this.overscroll.track(visual, instVy * 0.5);
    } else {
      this.scrollY = nextScroll;
      this.overscroll.track(0, 0);
      this._rawOverscroll = 0;
    }

    this._notifyAndApply();
  }

  endDrag(vy) {
    if (!this._dragging) return;
    this._dragging = false;
    this._rawOverscroll = 0;

    if (this.overscroll.value > 0.5) {
      if (this.overscroll.value >= PULL_REFRESH_THRESHOLD && this.refreshState !== 'refreshing') {
        this.triggerRefresh(vy * 0.35);
      } else if (this.refreshState === 'refreshing') {
        this.overscroll.animateTo(PULL_REFRESH_HOLD, vy * 0.35);
      } else {
        this.refreshState = 'idle';
        this.overscroll.animateTo(0, vy * 0.35);
      }
      this.velocityY = 0;
    } else if (this.overscroll.value < -0.5) {
      this.overscroll.animateTo(0, vy * 0.35);
      this.velocityY = 0;
    } else {
      // Launch momentum scroll (finger moving UP = vy < 0 => scrollY increases => +(-vy))
      this.velocityY = this.isReducedMotion() ? 0 : clamp(-vy, -4800, 4800);
      this._skipNextMomentumFrame = true;
    }
    this._updateRefreshVisual();
  }

  // Programmatic or gesture-triggered refresh
  triggerRefresh(initialVel = 0) {
    if (this.refreshState === 'refreshing') return;
    this.refreshState = 'refreshing';
    this.scrollY = 0;
    this.velocityY = 0;
    this.overscroll.animateTo(PULL_REFRESH_HOLD, initialVel);
    this._updateRefreshVisual();

    if (this._refreshTimer) clearTimeout(this._refreshTimer);
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      this.refreshState = 'idle';
      if (!this._dragging) {
        this.overscroll.animateTo(0, 0);
      }
      this.sound?.refreshComplete();
      this._updateRefreshVisual();
    };

    try {
      if (this.onRefresh) this.onRefresh();
    } catch {}
    this._refreshTimer = setTimeout(finish, 760);
  }

  // Handle mouse wheel & MacBook trackpad scrolling smoothly
  handleWheel(deltaY) {
    this.velocityY = 0;
    // Note: wheel deltaY > 0 means scroll DOWN (scrollY increases), opposite of finger dy!
    const nextScroll = this.scrollY + deltaY;
    if (nextScroll < 0 && deltaY < 0) {
      this.scrollY = 0;
      const pull = Math.min(180, this._rawOverscroll + Math.abs(deltaY) * 0.65);
      this._rawOverscroll = pull;
      const dim = Math.max(240, this.viewportHeight * 0.85);
      const visual = this.isReducedMotion()
        ? Math.min(PULL_REFRESH_HOLD + 12, pull * 0.45)
        : rubberBand(pull, dim, 0.52);
      this.overscroll.track(visual, 0);
      this._updateRefreshPullState(visual);
      if (this._wheelReleaseTimer) clearTimeout(this._wheelReleaseTimer);
      this._wheelReleaseTimer = setTimeout(() => {
        this._rawOverscroll = 0;
        if (this.overscroll.value >= PULL_REFRESH_THRESHOLD && this.refreshState !== 'refreshing') {
          this.triggerRefresh(0);
        } else if (this.refreshState !== 'refreshing') {
          this.refreshState = 'idle';
          this.overscroll.animateTo(0, 0);
          this._updateRefreshVisual();
        }
      }, 130);
    } else {
      this._rawOverscroll = 0;
      if (this.refreshState !== 'refreshing' && this.overscroll.value > 0) {
        this.overscroll.animateTo(0, 0);
      }
      this.scrollY = clamp(nextScroll, 0, this.maxScroll);
    }
    this._notifyAndApply();
  }

  scrollTo(y) {
    this.velocityY = 0;
    this.scrollY = clamp(y, 0, this.maxScroll);
    this._notifyAndApply();
  }

  scrollBy(delta) {
    this.scrollTo(this.scrollY + delta);
  }

  ensureRangeVisible(top, bottom, padding = 16) {
    if (top - padding < this.scrollY) {
      this.scrollTo(top - padding);
    } else if (bottom + padding > this.scrollY + this.viewportHeight) {
      this.scrollTo(bottom + padding - this.viewportHeight);
    }
  }

  setAutoScrollVelocity(vel) {
    this.autoScrollVel = vel;
  }

  stopMomentum() {
    this.velocityY = 0;
    this.autoScrollVel = 0;
  }

  _updateRefreshPullState(visualPull) {
    if (this.refreshState === 'refreshing') return;
    if (visualPull >= PULL_REFRESH_THRESHOLD) {
      if (this.refreshState !== 'armed') {
        this.refreshState = 'armed';
        this.sound?.tick(980, 0.05);
      }
    } else if (visualPull > 2) {
      this.refreshState = 'pulling';
    } else {
      this.refreshState = 'idle';
    }
    this._updateRefreshVisual();
  }

  _updateRefreshVisual() {
    if (!this.refreshEl) return;
    const pull = Math.max(0, this.overscroll.value);
    const progress = clamp(pull / PULL_REFRESH_THRESHOLD, 0, 1.3);
    this.refreshEl.style.opacity = pull > 2 ? String(clamp(progress * 1.2, 0, 1)) : '0';
    this.refreshEl.style.transform = `translate3d(0, ${Math.min(pull, 86) - 44}px, 0)`;
    this.refreshEl.dataset.state = this.refreshState;

    const spinner = this.refreshEl.querySelector('.ptr-spinner');
    if (spinner) {
      if (this.refreshState === 'refreshing') {
        spinner.classList.add('spinning');
      } else {
        spinner.classList.remove('spinning');
        spinner.style.transform = `rotate(${Math.round(progress * 260)}deg) scale(${(0.75 + Math.min(progress, 1) * 0.28).toFixed(3)})`;
      }
    }
    const label = this.refreshEl.querySelector('.ptr-label');
    if (label) {
      if (this.refreshState === 'refreshing') label.textContent = '여행 기록 새로고침 중…';
      else if (this.refreshState === 'armed') label.textContent = '놓으면 새로고침';
      else label.textContent = '당겨서 새로고침';
    }
  }

  step(dt) {
    let changed = false;

    // 1. Edge auto-scroll (during drag-to-reorder)
    if (Math.abs(this.autoScrollVel) > 1) {
      const prev = this.scrollY;
      this.scrollY = clamp(this.scrollY + this.autoScrollVel * dt, 0, this.maxScroll);
      if (Math.abs(this.scrollY - prev) > 0.01) changed = true;
    }

    // 2. Free momentum deceleration
    if (!this._dragging && Math.abs(this.velocityY) > 1) {
      if (this._skipNextMomentumFrame) {
        this._skipNextMomentumFrame = false;
      } else {
        const next = stepDeceleration(this.scrollY, this.velocityY, dt, 0.9982);
        if (next.value < 0) {
          this.scrollY = 0;
          const impactVel = -next.velocity * 0.22; // positive -> downward overscroll
          this.velocityY = 0;
          if (!this.isReducedMotion() && Math.abs(impactVel) > 20) {
            this.overscroll.animateTo(0, clamp(impactVel, -1200, 1200));
          }
        } else if (next.value > this.maxScroll) {
          this.scrollY = this.maxScroll;
          const impactVel = -next.velocity * 0.22; // negative -> upward overscroll
          this.velocityY = 0;
          if (!this.isReducedMotion() && Math.abs(impactVel) > 20) {
            this.overscroll.animateTo(0, clamp(impactVel, -1200, 1200));
          }
        } else {
          this.scrollY = next.value;
          this.velocityY = next.velocity;
        }
        changed = true;
      }
    }

    // 3. Overscroll / Pull-to-refresh spring
    if (!this.overscroll.resting) {
      this.overscroll.step(dt);
      this._updateRefreshVisual();
      changed = true;
    }

    if (changed) {
      this._notifyAndApply();
    }
    return changed;
  }

  _notifyAndApply() {
    this._applyTransform();
    for (let i = 0; i < this.onScrollListeners.length; i++) {
      this.onScrollListeners[i](this.scrollY, this.overscroll.value);
    }
  }

  _applyTransform() {
    const y = -this.scrollY + this.overscroll.value;
    this.contentEl.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
  }

  getActiveSprings() {
    const out = [];
    if (!this.overscroll.resting || Math.abs(this.overscroll.value) > 0.2) {
      out.push(this.overscroll.inspectSnapshot());
    }
    return out;
  }
}
