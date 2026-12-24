/*
 * 밤낱체 (Bamnatche) — Variable-width calligraphic stroke renderer,
 * Hangul syllable decomposer (all 11,172 modern Hangul syllables U+AC00..U+D7A3),
 * write-on trimming, and stroke-to-stroke morph interpolator.
 */

import {
  CHOSEONG,
  JUNGSEONG,
  JONGSEONG,
  DOUBLE_T_MAP,
  MIX_V_MAP,
  getConsonantStrokes,
  getVowelStrokes,
  transformStrokes,
  getSyllableLayout,
  EXTRA_GLYPHS,
} from './font-data.js';

// Decompose a single character into Hangul jamo indices or non-Hangul info
export function decomposeChar(ch) {
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) {
    const idx = code - 0xac00;
    const L = Math.floor(idx / 588);
    const V = Math.floor((idx % 588) / 28);
    const T = idx % 28;
    return { kind: 'syllable', ch, code, L, V, T };
  }
  const lIdx = CHOSEONG.indexOf(ch);
  if (lIdx !== -1) return { kind: 'choseong', ch, L: lIdx };
  const vIdx = JUNGSEONG.indexOf(ch);
  if (vIdx !== -1) return { kind: 'jungseong', ch, V: vIdx };
  const tIdx = JONGSEONG.indexOf(ch);
  if (tIdx > 0) return { kind: 'jongseong', ch, T: tIdx };
  if (EXTRA_GLYPHS[ch]) return { kind: 'extra', ch };
  return { kind: 'unknown', ch };
}

