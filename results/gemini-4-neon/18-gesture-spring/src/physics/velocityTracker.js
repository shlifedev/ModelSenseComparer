// Sliding time-window velocity estimator (robust against stale pauses and noisy micro-events)
// plus two-finger pinch geometry helper.

export class VelocityTracker {
  constructor(windowMs = 95) {
    this.windowMs = windowMs;
    this.samples = [];
    this.vx = 0;
    this.vy = 0;
  }

  reset(x, y, time = performance.now()) {
    this.samples.length = 0;
    this.samples.push({ x, y, t: time });
    this.vx = 0;
    this.vy = 0;
  }

  addSample(x, y, time = performance.now()) {
    const last = this.samples[this.samples.length - 1];
    if (last && time - last.t < 0.5) {
      last.x = x;
      last.y = y;
      last.t = time;
    } else {
      this.samples.push({ x, y, t: time });
    }
    this._prune(time);
    this._compute(time);
  }

  _prune(now) {
    const cutoff = now - this.windowMs;
    while (this.samples.length > 2 && this.samples[0].t < cutoff) {
      this.samples.shift();
    }
    if (this.samples.length > 20) {
      this.samples.splice(0, this.samples.length - 20);
    }
  }

  _compute(now) {
    const n = this.samples.length;
    if (n < 2) {
      this.vx = 0;
      this.vy = 0;
      return;
    }
    const newest = this.samples[n - 1];
    // If finger paused for > 75ms before lifting, release velocity decays toward 0
    if (now - newest.t > 75) {
      this.vx = 0;
      this.vy = 0;
      return;
    }

    // Weighted average of recent intervals (newer intervals carry stronger weight)
    let sumVx = 0;
    let sumVy = 0;
    let sumW = 0;
    for (let i = 1; i < n; i++) {
      const a = this.samples[i - 1];
      const b = this.samples[i];
      const dt = (b.t - a.t) / 1000;
      if (dt <= 0.0005) continue;
      const age = (newest.t - b.t) / this.windowMs;
      const w = Math.max(0.15, 1 - age * 0.7) * dt;
      sumVx += ((b.x - a.x) / dt) * w;
      sumVy += ((b.y - a.y) / dt) * w;
      sumW += w;
    }

    if (sumW > 0) {
      const rawVx = sumVx / sumW;
      const rawVy = sumVy / sumW;
      // Clamp absurd synthetic glitches while preserving very fast flicks (up to 6000 px/s)
      this.vx = Math.max(-6000, Math.min(6000, rawVx));
      this.vy = Math.max(-6000, Math.min(6000, rawVy));
    } else {
      this.vx = 0;
      this.vy = 0;
    }
  }

  getVelocity(now = performance.now()) {
    this._prune(now);
    this._compute(now);
    return { vx: this.vx, vy: this.vy };
  }
}

export function getPinchGeometry(p1, p2) {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  return {
    midX: (p1.x + p2.x) * 0.5,
    midY: (p1.y + p2.y) * 0.5,
    dist: Math.max(12, Math.hypot(dx, dy)),
    angle: Math.atan2(dy, dx),
  };
}
