// Exact analytical damped harmonic oscillator & native touch physics utilities.
// Zero external dependencies; completely interruptible at any frame.

export const SPRING_PRESETS = Object.freeze({
  HERO:       { stiffness: 340, damping: 32, mass: 1, precision: 0.45, velPrecision: 3.5 },
  CAROUSEL:   { stiffness: 300, damping: 31, mass: 1, precision: 0.25, velPrecision: 1.5 },
  ZOOM:       { stiffness: 380, damping: 36, mass: 1, precision: 0.001, velPrecision: 0.01 },
  PAN:        { stiffness: 340, damping: 34, mass: 1, precision: 0.25, velPrecision: 1.5 },
  SHEET:      { stiffness: 320, damping: 30, mass: 1, precision: 0.25, velPrecision: 1.5 },
  REORDER:    { stiffness: 420, damping: 34, mass: 1, precision: 0.25, velPrecision: 1.5 },
  DROP:       { stiffness: 360, damping: 31, mass: 1, precision: 0.25, velPrecision: 1.5 },
  SWIPE:      { stiffness: 340, damping: 33, mass: 1, precision: 0.25, velPrecision: 1.5 },
  COLLAPSE:   { stiffness: 280, damping: 30, mass: 1, precision: 0.25, velPrecision: 1.5 },
  OVERSCROLL: { stiffness: 240, damping: 28, mass: 1, precision: 0.25, velPrecision: 1.5 },
  ALPHA:      { stiffness: 340, damping: 36, mass: 1, precision: 0.002, velPrecision: 0.01 },
  REDUCED:    { stiffness: 620, damping: 52, mass: 1, precision: 0.003, velPrecision: 0.02 },
});

export class Spring1D {
  constructor(initialValue = 0, preset = SPRING_PRESETS.HERO, name = '') {
    this.name = name;
    this.value = initialValue;
    this.target = initialValue;
    this.velocity = 0;
    this.stiffness = preset.stiffness;
    this.damping = preset.damping;
    this.mass = preset.mass ?? 1;
    this.precision = preset.precision ?? 0.2;
    this.velPrecision = preset.velPrecision ?? 1.2;
    this.resting = true;
  }

  configure(preset) {
    this.stiffness = preset.stiffness;
    this.damping = preset.damping;
    this.mass = preset.mass ?? 1;
    if (preset.precision !== undefined) this.precision = preset.precision;
    if (preset.velPrecision !== undefined) this.velPrecision = preset.velPrecision;
    return this;
  }

  get dampingRatio() {
    return this.damping / (2 * Math.sqrt(this.stiffness * this.mass));
  }

  // Snap immediately (used only for initial placement or when tracking a finger 1:1)
  setImmediate(val, vel = 0) {
    this.value = val;
    this.target = val;
    this.velocity = vel;
    this.resting = vel === 0;
    return this;
  }

  // Track finger live without fighting the spring; records instantaneous velocity for handoff
  track(val, vel = 0) {
    this.value = val;
    this.target = val;
    this.velocity = vel;
    this.resting = true;
    return this;
  }

  // Launch spring toward target, keeping current live value and velocity (or applying release velocity)
  animateTo(target, releaseVelocity = null) {
    this.target = target;
    if (releaseVelocity !== null && Number.isFinite(releaseVelocity)) {
      this.velocity = releaseVelocity;
    }
    if (
      Math.abs(this.value - this.target) <= this.precision &&
      Math.abs(this.velocity) <= this.velPrecision
    ) {
      this.value = this.target;
      this.velocity = 0;
      this.resting = true;
    } else {
      this.resting = false;
    }
    return this;
  }

