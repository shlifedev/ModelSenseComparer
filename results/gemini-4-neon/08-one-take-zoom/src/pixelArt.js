// Procedural 160x100 indie pixel-art game scene ("STARGAZER")
// Shared pixel grid guarantees 0.000px misalignment between Layer 0 (Eye), Layer 13 (Subpixel), and Layer 1 (Monitor)
(function (global) {
  'use strict';

  const OZ = (global.OneTakeZoom = global.OneTakeZoom || {});
  const { GAME_W, GAME_H, EYE_CATCH_PX, EYE_CATCH_PY } = OZ.GEOM;

  // Color palette helpers
  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  const PAL = {
    skyTop:      hexToRgb('#090d22'),
    skyMid:      hexToRgb('#131b3d'),
    skyBot:      hexToRgb('#242959'),
    skyGlow:     hexToRgb('#353573'),
    moonLight:   hexToRgb('#fff5d6'),
    moonShadow:  hexToRgb('#cbd6f5'),
    cloudDark:   hexToRgb('#1a2248'),
    cloudLit:    hexToRgb('#344278'),
    bldgFar:     hexToRgb('#101533'),
    bldgMid:     hexToRgb('#161d42'),
    bldgNear:    hexToRgb('#1b224a'),
    winAmber:    hexToRgb('#ffca6a'),
    winCyan:     hexToRgb('#6ae4ff'),
    winPink:     hexToRgb('#ff76a8'),
    railDark:    hexToRgb('#12162e'),
    railLit:     hexToRgb('#2d3966'),
    hoodDark:    hexToRgb('#162e47'),
    hoodMid:     hexToRgb('#214a6b'),
    hoodLit:     hexToRgb('#38789c'),
    hoodCyan:    hexToRgb('#67d8eb'),
    scarfDark:   hexToRgb('#8a2b4c'),
    scarfMid:    hexToRgb('#cc456a'),
    scarfLit:    hexToRgb('#ff7b93'),
    hairDark:    hexToRgb('#13162b'),
    hairMid:     hexToRgb('#222a4d'),
    hairLit:     hexToRgb('#3d5187'),
    hairGlow:    hexToRgb('#68a9e3'),
    skinShadow:  hexToRgb('#cfa090'),
    skinMid:     hexToRgb('#f0c6b3'),
    skinLit:     hexToRgb('#ffe2d1'),
    blush:       hexToRgb('#f09999'),
    outline:     hexToRgb('#0b0c1c'),
    lash:        hexToRgb('#0d0f24'),
    scleraShad:  hexToRgb('#c8d4eb'),
    sclera:      hexToRgb('#f2f6ff'),
    irisOuter:   hexToRgb('#192a6e'),
    irisMid:     hexToRgb('#1e69b8'),
    irisBright:  hexToRgb('#38ccf0'),
    irisCyan:    hexToRgb('#8ef5ff'),
    irisViolet:  hexToRgb('#6d4cd6'),
    pupilDeep:   hexToRgb('#090c21'),
    pupilMid:    hexToRgb('#141c45'),
    catchPure:   hexToRgb('#f2fbff'), // exact bright catchlight pixel at (EYE_CATCH_PX, EYE_CATCH_PY)
    catchSoft:   hexToRgb('#b8ecff'),
    hpRed:       hexToRgb('#ff4f79'),
    mpCyan:      hexToRgb('#4ee0ff'),
    uiBg:        hexToRgb('#0d1229'),
    uiBorder:    hexToRgb('#5986bf'),
    uiBorderHi:  hexToRgb('#a6e3ff'),
    uiText:      hexToRgb('#e6f3ff'),
    uiTextDim:   hexToRgb('#7fa3cc'),
    lantern:     hexToRgb('#ffbe55'),
    lanternHi:   hexToRgb('#fff3ba'),
    rainLight:   hexToRgb('#8bd5ff'),
    starGold:    hexToRgb('#ffe89e'),
    starCyan:    hexToRgb('#b5f4ff'),
  };

  // Static base RGBA buffer (160 x 100 x 3 RGB)
  const baseRGB = new Uint8Array(GAME_W * GAME_H * 3);

  function setPx(x, y, rgb) {
    if (x < 0 || x >= GAME_W || y < 0 || y >= GAME_H) return;
    const idx = (y * GAME_W + x) * 3;
    baseRGB[idx] = rgb[0];
    baseRGB[idx + 1] = rgb[1];
    baseRGB[idx + 2] = rgb[2];
  }

  function fillRectPx(x, y, w, h, rgb) {
    const x0 = Math.max(0, x | 0);
    const y0 = Math.max(0, y | 0);
    const x1 = Math.min(GAME_W, (x + w) | 0);
    const y1 = Math.min(GAME_H, (y + h) | 0);
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const idx = (py * GAME_W + px) * 3;
        baseRGB[idx] = rgb[0];
        baseRGB[idx + 1] = rgb[1];
        baseRGB[idx + 2] = rgb[2];
      }
    }
  }

  function fillCirclePx(cx, cy, r, rgb) {
    const r2 = r * r;
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= r2) setPx(x, y, rgb);
      }
    }
  }

  // Tiny 3x5 pixel bitmap font for retro RPG HUD labels
  const FONT_3X5 = {
    'A': ['010', '101', '111', '101', '101'],
    'C': ['111', '100', '100', '100', '111'],
    'D': ['110', '101', '101', '101', '110'],
    'E': ['111', '100', '110', '100', '111'],
    'G': ['111', '100', '101', '101', '111'],
    'H': ['101', '101', '111', '101', '101'],
    'I': ['111', '010', '010', '010', '111'],
    'K': ['101', '101', '110', '101', '101'],
    'L': ['100', '100', '100', '100', '111'],
    'M': ['101', '111', '111', '101', '101'],
    'N': ['111', '101', '101', '101', '101'],
    'O': ['111', '101', '101', '101', '111'],
    'P': ['111', '101', '111', '100', '100'],
    'R': ['110', '101', '110', '101', '101'],
    'S': ['111', '100', '111', '001', '111'],
    'T': ['111', '010', '010', '010', '010'],
    'U': ['101', '101', '101', '101', '111'],
    'V': ['101', '101', '101', '101', '010'],
    'W': ['101', '101', '111', '111', '101'],
    'X': ['101', '101', '010', '101', '101'],
    'Y': ['101', '101', '010', '010', '010'],
    'Z': ['111', '001', '010', '100', '111'],
    '0': ['111', '101', '101', '101', '111'],
    '1': ['010', '110', '010', '010', '111'],
    '2': ['111', '001', '111', '100', '111'],
    '4': ['101', '101', '111', '001', '001'],
    '9': ['111', '101', '111', '001', '111'],
    '.': ['000', '000', '000', '000', '010'],
    ':': ['000', '010', '000', '010', '000'],
    ' ': ['000', '000', '000', '000', '000'],
  };

  function drawTextPx(text, x, y, rgb) {
    let cx = x;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i].toUpperCase();
      const glyph = FONT_3X5[ch] || FONT_3X5[' '];
      for (let gy = 0; gy < 5; gy++) {
        for (let gx = 0; gx < 3; gx++) {
          if (glyph[gy][gx] === '1') setPx(cx + gx, y + gy, rgb);
        }
      }
      cx += 4;
    }
  }

  // Paint the full 160x100 indie pixel game base artwork
  (function buildBasePixelArt() {
    const rng = OZ.Math.mulberry32(20260908);

    // 1. Deep night sky gradient with subtle dithering bands
    for (let y = 0; y < GAME_H; y++) {
      const f = y / 75;
      for (let x = 0; x < GAME_W; x++) {
        const dither = ((x + y) & 1) * 0.035;
        let col = PAL.skyTop;
        if (f + dither > 0.72) col = PAL.skyGlow;
        else if (f + dither > 0.45) col = PAL.skyBot;
        else if (f + dither > 0.2) col = PAL.skyMid;
        setPx(x, y, col);
      }
    }

    // 2. Pixel stars in the upper sky
    for (let i = 0; i < 42; i++) {
      const sx = Math.floor(rng() * GAME_W);
      const sy = Math.floor(rng() * 44);
      const col = i % 3 === 0 ? PAL.starCyan : i % 5 === 0 ? PAL.starGold : PAL.moonShadow;
      setPx(sx, sy, col);
      if (i < 6) {
        // tiny cross twinkle star
        setPx(sx - 1, sy, PAL.cloudLit);
        setPx(sx + 1, sy, PAL.cloudLit);
        setPx(sx, sy - 1, PAL.cloudLit);
        setPx(sx, sy + 1, PAL.cloudLit);
      }
    }

    // 3. Crescent Pixel Moon on top-right
    fillCirclePx(133, 21, 9, PAL.moonLight);
    fillCirclePx(137, 19, 8, PAL.skyMid);
    setPx(125, 22, PAL.moonShadow);
    setPx(126, 26, PAL.moonShadow);

    // 4. Pixel clouds drifting behind skyline
    const clouds = [
      [18, 22, 26, 5], [108, 30, 28, 5], [126, 27, 22, 4], [4, 34, 24, 4]
    ];
    for (const [cx, cy, cw, ch] of clouds) {
      fillRectPx(cx, cy, cw, ch, PAL.cloudDark);
      fillRectPx(cx + 3, cy - 2, cw - 6, 2, PAL.cloudLit);
      fillRectPx(cx + 6, cy - 3, cw - 14, 1, PAL.cloudLit);
    }

    // 5. Distant pixel city skyline (left & right of the hero character!)
    const bldgs = [
      [0, 44, 14, 42, PAL.bldgFar],
      [12, 36, 16, 50, PAL.bldgMid],
      [26, 48, 14, 38, PAL.bldgNear],
      [38, 42, 16, 44, PAL.bldgFar],
      [112, 46, 15, 40, PAL.bldgFar],
      [124, 38, 17, 48, PAL.bldgMid],
      [139, 43, 21, 43, PAL.bldgNear],
    ];
    for (const [bx, by, bw, bh, bc] of bldgs) {
      fillRectPx(bx, by, bw, bh, bc);
      // rooftop antenna
      if (bw > 15) {
        fillRectPx(bx + (bw >> 1), by - 5, 1, 5, PAL.railLit);
        setPx(bx + (bw >> 1), by - 6, PAL.hpRed);
      }
      // glowing pixel windows
      for (let wy = by + 3; wy < by + bh - 12; wy += 4) {
        for (let wx = bx + 2; wx < bx + bw - 3; wx += 4) {
          const r = rng();
          if (r > 0.42) {
            const wc = r > 0.85 ? PAL.winCyan : r > 0.78 ? PAL.winPink : PAL.winAmber;
            fillRectPx(wx, wy, 2, 2, wc);
          }
        }
      }
    }

    // 6. Rooftop railing behind character
    fillRectPx(0, 72, GAME_W, 2, PAL.railLit);
    fillRectPx(0, 74, GAME_W, 8, PAL.railDark);
    for (let rx = 4; rx < GAME_W; rx += 10) {
      fillRectPx(rx, 74, 2, 8, PAL.railLit);
    }

    // Glowing cozy pixel lantern sitting on the left balcony rail
    fillRectPx(22, 65, 6, 7, PAL.outline);
    fillRectPx(23, 66, 4, 5, PAL.lantern);
    fillRectPx(24, 67, 2, 3, PAL.lanternHi);
    fillRectPx(21, 64, 8, 1, PAL.railLit);
    fillRectPx(21, 72, 8, 1, PAL.railLit);

    // 7. HERO PIXEL CHARACTER (expressive close-up portrait looking straight at the player!)
    // Anchor everything around the hero eye catchlight pixel at (EYE_CATCH_PX = 76, EYE_CATCH_PY = 43)!
    // Character head center is roughly (84, 44):
    //   Left eye (viewer's left, HERO ZOOM EYE!) centered around (77, 45) -> spans x=71..82, y=39..50 (12x12 detailed eye!)
    //   Right eye (viewer's right) centered around (95, 45) -> spans x=90..99, y=40..50
    const headCx = 86;
    const headCy = 44;

    // Hoodie shoulders & torso (y = 62..82)
    for (let y = 61; y <= 84; y++) {
      const halfW = Math.min(34, 18 + Math.floor((y - 60) * 0.95));
      for (let x = headCx - halfW; x <= headCx + halfW; x++) {
        let col = PAL.hoodMid;
        if (x < headCx - halfW + 4 || x > headCx + halfW - 3) col = PAL.hoodDark;
        else if (x < headCx - halfW + 8) col = PAL.hoodLit;
        if (Math.abs(x - headCx) < 2) col = PAL.hoodDark; // zipper seam
        setPx(x, y, col);
      }
    }
    // Glowing cyan hoodie rim highlight
    for (let y = 62; y <= 76; y++) {
      const halfW = Math.min(34, 18 + Math.floor((y - 60) * 0.95));
      setPx(headCx - halfW, y, PAL.hoodCyan);
      setPx(headCx + halfW, y, PAL.outline);
    }

    // Cozy crimson pixel scarf wrapped under chin (y = 58..66)
    fillRectPx(headCx - 17, 58, 34, 6, PAL.scarfMid);
    fillRectPx(headCx - 16, 59, 32, 2, PAL.scarfLit);
    fillRectPx(headCx - 17, 63, 34, 2, PAL.scarfDark);
    fillRectPx(headCx - 14, 64, 8, 12, PAL.scarfMid);
    fillRectPx(headCx - 13, 64, 3, 11, PAL.scarfLit);
    fillRectPx(headCx - 7, 64, 2, 12, PAL.scarfDark);

    // Back hair silhouette
    for (let y = 16; y <= 62; y++) {
      const dy = (y - 38) / 24;
      const hw = Math.round(25 * Math.sqrt(Math.max(0, 1 - dy * dy * 0.65)));
      for (let x = headCx - hw; x <= headCx + hw; x++) {
        const col = x < headCx - hw + 4 ? PAL.hairLit : x > headCx + hw - 5 ? PAL.hairDark : PAL.hairMid;
        setPx(x, y, col);
      }
    }

    // Sleek cyber-cozy headphones over hair!
    // Headband arc
    for (let a = -1.25; a <= 1.25; a += 0.04) {
      const hx = Math.round(headCx + Math.sin(a) * 26);
      const hy = Math.round(40 - Math.cos(a) * 25);
      fillRectPx(hx - 1, hy - 1, 3, 3, PAL.hoodLit);
      setPx(hx, hy - 1, PAL.hoodCyan);
    }
    // Ear cups
    fillRectPx(headCx - 28, 36, 6, 15, PAL.hoodDark);
    fillRectPx(headCx - 27, 38, 4, 11, PAL.hoodLit);
    fillRectPx(headCx - 26, 40, 2, 7, PAL.hoodCyan); // glowing cyan ear-cup LED!
    fillRectPx(headCx + 22, 36, 6, 15, PAL.hoodDark);
    fillRectPx(headCx + 23, 38, 4, 11, PAL.hoodLit);
    fillRectPx(headCx + 24, 40, 2, 7, PAL.hoodCyan);

    // Face shape (rounded cute anime/indie pixel face)
    for (let y = 26; y <= 58; y++) {
      const ny = (y - 42) / 17;
      let hw = Math.round(20 * Math.sqrt(Math.max(0, 1 - ny * ny * 0.85)));
      if (y > 49) hw = Math.max(4, hw - Math.floor((y - 49) * 0.7));
      for (let x = headCx - hw; x <= headCx + hw; x++) {
        let col = PAL.skinMid;
        if (y < 32 || x > headCx + hw - 3) col = PAL.skinShadow;
        else if (x < headCx - hw + 4 && y > 36 && y < 53) col = PAL.skinLit;
        setPx(x, y, col);
      }
    }
    // Soft cheek blush
    fillRectPx(headCx - 15, 51, 4, 2, PAL.blush);
    fillRectPx(headCx + 10, 51, 4, 2, PAL.blush);
    // Cute calm smile
    fillRectPx(headCx - 2, 54, 4, 1, PAL.skinShadow);
    setPx(headCx - 3, 53, PAL.skinShadow);
    setPx(headCx + 2, 53, PAL.skinShadow);

    // Front bangs framing forehead cleanly ABOVE the eyes (y = 18..36)
    for (let x = headCx - 21; x <= headCx + 21; x++) {
      const wave = Math.round(Math.sin((x - headCx) * 0.32) * 2.5 + Math.cos((x - headCx) * 0.16) * 2.0);
      const bottomY = 33 + wave + (Math.abs(x - headCx) > 15 ? 9 : 0);
      for (let y = 18; y <= bottomY; y++) {
        if (y < 19 + Math.floor(Math.abs(x - headCx) * 0.25)) continue;
        let col = PAL.hairMid;
        if (y > bottomY - 2) col = PAL.hairDark;
        else if (y === 25 || y === 26) col = PAL.hairLit;
        else if (y === 24 && (x % 3 !== 0) && Math.abs(x - headCx) < 14) col = PAL.hairGlow;
        setPx(x, y, col);
      }
    }

    // 8. HERO EYE (Viewer's left eye — exact pixel-art centerpiece!)
    // Exact catchlight pixel sits at (EYE_CATCH_PX = 76, EYE_CATCH_PY = 43)!
    // Design a 12x11 iconic jewel-like pixel-art eye anchored so (76, 43) is the primary specular catchlight!
    // Grid coordinates: origin (ox = 71, oy = 39), size 12 wide (71..82), 11 tall (39..49)
    // Relative coord of catchlight: rx = 76 - 71 = 5, ry = 43 - 39 = 4
    const heroEyeMap = [
      '..LLLLLLLL..', // y=39 upper lash
      '.LSSSSSSSSLL', // y=40 upper lid shadow + sclera
      'LSsoOOOOosSL', // y=41
      'LSoOVPPVVoSL', // y=42
      'LSOBP*PPBSSL', // y=43 -> '*' is at rx=5 -> (76, 43) EXACT CATCHLIGHT PIXEL!
      'LSOBPPPPBoSL', // y=44
      'LSoBCppBCoSL', // y=45
      'LSooCCCCooSL', // y=46 bright cyan lower iris arc
      '.LSsCCCCsSL.', // y=47
      '..LssssssL..', // y=48 lower lid line
      '............', // y=49 skin under eye
    ];
    const eyeLegend = {
      'L': PAL.lash,
      'S': PAL.sclera,
      's': PAL.scleraShad,
      'o': PAL.irisOuter,
      'O': PAL.irisOuter,
      'V': PAL.irisViolet,
      'B': PAL.irisMid,
      'C': PAL.irisBright,
      'p': PAL.pupilMid,
      'P': PAL.pupilDeep,
      '*': PAL.catchPure,   // THE CATCHLIGHT PIXEL holding the entire Universe!
      'c': PAL.catchSoft,
    };
    const eyeOx = EYE_CATCH_PX - 5;
    const eyeOy = EYE_CATCH_PY - 4;
    for (let ry = 0; ry < heroEyeMap.length; ry++) {
      const row = heroEyeMap[ry];
      for (let rx = 0; rx < row.length; rx++) {
        const ch = row[rx];
        if (ch !== '.' && eyeLegend[ch]) {
          setPx(eyeOx + rx, eyeOy + ry, eyeLegend[ch]);
        }
      }
    }
    // Secondary tiny sparkle pixel inside lower-right iris
    setPx(eyeOx + 8, eyeOy + 6, PAL.irisCyan);
    // Eyebrow above hero eye
    fillRectPx(eyeOx + 1, eyeOy - 3, 9, 1, PAL.hairDark);
    fillRectPx(eyeOx + 2, eyeOy - 4, 6, 1, PAL.hairMid);

    // 9. COMPANION RIGHT EYE (viewer's right, matching style at ox2 = 91, oy2 = 39)
    const eye2Ox = 91;
    const eye2Oy = 39;
    for (let ry = 0; ry < heroEyeMap.length; ry++) {
      const row = heroEyeMap[ry];
      for (let rx = 0; rx < row.length; rx++) {
        const ch = row[rx];
        if (ch !== '.' && eyeLegend[ch]) {
          setPx(eye2Ox + rx, eye2Oy + ry, eyeLegend[ch]);
        }
      }
    }
    setPx(eye2Ox + 8, eye2Oy + 6, PAL.irisCyan);
    fillRectPx(eye2Ox + 1, eye2Oy - 3, 9, 1, PAL.hairDark);
    fillRectPx(eye2Ox + 2, eye2Oy - 4, 6, 1, PAL.hairMid);

    // 10. RETRO INDIE RPG HUD (top-left status bars + bottom dialogue box)
    // Top-left compact HUD
    fillRectPx(4, 4, 48, 15, PAL.uiBg);
    fillRectPx(4, 4, 48, 1, PAL.uiBorder);
    fillRectPx(4, 18, 48, 1, PAL.uiBorder);
    fillRectPx(4, 4, 1, 15, PAL.uiBorder);
    fillRectPx(51, 4, 1, 15, PAL.uiBorder);
    setPx(5, 5, PAL.uiBorderHi);
    setPx(50, 5, PAL.uiBorderHi);

    drawTextPx('HP', 7, 6, PAL.hpRed);
    fillRectPx(17, 7, 30, 3, PAL.outline);
    fillRectPx(17, 7, 25, 3, PAL.hpRed);
    fillRectPx(17, 7, 25, 1, PAL.scarfLit);

    drawTextPx('MP', 7, 12, PAL.mpCyan);
    fillRectPx(17, 13, 30, 3, PAL.outline);
    fillRectPx(17, 13, 28, 3, PAL.mpCyan);
    fillRectPx(17, 13, 28, 1, PAL.irisCyan);

    // Top-right mini stage tag
    fillRectPx(116, 4, 40, 9, PAL.uiBg);
    fillRectPx(116, 4, 40, 1, PAL.uiBorder);
    fillRectPx(116, 12, 40, 1, PAL.uiBorder);
    fillRectPx(116, 4, 1, 9, PAL.uiBorder);
    fillRectPx(155, 4, 1, 9, PAL.uiBorder);
    drawTextPx('LV 99', 120, 6, PAL.starGold);

    // Bottom classic pixel RPG dialogue box (y = 81..97)
    fillRectPx(6, 81, 148, 16, PAL.uiBg);
    fillRectPx(6, 81, 148, 1, PAL.uiBorderHi);
    fillRectPx(6, 96, 148, 1, PAL.uiBorder);
    fillRectPx(6, 81, 1, 16, PAL.uiBorder);
    fillRectPx(153, 81, 1, 16, PAL.uiBorder);
    fillRectPx(8, 83, 144, 1, PAL.bldgMid);
    drawTextPx('STARGAZER:', 11, 84, PAL.irisCyan);
    drawTextPx('ONE PIXEL HOLDS THE ENTIRE SKY...', 11, 90, PAL.uiText);
  })();

  // Pre-bake offscreen 160x100 canvas for razor-sharp imageSmoothingEnabled=false blitting at Monitor/Desk scales
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = GAME_W;
  screenCanvas.height = GAME_H;
  const screenCtx = screenCanvas.getContext('2d');
  const screenImg = screenCtx.createImageData(GAME_W, GAME_H);

  // Pre-seed deterministic pixel rain drops (26 drops wrapping periodically over 90s)
  const pixelRainDrops = [];
  (function initPixelRain() {
    const rng = OZ.Math.mulberry32(77731);
    for (let i = 0; i < 28; i++) {
      const x = Math.floor(rng() * GAME_W);
      // Avoid dropping directly across the hero eye catchlight pixel so eye stays crystal clean
      const safeX = (x > 66 && x < 105) ? (x < 85 ? x - 44 : x + 36) : x;
      pixelRainDrops.push({
        x: ((safeX % GAME_W) + GAME_W) % GAME_W,
        yOff: rng(),
        cycles: 24 + (i % 4) * 6, // integer cycles per 90s -> exact loop!
        len: 3 + (i % 3),
      });
    }
  })();

  // Dynamic pixel lookup for exact (ix, iy) at time t (used by both Eye/Subpixel and Game Screen)
  function getPixelRGB(ix, iy, t) {
    if (ix < 0 || ix >= GAME_W || iy < 0 || iy >= GAME_H) {
      return [10, 12, 22];
    }
    const idx = (iy * GAME_W + ix) * 3;
    let r = baseRGB[idx];
    let g = baseRGB[idx + 1];
    let b = baseRGB[idx + 2];

    // Subtle periodic shimmer on the secondary iris sparkle & stars (never jumps!)
    if (ix === EYE_CATCH_PX + 3 && iy === EYE_CATCH_PY + 2) {
      const pulse = 0.82 + 0.18 * OZ.Math.pSin(t, 15, 0.5);
      r = Math.min(255, Math.round(r * pulse));
      g = Math.min(255, Math.round(g * pulse));
      b = Math.min(255, Math.round(b * pulse));
    }
    return [r, g, b];
  }

  // Update the 160x100 dynamic game canvas for time t (with animated pixel rain + blinking RPG prompt cursor!)
  function updateGameScreenCanvas(t) {
    const data = screenImg.data;
    // Copy static base RGB
    for (let i = 0, j = 0; i < baseRGB.length; i += 3, j += 4) {
      data[j] = baseRGB[i];
      data[j + 1] = baseRGB[i + 1];
      data[j + 2] = baseRGB[i + 2];
      data[j + 3] = 255;
    }

    // Periodic falling pixel rain (in sky & background around character)
    for (let i = 0; i < pixelRainDrops.length; i++) {
      const d = pixelRainDrops[i];
      const cyc = OZ.Math.pCycle(t, d.cycles, d.yOff);
      const headY = Math.floor(cyc * 80);
      for (let k = 0; k < d.len; k++) {
        const py = headY - k;
        const px = d.x - Math.floor(k * 0.4);
        if (py >= 2 && py < 78 && px >= 0 && px < GAME_W) {
          // Don't draw over HUD box
          if (px >= 3 && px <= 52 && py >= 3 && py <= 19) continue;
          const pIdx = (py * GAME_W + px) * 4;
          const a = k === 0 ? 0.65 : 0.35;
          data[pIdx] = Math.min(255, Math.round(data[pIdx] * (1 - a) + PAL.rainLight[0] * a));
          data[pIdx + 1] = Math.min(255, Math.round(data[pIdx + 1] * (1 - a) + PAL.rainLight[1] * a));
          data[pIdx + 2] = Math.min(255, Math.round(data[pIdx + 2] * (1 - a) + PAL.rainLight[2] * a));
        }
      }
    }

    // Smoothly pulsing RPG dialogue arrow in bottom-right of box (146, 91)
    const arrowPulse = 0.5 + 0.5 * OZ.Math.pSin(t, 45, 0);
    if (arrowPulse > 0.3) {
      const br = 0.4 + 0.6 * arrowPulse;
      const pts = [[146, 91], [147, 91], [148, 91], [147, 92]];
      for (const [px, py] of pts) {
        const pIdx = (py * GAME_W + px) * 4;
        data[pIdx] = Math.round(PAL.uiBorderHi[0] * br);
        data[pIdx + 1] = Math.round(PAL.uiBorderHi[1] * br);
        data[pIdx + 2] = Math.round(PAL.uiBorderHi[2] * br);
      }
    }

    // Subtle lantern warmth pulse at (24, 68)
    const lPulse = 0.88 + 0.12 * OZ.Math.pSin(t, 18, 1.1);
    for (let ly = 66; ly <= 70; ly++) {
      for (let lx = 23; lx <= 26; lx++) {
        const pIdx = (ly * GAME_W + lx) * 4;
        data[pIdx] = Math.min(255, Math.round(data[pIdx] * lPulse));
        data[pIdx + 1] = Math.min(255, Math.round(data[pIdx + 1] * lPulse));
      }
    }

    screenCtx.putImageData(screenImg, 0, 0);
    return screenCanvas;
  }

  OZ.PixelArt = {
    baseRGB,
    getPixelRGB,
    updateGameScreenCanvas,
    screenCanvas,
  };
})(window);
