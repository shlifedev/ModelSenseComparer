// Calligraphic variable-width ribbon & dewdrop-terminal Canvas 2D stroke renderer
// Implements the visual voice of "낱자체":
// - Flat-nib vertical/horizontal weight contrast (1.0 : 0.60)
// - Subtle sculpted entry beak (돌기/부리)
// - Raindrop/dewdrop terminal swell (방울 맺음) echoing falling night letters
// - Modulated calligraphic oval for ㅇ (thick vertical flanks, thin crown/base)
// - Exact de Casteljau trim for smooth stroke drawing animations

import { buildGlyph } from './jamo-strokes.js';

function evalCubic(pts, t) {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  const a = mt2 * mt;
  const b = 3 * mt2 * t;
  const c = 3 * mt * t2;
  const d = t2 * t;
  return [
    a * pts[0][0] + b * pts[1][0] + c * pts[2][0] + d * pts[3][0],
    a * pts[0][1] + b * pts[1][1] + c * pts[2][1] + d * pts[3][1],
  ];
}

function evalCubicDeriv(pts, t) {
  const mt = 1 - t;
  const a = 3 * mt * mt;
  const b = 6 * mt * t;
  const c = 3 * t * t;
  return [
    a * (pts[1][0] - pts[0][0]) + b * (pts[2][0] - pts[1][0]) + c * (pts[3][0] - pts[2][0]),
    a * (pts[1][1] - pts[0][1]) + b * (pts[2][1] - pts[1][1]) + c * (pts[3][1] - pts[2][1]),
  ];
}

// Subdivide cubic Bezier to sub-interval [0, t]
function splitCubicLeft(pts, t) {
  const lerpP = (p, q) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const p01 = lerpP(pts[0], pts[1]);
  const p12 = lerpP(pts[1], pts[2]);
  const p23 = lerpP(pts[2], pts[3]);
  const p012 = lerpP(p01, p12);
  const p123 = lerpP(p12, p23);
  const p0123 = lerpP(p012, p123);
  return [pts[0], p01, p012, p0123];
}

// Subdivide cubic Bezier to sub-interval [t0, t1]
function sliceCubic(pts, t0, t1) {
  if (t0 <= 0.0001 && t1 >= 0.9999) return pts;
  const left = splitCubicLeft(pts, Math.min(1, Math.max(0.001, t1)));
  if (t0 <= 0.0001) return left;
  const u = t0 / Math.max(0.001, t1);
  // Reverse left, split from right, reverse back
  const rev = [left[3], left[2], left[1], left[0]];
  const rightRev = splitCubicLeft(rev, 1 - u);
  return [rightRev[3], rightRev[2], rightRev[1], rightRev[0]];
}

// Check if a cubic is effectively a straight line
function isNearlyStraight(pts) {
  const dx = pts[3][0] - pts[0][0];
  const dy = pts[3][1] - pts[0][1];
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return true;
  const dist1 = Math.abs((pts[1][0] - pts[0][0]) * dy - (pts[1][1] - pts[0][1]) * dx) / len;
  const dist2 = Math.abs((pts[2][0] - pts[0][0]) * dy - (pts[2][1] - pts[0][1]) * dx) / len;
  return dist1 < 0.003 && dist2 < 0.003;
}

/**
 * Draws a single calligraphic cubic curve stroke in pixel coordinates.
 */