// Get ordered parts (each part = { part: 'L'|'V'|'Vh'|'Vv'|'T'|'T1'|'T2', jamo, box, strokes })
// Useful both for normal rendering AND for exploded falling/assembling jamo choreography!
export function getGlyphParts(ch, roleOverride = null) {
  const d = decomposeChar(ch);

  if (d.kind === 'syllable') {
    const layout = getSyllableLayout(d.L, d.V, d.T);
    const parts = [];

    // Choseong (L)
    const lJamo = CHOSEONG[d.L];
    const lBox = layout.L;
    const lRaw = getConsonantStrokes(lJamo, lBox.role);
    parts.push({
      part: 'L',
      jamo: lJamo,
      box: lBox,
      strokes: transformStrokes(lRaw, lBox.x, lBox.y, lBox.w, lBox.h, lBox.ws),
    });

    // Jungseong (V)
    if (layout.mix) {
      const hRaw = getVowelStrokes(layout.mix.h, 'H_PART');
      parts.push({
        part: 'Vh',
        jamo: layout.mix.h,
        box: layout.Vh,
        strokes: transformStrokes(hRaw, layout.Vh.x, layout.Vh.y, layout.Vh.w, layout.Vh.h, layout.Vh.ws),
      });
      const vRaw = getVowelStrokes(layout.mix.v, 'V_PART');
      parts.push({
        part: 'Vv',
        jamo: layout.mix.v,
        box: layout.Vv,
        strokes: transformStrokes(vRaw, layout.Vv.x, layout.Vv.y, layout.Vv.w, layout.Vv.h, layout.Vv.ws),
      });
    } else {
      const vJamo = JUNGSEONG[d.V];
      const vRaw = getVowelStrokes(vJamo, 'FULL');
      parts.push({
        part: 'V',
        jamo: vJamo,
        box: layout.V,
        strokes: transformStrokes(vRaw, layout.V.x, layout.V.y, layout.V.w, layout.V.h, layout.V.ws),
      });
    }

    // Jongseong (T)
    if (d.T !== 0) {
      const dt = DOUBLE_T_MAP[d.T];
      if (dt) {
        const tb = layout.T;
        const halfW = tb.w * 0.455;
        const gap = tb.w * 0.09;
        const b1 = { x: tb.x, y: tb.y, w: halfW, h: tb.h, ws: tb.ws, role: 'T_DOUBLE' };
        const b2 = { x: tb.x + halfW + gap, y: tb.y, w: halfW, h: tb.h, ws: tb.ws, role: 'T_DOUBLE' };
        parts.push({
          part: 'T1',
          jamo: dt[0],
          box: b1,
          strokes: transformStrokes(getConsonantStrokes(dt[0], 'T_DOUBLE'), b1.x, b1.y, b1.w, b1.h, b1.ws),
        });
        parts.push({
          part: 'T2',
          jamo: dt[1],
          box: b2,
          strokes: transformStrokes(getConsonantStrokes(dt[1], 'T_DOUBLE'), b2.x, b2.y, b2.w, b2.h, b2.ws),
        });
      } else {
        const tJamo = JONGSEONG[d.T];
        const tb = layout.T;
        parts.push({
          part: 'T',
          jamo: tJamo,
          box: tb,
          strokes: transformStrokes(getConsonantStrokes(tJamo, 'T_SINGLE'), tb.x, tb.y, tb.w, tb.h, tb.ws),
        });
      }
    }

    return { kind: 'syllable', cls: layout.cls, adv: 1.0, parts, layout, decomposed: d };
  }

  if (d.kind === 'choseong') {
    const role = roleOverride || 'SOLO';
    const raw = getConsonantStrokes(d.ch, role);
    const box = { x: 0.12, y: 0.12, w: 0.76, h: 0.76, ws: 1.0, role };
    return {
      kind: 'jamo',
      adv: 0.90,
      parts: [{ part: 'L', jamo: d.ch, box, strokes: transformStrokes(raw, box.x, box.y, box.w, box.h, box.ws) }],
      decomposed: d,
    };
  }

  if (d.kind === 'jungseong') {
    const mix = MIX_V_MAP[d.V];
    if (mix) {
      const hBox = { x: 0.08, y: 0.56, w: 0.50, h: 0.28, ws: 0.88 };
      const vBox = { x: 0.60, y: 0.10, w: 0.30, h: 0.80, ws: 0.88 };
      return {
        kind: 'jamo',
        adv: 0.88,
        parts: [
          { part: 'Vh', jamo: mix.h, box: hBox, strokes: transformStrokes(getVowelStrokes(mix.h, 'H_PART'), hBox.x, hBox.y, hBox.w, hBox.h, hBox.ws) },
          { part: 'Vv', jamo: mix.v, box: vBox, strokes: transformStrokes(getVowelStrokes(mix.v, 'V_PART'), vBox.x, vBox.y, vBox.w, vBox.h, vBox.ws) },
        ],
        decomposed: d,
      };
    }
    const raw = getVowelStrokes(d.ch, 'FULL');
    const isNarrow = d.ch === 'ㅣ';
    const box = isNarrow
      ? { x: 0.30, y: 0.10, w: 0.40, h: 0.80, ws: 1.0 }
      : { x: 0.16, y: 0.12, w: 0.68, h: 0.76, ws: 0.98 };
    return {
      kind: 'jamo',
      adv: isNarrow ? 0.60 : 0.86,
      parts: [{ part: 'V', jamo: d.ch, box, strokes: transformStrokes(raw, box.x, box.y, box.w, box.h, box.ws) }],
      decomposed: d,
    };
  }

  if (d.kind === 'extra') {
    const g = EXTRA_GLYPHS[d.ch];
    return {
      kind: 'extra',
      adv: g.adv,
      parts: [{ part: 'E', jamo: d.ch, box: { x: 0, y: 0, w: 1, h: 1, ws: 1 }, strokes: g.strokes }],
      decomposed: d,
    };
  }

  // Fallback for unknown character (draw tiny clean placeholder lozenge, never system font!)
  return {
    kind: 'unknown',
    adv: 0.56,
    parts: [{
      part: 'U',
      jamo: ch,
      box: { x: 0.2, y: 0.2, w: 0.6, h: 0.6, ws: 0.7 },
      strokes: [{ k: 'O', cx: 0.5, cy: 0.5, rx: 0.2, ry: 0.24, w: 0.65, ang: 0 }],
    }],
    decomposed: d,
  };
}

// ---------- Cubic Bézier Evaluation & De Casteljau Sub-Trimming ----------

function evalBezier(p, t) {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return [
    mt2 * mt * p[0] + 3 * mt2 * t * p[2] + 3 * mt * t2 * p[4] + t2 * t * p[6],
    mt2 * mt * p[1] + 3 * mt2 * t * p[3] + 3 * mt * t2 * p[5] + t2 * t * p[7],
  ];
}

function evalBezierDeriv(p, t) {
  const mt = 1 - t;
  return [
    3 * mt * mt * (p[2] - p[0]) + 6 * mt * t * (p[4] - p[2]) + 3 * t * t * (p[6] - p[4]),
    3 * mt * mt * (p[3] - p[1]) + 6 * mt * t * (p[5] - p[3]) + 3 * t * t * (p[7] - p[5]),
  ];
}

