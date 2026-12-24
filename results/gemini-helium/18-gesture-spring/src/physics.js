(function (root) {
  'use strict';

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  /**
   * Apple UIScrollView-style rubber-band resistance.
   * d: reference dimension (px), c: resistance constant (default 0.55).
   */
  function rubberBand(offset, dimension, c) {
    if (c === undefined) c = 0.55;
    if (offset === 0 || dimension <= 0) return 0;
    var sign = offset < 0 ? -1 : 1;
    var abs = Math.abs(offset);
    return sign * (1 - 1 / ((abs * c) / dimension + 1)) * dimension;
  }

  /**
   * Inverse rubber band (clamped below dimension to avoid asymptote).
   * Used when catching a spring mid-overscroll so dragging resumes at exact position.
   */
  function unrubberBand(bandOffset, dimension, c) {
    if (c === undefined) c = 0.55;
    if (bandOffset === 0 || dimension <= 0) return 0;
    var sign = bandOffset < 0 ? -1 : 1;
    var abs = Math.min(Math.abs(bandOffset), dimension * 0.96);
    return (sign * (abs / (dimension - abs)) * dimension) / c;
  }

  /**
   * Apply rubber-band resistance strictly outside [min, max].
   */
  function rubberBandClamp(val, min, max, dimension, c) {
    if (val < min) return min + rubberBand(val - min, dimension, c);
    if (val > max) return max + rubberBand(val - max, dimension, c);
    return val;
  }

  /**
   * WWDC "Designing Fluid Interfaces" momentum projection.
   * v in px/s, decelerationRate per ms (0.998 for smooth scroll, 0.990-0.993 for snaps).
   */
  function projectMomentum(velocity, decelerationRate) {
    if (decelerationRate === undefined) decelerationRate = 0.998;
    return (velocity / 1000) * decelerationRate / (1 - decelerationRate);
  }

  /**
   * Preset spring configs: mass = 1, stiffness k, damping c.
   * zeta = c / (2 * sqrt(k * m))
   */
  var PRESETS = {
    heroOpen:   { k: 340, c: 34.0, m: 1, precision: 0.25, vPrecision: 4 },   // zeta ≈ 0.922, grounded fast open
    heroClose:  { k: 420, c: 36.2, m: 1, precision: 0.25, vPrecision: 4 },   // zeta ≈ 0.883, snappy tile return
    heroScale:  { k: 360, c: 35.0, m: 1, precision: 0.001, vPrecision: 0.02 },
    heroUnit:   { k: 360, c: 36.0, m: 1, precision: 0.001, vPrecision: 0.02 },
    pager:      { k: 310, c: 33.4, m: 1, precision: 0.35, vPrecision: 6 },   // zeta ≈ 0.948, crisp silk slide
    zoom:       { k: 380, c: 38.0, m: 1, precision: 0.001, vPrecision: 0.02 }, // zeta ≈ 0.975, crisp focal zoom
    zoomPan:    { k: 360, c: 36.2, m: 1, precision: 0.25, vPrecision: 4 },
    sheet:      { k: 290, c: 30.8, m: 1, precision: 0.35, vPrecision: 5 },   // zeta ≈ 0.904, tactile detent stop
    sheetScroll:{ k: 340, c: 37.0, m: 1, precision: 0.35, vPrecision: 5 },   // zeta ≈ 1.003, critically damped bounce
    reorder:    { k: 420, c: 34.2, m: 1, precision: 0.25, vPrecision: 4 },   // zeta ≈ 0.834, subtle playful drop
    slotShift:  { k: 340, c: 33.2, m: 1, precision: 0.25, vPrecision: 4 },   // zeta ≈ 0.900, waving neighbors
    swipe:      { k: 360, c: 35.0, m: 1, precision: 0.25, vPrecision: 4 },   // zeta ≈ 0.922, clean row reveal
    collapse:   { k: 320, c: 36.0, m: 1, precision: 0.25, vPrecision: 4 },   // zeta ≈ 1.006, zero height bounce
    ptr:        { k: 260, c: 29.0, m: 1, precision: 0.25, vPrecision: 4 },   // zeta ≈ 0.899, buoyant refresh return
    toast:      { k: 360, c: 31.0, m: 1, precision: 0.25, vPrecision: 4 }    // zeta ≈ 0.817, lively undo toast
  };

  function zetaOf(cfg) {
    return cfg.c / (2 * Math.sqrt(cfg.k * (cfg.m || 1)));
  }

  /**
   * Exact analytical damped harmonic oscillator solver.
   * Unconditionally stable for any dt (underdamped, critically damped, overdamped).
   */
  function Spring(value, preset) {
    var cfg = preset || PRESETS.pager;
    this.value = value || 0;
    this.target = value || 0;
    this.velocity = 0;
    this.k = cfg.k;
    this.c = cfg.c;
    this.m = cfg.m || 1;
    this.precision = cfg.precision !== undefined ? cfg.precision : 0.01;
    this.vPrecision = cfg.vPrecision !== undefined ? cfg.vPrecision : 0.5;
    this.active = false;
  }

  Spring.prototype.configure = function (preset) {
    this.k = preset.k;
    this.c = preset.c;
    this.m = preset.m || 1;
    if (preset.precision !== undefined) this.precision = preset.precision;
    if (preset.vPrecision !== undefined) this.vPrecision = preset.vPrecision;
    return this;
  };

  Spring.prototype.set = function (value, velocity) {
    this.value = value;
    this.target = value;
    this.velocity = velocity !== undefined ? velocity : 0;
    this.active = false;
    return this;
  };

  /**
   * Redirect spring to a new target preserving current value and velocity.
   */
  Spring.prototype.to = function (target, opts) {
    if (opts) {
      if (opts.preset) this.configure(opts.preset);
      if (opts.velocity !== undefined) this.velocity = opts.velocity;
    }
    this.target = target;
    var disp = Math.abs(this.target - this.value);
    var vel = Math.abs(this.velocity);
    this.active = disp > this.precision || vel > this.vPrecision;
    if (!this.active) {
      this.value = target;
      this.velocity = 0;
    }
    return this;
  };

  /**
   * Stop spring at its current value, returning captured velocity.
   */
  Spring.prototype.grab = function () {
    var v = this.velocity;
    this.active = false;
    this.target = this.value;
    this.velocity = 0;
    return v;
  };

  Spring.prototype.zeta = function () {
    return this.c / (2 * Math.sqrt(this.k * this.m));
  };

  Spring.prototype.step = function (dt) {
    if (!this.active) return false;
    var x0 = this.value - this.target;
    var v0 = this.velocity;
    var omega0 = Math.sqrt(this.k / this.m);
    var zeta = this.c / (2 * Math.sqrt(this.k * this.m));
    var x1, v1;

    if (zeta < 0.9999) {
      // Underdamped
      var omegaD = omega0 * Math.sqrt(1 - zeta * zeta);
      var env = Math.exp(-zeta * omega0 * dt);
      var cosT = Math.cos(omegaD * dt);
      var sinT = Math.sin(omegaD * dt);
      var A = x0;
      var B = (v0 + zeta * omega0 * x0) / omegaD;
      x1 = env * (A * cosT + B * sinT);
      v1 = env * (
        (-zeta * omega0) * (A * cosT + B * sinT) +
        (-A * omegaD * sinT + B * omegaD * cosT)
      );
    } else if (zeta <= 1.0001) {
      // Critically damped
      var envC = Math.exp(-omega0 * dt);
      var c1 = x0;
      var c2 = v0 + omega0 * x0;
      x1 = envC * (c1 + c2 * dt);
      v1 = envC * (c2 - omega0 * (c1 + c2 * dt));
    } else {
      // Overdamped
      var sq = Math.sqrt(zeta * zeta - 1);
      var r1 = -omega0 * (zeta - sq);
      var r2 = -omega0 * (zeta + sq);
      var d2 = (v0 - r1 * x0) / (r2 - r1);
      var d1 = x0 - d2;
      var e1 = Math.exp(r1 * dt);
      var e2 = Math.exp(r2 * dt);
      x1 = d1 * e1 + d2 * e2;
      v1 = d1 * r1 * e1 + d2 * r2 * e2;
    }

    this.value = this.target + x1;
    this.velocity = v1;

    if (Math.abs(x1) <= this.precision && Math.abs(v1) <= this.vPrecision) {
      this.value = this.target;
      this.velocity = 0;
      this.active = false;
      return false;
    }
    return true;
  };

  /**
   * Circular-buffer velocity tracker using weighted recency regression over ~100ms window.
   * Decays gracefully if the pointer paused before lifting.
   */
  function VelocityTracker(windowMs) {
    this.windowMs = windowMs || 105;
    this.samples = [];
    this.lastVx = 0;
    this.lastVy = 0;
  }

  VelocityTracker.prototype.reset = function () {
    this.samples.length = 0;
    this.lastVx = 0;
    this.lastVy = 0;
  };

  VelocityTracker.prototype.add = function (x, y, t) {
    if (t === undefined) t = performance.now();
    this.samples.push({ x: x, y: y, t: t });
    var cutoff = t - this.windowMs - 30;
    while (this.samples.length > 2 && this.samples[0].t < cutoff) {
      this.samples.shift();
    }
    if (this.samples.length > 24) {
      this.samples.splice(0, this.samples.length - 24);
    }
    var vel = this.get(t);
    this.lastVx = vel.vx;
    this.lastVy = vel.vy;
    return vel;
  };

  VelocityTracker.prototype.get = function (now) {
    if (now === undefined) now = performance.now();
    var n = this.samples.length;
    if (n < 2) return { vx: 0, vy: 0 };

    var last = this.samples[n - 1];
    var idleMs = now - last.t;
    // If finger paused cleanly before release, damp velocity to avoid unintended fling.
    var decay = idleMs <= 32 ? 1 : idleMs >= 130 ? 0 : Math.pow(1 - (idleMs - 32) / 98, 2);
    if (decay <= 0.001) return { vx: 0, vy: 0 };

    var cutoff = last.t - this.windowMs;
    var firstIdx = 0;
    while (firstIdx < n - 2 && this.samples[firstIdx].t < cutoff) {
      firstIdx++;
    }

    var sumW = 0, sumWX = 0, sumWY = 0, sumWT = 0;
    var sumWTT = 0, sumWTX = 0, sumWTY = 0;
    var t0 = this.samples[firstIdx].t;
    var span = Math.max(1, last.t - t0);

    for (var i = firstIdx; i < n; i++) {
      var s = this.samples[i];
      var dt = s.t - t0;
      // Recency-weighted least squares so quick reversals are immediately reflected.
      var w = 0.25 + 0.75 * (dt / span);
      sumW += w;
      sumWT += w * dt;
      sumWX += w * s.x;
      sumWY += w * s.y;
      sumWTT += w * dt * dt;
      sumWTX += w * dt * s.x;
      sumWTY += w * dt * s.y;
    }

    var denom = sumW * sumWTT - sumWT * sumWT;
    if (Math.abs(denom) < 1e-4) {
      var prev = this.samples[n - 2];
      var dtLast = Math.max(1, last.t - prev.t);
      return {
        vx: clamp(((last.x - prev.x) / dtLast) * 1000 * decay, -6000, 6000),
        vy: clamp(((last.y - prev.y) / dtLast) * 1000 * decay, -6000, 6000)
      };
    }

    // Slope is px/ms -> multiply by 1000 for px/s.
    var vx = ((sumW * sumWTX - sumWT * sumWX) / denom) * 1000 * decay;
    var vy = ((sumW * sumWTY - sumWT * sumWY) / denom) * 1000 * decay;
    return {
      vx: clamp(vx, -6000, 6000),
      vy: clamp(vy, -6000, 6000)
    };
  };

  /**
   * Reduced-motion query helper with live change notifications.
   */
  var mql = typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
  var forcedReduce = null;

  function prefersReducedMotion() {
    if (forcedReduce !== null) return forcedReduce;
    return !!(mql && mql.matches);
  }

  function setForcedReducedMotion(val) {
    forcedReduce = val === null ? null : !!val;
  }

  function onReducedMotionChange(fn) {
    if (!mql) return;
    if (mql.addEventListener) mql.addEventListener('change', fn);
    else if (mql.addListener) mql.addListener(fn);
  }

  root.Yeojung = root.Yeojung || {};
  root.Yeojung.physics = {
    clamp: clamp,
    lerp: lerp,
    rubberBand: rubberBand,
    unrubberBand: unrubberBand,
    rubberBandClamp: rubberBandClamp,
    projectMomentum: projectMomentum,
    PRESETS: PRESETS,
    zetaOf: zetaOf,
    Spring: Spring,
    VelocityTracker: VelocityTracker,
    prefersReducedMotion: prefersReducedMotion,
    setForcedReducedMotion: setForcedReducedMotion,
    onReducedMotionChange: onReducedMotionChange
  };
})(window);
