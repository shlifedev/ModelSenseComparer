// Parametric hand-crafted stroke blueprints for "낱자체" (Natja-che)
// Every jamo adapts its stroke geometry and proportions to its Hangul Beol context
// ('V0','H0','C0','V1','H1','C1','J1','J2','solo').
// Zero system fonts or webfonts: all Hangul, punctuation, and HUD digits are defined as curves.

import {
  decomposeChar,
  computeSyllableLayout,
  DOUBLE_JONGSEONG,
  TWIN_CHOSEONG,
} from './hangul-decompose.js';

// Helper to create a cubic Bezier stroke from a straight segment
function lineStroke(id, role, x0, y0, x1, y1, opts = {}) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  return {
    id,
    kind: 'curve',
    role,
    pts: [
      [x0, y0],
      [x0 + dx / 3, y0 + dy / 3],
      [x0 + (2 * dx) / 3, y0 + (2 * dy) / 3],
      [x1, y1],
    ],
    weight: opts.weight ?? 1.0,
    capStart: opts.capStart ?? (role === 'v' ? 'beak' : role === 'h' ? 'beak' : 'cut'),
    capEnd: opts.capEnd ?? (role === 'h' ? 'drop' : role === 'v' ? 'cut' : 'taper'),
    drawOrder: opts.drawOrder ?? 0,
  };
}

// Helper to create a cubic Bezier curved stroke
function curveStroke(id, role, p0, c1, c2, p3, opts = {}) {
  return {
    id,
    kind: 'curve',
    role,
    pts: [p0, c1, c2, p3],
    weight: opts.weight ?? 1.0,
    capStart: opts.capStart ?? 'beak',
    capEnd: opts.capEnd ?? 'taper',
    drawOrder: opts.drawOrder ?? 0,
  };
}

// Helper to create a sculpted calligraphic ring (ㅇ)
function ringStroke(id, cx, cy, rx, ry, opts = {}) {
  return {
    id,
    kind: 'ring',
    role: 'ring',
    cx,
    cy,
    rx,
    ry,
    weight: opts.weight ?? 1.0,
    drawOrder: opts.drawOrder ?? 0,
  };
}

// Map a list of strokes from [0..1, 0..1] into a target bounding box { x, y, w, h }
export function mapStrokesToBox(strokes, box, weightScale = 1.0) {
  return strokes.map((s) => {
    if (s.kind === 'ring') {
      return {
        ...s,
        cx: box.x + s.cx * box.w,
        cy: box.y + s.cy * box.h,
        rx: s.rx * box.w,
        ry: s.ry * box.h,
        weight: s.weight * weightScale,
      };
    }
    return {
      ...s,
      pts: s.pts.map(([px, py]) => [box.x + px * box.w, box.y + py * box.h]),
      weight: s.weight * weightScale,
    };
  });
}

/**
 * Generates contextual stroke blueprints in local [0..1, 0..1] for a single base consonant.
 * Context tags:
 * - 'V0': tall left choseong next to vertical vowel, no jongseong
 * - 'H0': wide open choseong above horizontal vowel, no jongseong (e.g. '부' ㅂ)
 * - 'C0': upper-left choseong with combined vowel, no jongseong
 * - 'V1': compact upper-left choseong with vertical vowel + jongseong (e.g. '밤' ㅂ)
 * - 'H1': compact 3-tier top choseong above horizontal vowel + jongseong
 * - 'C1': dense upper-left choseong with combined vowel + jongseong
 * - 'J1': single jongseong (받침)
 * - 'J2': half of a double jongseong (겹받침)
 * - 'solo': standalone consonant glyph
 */