function splitBezierLeft(p, t) {
  const x01 = p[0] + (p[2] - p[0]) * t;
  const y01 = p[1] + (p[3] - p[1]) * t;
  const x12 = p[2] + (p[4] - p[2]) * t;
  const y12 = p[3] + (p[5] - p[3]) * t;
  const x23 = p[4] + (p[6] - p[4]) * t;
  const y23 = p[5] + (p[7] - p[5]) * t;
  const x012 = x01 + (x12 - x01) * t;
  const y012 = y01 + (y12 - y01) * t;
  const x123 = x12 + (x23 - x12) * t;
  const y123 = y12 + (y23 - y12) * t;
  const x0123 = x012 + (x123 - x012) * t;
  const y0123 = y012 + (y123 - y012) * t;
  return [p[0], p[1], x01, y01, x012, y012, x0123, y0123];
}

// Compute stroke half-width profile with restrained calligraphic waisting
function strokeWidthFactor(w, u) {
  // Quadratic smooth interpolation through [w0, wm, w1]
  const mu = 1 - u;
  const base = mu * mu * w[0] + 2 * mu * u * w[1] + u * u * w[2];
  return base;
}

// Build and fill a single variable-width Bézier stroke into canvas ctx
export function drawStroke(ctx, st, x, y, size, baseThickness, progress = 1.0) {
  if (progress <= 0.005) return;
  const p = progress < 0.999 ? (st.k === 'B' ? splitBezierLeft(st.p, progress) : st.p) : st.p;

  if (st.k === 'O') {
    const cx = x + st.cx * size;
    const cy = y + st.cy * size;
    const rx = st.rx * size;
    const ry = st.ry * size;
    if (st.filled) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, Math.max(0.8, rx), Math.max(0.8, ry), 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    // Balanced calligraphic oval using evenodd outer/inner contour loops
    const baseR = baseThickness * st.w * 0.56;
    const steps = size > 120 ? 52 : size > 55 ? 36 : 26;
    const endA = Math.PI * 2 * Math.min(1, progress);

    if (progress >= 0.999) {
      const outer = [];
      const inner = [];
      for (let i = 0; i <= steps; i++) {
        const theta = (i / steps) * Math.PI * 2;
        const ct = Math.cos(theta);
        const stSin = Math.sin(theta);
        const px = cx + ct * rx;
        const py = cy + stSin * ry;
        // Outward normal of ellipse
        let nx = ct / Math.max(1e-4, rx);
        let ny = stSin / Math.max(1e-4, ry);
        const nLen = Math.hypot(nx, ny) || 1;
        nx /= nLen;
        ny /= nLen;
        // Subtle brush pressure angle modulation: firmer sides/diagonals, quiet top/bottom!
        const mod = 0.72 + 0.50 * Math.pow(Math.abs(Math.cos(theta + st.ang)), 1.35);
        const hw = Math.min(Math.min(rx, ry) * 0.42, baseR * mod);
        outer.push([px + nx * hw, py + ny * hw]);
        inner.push([px - nx * hw, py - ny * hw]);
      }
      ctx.beginPath();
      ctx.moveTo(outer[0][0], outer[0][1]);
      for (let i = 1; i < outer.length; i++) ctx.lineTo(outer[i][0], outer[i][1]);
      ctx.closePath();
      ctx.moveTo(inner[0][0], inner[0][1]);
      for (let i = inner.length - 1; i >= 0; i--) ctx.lineTo(inner[i][0], inner[i][1]);
      ctx.closePath();
      ctx.fill('evenodd');
    } else {
      const leftPts = [];
      const rightPts = [];
      const nSteps = Math.max(6, Math.round(steps * progress));
      for (let i = 0; i <= nSteps; i++) {
        const theta = -Math.PI * 0.5 + (i / nSteps) * endA;
        const ct = Math.cos(theta);
        const stSin = Math.sin(theta);
        const px = cx + ct * rx;
        const py = cy + stSin * ry;
        let nx = ct / Math.max(1e-4, rx);
        let ny = stSin / Math.max(1e-4, ry);
        const nLen = Math.hypot(nx, ny) || 1;
        nx /= nLen;
        ny /= nLen;
        const mod = 0.72 + 0.50 * Math.pow(Math.abs(Math.cos(theta + st.ang)), 1.35);
        const tipFade = i === nSteps ? 0.35 : 1.0;
        const hw = Math.min(Math.min(rx, ry) * 0.42, baseR * mod * tipFade);
        leftPts.push([px + nx * hw, py + ny * hw]);
        rightPts.push([px - nx * hw, py - ny * hw]);
      }
      ctx.beginPath();
      ctx.moveTo(leftPts[0][0], leftPts[0][1]);
      for (let i = 1; i < leftPts.length; i++) ctx.lineTo(leftPts[i][0], leftPts[i][1]);
      for (let i = rightPts.length - 1; i >= 0; i--) ctx.lineTo(rightPts[i][0], rightPts[i][1]);
      ctx.closePath();
      ctx.fill();
    }
    return;
  }

  // Variable-width Bézier polygon with horizontal/vertical thickness contrast
  // Horizontal bars: sleek & architectural (0.64x). Vertical stems: dignified (1.0x).
  const isHoriz = st.t === 'H';
  const isDiag = st.t === 'D';
  const typeWeight = isHoriz ? 0.64 : isDiag ? 0.88 : 1.02;
  const hwBase = baseThickness * typeWeight * 0.5;
  const steps = size > 120 ? 22 : size > 55 ? 14 : 10;

  const left = [];
  const right = [];
  let startTan = [1, 0];
  let endTan = [1, 0];

  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const pt = evalBezier(p, u);
    const dv = evalBezierDeriv(p, u);
    const len = Math.hypot(dv[0], dv[1]) || 1;
    const tx = dv[0] / len;
    const ty = dv[1] / len;
    const nx = -ty;
    const ny = tx;
    if (i === 0) startTan = [tx, ty];
    if (i === steps) endTan = [tx, ty];

    const px = x + pt[0] * size;
    const py = y + pt[1] * size;
    let hw = hwBase * strokeWidthFactor(st.w, u);

    // Subtle organic waisting in the middle of stems
    if (st.t === 'V' || st.t === 'H') {
      hw *= 1 - 0.05 * Math.sin(u * Math.PI);
    }

    // Calligraphic signature flares (부리, 맺음, nib entry) — subtle & tasteful!
    let lFlare = 0;
    let rFlare = 0;
    if (st.c0 === 'burl' && u < 0.24) {
      const f = Math.pow(1 - u / 0.24, 1.8);
      rFlare += hwBase * 0.26 * f;
    } else if (st.c0 === 'nib' && u < 0.22) {
      const f = Math.pow(1 - u / 0.22, 1.7);
      rFlare += hwBase * 0.22 * f;
      lFlare -= hwBase * 0.05 * f;
    }
    if (progress >= 0.995) {
      if (st.c1 === 'beak' && u > 0.78) {
        const f = Math.pow((u - 0.78) / 0.22, 1.7);
        rFlare += hwBase * 0.28 * f;
      }
    }

    left.push([px + nx * (hw + lFlare), py + ny * (hw + lFlare)]);
    right.push([px - nx * (hw + rFlare), py - ny * (hw + rFlare)]);
  }

  // Build smooth closed contour
  ctx.beginPath();

  // Start terminal geometry
  const p0x = x + p[0] * size;
  const p0y = y + p[1] * size;
  if (st.c0 === 'nib') {
    const ext = hwBase * 0.38;
    ctx.moveTo(p0x - startTan[0] * ext, p0y - startTan[1] * ext * 0.5);
    ctx.lineTo(left[0][0], left[0][1]);
  } else if (st.c0 === 'burl') {
    const ext = hwBase * 0.22;
    ctx.moveTo(p0x - startTan[0] * ext, p0y - startTan[1] * ext);
    ctx.lineTo(left[0][0], left[0][1]);
  } else if (st.c0 === 'round') {
    ctx.moveTo(p0x - startTan[0] * hwBase * 0.65, p0y - startTan[1] * hwBase * 0.65);
    ctx.lineTo(left[0][0], left[0][1]);
  } else {
    ctx.moveTo(left[0][0], left[0][1]);
  }

  for (let i = 1; i < left.length; i++) ctx.lineTo(left[i][0], left[i][1]);

  // End terminal geometry
  const p1x = x + p[6] * size;
  const p1y = y + p[7] * size;
  if (progress < 0.995) {
    // Live brush tip while drawing on
    ctx.lineTo(p1x + endTan[0] * hwBase * 0.45, p1y + endTan[1] * hwBase * 0.45);
  } else if (st.c1 === 'beak') {
    ctx.lineTo(p1x + endTan[0] * hwBase * 0.22, p1y + endTan[1] * hwBase * 0.22);
  } else if (st.c1 === 'foot' || st.c1 === 'round') {
    ctx.lineTo(p1x + endTan[0] * hwBase * 0.52, p1y + endTan[1] * hwBase * 0.52);
  } else if (st.c1 === 'taper') {
    ctx.lineTo(p1x + endTan[0] * hwBase * 0.62, p1y + endTan[1] * hwBase * 0.62);
  }

  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
  ctx.closePath();
  ctx.fill();
}

