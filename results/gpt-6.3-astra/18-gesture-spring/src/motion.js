const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)),
  mix = (a, b, t) => a + (b - a) * t;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const active = new Set();
const project = (x, v, horizon = 0.175) => x + v * horizon;
// Work in uncompressed coordinates during a drag. Inverting at hand-off
// keeps the first pixel continuous even when a bounce is interrupted.
function elastic(x, lo, hi, length = 150, inverse = false) {
  let edge = clamp(x, lo, hi),
    d = x - edge;
  if (!d) return x;
  return edge + d / (inverse ? Math.max(0.04, 1 - Math.abs(d) / length) : 1 + Math.abs(d) / length);
}
class Spring {
  constructor(x = 0, k = 310, c = 32, precision = 0.08) {
    this.k = k;
    this.c = c;
    this.eps = precision;
    this.set(x);
  }
  set(x, v = 0) {
    active.delete(this);
    this.carry = null;
    this.x = this.goal = x;
    this.v = v;
    this.held = false;
    return this;
  }
  grab() {
    if (this.held) return this.x;
    // An interrupted flight has a short residual x = v0*t*exp(-t/tau).
    // Its slope starts at the incoming velocity and decays under the finger.
    if (active.has(this) && Math.abs(this.v) > this.eps * 8)
      this.carry = { speed: this.v, t: 0, x: 0, v: this.v };
    else active.delete(this);
    this.held = true;
    return this.x;
  }
  drag(x, v) {
    this.grab();
    this.x = x + (this.carry?.x || 0);
    this.v = v + (this.carry?.v || 0);
  }
  to(goal, v = this.v) {
    this.held = false;
    this.carry = null;
    this.goal = goal;
    this.v = v;
    active.add(this);
  }
  step(dt) {
    if (this.held) {
      const a = this.carry;
      if (!a) {
        active.delete(this);
        return;
      }
      this.x -= a.x;
      this.v -= a.v;
      a.t += dt;
      const u = a.t / 0.034;
      a.x = a.speed * a.t * Math.exp(-u);
      a.v = a.speed * (1 - u) * Math.exp(-u);
      this.x += a.x;
      this.v += a.v;
      if (u > 12) {
        active.delete(this);
        this.carry = null;
      }
      return;
    }
    // Only opacity interpolates programmatic reduced-motion transitions.
    if (reduced.matches && this !== opening) {
      this.set(this.goal);
      return;
    }
    const n = Math.max(1, Math.ceil(dt * 240)),
      h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += ((this.goal - this.x) * this.k - this.v * this.c) * h;
      this.x += this.v * h;
    }
    if (Math.abs(this.goal - this.x) < this.eps && Math.abs(this.v) < this.eps * 14) this.set(this.goal);
  }
}
class Sample {
  constructor(x, y, t) {
    this.x = x;
    this.y = y;
    this.t = t;
    this.vx = 0;
    this.vy = 0;
  }
  move(x, y, t) {
    let dt = Math.max(4, t - this.t),
      alpha = 1 - Math.exp(-dt / 34);
    this.vx = mix(this.vx, clamp((1000 * (x - this.x)) / dt, -4500, 4500), alpha);
    this.vy = mix(this.vy, clamp((1000 * (y - this.y)) / dt, -4500, 4500), alpha);
    this.x = x;
    this.y = y;
    this.t = t;
  }
}