export function getBaseConsonantStrokes(ch, ctx = 'solo') {
  const isWide = ctx === 'H0' || ctx === 'H1' || ctx === 'J1';
  const isTight = ctx === 'H1' || ctx === 'C1' || ctx === 'J2';
  const isTall = ctx === 'V0';
  const isV1 = ctx === 'V1';
  const isSolo = ctx === 'solo';

  switch (ch) {
    case 'ㄱ': {
      // Sweeping tail in V0, crisp grounded right leg in H0/J1/J2
      const topY = isWide ? 0.12 : 0.09;
      const startX = isWide ? 0.08 : 0.10;
      const cornerX = 0.90;
      const botX = isTall ? 0.44 : isSolo ? 0.62 : isV1 || ctx === 'C0' ? 0.66 : isWide ? 0.82 : 0.84;
      const ctrl1X = isTall ? 0.89 : 0.89;
      const ctrl2X = isTall ? 0.72 : isSolo ? 0.80 : 0.86;
      return [
        lineStroke('topH', 'h', startX, topY, cornerX, topY, {
          capStart: 'beak', capEnd: 'cut', drawOrder: 0,
        }),
        curveStroke('rightV', 'v',
          [cornerX, topY],
          [ctrl1X, 0.42],
          [ctrl2X, 0.74],
          [botX, 0.94],
          { capStart: 'none', capEnd: 'taper', drawOrder: 1 }
        ),
      ];
    }

    case 'ㄴ': {
      const leftX = isWide ? 0.12 : 0.14;
      const topY = isWide ? 0.08 : 0.07;
      const botY = 0.90;
      const rightX = 0.92;
      // Subtle calligraphic lift at right tip of base stroke
      const tipLift = isTight ? 0.01 : 0.025;
      return [
        lineStroke('leftV', 'v', leftX, topY, leftX, botY, {
          capStart: 'beak', capEnd: 'cut', drawOrder: 0,
        }),
        curveStroke('botH', 'h',
          [leftX, botY],
          [0.44, botY + 0.01],
          [0.72, botY - tipLift * 0.4],
          [rightX, botY - tipLift],
          { capStart: 'none', capEnd: 'drop', drawOrder: 1 }
        ),
      ];
    }

    case 'ㄷ': {
      const leftX = 0.14;
      const topY = 0.10;
      const botY = 0.90;
      const rightX = isTight ? 0.90 : 0.91;
      const tipLift = isTight ? 0.01 : 0.02;
      return [
        lineStroke('topH', 'h', leftX, topY, rightX - 0.02, topY, {
          capStart: 'beak', capEnd: 'drop', drawOrder: 0,
        }),
        lineStroke('leftV', 'v', leftX, topY, leftX, botY, {
          capStart: 'none', capEnd: 'cut', drawOrder: 1,
        }),
        curveStroke('botH', 'h',
          [leftX, botY],
          [0.44, botY + 0.01],
          [0.72, botY - tipLift * 0.4],
          [rightX, botY - tipLift],
          { capStart: 'none', capEnd: 'drop', drawOrder: 2 }
        ),
      ];
    }

    case 'ㄹ': {
      // Three distinct horizontal tiers with optical thinning in tight slots so cavities stay open
      const hW = isTight ? 0.76 : 0.88;
      const vW = isTight ? 0.84 : 0.94;
      const xL = 0.12;
      const xR = 0.88;
      const yT = 0.08;
      const yM = 0.49;
      const yB = 0.91;
      return [
        lineStroke('topH', 'h', xL, yT, xR, yT, { weight: hW, capStart: 'beak', capEnd: 'cut', drawOrder: 0 }),
        lineStroke('rightV', 'v', xR, yT, xR, yM, { weight: vW, capStart: 'none', capEnd: 'cut', drawOrder: 1 }),
        lineStroke('midH', 'h', xL, yM, xR, yM, { weight: hW, capStart: 'cut', capEnd: 'cut', drawOrder: 2 }),
        lineStroke('leftV', 'v', xL, yM, xL, yB, { weight: vW, capStart: 'none', capEnd: 'cut', drawOrder: 3 }),
        lineStroke('botH', 'h', xL, yB, xR + 0.02, yB - 0.015, { weight: hW, capStart: 'none', capEnd: 'drop', drawOrder: 4 }),
      ];
    }

    case 'ㅁ': {
      // Exact 4-stroke topology matching ㅂ and ㅍ for seamless stroke morphing!
      const xL = isWide ? 0.11 : 0.14;
      const xR = isWide ? 0.89 : 0.86;
      const yT = isTall ? 0.11 : 0.10;
      const yB = 0.90;
      const hW = isTight ? 0.84 : 0.94;
      return [
        lineStroke('leftV', 'v', xL, yT, xL, yB, { capStart: 'none', capEnd: 'none', drawOrder: 0 }),
        lineStroke('topH', 'h', xL, yT, xR, yT, { weight: hW, capStart: 'none', capEnd: 'none', drawOrder: 1 }),
        lineStroke('rightV', 'v', xR, yT, xR, yB, { capStart: 'none', capEnd: 'none', drawOrder: 2 }),
        lineStroke('botH', 'h', xL, yB, xR, yB, { weight: hW, capStart: 'none', capEnd: 'none', drawOrder: 3 }),
      ];
    }

    case 'ㅂ': {
      // Contextual ㅂ! '밤' (V1) is compact, tall-eared & upright;
      // '부' (H0) is broad, open-shouldered with outward upper splay and shorter ears!
      const isBroadH0 = ctx === 'H0';
      const xLTop = isBroadH0 ? 0.06 : isV1 ? 0.15 : isTight ? 0.12 : 0.12;
      const xLBot = isBroadH0 ? 0.12 : isV1 ? 0.14 : isTight ? 0.12 : 0.13;
      const xRTop = 1.0 - xLTop;
      const xRBot = 1.0 - xLBot;
      const yTop = isBroadH0 ? 0.08 : 0.06;
      const yMid = isBroadH0 ? 0.56 : isV1 ? 0.52 : isTall ? 0.50 : isTight ? 0.54 : 0.52;
      const yBot = 0.92;
      const hW = isTight ? 0.82 : 0.92;
      const vW = isTight ? 0.88 : 0.98;
      // Compute crossbar anchor x along possibly splayed stems
      const midT = (yMid - yTop) / (yBot - yTop);
      const midXL = xLTop + (xLBot - xLTop) * midT;
      const midXR = xRTop + (xRBot - xRTop) * midT;
      return [
        lineStroke('leftV', 'v', xLTop, yTop, xLBot, yBot, { weight: vW, capStart: 'beak', capEnd: 'none', drawOrder: 0 }),
        lineStroke('rightV', 'v', xRTop, yTop, xRBot, yBot, { weight: vW, capStart: 'beak', capEnd: 'none', drawOrder: 1 }),
        lineStroke('midH', 'h', midXL, yMid, midXR, yMid, { weight: hW, capStart: 'none', capEnd: 'none', drawOrder: 2 }),
        lineStroke('botH', 'h', xLBot, yBot, xRBot, yBot, { weight: hW, capStart: 'none', capEnd: 'none', drawOrder: 3 }),
      ];
    }

    case 'ㅅ': {
      // Sculpted calligraphic arch: curved primary leg + branching right dewdrop leg
      const apexX = isTall ? 0.53 : 0.50;
      const apexY = 0.07;
      const leftX = isWide ? 0.06 : 0.09;
      const rightX = isWide ? 0.94 : 0.91;
      const branchT = isWide ? 0.34 : 0.36;
      const bx = apexX - (apexX - leftX) * branchT * 0.42;
      const by = apexY + (0.93 - apexY) * branchT;
      return [
        curveStroke('leftLeg', 'diag',
          [apexX, apexY],
          [apexX - 0.03, 0.42],
          [leftX + 0.16, 0.75],
          [leftX, 0.93],
          { capStart: 'beak', capEnd: 'taper', drawOrder: 0 }
        ),
        curveStroke('rightLeg', 'diag',
          [bx, by],
          [bx + (rightX - bx) * 0.38, by + 0.18],
          [rightX - 0.14, 0.78],
          [rightX, 0.92],
          { capStart: 'none', capEnd: 'drop', drawOrder: 1 }
        ),
      ];
    }

    case 'ㅇ': {
      // Calligraphic modulated oval (taller oval in V0, rounder/wider in H0/J1)
      const rx = isWide ? 0.40 : isTall ? 0.38 : 0.39;
      const ry = isWide ? 0.41 : isTall ? 0.40 : 0.41;
      return [
        ringStroke('ring', 0.50, 0.50, rx, ry, {
          weight: isTight ? 0.88 : 1.0,
          drawOrder: 0,
        }),
      ];
    }

    case 'ㅈ': {
      const topY = isWide ? 0.12 : 0.10;
      const xL = isWide ? 0.08 : 0.10;
      const xR = isWide ? 0.92 : 0.90;
      const apexX = 0.53;
      const leftFootX = isWide ? 0.06 : 0.10;
      const rightFootX = isWide ? 0.94 : 0.90;
      const by = 0.44;
      const bx = 0.48;
      return [
        lineStroke('topH', 'h', xL, topY, xR, topY, { capStart: 'beak', capEnd: 'drop', drawOrder: 0 }),
        curveStroke('leftLeg', 'diag',
          [apexX, topY + 0.02],
          [apexX - 0.04, 0.44],
          [leftFootX + 0.16, 0.75],
          [leftFootX, 0.93],
          { capStart: 'none', capEnd: 'taper', drawOrder: 1 }
        ),
        curveStroke('rightLeg', 'diag',
          [bx, by],
          [bx + (rightFootX - bx) * 0.40, by + 0.18],
          [rightFootX - 0.13, 0.78],
          [rightFootX, 0.92],
          { capStart: 'none', capEnd: 'drop', drawOrder: 2 }
        ),
      ];
    }

    case 'ㅊ': {
      // Vertical dewdrop crown tick (세로꼭지) + arched roof + sweeping legs
      const tickTop = 0.02;
      const tickBot = isTight ? 0.15 : 0.18;
      const topY = isTight ? 0.27 : 0.29;
      const xL = isWide ? 0.08 : 0.10;
      const xR = isWide ? 0.92 : 0.90;
      const apexX = 0.52;
      const leftFootX = isWide ? 0.06 : 0.10;
      const rightFootX = isWide ? 0.94 : 0.90;
      const by = 0.55;
      const bx = 0.48;
      return [
        lineStroke('crown', 'tick', 0.49, tickTop, 0.51, tickBot, {
          weight: isTight ? 0.90 : 1.0,
          capStart: 'drop', capEnd: 'cut', drawOrder: 0,
        }),
        lineStroke('topH', 'h', xL, topY, xR, topY, {
          weight: isTight ? 0.86 : 0.94,
          capStart: 'beak', capEnd: 'drop', drawOrder: 1,
        }),
        curveStroke('leftLeg', 'diag',
          [apexX, topY + 0.02],
          [apexX - 0.04, 0.55],
          [leftFootX + 0.15, 0.79],
          [leftFootX, 0.94],
          { weight: isTight ? 0.90 : 0.98, capStart: 'none', capEnd: 'taper', drawOrder: 2 }
        ),
        curveStroke('rightLeg', 'diag',
          [bx, by],
          [bx + (rightFootX - bx) * 0.40, by + 0.14],
          [rightFootX - 0.12, 0.81],
          [rightFootX, 0.93],
          { weight: isTight ? 0.90 : 0.98, capStart: 'none', capEnd: 'drop', drawOrder: 3 }
        ),
      ];
    }

    case 'ㅋ': {
      const topY = 0.10;
      const midY = 0.48;
      const cornerX = 0.89;
      const botX = isTall ? 0.52 : isWide ? 0.82 : 0.72;
      return [
        lineStroke('topH', 'h', 0.10, topY, cornerX, topY, { capStart: 'beak', capEnd: 'cut', drawOrder: 0 }),
        curveStroke('rightV', 'v',
          [cornerX, topY],
          [0.88, 0.44],
          [isTall ? 0.76 : 0.85, 0.74],
          [botX, 0.94],
          { capStart: 'none', capEnd: 'taper', drawOrder: 1 }
        ),
        lineStroke('midH', 'h', 0.14, midY, 0.84, midY, {
          weight: isTight ? 0.82 : 0.90,
          capStart: 'beak', capEnd: 'none', drawOrder: 2,
        }),
      ];
    }

    case 'ㅌ': {
      const leftX = 0.14;
      const rightX = 0.90;
      const hW = isTight ? 0.78 : 0.88;
      return [
        lineStroke('topH', 'h', leftX, 0.09, rightX - 0.02, 0.09, { weight: hW, capStart: 'beak', capEnd: 'drop', drawOrder: 0 }),
        lineStroke('midH', 'h', leftX, 0.49, rightX - 0.06, 0.49, { weight: hW, capStart: 'none', capEnd: 'drop', drawOrder: 1 }),
        lineStroke('leftV', 'v', leftX, 0.09, leftX, 0.91, { capStart: 'none', capEnd: 'cut', drawOrder: 2 }),
        lineStroke('botH', 'h', leftX, 0.91, rightX + 0.02, 0.895, { weight: hW, capStart: 'none', capEnd: 'drop', drawOrder: 3 }),
      ];
    }

    case 'ㅍ': {
      // Exact 4-stroke bijection with ㅂ and ㅁ!
      const yT = 0.11;
      const yB = 0.89;
      const xPL = isTight ? 0.29 : 0.31;
      const xPR = isTight ? 0.71 : 0.69;
      const hW = isTight ? 0.80 : 0.90;
      const vW = isTight ? 0.82 : 0.94;
      return [
        lineStroke('leftV', 'v', xPL, yT + 0.01, xPL, yB - 0.01, { weight: vW, capStart: 'none', capEnd: 'none', drawOrder: 1 }),
        lineStroke('rightV', 'v', xPR, yT + 0.01, xPR, yB - 0.01, { weight: vW, capStart: 'none', capEnd: 'none', drawOrder: 2 }),
        lineStroke('topH', 'h', 0.06, yT, 0.94, yT, { weight: hW, capStart: 'beak', capEnd: 'drop', drawOrder: 0 }),
        lineStroke('botH', 'h', 0.06, yB, 0.94, yB, { weight: hW, capStart: 'beak', capEnd: 'drop', drawOrder: 3 }),
      ];
    }

    case 'ㅎ': {
      // Vertical dewdrop crown + crisp roof bar + sculpted ring below
      const isJ2 = ctx === 'J2';
      const tickTop = isJ2 ? -0.01 : 0.01;
      const tickBot = isJ2 ? 0.16 : isTight ? 0.14 : 0.17;
      const barY = isTight ? 0.27 : 0.30;
      const cy = isTight ? 0.65 : 0.66;
      const ry = isTight ? 0.27 : 0.27;
      const rx = isWide ? 0.34 : 0.33;
      const wScale = isTight ? 0.82 : 0.94;
      return [
        lineStroke('crown', 'tick', 0.50, tickTop, 0.50, tickBot, {
          weight: isJ2 ? 1.05 : wScale, capStart: 'drop', capEnd: 'cut', drawOrder: 0,
        }),
        lineStroke('topH', 'h', 0.06, barY, 0.94, barY, {
          weight: wScale * 0.92, capStart: 'beak', capEnd: 'drop', drawOrder: 1,
        }),
        ringStroke('ring', 0.50, cy, rx, ry, {
          weight: wScale * 0.94, drawOrder: 2,
        }),
      ];
    }

    default:
      return [];
  }
}