// Render a full list of strokes with optional draw-on progress (0..1)
export function drawStrokes(ctx, strokes, x, y, size, color, progress = 1.0, thicknessRatio = 0.088) {
  if (!strokes || strokes.length === 0 || progress <= 0) return;
  const baseT = Math.max(1.15, size * thicknessRatio);
  ctx.fillStyle = color;
  if (progress >= 0.999) {
    for (let i = 0; i < strokes.length; i++) {
      drawStroke(ctx, strokes[i], x, y, size, baseT, 1.0);
    }
    return;
  }
  const n = strokes.length;
  for (let i = 0; i < n; i++) {
    const start = i / n;
    const end = (i + 1) / n;
    const localP = Math.max(0, Math.min(1, (progress - start) / Math.max(1e-4, end - start)));
    if (localP > 0) drawStroke(ctx, strokes[i], x, y, size, baseT, localP);
  }
}

// Draw a full glyph (Hangul syllable, jamo, or punctuation)
export function drawGlyph(ctx, ch, x, y, size, color, opts = {}) {
  const {
    role = null,
    progress = 1.0,
    thicknessRatio = 0.090,
    showBoxes = false,
    boxColor = 'rgba(217, 120, 78, 0.55)',
    partFilter = null, // optional function (part) => boolean
    partColors = null, // optional map { L: '#...', V: '#...', T: '#...' }
  } = opts;

  const glyph = getGlyphParts(ch, role);
  const baseT = Math.max(1.15, size * thicknessRatio);

  if (showBoxes) {
    ctx.save();
    ctx.strokeStyle = boxColor;
    ctx.lineWidth = Math.max(0.8, size * 0.008);
    ctx.setLineDash([Math.max(2, size * 0.025), Math.max(2, size * 0.02)]);
    for (const part of glyph.parts) {
      const b = part.box;
      ctx.strokeRect(x + b.x * size, y + b.y * size, b.w * size, b.h * size);
    }
    ctx.restore();
  }

  // Count total strokes for sequential draw-on
  const totalStrokes = glyph.parts.reduce((acc, pt) => acc + pt.strokes.length, 0);
  let idx = 0;
  for (const part of glyph.parts) {
    if (partFilter && !partFilter(part)) {
      idx += part.strokes.length;
      continue;
    }
    ctx.fillStyle = (partColors && partColors[part.part]) || color;
    for (const st of part.strokes) {
      let sp = 1.0;
      if (progress < 0.999) {
        const start = idx / Math.max(1, totalStrokes);
        const end = (idx + 1) / Math.max(1, totalStrokes);
        sp = Math.max(0, Math.min(1, (progress - start) / Math.max(1e-4, end - start)));
      }
      if (sp > 0) drawStroke(ctx, st, x, y, size, baseT, sp);
      idx++;
    }
  }
  return glyph;
}