  // Exact analytical integration over dt (seconds)
  step(dt) {
    if (this.resting || dt <= 0) return false;
    const clampedDt = Math.min(dt, 0.064);

    const k = this.stiffness;
    const c = this.damping;
    const m = this.mass;
    const x0 = this.value - this.target;
    const v0 = this.velocity;

    const w0 = Math.sqrt(k / m);
    const zeta = c / (2 * Math.sqrt(k * m));

    let x;
    let v;

    if (zeta < 1 - 1e-6) {
      const wd = w0 * Math.sqrt(1 - zeta * zeta);
      const A = x0;
      const B = (zeta * w0 * x0 + v0) / wd;
      const decay = Math.exp(-zeta * w0 * clampedDt);
      const cos = Math.cos(wd * clampedDt);
      const sin = Math.sin(wd * clampedDt);
      x = decay * (A * cos + B * sin);
      v = decay * ((B * wd - A * zeta * w0) * cos - (A * wd + B * zeta * w0) * sin);
    } else if (zeta > 1 + 1e-6) {
      const sq = Math.sqrt(zeta * zeta - 1);
      const r1 = -w0 * (zeta - sq);
      const r2 = -w0 * (zeta + sq);
      const c2 = (r1 * x0 - v0) / (r1 - r2);
      const c1 = x0 - c2;
      const e1 = Math.exp(r1 * clampedDt);
      const e2 = Math.exp(r2 * clampedDt);
      x = c1 * e1 + c2 * e2;
      v = c1 * r1 * e1 + c2 * r2 * e2;
    } else {
      const A = x0;
      const B = v0 + w0 * x0;
      const decay = Math.exp(-w0 * clampedDt);
      x = decay * (A + B * clampedDt);
      v = decay * (B - w0 * (A + B * clampedDt));
    }

    this.value = this.target + x;
    this.velocity = v;

    if (Math.abs(x) <= this.precision && Math.abs(v) <= this.velPrecision) {
      this.value = this.target;
      this.velocity = 0;
      this.resting = true;
    }
    return true;
  }

  inspectSnapshot() {
    return {
      name: this.name,
      value: this.value,
      target: this.target,
      velocity: this.velocity,
      stiffness: this.stiffness,
      damping: this.damping,
      zeta: this.dampingRatio,
      resting: this.resting,
    };
  }
}

export class Spring2D {
  constructor(x = 0, y = 0, preset = SPRING_PRESETS.HERO, name = '') {
    this.x = new Spring1D(x, preset, name ? `${name}.x` : 'x');
    this.y = new Spring1D(y, preset, name ? `${name}.y` : 'y');
  }

  get resting() {
    return this.x.resting && this.y.resting;
  }

  setImmediate(x, y, vx = 0, vy = 0) {
    this.x.setImmediate(x, vx);
    this.y.setImmediate(y, vy);
  }

  track(x, y, vx = 0, vy = 0) {
    this.x.track(x, vx);
    this.y.track(y, vy);
  }

  animateTo(tx, ty, vx = null, vy = null) {
    this.x.animateTo(tx, vx);
    this.y.animateTo(ty, vy);
  }

  step(dt) {
    const a = this.x.step(dt);
    const b = this.y.step(dt);
    return a || b;
  }
}

// iOS-style asymptotic rubber-band resistance: f(d) = (d * dim * c) / (dim + c * |d|)
export function rubberBand(offset, dimension = 420, coeff = 0.55) {
  if (offset === 0) return 0;
  const sign = offset < 0 ? -1 : 1;
  const abs = Math.abs(offset);
  const res = (abs * dimension * coeff) / (dimension + coeff * abs);
  return sign * res;
}

// Exact inverse of rubberBand so catching an overscrolled element mid-rebound has ZERO jump!
export function invRubberBand(visualOffset, dimension = 420, coeff = 0.55) {
  if (visualOffset === 0) return 0;
  const sign = visualOffset < 0 ? -1 : 1;
  const abs = Math.abs(visualOffset);
  const maxVisual = dimension * 0.96;
  const clamped = Math.min(abs, maxVisual);
  const raw = (clamped * dimension) / (coeff * (dimension - clamped));
  return sign * raw;
}

// Clamp value with soft rubber-band overflow outside [min, max]
export function rubberBandClamp(val, min, max, dimension = 420, coeff = 0.55) {
  if (val < min) return min + rubberBand(val - min, dimension, coeff);
  if (val > max) return max + rubberBand(val - max, dimension, coeff);
  return val;
}

// Release velocity projection (exponential deceleration integral, iOS UIScrollView style)
// velocity in px/s, decelerationRate per millisecond (typical: 0.995 snappy, 0.998 standard scroll)
export function projectVelocity(velocity, decelerationRate = 0.996) {
  if (!Number.isFinite(velocity) || Math.abs(velocity) < 1) return 0;
  return (velocity / 1000) * decelerationRate / (1 - decelerationRate);
}

// Step exponential friction momentum for free scrolling
export function stepDeceleration(value, velocity, dt, decelerationRate = 0.9982) {
  const dtMs = Math.min(dt, 0.064) * 1000;
  const decay = Math.pow(decelerationRate, dtMs);
  const k = Math.log(decelerationRate) * 1000; // negative rate per second
  const newVelocity = velocity * decay;
  const delta = (newVelocity - velocity) / k;
  return {
    value: value + delta,
    velocity: Math.abs(newVelocity) < 8 ? 0 : newVelocity,
  };
}

export function clamp(val, min, max) {
  return val < min ? min : val > max ? max : val;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
