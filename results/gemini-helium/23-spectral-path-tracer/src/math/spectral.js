// Physical spectral math: CIE 1931 2-deg CMFs, Sellmeier glass dispersion,
// Planckian blackbody / D65 daylight SPD, and optical verification helpers.

export const LAMBDA_MIN = 380.0;
export const LAMBDA_MAX = 720.0;
export const LAMBDA_SPAN = LAMBDA_MAX - LAMBDA_MIN;

// Wyman, Sloan, and Shirley (2013) multi-lobe analytic fit to CIE 1931 2° CMFs
export function cieX(wl) {
  const t1 = (wl - 442.0) * (wl < 442.0 ? 0.0624 : 0.0374);
  const t2 = (wl - 599.8) * (wl < 599.8 ? 0.0264 : 0.0323);
  const t3 = (wl - 501.1) * (wl < 501.1 ? 0.0490 : 0.0382);
  return (
    0.362 * Math.exp(-0.5 * t1 * t1) +
    1.056 * Math.exp(-0.5 * t2 * t2) -
    0.065 * Math.exp(-0.5 * t3 * t3)
  );
}

export function cieY(wl) {
  const t1 = (wl - 568.8) * (wl < 568.8 ? 0.0213 : 0.0247);
  const t2 = (wl - 530.9) * (wl < 530.9 ? 0.0613 : 0.0322);
  return 0.821 * Math.exp(-0.5 * t1 * t1) + 0.286 * Math.exp(-0.5 * t2 * t2);
}

export function cieZ(wl) {
  const t1 = (wl - 437.0) * (wl < 437.0 ? 0.0845 : 0.0278);
  const t2 = (wl - 459.0) * (wl < 459.0 ? 0.0385 : 0.0725);
  return 1.217 * Math.exp(-0.5 * t1 * t1) + 0.681 * Math.exp(-0.5 * t2 * t2);
}

// Compute exact numerical integrals ∫_380^720 CMF(λ) dλ for unbiased normalization
export function computeCMFIntegrals(steps = 1700) {
  const d = LAMBDA_SPAN / steps;
  let ix = 0, iy = 0, iz = 0;
  for (let i = 0; i < steps; i++) {
    const wl = LAMBDA_MIN + (i + 0.5) * d;
    ix += cieX(wl) * d;
    iy += cieY(wl) * d;
    iz += cieZ(wl) * d;
  }
  return { x: ix, y: iy, z: iz };
}

export const CMF_INTEGRALS = computeCMFIntegrals(1700);
export const CMF_Y_NORM = CMF_INTEGRALS.y;

// Physical Sellmeier dispersion constants (wavelength in micrometers)
// n^2(λ) = 1 + Σ B_i λ^2 / (λ^2 - C_i)
export const GLASS_SELLMEIER = {
  // Schott N-BK7 borosilicate crown glass (nd ≈ 1.5168, Vd ≈ 64.17)
  BK7: {
    name: 'Schott N-BK7',
    B: [1.03961212, 0.231792344, 1.01046945],
    C: [0.00600069867, 0.0200179144, 103.560653],
  },
  // Schott N-SF11 dense flint glass (nd ≈ 1.78472, Vd ≈ 25.68) - vivid prism dispersion!
  SF11: {
    name: 'Schott N-SF11',
    B: [1.73759695, 0.313747346, 1.89878101],
    C: [0.013188707, 0.0623068142, 155.23629],
  },
  // Diamond (Peter 1923, nd ≈ 2.417, Vd ≈ 55.3)
  DIAMOND: {
    name: 'Diamond (C)',
    B: [4.3356, 0.3306, 0.0],
    C: [0.1060 * 0.1060, 0.1750 * 0.1750, 1.0],
  },
  // Water / Soap Base (Daimon & Masumura 2007 approximation, nd ≈ 1.333)
  WATER: {
    name: 'Water / Soap',
    B: [0.56840277565, 0.17261773912, 0.02086189578],
    C: [0.0051018297121, 0.018211539362, 0.026207222932],
  },
  // Fused Silica / Crown alternative
  FUSED_SILICA: {
    name: 'Fused Silica',
    B: [0.6961663, 0.4079426, 0.8974794],
    C: [0.00467914826, 0.0135120631, 97.9340025],
  },
};