// Measure & draw a horizontal string using custom stroke glyphs only
export function measureText(text, size, tracking = 0.04) {
  let w = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const g = getGlyphParts(ch);
    w += g.adv * size;
    if (i < text.length - 1) w += tracking * size;
  }
  return w;
}

export function drawText(ctx, text, x, y, size, color, opts = {}) {
  const { align = 'left', tracking = 0.04, progress = 1.0, thicknessRatio = 0.090, showBoxes = false } = opts;
  const totalW = measureText(text, size, tracking);
  let curX = align === 'center' ? x - totalW * 0.5 : align === 'right' ? x - totalW : x;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const g = getGlyphParts(ch);
    if (ch !== ' ') {
      drawGlyph(ctx, ch, curX, y, size, color, { progress, thicknessRatio, showBoxes });
    }
    curX += (g.adv + tracking) * size;
  }
  return totalW;
}

// ---------- Stroke-to-Stroke Morphing (ㅁ -> ㅂ -> ㅍ, 밤-ㅂ -> 부-ㅂ, etc.) ----------

function lerp(a, b, u) {
  return a + (b - a) * u;
}

function lerpStroke(sA, sB, u) {
  if (sA.k === 'B' && sB.k === 'B') {
    const p = [];
    for (let i = 0; i < 8; i++) p.push(lerp(sA.p[i], sB.p[i], u));
    const w = [lerp(sA.w[0], sB.w[0], u), lerp(sA.w[1], sB.w[1], u), lerp(sA.w[2], sB.w[2], u)];
    return {
      k: 'B',
      p,
      w,
      t: u < 0.5 ? sA.t : sB.t,
      c0: u < 0.5 ? sA.c0 : sB.c0,
      c1: u < 0.5 ? sA.c1 : sB.c1,
    };
  }
  if (sA.k === 'O' && sB.k === 'O') {
    return {
      k: 'O',
      cx: lerp(sA.cx, sB.cx, u),
      cy: lerp(sA.cy, sB.cy, u),
      rx: lerp(sA.rx, sB.rx, u),
      ry: lerp(sA.ry, sB.ry, u),
      w: lerp(sA.w, sB.w, u),
      ang: lerp(sA.ang, sB.ang, u),
    };
  }
  return u < 0.5 ? sA : sB;
}