/**
 * Generates strokes for any consonant (single, twin choseong ㄲㄸㅃㅆㅉ, or double jongseong ㄺㄻ...).
 */
export function getConsonantStrokes(ch, ctx = 'solo') {
  if (TWIN_CHOSEONG.has(ch)) {
    const baseMap = { 'ㄲ': 'ㄱ', 'ㄸ': 'ㄷ', 'ㅃ': 'ㅂ', 'ㅆ': 'ㅅ', 'ㅉ': 'ㅈ' };
    const base = baseMap[ch];
    const subCtx = ctx === 'solo' ? 'V1' : ctx;
    const left = mapStrokesToBox(getBaseConsonantStrokes(base, subCtx), { x: 0.00, y: 0.02, w: 0.46, h: 0.96 }, 0.86);
    const right = mapStrokesToBox(getBaseConsonantStrokes(base, subCtx), { x: 0.54, y: 0.02, w: 0.46, h: 0.96 }, 0.86);
    left.forEach((s) => { s.id = `L_${s.id}`; });
    right.forEach((s) => { s.id = `R_${s.id}`; s.drawOrder += 4; });
    return [...left, ...right];
  }

  if (DOUBLE_JONGSEONG[ch]) {
    const [cL, cR] = DOUBLE_JONGSEONG[ch];
    const left = mapStrokesToBox(getBaseConsonantStrokes(cL, 'J2'), { x: 0.00, y: 0.00, w: 0.46, h: 1.00 }, 0.86);
    const right = mapStrokesToBox(getBaseConsonantStrokes(cR, 'J2'), { x: 0.54, y: 0.00, w: 0.46, h: 1.00 }, 0.86);
    left.forEach((s) => { s.id = `L_${s.id}`; });
    right.forEach((s) => { s.id = `R_${s.id}`; s.drawOrder += 5; });
    return [...left, ...right];
  }

  return getBaseConsonantStrokes(ch, ctx);
}