function drawCurveStroke(ctx, stroke, ox, oy, size, baseWidth, trimStart = 0, trimEnd = 1) {
  if (trimEnd - trimStart <= 0.002) return;

  const rawPts = sliceCubic(stroke.pts, trimStart, trimEnd);
  const pts = rawPts.map(([px, py]) => [ox + px * size, oy + py * size]);

  const chord = Math.hypot(pts[3][0] - pts[0][0], pts[3][1] - pts[0][1]);
  if (chord < 0.35) return;

  const straight = isNearlyStraight(rawPts);
  const steps = straight ? 8 : 16;

  const leftEdge = [];
  const rightEdge = [];

  const capStart = trimStart > 0.02 ? 'cut' : (stroke.capStart || 'cut');
  const capEnd = trimEnd < 0.98 ? 'cut' : (stroke.capEnd || 'cut');

  // Precompute tangent angles and half-widths along the curve
  let lastUx = 1;
  let lastUy = 0;

  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const [x, y] = evalCubic(pts, u);
    let [dx, dy] = evalCubicDeriv(pts, u);
    let dlen = Math.hypot(dx, dy);
    if (dlen < 1e-4) {
      dx = pts[3][0] - pts[0][0];
      dy = pts[3][1] - pts[0][1];
      dlen = Math.hypot(dx, dy);
    }
    const ux = dlen > 1e-4 ? dx / dlen : lastUx;
    const uy = dlen > 1e-4 ? dy / dlen : lastUy;
    lastUx = ux;
    lastUy = uy;
    const nx = -uy;
    const ny = ux;

    // Flat-nib calligraphic orientation contrast:
    // Vertical strokes (|uy|=1) = full 1.00 weight; horizontal strokes (|uy|=0) = 0.60 weight
    let orientMod = 0.60 + 0.40 * Math.abs(uy);
    if (stroke.role === 'tick') {
      orientMod = 0.92;
    }

    // Longitudinal calligraphic waist & terminal profile
    let envL = 1.0;
    let envR = 1.0;

    // Subtle mid-stroke poetic waist (slight ink tension)
    const waist = 1.0 - 0.06 * Math.sin(Math.PI * u);
    envL *= waist;
    envR *= waist;

    // Sculpted entry beak (돌기/부리)
    if (capStart === 'beak' && u < 0.22) {
      const k = 1 - u / 0.22;
      const k2 = k * k;
      // Asymmetric calligraphic nib entry flare
      envL *= 1.0 + 0.28 * k2;
      envR *= 1.0 + 0.08 * k2;
    } else if (capStart === 'drop' && u < 0.30) {
      const k = 1 - u / 0.30;
      const swell = 1.0 + 0.22 * Math.sin(k * Math.PI * 0.8);
      envL *= swell;
      envR *= swell;
    }

    // Exit terminal personality
    if (capEnd === 'drop' && u > 0.72) {
      const k = (u - 0.72) / 0.28;
      // Gentle raindrop swell peaking around k=0.65, softly rounding at tip
      const swell = 1.0 + 0.24 * Math.sin(k * Math.PI * 0.85) - (k > 0.85 ? (k - 0.85) * 1.1 : 0);
      envL *= Math.max(0.45, swell);
      envR *= Math.max(0.45, swell);
    } else if (capEnd === 'taper' && u > 0.48) {
      const k = (u - 0.48) / 0.52;
      const taper = 1.0 - 0.68 * (k * k);
      envL *= Math.max(0.24, taper);
      envR *= Math.max(0.24, taper);
    }

    const hw = 0.5 * baseWidth * stroke.weight * orientMod;
    // Flush orthogonal corner overlap for joined 'none' caps (eliminates step seams at monumental scale!)
    let ext = 0;
    const joinOverhang = stroke.role === 'h'
      ? 0.5 * baseWidth * stroke.weight * 0.94
      : 0.5 * baseWidth * stroke.weight * 0.54;
    if (i === 0 && capStart === 'beak') ext = -hw * 0.24;
    if (i === 0 && capStart === 'none') ext = -joinOverhang;
    if (i === steps && capEnd === 'none') ext = joinOverhang;

    const px = x + ux * ext;
    const py = y + uy * ext;

    // Slight slanted pen-cut offset at endpoints
    let slantL = 0;
    let slantR = 0;
    if (i === 0 && (capStart === 'beak' || capStart === 'cut')) {
      slantL = -hw * 0.28;
      slantR = hw * 0.14;
    } else if (i === steps && capEnd === 'cut') {
      slantL = hw * 0.16;
      slantR = -hw * 0.16;
    }

    leftEdge.push([px + nx * hw * envL + ux * slantL, py + ny * hw * envL + uy * slantL]);
    rightEdge.push([px - nx * hw * envR + ux * slantR, py - ny * hw * envR + uy * slantR]);
  }

  ctx.beginPath();
  ctx.moveTo(leftEdge[0][0], leftEdge[0][1]);
  for (let i = 1; i < leftEdge.length; i++) {
    ctx.lineTo(leftEdge[i][0], leftEdge[i][1]);
  }

  // Smooth rounded dewdrop cap at end if capEnd === 'drop'
  if (capEnd === 'drop') {
    const endL = leftEdge[leftEdge.length - 1];
    const endR = rightEdge[rightEdge.length - 1];
    const midX = (endL[0] + endR[0]) * 0.5 + lastUx * baseWidth * stroke.weight * 0.34;
    const midY = (endL[1] + endR[1]) * 0.5 + lastUy * baseWidth * stroke.weight * 0.34;
    ctx.quadraticCurveTo(midX, midY, endR[0], endR[1]);
  } else {
    ctx.lineTo(rightEdge[rightEdge.length - 1][0], rightEdge[rightEdge.length - 1][1]);
  }

  for (let i = rightEdge.length - 2; i >= 0; i--) {
    ctx.lineTo(rightEdge[i][0], rightEdge[i][1]);
  }

  // Smooth rounded drop cap at start if capStart === 'drop'
  if (capStart === 'drop') {
    const [dx0, dy0] = evalCubicDeriv(pts, 0);
    const dl0 = Math.hypot(dx0, dy0) || 1;
    const ux0 = dx0 / dl0;
    const uy0 = dy0 / dl0;
    const stL = leftEdge[0];
    const stR = rightEdge[0];
    const midX = (stL[0] + stR[0]) * 0.5 - ux0 * baseWidth * stroke.weight * 0.30;
    const midY = (stL[1] + stR[1]) * 0.5 - uy0 * baseWidth * stroke.weight * 0.30;
    ctx.quadraticCurveTo(midX, midY, stL[0], stL[1]);
  }

  ctx.closePath();
  ctx.fill();
}

