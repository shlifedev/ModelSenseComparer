/*
 * Pure deterministic 60-second kinetic choreography for 「낱자로 내리는 밤」.
 * Strictly 3 colors (including background):
 *   INK   = #0D121D  (밤먹)
 *   HANJI = #EFE9DC  (달빛 한지)
 *   DAWN  = #D9784E  (여명 홍)
 *
 * Beat grid: 72 BPM -> 1 beat = 5/6 s (0.833333s), 72 beats = 60.000s exact.
 * Zero Math.random(): every particle and drift path is a pure function of (index, t).
 * Separate directing for landscape (16:9) and portrait (9:16).
 */

import { BEAT_SEC, DURATION } from './audio.js';
import {
  CHOSEONG,
  JUNGSEONG,
  getConsonantStrokes,
  transformStrokes,
} from './font-data.js';
import {
  getGlyphParts,
  drawGlyph,
  drawStrokes,
  morphStrokes,
  measureText,
} from './font-engine.js';

export const PALETTE = {
  INK: '#0D121D',
  HANJI: '#EFE9DC',
  DAWN: '#D9784E',
};

export const POEM_LINES = [
  '밤은 낱자로 내린다',
  '지붕에 ㅂ, 창틀에 ㅏ, 네 어깨에 ㅁ',
  '흩어진 것들은 서로를 부르고',
  '부르다 보면 말이 된다',
  '말이 되면, 아침',
];

// Deterministic hash [0, 1)
function hash1(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function hash2(a, b) {
  let x = Math.sin(a * 127.1 + b * 269.5 + 74.7) * 43758.5453123;
  return x - Math.floor(x);
}

function clamp(v, lo = 0, hi = 1) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, u) {
  return a + (b - a) * u;
}

function range(t, a, b) {
  return clamp((t - a) / Math.max(1e-5, b - a), 0, 1);
}

function easeOutCubic(x) {
  const t = clamp(x);
  return 1 - Math.pow(1 - t, 3);
}

function easeInCubic(x) {
  const t = clamp(x);
  return t * t * t;
}