/**
 * Generates contextual stroke blueprints in local [0..1, 0..1] for any of the 21 Hangul vowels.
 * Context tags: 'V0','V1','H0','H1','C0','C1','solo'.
 */
export function getVowelStrokes(ch, ctx = 'solo') {
  const isSolo = ctx === 'solo';
  const hasJong = ctx === 'V1' || ctx === 'H1' || ctx === 'C1';

  // ---- VERTICAL VOWELS ----
  if (ch === 'ㅏ' || ch === 'ㅑ' || ch === 'ㅓ' || ch === 'ㅕ' || ch === 'ㅣ' ||
      ch === 'ㅐ' || ch === 'ㅒ' || ch === 'ㅔ' || ch === 'ㅖ') {
    const yT = 0.02;
    const yB = 0.98;
    const midY = 0.49;
    const dblDy = hasJong ? 0.15 : 0.13;

    if (ch === 'ㅣ') {
      const sx = isSolo ? 0.50 : 0.54;
      return [
        lineStroke('vStem', 'v', sx, yT, sx, yB, { capStart: 'beak', capEnd: 'cut', drawOrder: 0 }),
      ];
    }

    if (ch === 'ㅏ') {
      const sx = isSolo ? 0.38 : 0.38;
      const tx = isSolo ? 0.78 : 0.94;
      return [
        lineStroke('vStem', 'v', sx, yT, sx, yB, { capStart: 'beak', capEnd: 'cut', drawOrder: 0 }),
        lineStroke('tick1', 'h', sx, midY, tx, midY, { capStart: 'none', capEnd: 'drop', drawOrder: 1 }),
      ];
    }

    if (ch === 'ㅑ') {
      const sx = isSolo ? 0.38 : 0.38;
      const tx = isSolo ? 0.78 : 0.94;
      return [
        lineStroke('vStem', 'v', sx, yT, sx, yB, { capStart: 'beak', capEnd: 'cut', drawOrder: 0 }),
        lineStroke('tick1', 'h', sx, midY - dblDy, tx, midY - dblDy, { capStart: 'none', capEnd: 'drop', drawOrder: 1 }),
        lineStroke('tick2', 'h', sx, midY + dblDy, tx, midY + dblDy, { capStart: 'none', capEnd: 'drop', drawOrder: 2 }),
      ];
    }

    if (ch === 'ㅓ') {
      const sx = isSolo ? 0.62 : 0.64;
      const tx = isSolo ? 0.22 : 0.08;
      return [
        lineStroke('tick1', 'h', tx, midY, sx, midY, { capStart: 'beak', capEnd: 'none', drawOrder: 0 }),
        lineStroke('vStem', 'v', sx, yT, sx, yB, { capStart: 'beak', capEnd: 'cut', drawOrder: 1 }),
      ];
    }

    if (ch === 'ㅕ') {
      const sx = isSolo ? 0.62 : 0.64;
      const tx = isSolo ? 0.22 : 0.08;
      return [
        lineStroke('tick1', 'h', tx, midY - dblDy, sx, midY - dblDy, { capStart: 'beak', capEnd: 'none', drawOrder: 0 }),
        lineStroke('tick2', 'h', tx, midY + dblDy, sx, midY + dblDy, { capStart: 'beak', capEnd: 'none', drawOrder: 1 }),
        lineStroke('vStem', 'v', sx, yT, sx, yB, { capStart: 'beak', capEnd: 'cut', drawOrder: 2 }),
      ];
    }

    if (ch === 'ㅐ') {
      const s1 = isSolo ? 0.28 : 0.26;
      const s2 = isSolo ? 0.74 : 0.84;
      return [
        lineStroke('vStem', 'v', s1, yT, s1, yB, { capStart: 'beak', capEnd: 'cut', drawOrder: 0 }),
        lineStroke('tick1', 'h', s1, midY, s2, midY, { weight: 0.90, capStart: 'none', capEnd: 'none', drawOrder: 1 }),
        lineStroke('vStem2', 'v', s2, yT, s2, yB, { capStart: 'beak', capEnd: 'cut', drawOrder: 2 }),
      ];
    }

    if (ch === 'ㅒ') {
      const s1 = isSolo ? 0.28 : 0.26;
      const s2 = isSolo ? 0.74 : 0.84;
      return [
        lineStroke('vStem', 'v', s1, yT, s1, yB, { capStart: 'beak', capEnd: 'cut', drawOrder: 0 }),
        lineStroke('tick1', 'h', s1, midY - dblDy, s2, midY - dblDy, { weight: 0.88, capStart: 'none', capEnd: 'none', drawOrder: 1 }),
        lineStroke('tick2', 'h', s1, midY + dblDy, s2, midY + dblDy, { weight: 0.88, capStart: 'none', capEnd: 'none', drawOrder: 2 }),
        lineStroke('vStem2', 'v', s2, yT, s2, yB, { capStart: 'beak', capEnd: 'cut', drawOrder: 3 }),
      ];
    }

    if (ch === 'ㅔ') {
      const tx = isSolo ? 0.14 : 0.04;
      const s1 = isSolo ? 0.48 : 0.44;
      const s2 = isSolo ? 0.82 : 0.88;
      return [
        lineStroke('tick1', 'h', tx, midY, s1, midY, { weight: 0.90, capStart: 'beak', capEnd: 'none', drawOrder: 0 }),
        lineStroke('vStem', 'v', s1, yT, s1, yB, { capStart: 'beak', capEnd: 'cut', drawOrder: 1 }),
        lineStroke('vStem2', 'v', s2, yT, s2, yB, { capStart: 'beak', capEnd: 'cut', drawOrder: 2 }),
      ];
    }

    if (ch === 'ㅖ') {
      const tx = isSolo ? 0.14 : 0.04;
      const s1 = isSolo ? 0.48 : 0.44;
      const s2 = isSolo ? 0.82 : 0.88;
      return [
        lineStroke('tick1', 'h', tx, midY - dblDy, s1, midY - dblDy, { weight: 0.88, capStart: 'beak', capEnd: 'none', drawOrder: 0 }),
        lineStroke('tick2', 'h', tx, midY + dblDy, s1, midY + dblDy, { weight: 0.88, capStart: 'beak', capEnd: 'none', drawOrder: 1 }),
        lineStroke('vStem', 'v', s1, yT, s1, yB, { capStart: 'beak', capEnd: 'cut', drawOrder: 2 }),
        lineStroke('vStem2', 'v', s2, yT, s2, yB, { capStart: 'beak', capEnd: 'cut', drawOrder: 3 }),
      ];
    }
  }

  // ---- HORIZONTAL VOWELS ----
  if (ch === 'ㅗ' || ch === 'ㅛ' || ch === 'ㅜ' || ch === 'ㅠ' || ch === 'ㅡ') {
    const xL = isSolo ? 0.08 : 0.02;
    const xR = isSolo ? 0.92 : 0.98;

    if (ch === 'ㅡ') {
      const by = 0.50;
      return [
        lineStroke('hStem', 'h', xL, by, xR, by, { capStart: 'beak', capEnd: 'drop', drawOrder: 0 }),
      ];
    }

    if (ch === 'ㅗ') {
      const by = isSolo ? 0.64 : hasJong ? 0.80 : 0.72;
      const ty = isSolo ? 0.24 : hasJong ? 0.10 : 0.12;
      return [
        lineStroke('tick1', 'v', 0.50, ty, 0.50, by, { capStart: 'beak', capEnd: 'none', drawOrder: 0 }),
        lineStroke('hStem', 'h', xL, by, xR, by, { capStart: 'beak', capEnd: 'drop', drawOrder: 1 }),
      ];
    }

    if (ch === 'ㅛ') {
      const by = isSolo ? 0.64 : hasJong ? 0.80 : 0.72;
      const ty = isSolo ? 0.24 : hasJong ? 0.10 : 0.12;
      return [
        lineStroke('tick1', 'v', 0.34, ty, 0.34, by, { capStart: 'beak', capEnd: 'none', drawOrder: 0 }),
        lineStroke('tick2', 'v', 0.66, ty, 0.66, by, { capStart: 'beak', capEnd: 'none', drawOrder: 1 }),
        lineStroke('hStem', 'h', xL, by, xR, by, { capStart: 'beak', capEnd: 'drop', drawOrder: 2 }),
      ];
    }

    if (ch === 'ㅜ') {
      const by = isSolo ? 0.36 : hasJong ? 0.20 : 0.20;
      const ty = isSolo ? 0.78 : hasJong ? 0.92 : 0.92;
      return [
        lineStroke('hStem', 'h', xL, by, xR, by, { capStart: 'beak', capEnd: 'drop', drawOrder: 0 }),
        lineStroke('tick1', 'v', 0.50, by, 0.50, ty, { capStart: 'none', capEnd: 'cut', drawOrder: 1 }),
      ];
    }

    if (ch === 'ㅠ') {
      const by = isSolo ? 0.36 : hasJong ? 0.20 : 0.20;
      const ty = isSolo ? 0.78 : hasJong ? 0.92 : 0.92;
      return [
        lineStroke('hStem', 'h', xL, by, xR, by, { capStart: 'beak', capEnd: 'drop', drawOrder: 0 }),
        lineStroke('tick1', 'v', 0.34, by, 0.34, ty, { capStart: 'none', capEnd: 'cut', drawOrder: 1 }),
        lineStroke('tick2', 'v', 0.66, by, 0.66, ty, { capStart: 'none', capEnd: 'cut', drawOrder: 2 }),
      ];
    }
  }

  // ---- COMBINED VOWELS (ㅘ, ㅙ, ㅚ, ㅝ, ㅞ, ㅟ, ㅢ) ----
  // Carefully spaced for C0 (no jongseong), C1 (with jongseong), and solo!
  const yVTop = isSolo ? 0.08 : 0.00;
  const yVBot = isSolo ? 0.92 : 1.00;
  const xHLeft = isSolo ? 0.08 : 0.00;

  if (ch === 'ㅘ') {
    const hY = isSolo ? 0.68 : hasJong ? 0.88 : 0.70;
    const tY = isSolo ? 0.44 : hasJong ? 0.65 : 0.52;
    const tX = isSolo ? 0.34 : 0.29;
    const hEnd = isSolo ? 0.62 : 0.65;
    const vX = isSolo ? 0.74 : 0.78;
    const rTickY = isSolo ? 0.48 : hasJong ? 0.44 : 0.44;
    return [
      lineStroke('hTick', 'v', tX, tY, tX, hY, { capStart: 'beak', capEnd: 'none', drawOrder: 0 }),
      lineStroke('hStem', 'h', xHLeft, hY, hEnd, hY, { capStart: 'beak', capEnd: 'drop', drawOrder: 1 }),
      lineStroke('vStem', 'v', vX, yVTop, vX, yVBot, { capStart: 'beak', capEnd: 'cut', drawOrder: 2 }),
      lineStroke('vTick', 'h', vX, rTickY, isSolo ? 0.94 : 0.98, rTickY, { capStart: 'none', capEnd: 'drop', drawOrder: 3 }),
    ];
  }

  if (ch === 'ㅙ') {
    const hY = isSolo ? 0.68 : hasJong ? 0.88 : 0.70;
    const tY = isSolo ? 0.44 : hasJong ? 0.65 : 0.52;
    const tX = isSolo ? 0.28 : 0.24;
    const hEnd = isSolo ? 0.54 : 0.57;
    const v1 = isSolo ? 0.68 : 0.71;
    const v2 = isSolo ? 0.89 : 0.94;
    const rTickY = isSolo ? 0.48 : hasJong ? 0.44 : 0.44;
    return [
      lineStroke('hTick', 'v', tX, tY, tX, hY, { weight: 0.92, capStart: 'beak', capEnd: 'none', drawOrder: 0 }),
      lineStroke('hStem', 'h', xHLeft, hY, hEnd, hY, { weight: 0.92, capStart: 'beak', capEnd: 'drop', drawOrder: 1 }),
      lineStroke('vStem', 'v', v1, yVTop, v1, yVBot, { weight: 0.92, capStart: 'beak', capEnd: 'cut', drawOrder: 2 }),
      lineStroke('vTick', 'h', v1, rTickY, v2, rTickY, { weight: 0.86, capStart: 'none', capEnd: 'none', drawOrder: 3 }),
      lineStroke('vStem2', 'v', v2, yVTop, v2, yVBot, { weight: 0.92, capStart: 'beak', capEnd: 'cut', drawOrder: 4 }),
    ];
  }

  if (ch === 'ㅚ') {
    const hY = isSolo ? 0.68 : hasJong ? 0.88 : 0.70;
    const tY = isSolo ? 0.44 : hasJong ? 0.65 : 0.52;
    const tX = isSolo ? 0.36 : 0.31;
    const hEnd = isSolo ? 0.68 : 0.69;
    const vX = isSolo ? 0.82 : 0.84;
    return [
      lineStroke('hTick', 'v', tX, tY, tX, hY, { capStart: 'beak', capEnd: 'none', drawOrder: 0 }),
      lineStroke('hStem', 'h', xHLeft, hY, hEnd, hY, { capStart: 'beak', capEnd: 'drop', drawOrder: 1 }),
      lineStroke('vStem', 'v', vX, yVTop, vX, yVBot, { capStart: 'beak', capEnd: 'cut', drawOrder: 2 }),
    ];
  }

  if (ch === 'ㅝ') {
    // ㅓ's inward tick sits safely BELOW ㅜ's horizontal bar and RIGHT of ㅜ's downward leg!
    const hY = isSolo ? 0.42 : hasJong ? 0.69 : 0.55;
    const legBot = isSolo ? 0.84 : hasJong ? 0.99 : 0.95;
    const legX = isSolo ? 0.31 : 0.28;
    const hEnd = isSolo ? 0.63 : 0.65;
    const vX = isSolo ? 0.82 : 0.82;
    const inTickY = isSolo ? 0.64 : hasJong ? 0.88 : 0.73;
    const inTickL = isSolo ? 0.52 : 0.51;
    return [
      lineStroke('hStem', 'h', xHLeft, hY, hEnd, hY, { capStart: 'beak', capEnd: 'drop', drawOrder: 0 }),
      lineStroke('hTick', 'v', legX, hY, legX, legBot, { capStart: 'none', capEnd: 'cut', drawOrder: 1 }),
      lineStroke('vTick', 'h', inTickL, inTickY, vX, inTickY, { capStart: 'beak', capEnd: 'none', drawOrder: 2 }),
      lineStroke('vStem', 'v', vX, yVTop, vX, yVBot, { capStart: 'beak', capEnd: 'cut', drawOrder: 3 }),
    ];
  }

  if (ch === 'ㅞ') {
    // High-density stress case (뷁, 쮏, 휄): crisp channels between ㅜ leg, ㅔ inward tick, and twin stems!
    const hY = isSolo ? 0.42 : hasJong ? 0.69 : 0.54;
    const legBot = isSolo ? 0.84 : hasJong ? 0.99 : 0.95;
    const legX = isSolo ? 0.26 : 0.24;
    const hEnd = isSolo ? 0.54 : 0.56;
    const v1 = isSolo ? 0.70 : 0.71;
    const v2 = isSolo ? 0.90 : 0.94;
    const inTickY = isSolo ? 0.64 : hasJong ? 0.88 : 0.72;
    const inTickL = isSolo ? 0.45 : 0.47;
    return [
      lineStroke('hStem', 'h', xHLeft, hY, hEnd, hY, { weight: 0.90, capStart: 'beak', capEnd: 'drop', drawOrder: 0 }),
      lineStroke('hTick', 'v', legX, hY, legX, legBot, { weight: 0.90, capStart: 'none', capEnd: 'cut', drawOrder: 1 }),
      lineStroke('vTick', 'h', inTickL, inTickY, v1, inTickY, { weight: 0.86, capStart: 'beak', capEnd: 'none', drawOrder: 2 }),
      lineStroke('vStem', 'v', v1, yVTop, v1, yVBot, { weight: 0.90, capStart: 'beak', capEnd: 'cut', drawOrder: 3 }),
      lineStroke('vStem2', 'v', v2, yVTop, v2, yVBot, { weight: 0.90, capStart: 'beak', capEnd: 'cut', drawOrder: 4 }),
    ];
  }

  if (ch === 'ㅟ') {
    const hY = isSolo ? 0.42 : hasJong ? 0.69 : 0.55;
    const legBot = isSolo ? 0.84 : hasJong ? 0.99 : 0.95;
    const legX = isSolo ? 0.34 : 0.30;
    const hEnd = isSolo ? 0.68 : 0.69;
    const vX = isSolo ? 0.82 : 0.84;
    return [
      lineStroke('hStem', 'h', xHLeft, hY, hEnd, hY, { capStart: 'beak', capEnd: 'drop', drawOrder: 0 }),
      lineStroke('hTick', 'v', legX, hY, legX, legBot, { capStart: 'none', capEnd: 'cut', drawOrder: 1 }),
      lineStroke('vStem', 'v', vX, yVTop, vX, yVBot, { capStart: 'beak', capEnd: 'cut', drawOrder: 2 }),
    ];
  }

  if (ch === 'ㅢ') {
    // ㅡ terminates cleanly before ㅣ with generous optical air gap
    const hY = isSolo ? 0.56 : hasJong ? 0.82 : 0.69;
    const hEnd = isSolo ? 0.68 : 0.70;
    const vX = isSolo ? 0.84 : 0.85;
    return [
      lineStroke('hStem', 'h', xHLeft, hY, hEnd, hY, { capStart: 'beak', capEnd: 'drop', drawOrder: 0 }),
      lineStroke('vStem', 'v', vX, yVTop, vX, yVBot, { capStart: 'beak', capEnd: 'cut', drawOrder: 1 }),
    ];
  }

  return [];
}

