// Core configuration for the 90-second uncut infinite zoom (10^24 scale ring)
(function (global) {
  'use strict';

  const OZ = (global.OneTakeZoom = global.OneTakeZoom || {});

  OZ.DURATION = 90.0; // seconds per seamless loop
  OZ.U_TOTAL = 24.0;  // total log10 magnification span (10^24x > 10^20x)

  // Shared geometric constants so every parent-child boundary aligns with 0.000 error:
  // Layer 0 (Eye): 1 game pixel = 0.15 units; catchlight pixel centered at (0,0) spans [-0.075, +0.075]
  // Layer 1 (Monitor): 10x smaller -> 1 game pixel = 0.015 units; 160x100 screen spans [-1.2, +1.2] x [-0.75, +0.75]
  //   Exact ratio L1 - L0 = log10(10) = 1.00
  // Layer 13 (Subpixel): L = 22.80, so U_TOTAL - L13 = 1.20 -> ratio = 10^1.20 = 15.8489319...
  //   1 game pixel (0.15 in L0) = 0.15 * 15.8489319 = 2.3773398 units in L13!
  //   Center phosphor bar (width 0.042, height 0.122 in L0) = [-0.3328, +0.3328] x [-0.9668, +0.9668] in L13!
  OZ.GEOM = {
    PIXEL_L0: 0.15,
    GAME_W: 160,
    GAME_H: 100,
    // Catchlight pixel coordinate inside the 160x100 pixel buffer (centered at exact (0,0) in world coords)
    EYE_CATCH_PX: 76,
    EYE_CATCH_PY: 43,
    // Screen rect in L1 units (centered around catchlight pixel at (0,0)!)
    // Since pixel (cx, cy) is at (0,0), pixel (ix, iy) center is ((ix - cx) * 0.015, (iy - cy) * 0.015)
    PIXEL_L1: 0.015,
    // Subpixel geometry relative to one pixel tile of size 1.0 (centered at 0,0)
    // Three vertical phosphor chambers [R][W/C][B] inside [-0.5, +0.5]^2
    SUB_BAR_W: 0.275,
    SUB_BAR_H: 0.80,
    SUB_BAR_DX: 0.315, // R at -0.315, Center at 0.0, B at +0.315
    SUB_CORNER: 0.055,
    // Window opening in L3 (Rainy Apartment Window) units:
    // L2 desk/room spans inside this exact rectangle!
    WIN_HALF_W: 0.34,
    WIN_HALF_H: 0.25,
    // Monitor bezel opening in L2 units is exact L1 screen rect * 10^(L1 - L2)
  };

  // Precompute exact L1 screen rectangle (centered on catchlight pixel (EYE_CATCH_PX, EYE_CATCH_PY))
  const g = OZ.GEOM;
  g.SCREEN_L1 = {
    x0: (-g.EYE_CATCH_PX - 0.5) * g.PIXEL_L1,
    y0: (-g.EYE_CATCH_PY - 0.5) * g.PIXEL_L1,
    x1: (g.GAME_W - g.EYE_CATCH_PX - 0.5) * g.PIXEL_L1,
    y1: (g.GAME_H - g.EYE_CATCH_PY - 0.5) * g.PIXEL_L1,
  };
  g.SCREEN_L1.w = g.SCREEN_L1.x1 - g.SCREEN_L1.x0;
  g.SCREEN_L1.h = g.SCREEN_L1.y1 - g.SCREEN_L1.y0;
  g.SCREEN_L1.cx = (g.SCREEN_L1.x0 + g.SCREEN_L1.x1) * 0.5;
  g.SCREEN_L1.cy = (g.SCREEN_L1.y0 + g.SCREEN_L1.y1) * 0.5;

  // All 14 stations along the continuous 24-decade modular scale ring
  OZ.STATIONS = [
    { id: 'eye',         L: 0.00,  ko: '픽셀 눈동자',      en: 'Pixel Eye',            phys: '0.5 mm',       paceBoost: 2.30, paceWidth: 0.95 },
    { id: 'monitor',     L: 1.00,  ko: '게임 모니터',      en: 'Game Monitor',         phys: '30 cm',        paceBoost: 1.55, paceWidth: 0.75 },
    { id: 'desk',        L: 1.80,  ko: '개발자의 책상',    en: "Developer's Desk",     phys: '1.8 m',        paceBoost: 1.95, paceWidth: 0.85 },
    { id: 'window',      L: 2.65,  ko: '비 오는 아파트 창', en: 'Rainy Window',         phys: '10 m',         paceBoost: 1.65, paceWidth: 0.85 },
    { id: 'apartment',   L: 3.95,  ko: '아파트 외벽',      en: 'Apartment Tower',      phys: '120 m',        paceBoost: 1.70, paceWidth: 0.95 },
    { id: 'city',        L: 5.55,  ko: '비 오는 밤의 도시', en: 'Rainy Night City',     phys: '8 km',         paceBoost: 1.95, paceWidth: 1.15 },
    { id: 'clouds',      L: 7.25,  ko: '폭풍 구름 위',     en: 'Above Storm Clouds',   phys: '350 km',       paceBoost: 1.15, paceWidth: 1.0 },
    { id: 'planet',      L: 9.05,  ko: '행성',            en: 'Planet',               phys: '12,700 km',    paceBoost: 1.40, paceWidth: 1.0 },
    { id: 'innerSystem', L: 11.35, ko: '내행성계',         en: 'Inner Star System',    phys: '3 AU',         paceBoost: 0.95, paceWidth: 1.1 },
    { id: 'outerSystem', L: 13.75, ko: '외행성계 · 카이퍼', en: 'Outer Star System',    phys: '60 AU',        paceBoost: 0.85, paceWidth: 1.2 },
    { id: 'nebula',      L: 16.45, ko: '성간 성운',        en: 'Star-Forming Nebula',  phys: '120 ly',       paceBoost: 0.95, paceWidth: 1.2 },
    { id: 'galaxy',      L: 19.15, ko: '나선 은하',        en: 'Spiral Galaxy',        phys: '100,000 ly',   paceBoost: 1.35, paceWidth: 1.1 },
    { id: 'cosmicWeb',   L: 21.65, ko: '우주 거대구조',    en: 'Cosmic Web',           phys: '2 × 10^8 ly',  paceBoost: 1.15, paceWidth: 0.95 },
    { id: 'subpixel',    L: 22.80, ko: 'RGB 서브픽셀',     en: 'Phosphor Subpixel',    phys: '80 μm → Eye',  paceBoost: 2.00, paceWidth: 0.95 },
  ];

  // Quick lookup map by station id
  OZ.L = {};
  for (const st of OZ.STATIONS) {
    OZ.L[st.id] = st.L;
  }

  // Exact scale ratio between adjacent stations (precomputed for clarity & precision)
  OZ.RATIO = {
    L1_IN_L2: Math.pow(10, OZ.L.monitor - OZ.L.desk),       // 10^-0.80 = 0.158489...
    L2_IN_L3: Math.pow(10, OZ.L.desk - OZ.L.window),        // 10^-0.85 = 0.141253...
    L3_IN_L4: Math.pow(10, OZ.L.window - OZ.L.apartment),   // 10^-1.30 = 0.050118...
    L4_IN_L5: Math.pow(10, OZ.L.apartment - OZ.L.city),     // 10^-1.60 = 0.025118...
    L5_IN_L6: Math.pow(10, OZ.L.city - OZ.L.clouds),        // 10^-1.70 = 0.019952...
    L6_IN_L7: Math.pow(10, OZ.L.clouds - OZ.L.planet),      // 10^-1.80 = 0.015848...
    L7_IN_L8: Math.pow(10, OZ.L.planet - OZ.L.innerSystem), // 10^-2.30 = 0.005011...
    L12_IN_L13: Math.pow(10, OZ.L.cosmicWeb - OZ.L.subpixel), // 10^-1.15 = 0.070794...
    L0_TO_L13: Math.pow(10, OZ.U_TOTAL - OZ.L.subpixel),    // 10^+1.20 = 15.848931...
  };
})(window);
