// CPU float64 Kerr-Schild general relativity physics engine.
// Coordinate system: Ingoing Cartesian Kerr-Schild (t, x, y, z), G = c = M = 1, signature (-,+,+,+).
// Metric: g_{mu nu} = eta_{mu nu} + 2 H l_mu l_nu, g^{mu nu} = eta^{mu nu} - 2 H l^mu l^nu.
// Regular across both the future event horizon r_+ and the polar axis theta = 0, pi.

(function (global) {
  'use strict';

  const KerrPhysics = {};

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  KerrPhysics.horizonRadii = function (a) {
    const disc = Math.sqrt(Math.max(0, 1 - a * a));
    return { rPlus: 1 + disc, rMinus: 1 - disc };
  };

  // Bardeen-Press-Teukolsky (1972) exact Kerr equatorial ISCO
  KerrPhysics.computeISCO = function (a, prograde = true) {
    const absA = clamp(Math.abs(a), 0, 0.999999);
    const cbrt1mA2 = Math.cbrt(1 - absA * absA);
    const z1 = 1 + cbrt1mA2 * (Math.cbrt(1 + absA) + Math.cbrt(1 - absA));
    const z2 = Math.sqrt(3 * absA * absA + z1 * z1);
    const sign = prograde ? 1 : -1;
    return 3 + z2 - sign * Math.sqrt(Math.max(0, (3 - z1) * (3 + z1 + 2 * z2)));
  };

  // Exact equatorial photon orbit radii (prograde & retrograde)
  KerrPhysics.equatorialPhotonOrbits = function (a) {
    const ca = clamp(a, -0.999999, 0.999999);
    const rPro = 2 * (1 + Math.cos((2 / 3) * Math.acos(-ca)));
    const rRetro = 2 * (1 + Math.cos((2 / 3) * Math.acos(ca)));
    return { rPro, rRetro };
  };

  // Evaluate Kerr-Schild radius r and metric components at (x, y, z)
  // Scaled by 1/R to avoid r^4 overflow even at R = 10^8 M.
  KerrPhysics.evalMetric = function (x, y, z, a) {
    const R = Math.hypot(x, y, z);
    if (R < 1e-12) {
      return { r: 1e-6, u: 1e6, au: a * 1e6, c: 0, auc: 0, q: 1, s1: 1, invS: 1, H: 1e6, lx: 1, ly: 0, lz: 0 };
    }
    const sa = a / R;
    const sz = z / R;
    const rho2 = 1 - sa * sa;
    const disc = Math.sqrt(rho2 * rho2 + 4 * sa * sa * sz * sz);
    const r = Math.max(1e-7, R * Math.sqrt(Math.max(0, 0.5 * (rho2 + disc))));
    const u = 1 / r;
    const au = a * u;
    const c = z * u;
    const auc = au * c;
    const q = 1 + auc * auc;
    const s1 = 1 + au * au;
    const invS = (u * u) / s1;
    const H = u / q; // M = 1
    const lx = (u * x + au * u * y) / s1;
    const ly = (u * y - au * u * x) / s1;
    const lz = c;
    return { r, u, au, c, auc, q, s1, invS, H, lx, ly, lz };
  };

  // Lower a contravariant 4-vector v^mu -> v_mu = g_{mu nu} v^nu
  KerrPhysics.lowerVector = function (v, x, y, z, a) {
    const k = KerrPhysics.evalMetric(x, y, z, a);
    const lv = v[0] + k.lx * v[1] + k.ly * v[2] + k.lz * v[3];
    const f = 2 * k.H * lv;
    return [-v[0] + f, v[1] + f * k.lx, v[2] + f * k.ly, v[3] + f * k.lz];
  };

  // Raise a covariant 4-vector p_mu -> p^mu = g^{mu nu} p_nu
  KerrPhysics.raiseVector = function (p, x, y, z, a) {
    const k = KerrPhysics.evalMetric(x, y, z, a);
    const lp = -p[0] + k.lx * p[1] + k.ly * p[2] + k.lz * p[3];
    const f = 2 * k.H * lp;
    return [-p[0] + f, p[1] - f * k.lx, p[2] - f * k.ly, p[3] - f * k.lz];
  };

  // Metric inner product g_{mu nu} u^mu v^nu
  KerrPhysics.metricDot = function (uVec, vVec, x, y, z, a) {
    const vd = KerrPhysics.lowerVector(vVec, x, y, z, a);
    return uVec[0] * vd[0] + uVec[1] * vd[1] + uVec[2] * vd[2] + uVec[3] * vd[3];
  };

  // Geodesic Hamiltonian H = 1/2 g^{mu nu} p_mu p_nu (0 for null, -1/2 for unit-mass timelike)
  KerrPhysics.hamiltonian = function (state, a, p0) {
    const [x, y, z, px, py, pz] = state;
    const k = KerrPhysics.evalMetric(x, y, z, a);
    const lp = -p0 + k.lx * px + k.ly * py + k.lz * pz;
    return 0.5 * (-p0 * p0 + px * px + py * py + pz * pz) - k.H * lp * lp;
  };

  // Reconstruct exact null-shell energy E_null = -p0 from current (x, y, z, px, py, pz)
  // Solves g^{mu nu} p_mu p_nu = 0 for E = -p0 > 0 (or sign-matched branch).
  KerrPhysics.nullShellEnergy = function (state, a, refP0) {
    const [x, y, z, px, py, pz] = state;
    const k = KerrPhysics.evalMetric(x, y, z, a);
    const lps = k.lx * px + k.ly * py + k.lz * pz;
    const p2 = px * px + py * py + pz * pz;
    const A = 0.5 + k.H;
    const B = 2 * k.H * lps;
    const C = k.H * lps * lps - 0.5 * p2;
    const disc = Math.sqrt(Math.max(0, B * B - 4 * A * C));
    const E1 = (-B + disc) / (2 * A);
    const E2 = (-B - disc) / (2 * A);
    const refE = -refP0;
    return Math.abs(E1 - refE) <= Math.abs(E2 - refE) ? E1 : E2;
  };

  // Conserved axial angular momentum Lz = x p_y - y p_x
  KerrPhysics.angularMomentumLz = function (state) {
    return state[0] * state[4] - state[1] * state[3];
  };

  // Exact pole-regular Carter constant Q for null geodesics (mu = 0) in Cartesian KS coordinates
  KerrPhysics.carterQ = function (state, a, p0) {
    const [x, y, z, px, py, pz] = state;
    const k = KerrPhysics.evalMetric(x, y, z, a);
    const c2 = k.c * k.c;
    const r2 = k.r * k.r;
    return (
      c2 * (r2 + a * a) * (px * px + py * py) -
      2 * z * (x * px + y * py) * pz +
      (r2 - z * z) * pz * pz -
      a * a * p0 * p0 * c2
    );
  };

  // Exact Hamilton equations RHS for both null and timelike geodesics in Cartesian Kerr-Schild.
  // Since dH/dt = 0, p_0 = -E is identically constant along every geodesic.
  KerrPhysics.rhs = function (state, a, p0) {
    const x = state[0], y = state[1], z = state[2];
    const px = state[3], py = state[4], pz = state[5];
    const k = KerrPhysics.evalMetric(x, y, z, a);

    const lp = -p0 + k.lx * px + k.ly * py + k.lz * pz;
    const twoHlp = 2 * k.H * lp;

    const dx = px - twoHlp * k.lx;
    const dy = py - twoHlp * k.ly;
    const dz = pz - twoHlp * k.lz;

    const dr_dx = (x * k.u) / k.q;
    const dr_dy = (y * k.u) / k.q;
    const dr_dz = (z * k.u * k.s1) / k.q;

    const hCoeff = (k.H * k.u * (3 * k.auc * k.auc - 1)) / k.q;
    const dH_dx = hCoeff * dr_dx;
    const dH_dy = hCoeff * dr_dy;
    const dH_dz = hCoeff * dr_dz - (2 * k.H * k.au * k.au * k.c * k.u) / k.q;

    const Cr =
      (px * (x - 2 * k.r * k.lx) + py * (y - 2 * k.r * k.ly)) * k.invS -
      pz * k.lz * k.u;
    const pl_dx = (k.r * px - a * py) * k.invS + Cr * dr_dx;
    const pl_dy = (a * px + k.r * py) * k.invS + Cr * dr_dy;
    const pl_dz = pz * k.u + Cr * dr_dz;

    const lp2 = lp * lp;
    const dpx = lp2 * dH_dx + twoHlp * pl_dx;
    const dpy = lp2 * dH_dy + twoHlp * pl_dy;
    const dpz = lp2 * dH_dz + twoHlp * pl_dz;

    return [dx, dy, dz, dpx, dpy, dpz];
  };

  // Single 4th-order Runge-Kutta step
  KerrPhysics.rk4Step = function (state, a, p0, h) {
    const k1 = KerrPhysics.rhs(state, a, p0);
    const s2 = [
      state[0] + 0.5 * h * k1[0], state[1] + 0.5 * h * k1[1], state[2] + 0.5 * h * k1[2],
      state[3] + 0.5 * h * k1[3], state[4] + 0.5 * h * k1[4], state[5] + 0.5 * h * k1[5],
    ];
    const k2 = KerrPhysics.rhs(s2, a, p0);
    const s3 = [
      state[0] + 0.5 * h * k2[0], state[1] + 0.5 * h * k2[1], state[2] + 0.5 * h * k2[2],
      state[3] + 0.5 * h * k2[3], state[4] + 0.5 * h * k2[4], state[5] + 0.5 * h * k2[5],
    ];
    const k3 = KerrPhysics.rhs(s3, a, p0);
    const s4 = [
      state[0] + h * k3[0], state[1] + h * k3[1], state[2] + h * k3[2],
      state[3] + h * k3[3], state[4] + h * k3[4], state[5] + h * k3[5],
    ];
    const k4 = KerrPhysics.rhs(s4, a, p0);
    const h6 = h / 6;
    return [
      state[0] + h6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]),
      state[1] + h6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]),
      state[2] + h6 * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]),
      state[3] + h6 * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3]),
      state[4] + h6 * (k1[4] + 2 * k2[4] + 2 * k3[4] + k4[4]),
      state[5] + h6 * (k1[5] + 2 * k2[5] + 2 * k3[5] + k4[5]),
    ];
  };

  // Convert Boyer-Lindquist-like spherical (r, theta, phi) to Cartesian Kerr-Schild (x, y, z)
  // Using x = (r cos phi + a sin phi) sin theta, y = (r sin phi - a cos phi) sin theta, z = r cos theta
  KerrPhysics.blToCartesianKS = function (r, theta, phi, a) {
    const st = Math.sin(theta);
    const ct = Math.cos(theta);
    const cp = Math.cos(phi);
    const sp = Math.sin(phi);
    return [
      (r * cp + a * sp) * st,
      (r * sp - a * cp) * st,
      r * ct,
    ];
  };

  // ZAMO 4-velocity at (x, y, z) for any point outside the outer event horizon r > r_+
  // Locally non-rotating observer (L_z = 0, dr = dtheta = 0): u^mu = alpha^{-1} (1, -omega y, omega x, 0)
  KerrPhysics.zamoFourVelocity = function (x, y, z, a) {
    const k = KerrPhysics.evalMetric(x, y, z, a);
    const rhoCyl2 = x * x + y * y;
    // Exact metric components along partial_t = (1,0,0,0) and partial_phi = (0,-y,x,0)
    const g_tt = -1 + 2 * k.H;
    const phiDotL = -y * k.lx + x * k.ly;
    const g_tphi = 2 * k.H * phiDotL;
    const g_phiphi = rhoCyl2 + 2 * k.H * phiDotL * phiDotL;
    const omega = g_phiphi > 1e-12 ? -g_tphi / g_phiphi : 0;
    const v = [1, -omega * y, omega * x, 0];
    const norm2 = -KerrPhysics.metricDot(v, v, x, y, z, a);
    const alpha = Math.sqrt(Math.max(1e-10, norm2));
    return {
      u: [v[0] / alpha, v[1] / alpha, v[2] / alpha, 0],
      omega,
      alpha,
    };
  };

  // Circular equatorial geodesic 4-velocity (r >= r_ph, prograde default)
  KerrPhysics.circularOrbitFourVelocity = function (x, y, z, a, prograde = true) {
    const k = KerrPhysics.evalMetric(x, y, z, a);
    const s = prograde ? 1 : -1;
    const omega = s / (Math.pow(k.r, 1.5) + s * a);
    const v = [1, -omega * y, omega * x, 0];
    const norm2 = -KerrPhysics.metricDot(v, v, x, y, z, a);
    if (norm2 <= 1e-10) {
      return null;
    }
    const ut = 1 / Math.sqrt(norm2);
    const u = [ut, -ut * omega * y, ut * omega * x, 0];
    // Compute local 3-velocity magnitude relative to ZAMO: gamma = -g(u, u_zamo)
    const zamo = KerrPhysics.zamoFourVelocity(x, y, z, a);
    const gamma = Math.max(1, -KerrPhysics.metricDot(u, zamo.u, x, y, z, a));
    const beta = Math.sqrt(Math.max(0, 1 - 1 / (gamma * gamma)));
    return { u, omega, gamma, beta };
  };

  // Build an exact metric-orthonormal tetrad {e0, e1, e2, e3} at (x, y, z)
  // e0 = uObs (timelike, g(e0,e0)=-1), e1 = right, e2 = up, e3 = forward (spacelike, g(ei,ej)=delta_ij).
  KerrPhysics.buildOrthonormalTetrad = function (x, y, z, a, uObs, seedRight, seedUp, seedFwd) {
    // Re-normalize uObs cleanly
    const n0 = Math.sqrt(Math.max(1e-12, -KerrPhysics.metricDot(uObs, uObs, x, y, z, a)));
    const e0 = [uObs[0] / n0, uObs[1] / n0, uObs[2] / n0, uObs[3] / n0];

    // Order: orthogonalize forward first, then right, then up (keeps forward exact along view direction!)
    function projectOut(vec, basis, sign) {
      const proj = KerrPhysics.metricDot(vec, basis, x, y, z, a) * sign;
      return [
        vec[0] - proj * basis[0],
        vec[1] - proj * basis[1],
        vec[2] - proj * basis[2],
        vec[3] - proj * basis[3],
      ];
    }

    function normalizeSpacelike(vec) {
      const n2 = KerrPhysics.metricDot(vec, vec, x, y, z, a);
      const n = Math.sqrt(Math.max(1e-12, n2));
      return [vec[0] / n, vec[1] / n, vec[2] / n, vec[3] / n];
    }

    let f = [0, seedFwd[0], seedFwd[1], seedFwd[2]];
    f = projectOut(f, e0, -1);
    const e3 = normalizeSpacelike(f);

    let r = [0, seedRight[0], seedRight[1], seedRight[2]];
    r = projectOut(r, e0, -1);
    r = projectOut(r, e3, 1);
    const e1 = normalizeSpacelike(r);

    let u = [0, seedUp[0], seedUp[1], seedUp[2]];
    u = projectOut(u, e0, -1);
    u = projectOut(u, e3, 1);
    u = projectOut(u, e1, 1);
    const e2 = normalizeSpacelike(u);

    return { e0, e1, e2, e3 };
  };

  // Compute exact Bardeen (1973) analytical Kerr shadow contour on the sky plane (alpha, beta) in units of M.
  // Screen sign convention: alpha = -xi / sin(theta0) so prograde (xi > 0) sits on the LEFT (alpha < 0).
  KerrPhysics.bardeenShadowContour = function (a, thetaObsRad, numSamples = 180) {
    const sinT = Math.max(1e-4, Math.sin(thetaObsRad));
    const cosT = Math.cos(thetaObsRad);
    const cotT = cosT / sinT;
    const absA = Math.abs(a);

    if (absA < 1e-4) {
      const rCrit = Math.sqrt(27);
      const pts = [];
      for (let i = 0; i <= numSamples; i++) {
        const ang = (i / numSamples) * Math.PI * 2;
        pts.push({ alpha: rCrit * Math.cos(ang), beta: rCrit * Math.sin(ang) });
      }
      return {
        points: pts,
        alphaMin: -rCrit,
        alphaMax: rCrit,
        betaMax: rCrit,
        shiftX: 0,
        flattening: 0,
      };
    }

    const { rPro, rRetro } = KerrPhysics.equatorialPhotonOrbits(absA);

    function betaSq(r) {
      const rm1 = r - 1;
      const xi = -(r * r * r - 3 * r * r + absA * absA * r + absA * absA) / (absA * rm1);
      const eta = -(r * r * r * (r * r * r - 6 * r * r + 9 * r - 4 * absA * absA)) / (absA * absA * rm1 * rm1);
      const b2 = eta + absA * absA * cosT * cosT - xi * xi * cotT * cotT;
      return { xi, eta, b2 };
    }

    // Find bracket [rMin, rMax] inside [rPro, rRetro] where beta^2(r) >= 0
    let rStart = rPro;
    let rEnd = rRetro;
    const scanN = 400;
    let firstPos = -1;
    let lastPos = -1;
    for (let i = 0; i <= scanN; i++) {
      const r = rPro + (rRetro - rPro) * (i / scanN);
      if (betaSq(r).b2 >= 0) {
        if (firstPos < 0) firstPos = i;
        lastPos = i;
      }
    }
    if (firstPos < 0) {
      // Nearly pole-on fallback (exact circle at r_polar)
      const rMid = 0.5 * (rPro + rRetro);
      const rCirc = Math.sqrt(27 - 2 * absA * absA);
      const pts = [];
      for (let i = 0; i <= numSamples; i++) {
        const ang = (i / numSamples) * Math.PI * 2;
        pts.push({ alpha: rCirc * Math.cos(ang), beta: rCirc * Math.sin(ang) });
      }
      return { points: pts, alphaMin: -rCirc, alphaMax: rCirc, betaMax: rCirc, shiftX: 0, flattening: 0 };
    }

    // Refine exact roots rStart and rEnd by bisection
    if (firstPos > 0) {
      let lo = rPro + (rRetro - rPro) * ((firstPos - 1) / scanN);
      let hi = rPro + (rRetro - rPro) * (firstPos / scanN);
      for (let k = 0; k < 32; k++) {
        const mid = 0.5 * (lo + hi);
        if (betaSq(mid).b2 >= 0) hi = mid; else lo = mid;
      }
      rStart = hi;
    }
    if (lastPos < scanN) {
      let lo = rPro + (rRetro - rPro) * (lastPos / scanN);
      let hi = rPro + (rRetro - rPro) * ((lastPos + 1) / scanN);
      for (let k = 0; k < 32; k++) {
        const mid = 0.5 * (lo + hi);
        if (betaSq(mid).b2 >= 0) lo = mid; else hi = mid;
      }
      rEnd = lo;
    }

    const halfN = Math.floor(numSamples / 2);
    const upper = [];
    const lower = [];
    let alphaMin = Infinity, alphaMax = -Infinity, betaMax = 0;
    for (let i = 0; i <= halfN; i++) {
      // Cosine spacing concentrates points near the roots where beta -> 0
      const t = 0.5 * (1 - Math.cos((Math.PI * i) / halfN));
      const r = rStart + (rEnd - rStart) * t;
      const { xi, b2 } = betaSq(r);
      const alpha = -xi / sinT;
      const beta = Math.sqrt(Math.max(0, b2));
      if (alpha < alphaMin) alphaMin = alpha;
      if (alpha > alphaMax) alphaMax = alpha;
      if (beta > betaMax) betaMax = beta;
      upper.push({ alpha, beta });
      lower.push({ alpha, beta: -beta });
    }
    lower.reverse();
    const points = upper.concat(lower);
    const width = alphaMax - alphaMin;
    const height = 2 * betaMax;
    const shiftX = 0.5 * (alphaMin + alphaMax);
    const flattening = height > 1e-6 ? Math.max(0, 1 - width / height) : 0;

    return { points, alphaMin, alphaMax, betaMax, shiftX, flattening };
  };

  global.KerrPhysics = KerrPhysics;
})(typeof window !== 'undefined' ? window : globalThis);