/**
 * Minimal calligraphic stroke glyphs for punctuation and HUD digits (zero system fonts!).
 */
export function getSymbolStrokes(ch) {
  switch (ch) {
    case ',':
      return [
        curveStroke('comma', 'diag',
          [0.44, 0.72], [0.46, 0.80], [0.42, 0.90], [0.30, 0.96],
          { weight: 1.05, capStart: 'drop', capEnd: 'taper', drawOrder: 0 }
        ),
      ];
    case '.':
      return [
        lineStroke('dot', 'tick', 0.48, 0.80, 0.50, 0.87, { weight: 1.1, capStart: 'drop', capEnd: 'drop' }),
      ];
    case '·':
      return [
        lineStroke('middot', 'tick', 0.50, 0.46, 0.50, 0.54, { weight: 1.05, capStart: 'drop', capEnd: 'drop' }),
      ];
    case ':':
      return [
        lineStroke('dot1', 'tick', 0.50, 0.34, 0.50, 0.41, { weight: 1.0, capStart: 'drop', capEnd: 'drop' }),
        lineStroke('dot2', 'tick', 0.50, 0.68, 0.50, 0.75, { weight: 1.0, capStart: 'drop', capEnd: 'drop' }),
      ];
    case '/':
      return [
        lineStroke('slash', 'diag', 0.70, 0.14, 0.30, 0.88, { weight: 0.85, capStart: 'cut', capEnd: 'cut' }),
      ];
    case '-':
    case '—':
      return [
        lineStroke('dash', 'h', 0.18, 0.52, 0.82, 0.52, { weight: 0.85, capStart: 'cut', capEnd: 'drop' }),
      ];
    case '?':
      return [
        curveStroke('qTop', 'curve', [0.28, 0.28], [0.28, 0.10], [0.74, 0.10], [0.72, 0.32], { weight: 0.9 }),
        curveStroke('qMid', 'curve', [0.72, 0.32], [0.70, 0.48], [0.50, 0.48], [0.50, 0.64], { weight: 0.9 }),
        lineStroke('qDot', 'tick', 0.50, 0.78, 0.50, 0.85, { weight: 1.0, capStart: 'drop', capEnd: 'drop' }),
      ];
    case '!':
      return [
        lineStroke('exBar', 'v', 0.50, 0.14, 0.50, 0.64, { weight: 0.95, capStart: 'beak', capEnd: 'taper' }),
        lineStroke('exDot', 'tick', 0.50, 0.78, 0.50, 0.85, { weight: 1.0, capStart: 'drop', capEnd: 'drop' }),
      ];
    // Digits 0-9 for HUD timecode and specimen labels
    case '0':
      return [ringStroke('d0', 0.50, 0.52, 0.28, 0.36, { weight: 0.86 })];
    case '1':
      return [
        lineStroke('d1a', 'diag', 0.34, 0.26, 0.52, 0.16, { weight: 0.82, capStart: 'cut', capEnd: 'none' }),
        lineStroke('d1b', 'v', 0.52, 0.16, 0.52, 0.88, { weight: 0.92, capStart: 'none', capEnd: 'cut' }),
      ];
    case '2':
      return [
        curveStroke('d2a', 'curve', [0.24, 0.30], [0.28, 0.12], [0.76, 0.12], [0.74, 0.34], { weight: 0.86 }),
        curveStroke('d2b', 'diag', [0.74, 0.34], [0.72, 0.50], [0.40, 0.70], [0.24, 0.86], { weight: 0.86, capStart: 'none' }),
        lineStroke('d2c', 'h', 0.24, 0.86, 0.78, 0.86, { weight: 0.86, capStart: 'none', capEnd: 'drop' }),
      ];
    case '3':
      return [
        curveStroke('d3a', 'curve', [0.26, 0.24], [0.36, 0.12], [0.74, 0.14], [0.72, 0.34], { weight: 0.86 }),
        curveStroke('d3b', 'curve', [0.72, 0.34], [0.70, 0.48], [0.52, 0.50], [0.42, 0.50], { weight: 0.84, capStart: 'none' }),
        curveStroke('d3c', 'curve', [0.42, 0.50], [0.74, 0.50], [0.78, 0.86], [0.46, 0.88], { weight: 0.86, capStart: 'none' }),
        curveStroke('d3d', 'curve', [0.46, 0.88], [0.34, 0.88], [0.26, 0.82], [0.24, 0.76], { weight: 0.84, capStart: 'none' }),
      ];
    case '4':
      return [
        lineStroke('d4a', 'diag', 0.62, 0.16, 0.20, 0.66, { weight: 0.86, capStart: 'cut', capEnd: 'none' }),
        lineStroke('d4b', 'h', 0.20, 0.66, 0.82, 0.66, { weight: 0.84, capStart: 'none', capEnd: 'drop' }),
        lineStroke('d4c', 'v', 0.62, 0.16, 0.62, 0.88, { weight: 0.90, capStart: 'none', capEnd: 'cut' }),
      ];
    case '5':
      return [
        lineStroke('d5a', 'h', 0.74, 0.17, 0.28, 0.17, { weight: 0.84, capStart: 'cut', capEnd: 'none' }),
        lineStroke('d5b', 'v', 0.28, 0.17, 0.26, 0.48, { weight: 0.86, capStart: 'none', capEnd: 'none' }),
        curveStroke('d5c', 'curve', [0.26, 0.48], [0.44, 0.40], [0.78, 0.46], [0.75, 0.68], { weight: 0.88, capStart: 'none' }),
        curveStroke('d5d', 'curve', [0.75, 0.68], [0.72, 0.88], [0.36, 0.92], [0.24, 0.78], { weight: 0.86, capStart: 'none' }),
      ];
    case '6':
      return [
        curveStroke('d6a', 'curve', [0.68, 0.18], [0.34, 0.18], [0.22, 0.44], [0.24, 0.68], { weight: 0.88 }),
        ringStroke('d6b', 0.50, 0.68, 0.25, 0.20, { weight: 0.84 }),
      ];
    case '7':
      return [
        lineStroke('d7a', 'h', 0.22, 0.18, 0.78, 0.18, { weight: 0.86, capStart: 'beak', capEnd: 'cut' }),
        curveStroke('d7b', 'diag', [0.78, 0.18], [0.64, 0.42], [0.48, 0.66], [0.40, 0.88], { weight: 0.90, capStart: 'none', capEnd: 'taper' }),
      ];
    case '8':
      return [
        ringStroke('d8a', 0.50, 0.34, 0.22, 0.18, { weight: 0.82 }),
        ringStroke('d8b', 0.50, 0.69, 0.26, 0.20, { weight: 0.84 }),
      ];
    case '9':
      return [
        ringStroke('d9a', 0.50, 0.36, 0.25, 0.20, { weight: 0.84 }),
        curveStroke('d9b', 'curve', [0.75, 0.36], [0.76, 0.64], [0.58, 0.86], [0.30, 0.86], { weight: 0.88, capStart: 'none' }),
      ];
    default:
      return [];
  }
}