/**
 * Draws a sculpted calligraphic modulated ring (ㅇ) with flat-nib stress contrast.
 * Supports full closed ring (evenodd fill) or partial arc trim during draw-on.
 */
function drawRingStroke(ctx, stroke, ox, oy, size, baseWidth, trimStart = 0, trimEnd = 1) {
  if (trimEnd - trimStart <= 0.002) return;

  const cx = ox + stroke.cx * size;
  const cy = oy + stroke.cy * size;
  const rx = Math.max(0.5, stroke.rx * size);
  const ry = Math.max(0.5, stroke.ry * size);

  const fullW = baseWidth * stroke.weight;
  const segs = 40;
  const startAngle = -Math.PI * 0.5 + trimStart * Math.PI * 2;
  const endAngle = -Math.PI * 0.5 + trimEnd * Math.PI * 2;
  const isClosed = trimStart <= 0.002 && trimEnd >= 0.998;

  // Calligraphic stress: vertical flanks (cos θ ≈ ±1) are thick; top/bottom (sin θ ≈ ±1) are thin
  const stressTilt = 0.18; // ~10 degrees poetic calligraphic nib tilt

  const outerPts = [];
  const innerPts = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const theta = startAngle + (endAngle - startAngle) * u;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    // Point on centerline ellipse
    const px = cx + rx * cosT;
    const py = cy + ry * sinT;

    // Outward unit normal of ellipse
    let nx = cosT / rx;
    let ny = sinT / ry;
    const nlen = Math.hypot(nx, ny) || 1;
    nx /= nlen;
    ny /= nlen;

    // Tangent angle modulation (vertical tangent -> thick, horizontal tangent -> thin)
    const stress = Math.abs(Math.cos(theta - stressTilt));
    const hw = 0.5 * fullW * (0.56 + 0.44 * stress);

    // Clamp inner radius so small glyphs never self-intersect
    const safeInnerHw = Math.min(hw, Math.min(rx, ry) * 0.62);

    outerPts.push([px + nx * hw, py + ny * hw]);
    innerPts.push([px - nx * safeInnerHw, py - ny * safeInnerHw]);
  }

  ctx.beginPath();
  if (isClosed) {
    ctx.moveTo(outerPts[0][0], outerPts[0][1]);
    for (let i = 1; i < outerPts.length; i++) {
      ctx.lineTo(outerPts[i][0], outerPts[i][1]);
    }
    ctx.closePath();

    ctx.moveTo(innerPts[0][0], innerPts[0][1]);
    for (let i = innerPts.length - 1; i >= 0; i--) {
      ctx.lineTo(innerPts[i][0], innerPts[i][1]);
    }
    ctx.closePath();
    ctx.fill('evenodd');
  } else {
    ctx.moveTo(outerPts[0][0], outerPts[0][1]);
    for (let i = 1; i < outerPts.length; i++) {
      ctx.lineTo(outerPts[i][0], outerPts[i][1]);
    }
    for (let i = innerPts.length - 1; i >= 0; i--) {
      ctx.lineTo(innerPts[i][0], innerPts[i][1]);
    }
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * Draws a list of stroke objects inside the em-square [x, y, size, size].
 *
 * Options:
 * - color: fillStyle string
 * - alpha: opacity (0..1)
 * - thicknessScale: stroke thickness multiplier (default 1.0)
 * - trim: 0..1 progressive sequential stroke drawing (in calligraphic drawOrder!)
 * - uniformTrim: 0..1 simultaneous trim on all strokes
 * - rotation: radians around glyph center
 * - scaleX / scaleY: scale around glyph center
 */
export function drawStrokes(ctx, strokes, x, y, size, opts = {}) {
  if (!strokes || strokes.length === 0) return;
  const alpha = opts.alpha ?? 1.0;
  if (alpha <= 0.002 || size <= 0.5) return;

  const thicknessScale = opts.thicknessScale ?? 1.0;
  // Optical small-size legibility boost (< 24px) + rich calligraphic stem thickness (~7.0% of em-square)
  const smallBoost = size < 24 ? 1.15 : 1.0;
  const baseWidth = Math.max(1.05, size * 0.070 * thicknessScale * smallBoost);

  ctx.save();
  if (opts.rotation || (opts.scaleX && opts.scaleX !== 1) || (opts.scaleY && opts.scaleY !== 1)) {
    const cx = x + size * 0.5;
    const cy = y + size * 0.5;
    ctx.translate(cx, cy);
    if (opts.rotation) ctx.rotate(opts.rotation);
    if (opts.scaleX !== undefined || opts.scaleY !== undefined) {
      ctx.scale(opts.scaleX ?? 1, opts.scaleY ?? 1);
    }
    ctx.translate(-cx, -cy);
  }

  ctx.globalAlpha *= alpha;
  if (opts.color) ctx.fillStyle = opts.color;

  const hasSeqTrim = opts.trim !== undefined && opts.trim < 0.999;
  const uniformTrim = opts.uniformTrim ?? 1.0;

  // Sort by drawOrder only when sequential trimming
  const list = hasSeqTrim
    ? [...strokes].sort((a, b) => (a.drawOrder ?? 0) - (b.drawOrder ?? 0))
    : strokes;

  const n = list.length;
  for (let i = 0; i < n; i++) {
    const s = list[i];
    let tStart = 0;
    let tEnd = uniformTrim;

    if (hasSeqTrim) {
      // Staggered overlapping draw-on so strokes flow fluidly like ink
      const span = 1.0 / (n * 0.65 + 0.35);
      const start = (i / Math.max(1, n)) * (1 - span);
      const local = Math.max(0, Math.min(1, (opts.trim - start) / span));
      tEnd = Math.min(tEnd, local);
    }

    if (s.alpha !== undefined) {
      ctx.save();
      ctx.globalAlpha *= s.alpha;
    }

    if (s.kind === 'ring') {
      drawRingStroke(ctx, s, x, y, size, baseWidth, tStart, tEnd);
    } else {
      drawCurveStroke(ctx, s, x, y, size, baseWidth, tStart, tEnd);
    }

    if (s.alpha !== undefined) {
      ctx.restore();
    }
  }

  ctx.restore();
}

// Glyph cache for instant zero-allocation playback rendering
const glyphCache = new Map();

export function getCachedGlyph(ch) {
  let g = glyphCache.get(ch);
  if (!g) {
    g = buildGlyph(ch);
    if (glyphCache.size > 4096) glyphCache.clear();
    glyphCache.set(ch, g);
  }
  return g;
}

/**
 * Draws a single character (any of 11,172 Hangul syllables, standalone jamo, or punctuation/digits).
 * Supports per-part coloring via opts.partColors = { cho, jung, jong, solo }.
 */
export function drawGlyph(ctx, ch, x, y, size, opts = {}) {
  const glyph = getCachedGlyph(ch);
  if (!glyph.parts || glyph.parts.length === 0) return;

  if (opts.partColors || opts.partTransforms) {
    for (const part of glyph.parts) {
      const pColor = opts.partColors?.[part.role] ?? opts.color;
      const pTrans = opts.partTransforms?.[part.role];
      const dx = pTrans?.dx ?? 0;
      const dy = pTrans?.dy ?? 0;
      const pAlpha = (pTrans?.alpha ?? 1.0) * (opts.alpha ?? 1.0);
      drawStrokes(ctx, part.strokes, x + dx, y + dy, size, {
        ...opts,
        color: pColor,
        alpha: pAlpha,
        rotation: pTrans?.rotation ?? opts.rotation,
        scaleX: pTrans?.scaleX ?? opts.scaleX,
        scaleY: pTrans?.scaleY ?? opts.scaleY,
        trim: pTrans?.trim ?? opts.trim,
      });
    }
  } else {
    const allStrokes = glyph.parts.flatMap((p) => p.strokes);
    drawStrokes(ctx, allStrokes, x, y, size, opts);
  }
}

/**
 * Computes advance width (in multiples of em size) for custom-drawn strings.
 */
export function getCharAdvance(ch) {
  if (ch === ' ') return 0.44;
  if (ch === ',' || ch === '.' || ch === ':' || ch === '·') return 0.42;
  if (ch === '/' || ch === '-' || ch === '—') return 0.56;
  if (ch >= '0' && ch <= '9') return 0.64;
  return 1.0;
}

/**
 * Measures total pixel width of a string rendered in Natja-che.
 */
export function measureText(text, size, tracking = 0.08) {
  let total = 0;
  const chars = [...text];
  for (let i = 0; i < chars.length; i++) {
    total += getCharAdvance(chars[i]) * size;
    if (i < chars.length - 1) total += tracking * size;
  }
  return total;
}

/**
 * Draws a full line of text using 100% custom Natja-che strokes (zero fillText!).
 */
export function drawTextLine(ctx, text, x, y, size, opts = {}) {
  const tracking = opts.tracking ?? 0.08;
  const align = opts.align ?? 'left';
  const totalW = measureText(text, size, tracking);
  let curX = align === 'center' ? x - totalW * 0.5 : align === 'right' ? x - totalW : x;
  const topY = opts.baseline === 'middle' ? y - size * 0.5 : y;

  const chars = [...text];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const adv = getCharAdvance(ch) * size;
    if (ch !== ' ') {
      // Center narrow punctuation/digits in their advance box
      const glyphOffset = (adv - size) * 0.5;
      const charColor = typeof opts.colorFn === 'function' ? opts.colorFn(ch, i) : opts.color;
      drawGlyph(ctx, ch, curX + glyphOffset, topY, size, {
        ...opts,
        color: charColor,
      });
    }
    curX += adv + tracking * size;
  }
}
