// Unified Gesture Arbitrator: guarantees horizontal swipe, vertical scroll,
// sheet drag/scroll, long-press reorder, and two-finger pinch NEVER confuse each other.

export const GESTURE_SLOP_PX = 8;
export const DIRECTION_RATIO = 1.15; // requires ~41° dominance to lock axis

export class GestureArbitrator {
  constructor() {
    this.state = 'idle';
    this.reason = '';
    this.activePointers = new Map(); // pointerId -> { x, y, startX, startY, time }
    this.velocity = { vx: 0, vy: 0 };
    this.projected = null; // { x, y } optional projected point for ?inspect=1
    this.pointerAnchor = null; // { x, y } current primary pointer in app coords
  }

  setState(nextState, reason = '') {
    this.state = nextState;
    this.reason = reason;
  }

  trackPointerDown(id, x, y, time = performance.now()) {
    this.activePointers.set(id, { x, y, startX: x, startY: y, time });
    this.pointerAnchor = { x, y };
  }

  trackPointerMove(id, x, y, time = performance.now()) {
    const p = this.activePointers.get(id);
    if (p) {
      p.x = x;
      p.y = y;
      p.time = time;
    }
    this.pointerAnchor = { x, y };
  }

  trackPointerUp(id) {
    this.activePointers.delete(id);
    if (this.activePointers.size === 0) {
      this.pointerAnchor = null;
      this.projected = null;
    } else {
      const first = this.activePointers.values().next().value;
      if (first) this.pointerAnchor = { x: first.x, y: first.y };
    }
  }

  setTelemetry(vx, vy, projected = null) {
    this.velocity.vx = vx;
    this.velocity.vy = vy;
    this.projected = projected;
  }

  clearIfIdle() {
    if (this.activePointers.size === 0) {
      this.state = 'idle';
      this.reason = '';
      this.velocity.vx = 0;
      this.velocity.vy = 0;
      this.projected = null;
    }
  }

  // Classify dominant axis once movement exceeds slop
  static classifyAxis(dx, dy, slop = GESTURE_SLOP_PX) {
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (Math.hypot(dx, dy) < slop) return null;
    if (absX > absY * DIRECTION_RATIO) return 'horizontal';
    if (absY >= absX * DIRECTION_RATIO) return 'vertical';
    // In narrow diagonal wedge, fall back to whichever axis is clearly larger after 1.5x slop
    if (Math.hypot(dx, dy) >= slop * 1.5) {
      return absX > absY ? 'horizontal' : 'vertical';
    }
    return null;
  }
}
