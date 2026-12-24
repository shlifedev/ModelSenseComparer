/* ============================================================================
 * math.js — Deterministic PRNG, periodic 90s helpers, log-scale timeline L(t),
 *           scale-relative math, and color / easing utilities.
 * Zero external dependencies. Safe for file:// classic scripts.
 * ============================================================================ */
(function (root) {
  'use strict';

  const Z = (root.ZoomApp = root.ZoomApp || {});

  // Total loop duration (seconds) and total log10 zoom span (10^25!)
  const DURATION = 90.0;
  const LOG_SPAN = 25.0; // Total magnification = 10^25 (> 10^20 required)
  const BASE_WIDTH_M = 0.02; // 2.0 cm at t=0 (character's pixel eye width on monitor)
  const TWO_PI = Math.PI * 2;

  // Seeded deterministic PRNG (Mulberry32)
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Deterministic hash in [0, 1)
  function hash2(x, y, seed) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(edge0, edge1, x) {
    if (edge0 === edge1) return x < edge0 ? 0 : 1;
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function smootherstep(edge0, edge1, x) {
    if (edge0 === edge1) return x < edge0 ? 0 : 1;
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * t * (t * (t * 6 - 15) + 10);
  }

  // Wrap angle/time into [0, period)
  function mod(x, period) {
    const r = x % period;
    return r < 0 ? r + period : r;
  }

  // Shortest signed delta on a circle of length period, in [-period/2, +period/2)
  function wrapSigned(x, period) {
    return mod(x + period * 0.5, period) - period * 0.5;
  }

  // Periodic phase in [0, 2π) with integer cycles per 90s so t=90 === t=0 identically
  function periodicPhase(t, cycles, offset) {
    return TWO_PI * ((cycles * t) / DURATION) + (offset || 0);
  }

  // Smooth periodic pulse in [0, 1] using raised sine
  function periodicPulse(t, cycles, offset, sharpness) {
    const s = 0.5 + 0.5 * Math.sin(periodicPhase(t, cycles, offset));
    return sharpness ? Math.pow(s, sharpness) : s;
  }

  // Periodic flickering light curve (smooth tungsten fade on/off over 90s)
  function periodicLightOn(t, cycles, phase, duty) {
    const wave = Math.sin(periodicPhase(t, cycles, phase));
    const threshold = lerp(0.8, -0.8, duty);
    return smoothstep(threshold - 0.14, threshold + 0.14, wave);
  }

  // --------------------------------------------------------------------------
  // Scale Timeline L(t): 0.0 -> 25.0 (strictly monotonic C∞ periodic velocity)
  // Designed so speed feels smooth/even on a log scale while giving extra
  // breathing time to: Eye (0-5.5s), Desk & Room (10-20s), Windows/City (20-38s),
  // Planet (46-54s), Galaxy & Final Link (72-90s).
  // --------------------------------------------------------------------------
  const SAMPLES = 2048;
  const L_TABLE = new Float64Array(SAMPLES + 1);
  const V_TABLE = new Float64Array(SAMPLES + 1);

  // Target milestone speeds (unnormalized) defined as smooth periodic Gaussians
  // around the loop (distance computed modulo 90s so v(0) === v(90) seamlessly!)
  function periodicGauss(t, center, width) {
    const d = wrapSigned(t - center, DURATION) / width;
    return Math.exp(-0.5 * d * d);
  }

  function rawVelocity(t) {
    // Smooth steady logarithmic cruise across all 90s with gentle storytelling breaths
    let v = 0.28;
    v -= 0.145 * periodicGauss(t, 0.0, 4.4);   // Ultra-smooth unhurried landing & launch at Eye loop seam!
    v -= 0.125 * periodicGauss(t, 14.5, 6.2);  // Monitor -> Desk -> Room (clear recognition time!)
    v -= 0.095 * periodicGauss(t, 28.0, 6.8);  // Apartment Window & Night City lights
    v -= 0.045 * periodicGauss(t, 44.5, 4.8);  // Clouds -> Planet Earth curvature
    v += 0.095 * periodicGauss(t, 60.5, 6.5);  // Solar System -> Kuiper -> Oort
    v += 0.095 * periodicGauss(t, 69.5, 5.2);  // Interstellar Nebula -> Orion Arm
    v -= 0.095 * periodicGauss(t, 80.5, 4.8);  // Spiral Galaxy showcase
    return Math.max(0.11, v);
  }

  (function buildTimeline() {
    let sum = 0;
    const dt = DURATION / SAMPLES;
    for (let i = 0; i <= SAMPLES; i++) {
      V_TABLE[i] = rawVelocity(i * dt);
    }
    L_TABLE[0] = 0;
    for (let i = 1; i <= SAMPLES; i++) {
      sum += 0.5 * (V_TABLE[i - 1] + V_TABLE[i]) * dt;
      L_TABLE[i] = sum;
    }
    const scale = LOG_SPAN / sum;
    for (let i = 0; i <= SAMPLES; i++) {
      L_TABLE[i] *= scale;
      V_TABLE[i] *= scale;
    }
    L_TABLE[SAMPLES] = LOG_SPAN;
  })();

  // Unwrapped continuous L(t) for any t (supports exact check at t=90 vs t=0)
  function timeToLog(t) {
    const cycles = Math.floor(t / DURATION);
    const local = t - cycles * DURATION;
    const f = (local / DURATION) * SAMPLES;
    const i = Math.min(SAMPLES - 1, Math.max(0, Math.floor(f)));
    const frac = f - i;
    return cycles * LOG_SPAN + lerp(L_TABLE[i], L_TABLE[i + 1], frac);
  }

  function timeToLogWrapped(t) {
    return mod(timeToLog(t), LOG_SPAN);
  }

  function timeToVelocity(t) {
    const local = mod(t, DURATION);
    const f = (local / DURATION) * SAMPLES;
    const i = Math.min(SAMPLES - 1, Math.max(0, Math.floor(f)));
    const frac = f - i;
    return lerp(V_TABLE[i], V_TABLE[i + 1], frac);
  }

  // Inverse lookup: L in [0, LOG_SPAN] -> t in [0, DURATION]
  function logToTime(L) {
    const lw = mod(L, LOG_SPAN);
    let lo = 0;
    let hi = SAMPLES;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (L_TABLE[mid] <= lw) lo = mid;
      else hi = mid;
    }
    const span = L_TABLE[hi] - L_TABLE[lo] || 1;
    const frac = (lw - L_TABLE[lo]) / span;
    return ((lo + frac) / SAMPLES) * DURATION;
  }

  // Compute relative scale factor of an object whose natural anchor (filling viewport width) is anchorL
  // Using wrapSigned keeps relLog within [-LOG_SPAN/2, +LOG_SPAN/2], eliminating float64 precision loss!
  function relLogOf(camL, anchorL) {
    return wrapSigned(camL - anchorL, LOG_SPAN);
  }

  // Physical viewport width in meters at log coordinate L
  function fovMeters(L) {
    return BASE_WIDTH_M * Math.pow(10, mod(L, LOG_SPAN));
  }

  // Format scientific meters nicely in Korean/English short form
  function formatDistance(meters) {
    if (meters < 1) return (meters * 100).toFixed(1) + ' cm';
    if (meters < 1000) return meters.toFixed(meters < 10 ? 2 : 0) + ' m';
    if (meters < 1e6) return (meters / 1000).toFixed(meters < 1e4 ? 2 : 0) + ' km';
    if (meters < 1.496e10) return (meters / 1e3).toExponential(1) + ' km';
    const au = meters / 1.496e11;
    if (au < 2000) return au.toFixed(au < 10 ? 2 : 0) + ' AU';
    const ly = meters / 9.4607e15;
    if (ly < 1000) return ly.toFixed(ly < 10 ? 2 : 0) + ' ly';
    if (ly < 1e6) return (ly / 1000).toFixed(ly < 1e4 ? 1 : 0) + ' kly';
    return (ly / 1e6).toFixed(1) + ' Mly';
  }

  // Major physical anchor coordinates (L in [0, 25.0])
  // Notice: Orb at L=24.55 sits at relLog = -0.45 when camL = 25.0 === 0.0 -> scale 0.355 inside pupil!
  const ANCHORS = {
    EYE: 0.0,         // 2.0 cm  — pixel character's eye fills viewport width
    HERO: 1.02,       // 21 cm   — pixel hero standing on rainy rooftop
    MONITOR: 1.72,    // 1.05 m  — 27" monitor sitting right on the desk!
    DESK: 2.02,       // 2.09 m  — cluttered developer desk surrounding monitor
    ROOM: 2.28,       // 3.81 m  — developer room framed by apartment window!
    WINDOW: 2.75,     // 11.2 m  — apartment window & surrounding neighbors
    BUILDING: 3.35,   // 44.8 m  — full apartment tower facade
    CITY: 5.05,       // 2.2 km  — sprawling rainy metropolis
    CLOUDS: 6.75,     // 112 km  — high above clouds over city glow
    PLANET: 8.65,     // 8,900 km / Earth disk filling frame (poetic continuity)
    MOON_SYS: 10.20,  // Earth-Moon orbit
    SOLAR_IN: 11.80,  // Inner solar system + Asteroid belt
    SOLAR_OUT: 13.75, // Full Solar system + Kuiper belt
    OORT: 16.30,      // Oort cloud & heliopause bow shock
    NEBULA: 19.15,    // Orion-like stellar nursery nebula
    GALAXY: 22.05,    // Grand-design spiral galaxy
    WEB: 23.75,       // Galactic supercluster & filament web
    ORB: 24.55,       // Einstein-ring glass cornea containing cosmic web (0.45 dec below loop!)
  };

  // Stage labels for minimal HUD & verification graph ticks
  const STAGES = [
    { L: 0.0,   ko: '픽셀 눈동자',      en: 'Pixel Pupil' },
    { L: 0.85,  ko: '게임 캐릭터',      en: 'Pixel Hero' },
    { L: 1.52,  ko: '모니터',           en: 'Monitor' },
    { L: 1.92,  ko: '개발자의 책상',    en: 'Developer Desk' },
    { L: 2.22,  ko: '방과 창가',        en: 'Room & Window' },
    { L: 2.85,  ko: '아파트 창문',      en: 'Rainy Apartment' },
    { L: 4.15,  ko: '비 오는 밤 도시',  en: 'Night City' },
    { L: 6.20,  ko: '구름 위',          en: 'Above Clouds' },
    { L: 7.95,  ko: '행성',             en: 'Planet Earth' },
    { L: 10.9,  ko: '항성계',           en: 'Solar System' },
    { L: 15.2,  ko: '오르트 구름 · 성운', en: 'Oort & Nebula' },
    { L: 21.0,  ko: '은하',             en: 'Spiral Galaxy' },
    { L: 23.2,  ko: '우주 거대구조',    en: 'Cosmic Web' },
    { L: 24.40, ko: '수정체 궤도',      en: 'Einstein Cornea' },
  ];

  function stageForLog(L) {
    const lw = mod(L, LOG_SPAN);
    let current = STAGES[0];
    for (let i = 0; i < STAGES.length; i++) {
      if (lw >= STAGES[i].L) current = STAGES[i];
    }
    return current;
  }

  // Exact RGB lerp helper
  function rgba(r, g, b, a) {
    return 'rgba(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ',' + a.toFixed(4) + ')';
  }

  function lerpColor(c1, c2, t) {
    const k = clamp(t, 0, 1);
    return [
      c1[0] + (c2[0] - c1[0]) * k,
      c1[1] + (c2[1] - c1[1]) * k,
      c1[2] + (c2[2] - c1[2]) * k,
    ];
  }

  // Smooth 3D pinhole projection helper for the apartment -> city -> cloud arc
  // pitch = 0: straight-on facing window (+Z). pitch = π/2: straight down overhead (+Y).
  function createCamera3D(pitch, fovY, camDist, vpW, vpH) {
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const f = (vpH * 0.5) / Math.tan(fovY * 0.5);
    return {
      cp: cp,
      sp: sp,
      f: f,
      camDist: camDist,
      cx: vpW * 0.5,
      cy: vpH * 0.5,
      // World axes: X right, Y up, Z out of building facade toward viewer
      // Camera lies along (0, sin(pitch), cos(pitch)) * camDist looking at origin
      project: function (x, y, z) {
        // Right vector: (1, 0, 0)
        // Camera up vector: (0, cos(pitch), -sin(pitch))
        // Camera back vector (toward eye): (0, sin(pitch), cos(pitch))
        const ry = y * cp - z * sp;
        const rz = y * sp + z * cp;
        const depth = camDist - rz;
        if (depth <= camDist * 0.02) return null;
        const s = f / depth;
        return {
          x: this.cx + x * s,
          y: this.cy - ry * s,
          s: s,
          d: depth,
        };
      },
    };
  }

  // Draw a rounded rectangle path cleanly across browsers
  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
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

  Object.assign(Z, {
    DURATION,
    LOG_SPAN,
    BASE_WIDTH_M,
    TWO_PI,
    ANCHORS,
    STAGES,
    mulberry32,
    hash2,
    clamp,
    lerp,
    smoothstep,
    smootherstep,
    mod,
    wrapSigned,
    periodicPhase,
    periodicPulse,
    periodicLightOn,
    timeToLog,
    timeToLogWrapped,
    timeToVelocity,
    logToTime,
    relLogOf,
    fovMeters,
    formatDistance,
    stageForLog,
    rgba,
    lerpColor,
    createCamera3D,
    roundRectPath,
  });
})(window);