/**
 * Builds complete structured glyph data (grouped by jamo component!) for any character.
 * Returns { info, layout, parts: [{ role: 'cho'|'jung'|'jong'|'solo'|'symbol', ch, box, strokes }] }
 */
export function buildGlyph(ch) {
  const info = decomposeChar(ch);
  if (info.kind === 'space' || info.kind === 'empty') {
    return { info, layout: null, parts: [] };
  }

  if (info.kind === 'syllable') {
    const layout = computeSyllableLayout(info);
    const parts = [];

    const choStrokes = mapStrokesToBox(
      getConsonantStrokes(info.cho, layout.beol),
      layout.choBox,
      layout.choWeight
    );
    parts.push({ role: 'cho', ch: info.cho, box: layout.choBox, strokes: choStrokes });

    const jungStrokes = mapStrokesToBox(
      getVowelStrokes(info.jung, layout.beol),
      layout.jungBox,
      layout.jungWeight
    );
    parts.push({ role: 'jung', ch: info.jung, box: layout.jungBox, strokes: jungStrokes });

    if (info.hasJong) {
      const jongCtx = info.isDoubleJong ? 'J2' : 'J1';
      const jongStrokes = mapStrokesToBox(
        getConsonantStrokes(info.jong, jongCtx),
        layout.jongBox,
        layout.jongWeight
      );
      parts.push({ role: 'jong', ch: info.jong, box: layout.jongBox, strokes: jongStrokes });
    }

    return { info, layout, parts };
  }

  if (info.kind === 'jamo') {
    const box = { x: 0.12, y: 0.12, w: 0.76, h: 0.76 };
    let raw;
    if (info.jamoRole === 'vowel') {
      raw = getVowelStrokes(info.ch, 'solo');
    } else {
      raw = getConsonantStrokes(info.ch, 'solo');
    }
    const strokes = mapStrokesToBox(raw, box, 1.0);
    return {
      info,
      layout: { beol: 'solo', soloBox: box },
      parts: [{ role: 'solo', ch: info.ch, box, strokes }],
    };
  }

  // Punctuation / digits
  const box = { x: 0.06, y: 0.06, w: 0.88, h: 0.88 };
  const strokes = mapStrokesToBox(getSymbolStrokes(ch), box, 1.0);
  return {
    info,
    layout: { beol: 'symbol', soloBox: box },
    parts: [{ role: 'symbol', ch, box, strokes }],
  };
}
