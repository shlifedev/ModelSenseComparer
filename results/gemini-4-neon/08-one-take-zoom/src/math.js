// Deterministic math, modular scale-ring helpers, and periodic logarithmic pacing curve
(function (global) {
  'use strict';

  const OZ = (global.OneTakeZoom = global.OneTakeZoom || {});
  const TAU = Math.PI * 2;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function mod(a, n) {
    return ((a % n) + n) % n;
  }

  // Signed shortest modular difference in [-period/2, +period/2)
  function wrapSigned(diff, period) {
    let d = ((diff % period) + period) % period;
    if (d >= period * 0.5) d -= period;
    return d;
  }

  // Fast deterministic PRNG (Mulberry32)
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash2(x, y) {
    let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
    h = (h ^ (h >>> 13)) >>> 0;
    h = Math.imul(h, 1274126177) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  // Strictly periodic time helpers (exact loop at t = 0 and t = DURATION = 90s)
  function loopPhase(t) {
    return mod(t, OZ.DURATION) / OZ.DURATION;
  }

  function pSin(t, cycles, phaseOffset) {
    return Math.sin(TAU * cycles * loopPhase(t) + (phaseOffset || 0));
  }

  function pCos(t, cycles, phaseOffset) {
    return Math.cos(TAU * cycles * loopPhase(t) + (phaseOffset || 0));
  }

  // Periodic cyclic ramp in [0, 1) repeating integer `cycles` times per 90s
  function pCycle(t, cycles, phaseOffset) {
    return mod(loopPhase(t) * cycles + (phaseOffset || 0), 1.0);
  }

  // Rounded rectangle path helper (compatible with all Canvas2D implementations)
  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, Math.abs(w) * 0.5, Math.abs(h) * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  // --- Periodic Breathing Logarithmic Pacing Table ---
  // Defines dt/du (dwelling density per decade) as a smooth periodic function of u in [0, U_TOTAL)
  // Higher weight = slower zoom (more breathing room at Desk, Apartment, City, Planet, Galaxy, Subpixel)
  // Always strictly positive and bounded so log speed feels even yet alive.
  const LUT_N = 4096;
  const tOfU = new Float64Array(LUT_N + 1);
  const uOfT = new Float64Array(LUT_N + 1);
  const speedOfT = new Float64Array(LUT_N + 1);

  function rawDwellWeight(u) {
    let w = 0.85; // steady logarithmic baseline
    const stations = OZ.STATIONS;
    for (let i = 0; i < stations.length; i++) {
      const st = stations[i];
      const d = wrapSigned(u - st.L, OZ.U_TOTAL);
      const s = st.paceWidth;
      w += (st.paceBoost - 0.85) * Math.exp(-(d * d) / (2 * s * s));
    }
    return Math.max(0.55, w);
  }

  // Build exact integral LUT via Simpson's rule
  (function buildPacingLUT() {
    const du = OZ.U_TOTAL / LUT_N;
    tOfU[0] = 0;
    for (let i = 0; i < LUT_N; i++) {
      const u0 = i * du;
      const u1 = u0 + du * 0.5;
      const u2 = (i + 1) * du;
      const area = (du / 6) * (rawDwellWeight(u0) + 4 * rawDwellWeight(u1) + rawDwellWeight(u2));
      tOfU[i + 1] = tOfU[i] + area;
    }
    const totalArea = tOfU[LUT_N];
    const scaleToDur = OZ.DURATION / totalArea;
    for (let i = 0; i <= LUT_N; i++) {
      tOfU[i] *= scaleToDur;
    }
    tOfU[LUT_N] = OZ.DURATION;

    // Invert tOfU monotonically to uOfT on uniform t grid
    let j = 0;
    for (let i = 0; i <= LUT_N; i++) {
      const targetT = (i / LUT_N) * OZ.DURATION;
      while (j < LUT_N - 1 && tOfU[j + 1] < targetT) j++;
      const t0 = tOfU[j];
      const t1 = tOfU[j + 1];
      const frac = t1 > t0 ? (targetT - t0) / (t1 - t0) : 0;
      const u = (j + frac) * du;
      uOfT[i] = u;
      speedOfT[i] = 1.0 / (rawDwellWeight(u) * scaleToDur); // decades per second
    }
    uOfT[0] = 0;
    uOfT[LUT_N] = OZ.U_TOTAL;
  })();

  // Map time t (any real number, periodic mod 90s) -> log10 scale u in [0, U_TOTAL)
  function timeToLogScale(t) {
    const tm = mod(t, OZ.DURATION);
    const f = (tm / OZ.DURATION) * LUT_N;
    const i = Math.floor(f);
    const frac = f - i;
    if (i >= LUT_N) return 0;
    return uOfT[i] + (uOfT[i + 1] - uOfT[i]) * frac;
  }

  // Instantaneous zoom speed du/dt (decades/sec) at time t
  function zoomSpeedAtTime(t) {
    const tm = mod(t, OZ.DURATION);
    const f = (tm / OZ.DURATION) * LUT_N;
    const i = Math.min(LUT_N - 1, Math.floor(f));
    const frac = f - i;
    return speedOfT[i] + (speedOfT[i + 1] - speedOfT[i]) * frac;
  }

  // Map log10 scale u -> time t in [0, DURATION)
  function logScaleToTime(u) {
    const um = mod(u, OZ.U_TOTAL);
    const f = (um / OZ.U_TOTAL) * LUT_N;
    const i = Math.min(LUT_N - 1, Math.floor(f));
    const frac = f - i;
    return tOfU[i] + (tOfU[i + 1] - tOfU[i]) * frac;
  }

  // Find active station metadata closest to log-scale u
  function getActiveStation(u) {
    let best = OZ.STATIONS[0];
    let bestDist = Infinity;
    for (let i = 0; i < OZ.STATIONS.length; i++) {
      const st = OZ.STATIONS[i];
      const d = Math.abs(wrapSigned(u - st.L, OZ.U_TOTAL));
      if (d < bestDist) {
        bestDist = d;
        best = st;
      }
    }
    return best;
  }

  // Compute human-readable physical scale string for HUD
  function formatPhysicalScale(u) {
    // Physical width of viewport across our 24-decade journey:
    // u = 0.0 (Pixel Eye) -> ~4 mm (4e-3 m)
    // u = 21.65 (Cosmic Web) -> ~10^24.5 m -> wraps into subpixel (~80 um) -> 4 mm
    if (u > 22.2) {
      // Final link: Cosmic Web resolving into RGB phosphor subpixel
      const subProg = smoothstep(22.2, 24.0, u);
      const um = Math.round(lerp(45, 420, subProg));
      return `${um} μm (RGB 픽셀)`;
    }
    // Map u in [0, 22.2] to real physical meters roughly matching each station
    const meters = Math.pow(10, -2.5 + u * 1.17);
    if (meters < 1e-2) return `${(meters * 1e3).toFixed(1)} mm`;
    if (meters < 1) return `${(meters * 1e2).toFixed(1)} cm`;
    if (meters < 1e3) return `${meters.toFixed(1)} m`;
    if (meters < 1e6) return `${(meters / 1e3).toFixed(1)} km`;
    if (meters < 1e10) return `${(meters / 1e6).toFixed(1)}×10³ km`;
    const au = meters / 1.496e11;
    if (au < 2e4) return `${au < 10 ? au.toFixed(2) : Math.round(au).toLocaleString()} AU`;
    const ly = meters / 9.461e15;
    if (ly < 1e3) return `${ly < 10 ? ly.toFixed(1) : Math.round(ly)} ly`;
    if (ly < 1e6) return `${(ly / 1e3).toFixed(1)}k ly`;
    return `${(ly / 1e6).toFixed(1)}M ly`;
  }

  OZ.Math = {
    TAU,
    clamp,
    lerp,
    smoothstep,
    mod,
    wrapSigned,
    mulberry32,
    hash2,
    loopPhase,
    pSin,
    pCos,
    pCycle,
    roundRectPath,
    timeToLogScale,
    zoomSpeedAtTime,
    logScaleToTime,
    getActiveStation,
    formatPhysicalScale,
  };
})(window);