// Morph smoothly between two compatible stroke arrays (same length & kind)
// e.g. ㅁ (4 strokes) -> ㅂ (4 strokes) -> ㅍ (4 strokes),
//      or ㅂ in '밤' (L_VERT) -> ㅂ in '부' (L_HORIZ)!
export function morphStrokes(strokesA, strokesB, u) {
  const t = Math.max(0, Math.min(1, u));
  const out = [];
  const n = Math.max(strokesA.length, strokesB.length);
  for (let i = 0; i < n; i++) {
    const a = strokesA[i] || strokesA[strokesA.length - 1];
    const b = strokesB[i] || strokesB[strokesB.length - 1];
    if (!strokesA[i]) {
      // Stroke sprouting in from midpoint
      const midX = (b.p[0] + b.p[6]) * 0.5;
      const midY = (b.p[1] + b.p[7]) * 0.5;
      const collapsed = { ...b, p: [midX, midY, midX, midY, midX, midY, midX, midY], w: [0.05, 0.05, 0.05] };
      out.push(lerpStroke(collapsed, b, t));
    } else if (!strokesB[i]) {
      const midX = (a.p[0] + a.p[6]) * 0.5;
      const midY = (a.p[1] + a.p[7]) * 0.5;
      const collapsed = { ...a, p: [midX, midY, midX, midY, midX, midY, midX, midY], w: [0.05, 0.05, 0.05] };
      out.push(lerpStroke(a, collapsed, t));
    } else {
      out.push(lerpStroke(a, b, t));
    }
  }
  return out;
}

// Compute stroke list for a standalone consonant positioned inside a custom box
export function getStandaloneConsonant(ch, role = 'SOLO', box = { x: 0, y: 0, w: 1, h: 1, ws: 1 }) {
  return transformStrokes(getConsonantStrokes(ch, role), box.x, box.y, box.w, box.h, box.ws);
}

// Verify all 11,172 modern Hangul syllables decompose cleanly with finite stroke coords
export function verifyAll11172() {
  let ok = 0;
  let minCoords = 0;
  let maxCoords = 0;
  const failures = [];
  for (let code = 0xac00; code <= 0xd7a3; code++) {
    const ch = String.fromCharCode(code);
    const g = getGlyphParts(ch);
    let valid = g.parts.length >= 2;
    let sc = 0;
    for (const part of g.parts) {
      for (const st of part.strokes) {
        sc++;
        if (st.k === 'B') {
          for (const v of st.p) {
            if (!Number.isFinite(v)) valid = false;
            if (v < minCoords) minCoords = v;
            if (v > maxCoords) maxCoords = v;
          }
          for (const w of st.w) if (!Number.isFinite(w) || w <= 0) valid = false;
        } else if (st.k === 'O') {
          if (!Number.isFinite(st.cx) || !Number.isFinite(st.cy) || !Number.isFinite(st.rx) || !Number.isFinite(st.ry) || st.rx <= 0 || st.ry <= 0) valid = false;
        }
      }
    }
    if (!valid || sc === 0) failures.push(ch);
    else ok++;
  }
  return { total: 11172, ok, failCount: failures.length, failures: failures.slice(0, 20), minCoords, maxCoords };
}
