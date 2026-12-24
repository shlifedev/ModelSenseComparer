/* global window */
(function (global) {
  'use strict';

  const M = 1.0;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function rPlus(a) {
    return M + Math.sqrt(Math.max(M * M - a * a, 0.0));
  }

  function rMinus(a) {
    return M - Math.sqrt(Math.max(M * M - a * a, 0.0));
  }

  function rErgo(a, cosTheta) {
    return M + Math.sqrt(Math.max(M * M - a * a * cosTheta * cosTheta, 0.0));
  }

  // Exact equatorial photon orbit radii (prograde +, retrograde -)
  function photonOrbitPrograde(a) {
    const absA = clamp(Math.abs(a), 0, 1);
    return 2.0 * M * (1.0 + Math.cos((2.0 / 3.0) * Math.acos(-absA)));
  }

  function photonOrbitRetrograde(a) {
    const absA = clamp(Math.abs(a), 0, 1);
    return 2.0 * M * (1.0 + Math.cos((2.0 / 3.0) * Math.acos(absA)));
  }

  // Exact Bardeen-Press-Teukolsky ISCO formula
  function iscoRadius(a, prograde = true) {
    const absA = clamp(Math.abs(a), 0, 0.999999);
    const om = Math.max(1.0 - absA * absA, 0.0);
    const z1 = 1.0 + Math.cbrt(om) * (Math.cbrt(1.0 + absA) + Math.cbrt(1.0 - absA));
    const z2 = Math.sqrt(3.0 * absA * absA + z1 * z1);
    const root = Math.sqrt(Math.max((3.0 - z1) * (3.0 + z1 + 2.0 * z2), 0.0));
    return M * (3.0 + z2 + (prograde ? -root : root));
  }

  // Compute Kerr-Schild radius r and metric components at (x, y, z)
  function kerrSchildData(x, y, z, a) {
    const a2 = a * a;
    const R2 = x * x + y * y + z * z;
    const s = R2 - a2;
    const disc = Math.sqrt(Math.max(s * s + 4.0 * a2 * z * z, 0.0));
    let r2;
    if (s >= 0.0) {
      r2 = 0.5 * (s + disc);
    } else {
      const denom = disc - s;
      r2 = denom > 1e-30 ? (2.0 * a2 * z * z) / denom : 0.0;
    }
    const r = Math.sqrt(Math.max(r2, 1e-24));
    const invR = 1.0 / r;
    const u = a * z * invR * invR;
    const gFactor = 1.0 + u * u;
    const H = (2.0 * M) / (r * gFactor);
    const w = 1.0 / (r2 + a2);
    const lx = w * (r * x + a * y);
    const ly = w * (r * y - a * x);
    const lz = z * invR;
    return { r, r2, invR, u, gFactor, H, w, lx, ly, lz };
  }

  // Covariant metric g_{mu,nu} in ingoing Cartesian Kerr-Schild coords (t,x,y,z)
  function metricCovariant(x, y, z, a) {
    const d = kerrSchildData(x, y, z, a);
    const l = [1.0, d.lx, d.ly, d.lz];
    const H = d.H;
    const g = [
      [-1.0 + H, H * l[1], H * l[2], H * l[3]],
      [H * l[1], 1.0 + H * l[1] * l[1], H * l[1] * l[2], H * l[1] * l[3]],
      [H * l[2], H * l[2] * l[1], 1.0 + H * l[2] * l[2], H * l[2] * l[3]],
      [H * l[3], H * l[3] * l[1], H * l[3] * l[2], 1.0 + H * l[3] * l[3]],
    ];
    return { g, d };
  }

  function dot4(g, u, v) {
    let sum = 0.0;
    for (let i = 0; i < 4; i++) {
      const gi = g[i];
      sum += u[i] * (gi[0] * v[0] + gi[1] * v[1] + gi[2] * v[2] + gi[3] * v[3]);
    }
    return sum;
  }

  function addScaled4(a, b, s) {
    return [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s, a[3] + b[3] * s];
  }

  function lowerIndex4(g, u) {
    return [
      g[0][0] * u[0] + g[0][1] * u[1] + g[0][2] * u[2] + g[0][3] * u[3],
      g[1][0] * u[0] + g[1][1] * u[1] + g[1][2] * u[2] + g[1][3] * u[3],
      g[2][0] * u[0] + g[2][1] * u[1] + g[2][2] * u[2] + g[2][3] * u[3],
      g[3][0] * u[0] + g[3][1] * u[1] + g[3][2] * u[2] + g[3][3] * u[3],
    ];
  }

  // Exact Hamiltonian RHS for Kerr-Schild geodesics (null or timelike)
  // state = [x, y, z, px, py, pz], pt = -E is strictly conserved
  function geodesicRHS(state, pt, a) {
    const x = state[0];
    const y = state[1];
    const z = state[2];
    const px = state[3];
    const py = state[4];
    const pz = state[5];

    const d = kerrSchildData(x, y, z, a);
    const { r, r2, invR, u, gFactor, H, w, lx, ly, lz } = d;
    const invG = 1.0 / gFactor;
    const invR2 = invR * invR;
    const a2 = a * a;

    // l^alpha p_alpha with l^mu = (-1, lx, ly, lz)
    const lp = -pt + lx * px + ly * py + lz * pz;
    const Hlp = H * lp;

    // dx^i / dlambda = p_i - H (l^alpha p_alpha) l_i
    const dx = px - Hlp * lx;
    const dy = py - Hlp * ly;
    const dz = pz - Hlp * lz;

    // dr / dx^i
    const drScale = invR * invG;
    const drdx = x * drScale;
    const drdy = y * drScale;
    const drdz = (1.0 + a2 * invR2) * z * drScale;

    // dH / dx^i = (2M / (r^2 g^2)) * [ (3 u^2 - 1) dr/dx^i - (2 a u / r) delta_{iz} ]
    const hCoeff = (2.0 * M * invR2) * invG * invG;
    const hRad = hCoeff * (3.0 * u * u - 1.0);
    const dHdx = hRad * drdx;
    const dHdy = hRad * drdy;
    const dHdz = hRad * drdz - hCoeff * (2.0 * a * u * invR);

    // (d_i l^alpha) p_alpha
    const cr = (w * x - 2.0 * r * w * lx) * px + (w * y - 2.0 * r * w * ly) * py - z * invR2 * pz;
    const dlx = w * (r * px - a * py) + cr * drdx;
    const dly = w * (a * px + r * py) + cr * drdy;
    const dlz = pz * invR + cr * drdz;

    // dp_i / dlambda = 0.5 * (d_i H) * lp^2 + H * lp * (d_i l^alpha) p_alpha
    const halfLp2 = 0.5 * lp * lp;
    const dpx = halfLp2 * dHdx + Hlp * dlx;
    const dpy = halfLp2 * dHdy + Hlp * dly;
    const dpz = halfLp2 * dHdz + Hlp * dlz;

    return [dx, dy, dz, dpx, dpy, dpz];
  }

  function rk4Step(state, pt, a, h) {
    const k1 = geodesicRHS(state, pt, a);
    const s2 = new Array(6);
    for (let i = 0; i < 6; i++) s2[i] = state[i] + 0.5 * h * k1[i];
    const k2 = geodesicRHS(s2, pt, a);
    const s3 = new Array(6);
    for (let i = 0; i < 6; i++) s3[i] = state[i] + 0.5 * h * k2[i];
    const k3 = geodesicRHS(s3, pt, a);
    const s4 = new Array(6);
    for (let i = 0; i < 6; i++) s4[i] = state[i] + h * k3[i];
    const k4 = geodesicRHS(s4, pt, a);
    const out = new Array(6);
    const h6 = h / 6.0;
    for (let i = 0; i < 6; i++) {
      out[i] = state[i] + h6 * (k1[i] + 2.0 * k2[i] + 2.0 * k3[i] + k4[i]);
    }
    return out;
  }

  // Exact conserved quantities (E, Lz, Q) and Hamiltonian residual H = 0.5 g^{mu nu} p_mu p_nu
  function conservedQuantities(state, pt, a) {
    const x = state[0], y = state[1], z = state[2];
    const px = state[3], py = state[4], pz = state[5];
    const d = kerrSchildData(x, y, z, a);
    const E = -pt;
    const Lz = x * py - y * px;
    const Lx = y * pz - z * py;
    const Ly = z * px - x * pz;
    const u = z * d.invR;
    const u2 = u * u;
    const s2 = Math.max(1.0 - u2, 0.0);
    const Q = Lx * Lx + Ly * Ly + a * a * (u2 * (px * px + py * py - E * E) - s2 * pz * pz);
    const lp = -pt + d.lx * px + d.ly * py + d.lz * pz;
    const Hval = 0.5 * (-pt * pt + px * px + py * py + pz * pz - d.H * lp * lp);
    return { E, Lz, Q, Hval, r: d.r };
  }

  // Given a future-directed contravariant 4-velocity u^mu, compute orthonormal tetrad
  // using exact Gram-Schmidt in the Kerr-Schild metric g_{mu,nu}
  function buildTetrad(pos, uContra, forward3, upHint3, a) {
    const { g } = metricCovariant(pos[0], pos[1], pos[2], a);
    // Normalize uContra so g(u, u) = -1
    const uu = dot4(g, uContra, uContra);
    const invNormU = 1.0 / Math.sqrt(Math.max(-uu, 1e-12));
    const e0 = uContra.map((v) => v * invNormU);

    // Candidate spatial vectors (t = 0)
    const fRaw = [0, forward3[0], forward3[1], forward3[2]];
    const uRaw = [0, upHint3[0], upHint3[1], upHint3[2]];

    // e3 (forward) orthogonal to e0
    let e3 = addScaled4(fRaw, e0, dot4(g, fRaw, e0));
    let n3 = Math.sqrt(Math.max(dot4(g, e3, e3), 1e-12));
    e3 = e3.map((v) => v / n3);

    // e1 (right) from Euclidean cross product as hint, then exact metric Gram-Schmidt
    const rHint = [
      fRaw[2] * uRaw[3] - fRaw[3] * uRaw[2],
      fRaw[3] * uRaw[1] - fRaw[1] * uRaw[3],
      fRaw[1] * uRaw[2] - fRaw[2] * uRaw[1],
    ];
    let rLen = Math.hypot(rHint[0], rHint[1], rHint[2]);
    let rightVec = rLen > 1e-6 ? [0, rHint[0] / rLen, rHint[1] / rLen, rHint[2] / rLen] : [0, 0, 1, 0];
    let e1 = addScaled4(rightVec, e0, dot4(g, rightVec, e0));
    e1 = addScaled4(e1, e3, -dot4(g, e1, e3));
    let n1 = Math.sqrt(Math.max(dot4(g, e1, e1), 1e-12));
    e1 = e1.map((v) => v / n1);

    // e2 (up) from uRaw orthogonalized against e0, e3, e1
    let e2 = addScaled4(uRaw, e0, dot4(g, uRaw, e0));
    e2 = addScaled4(e2, e3, -dot4(g, e2, e3));
    e2 = addScaled4(e2, e1, -dot4(g, e2, e1));
    let n2 = Math.sqrt(Math.max(dot4(g, e2, e2), 1e-12));
    e2 = e2.map((v) => v / n2);

    return { e0, e1, e2, e3, g };
  }

  // Zero-radial-velocity ZAMO 4-velocity (works everywhere outside r+, including inside ergosphere)
  function zamoFourVelocity(pos, a) {
    const x = pos[0], y = pos[1], z = pos[2];
    const d = kerrSchildData(x, y, z, a);
    const r = d.r;
    const r2 = d.r2;
    const a2 = a * a;
    const rhoXY2 = x * x + y * y;
    const sin2 = clamp(rhoXY2 / Math.max(r2 + a2, 1e-12), 0.0, 1.0);
    const delta = r2 - 2.0 * M * r + a2;
    const A = (r2 + a2) * (r2 + a2) - delta * a2 * sin2;
    const omega = (2.0 * M * a * r) / Math.max(A, 1e-12);
    const v = [1.0, -omega * y, omega * x, 0.0];
    const { g } = metricCovariant(x, y, z, a);
    const vv = dot4(g, v, v);
    if (vv < -1e-9) {
      const s = 1.0 / Math.sqrt(-vv);
      return v.map((c) => c * s);
    }
    // Fallback to ADM Eulerian observer n^mu = (1+H, -H lx, -H ly, -H lz) / sqrt(1+H)
    // Strictly timelike everywhere including inside r+!
    const norm = 1.0 / Math.sqrt(1.0 + d.H);
    return [(1.0 + d.H) * norm, -d.H * d.lx * norm, -d.H * d.ly * norm, -d.H * d.lz * norm];
  }

  // Static observer outside ergosphere (exact zero drift), smoothly switching to ZAMO near/inside ergosphere
  function freeObserverFourVelocity(pos, a) {
    const x = pos[0], y = pos[1], z = pos[2];
    const { g, d } = metricCovariant(x, y, z, a);
    const cosTheta = Math.abs(z * d.invR);
    const rE = rErgo(a, cosTheta);
    if (d.r > rE + 0.35 && g[0][0] < -0.08) {
      const s = 1.0 / Math.sqrt(-g[0][0]);
      return [s, 0.0, 0.0, 0.0];
    }
    return zamoFourVelocity(pos, a);
  }

  // Circular equatorial timelike geodesic observer (prograde)
  function circularObserverState(rOrb, phi, zOffset, a) {
    const r = Math.max(rOrb, iscoRadius(a, true) + 0.05);
    // In KS coords, equatorial radius satisfies x^2 + y^2 = r^2 + a^2
    const xyR = Math.sqrt(r * r + a * a);
    const x = xyR * Math.cos(phi);
    const y = xyR * Math.sin(phi);
    const z = zOffset;
    const omega = Math.sqrt(M) / (Math.pow(r, 1.5) + a * Math.sqrt(M));
    const v = [1.0, -omega * y, omega * x, 0.0];
    const { g } = metricCovariant(x, y, z, a);
    const vv = dot4(g, v, v);
    const s = 1.0 / Math.sqrt(Math.max(-vv, 1e-8));
    const uContra = v.map((c) => c * s);

    // Compute local speed beta relative to local ZAMO
    const uZamo = zamoFourVelocity([x, y, z], a);
    const gamma = Math.max(-dot4(g, uContra, uZamo), 1.0);
    const beta = Math.sqrt(Math.max(1.0 - 1.0 / (gamma * gamma), 0.0));
    return { pos: [x, y, z], uContra, omega, beta, r };
  }

  // Infalling timelike geodesic observer dropped from rest (with zero axial angular momentum)
  function createInfallingObserver(r0, theta0, phi0, a) {
    const a2 = a * a;
    const sinT = Math.sin(theta0);
    const cosT = Math.cos(theta0);
    const xyR = Math.sqrt(r0 * r0 + a2) * sinT;
    const x = xyR * Math.cos(phi0);
    const y = xyR * Math.sin(phi0);
    const z = r0 * cosT;

    // Start as local ADM Eulerian observer falling smoothly inward (u_t = -alpha = -1/sqrt(1+H), u_i = 0)
    // Wait: check if u_i = 0 gives exact timelike energy E = 1/sqrt(1+H) and Lz = 0!
    // In KS: g^{tt} = -1 - H, so g^{mu nu} p_mu p_nu = -(1+H) pt^2 = -1 => pt = -1/sqrt(1+H)!
    const d = kerrSchildData(x, y, z, a);
    const pt = -1.0 / Math.sqrt(1.0 + d.H);
    const state = [x, y, z, 0.0, 0.0, 0.0];
    return {
      state,
      pt,
      tau: 0.0,
      a,
      crossedHorizon: false,
      enteredErgo: false,
      reachedSingularity: false,
      r: d.r,
      uContra: [Math.sqrt(1.0 + d.H), -d.H * d.lx / Math.sqrt(1.0 + d.H), -d.H * d.ly / Math.sqrt(1.0 + d.H), -d.H * d.lz / Math.sqrt(1.0 + d.H)],
      beta: Math.sqrt(Math.max(d.H / (1.0 + d.H), 0.0)),
    };
  }

  function stepInfallingObserver(obs, dTau) {
    if (obs.reachedSingularity) return obs;
    const a = obs.a;
    const rp = rPlus(a);
    const rm = rMinus(a);
    const stopR = a > 1e-3 ? Math.min(rp - 0.025, Math.max(rm + 0.02, 0.25)) : 0.35;

    // Substep with small proper time step for accuracy near horizon & inside
    const subSteps = 6;
    const h = dTau / subSteps;
    for (let i = 0; i < subSteps; i++) {
      const next = rk4Step(obs.state, obs.pt, a, h);
      const d = kerrSchildData(next[0], next[1], next[2], a);
      if (d.r <= stopR) {
        obs.reachedSingularity = true;
        break;
      }
      obs.state = next;
      obs.tau += h;
      obs.r = d.r;
      if (d.r <= rErgo(a, Math.abs(next[2] * d.invR))) obs.enteredErgo = true;
      if (d.r <= rp) obs.crossedHorizon = true;
    }

    // Compute contravariant 4-velocity u^mu = g^{mu nu} p_nu
    const [x, y, z, px, py, pz] = obs.state;
    const d = kerrSchildData(x, y, z, a);
    const lp = -obs.pt + d.lx * px + d.ly * py + d.lz * pz;
    const uContra = [
      -obs.pt + d.H * lp,
      px - d.H * lp * d.lx,
      py - d.H * lp * d.ly,
      pz - d.H * lp * d.lz,
    ];
    // Re-normalize tiny numerical drift
    const { g } = metricCovariant(x, y, z, a);
    const uu = dot4(g, uContra, uContra);
    if (uu < -1e-12) {
      const invN = 1.0 / Math.sqrt(-uu);
      for (let i = 0; i < 4; i++) uContra[i] *= invN;
    }
    obs.uContra = uContra;
    // Relative speed beta compared to asymptotic energy E = -pt
    const E = -obs.pt;
    const vSq = Math.max(1.0 - 1.0 / Math.max(1.0 + d.H, 1.0), 0.0);
    obs.beta = d.r > rp * 1.02
      ? clamp(Math.sqrt(Math.max(1.0 - (1.0 - 2.0 * M / d.r) / Math.max(E * E, 1e-6), 0.0)), 0.0, 0.999)
      : clamp(Math.sqrt(Math.max(vSq, 0.85)), 0.0, 0.999);
    return obs;
  }

  // Exact analytical Kerr shadow critical curve (Bardeen celestial coordinates alpha, beta)
  function kerrShadowCurve(a, thetaDeg, samples = 240) {
    const absA = clamp(Math.abs(a), 0, 0.9999);
    const theta = clamp((thetaDeg * Math.PI) / 180.0, 0.001, Math.PI - 0.001);
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const cotT = cosT / sinT;

    if (absA < 1e-4) {
      const rS = Math.sqrt(27.0) * M;
      const pts = [];
      for (let i = 0; i < samples; i++) {
        const phi = (i / samples) * Math.PI * 2.0;
        pts.push({ alpha: rS * Math.cos(phi), beta: rS * Math.sin(phi) });
      }
      return {
        points: pts,
        minAlpha: -rS,
        maxAlpha: rS,
        maxBeta: rS,
        centerShift: 0,
        widthHeightRatio: 1.0,
        rPhPro: 3.0,
        rPhRetro: 3.0,
      };
    }

    const r1 = photonOrbitPrograde(absA);
    const r2 = photonOrbitRetrograde(absA);
    const upper = [];
    const lower = [];

    for (let i = 0; i <= samples; i++) {
      // Cluster samples gently near edges for smooth D-shape corner
      const t = i / samples;
      const r = r1 + (r2 - r1) * (0.5 - 0.5 * Math.cos(t * Math.PI));
      const a2 = absA * absA;
      const rm1 = r - 1.0;
      const xi = -(r * r * (r - 3.0) + a2 * (r + 1.0)) / (absA * rm1);
      const eta = -(r * r * r * (r * (r - 3.0) * (r - 3.0) - 4.0 * a2)) / (a2 * rm1 * rm1);
      const b2 = eta + a2 * cosT * cosT - xi * xi * cotT * cotT;
      if (b2 >= -1e-6) {
        const alpha = -xi / sinT;
        const beta = Math.sqrt(Math.max(b2, 0.0));
        upper.push({ alpha, beta });
        lower.push({ alpha, beta: -beta });
      }
    }

    // Handle nearly pure polar view where numerical b2 range gets tiny
    if (upper.length < 6) {
      // Solve r^3 - 3 r^2 + a^2 r + a^2 = 0 for polar spherical photon orbit
      let lo = r1, hi = r2;
      for (let k = 0; k < 60; k++) {
        const mid = 0.5 * (lo + hi);
        const f = mid * mid * (mid - 3.0) + absA * absA * (mid + 1.0);
        if (f < 0) lo = mid;
        else hi = mid;
      }
      const rPol = 0.5 * (lo + hi);
      const rm1 = rPol - 1.0;
      const etaPol = -(rPol * rPol * rPol * (rPol * (rPol - 3.0) * (rPol - 3.0) - 4.0 * absA * absA)) / (absA * absA * rm1 * rm1);
      const rad = Math.sqrt(Math.max(etaPol + absA * absA, 0.0));
      const pts = [];
      for (let i = 0; i < samples; i++) {
        const phi = (i / samples) * Math.PI * 2.0;
        pts.push({ alpha: rad * Math.cos(phi), beta: rad * Math.sin(phi) });
      }
      return {
        points: pts,
        minAlpha: -rad,
        maxAlpha: rad,
        maxBeta: rad,
        centerShift: 0,
        widthHeightRatio: 1.0,
        rPhPro: r1,
        rPhRetro: r2,
      };
    }

    const pts = upper.concat(lower.reverse());
    let minA = Infinity, maxA = -Infinity, maxB = 0;
    for (const p of pts) {
      if (p.alpha < minA) minA = p.alpha;
      if (p.alpha > maxA) maxA = p.alpha;
      if (Math.abs(p.beta) > maxB) maxB = Math.abs(p.beta);
    }
    const width = maxA - minA;
    const height = 2.0 * maxB;
    return {
      points: pts,
      minAlpha: minA,
      maxAlpha: maxA,
      maxBeta: maxB,
      centerShift: 0.5 * (minA + maxA),
      widthHeightRatio: height > 1e-6 ? width / height : 1.0,
      rPhPro: r1,
      rPhRetro: r2,
    };
  }

  // Exact ray initialization from observer tetrad & camera direction (returns { state, pt, pContra })
  // Matches the shader's ray initialization equation identically
  function initRayFromTetrad(pos, tetrad, ndcDir) {
    // ndcDir is unit vector in observer sky frame (right, up, forward)
    const { e0, e1, e2, e3, g } = tetrad;
    // Future-directed photon arriving from ndcDir has spatial propagation -ndcDir
    const pContra = [
      e0[0] - ndcDir[0] * e1[0] - ndcDir[1] * e2[0] - ndcDir[2] * e3[0],
      e0[1] - ndcDir[0] * e1[1] - ndcDir[1] * e2[1] - ndcDir[2] * e3[1],
      e0[2] - ndcDir[0] * e1[2] - ndcDir[1] * e2[2] - ndcDir[2] * e3[2],
      e0[3] - ndcDir[0] * e1[3] - ndcDir[1] * e2[3] - ndcDir[2] * e3[3],
    ];
    const pCov = lowerIndex4(g, pContra);
    return {
      state: [pos[0], pos[1], pos[2], pCov[1], pCov[2], pCov[3]],
      pt: pCov[0],
      pContra,
    };
  }

  // CPU 64-bit trace for verification using the exact same equations & RK4 scheme as WebGL2 shader
  function traceNullRayCPU(state0, pt, a, opts) {
    const rEscape = opts.rEscape || 200.0;
    const rStop = opts.rStop !== undefined ? opts.rStop : rPlus(a) * 1.005;
    const maxSteps = opts.maxSteps || 1200;
    const stepScale = opts.stepScale || 0.055;
    const sign = opts.forward ? 1.0 : -1.0;
    const rp = rPlus(a);
    let state = state0.slice();
    const q0 = conservedQuantities(state, pt, a);

    let maxErrE = 0.0;
    let maxErrL = 0.0;
    let maxErrQ = 0.0;
    let maxErrH = 0.0;
    let captured = false;
    let steps = 0;

    // Reference scales to handle Lz ~ 0 or Q ~ 0 cleanly
    const E0 = Math.max(Math.abs(q0.E), 1e-12);
    const LScale = Math.max(Math.abs(q0.Lz), E0);
    const QScale = Math.max(Math.abs(q0.Q), E0 * E0);

    let minR = q0.r;
    for (let i = 0; i < maxSteps; i++) {
      steps++;
      const d = kerrSchildData(state[0], state[1], state[2], a);
      if (d.r < minR) minR = d.r;
      if (d.r <= rStop) {
        captured = true;
        break;
      }

      const rhs = geodesicRHS(state, pt, a);
      const outDot = sign * (state[0] * rhs[0] + state[1] * rhs[1] + state[2] * rhs[2]);
      if (d.r >= rEscape && outDot > 0.0) {
        break;
      }

      const pMag = Math.max(Math.hypot(state[3], state[4], state[5]), 1e-4);
      const dpMag = Math.hypot(rhs[3], rhs[4], rhs[5]);
      const vMag = Math.max(Math.hypot(rhs[0], rhs[1], rhs[2]), 1e-4);

      if (pMag > 160.0 && d.r < rp * 1.15) {
        captured = true;
        break;
      }

      const dist = d.r > rp * 1.02
        ? Math.max(d.r - 0.56 * rp, 0.06)
        : Math.max(0.04 * d.r, 0.02);
      const hSpace = (stepScale * dist) / vMag;
      const hMom = (stepScale * 0.9 * pMag) / Math.max(dpMag, 1e-4);
      let hMag = Math.min(hSpace, hMom);
      if (opts.maxStep) hMag = Math.min(hMag, opts.maxStep);
      // Speed up gently in weak far field
      if (d.r > 25.0) hMag = Math.max(hMag, (0.08 * d.r) / vMag);
      if (opts.maxStepFar) hMag = Math.min(hMag, opts.maxStepFar);
      hMag = Math.max(hMag, opts.minStep || 1e-5);

      state = rk4Step(state, pt, a, sign * hMag);

      if (opts.trackConservation) {
        const q = conservedQuantities(state, pt, a);
        const p2 = state[3] * state[3] + state[4] * state[4] + state[5] * state[5];
        const eE = Math.abs(q.E - q0.E) / E0;
        const eL = Math.abs(q.Lz - q0.Lz) / LScale;
        const eQ = Math.abs(q.Q - q0.Q) / QScale;
        const eH = Math.abs(q.Hval) / (E0 * E0 + p2);
        if (eE > maxErrE) maxErrE = eE;
        if (eL > maxErrL) maxErrL = eL;
        if (eQ > maxErrQ) maxErrQ = eQ;
        if (eH > maxErrH) maxErrH = eH;
      }
    }

    const rhsEnd = geodesicRHS(state, pt, a);
    // Outgoing ray direction toward distant source = sign * dx/dlambda
    const vx = sign * rhsEnd[0], vy = sign * rhsEnd[1], vz = sign * rhsEnd[2];
    const vLen = Math.hypot(vx, vy, vz) || 1.0;

    return {
      state,
      dir: [vx / vLen, vy / vLen, vz / vLen],
      captured,
      steps,
      minR,
      q0,
      maxErrE,
      maxErrL,
      maxErrQ,
      maxErrH,
    };
  }

  // Exact numerical marginal-stability check for ISCO using Kerr-Schild metric directly
  function findIscoNumerical(a, prograde = true) {
    const absA = clamp(Math.abs(a), 0, 0.998);
    const sign = prograde ? 1.0 : -1.0;
    function orbitalEnergy(r) {
      const omega = (sign * Math.sqrt(M)) / (Math.pow(r, 1.5) + sign * absA * Math.sqrt(M));
      const xyR = Math.sqrt(r * r + absA * absA);
      const { g } = metricCovariant(xyR, 0.0, 0.0, absA);
      const v = [1.0, 0.0, omega * xyR, 0.0];
      const vv = dot4(g, v, v);
      if (vv >= -1e-12) return Infinity;
      const ut = 1.0 / Math.sqrt(-vv);
      const uCov = lowerIndex4(g, [ut, 0.0, ut * omega * xyR, 0.0]);
      return -uCov[0];
    }
    // Golden-section search for minimum of specific energy E(r)
    const rPh = prograde ? photonOrbitPrograde(absA) : photonOrbitRetrograde(absA);
    let lo = rPh + 0.05;
    let hi = 14.0;
    const gr = (Math.sqrt(5.0) - 1.0) * 0.5;
    let c = hi - gr * (hi - lo);
    let d = lo + gr * (hi - lo);
    let fc = orbitalEnergy(c);
    let fd = orbitalEnergy(d);
    for (let i = 0; i < 80; i++) {
      if (fc < fd) {
        hi = d;
        d = c;
        fd = fc;
        c = hi - gr * (hi - lo);
        fc = orbitalEnergy(c);
      } else {
        lo = c;
        c = d;
        fc = fd;
        d = lo + gr * (hi - lo);
        fd = orbitalEnergy(d);
      }
    }
    return 0.5 * (lo + hi);
  }

  global.KerrPhysics = {
    M,
    clamp,
    rPlus,
    rMinus,
    rErgo,
    photonOrbitPrograde,
    photonOrbitRetrograde,
    iscoRadius,
    kerrSchildData,
    metricCovariant,
    dot4,
    lowerIndex4,
    geodesicRHS,
    rk4Step,
    conservedQuantities,
    buildTetrad,
    zamoFourVelocity,
    freeObserverFourVelocity,
    circularObserverState,
    createInfallingObserver,
    stepInfallingObserver,
    kerrShadowCurve,
    initRayFromTetrad,
    traceNullRayCPU,
    findIscoNumerical,
  };
})(window);