export function sellmeierIOR(wlNm, glass = GLASS_SELLMEIER.SF11) {
  const l = wlNm * 1e-3;
  const l2 = l * l;
  let n2 = 1.0;
  for (let i = 0; i < 3; i++) {
    if (glass.B[i] !== 0) {
      n2 += (glass.B[i] * l2) / (l2 - glass.C[i]);
    }
  }
  return Math.sqrt(Math.max(1.0, n2));
}

// Analytic prism minimum/general deviation angle (degrees)
// Apex angle A (radians), incidence angle theta1 from first face normal (radians)
export function analyticPrismDeviationDeg(wlNm, apexDeg = 60.0, theta1Deg = 48.0, glass = GLASS_SELLMEIER.SF11) {
  const n = sellmeierIOR(wlNm, glass);
  const A = (apexDeg * Math.PI) / 180.0;
  const t1 = (theta1Deg * Math.PI) / 180.0;
  const sinT2 = Math.sin(t1) / n;
  if (Math.abs(sinT2) > 1.0) return NaN;
  const t2 = Math.asin(sinT2);
  const t3 = A - t2;
  const sinT4 = n * Math.sin(t3);
  if (Math.abs(sinT4) > 1.0) return NaN; // Total internal reflection
  const t4 = Math.asin(sinT4);
  const delta = t1 + t4 - A;
  return {
    wlNm,
    n,
    theta1Deg,
    theta2Deg: (t2 * 180.0) / Math.PI,
    theta3Deg: (t3 * 180.0) / Math.PI,
    theta4Deg: (t4 * 180.0) / Math.PI,
    deviationDeg: (delta * 180.0) / Math.PI,
  };
}

// Exact XYZ -> linear sRGB (Rec. 709, D65) matrix check
export function xyzToLinearSRGB(x, y, z) {
  return [
    3.2404542 * x - 1.5371385 * y - 0.4985314 * z,
    -0.9692660 * x + 1.8760108 * y + 0.0415560 * z,
    0.0556434 * x - 0.2040259 * y + 1.0572252 * z,
  ];
}

// Planckian blackbody SPD normalized so peak or Y-luminance equals 1.0
export function planckSPD(wlNm, kelvin) {
  const l = wlNm * 1e-9;
  const h = 6.62607015e-34;
  const c = 2.99792458e8;
  const k = 1.380649e-23;
  const c1 = 2.0 * h * c * c;
  const c2 = (h * c) / k;
  const denom = Math.exp(Math.min(80, c2 / (l * Math.max(1000, kelvin)))) - 1.0;
  return c1 / (Math.pow(l, 5) * denom);
}

// Precompute normalization factor for Planck blackbody at a given Kelvin so ∫ SPD(λ) y_bar(λ) dλ / Y_norm = 1
export function planckYNorm(kelvin, steps = 170) {
  const d = LAMBDA_SPAN / steps;
  let sum = 0;
  for (let i = 0; i < steps; i++) {
    const wl = LAMBDA_MIN + (i + 0.5) * d;
    sum += planckSPD(wl, kelvin) * cieY(wl) * d;
  }
  return sum / CMF_Y_NORM;
}

// Reference optical metal spectral tables (Johnson & Christy 1972 / Rakic)
// Sampled every 34 nm across 380..720 nm (11 points)
export const METAL_TABLES = {
  // Gold (Au) - rich warm yellow/amber metal
  GOLD: {
    eta: [1.66, 1.54, 1.46, 1.25, 0.72, 0.35, 0.24, 0.19, 0.16, 0.14, 0.13],
    k:   [1.95, 1.94, 1.91, 1.83, 1.97, 2.48, 2.97, 3.39, 3.74, 4.02, 4.26],
  },
  // Copper (Cu) - deep warm rose-bronze
  COPPER: {
    eta: [1.34, 1.24, 1.18, 1.14, 1.10, 0.90, 0.45, 0.28, 0.23, 0.21, 0.21],
    k:   [2.02, 2.13, 2.27, 2.42, 2.55, 2.66, 2.91, 3.30, 3.67, 4.00, 4.30],
  },
  // Silver (Ag) - bright neutral mirror metal
  SILVER: {
    eta: [0.05, 0.05, 0.04, 0.05, 0.05, 0.05, 0.05, 0.05, 0.04, 0.04, 0.04],
    k:   [1.86, 2.28, 2.66, 3.00, 3.32, 3.62, 3.91, 4.18, 4.44, 4.68, 4.91],
  },
};