function easeInOutCubic(x) {
  const t = clamp(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutQuart(x) {
  const t = clamp(x);
  return 1 - Math.pow(1 - t, 4);
}

function easeOutBack(x) {
  const t = clamp(x);
  const c1 = 1.45;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function easeInOutSine(x) {
  return -(Math.cos(Math.PI * clamp(x)) - 1) / 2;
}

// Compute pixel layout slots for an array of lines (centered horizontally & stacked vertically)
function layoutLines(lines, cx, cy, size, tracking = 0.055, lineHeight = 1.42) {
  const totalH = lines.length * size + (lines.length - 1) * size * (lineHeight - 1);
  const startY = cy - totalH * 0.5;
  const items = [];
  let gIdx = 0;

  for (let li = 0; li < lines.length; li++) {
    const str = lines[li];
    const lineW = measureText(str, size, tracking);
    let curX = cx - lineW * 0.5;
    const ly = startY + li * size * lineHeight;
    for (let ci = 0; ci < str.length; ci++) {
      const ch = str[ci];
      const glyph = getGlyphParts(ch);
      if (ch !== ' ') {
        items.push({
          ch,
          x: curX,
          y: ly,
          cx: curX + glyph.adv * size * 0.5,
          cy: ly + size * 0.5,
          size,
          lineIdx: li,
          charIdx: ci,
          globalIdx: gIdx,
          glyph,
        });
        gIdx++;
      }
      curX += (glyph.adv + tracking) * size;
    }
  }
  return items;
}

// Draw a glyph's individual part offset in world space (for falling/scattering/reassembling!)
function drawPartTransformed(ctx, part, gx, gy, size, color, opts = {}) {
  const {
    ox = 0, oy = 0,
    rot = 0,
    scale = 1,
    alpha = 1,
    progress = 1,
    thicknessRatio = 0.090,
  } = opts;
  if (alpha <= 0.004 || progress <= 0.004 || scale <= 0.02) return;

  const pcx = (part.box.x + part.box.w * 0.5) * size;
  const pcy = (part.box.y + part.box.h * 0.5) * size;

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(gx + pcx + ox, gy + pcy + oy);
  if (Math.abs(rot) > 0.0005) ctx.rotate(rot);
  if (Math.abs(scale - 1) > 0.001) ctx.scale(scale, scale);
  drawStrokes(ctx, part.strokes, -pcx, -pcy, size, color, progress, thicknessRatio);
  ctx.restore();
}

// Ambient falling jamo rain — pure function of t
const RAIN_POOL = [...CHOSEONG, ...JUNGSEONG.slice(0, 14)];

function drawRainJamo(ctx, w, h, t, beat, isPortrait, intensity = 1, dawnLift = 0, color = PALETTE.HANJI) {
  if (intensity <= 0.01) return;
  const count = isPortrait ? 38 : 48;
  const wind = isPortrait ? 14 : 32;
  const dir = dawnLift > 0.01 ? lerp(1, -0.45, dawnLift) : 1;

  for (let i = 0; i < count; i++) {
    const ch = RAIN_POOL[Math.floor(hash1(i * 3.17) * RAIN_POOL.length)];
    const depth = 0.35 + hash1(i * 7.31) * 0.65; // near vs far
    const speed = (0.045 + depth * 0.075) * h * dir;
    const x0 = hash1(i * 11.73) * (w + 120) - 60;
    const y0 = hash1(i * 19.13) * (h + 200) - 100;

    // Slight gentle beat-breathing acceleration
    const rawY = y0 + t * speed + Math.sin(t * 0.7 + i) * 6;
    const wrapH = h + 180;
    const y = (((rawY + 90) % wrapH) + wrapH) % wrapH - 90;

    const rawX = x0 + Math.sin(t * 0.42 + i * 1.9) * 14 + (y / h) * wind * (0.4 + depth * 0.6);
    const wrapW = w + 120;
    const x = (((rawX + 60) % wrapW) + wrapW) % wrapW - 60;

    const size = (isPortrait ? 16 : 14) + depth * (isPortrait ? 20 : 18);
    const rot = Math.sin(t * 0.5 + i * 2.1) * 0.18 + (hash1(i * 5.3) - 0.5) * 0.25;
    const isAccent = i % 11 === 0 && dawnLift < 0.5;
    const baseAlpha = (0.07 + depth * 0.16) * intensity * (1 - 0.55 * dawnLift);

    if (baseAlpha <= 0.008) continue;

    ctx.save();
    ctx.globalAlpha = isAccent ? baseAlpha * 1.45 : baseAlpha;
    ctx.translate(x, y);
    ctx.rotate(rot);
    // Faint vertical rain-streak hair behind selected falling jamo
    if (i % 3 === 0 && dawnLift < 0.35) {
      ctx.strokeStyle = isAccent ? PALETTE.DAWN : color;
      ctx.lineWidth = Math.max(0.6, depth * 0.9);
      ctx.globalAlpha *= 0.45;
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.95);
      ctx.lineTo(-wind * 0.06, -size * 0.1);
      ctx.stroke();
      ctx.globalAlpha /= 0.45;
    }
    drawGlyph(ctx, ch, -size * 0.5, -size * 0.5, size, isAccent ? PALETTE.DAWN : color, {
      thicknessRatio: 0.082,
    });
    ctx.restore();
  }

  // Subtle rhythm glint dots on beat in background sky
  if (dawnLift < 0.4) {
    const beatFrac = beat - Math.floor(beat);
    const pulse = Math.pow(1 - beatFrac, 3.2) * intensity;
    if (pulse > 0.05) {
      const k = Math.floor(beat) % 12;
      ctx.save();
      ctx.fillStyle = PALETTE.DAWN;
      ctx.globalAlpha = pulse * 0.32;
      const rx = (0.12 + hash1(k * 23.1) * 0.76) * w;
      const ry = (0.14 + hash1(k * 41.7) * 0.68) * h;
      ctx.beginPath();
      ctx.arc(rx, ry, 2.2 + (1 - beatFrac) * 2.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

// Draw delicate hairline ripple ring (using only DAWN or HANJI)
function drawRipple(ctx, cx, cy, r, alpha, color = PALETTE.DAWN, lineW = 1.4) {
  if (alpha <= 0.008 || r <= 1) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = lineW;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// Draw an architectural hairline path gradually with progress 0..1
function drawTrimmedPolyline(ctx, pts, progress, color, lineW = 1.6, alpha = 1) {
  if (progress <= 0.005 || pts.length < 2 || alpha <= 0.005) return;
  let total = 0;
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segs.push(d);
    total += d;
  }
  const target = total * clamp(progress);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineW;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  let acc = 0;
  for (let i = 0; i < segs.length; i++) {
    if (acc + segs[i] <= target) {
      ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
      acc += segs[i];
    } else {
      const rem = (target - acc) / Math.max(1e-5, segs[i]);
      ctx.lineTo(
        lerp(pts[i][0], pts[i + 1][0], rem),
        lerp(pts[i][1], pts[i + 1][1], rem),
      );
      break;
    }
  }
  ctx.stroke();
  ctx.restore();
}

// Draw quadratic calling-arc thread between two jamo positions
function drawCallingArc(ctx, x1, y1, x2, y2, arcH, u, alpha, color = PALETTE.DAWN, lineW = 1.3) {
  if (alpha <= 0.005) return;
  const mx = (x1 + x2) * 0.5;
  const my = (y1 + y2) * 0.5 + arcH;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineW;
  ctx.globalAlpha = alpha;
  ctx.setLineDash([4, 6]);
  ctx.lineDashOffset = -u * 36;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(mx, my, x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Small glowing pulse dot traveling along the arc!
  const pu = u % 1;
  const mu = 1 - pu;
  const px = mu * mu * x1 + 2 * mu * pu * mx + pu * pu * x2;
  const py = mu * mu * y1 + 2 * mu * pu * my + pu * pu * y2;
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha * 1.4;
  ctx.beginPath();
  ctx.arc(px, py, lineW * 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Build canonical centered consonant stroke array in [0,1]x[0,1] for clean hero morphs
function heroConsonant(ch, role = 'SOLO') {
  const box = { x: 0.08, y: 0.08, w: 0.84, h: 0.84, ws: 1.0 };
  return transformStrokes(getConsonantStrokes(ch, role), box.x, box.y, box.w, box.h, box.ws);
}

// =========================================================================
// SCENE 1 (0.00 – 10.00s, Beats 0 – 12): 밤은 낱자로 내린다
// =========================================================================
function renderScene1(ctx, w, h, t, beat, isPortrait) {
  const lineSize = isPortrait ? Math.min(w * 0.122, h * 0.082) : Math.min(w * 0.082, h * 0.145);
  const lines = isPortrait ? ['밤은', '낱자로 내린다'] : ['밤은 낱자로 내린다'];
  const items = layoutLines(
    lines,
    w * 0.5,
    isPortrait ? h * 0.50 : h * 0.52,
    lineSize,
    isPortrait ? 0.075 : 0.07,
    1.46,
  );

  // Subtle nocturnal horizon eave baseline
  const baseY = isPortrait ? h * 0.72 : h * 0.67;
  const lineIn = easeOutCubic(range(t, 0.2, 1.8));
  const lineOut = 1 - easeInCubic(range(t, 8.9, 10.0));
  ctx.save();
  ctx.strokeStyle = PALETTE.HANJI;
  ctx.globalAlpha = 0.18 * lineIn * lineOut;
  ctx.lineWidth = 1;
  const hw = (isPortrait ? w * 0.36 : w * 0.38) * lineIn;
  ctx.beginPath();
  ctx.moveTo(w * 0.5 - hw, baseY);
  ctx.lineTo(w * 0.5 + hw, baseY);
  ctx.stroke();
  ctx.restore();

  // Opening hero '밤' drops (Beat 1.0..2.0), holds briefly, then fractures into ㅂ ㅏ ㅁ (Beat 3.0..4.2)!
  const heroSize = isPortrait ? w * 0.34 : Math.min(w * 0.20, h * 0.36);
  const heroX = w * 0.5 - heroSize * 0.5;
  const heroTargetY = isPortrait ? h * 0.36 - heroSize * 0.5 : h * 0.44 - heroSize * 0.5;

  if (t < 4.55) {
    const dropP = easeOutCubic(range(t, 0.75, 1.667)); // lands on Beat 2.0 (1.667s)
    const dropBounce = t > 1.667 && t < 2.25
      ? Math.sin((t - 1.667) * 14) * Math.exp(-(t - 1.667) * 7.5) * heroSize * 0.06
      : 0;
    const heroY = lerp(-heroSize * 1.15, heroTargetY, dropP) + dropBounce;
    const fracP = easeInOutCubic(range(t, 2.50, 3.85)); // fractures on Beat 3.0 (2.50s)!
    const fadeTail = 1 - easeInCubic(range(t, 3.65, 4.45));

    // Landing ripple on Beat 2.0
    if (t >= 1.65 && t < 3.1) {
      const rp = range(t, 1.65, 2.95);
      drawRipple(ctx, w * 0.5, heroTargetY + heroSize * 0.92, rp * heroSize * 1.05, (1 - rp) * 0.55, PALETTE.DAWN, 1.6);
    }

    const bam = getGlyphParts('밤');
    // ㅂ, ㅏ, ㅁ fall at different speeds/paths directly into the line's first syllable '밤'!
    const targetBam = items[0];
    const partOffsets = [
      { dx: -0.26, dy: 0.72, rot: -0.28 }, // ㅂ
      { dx: 0.16, dy: 0.98, rot: 0.22 },   // ㅏ
      { dx: 0.04, dy: 1.24, rot: 0.14 },   // ㅁ
    ];
    bam.parts.forEach((part, pi) => {
      const po = partOffsets[pi] || partOffsets[0];
      if (fracP < 0.01) {
        drawPartTransformed(ctx, part, heroX, heroY, heroSize, pi === 0 ? PALETTE.HANJI : PALETTE.HANJI, {
          alpha: clamp(range(t, 0.75, 1.15)),
          thicknessRatio: 0.092,
        });
      } else {
        // Interpolate from fractured hero '밤' straight into line 1's '밤' parts!
        const destPart = targetBam.glyph.parts[pi];
        const moveP = easeInOutCubic(range(t, 2.50 + pi * 0.10, 4.05 + pi * 0.12));
        const curSize = lerp(heroSize, lineSize, moveP);
        const startX = heroX + po.dx * heroSize * 0.22 * Math.sin(moveP * Math.PI);
        const startY = heroY + po.dy * heroSize * 0.18 * Math.sin(moveP * Math.PI);
        const gx = lerp(startX, targetBam.x, moveP);
        const gy = lerp(startY, targetBam.y, moveP);
        const rot = po.rot * Math.sin(moveP * Math.PI);
        const col = pi === 0 && moveP < 0.9 ? PALETTE.DAWN : PALETTE.HANJI;
        drawPartTransformed(ctx, moveP < 0.5 ? part : destPart, gx, gy, curSize, col, {
          rot,
          alpha: moveP < 0.99 ? 1 : fadeTail,
          thicknessRatio: 0.090,
        });
      }
    });
  }

  // Full line 1 assembly from falling sky jamo (Beats 3.8..7.0 -> 3.17s..5.83s)
  // Hold fully readable: 5.83s – 9.00s = 3.17s (>= 1.2s!)
  const exitP = range(t, 8.95, 10.05);

  items.forEach((it, idx) => {
    const isFirstBam = idx === 0;
    const isTransitionBam = idx === 0; // '밤' stays lit and splits to Scene 2!

    it.glyph.parts.forEach((part, pi) => {
      // Skip duplicating '밤' before hero handoff completes
      if (isFirstBam && t < 3.95) return;

      const seed = idx * 17 + pi * 5.3;
      const arriveStart = 3.15 + idx * 0.22 + pi * 0.08;
      const arriveDur = 0.72;
      const p = isFirstBam && t < 4.4 ? 1 : easeOutCubic(range(t, arriveStart, arriveStart + arriveDur));
      if (p <= 0.005) return;

      // Drop straight out of the nocturnal rain with delicate rotational settle
      const fallDist = (isPortrait ? h * 0.42 : h * 0.52) * (0.65 + hash1(seed) * 0.65);
      const driftX = (hash1(seed + 1.7) - 0.5) * lineSize * 1.4;
      const startRot = (hash1(seed + 3.1) - 0.5) * 0.75;

      let ox = driftX * (1 - p);
      let oy = -fallDist * (1 - p);
      let rot = startRot * (1 - p);
      let alpha = easeOutCubic(clamp(p * 1.35));
      let color = PALETTE.HANJI;

      // Small elastic settle pulse on click-in
      if (t >= arriveStart + arriveDur && t < arriveStart + arriveDur + 0.35) {
        const bp = (t - (arriveStart + arriveDur)) / 0.35;
        oy += Math.sin(bp * Math.PI) * lineSize * 0.045;
      }

      // Highlight '밤' (ㅂ,ㅏ,ㅁ subtly pulsing) and '낱' during the beat 6.0 chime
      if ((idx === 0 || idx === 2) && t > 5.0 && t < 9.2) {
        const glow = easeInOutSine(range(t, 5.0, 5.6)) * (1 - 0.35 * range(t, 6.2, 8.8));
        if (idx === 0 && glow > 0.25) color = PALETTE.DAWN;
        if (idx === 2 && pi === 2 && glow > 0.35) color = PALETTE.DAWN;
      }

      // Exit transition (9.00–10.00s):
      // Other words drift away into rain; '밤' (idx=0) illuminates in DAWN and begins migrating to Scene 2!
      if (exitP > 0.001) {
        if (isTransitionBam) {
          color = PALETTE.DAWN;
          const dests = getScene2Stations(w, h, isPortrait);
          const d = dests[pi]; // 0:지붕 ㅂ, 1:창틀 ㅏ, 2:어깨 ㅁ
          const mp = easeInOutCubic(exitP);
          // Smoothly lift and drift toward station
          const curX = lerp(it.x, d.gx, mp);
          const curY = lerp(it.y, d.gy, mp);
          const curS = lerp(it.size, d.size * 0.85, mp);
          drawPartTransformed(ctx, part, curX, curY, curS, PALETTE.DAWN, {
            alpha: 1,
            thicknessRatio: 0.092,
          });
          return;
        } else {
          const ep = easeInCubic(clamp((exitP - idx * 0.03) / 0.85));
          ox += (hash1(seed + 9.2) - 0.5) * w * 0.24 * ep;
          oy += (0.25 + hash1(seed + 4.4) * 0.55) * h * 0.42 * ep;
          rot += (hash1(seed + 6.7) - 0.5) * 0.65 * ep;
          alpha *= 1 - ep;
        }
      }

      drawPartTransformed(ctx, part, it.x, it.y, it.size, color, {
        ox, oy, rot, alpha, thicknessRatio: 0.090,
      });

      // Tiny spark ripple when '밤' or '낱' finishes landing
      if (pi === 0 && (idx === 0 || idx === 2 || idx === 7)) {
        const lt = arriveStart + arriveDur;
        if (t >= lt && t < lt + 0.8) {
          const rp = (t - lt) / 0.8;
          drawRipple(ctx, it.cx, it.cy, rp * lineSize * 0.9, (1 - rp) * 0.42, PALETTE.DAWN, 1.2);
        }
      }
    });
  });

  // Subtle rhythm tick mark under '낱' on Beat 6.0 (5.00s)
  if (t >= 4.95 && t < 6.4 && items[2]) {
    const rp = range(t, 4.95, 6.2);
    drawRipple(ctx, items[2].cx, items[2].cy, rp * lineSize * 1.1, (1 - rp) * 0.5, PALETTE.DAWN, 1.3);
  }
}

// Helper defining the 3 architectural stations for Scene 2 in BOTH 16:9 and 9:16
function getScene2Stations(w, h, isPortrait) {
  if (isPortrait) {
    // Vertical house-to-body cross section!
    const hs = Math.min(w * 0.21, h * 0.125);
    return [
      { ch: 'ㅂ', role: 'L_HORIZ', cx: w * 0.50, cy: h * 0.192, gx: w * 0.50 - hs * 0.5, gy: h * 0.192 - hs * 0.5, size: hs }, // 지붕
      { ch: 'ㅏ', role: 'SOLO',    cx: w * 0.50, cy: h * 0.470, gx: w * 0.50 - hs * 0.44, gy: h * 0.470 - hs * 0.5, size: hs }, // 창틀
      { ch: 'ㅁ', role: 'SOLO',    cx: w * 0.56, cy: h * 0.725, gx: w * 0.56 - hs * 0.5, gy: h * 0.725 - hs * 0.5, size: hs }, // 네 어깨
    ];
  }
  // Wide horizontal panoramic triptych!
  const hs = Math.min(w * 0.105, h * 0.185);
  return [
    { ch: 'ㅂ', role: 'L_HORIZ', cx: w * 0.22, cy: h * 0.33, gx: w * 0.22 - hs * 0.5, gy: h * 0.33 - hs * 0.5, size: hs }, // 지붕
    { ch: 'ㅏ', role: 'SOLO',    cx: w * 0.50, cy: h * 0.39, gx: w * 0.50 - hs * 0.44, gy: h * 0.39 - hs * 0.5, size: hs }, // 창틀
    { ch: 'ㅁ', role: 'SOLO',    cx: w * 0.78, cy: h * 0.39, gx: w * 0.78 - hs * 0.5, gy: h * 0.39 - hs * 0.5, size: hs }, // 네 어깨
  ];
}

// =========================================================================
// SCENE 2 (10.00 – 22.50s, Beats 12 – 27): 지붕에 ㅂ, 창틀에 ㅏ, 네 어깨에 ㅁ
// + Hero Stroke Morph Bridge (ㅁ -> ㅂ -> ㅍ) at 18.75 – 22.50s!
// =========================================================================
function renderScene2(ctx, w, h, t, beat, isPortrait) {
  const stations = getScene2Stations(w, h, isPortrait);
  const archOut = 1 - easeInOutCubic(range(t, 18.75, 19.65));

  // Draw the three minimalist architectural silhouettes (지붕 / 창틀 / 어깨)
  if (archOut > 0.01) {
    const s0 = stations[0];
    const s1 = stations[1];
    const s2 = stations[2];

    // 1) 지붕 (Traditional curved Korean eave / 처마)
    const roofIn = easeOutCubic(range(t, 9.7, 10.65));
    const rw = isPortrait ? w * 0.56 : w * 0.23;
    const rh = isPortrait ? h * 0.065 : h * 0.095;
    const roofPts = [
      [s0.cx - rw * 0.56, s0.cy + rh * 0.96],
      [s0.cx - rw * 0.28, s0.cy + rh * 0.58],
      [s0.cx,             s0.cy + rh * 0.28],
      [s0.cx + rw * 0.28, s0.cy + rh * 0.58],
      [s0.cx + rw * 0.56, s0.cy + rh * 0.96],
    ];
    drawTrimmedPolyline(ctx, roofPts, roofIn * archOut, PALETTE.HANJI, 1.8, 0.72 * archOut);
    // Secondary faint lower eave beam
    const eavePts = [
      [s0.cx - rw * 0.42, s0.cy + rh * 1.14],
      [s0.cx + rw * 0.42, s0.cy + rh * 1.14],
    ];
    drawTrimmedPolyline(ctx, eavePts, roofIn * archOut, PALETTE.HANJI, 1.0, 0.32 * archOut);

    // 2) 창틀 (Minimalist Korean hanok lattice window frame)
    const winIn = easeOutCubic(range(t, 11.1, 12.1));
    const ww = isPortrait ? w * 0.40 : w * 0.17;
    const wh = isPortrait ? h * 0.16 : h * 0.26;
    const wx = s1.cx - ww * 0.5;
    const wy = s1.cy - wh * 0.5;
    const framePts = [
      [wx, wy], [wx + ww, wy], [wx + ww, wy + wh], [wx, wy + wh], [wx, wy],
    ];
    drawTrimmedPolyline(ctx, framePts, winIn * archOut, PALETTE.HANJI, 1.6, 0.70 * archOut);
    // Delicate inner mullions (window slats)
    if (winIn > 0.35) {
      const mp = clamp((winIn - 0.35) / 0.65) * archOut;
      drawTrimmedPolyline(ctx, [[wx + ww * 0.24, wy], [wx + ww * 0.24, wy + wh]], mp, PALETTE.HANJI, 0.85, 0.25 * archOut);
      drawTrimmedPolyline(ctx, [[wx + ww * 0.76, wy], [wx + ww * 0.76, wy + wh]], mp, PALETTE.HANJI, 0.85, 0.25 * archOut);
      drawTrimmedPolyline(ctx, [[wx, wy + wh * 0.32], [wx + ww, wy + wh * 0.32]], mp, PALETTE.HANJI, 0.85, 0.22 * archOut);
      drawTrimmedPolyline(ctx, [[wx, wy + wh * 0.68], [wx + ww, wy + wh * 0.68]], mp, PALETTE.HANJI, 0.85, 0.22 * archOut);
    }

    // 3) 네 어깨 (Quiet minimal human shoulder contour)
    const shIn = easeOutCubic(range(t, 12.7, 13.7));
    const sw = isPortrait ? w * 0.50 : w * 0.22;
    const sh = isPortrait ? h * 0.08 : h * 0.12;
    if (shIn > 0.01) {
      ctx.save();
      ctx.strokeStyle = PALETTE.HANJI;
      ctx.lineWidth = 1.7;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.70 * shIn * archOut;
      ctx.beginPath();
      // Left neck->shoulder->arm slope drawn smoothly
      ctx.moveTo(s2.cx - sw * 0.48, s2.cy + sh * 0.95);
      ctx.quadraticCurveTo(s2.cx - sw * 0.26, s2.cy + sh * 0.18, s2.cx - sw * 0.08, s2.cy - sh * 0.12);
      ctx.lineTo(s2.cx - sw * 0.08, s2.cy - sh * 0.58);
      ctx.moveTo(s2.cx + sw * 0.12, s2.cy - sh * 0.58);
      ctx.lineTo(s2.cx + sw * 0.12, s2.cy - sh * 0.12);
      ctx.quadraticCurveTo(s2.cx + sw * 0.30, s2.cy + sh * 0.18, s2.cx + sw * 0.52, s2.cy + sh * 0.95);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Three hero resting jamo (ㅂ, ㅏ, ㅁ) — literally carried over from '밤'!
  const landTimes = [10.00, 11.667, 13.333]; // Beats 12, 14, 16!
  const convergeP = easeInOutCubic(range(t, 18.75, 19.65));

  stations.forEach((st, idx) => {
    const lt = landTimes[idx];
    const settleP = easeOutBack(range(t, lt - 0.55, lt + 0.12));
    let cx = st.cx;
    let cy = st.cy - (1 - settleP) * (isPortrait ? 45 : 32);
    let sz = st.size;
    let rot = idx === 2 ? -0.14 * (1 - convergeP) : 0; // ㅁ tilts softly resting on shoulder!
    let alpha = 1;

    // Tiny gentle breathing float during hold (14.5..18.75s)
    if (t > lt && t < 18.75) {
      cy += Math.sin(t * 1.15 + idx * 1.7) * 2.5;
    }

    // Landing beat ripple!
    if (t >= lt && t < lt + 1.05) {
      const rp = (t - lt) / 1.05;
      drawRipple(ctx, st.cx, st.cy + st.size * 0.15, rp * st.size * 1.15, (1 - rp) * 0.58, PALETTE.DAWN, 1.5);
    }

    // Transition into Hero Morph Bridge at 18.75s!
    if (convergeP > 0.001) {
      if (idx === 2) {
        // 'ㅁ' moves to center & grows into the HERO morph protagonist!
        const heroMorphSize = isPortrait ? w * 0.44 : Math.min(w * 0.28, h * 0.46);
        cx = lerp(cx, w * 0.5, convergeP);
        cy = lerp(cy, h * 0.48, convergeP);
        sz = lerp(sz, heroMorphSize, convergeP);
        // Hand off rendering to the hero morph block below once converged
        if (t >= 19.55) return;
      } else {
        // ㅂ and ㅏ drift gracefully outward into night dust during morph solo
        alpha = 1 - convergeP;
        cy += (idx === 0 ? -1 : 1) * h * 0.08 * convergeP;
      }
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);
    if (Math.abs(rot) > 0.001) ctx.rotate(rot);
    drawGlyph(ctx, st.ch, -sz * 0.5, -sz * 0.5, sz, PALETTE.DAWN, {
      role: st.role,
      thicknessRatio: 0.092,
    });
    ctx.restore();
  });

  // Poem Line 2: 지붕에 ㅂ, 창틀에 ㅏ, 네 어깨에 ㅁ
  // Hold fully readable: 14.58s – 18.75s = 4.17s (>= 1.2s!)
  const lineOutP = easeInCubic(range(t, 18.60, 19.55));
  if (lineOutP < 0.999) {
    if (isPortrait) {
      // In 9:16, weave each phrase directly beside/below its own architectural station!
      const pSize = Math.min(w * 0.105, h * 0.062);
      const phrases = [
        { text: '지붕에 ㅂ,', y: h * 0.305, t0: 10.05 },
        { text: '창틀에 ㅏ,', y: h * 0.585, t0: 11.70 },
        { text: '네 어깨에 ㅁ', y: h * 0.840, t0: 13.35 },
      ];
      phrases.forEach((ph, pi) => {
        const pItems = layoutLines([ph.text], w * 0.5, ph.y, pSize, 0.055, 1.3);
        pItems.forEach((it, ci) => {
          const isKey = it.ch === 'ㅂ' || it.ch === 'ㅏ' || it.ch === 'ㅁ';
          it.glyph.parts.forEach((part, k) => {
            const p = easeOutCubic(range(t, ph.t0 + ci * 0.09 + k * 0.04, ph.t0 + ci * 0.09 + k * 0.04 + 0.52));
            if (p <= 0.005) return;
            const col = isKey ? PALETTE.DAWN : PALETTE.HANJI;
            const driftY = (1 - p) * -28 + lineOutP * (pi - 1) * 45;
            const driftX = (1 - p) * (hash1(pi * 31 + ci * 7 + k) - 0.5) * 26;
            drawPartTransformed(ctx, part, it.x, it.y, it.size, col, {
              ox: driftX,
              oy: driftY,
              alpha: p * (1 - lineOutP),
              thicknessRatio: 0.090,
            });
          });
        });
      });
    } else {
      // In 16:9, elegant wide panoramic caption baseline underneath the three architectural silhouettes!
      const lSize = Math.min(w * 0.052, h * 0.092);
      const items = layoutLines(['지붕에 ㅂ, 창틀에 ㅏ, 네 어깨에 ㅁ'], w * 0.5, h * 0.72, lSize, 0.048, 1.3);
      const phraseStarts = [10.05, 11.70, 13.35];
      items.forEach((it, idx) => {
        const phIdx = idx < 4 ? 0 : idx < 9 ? 1 : 2;
        const localIdx = phIdx === 0 ? idx : phIdx === 1 ? idx - 4 : idx - 9;
        const isKey = it.ch === 'ㅂ' || it.ch === 'ㅏ' || it.ch === 'ㅁ';
        it.glyph.parts.forEach((part, k) => {
          const stTime = phraseStarts[phIdx] + localIdx * 0.08 + k * 0.035;
          const p = easeOutCubic(range(t, stTime, stTime + 0.48));
          if (p <= 0.005) return;
          const seed = idx * 13 + k * 5;
          const oy = -(1 - p) * 34 + lineOutP * (hash1(seed) * 70 + 25);
          const ox = (1 - p) * (hash1(seed + 2.3) - 0.5) * 26 + lineOutP * (hash1(seed + 5.1) - 0.5) * 90;
          const rot = lineOutP * (hash1(seed + 8.1) - 0.5) * 0.55;
          drawPartTransformed(ctx, part, it.x, it.y, it.size, isKey ? PALETTE.DAWN : PALETTE.HANJI, {
            ox, oy, rot, alpha: p * (1 - lineOutP), thicknessRatio: 0.090,
          });
        });
      });
    }
  }

  // --- HERO STROKE MORPH BRIDGE (19.55 – 22.50s, Beats 23.5 – 27.0): ㅁ -> ㅂ -> ㅍ! ---
  if (t >= 19.55) {
    const heroSize = isPortrait ? w * 0.44 : Math.min(w * 0.28, h * 0.46);
    const sMieum = heroConsonant('ㅁ', 'SOLO');
    const sBieup = heroConsonant('ㅂ', 'SOLO');
    const sPieup = heroConsonant('ㅍ', 'SOLO');

    let strokes;
    let ringR = 0;
    let ringA = 0;
    let scatterP = 0;
    let echoLabel = '';

    if (t < 20.833) {
      // Beat 24.0 (20.00s): ㅁ -> ㅂ (twin vertical ears ascend; top bar drops to center!)
      const u = easeInOutCubic(range(t, 19.72, 20.42));
      strokes = morphStrokes(sMieum, sBieup, u);
      const rp = range(t, 19.95, 20.75);
      ringR = rp * heroSize * 0.92;
      ringA = (1 - rp) * 0.52;
      echoLabel = u < 0.5 ? 'ㅁ' : 'ㅂ';
    } else if (t < 21.85) {
      // Beat 25.0 (20.833s): ㅂ -> ㅍ (crossbar lifts into wide crown; pillars step inward!)
      const u = easeInOutCubic(range(t, 20.833, 21.48));
      strokes = morphStrokes(sBieup, sPieup, u);
      const rp = range(t, 20.833, 21.65);
      ringR = rp * heroSize * 1.04;
      ringA = (1 - rp) * 0.55;
      echoLabel = u < 0.5 ? 'ㅂ' : 'ㅍ';
    } else {
      // Beat 26.2 (21.85..22.50s): ㅍ relaxes back to ㅂ and scatters apart into constellation!
      const u = easeInOutCubic(range(t, 21.85, 22.35));
      strokes = morphStrokes(sPieup, sBieup, u * 0.7);
      scatterP = easeInCubic(range(t, 21.85, 22.50));
    }

    // Subtle geometric construction circle framing the morph
    const frameA = (1 - scatterP) * 0.24;
    if (frameA > 0.01) {
      ctx.save();
      ctx.strokeStyle = PALETTE.HANJI;
      ctx.globalAlpha = frameA;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 7]);
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.48, heroSize * 0.68, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Subtle ghost ripple ring timed to each morph beat!
    if (ringA > 0.01) drawRipple(ctx, w * 0.5, h * 0.48, ringR, ringA, PALETTE.DAWN, 1.5);

    // Secondary delicate flanking 가획 echoes (ㄴ -> ㄷ -> ㅌ on left, ㅅ -> ㅈ -> ㅊ on right)
    const sideU = clamp(range(t, 19.72, 21.48));
    const sideAlpha = 0.28 * Math.sin(sideU * Math.PI);
    if (sideAlpha > 0.02) {
      const sSz = heroSize * 0.34;
      const sxOff = isPortrait ? w * 0.30 : heroSize * 1.15;
      const syOff = isPortrait ? heroSize * 0.85 : 0;
      const leftA = sideU < 0.5 ? heroConsonant('ㄴ', 'SOLO') : heroConsonant('ㄷ', 'SOLO');
      const leftB = sideU < 0.5 ? heroConsonant('ㄷ', 'SOLO') : heroConsonant('ㅌ', 'SOLO');
      const leftM = morphStrokes(leftA, leftB, sideU < 0.5 ? sideU * 2 : (sideU - 0.5) * 2);
      const rightA = sideU < 0.5 ? heroConsonant('ㅅ', 'SOLO') : heroConsonant('ㅈ', 'SOLO');
      const rightB = sideU < 0.5 ? heroConsonant('ㅈ', 'SOLO') : heroConsonant('ㅊ', 'SOLO');
      const rightM = morphStrokes(rightA, rightB, sideU < 0.5 ? sideU * 2 : (sideU - 0.5) * 2);

      ctx.save();
      ctx.globalAlpha = sideAlpha;
      drawStrokes(ctx, leftM, w * 0.5 - sxOff - sSz * 0.5, h * 0.48 + (isPortrait ? -syOff : 0) - sSz * 0.5, sSz, PALETTE.HANJI, 1, 0.09);
      drawStrokes(ctx, rightM, w * 0.5 + sxOff - sSz * 0.5, h * 0.48 + (isPortrait ? syOff : 0) - sSz * 0.5, sSz, PALETTE.HANJI, 1, 0.09);
      ctx.restore();
    }

    // Draw the hero morphing strokes (splitting cleanly outward on scatterP!)
    strokes.forEach((st, si) => {
      const ang = (si * Math.PI * 0.5) + 0.4;
      const ox = Math.cos(ang) * scatterP * heroSize * 1.4;
      const oy = Math.sin(ang) * scatterP * heroSize * 1.1;
      ctx.save();
      ctx.globalAlpha = 1 - scatterP * 0.92;
      drawStrokes(
        ctx,
        [st],
        w * 0.5 - heroSize * 0.5 + ox,
        h * 0.48 - heroSize * 0.5 + oy,
        heroSize,
        PALETTE.DAWN,
        1.0,
        0.095,
      );
      ctx.restore();
    });

    // Tiny poised progression glyph indicator beneath hero morph: ㅁ → ㅂ → ㅍ
    if (scatterP < 0.85) {
      const indSize = isPortrait ? w * 0.052 : Math.min(w * 0.025, h * 0.045);
      const indY = h * 0.48 + heroSize * 0.62;
      const indText = 'ㅁ→ㅂ→ㅍ';
      const indTrack = 0.16;
      const totalW = measureText(indText, indSize, indTrack);
      let ix = w * 0.5 - totalW * 0.5;
      for (const ch of indText) {
        const isActive = ch === echoLabel;
        const gSz = ch === '→' ? indSize * 0.86 : indSize;
        const gY = ch === '→' ? indY + indSize * 0.07 : indY;
        ctx.save();
        ctx.globalAlpha = (isActive ? 0.95 : 0.38) * (1 - scatterP);
        const g = drawGlyph(ctx, ch, ix, gY, gSz, isActive ? PALETTE.DAWN : PALETTE.HANJI, {
          thicknessRatio: 0.092,
        });
        ctx.restore();
        ix += (g.adv * (ch === '→' ? 0.86 : 1) + indTrack) * indSize;
      }
    }
  }
}

// =========================================================================
// SCENE 3 (22.50 – 33.33s, Beats 27 – 40): 흩어진 것들은 서로를 부르고
// (Also showcased at ?t=23.5 — mid-scatter with glowing calling arcs!)
// =========================================================================
function renderScene3(ctx, w, h, t, beat, isPortrait) {
  const lineSize = isPortrait ? Math.min(w * 0.118, h * 0.072) : Math.min(w * 0.062, h * 0.115);
  const lines = isPortrait
    ? ['흩어진 것들은', '서로를', '부르고']
    : ['흩어진 것들은 서로를 부르고'];
  const items = layoutLines(
    lines,
    w * 0.5,
    isPortrait ? h * 0.49 : h * 0.51,
    lineSize,
    isPortrait ? 0.06 : 0.045,
    1.56,
  );

  // Subtle orbital ring guides during scattered phase (22.5..26.5s)
  const scatterFade = 1 - easeInOutCubic(range(t, 25.0, 27.6));
  if (scatterFade > 0.02) {
    ctx.save();
    ctx.strokeStyle = PALETTE.HANJI;
    ctx.lineWidth = 0.8;
    ctx.globalAlpha = 0.10 * scatterFade;
    const rMax = Math.min(w, h) * 0.42;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, rMax * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, rMax * 0.94, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Exit transition (31.25–33.33s): keep '부' & '르' as handoff bridge into Scene 4!
  const exitP = range(t, 31.25, 33.33);
  const buIdx = items.findIndex((it) => it.ch === '부');
  const reuIdx = items.findIndex((it) => it.ch === '르');

  // Compute live world position of each jamo part
  items.forEach((it, idx) => {
    const numP = it.glyph.parts.length;
    const partWorld = [];

    // Per-syllable pull-together window staggered gently across Beats 29.0..32.5 (24.17..27.08s)
    const gatherStart = 24.05 + idx * 0.15;
    const gatherEnd = gatherStart + 1.45;
    const g = easeInOutCubic(range(t, gatherStart, gatherEnd));

    it.glyph.parts.forEach((part, pi) => {
      const seed = idx * 29 + pi * 11 + 3;
      const angle = hash1(seed) * Math.PI * 2 + (t - 22.5) * (0.08 + hash1(seed + 1) * 0.09) * (1 - g);
      const radius = isPortrait
        ? (0.14 + hash1(seed + 2) * 0.28) * Math.min(w, h * 0.58)
        : (0.14 + hash1(seed + 2) * 0.26) * Math.min(w * 0.82, h * 0.98);

      const scatCx = w * 0.5 + Math.cos(angle) * radius * (isPortrait ? 0.90 : 1.42);
      const scatCy = h * 0.46 + Math.sin(angle) * radius * (isPortrait ? 1.42 : 0.82);

      const targetX = it.x;
      const targetY = it.y;

      const pcx = (part.box.x + part.box.w * 0.5) * it.size;
      const pcy = (part.box.y + part.box.h * 0.5) * it.size;

      // Subtle breathing sway during gather/scatter
      let ox = (scatCx - (targetX + pcx)) * (1 - g);
      let oy = (scatCy - (targetY + pcy)) * (1 - g);
      let rot = (hash1(seed + 4.3) - 0.5) * 0.95 * (1 - g);
      let alpha = easeOutCubic(range(t, 22.35, 23.05));
      let curScale = lerp(isPortrait ? 1.18 : 1.24, 1.0, g);
      let color = PALETTE.HANJI;

      // Highlight entire '서로' softly with warm DAWN during hold
      const isWarmKey = (idx === 7 || idx === 8) && t > 27.1 && t < 31.3;
      if (t < 26.2 && (pi === 0 && idx % 2 === 0)) color = PALETTE.DAWN;
      if (isWarmKey) color = PALETTE.DAWN;

      // Subtle breathing tether around '서로를' during hold (27.08..31.25s)
      if (t >= 27.08 && t < 31.25) {
        oy += Math.sin(t * 1.3 + idx * 0.55) * 2.0 * (1 - exitP);
      }

      // Exit transition: '부' & '르' step warmly forward toward center, others rise into dusk mist!
      if (exitP > 0.001) {
        if (idx === buIdx || idx === reuIdx) {
          const ep = easeInOutCubic(exitP);
          color = PALETTE.DAWN;
          const destX = idx === buIdx
            ? w * 0.5 - lineSize * 1.18
            : w * 0.5 - lineSize * 0.06;
          const destY = isPortrait ? h * 0.44 : h * 0.48;
          ox = lerp(ox, destX - it.x, ep);
          oy = lerp(oy, destY - it.y, ep);
          curScale = lerp(curScale, 1.15, ep);
        } else {
          const ep = easeInCubic(clamp((exitP - hash1(idx * 3.7) * 0.25) / 0.72));
          ox += (hash1(seed + 7.1) - 0.5) * w * 0.25 * ep;
          oy -= (0.25 + hash1(seed + 8.3) * 0.65) * h * 0.35 * ep;
          rot += (hash1(seed + 9.4) - 0.5) * 0.5 * ep;
          alpha *= 1 - ep;
        }
      }

      partWorld.push({
        wx: targetX + pcx + ox,
        wy: targetY + pcy + oy,
        ox, oy, rot, alpha, curScale, color, part,
      });
    });

    // Draw calling-arc pulse threads connecting sibling jamo of the same syllable!
    const arcAlpha = Math.sin(clamp(range(t, 22.7, 26.8)) * Math.PI) * (1 - g * 0.85) * 0.58;
    if (arcAlpha > 0.02 && numP >= 2) {
      for (let pi = 0; pi < numP - 1; pi++) {
        const a = partWorld[pi];
        const b = partWorld[pi + 1];
        const arcH = (idx % 2 === 0 ? -1 : 1) * (24 + hash1(idx * 5 + pi) * 44);
        drawCallingArc(ctx, a.wx, a.wy, b.wx, b.wy, arcH, beat * 0.65 + idx * 0.2, arcAlpha, PALETTE.DAWN, 1.15);
      }
    }

    // Draw the jamo parts
    partWorld.forEach((pw) => {
      drawPartTransformed(ctx, pw.part, it.x, it.y, it.size, pw.color, {
        ox: pw.ox, oy: pw.oy, rot: pw.rot, scale: pw.curScale, alpha: pw.alpha, thicknessRatio: 0.090,
      });
    });
  });

  // Gentle calling arc linking '서' <-> '로' during hold (27.1..31.1s)
  if (t >= 27.1 && t < 31.3 && items[7] && items[8]) {
    const ha = Math.sin(range(t, 27.1, 31.3) * Math.PI) * 0.42;
    drawCallingArc(
      ctx,
      items[7].cx, items[7].cy - lineSize * 0.62,
      items[8].cx, items[8].cy - lineSize * 0.62,
      -lineSize * 0.48,
      beat * 0.5,
      ha,
      PALETTE.DAWN,
      1.2,
    );
  }
}

// =========================================================================
// SCENE 4 (33.33 – 46.67s, Beats 40 – 56): 부르다 보면 말이 된다
// Includes Hero Contextual Proportion Morph: '밤'의 ㅂ -> '부'의 ㅂ!
// =========================================================================
function renderScene4(ctx, w, h, t, beat, isPortrait) {
  // Dawn horizon line awakens subtly on Beat 48 (40.00s)
  const dawnHint = easeInOutCubic(range(t, 39.8, 46.67));
  if (dawnHint > 0.005) {
    ctx.save();
    ctx.strokeStyle = PALETTE.DAWN;
    ctx.globalAlpha = 0.22 + 0.62 * dawnHint;
    ctx.lineWidth = 1.2 + dawnHint * 2.4;
    const hy = h - (isPortrait ? h * 0.08 : h * 0.09) * dawnHint;
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - w * 0.5 * dawnHint, hy);
    ctx.lineTo(w * 0.5 + w * 0.5 * dawnHint, hy);
    ctx.stroke();
    ctx.restore();
  }

  // Hero showcase at Beats 40.0..42.4 (33.33..35.33s):
  // Compare narrow '밤' ㅂ vs wide relaxed '부' ㅂ — literally morphing one into the other!
  if (t >= 33.2 && t < 35.65) {
    const heroFade = 1 - easeInOutCubic(range(t, 34.85, 35.60));
    const u = easeInOutCubic(range(t, 33.55, 34.45));
    const hs = isPortrait ? w * 0.34 : Math.min(w * 0.20, h * 0.34);

    // Narrow '밤' box vs Wide '부' box in local em space!
    const bamB = transformStrokes(getConsonantStrokes('ㅂ', 'L_VERT'), 0.27, 0.07, 0.46, 0.86, 0.90);
    const buB  = transformStrokes(getConsonantStrokes('ㅂ', 'L_HORIZ'), 0.10, 0.14, 0.80, 0.66, 0.94);
    const morphed = morphStrokes(bamB, buB, u);

    const cx = w * 0.5;
    const cy = isPortrait ? h * 0.34 : h * 0.40;

    // Ghost hairline boxes visualizing the real proportional shift!
    ctx.save();
    ctx.strokeStyle = PALETTE.HANJI;
    ctx.globalAlpha = 0.28 * heroFade;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 5]);
    const bx = lerp(0.27, 0.10, u);
    const by = lerp(0.07, 0.14, u);
    const bw = lerp(0.46, 0.80, u);
    const bh = lerp(0.86, 0.66, u);
    ctx.strokeRect(cx - hs * 0.5 + bx * hs, cy - hs * 0.5 + by * hs, bw * hs, bh * hs);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = heroFade;
    drawStrokes(ctx, morphed, cx - hs * 0.5, cy - hs * 0.5, hs, PALETTE.DAWN, 1.0, 0.092);
    ctx.restore();

    // Flanking '밤' and '부' comparison cards with clear hairline proportion guides
    const sSub = hs * 0.36;
    const subY = cy - sSub * 0.5;
    ctx.save();
    ctx.globalAlpha = 0.78 * heroFade;
    drawGlyph(ctx, '밤', cx - hs * 0.98 - sSub * 0.5, subY, sSub, PALETTE.HANJI, { showBoxes: true, boxColor: 'rgba(217,120,78,0.60)' });
    drawGlyph(ctx, '부', cx + hs * 0.98 - sSub * 0.5, subY, sSub, PALETTE.HANJI, { showBoxes: true, boxColor: 'rgba(217,120,78,0.60)' });
    ctx.restore();
  }

  // Poem Line 4: 부르다 보면 말이 된다
  // Hold fully readable: 37.92s – 42.92s = 5.00s (>= 1.2s!)
  const lineSize = isPortrait ? Math.min(w * 0.125, h * 0.078) : Math.min(w * 0.068, h * 0.125);
  const lines = isPortrait ? ['부르다', '보면', '말이 된다'] : ['부르다 보면 말이 된다'];
  const items = layoutLines(
    lines,
    w * 0.5,
    isPortrait ? h * 0.53 : h * 0.54,
    lineSize,
    isPortrait ? 0.07 : 0.055,
    1.52,
  );

  // Compute Scene 5 landing spots so '말', '이', '되', '면' literally slide into Line 5!
  const s5Items = getScene5Items(w, h, isPortrait);
  const exitP = range(t, 42.92, 46.20);

  // Indices inside Line 4: 부(0) 르(1) 다(2) 보(3) 면(4) 말(5) 이(6) 된(7) 다(8)
  items.forEach((it, idx) => {
    const start = 34.95 + idx * 0.30; // locks tightly on half-beat steps -> last done ~37.9s
    const p = easeOutCubic(range(t, start, start + 0.62));
    if (p <= 0.005) return;

    it.glyph.parts.forEach((part, pi) => {
      const seed = idx * 19 + pi * 7 + 5;
      // Converge from left-bottom / right-top architectural planes into solid editorial word line
      let ox = (pi === 0 ? -1 : 1) * (1 - p) * lineSize * 0.85 * (idx % 2 === 0 ? 1 : -0.7);
      let oy = (pi === 1 ? 1 : -1) * (1 - p) * lineSize * 0.65;
      let alpha = clamp(p * 1.45);
      let color = PALETTE.HANJI;
      let curX = it.x;
      let curY = it.y;
      let curSize = it.size;

      // Subtle warm highlight on whole syllable '말' during hold
      if (t > 38.0 && t < 43.0 && idx === 5) {
        color = PALETTE.DAWN;
      }

      // Transition into Scene 5 (42.92..46.20s):
      // '말이' (5,6) + '되' (part of 7 '된' minus batchim 'ㄴ') + '면' (4) LITERALLY glide to become '말이 되면,'!
      if (exitP > 0.001) {
        const ep = easeInOutCubic(exitP);
        if (idx === 5) { // 말 -> s5Items[0]
          curX = lerp(it.x, s5Items[0].x, ep);
          curY = lerp(it.y, s5Items[0].y, ep);
          curSize = lerp(it.size, s5Items[0].size, ep);
          ox = 0; oy = 0;
        } else if (idx === 6) { // 이 -> s5Items[1]
          curX = lerp(it.x, s5Items[1].x, ep);
          curY = lerp(it.y, s5Items[1].y, ep);
          curSize = lerp(it.size, s5Items[1].size, ep);
          ox = 0; oy = 0;
        } else if (idx === 7 && part.part !== 'T') { // 된 (ㄷ+ㅚ) -> 되 (s5Items[2])!
          const destPart = s5Items[2].glyph.parts[pi];
          curX = lerp(it.x, s5Items[2].x, ep);
          curY = lerp(it.y, s5Items[2].y, ep);
          curSize = lerp(it.size, s5Items[2].size, ep);
          drawPartTransformed(ctx, ep < 0.5 ? part : destPart, curX, curY, curSize, color, {
            alpha: 1, thicknessRatio: 0.090,
          });
          return;
        } else if (idx === 4) { // 면 -> s5Items[3]!
          curX = lerp(it.x, s5Items[3].x, ep);
          curY = lerp(it.y, s5Items[3].y, ep);
          curSize = lerp(it.size, s5Items[3].size, ep);
          ox = 0; oy = 0;
        } else {
          // Remaining syllables (부 르 다 보, batchim ㄴ of 된, final 다) rise as morning mist!
          const mistP = easeInCubic(clamp((exitP - hash1(seed) * 0.2) / 0.72));
          ox += (hash1(seed + 1.9) - 0.5) * lineSize * 1.4 * mistP;
          oy -= (0.6 + hash1(seed + 3.2) * 0.8) * h * 0.28 * mistP;
          alpha *= 1 - mistP;
        }
      }

      drawPartTransformed(ctx, part, curX, curY, curSize, color, {
        ox, oy, alpha, thicknessRatio: 0.090,
      });
    });

    // Subtle arrival click pulse on key words ('부', '말', '된')
    if (idx === 0 || idx === 5 || idx === 7) {
      const lt = start + 0.62;
      if (t >= lt && t < lt + 0.72) {
        const rp = (t - lt) / 0.72;
        drawRipple(ctx, it.cx, it.cy, rp * lineSize * 0.95, (1 - rp) * 0.45, PALETTE.DAWN, 1.3);
      }
    }
  });

  // Beat 55.0 (45.833s): last raindrop of night drops in as the ',' comma!
  const commaItem = s5Items[4];
  if (t >= 45.2 && commaItem) {
    const cp = easeOutBack(range(t, 45.25, 45.95));
    const dropY = -(1 - cp) * h * 0.22;
    drawGlyph(ctx, ',', commaItem.x, commaItem.y + dropY, commaItem.size, PALETTE.DAWN, {
      thicknessRatio: 0.095,
    });
    if (t >= 45.80) {
      const rp = range(t, 45.80, 46.60);
      drawRipple(ctx, commaItem.cx, commaItem.cy + commaItem.size * 0.78, rp * commaItem.size * 0.85, (1 - rp) * 0.65, PALETTE.DAWN, 1.5);
    }
  }
}

function getScene5Items(w, h, isPortrait) {
  const s = isPortrait ? Math.min(w * 0.155, h * 0.092) : Math.min(w * 0.092, h * 0.168);
  const lines = isPortrait ? ['말이 되면,', '아침'] : ['말이 되면, 아침'];
  return layoutLines(
    lines,
    w * 0.5,
    isPortrait ? h * 0.50 : h * 0.42,
    s,
    isPortrait ? 0.068 : 0.06,
    2.95,
  );
}

// =========================================================================
// SCENE 5 (46.67 – 60.00s, Beats 56 – 72): 말이 되면, 아침
// Hard-edged 3-color dawn printmaking wipe (#0D121D -> #D9784E -> #EFE9DC)!
// =========================================================================
function renderScene5(ctx, w, h, t, beat, isPortrait) {
  const s5Items = getScene5Items(w, h, isPortrait);
  const wipeP = easeInOutCubic(range(t, 46.667, 47.78)); // Beat 56 sunrise sweep!

  // Height of warm vermilion leading band + hanji morning sheet rising from bottom
  const hanjiTopY = h * (1 - wipeP);
  const bandH = Math.sin(wipeP * Math.PI) * (isPortrait ? h * 0.09 : h * 0.11);

  // Layer 1: Remaining nocturnal night sky above wipe line
  if (hanjiTopY > 0) {
    ctx.fillStyle = PALETTE.INK;
    ctx.fillRect(0, 0, w, hanjiTopY + bandH * 0.2);
  }

  // Layer 2: Dawn vermilion horizon ribbon sweeping upward (ONLY palette color #D9784E!)
  if (bandH > 1) {
    ctx.fillStyle = PALETTE.DAWN;
    ctx.fillRect(0, hanjiTopY - bandH * 0.55, w, bandH);
  }

  // Layer 3: Radiant morning hanji sheet (#EFE9DC!)
  ctx.fillStyle = PALETTE.HANJI;
  ctx.fillRect(0, hanjiTopY, w, h - hanjiTopY + 2);

  // Draw subtle dawn composition behind text: calm rising sun disc/arc & horizon rule
  const sunP = easeOutQuart(range(t, 47.45, 50.8));
  if (sunP > 0.01) {
    const horY = isPortrait ? h * 0.50 : h * 0.725;
    // Crisp horizon line
    ctx.save();
    ctx.strokeStyle = PALETTE.INK;
    ctx.globalAlpha = 0.16 * sunP;
    ctx.lineWidth = 1.0;
    const hw = (isPortrait ? w * 0.34 : w * 0.38) * sunP;
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - hw, horY);
    ctx.lineTo(w * 0.5 + hw, horY);
    ctx.stroke();
    ctx.restore();

    // Minimalist vermilion morning sun (full quiet disc centered between lines in 9:16; clean rising semicircle below text in 16:9!)
    if (isPortrait) {
      const sunR = Math.min(w, h) * 0.092 * sunP;
      const sunCy = lerp(h * 0.535, h * 0.50, sunP);
      ctx.save();
      ctx.fillStyle = PALETTE.DAWN;
      ctx.globalAlpha = 0.92;
      ctx.beginPath();
      ctx.arc(w * 0.5, sunCy, sunR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      const sunR = Math.min(w, h) * 0.118 * sunP;
      ctx.save();
      ctx.fillStyle = PALETTE.DAWN;
      ctx.globalAlpha = 0.92;
      ctx.beginPath();
      ctx.arc(w * 0.5, horY, sunR, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Morning floating dust motes (very subtle quiet breath in INK/DAWN on HANJI)
  const moteP = easeOutCubic(range(t, 48.0, 52.0));
  const settleCalm = 1 - 0.5 * range(t, 56.5, 60.0);
  if (moteP > 0.01) {
    const count = isPortrait ? 18 : 24;
    for (let i = 0; i < count; i++) {
      const mx = hash1(i * 17.3) * w;
      const my = ((hash1(i * 29.7) * h - (t - 46.67) * (4 + hash1(i * 5.1) * 8) * settleCalm) % h + h) % h;
      const r = 1.1 + hash1(i * 41.2) * 1.8;
      ctx.save();
      ctx.fillStyle = i % 5 === 0 ? PALETTE.DAWN : PALETTE.INK;
      ctx.globalAlpha = (0.06 + hash1(i * 7.9) * 0.11) * moteP;
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // First half: '말이 되면,' — flips cleanly from HANJI (above wipe line) to INK (inside hanji sheet)!
  const drawHalfLine = (col, clipTop, clipBot) => {
    if (clipBot <= clipTop) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, clipTop, w, clipBot - clipTop);
    ctx.clip();
    for (let i = 0; i <= 4; i++) {
      const it = s5Items[i];
      if (!it) continue;
      const c = (i === 4 && col === PALETTE.INK) ? PALETTE.DAWN : col;
      drawGlyph(ctx, it.ch, it.x, it.y, it.size, c, { thicknessRatio: 0.092 });
    }
    ctx.restore();
  };
  drawHalfLine(PALETTE.HANJI, 0, hanjiTopY);
  drawHalfLine(PALETTE.INK, hanjiTopY, h);

  // Second half: '아침' (indices 5, 6) — rises gently upward like morning sunlight/mist, drawing stroke-by-stroke!
  // Hold fully readable: 50.00s – 60.00s = 10.00s!
  const achimStart = [47.92, 48.68]; // Beats 57.5, 58.4
  for (let k = 0; k < 2; k++) {
    const it = s5Items[5 + k];
    if (!it) continue;
    const drawP = easeOutCubic(range(t, achimStart[k], achimStart[k] + 1.15));
    const riseP = easeOutQuart(range(t, achimStart[k], achimStart[k] + 1.35));
    if (riseP <= 0.005) continue;
    const oy = (1 - riseP) * (isPortrait ? 46 : 34);
    drawGlyph(ctx, it.ch, it.x, it.y + oy, it.size, PALETTE.INK, {
      progress: drawP,
      thicknessRatio: 0.094,
    });
  }

  // Korean vermilion seal stamp (낙관) gently stamping on Beat 62 (51.667s)
  if (t >= 51.667) {
    const sp = easeOutBack(range(t, 51.667, 52.15));
    const last = s5Items[s5Items.length - 1];
    const sealSz = Math.max(14, last.size * 0.28);
    const sx = isPortrait ? w * 0.5 + last.size * 1.48 : last.x + last.size * 1.18;
    const sy = isPortrait ? last.y + last.size * 0.68 : last.y + last.size * 0.62;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(lerp(1.35, 1.0, sp), lerp(1.35, 1.0, sp));
    ctx.globalAlpha = clamp(sp * 1.2) * 0.92;
    ctx.fillStyle = PALETTE.DAWN;
    ctx.fillRect(-sealSz * 0.5, -sealSz * 0.5, sealSz, sealSz);
    // Tiny carved '밤' or 'ㅁ' seal cut in HANJI inside vermilion stamp!
    drawGlyph(ctx, 'ㅁ', -sealSz * 0.34, -sealSz * 0.34, sealSz * 0.68, PALETTE.HANJI, {
      thicknessRatio: 0.135,
    });
    ctx.restore();
  }
}

// =========================================================================
// MAIN PURE RENDER ENTRYPOINT
// =========================================================================
export function renderFrame(ctx, w, h, rawT, aspectMode = 'auto') {
  const t = clamp(rawT, 0, DURATION);
  const beat = t / BEAT_SEC;
  const isPortrait = aspectMode === 'portrait'
    ? true
    : aspectMode === 'landscape'
      ? false
      : h > w * 1.08;

  ctx.save();

  // Nocturnal sky base (Scenes 1–4)
  if (t < 46.667) {
    ctx.fillStyle = PALETTE.INK;
    ctx.fillRect(0, 0, w, h);

    // Subtle rain-jamo layer throughout night scenes
    const rainInt = t < 18.8 ? 1.0 : t < 22.5 ? 0.55 : t < 43.0 ? 0.85 : 0.65;
    const dawnLift = range(t, 42.9, 46.667);
    drawRainJamo(ctx, w, h, t, beat, isPortrait, rainInt, dawnLift, PALETTE.HANJI);

    if (t < 10.0) {
      renderScene1(ctx, w, h, t, beat, isPortrait);
    } else if (t < 22.5) {
      renderScene2(ctx, w, h, t, beat, isPortrait);
    } else if (t < 33.333) {
      renderScene3(ctx, w, h, t, beat, isPortrait);
    } else {
      renderScene4(ctx, w, h, t, beat, isPortrait);
    }
  } else {
    // Dawn inversion + morning stillness
    renderScene5(ctx, w, h, t, beat, isPortrait);
  }

  ctx.restore();
}
