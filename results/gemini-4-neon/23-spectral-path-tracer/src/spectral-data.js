// Spectral Optical Data: CIE 1931 2° CMF (380-720nm, 5nm steps), CIE D65,
// Real Metal Complex Refractive Indices (Johnson & Christy / Rakic),
// Sellmeier Glass Dispersion Equations, and Spectral Pigment Reflectance Curves.

(function (global) {
  'use strict';

  const LAMBDA_MIN = 380;
  const LAMBDA_MAX = 720;
  const LAMBDA_STEP = 5;
  const NUM_SAMPLES = 69; // (720 - 380) / 5 + 1

  // Official CIE 1931 2-degree standard observer color matching functions
  // 380nm to 720nm in 5nm intervals: [x_bar, y_bar, z_bar]
  const CIE_1931_2DEG = [
    [0.001368, 0.000039, 0.006450], // 380
    [0.002236, 0.000064, 0.010550], // 385
    [0.004243, 0.000120, 0.020050], // 390
    [0.007650, 0.000217, 0.036210], // 395
    [0.014310, 0.000396, 0.067850], // 400
    [0.023190, 0.000640, 0.110200], // 405
    [0.043510, 0.001210, 0.207400], // 410
    [0.077630, 0.002180, 0.371300], // 415
    [0.134380, 0.004000, 0.645600], // 420
    [0.214770, 0.007300, 1.039050], // 425
    [0.283900, 0.011600, 1.385600], // 430
    [0.328500, 0.016840, 1.622960], // 435
    [0.348280, 0.023000, 1.747060], // 440
    [0.348060, 0.029800, 1.782600], // 445
    [0.336200, 0.038000, 1.772110], // 450
    [0.318700, 0.048000, 1.744100], // 455
    [0.290800, 0.060000, 1.669200], // 460
    [0.251100, 0.073900, 1.528100], // 465
    [0.195360, 0.090980, 1.287640], // 470
    [0.142100, 0.112600, 1.041900], // 475
    [0.095640, 0.139020, 0.812950], // 480
    [0.057950, 0.169300, 0.616200], // 485
    [0.032010, 0.208020, 0.465180], // 490
    [0.014700, 0.258600, 0.353300], // 495
    [0.004900, 0.323000, 0.272000], // 500
    [0.002400, 0.407300, 0.212300], // 505
    [0.009300, 0.503000, 0.158200], // 510
    [0.029100, 0.608200, 0.111700], // 515
    [0.063270, 0.710000, 0.078250], // 520
    [0.109600, 0.793200, 0.057250], // 525
    [0.165500, 0.862000, 0.042160], // 530
    [0.225750, 0.914850, 0.029840], // 535
    [0.290400, 0.954000, 0.020300], // 540
    [0.359700, 0.980300, 0.013400], // 545
    [0.433450, 0.994950, 0.008750], // 550
    [0.512050, 1.000000, 0.005750], // 555
    [0.594500, 0.995000, 0.003900], // 560
    [0.678400, 0.978600, 0.002750], // 565
    [0.762100, 0.952000, 0.002100], // 570
    [0.842500, 0.915400, 0.001800], // 575
    [0.916300, 0.870000, 0.001650], // 580
    [0.978600, 0.816300, 0.001400], // 585
    [1.026300, 0.757000, 0.001100], // 590
    [1.056700, 0.694900, 0.001000], // 595
    [1.062200, 0.631000, 0.000800], // 600
    [1.045600, 0.566800, 0.000600], // 605
    [1.002600, 0.503000, 0.000340], // 610
    [0.938400, 0.441200, 0.000240], // 615
    [0.854450, 0.381000, 0.000190], // 620
    [0.751400, 0.321000, 0.000100], // 625
    [0.642400, 0.265000, 0.000050], // 630
    [0.541900, 0.217000, 0.000030], // 635
    [0.447900, 0.175000, 0.000020], // 640
    [0.360800, 0.138200, 0.000010], // 645
    [0.283500, 0.107000, 0.000000], // 650
    [0.218700, 0.081600, 0.000000], // 655
    [0.164900, 0.061000, 0.000000], // 660
    [0.121200, 0.044580, 0.000000], // 665
    [0.087400, 0.032000, 0.000000], // 670
    [0.063600, 0.023200, 0.000000], // 675
    [0.046770, 0.017000, 0.000000], // 680
    [0.032900, 0.011920, 0.000000], // 685
    [0.022700, 0.008210, 0.000000], // 690
    [0.015840, 0.005723, 0.000000], // 695
    [0.011359, 0.004102, 0.000000], // 700
    [0.008111, 0.002929, 0.000000], // 705
    [0.005790, 0.002091, 0.000000], // 710
    [0.004109, 0.001484, 0.000000], // 715
    [0.002899, 0.001047, 0.000000], // 720
  ];

  // CIE Standard Illuminant D65 relative spectral power distribution (380-720nm, 5nm)
  const CIE_D65_RAW = [
    49.9755, 52.3118, 54.6482, 68.7015, 82.7549, 87.1204, 91.4860, 92.4589,
    93.4318, 90.0570, 86.6823, 95.7736, 104.865, 110.936, 117.008, 117.410,
    117.812, 116.336, 114.861, 115.392, 115.923, 112.367, 108.811, 109.082,
    109.354, 108.578, 107.802, 106.296, 104.790, 106.239, 107.689, 106.047,
    104.405, 104.225, 104.046, 102.023, 100.000, 98.1671, 96.3342, 96.0611,
    95.7880, 92.2368, 88.6856, 89.3459, 90.0062, 89.8026, 89.5991, 88.6489,
    87.6987, 85.4936, 83.2886, 83.4939, 83.6992, 81.8630, 80.0268, 80.1207,
    80.2146, 81.2462, 82.2778, 80.2810, 78.2842, 74.0027, 69.7213, 70.6652,
    71.6091, 72.9790, 74.3490, 67.9765, 61.6040,
  ];

  // Real Metal Complex Refractive Index tables (lambda_nm, eta, k) from Johnson & Christy (1972) / Rakic (1998)
  const METAL_TABLES = {
    // Gold (Au)
    gold: [
      [380, 1.66, 1.94], [400, 1.66, 1.95], [425, 1.62, 1.95], [450, 1.50, 1.88],
      [475, 1.24, 1.80], [500, 0.85, 1.84], [525, 0.56, 2.13], [550, 0.39, 2.48],
      [575, 0.29, 2.79], [600, 0.24, 3.09], [625, 0.20, 3.36], [650, 0.17, 3.60],
      [675, 0.15, 3.84], [700, 0.14, 4.06], [720, 0.14, 4.24],
    ],
    // Copper (Cu)
    copper: [
      [380, 1.32, 2.02], [400, 1.29, 2.12], [425, 1.25, 2.24], [450, 1.21, 2.38],
      [475, 1.18, 2.50], [500, 1.15, 2.56], [525, 1.10, 2.58], [550, 0.96, 2.58],
      [575, 0.65, 2.73], [600, 0.42, 3.07], [625, 0.30, 3.39], [650, 0.24, 3.68],
      [675, 0.21, 3.94], [700, 0.20, 4.19], [720, 0.20, 4.38],
    ],
    // Silver (Ag)
    silver: [
      [380, 0.055, 1.86], [400, 0.050, 2.07], [425, 0.045, 2.34], [450, 0.042, 2.61],
      [475, 0.045, 2.87], [500, 0.050, 3.13], [525, 0.052, 3.38], [550, 0.055, 3.62],
      [575, 0.058, 3.85], [600, 0.060, 4.08], [625, 0.062, 4.31], [650, 0.065, 4.53],
      [675, 0.067, 4.75], [700, 0.070, 4.96], [720, 0.072, 5.13],
    ],
    // Platinum / Dark Chrome (Pt)
    platinum: [
      [380, 1.66, 2.72], [400, 1.72, 2.86], [425, 1.79, 3.03], [450, 1.86, 3.20],
      [475, 1.93, 3.37], [500, 2.00, 3.53], [525, 2.07, 3.68], [550, 2.15, 3.83],
      [575, 2.22, 3.97], [600, 2.29, 4.11], [625, 2.36, 4.24], [650, 2.43, 4.37],
      [675, 2.50, 4.50], [700, 2.57, 4.63], [720, 2.62, 4.73],
    ],
    // Brushed Dark Anodized Titanium / Slate Metal
    titanium: [
      [380, 1.48, 2.12], [400, 1.56, 2.20], [425, 1.67, 2.30], [450, 1.76, 2.41],
      [475, 1.84, 2.52], [500, 1.91, 2.62], [525, 1.98, 2.71], [550, 2.05, 2.80],
      [575, 2.12, 2.88], [600, 2.19, 2.96], [625, 2.25, 3.03], [650, 2.31, 3.10],
      [675, 2.37, 3.17], [700, 2.42, 3.23], [720, 2.46, 3.28],
    ],
  };

  // Sellmeier dispersion presets: n^2(lambda_um) = 1 + sum(B_i * l^2 / (l^2 - C_i))
  const SELLMEIER_PRESETS = {
    0: {
      name: 'Schott SF11 (Dense Flint)',
      B: [1.73759695, 0.313747346, 1.89878101],
      C: [0.0131887070, 0.0623068142, 155.236294],
    },
    1: {
      name: 'Schott N-BK7 (Crown)',
      B: [1.03961212, 0.231792344, 1.01046945],
      C: [0.00600069867, 0.0200179144, 103.560653],
    },
    2: {
      name: 'Diamond (Type IIa)',
      B: [0.3306, 4.3356, 0.0],
      C: [0.030625, 0.011236, 0.0],
    },
    3: {
      name: 'Water / Soap Film',
      B: [0.5684027565, 0.1726177391, 0.02086189578],
      C: [0.005101829712, 0.01821153936, 0.02620722293],
    },
    4: {
      name: 'Mineral Oil Film',
      B: [1.182, 0.052, 0.0],
      C: [0.0115, 0.048, 0.0],
    },
    5: {
      name: 'Non-Dispersive Glass (n=1.5)',
      B: [1.25, 0.0, 0.0],
      C: [0.0, 0.0, 0.0],
    },
  };

  function sellmeierIOR(presetId, lambdaNm) {
    const p = SELLMEIER_PRESETS[presetId] || SELLMEIER_PRESETS[1];
    const l = lambdaNm * 1e-3; // micrometers
    const l2 = l * l;
    let n2 = 1.0;
    for (let i = 0; i < 3; i++) {
      if (p.B[i] !== 0) {
        n2 += (p.B[i] * l2) / (l2 - p.C[i]);
      }
    }
    return Math.sqrt(Math.max(1.0001, n2));
  }

  // Exact analytic prism deviation angle (in degrees) for equilateral/arbitrary apex angle A (degrees)
  // and incident angle theta1 (degrees) at wavelength lambdaNm for given Sellmeier preset
  function analyticPrismDeviationDeg(presetId, lambdaNm, apexDeg, theta1Deg) {
    const n = sellmeierIOR(presetId, lambdaNm);
    const A = (apexDeg * Math.PI) / 180;
    const t1 = (theta1Deg * Math.PI) / 180;
    const t1p = Math.asin(Math.sin(t1) / n);
    const t2p = A - t1p;
    const sinT2 = n * Math.sin(t2p);
    if (Math.abs(sinT2) > 1.0) return NaN; // Total internal reflection
    const t2 = Math.asin(sinT2);
    return ((t1 + t2 - A) * 180) / Math.PI;
  }

  function interpTable(table, lambdaNm) {
    if (lambdaNm <= table[0][0]) return [table[0][1], table[0][2]];
    const last = table[table.length - 1];
    if (lambdaNm >= last[0]) return [last[1], last[2]];
    for (let i = 0; i < table.length - 1; i++) {
      const a = table[i], b = table[i + 1];
      if (lambdaNm >= a[0] && lambdaNm <= b[0]) {
        const t = (lambdaNm - a[0]) / (b[0] - a[0]);
        return [a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])];
      }
    }
    return [last[1], last[2]];
  }

  // Compute trapezoidal integral of y_bar over [380, 720]nm
  let Y_INTEGRAL = 0;
  for (let i = 0; i < NUM_SAMPLES - 1; i++) {
    Y_INTEGRAL += 0.5 * (CIE_1931_2DEG[i][1] + CIE_1931_2DEG[i + 1][1]) * LAMBDA_STEP;
  }

  // Normalize D65 so (1 / Y_INTEGRAL) * integral(D65 * y_bar dlambda) == 1.0
  let d65YIntegral = 0;
  for (let i = 0; i < NUM_SAMPLES - 1; i++) {
    const f0 = CIE_D65_RAW[i] * CIE_1931_2DEG[i][1];
    const f1 = CIE_D65_RAW[i + 1] * CIE_1931_2DEG[i + 1][1];
    d65YIntegral += 0.5 * (f0 + f1) * LAMBDA_STEP;
  }
  const D65_NORM_SCALE = Y_INTEGRAL / d65YIntegral;
  const CIE_D65_NORM = CIE_D65_RAW.map((v) => v * D65_NORM_SCALE);

  // Smooth physical spectral reflectance curves (69 samples each) for gallery pigments
  // Smooth sigmoids / Gaussian lobes mimicking real architectural paints & stones
  function makeSpectralCurve(fn) {
    const out = new Float32Array(NUM_SAMPLES);
    for (let i = 0; i < NUM_SAMPLES; i++) {
      const l = LAMBDA_MIN + i * LAMBDA_STEP;
      out[i] = Math.max(0.0, Math.min(1.0, fn(l)));
    }
    return out;
  }

  function sigmoid(x) {
    return 1.0 / (1.0 + Math.exp(-x));
  }

  const PIGMENT_CURVES = {
    // 0: Pure White Furnace (exact 1.0 across all wavelengths)
    whiteFurnace: makeSpectralCurve(() => 1.0),
    // 1: Warm Gallery Plaster (Cornell white walls, soft limestone)
    plasterWhite: makeSpectralCurve((l) => 0.74 + 0.08 * sigmoid((l - 460) / 38)),
    // 2: Cornell Vermilion-Terracotta Red (deep rich pigment, real long-pass absorption)
    cornellRed: makeSpectralCurve((l) => 0.045 + 0.68 * sigmoid((l - 590) / 17)),
    // 3: Cornell Deep Sage-Emerald Green (band-pass around 525nm)
    cornellGreen: makeSpectralCurve((l) =>
      0.04 + 0.44 * Math.exp(-Math.pow((l - 525) / 52, 2)) + 0.05 * Math.exp(-Math.pow((l - 475) / 35, 2))
    ),
    // 4: Obsidian / Charcoal Dark Slate (low neutral reflectance for darkroom & diamond stage)
    obsidianDark: makeSpectralCurve((l) => 0.038 + 0.008 * sigmoid((l - 520) / 80)),
    // 5: Matte Museum Projection Screen (neutral diffuse high-reflectance barium sulfate white)
    museumScreen: makeSpectralCurve((l) => 0.88 + 0.02 * sigmoid((l - 440) / 40)),
    // 6: Deep Velvet Navy-Charcoal (diamond jeweler's pedestal)
    velvetIndigo: makeSpectralCurve((l) =>
      0.024 + 0.032 * Math.exp(-Math.pow((l - 445) / 45, 2)) + 0.010 * sigmoid((l - 620) / 50)
    ),
    // 7: Warm Travertine Stone (Scene 5 museum gallery floor/plinth)
    travertine: makeSpectralCurve((l) => 0.24 + 0.14 * sigmoid((l - 510) / 55)),
    // 8: Deep Slate Blue-Grey Gallery Wall (Scene 5 backdrop)
    gallerySlate: makeSpectralCurve((l) =>
      0.075 + 0.035 * Math.exp(-Math.pow((l - 470) / 70, 2))
    ),
    // 9: Warm Limestone Pedestal (Scene 1 boxes)
    limestone: makeSpectralCurve((l) => 0.62 + 0.14 * sigmoid((l - 500) / 45)),
    // 10: Wet Dark River Basalt (Scene 3 pebbles & basin)
    wetBasalt: makeSpectralCurve((l) => 0.022 + 0.006 * sigmoid((l - 500) / 90)),
    // 11: Dark Emerald-Teal Accent
    deepTeal: makeSpectralCurve((l) =>
      0.03 + 0.28 * Math.exp(-Math.pow((l - 495) / 48, 2))
    ),
  };

  // Pack all spectral tables into a 69 x 16 RGBA32F texture:
  // Row 0: (x_bar, y_bar, z_bar, d65_norm)
  // Row 1: (gold.eta, gold.k, copper.eta, copper.k)
  // Row 2: (silver.eta, silver.k, platinum.eta, platinum.k)
  // Row 3: (titanium.eta, titanium.k, 0, 0)
  // Row 4: pigments 0..3 (R, G, B, A channels)
  // Row 5: pigments 4..7
  // Row 6: pigments 8..11
  function buildSpectralLUTTextureData() {
    const W = NUM_SAMPLES;
    const H = 8;
    const data = new Float32Array(W * H * 4);

    const setPx = (x, y, r, g, b, a) => {
      const idx = (y * W + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = a;
    };

    const pList = [
      PIGMENT_CURVES.whiteFurnace,
      PIGMENT_CURVES.plasterWhite,
      PIGMENT_CURVES.cornellRed,
      PIGMENT_CURVES.cornellGreen,
      PIGMENT_CURVES.obsidianDark,
      PIGMENT_CURVES.museumScreen,
      PIGMENT_CURVES.velvetIndigo,
      PIGMENT_CURVES.travertine,
      PIGMENT_CURVES.gallerySlate,
      PIGMENT_CURVES.limestone,
      PIGMENT_CURVES.wetBasalt,
      PIGMENT_CURVES.deepTeal,
    ];

    for (let i = 0; i < W; i++) {
      const l = LAMBDA_MIN + i * LAMBDA_STEP;
      const cie = CIE_1931_2DEG[i];
      setPx(i, 0, cie[0], cie[1], cie[2], CIE_D65_NORM[i]);

      const au = interpTable(METAL_TABLES.gold, l);
      const cu = interpTable(METAL_TABLES.copper, l);
      setPx(i, 1, au[0], au[1], cu[0], cu[1]);

      const ag = interpTable(METAL_TABLES.silver, l);
      const pt = interpTable(METAL_TABLES.platinum, l);
      setPx(i, 2, ag[0], ag[1], pt[0], pt[1]);

      const ti = interpTable(METAL_TABLES.titanium, l);
      setPx(i, 3, ti[0], ti[1], 0, 0);

      setPx(i, 4, pList[0][i], pList[1][i], pList[2][i], pList[3][i]);
      setPx(i, 5, pList[4][i], pList[5][i], pList[6][i], pList[7][i]);
      setPx(i, 6, pList[8][i], pList[9][i], pList[10][i], pList[11][i]);
      setPx(i, 7, 1.0, 1.0, 1.0, 1.0);
    }

    return { width: W, height: H, data };
  }

  global.SpectralData = {
    LAMBDA_MIN,
    LAMBDA_MAX,
    LAMBDA_STEP,
    NUM_SAMPLES,
    Y_INTEGRAL,
    CIE_1931_2DEG,
    CIE_D65_NORM,
    SELLMEIER_PRESETS,
    sellmeierIOR,
    analyticPrismDeviationDeg,
    buildSpectralLUTTextureData,
  };
})(window);
