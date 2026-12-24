// 60-second deterministic kinetic typography engine for "낱자로 내리는 밤"
// Pure function of (t, W, H, isPortrait): same t ALWAYS renders pixel-identical output.
// Native, distinct artistic direction for 16:9 (horizontal panorama) and 9:16 (vertical sky-to-ground cascade).
// Strict 3-color palette: NIGHT (#0D1118), PAPER (#F2ECE1), DAWN (#D9823B).

import { PALETTE, rgba } from './palette.js';
import { getCachedGlyph, drawStrokes, drawGlyph, getCharAdvance } from './stroke-renderer.js';
import { morphJamo, morphChain, easeInOutCubic, easeOutQuint } from './stroke-morph.js';
import { BEAT_SEC } from './audio-engine.js';

// ---- Deterministic PRNG & math utilities ----

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function invLerp(a, b, v) {
  if (b === a) return v >= b ? 1 : 0;
  return clamp01((v - a) / (b - a));
}

function lerp(a, b, u) {
  return a + (b - a) * u;
}

function easeOutCubic(u) {
  const x = clamp01(u);
  return 1 - Math.pow(1 - x, 3);
}

function easeInCubic(u) {
  const x = clamp01(u);
  return x * x * x;
}

function easeOutBack(u) {
  const x = clamp01(u);
  const c1 = 1.35;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

// Smooth beat pulse peaking gently on each beat (0.75s)
function beatPulse(t, decay = 4.5) {
  const phase = ((t % BEAT_SEC) + BEAT_SEC) % BEAT_SEC;
  return Math.exp(-phase * decay);
}

// Quadratic Bezier point
function quadBez(p0, p1, p2, u) {
  const m = 1 - u;
  return [
    m * m * p0[0] + 2 * m * u * p1[0] + u * u * p2[0],
    m * m * p0[1] + 2 * m * u * p1[1] + u * u * p2[1],
  ];
}

// Precomputed ambient falling night jamo particles (100% deterministic!)
const RAIN_JAMOS = ['ㅂ', 'ㅏ', 'ㅁ', 'ㄴ', 'ㄹ', 'ㅇ', 'ㅅ', 'ㅎ', 'ㅡ', 'ㅓ', 'ㄷ', 'ㅈ', 'ㅗ', 'ㅜ'];
const AMBIENT_RAIN = (() => {
  const rng = mulberry32(20261224);
  const arr = [];
  for (let i = 0; i < 42; i++) {
    arr.push({
      ch: RAIN_JAMOS[Math.floor(rng() * RAIN_JAMOS.length)],
      xFrac: rng(),
      yOff: rng(),
      speed: 0.032 + rng() * 0.055,
      sizeFrac: 0.014 + rng() * 0.016,
      alpha: 0.055 + rng() * 0.095,
      swayAmp: 0.004 + rng() * 0.010,
      swayFreq: 0.5 + rng() * 0.9,
      phase: rng() * Math.PI * 2,
      rotAmp: (rng() - 0.5) * 0.28,
      isDawn: rng() < 0.18,
    });
  }
  return arr;
})();

// Precomputed deterministic scatter seeds for jamo accumulation & calling
const SCATTER_SEEDS = (() => {
  const rng = mulberry32(991177);
  const arr = [];
  for (let i = 0; i < 96; i++) {
    arr.push({
      rx: rng(),
      ry: rng(),
      rot: (rng() - 0.5) * 1.15,
      delay: rng() * 0.65,
      arcH: (rng() - 0.5) * 0.24,
      pileX: 0.08 + rng() * 0.84,
      pileLayer: rng(),
      speed: 0.75 + rng() * 0.5,
    });
  }
  return arr;
})();

/**
 * Computes exact (x, y, size) slot positions for a text string centered at (cx, cy).
 */
function layoutTextSlots(text, cx, cy, size, tracking = 0.09, align = 'center') {
  const chars = [...text];
  let totalW = 0;
  for (let i = 0; i < chars.length; i++) {
    totalW += getCharAdvance(chars[i]) * size;
    if (i < chars.length - 1) totalW += tracking * size;
  }
  let curX = align === 'center' ? cx - totalW * 0.5 : align === 'right' ? cx - totalW : cx;
  const topY = cy - size * 0.5;
  const slots = [];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const adv = getCharAdvance(ch) * size;
    const drawX = curX + (adv - size) * 0.5;
    slots.push({ ch, index: i, x: drawX, y: topY, cx: drawX + size * 0.5, cy, size, adv });
    curX += adv + tracking * size;
  }
  return { slots, totalW };
}

/**
 * Draws an expanding concentric ripple ring (strictly in our 3-color palette).
 */
function drawRipple(ctx, x, y, maxR, u, colorKey = 'DAWN', baseAlpha = 0.45) {
  if (u <= 0 || u >= 1) return;
  const e = easeOutCubic(u);
  const r = Math.max(1, maxR * e);
  const a = baseAlpha * (1 - u) * (1 - u);
  if (a <= 0.005) return;
  ctx.save();
  ctx.strokeStyle = rgba(colorKey, a);
  ctx.lineWidth = Math.max(1, (1 - u) * 2.2);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/**
 * Ambient falling jamo rain across the night sky (fades gently as dawn nears).
 */
function drawAmbientRain(ctx, t, W, H, isPortrait, nightFactor) {
  if (nightFactor <= 0.01) return;
  const minDim = Math.min(W, H);
  // Subtle drift: slight breeze in 16:9, pure vertical nocturnal gravity in 9:16
  const windDrift = isPortrait ? 0.004 : 0.018;

  for (let i = 0; i < AMBIENT_RAIN.length; i++) {
    const p = AMBIENT_RAIN[i];
    const yNorm = ((p.yOff + t * p.speed) % 1.24) - 0.12;
    const xNorm = ((p.xFrac + t * windDrift * p.speed * 8 + Math.sin(t * p.swayFreq + p.phase) * p.swayAmp) % 1.12 + 1.12) % 1.12 - 0.06;
    const x = xNorm * W;
    const y = yNorm * H;
    const sz = p.sizeFrac * minDim * (isPortrait ? 1.25 : 1.0);
    const rot = Math.sin(t * 0.7 + p.phase) * p.rotAmp;

    // Quiet center zone gently so readable poem text stays crystal-clear
    const dxC = (x - W * 0.5) / (W * 0.5);
    const dyC = (y - H * 0.48) / (H * 0.36);
    const centerQuiet = Math.min(1, 0.32 + 0.68 * Math.hypot(dxC, dyC));

    const alpha = p.alpha * nightFactor * centerQuiet;
    if (alpha < 0.008) continue;

    drawGlyph(ctx, p.ch, x - sz * 0.5, y - sz * 0.5, sz, {
      color: p.isDawn ? PALETTE.DAWN : PALETTE.PAPER,
      alpha,
      rotation: rot,
      thicknessScale: 0.9,
    });
  }
}

/**
 * Gentle floating dawn motes in Act V (morning paper background).
 */
function drawDawnMotes(ctx, t, W, H, dawnAlpha) {
  if (dawnAlpha <= 0.01) return;
  const minDim = Math.min(W, H);
  for (let i = 0; i < 18; i++) {
    const p = AMBIENT_RAIN[i];
    // Rising gently instead of falling! Night falls, morning lifts.
    const yNorm = 1.08 - (((p.yOff + (t - 50) * p.speed * 0.45) % 1.16 + 1.16) % 1.16);
    const xNorm = p.xFrac + Math.sin(t * 0.6 + p.phase) * 0.015;
    const x = xNorm * W;
    const y = yNorm * H;
    const r = (1.5 + (i % 3) * 0.9) * (minDim / 720);
    const edgeFade = Math.sin(clamp01(yNorm) * Math.PI);
    const a = 0.28 * dawnAlpha * edgeFade;
    if (a <= 0.01) continue;
    ctx.fillStyle = rgba('DAWN', a);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ============================================================================
// ACT I (0.0s – 12.0s): "밤은 낱자로 내린다"
// ============================================================================
// 0.0–1.5s: Solitary ㅁ draws in center -> Beat 1 (0.75s) morphs ㅁ->ㅂ while ㅏ,ㅁ assemble monumental '밤'
// 1.5–3.75s: Beat 3 (2.25s) '밤' bursts into falling jamo; every jamo rains down and assembles into Line 1
//            (watch ㄴ->ㅌ stroke morph inside '낱'!)
// 3.75–9.0s: Full 5.25s crystal-clear hold of "밤은 낱자로 내린다"
// 9.0–12.0s: Beat 12 (9.0s) '밤' separates cleanly into glowing ㅂ, ㅏ, ㅁ while other jamo rain downward
function renderAct1(ctx, t, W, H, isPortrait) {
  if (t < 0 || t > 12.4) return;
  const minDim = Math.min(W, H);

  // ---- Phase 1A: Monumental opening '밤' (0.0s – 2.9s) ----
  if (t < 2.95) {
    const heroSize = isPortrait ? minDim * 0.44 : minDim * 0.34;
    const hx = W * 0.5 - heroSize * 0.5;
    const hy = (isPortrait ? H * 0.28 : H * 0.46) - heroSize * 0.5;
    const bamGlyph = getCachedGlyph('밤');
    const [choPart, jungPart, jongPart] = bamGlyph.parts;

    // 0.0-0.65s: Draw opening ㅁ; 0.75-1.50s: stroke-morph ㅁ -> ㅂ (in 밤's V1 box!)
    const drawTrim = easeOutCubic(invLerp(0.0, 0.68, t));
    const morphU = invLerp(0.75, 1.50, t);
    const explodeU = invLerp(2.25, 2.95, t);
    const fadeOut = 1 - easeInCubic(explodeU);

    // Choseong: starts centered as solo ㅁ, morphs into compact V1 ㅂ!
    const soloBox = { x: 0.24, y: 0.24, w: 0.52, h: 0.52 };
    const morphedCho = morphJamo(
      { ch: 'ㅁ', ctx: 'solo', box: soloBox, weight: 1.0 },
      { ch: 'ㅂ', ctx: 'V1', box: choPart.box, weight: 0.92 },
      morphU
    );

    const spreadX = easeInCubic(explodeU) * heroSize * (isPortrait ? 0.55 : 0.95);
    const spreadY = easeInCubic(explodeU) * heroSize * (isPortrait ? 0.85 : 0.45);

    drawStrokes(ctx, morphedCho, hx - spreadX * 0.7, hy + spreadY * 0.35, heroSize, {
      color: PALETTE.DAWN,
      alpha: fadeOut,
      trim: drawTrim,
      rotation: -explodeU * 0.25,
    });

    // Jungseong ㅏ drops from above on Beat 1 (0.75s -> 1.45s)
    if (t >= 0.72) {
      const dropU = easeOutBack(invLerp(0.75, 1.48, t));
      const aDy = (1 - dropU) * -heroSize * 0.55 + spreadY * 0.65;
      drawStrokes(ctx, jungPart.strokes, hx + spreadX * 0.55, hy + aDy, heroSize, {
        color: PALETTE.PAPER,
        alpha: clamp01(invLerp(0.72, 1.05, t)) * fadeOut,
        rotation: explodeU * 0.18,
      });
    }

    // Jongseong ㅁ rises gently from below on Beat 1.5 (1.05s -> 1.65s)
    if (t >= 1.02) {
      const riseU = easeOutCubic(invLerp(1.05, 1.68, t));
      const mDy = (1 - riseU) * heroSize * 0.45 + spreadY * 0.95;
      drawStrokes(ctx, jongPart.strokes, hx + spreadX * 0.12, hy + mDy, heroSize, {
        color: PALETTE.PAPER,
        alpha: clamp01(invLerp(1.02, 1.35, t)) * fadeOut,
        rotation: -explodeU * 0.15,
      });
    }

    // Beat 1 & Beat 3 subtle ripples
    drawRipple(ctx, W * 0.5, hy + heroSize * 0.5, heroSize * 0.95, invLerp(0.75, 1.85, t), 'DAWN', 0.35);
    drawRipple(ctx, W * 0.5, hy + heroSize * 0.5, heroSize * 1.45, invLerp(2.25, 3.15, t), 'PAPER', 0.28);
  }

  // ---- Phase 1B: Full Line 1 "밤은 낱자로 내린다" (2.25s – 12.2s) ----
  if (t < 2.20) return;

  // Separate native layouts:
  // 16:9 -> Panoramic centered single line
  // 9:16 -> Tall vertical 3-tier poetic cascade ("밤은" / "낱자로" / "내린다")
  let allSlots = [];
  if (!isPortrait) {
    const sz = Math.min(W * 0.072, H * 0.132);
    allSlots = layoutTextSlots('밤은 낱자로 내린다', W * 0.5, H * 0.48, sz, 0.10, 'center').slots;
  } else {
    const sz = Math.min(W * 0.155, H * 0.092);
    const r1 = layoutTextSlots('밤은', W * 0.36, H * 0.31, sz, 0.11, 'center').slots;
    const r2 = layoutTextSlots('낱자로', W * 0.54, H * 0.46, sz, 0.11, 'center').slots;
    const r3 = layoutTextSlots('내린다', W * 0.48, H * 0.61, sz, 0.11, 'center').slots;
    // Re-index sequentially
    allSlots = [...r1, ...r2, ...r3].map((s, idx) => ({ ...s, index: idx }));
  }

  // Target positions for ㅂ, ㅏ, ㅁ as they exit toward Act II's roof, window, shoulder!
  const act2Targets = getAct2FocalTargets(W, H, isPortrait);

  let partCounter = 0;
  for (let si = 0; si < allSlots.length; si++) {
    const slot = allSlots[si];
    if (slot.ch === ' ') continue;
    const glyph = getCachedGlyph(slot.ch);
    const isBam = si === 0 && slot.ch === '밤';
    const isNat = slot.ch === '낱';

    // Arrival timing staggered across 2.25s -> 3.65s (locked 100% by 3.75s!)
    const slotArrivalStart = 2.25 + (si / Math.max(1, allSlots.length)) * 0.65;
    const slotArrivalDur = 0.72;

    // Exit timing starts on Beat 12 (9.0s)
    const exitStart = isBam ? 9.0 : 9.15 + (si * 0.10);

    for (let pi = 0; pi < glyph.parts.length; pi++) {
      const part = glyph.parts[pi];
      const seed = SCATTER_SEEDS[(partCounter++) % SCATTER_SEEDS.length];

      // Arrival physics: individual jamo rain down from the top sky (or bursting from opening 밤!)
      const pStart = slotArrivalStart + pi * 0.09;
      const arriveU = invLerp(pStart, pStart + slotArrivalDur, t);
      if (arriveU <= 0) continue;

      const easeArr = easeOutCubic(arriveU);
      const startY = isPortrait ? -slot.size * (1.5 + seed.ry * 2.5) : -slot.size * (1.2 + seed.ry * 2.2);
      const startX = isBam
        ? W * 0.5 - slot.size * 0.5 + (pi - 1) * slot.size * 0.8
        : slot.x + (seed.rx - 0.5) * W * (isPortrait ? 0.22 : 0.14);

      let drawX = lerp(startX, slot.x, easeArr);
      let drawY = lerp(startY, slot.y, easeArr);
      let rot = lerp(seed.rot * 0.6, 0, easeArr);
      let alpha = clamp01(arriveU * 2.4);
      let scale = 1.0;

      // Subtle poetic breathing on beats during the 5.25s hold (3.75s – 9.0s)
      if (t >= 3.75 && t <= 9.0) {
        const breath = Math.sin((t - 3.75) * 1.4 + si * 0.45) * 1.4;
        drawY += breath;
      }

      // Color highlighting: '밤' gently illuminates in DAWN gold at Beat 10 (7.5s) before detaching!
      let color = PALETTE.PAPER;
      if (isBam && t >= 7.5) {
        const glowOn = invLerp(7.5, 8.25, t);
        if (glowOn > 0.45) color = PALETTE.DAWN;
      }

      // Exit phase (9.0s -> 12.0s)
      if (t > exitStart) {
        const exU = invLerp(exitStart, isBam ? 11.95 : exitStart + 1.85, t);
        if (isBam) {
          // ㅂ, ㅏ, ㅁ physically detach from '밤' and glide into Act II's exact Roof/Window/Shoulder!
          const target = pi === 0 ? act2Targets.bieup : pi === 1 ? act2Targets.a : act2Targets.mieum;
          // Slight outward drift first, then graceful parabolic fall toward Act II landing!
          const e = easeInOutCubic(exU);
          const midX = lerp(slot.x, target.x, 0.45) + (pi - 1) * W * 0.06;
          const midY = Math.min(slot.y, target.y) - H * 0.10;
          const [bx, by] = quadBez([slot.x, slot.y], [midX, midY], [target.x, target.y], e);
          drawX = bx;
          drawY = by;
          scale = lerp(1.0, target.size / slot.size, e);
          rot = Math.sin(exU * Math.PI) * (pi - 1) * 0.22;
          color = PALETTE.DAWN;

          // Contextual morph! As ㅂ, ㅏ, ㅁ leave '밤', they expand from V1 compressed boxes to solo heroic proportions!
          if (exU > 0.02 && exU < 1.0) {
            const soloBox = { x: 0.12, y: 0.12, w: 0.76, h: 0.76 };
            const morphed = morphJamo(
              { ch: part.ch, ctx: 'V1', box: part.box, weight: 0.92 },
              { ch: part.ch, ctx: 'solo', box: soloBox, weight: 1.0 },
              exU
            );
            // Hand off seamlessly at t=11.95 to Act II
            const handoffFade = 1 - invLerp(11.88, 12.02, t);
            drawStrokes(ctx, morphed, drawX, drawY, slot.size * scale, {
              color,
              alpha: handoffFade,
              rotation: rot,
            });
            continue;
          } else if (exU >= 1.0) {
            continue;
          }
        } else {
          // Other jamo unbind and rain downward out of the frame!
          const fallE = easeInCubic(exU);
          drawY += fallE * (H * 0.72 + seed.ry * H * 0.35);
          drawX += fallE * (seed.rx - 0.5) * W * 0.12;
          rot += fallE * seed.rot * 0.9;
          alpha *= 1 - invLerp(0.45, 1.0, exU);
        }
      }

      if (alpha <= 0.01) continue;

      // Special stroke morph on '낱' jongseong: ㄴ -> ㅌ as it lands!
      if (isNat && part.role === 'jong' && arriveU < 1.0) {
        const mU = invLerp(0.35, 1.0, arriveU);
        const morphedT = morphJamo(
          { ch: 'ㄴ', ctx: 'J1', box: part.box, weight: 0.88 },
          { ch: 'ㅌ', ctx: 'J1', box: part.box, weight: 0.88 },
          mU
        );
        drawStrokes(ctx, morphedT, drawX, drawY, slot.size * scale, { color, alpha, rotation: rot });
      } else {
        drawStrokes(ctx, part.strokes, drawX, drawY, slot.size * scale, { color, alpha, rotation: rot });
      }
    }
  }
}

// Helper: shared Act II landing coordinates for ㅂ (roof), ㅏ (window), ㅁ (shoulder)
function getAct2Layout(W, H, isPortrait) {
  if (!isPortrait) {
    // 16:9: Wide panoramic triptych (Roof left-high -> Window center-mid -> Shoulder right-low)
    const sz = Math.min(W * 0.045, H * 0.084);
    const heroScale = 1.28;
    const g1 = { cx: W * 0.19, cy: H * 0.42, text: '지붕에 ㅂ,', focalChar: 'ㅂ', size: sz, heroScale, beatT: 12.0 };
    const g2 = { cx: W * 0.50, cy: H * 0.50, text: '창틀에 ㅏ,', focalChar: 'ㅏ', size: sz, heroScale, beatT: 13.5 };
    const g3 = { cx: W * 0.80, cy: H * 0.58, text: '네 어깨에 ㅁ', focalChar: 'ㅁ', size: sz, heroScale, beatT: 15.0 };
    return [g1, g2, g3];
  } else {
    // 9:16: Vertical sky-to-human descent (Top roof -> Middle window -> Lower shoulder!)
    const sz = Math.min(W * 0.105, H * 0.062);
    const heroScale = 1.32;
    const g1 = { cx: W * 0.50, cy: H * 0.24, text: '지붕에 ㅂ,', focalChar: 'ㅂ', size: sz, heroScale, beatT: 12.0 };
    const g2 = { cx: W * 0.50, cy: H * 0.48, text: '창틀에 ㅏ,', focalChar: 'ㅏ', size: sz, heroScale, beatT: 13.5 };
    const g3 = { cx: W * 0.50, cy: H * 0.72, text: '네 어깨에 ㅁ', focalChar: 'ㅁ', size: sz, heroScale, beatT: 15.0 };
    return [g1, g2, g3];
  }
}

function getAct2FocalTargets(W, H, isPortrait) {
  const groups = getAct2Layout(W, H, isPortrait);
  const findFocal = (g) => {
    const { slots } = layoutTextSlots(g.text, g.cx, g.cy, g.size, 0.09, 'center');
    const s = slots.find((sl) => sl.ch === g.focalChar);
    const hs = g.size * g.heroScale;
    return { x: s.cx - hs * 0.5, y: s.cy - hs * 0.56, size: hs, cx: s.cx, cy: s.cy };
  };
  return {
    bieup: findFocal(groups[0]),
    a: findFocal(groups[1]),
    mieum: findFocal(groups[2]),
  };
}

// ============================================================================
// ACT II (12.0s – 24.0s): "지붕에 ㅂ, 창틀에 ㅏ, 네 어깨에 ㅁ"
// ============================================================================
// Beat 16 (12.0s): ㅂ lands on sloped roof eaves + "지붕에"
// Beat 18 (13.5s): ㅏ leans inside minimalist window frame + "창틀에" (ㅅ->ㅈ->ㅊ on 창!)
// Beat 20 (15.0s): ㅁ settles gently on curved shoulder arc + "네 어깨에"
// 16.5–21.75s: Full 5.25s crystal-clear hold of the entire line!
// 21.75–24.0s: Letters detach, fall & pile up ("쌓이고") along the floor; ㅁ glides to center for Act III morphs!
//              (Note: t = 23.5s sits right in this rich poetic scatter/pile/calling moment!)
function renderAct2(ctx, t, W, H, isPortrait) {
  if (t < 11.85 || t > 24.15) return;

  const groups = getAct2Layout(W, H, isPortrait);
  const exitU = invLerp(21.75, 23.85, t);
  const archFadeOut = 1 - easeInCubic(invLerp(21.75, 22.8, t));

  // ---- Minimal architectural linework (roof eaves, window sill, shoulder curve) ----
  const drawArch = (g, idx) => {
    const archIn = easeOutCubic(invLerp(g.beatT - 0.35, g.beatT + 0.55, t));
    const a = archIn * archFadeOut;
    if (a <= 0.01) return;

    const { slots } = layoutTextSlots(g.text, g.cx, g.cy, g.size, 0.09, 'center');
    const focal = slots.find((s) => s.ch === g.focalChar);
    const hs = g.size * g.heroScale;
    const fx = focal.cx;
    const fy = focal.cy;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (idx === 0) {
      // Sloped Korean roof eaves line framed cleanly beneath ㅂ (with subtle cheoma curl!)
      const leftSpan = hs * 0.64;
      const rightSpan = hs * (isPortrait ? 1.05 : 0.95);
      const baseY = fy + hs * 0.44;
      const peakX = fx - leftSpan;
      const peakY = baseY - hs * 0.20;
      const eaveX = fx + rightSpan;
      const eaveY = baseY + hs * 0.14;

      ctx.strokeStyle = rgba('PAPER', 0.30 * a);
      ctx.lineWidth = Math.max(1.2, g.size * 0.028);
      ctx.beginPath();
      ctx.moveTo(lerp(fx, peakX, archIn), lerp(baseY, peakY, archIn));
      ctx.quadraticCurveTo(fx + hs * 0.14, baseY + hs * 0.08, lerp(fx, eaveX, archIn), lerp(baseY, eaveY, archIn));
      ctx.stroke();

      // Subtle second lower eaves shadow line
      ctx.strokeStyle = rgba('DAWN', 0.18 * a);
      ctx.lineWidth = Math.max(1, g.size * 0.016);
      ctx.beginPath();
      ctx.moveTo(lerp(fx, peakX + leftSpan * 0.22, archIn), lerp(baseY, peakY + hs * 0.13, archIn));
      ctx.quadraticCurveTo(fx + hs * 0.12, baseY + hs * 0.18, lerp(fx, eaveX - rightSpan * 0.10, archIn), lerp(baseY, eaveY + hs * 0.10, archIn));
      ctx.stroke();
    } else if (idx === 1) {
      // Minimalist rectangular window frame & sill cradling ㅏ cleanly (leaving comma outside!)
      const fw = hs * 0.82;
      const fh = hs * 1.44;
      const winCx = fx - hs * 0.02;
      const left = winCx - fw * 0.5;
      const top = fy - fh * 0.52;
      const sillY = fy + hs * 0.48;

      ctx.strokeStyle = rgba('PAPER', 0.24 * a);
      ctx.lineWidth = Math.max(1.2, g.size * 0.025);
      ctx.strokeRect(left, top, fw * archIn, fh * archIn);
      // Prominent horizontal window sill
      ctx.strokeStyle = rgba('DAWN', 0.36 * a);
      ctx.lineWidth = Math.max(1.5, g.size * 0.032);
      ctx.beginPath();
      ctx.moveTo(winCx - fw * 0.72 * archIn, sillY);
      ctx.lineTo(winCx + fw * 0.72 * archIn, sillY);
      ctx.stroke();
    } else if (idx === 2) {
      // Soft sweeping human shoulder curve cradling ㅁ cleanly without crossing '에'!
      const leftSpan = hs * 0.56;
      const rightSpan = hs * (isPortrait ? 1.15 : 1.10);
      const baseY = fy + hs * 0.46;
      ctx.strokeStyle = rgba('PAPER', 0.30 * a);
      ctx.lineWidth = Math.max(1.4, g.size * 0.028);
      ctx.beginPath();
      ctx.moveTo(lerp(fx, fx - leftSpan, archIn), lerp(baseY, baseY - hs * 0.14, archIn));
      ctx.bezierCurveTo(
        fx - leftSpan * 0.25, baseY - hs * 0.06,
        fx + rightSpan * 0.26, baseY + hs * 0.08,
        lerp(fx, fx + rightSpan, archIn), lerp(baseY, baseY + hs * 0.42, archIn)
      );
      ctx.stroke();
    }

    ctx.restore();
  };

  let pSeedIdx = 20;

  for (let gi = 0; gi < groups.length; gi++) {
    const g = groups[gi];
    drawArch(g, gi);

    const { slots } = layoutTextSlots(g.text, g.cx, g.cy, g.size, 0.09, 'center');

    for (let si = 0; si < slots.length; si++) {
      const slot = slots[si];
      if (slot.ch === ' ') continue;
      const isFocal = slot.ch === g.focalChar;
      const glyph = getCachedGlyph(slot.ch);

      // Arrival beat timing
      const arriveStart = isFocal ? g.beatT - 0.18 : g.beatT + 0.14 + si * 0.09;
      const arriveEnd = isFocal ? g.beatT + 0.32 : arriveStart + 0.65;

      // Landing ripple on focal jamo impact!
      if (isFocal && t >= g.beatT && t < g.beatT + 1.4) {
        drawRipple(ctx, slot.cx, slot.cy, g.size * 1.65, invLerp(g.beatT, g.beatT + 1.35, t), 'DAWN', 0.42);
      }

      for (let pi = 0; pi < glyph.parts.length; pi++) {
        const part = glyph.parts[pi];
        const seed = SCATTER_SEEDS[(pSeedIdx++) % SCATTER_SEEDS.length];

        const aU = invLerp(arriveStart + pi * 0.06, arriveEnd + pi * 0.06, t);
        if (aU <= 0) continue;

        const baseSize = isFocal ? g.size * g.heroScale : g.size;
        const isCommaAfterFocal = slot.ch === ',';
        let baseX = isFocal ? slot.cx - baseSize * 0.5 : slot.x + (isCommaAfterFocal ? g.size * 0.16 : 0);
        let baseY = isFocal ? slot.cy - baseSize * 0.56 : slot.y;

        // Slight architectural resting tilt for roof ㅂ and shoulder ㅁ!
        const restRot = isFocal ? (gi === 0 ? 0.075 : gi === 2 ? 0.10 : 0) : 0;

        let drawX = baseX;
        let drawY = baseY;
        let rot = restRot;
        let alpha = clamp01(aU * 2.6);

        if (isFocal) {
          // Focal jamo settles from short impact drop with tactile elastic bounce
          const landU = easeOutBack(aU);
          drawY = lerp(baseY - g.size * 0.65, baseY, landU);
          rot = lerp(restRot - 0.18, restRot, easeOutCubic(aU));
          // Blend cleanly with Act I handoff at 12.0s
          if (gi === 0 && t < 12.05) alpha = invLerp(11.88, 12.02, t);
        } else {
          // Accompanying phrase jamo rain softly into their syllables
          const easeA = easeOutCubic(aU);
          drawX = lerp(baseX + (seed.rx - 0.5) * g.size * 1.4, baseX, easeA);
          drawY = lerp(baseY - g.size * (1.8 + seed.ry * 1.4), baseY, easeA);
          rot = lerp(seed.rot * 0.5, 0, easeA);
        }

        // Gentle alive settle during hold (16.5 – 21.75s)
        if (t >= 16.5 && t <= 21.75 && !isFocal) {
          drawY += Math.sin((t - 16.5) * 1.2 + gi * 1.3 + si * 0.4) * 1.1;
        }

        let color = isFocal ? PALETTE.DAWN : PALETTE.PAPER;
        let drawSize = baseSize;

        // ---- Exit Phase (21.75s – 24.0s): Scatter, fall & pile up ("쌓이고"!) ----
        // Hero 'ㅁ' from "네 어깨에 ㅁ" glides to center stage to launch Act III's ㅁ->ㅂ->ㅍ morph!
        if (t > 21.75) {
          const isHeroMieum = gi === 2 && isFocal;
          if (isHeroMieum) {
            const centerSz = Math.min(W, H) * (isPortrait ? 0.34 : 0.27);
            const targetX = W * 0.5 - centerSz * 0.5;
            const targetY = (isPortrait ? H * 0.42 : H * 0.46) - centerSz * 0.5;
            const glideU = easeInOutCubic(invLerp(21.85, 23.95, t));
            drawX = lerp(baseX, targetX, glideU);
            drawY = lerp(baseY, targetY, glideU) - Math.sin(glideU * Math.PI) * H * 0.08;
            drawSize = lerp(baseSize, centerSz, glideU);
            rot = lerp(restRot, 0, glideU);
            // Calling ripple radiating as ㅁ arrives at center around t=23.5s!
            if (t >= 22.9 && t <= 24.1) {
              drawRipple(ctx, drawX + drawSize * 0.5, drawY + drawSize * 0.5, centerSz * 1.6, invLerp(22.9, 24.1, t), 'DAWN', 0.40);
            }
            // Seamless handoff at t=24.0s to Act III morph hero
            alpha *= 1 - invLerp(23.95, 24.08, t);
          } else {
            // Every other jamo detaches, falls with parabolic arc, and PILES UP on the bottom floor!
            const pDelay = seed.delay * 0.38;
            const fallU = invLerp(21.75 + pDelay, 23.65 + pDelay * 0.3, t);
            const eFall = easeInOutCubic(fallU);
            const floorY = H * (isPortrait ? 0.80 : 0.78) - seed.pileLayer * H * (isPortrait ? 0.09 : 0.07);
            const pileX = seed.pileX * W - drawSize * 0.5;
            const ctrlX = lerp(baseX, pileX, 0.5);
            const ctrlY = Math.min(baseY, floorY) - H * 0.06;
            const [px, py] = quadBez([baseX, baseY], [ctrlX, ctrlY], [pileX, floorY], eFall);
            drawX = px;
            drawY = py;
            rot = lerp(restRot, seed.rot * 0.85, eFall);
            drawSize = lerp(baseSize, baseSize * (isFocal ? 0.82 : 0.76), eFall);
            // Slight shimmer as piled jamo begin resonating around t=23.3-24.0s
            if (isFocal && t > 23.1) {
              drawRipple(ctx, drawX + drawSize * 0.5, drawY + drawSize * 0.5, drawSize * 1.9, invLerp(23.1, 24.2, t), 'DAWN', 0.30);
            }
            // Handoff to Act III scatter-pile seamlessly at 24.0s
            alpha *= (isFocal ? 0.92 : 0.65) * (1 - invLerp(23.92, 24.10, t));
          }
        }

        if (alpha <= 0.01) continue;

        // Special stroke morph on '창' choseong: ㅅ -> ㅈ -> ㅊ as it forms!
        if (slot.ch === '창' && part.role === 'cho' && aU < 1.0) {
          const morphedCh = morphChain(
            [
              { ch: 'ㅅ', ctx: 'V1', box: part.box, weight: 0.90 },
              { ch: 'ㅈ', ctx: 'V1', box: part.box, weight: 0.90 },
              { ch: 'ㅊ', ctx: 'V1', box: part.box, weight: 0.90 },
            ],
            aU
          );
          drawStrokes(ctx, morphedCh, drawX, drawY, drawSize, { color, alpha, rotation: rot });
        } else {
          drawStrokes(ctx, part.strokes, drawX, drawY, drawSize, { color, alpha, rotation: rot });
        }
      }
    }
  }
}

// ============================================================================
// ACT III (24.0s – 36.0s): "흩어진 것들은 서로를 부르고"
// ============================================================================
// 24.0–26.25s: SIGNATURE STROKE-LEVEL MORPH SHOWCASE at center:
//              Beat 32 (24.0s): ㅁ -> ㅂ
//              Beat 33 (24.75s): ㅂ -> ㅍ
//              Beat 34 (25.5s): ㅍ -> ㅂ (adapting into wide H0 ㅂ for '부'!)
//              Meanwhile piled jamo lift off the floor emitting calling ripples!
// 26.25–28.5s: Scattered jamo converge along curved magnetic paths into "흩어진 것들은 서로를 부르고"
//              (watch ㅇ->ㅎ and ㄴ->ㄷ->ㅌ forming '흩'!)
// 28.5–33.75s: Full 5.25s crystal-clear hold of Line 3!
// 33.75–36.0s: Direct Bridge! "흩어진 것들은 서로를" dissolves upward; "부르고" STAYS and morphs into "부르다"!
function getAct3Slots(W, H, isPortrait) {
  if (!isPortrait) {
    const sz = Math.min(W * 0.052, H * 0.098);
    return layoutTextSlots('흩어진 것들은 서로를 부르고', W * 0.5, H * 0.48, sz, 0.085, 'center').slots;
  } else {
    const sz = Math.min(W * 0.106, H * 0.064);
    const r1 = layoutTextSlots('흩어진 것들은', W * 0.50, H * 0.40, sz, 0.09, 'center').slots;
    const r2 = layoutTextSlots('서로를 부르고', W * 0.50, H * 0.54, sz, 0.09, 'center').slots;
    return [...r1, ...r2].map((s, idx) => ({ ...s, index: idx }));
  }
}

function getAct4Slots(W, H, isPortrait) {
  if (!isPortrait) {
    const sz = Math.min(W * 0.062, H * 0.115);
    return layoutTextSlots('부르다 보면 말이 된다', W * 0.5, H * 0.48, sz, 0.09, 'center').slots;
  } else {
    // 9:16: 3-tier vertical calligraphic staircase!
    const sz = Math.min(W * 0.132, H * 0.076);
    const r1 = layoutTextSlots('부르다', W * 0.36, H * 0.31, sz, 0.10, 'center').slots;
    const r2 = layoutTextSlots('보면', W * 0.62, H * 0.45, sz, 0.10, 'center').slots;
    const r3 = layoutTextSlots('말이 된다', W * 0.50, H * 0.61, sz, 0.10, 'center').slots;
    return [...r1, ...r2, ...r3].map((s, idx) => ({ ...s, index: idx }));
  }
}

function renderAct3(ctx, t, W, H, isPortrait) {
  if (t < 23.92 || t > 36.15) return;

  const slots3 = getAct3Slots(W, H, isPortrait);
  const slots4 = getAct4Slots(W, H, isPortrait);
  const buSlot3 = slots3[slots3.length - 3]; // '부' in 부르고

  // ---- Phase 3A: Center-stage Signature Stroke Morph (ㅁ -> ㅂ -> ㅍ -> ㅂ) (24.0s – 27.2s) ----
  if (t < 27.35) {
    const centerSz = Math.min(W, H) * (isPortrait ? 0.34 : 0.27);
    const cx = W * 0.5;
    const cy = isPortrait ? H * 0.42 : H * 0.46;
    const soloBox = { x: 0.12, y: 0.12, w: 0.76, h: 0.76 };

    const buGlyph = getCachedGlyph('부');
    const buChoBox = buGlyph.parts[0].box;

    let strokes;
    let drawX = cx - centerSz * 0.5;
    let drawY = cy - centerSz * 0.5;
    let drawSz = centerSz;
    let alpha = invLerp(23.92, 24.06, t);

    if (t < 24.75) {
      // Beat 32: ㅁ -> ㅂ
      const u = invLerp(24.0, 24.72, t);
      strokes = morphJamo(
        { ch: 'ㅁ', ctx: 'solo', box: soloBox, weight: 1.0 },
        { ch: 'ㅂ', ctx: 'solo', box: soloBox, weight: 1.0 },
        u
      );
      drawRipple(ctx, cx, cy, centerSz * 1.4, u, 'DAWN', 0.36);
    } else if (t < 25.5) {
      // Beat 33: ㅂ -> ㅍ
      const u = invLerp(24.75, 25.47, t);
      strokes = morphJamo(
        { ch: 'ㅂ', ctx: 'solo', box: soloBox, weight: 1.0 },
        { ch: 'ㅍ', ctx: 'solo', box: soloBox, weight: 1.0 },
        u
      );
      drawRipple(ctx, cx, cy, centerSz * 1.6, u, 'DAWN', 0.40);
    } else if (t < 26.25) {
      // Beat 34: ㅍ -> wide H0 ㅂ!
      const u = invLerp(25.5, 26.22, t);
      strokes = morphJamo(
        { ch: 'ㅍ', ctx: 'solo', box: soloBox, weight: 1.0 },
        { ch: 'ㅂ', ctx: 'H0', box: soloBox, weight: 1.0 },
        u
      );
      drawRipple(ctx, cx, cy, centerSz * 1.8, u, 'PAPER', 0.32);
    } else {
      // 26.25s -> 27.30s: Hero wide H0 ㅂ flies straight into the '부' slot of "부르고"!
      const u = easeInOutCubic(invLerp(26.25, 27.28, t));
      strokes = morphJamo(
        { ch: 'ㅂ', ctx: 'H0', box: soloBox, weight: 1.0 },
        { ch: 'ㅂ', ctx: 'H0', box: buChoBox, weight: 0.98 },
        u
      );
      drawX = lerp(cx - centerSz * 0.5, buSlot3.x, u);
      drawY = lerp(cy - centerSz * 0.5, buSlot3.y, u) - Math.sin(u * Math.PI) * H * 0.08;
      drawSz = lerp(centerSz, buSlot3.size, u);
      alpha *= 1 - invLerp(27.20, 27.32, t);
    }

    drawStrokes(ctx, strokes, drawX, drawY, drawSz, { color: PALETTE.DAWN, alpha });
  }

  // ---- Phase 3B: Scattered pile rises, calls out, & assembles into "흩어진 것들은 서로를 부르고" ----
  let seedIdx = 0;
  for (let si = 0; si < slots3.length; si++) {
    const slot = slots3[si];
    if (slot.ch === ' ') continue;
    const glyph = getCachedGlyph(slot.ch);
    const isBuRuGo = si >= slots3.length - 3; // '부', '르', '고' bridge directly to Act IV!
    const isHeut = si === 0 && slot.ch === '흩';

    for (let pi = 0; pi < glyph.parts.length; pi++) {
      const part = glyph.parts[pi];
      const seed = SCATTER_SEEDS[(seedIdx++) % SCATTER_SEEDS.length];

      // Hero 'ㅂ' of '부' is handled by Phase 3A until 27.25s
      if (si === slots3.length - 3 && pi === 0 && t < 27.22) continue;

      // Starting position: piled along the bottom floor (matching Act II exit!)
      const floorY = H * (isPortrait ? 0.80 : 0.78) - seed.pileLayer * H * (isPortrait ? 0.09 : 0.07);
      const pileX = seed.pileX * W - slot.size * 0.5;

      // Calling phase (24.0 – 26.25s): piled jamo stir, hover gently upward, and emit faint calling arcs
      const stirU = easeInOutCubic(invLerp(24.0, 26.2, t));
      const hoverX = lerp(pileX, lerp(pileX, slot.x, 0.25), stirU);
      const hoverY = lerp(floorY, floorY - H * (0.08 + seed.ry * 0.14), stirU) + Math.sin(t * 2.4 + seedIdx) * 3.5;

      // Convergence phase (26.0s – 28.45s -> 100% locked by 28.5s!)
      const convStart = 26.0 + (si / slots3.length) * 0.95 + pi * 0.08;
      const convEnd = Math.min(28.45, convStart + 1.25);
      const convU = invLerp(convStart, convEnd, t);
      const eConv = easeInOutCubic(convU);

      // Curved magnetic attraction arc
      const ctrlX = lerp(hoverX, slot.x, 0.5) + seed.arcH * W * 0.35;
      const ctrlY = Math.min(hoverY, slot.y) - H * (0.06 + seed.ry * 0.08);
      let [drawX, drawY] = quadBez([hoverX, hoverY], [ctrlX, ctrlY], [slot.x, slot.y], eConv);
      let rot = lerp(seed.rot * 0.85 * (1 - stirU * 0.35), 0, eConv);
      let drawSz = lerp(slot.size * 0.76, slot.size, eConv);
      let alpha = invLerp(23.92, 24.12, t) * lerp(0.58, 1.0, eConv);
      let color = PALETTE.PAPER;

      // Subtle golden calling thread between rising jamo and target during active convergence!
      if (convU > 0.08 && convU < 0.82 && pi === 0 && si % 3 === 0) {
        ctx.save();
        ctx.strokeStyle = rgba('DAWN', 0.22 * Math.sin(convU * Math.PI));
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(drawX + drawSz * 0.5, drawY + drawSz * 0.5);
        ctx.lineTo(slot.cx, slot.cy);
        ctx.stroke();
        ctx.restore();
      }

      // Highlight '부' choseong ㅂ warmly briefly when it locks in, then blends to PAPER
      if (si === slots3.length - 3 && pi === 0 && t >= 27.2 && t < 28.5) {
        color = t < 27.9 ? PALETTE.DAWN : PALETTE.PAPER;
      }

      // Gentle rhythmic breathing during the 5.25s readable hold (28.5s – 33.75s)
      if (t >= 28.5 && t <= 33.75) {
        const callBeat = si < 7 ? Math.sin((t - 28.5) * 1.4) : Math.sin((t - 28.5) * 1.4 - 0.9);
        drawY += callBeat * 1.3;
        // Subtle calling echo ripple between "것들은" and "서로를" on Beats 40 (30.0s) & 42 (31.5s)
        if (si === 6 && pi === 0 && t >= 30.0 && t < 31.3) {
          drawRipple(ctx, slot.cx, slot.cy, slot.size * 1.8, invLerp(30.0, 31.3, t), 'DAWN', 0.24);
        }
        if (si === 8 && pi === 0 && t >= 31.5 && t < 32.8) {
          drawRipple(ctx, slot.cx, slot.cy, slot.size * 1.8, invLerp(31.5, 32.8, t), 'DAWN', 0.24);
        }
      }

      // ---- Exit / Bridge Phase (33.75s – 36.0s): "부르고" -> "부르다"! ----
      if (t > 33.75) {
        if (isBuRuGo) {
          const bridgeIdx = si - (slots3.length - 3); // 0:'부', 1:'르', 2:'고'->'다'
          const targetSlot = slots4[bridgeIdx];
          const bU = easeInOutCubic(invLerp(34.15, 35.95, t));

          drawX = lerp(slot.x, targetSlot.x, bU);
          drawY = lerp(slot.y, targetSlot.y, bU) - Math.sin(bU * Math.PI) * H * 0.04;
          drawSz = lerp(slot.size, targetSlot.size, bU);
          alpha *= 1 - invLerp(35.92, 36.08, t);

          // On bridgeIdx === 2 ('고' -> '다'), morph ㄱ->ㄷ and ㅗ->ㅏ stroke-by-stroke!
          if (bridgeIdx === 2) {
            const daGlyph = getCachedGlyph('다');
            const mU = invLerp(34.35, 35.65, t);
            if (part.role === 'cho') {
              const targetPart = daGlyph.parts[0];
              const morphed = morphJamo(
                { ch: 'ㄱ', ctx: 'H0', box: part.box, weight: 0.96 },
                { ch: 'ㄷ', ctx: 'V0', box: targetPart.box, weight: 0.96 },
                mU
              );
              drawStrokes(ctx, morphed, drawX, drawY, drawSz, {
                color: mU > 0.1 && mU < 0.9 ? PALETTE.DAWN : PALETTE.PAPER,
                alpha,
              });
              continue;
            } else if (part.role === 'jung') {
              const targetPart = daGlyph.parts[1];
              const morphed = morphJamo(
                { ch: 'ㅗ', ctx: 'H0', box: part.box, weight: 0.98 },
                { ch: 'ㅏ', ctx: 'V0', box: targetPart.box, weight: 0.98 },
                mU
              );
              drawStrokes(ctx, morphed, drawX, drawY, drawSz, {
                color: mU > 0.1 && mU < 0.9 ? PALETTE.DAWN : PALETTE.PAPER,
                alpha,
              });
              continue;
            }
          }
        } else {
          // "흩어진 것들은 서로를" dissolves upward swiftly to clear stage for "부르고 -> 부르다"!
          const dStart = 33.75 + si * 0.032;
          const dU = invLerp(dStart, dStart + 0.68, t);
          const eD = easeInCubic(dU);
          drawY -= eD * H * 0.24;
          drawX += (seed.rx - 0.5) * eD * W * 0.06;
          rot += eD * seed.rot * 0.40;
          alpha *= 1 - dU;
        }
      }

      if (alpha <= 0.01) continue;

      // Special stroke morphs inside '흩' as it locks in: ㅇ->ㅎ (cho) and ㄴ->ㄷ->ㅌ (jong)!
      if (isHeut && convU > 0.25 && convU < 1.0) {
        const localU = invLerp(0.25, 1.0, convU);
        if (part.role === 'cho') {
          const m = morphJamo(
            { ch: 'ㅇ', ctx: 'H1', box: part.box, weight: 0.84 },
            { ch: 'ㅎ', ctx: 'H1', box: part.box, weight: 0.84 },
            localU
          );
          drawStrokes(ctx, m, drawX, drawY, drawSz, { color: PALETTE.DAWN, alpha, rotation: rot });
          continue;
        } else if (part.role === 'jong') {
          const m = morphChain(
            [
              { ch: 'ㄴ', ctx: 'J1', box: part.box, weight: 0.84 },
              { ch: 'ㄷ', ctx: 'J1', box: part.box, weight: 0.84 },
              { ch: 'ㅌ', ctx: 'J1', box: part.box, weight: 0.84 },
            ],
            localU
          );
          drawStrokes(ctx, m, drawX, drawY, drawSz, { color: PALETTE.DAWN, alpha, rotation: rot });
          continue;
        }
      }

      drawStrokes(ctx, part.strokes, drawX, drawY, drawSz, { color, alpha, rotation: rot });
    }
  }
}

// ============================================================================
// ACT IV (36.0s – 48.0s): "부르다 보면 말이 된다"
// ============================================================================
// 36.0s: "부르다" arrives seamlessly from Act III ("부르고" -> "부르다")!
// 36.75s: "보" spawns from '부' (wide H0 ㅂ echoes forward, ㅜ->ㅗ stroke flip!)
// 37.50s: "면" & "말" spawn via ㅂ->ㅁ stroke morph!
// 38.25–39.6s: "이 된다" converges and locks cleanly by 39.75s!
// 39.75–45.75s: Full 6.0s crystal-clear hold of Line 4!
// 45.75–48.0s: Direct Bridge! "말이" stays anchored; "된다" morphs stroke-by-stroke into "되면,"!
function getAct5Layout(W, H, isPortrait) {
  if (!isPortrait) {
    // 16:9: Poetic balanced wide line with breathing pause after comma
    const sz = Math.min(W * 0.080, H * 0.145);
    const full = layoutTextSlots('말이 되면,  아침', W * 0.5, H * 0.49, sz, 0.095, 'center').slots;
    // Map slots cleanly: indices 0..5 = '말이 되면,' (6 chars incl space), 8..9 = '아침'
    return {
      sz,
      prefix: full.slice(0, 6), // 말, 이, ' ', 되, 면, ,
      morning: full.slice(8, 10), // 아, 침
      horizonY: H * 0.64,
    };
  } else {
    // 9:16: "말이 되면," poised high in quiet night sky; monumental "아침" blooms below!
    const szTop = Math.min(W * 0.125, H * 0.072);
    const szMorning = Math.min(W * 0.24, H * 0.14);
    const prefix = layoutTextSlots('말이 되면,', W * 0.50, H * 0.34, szTop, 0.10, 'center').slots;
    const morning = layoutTextSlots('아침', W * 0.50, H * 0.56, szMorning, 0.14, 'center').slots;
    return {
      sz: szTop,
      szMorning,
      prefix,
      morning,
      horizonY: H * 0.44,
    };
  }
}

function renderAct4(ctx, t, W, H, isPortrait) {
  if (t < 35.92 || t > 48.15) return;

  const slots4 = getAct4Slots(W, H, isPortrait);
  const act5 = getAct5Layout(W, H, isPortrait);

  // Locate slots by character position in "부르다 보면 말이 된다"
  // Note: in 9:16, spaces between rows aren't included, so match by character index list:
  // Non-space indices: 0:부, 1:르, 2:다, 3:보, 4:면, 5:말, 6:이, 7:된, 8:다
  const wordSlots = slots4.filter((s) => s.ch !== ' ');
  const buSlot = wordSlots[0];
  const boSlot = wordSlots[3];
  const myeonSlot = wordSlots[4];
  const malSlot = wordSlots[5];

  // Act V target slots for the direct bridge ("말이 된다" -> "말이 되면,")
  const act5NonSpace = act5.prefix.filter((s) => s.ch !== ' '); // 0:말, 1:이, 2:되, 3:면, 4:,

  for (let wi = 0; wi < wordSlots.length; wi++) {
    const slot = wordSlots[wi];
    const glyph = getCachedGlyph(slot.ch);
    const isBuRuDa = wi <= 2;
    const isMalIDoenda = wi >= 5; // 5:말, 6:이, 7:된, 8:다

    for (let pi = 0; pi < glyph.parts.length; pi++) {
      const part = glyph.parts[pi];
      const seed = SCATTER_SEEDS[(wi * 4 + pi + 40) % SCATTER_SEEDS.length];

      let drawX = slot.x;
      let drawY = slot.y;
      let drawSz = slot.size;
      let alpha = 1.0;
      let rot = 0;
      let color = PALETTE.PAPER;

      // ---- Entry Choreography ----
      if (isBuRuDa) {
        // Seamless handoff from Act III at t = 36.0s
        alpha = invLerp(35.92, 36.06, t);
      } else if (wi === 3) {
        // '보' spawns from '부'! Beat 49 (36.75s -> 37.65s)
        const u = invLerp(36.65, 37.65, t);
        if (u <= 0) continue;
        const e = easeInOutCubic(u);
        drawX = lerp(buSlot.x, slot.x, e);
        drawY = lerp(buSlot.y, slot.y, e) - Math.sin(e * Math.PI) * slot.size * 0.45;
        alpha = clamp01(u * 2.5);
        if (part.role === 'jung' && u < 1.0) {
          // ㅜ -> ㅗ vertical flip across the horizontal vowel bar!
          const buJung = getCachedGlyph('부').parts[1];
          const morphed = morphJamo(
            { ch: 'ㅜ', ctx: 'H0', box: buJung.box, weight: 1.0 },
            { ch: 'ㅗ', ctx: 'H0', box: part.box, weight: 1.0 },
            u
          );
          drawStrokes(ctx, morphed, drawX, drawY, drawSz, { color: PALETTE.DAWN, alpha });
          continue;
        }
        if (u < 0.85 && part.role === 'cho') color = PALETTE.DAWN;
      } else if (wi === 4 || wi === 5) {
        // '면' (wi=4) & '말' (wi=5) — choseong ㅁ morphs directly from '보'의 ㅂ (ㅂ -> ㅁ)!
        const startT = wi === 4 ? 37.25 : 37.70;
        const u = invLerp(startT, startT + 0.95, t);
        if (u <= 0) continue;
        const e = easeInOutCubic(u);
        if (part.role === 'cho') {
          const srcSlot = wi === 4 ? boSlot : myeonSlot;
          drawX = lerp(srcSlot.x, slot.x, e);
          drawY = lerp(srcSlot.y, slot.y, e) - Math.sin(e * Math.PI) * slot.size * 0.32;
          alpha = clamp01(u * 2.5);
          if (u < 1.0) {
            const boCho = getCachedGlyph('보').parts[0];
            const morphed = morphJamo(
              { ch: 'ㅂ', ctx: 'H0', box: boCho.box, weight: 0.96 },
              { ch: 'ㅁ', ctx: 'V1', box: part.box, weight: 0.90 },
              u
            );
            drawStrokes(ctx, morphed, drawX, drawY, drawSz, { color: PALETTE.DAWN, alpha });
            continue;
          }
        } else {
          // Vowel & final consonant glide smoothly in from gentle orbital drift
          const pU = invLerp(startT + 0.18 + pi * 0.12, startT + 1.05 + pi * 0.12, t);
          if (pU <= 0) continue;
          const ep = easeOutCubic(pU);
          drawX = lerp(slot.x + (seed.rx - 0.5) * slot.size * 2.0, slot.x, ep);
          drawY = lerp(slot.y + (pi === 2 ? slot.size * 1.4 : -slot.size * 1.4), slot.y, ep);
          alpha = clamp01(pU * 2.4);
          rot = lerp(seed.rot * 0.35, 0, ep);
        }
      } else {
        // '이' (6), '된' (7), '다' (8): converge cleanly onto Beat 52 (39.0s -> locked by 39.65s!)
        const startT = 38.05 + (wi - 6) * 0.28 + pi * 0.08;
        const u = invLerp(startT, Math.min(39.65, startT + 0.85), t);
        if (u <= 0) continue;
        const e = easeOutCubic(u);
        const startX = slot.x + (wi === 8 ? slot.size * 1.4 : (seed.rx - 0.5) * slot.size * 1.8);
        const startY = slot.y + (pi === 2 ? slot.size * 1.5 : -slot.size * 1.5);
        drawX = lerp(startX, slot.x, e);
        drawY = lerp(startY, slot.y, e);
        rot = lerp(seed.rot * 0.4, 0, e);
        alpha = clamp01(u * 2.4);
      }

      // Subtle steady pulse on Beat 52 lock (39.0s)
      if (wi === 7 && pi === 0 && t >= 39.0 && t < 40.3) {
        drawRipple(ctx, slot.cx, slot.cy, slot.size * 1.9, invLerp(39.0, 40.3, t), 'DAWN', 0.28);
      }

      // ---- Exit / Bridge Phase (45.75s – 48.0s): "말이 된다" -> "말이 되면," ----
      if (t > 45.75) {
        if (!isMalIDoenda) {
          // "부르다 보면" lifts gently away like clearing night mist
          const fStart = 45.75 + wi * 0.12;
          const fU = invLerp(fStart, fStart + 1.15, t);
          const ef = easeInCubic(fU);
          drawY -= ef * H * 0.18;
          alpha *= 1 - fU;
        } else {
          // Bridge slots: 5->0('말'), 6->1('이'), 7->2('된'->'되'), 8->3('다'->'면')
          const bIdx = wi - 5;
          const targetSlot = act5NonSpace[bIdx];
          const bU = easeInOutCubic(invLerp(45.85, 47.95, t));

          drawX = lerp(slot.x, targetSlot.x, bU);
          drawY = lerp(slot.y, targetSlot.y, bU);
          drawSz = lerp(slot.size, targetSlot.size, bU);
          alpha *= 1 - invLerp(47.92, 48.08, t);

          if (bIdx === 2) {
            // '된' -> '되': ㄴ jongseong detaches & flies right into '면's jongseong!
            const doeGlyph = getCachedGlyph('되');
            if (part.role === 'jong') {
              const myeonTarget = act5NonSpace[3];
              const mJong = getCachedGlyph('면').parts[2];
              const flyU = easeInOutCubic(invLerp(46.2, 47.6, t));
              const fx = lerp(drawX, myeonTarget.x, flyU);
              const fy = lerp(drawY, myeonTarget.y, flyU) + Math.sin(flyU * Math.PI) * drawSz * 0.35;
              const morphedN = morphJamo(
                { ch: 'ㄴ', ctx: 'J1', box: part.box, weight: 0.86 },
                { ch: 'ㄴ', ctx: 'J1', box: mJong.box, weight: 0.88 },
                flyU
              );
              drawStrokes(ctx, morphedN, fx, fy, drawSz, {
                color: flyU > 0.08 && flyU < 0.92 ? PALETTE.DAWN : PALETTE.PAPER,
                alpha,
              });
              continue;
            } else {
              // 'ㄷ' and 'ㅚ' expand gracefully from C1 (with jong) to C0 (without jong)!
              const targetPart = part.role === 'cho' ? doeGlyph.parts[0] : doeGlyph.parts[1];
              const morphed = morphJamo(
                { ch: part.ch, ctx: 'C1', box: part.box, weight: 0.84 },
                { ch: part.ch, ctx: 'C0', box: targetPart.box, weight: 0.92 },
                bU
              );
              drawStrokes(ctx, morphed, drawX, drawY, drawSz, { color: PALETTE.PAPER, alpha });
              continue;
            }
          } else if (bIdx === 3) {
            // '다' -> '면': ㄷ->ㅁ stroke morph & ㅏ->ㅕ tick flip/split!
            const myeonGlyph = getCachedGlyph('면');
            const mU = invLerp(46.2, 47.6, t);
            if (part.role === 'cho') {
              const targetPart = myeonGlyph.parts[0];
              const morphed = morphJamo(
                { ch: 'ㄷ', ctx: 'V0', box: part.box, weight: 0.96 },
                { ch: 'ㅁ', ctx: 'V1', box: targetPart.box, weight: 0.90 },
                mU
              );
              drawStrokes(ctx, morphed, drawX, drawY, drawSz, {
                color: mU > 0.1 && mU < 0.9 ? PALETTE.DAWN : PALETTE.PAPER,
                alpha,
              });
              continue;
            } else if (part.role === 'jung') {
              const targetPart = myeonGlyph.parts[1];
              const morphed = morphJamo(
                { ch: 'ㅏ', ctx: 'V0', box: part.box, weight: 0.98 },
                { ch: 'ㅕ', ctx: 'V1', box: targetPart.box, weight: 0.92 },
                mU
              );
              drawStrokes(ctx, morphed, drawX, drawY, drawSz, {
                color: mU > 0.1 && mU < 0.9 ? PALETTE.DAWN : PALETTE.PAPER,
                alpha,
              });
              continue;
            }
          }
        }
      }

      if (alpha <= 0.01) continue;
      drawStrokes(ctx, part.strokes, drawX, drawY, drawSz, { color, alpha, rotation: rot });
    }
  }

  // Comma drops in gently on Beat 63 (47.25s) to complete "말이 되면,"
  if (t >= 47.15 && t <= 48.08) {
    const commaSlot = act5NonSpace[4];
    const cU = easeOutBack(invLerp(47.25, 47.75, t));
    const handoff = 1 - invLerp(47.92, 48.08, t);
    drawGlyph(ctx, ',', commaSlot.x, lerp(commaSlot.y - commaSlot.size * 0.4, commaSlot.y, cU), commaSlot.size, {
      color: PALETTE.DAWN,
      alpha: clamp01(cU * 2) * handoff,
    });
  }
}

// ============================================================================
// ACT V (48.0s – 60.0s): "말이 되면, 아침" — THE 3-COLOR DAWN INVERSION
// ============================================================================
// 48.0–50.25s: Breathless midnight pause on "말이 되면," while faint echoes of ㅂ,ㅏ,ㅁ merge into dawn seed
// 50.25–52.5s: Beat 68 (51.0s) — Expanding PAPER (#F2ECE1) sun disc floods the canvas via crisp clip-mask!
//              Zero intermediate gray colors: outside is NIGHT+PAPER, inside is PAPER+NIGHT!
//              "아침" blooms in Deep Night Ink (#0D1118) with Dawn Amber (#D9823B) sun crown on ㅊ!
// 52.5–60.0s:  Full 7.5s serene morning resolution of "말이 되면, 아침"!
function renderAct5Content(ctx, t, W, H, isPortrait, isMorningPass) {
  const act5 = getAct5Layout(W, H, isPortrait);
  const textColor = isMorningPass ? PALETTE.NIGHT : PALETTE.PAPER;
  const accentColor = PALETTE.DAWN;
  const entryAlpha = invLerp(47.92, 48.06, t);

  // Subtle horizon hairline in morning pass
  if (isMorningPass) {
    const lineU = easeOutCubic(invLerp(51.2, 53.2, t));
    const hw = W * (isPortrait ? 0.34 : 0.38) * lineU;
    ctx.save();
    ctx.strokeStyle = rgba('DAWN', 0.34 * lineU);
    ctx.lineWidth = Math.max(1.2, Math.min(W, H) * 0.002);
    ctx.beginPath();
    ctx.moveTo(W * 0.5 - hw, act5.horizonY);
    ctx.lineTo(W * 0.5 + hw, act5.horizonY);
    ctx.stroke();
    ctx.restore();
  }

  // Draw "말이 되면," (present in both night & morning passes so clip-mask cleanly inverts its color!)
  for (let i = 0; i < act5.prefix.length; i++) {
    const slot = act5.prefix[i];
    if (slot.ch === ' ') continue;
    const isComma = slot.ch === ',';
    drawGlyph(ctx, slot.ch, slot.x, slot.y, slot.size, {
      color: isComma ? accentColor : textColor,
      alpha: entryAlpha,
    });
  }

  // Pre-dawn gathering seed of ㅂ, ㅏ, ㅁ converging into the dawn sun origin (48.2s – 51.05s)
  const aSlot = act5.morning[0]; // '아'
  const chimSlot = act5.morning[1]; // '침'
  const sunX = aSlot.cx;
  const sunY = aSlot.cy;

  if (!isMorningPass && t >= 48.2 && t <= 51.15) {
    const gatherU = easeInOutCubic(invLerp(48.2, 50.9, t));
    const seedAlpha = Math.sin(clamp01(invLerp(48.2, 51.1, t)) * Math.PI);
    const smallSz = aSlot.size * lerp(0.55, 0.16, gatherU);
    const orbitR = aSlot.size * lerp(1.55, 0.0, gatherU);
    const trio = ['ㅂ', 'ㅏ', 'ㅁ'];
    for (let k = 0; k < 3; k++) {
      const ang = (k / 3) * Math.PI * 2 + gatherU * 2.1 - 0.5;
      const gx = sunX + Math.cos(ang) * orbitR - smallSz * 0.5;
      const gy = sunY + Math.sin(ang) * orbitR - smallSz * 0.5;
      drawGlyph(ctx, trio[k], gx, gy, smallSz, {
        color: PALETTE.DAWN,
        alpha: seedAlpha * 0.72,
      });
    }
    // Glowing dawn core dot right before Beat 68!
    const coreU = invLerp(50.2, 51.0, t);
    if (coreU > 0) {
      ctx.fillStyle = PALETTE.DAWN;
      ctx.beginPath();
      ctx.arc(sunX, sunY, Math.max(2, aSlot.size * 0.075 * easeOutCubic(coreU)), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Morning pass: "아침" blooms crisply from the dawn center!
  if (isMorningPass && t >= 51.0) {
    // '아': ㅇ contracts smoothly from glowing dawn halo into crisp calligraphic ring; ㅏ draws cleanly!
    const aGlyph = getCachedGlyph('아');
    const aU = invLerp(51.05, 52.15, t);
    if (aU > 0) {
      const eA = easeOutCubic(aU);
      const oScale = lerp(1.65, 1.0, eA);
      drawStrokes(ctx, aGlyph.parts[0].strokes, aSlot.x, aSlot.y, aSlot.size, {
        color: textColor,
        alpha: clamp01(aU * 2.5),
        scaleX: oScale,
        scaleY: oScale,
      });
      // Warm dawn halo echoing outward from ㅇ of '아'!
      drawRipple(ctx, aSlot.cx, aSlot.cy, aSlot.size * 2.2, invLerp(51.05, 53.4, t), 'DAWN', 0.42);

      const jungU = easeOutCubic(invLerp(51.25, 52.20, t));
      if (jungU > 0) {
        drawStrokes(ctx, aGlyph.parts[1].strokes, aSlot.x, aSlot.y, aSlot.size, {
          color: textColor,
          alpha: clamp01(jungU * 2.5),
          trim: jungU,
        });
      }
    }

    // '침': ㅊ blooms via ㅅ->ㅈ->ㅊ with a Dawn Amber crown dewdrop; ㅣ draws down; ㅁ completes the 밤->아침 cycle!
    const chimGlyph = getCachedGlyph('침');
    const chU = invLerp(51.40, 52.45, t);
    if (chU > 0) {
      const choPart = chimGlyph.parts[0];
      const jungPart = chimGlyph.parts[1];
      const jongPart = chimGlyph.parts[2];

      if (chU < 1.0) {
        const morphedCh = morphChain(
          [
            { ch: 'ㅅ', ctx: 'V1', box: choPart.box, weight: 0.90 },
            { ch: 'ㅈ', ctx: 'V1', box: choPart.box, weight: 0.90 },
            { ch: 'ㅊ', ctx: 'V1', box: choPart.box, weight: 0.90 },
          ],
          chU
        );
        drawStrokes(ctx, morphedCh, chimSlot.x, chimSlot.y, chimSlot.size, {
          color: textColor,
          alpha: clamp01(chU * 2.5),
        });
      } else {
        // After lock: draw ㅊ with its top dewdrop crown delicately accented in DAWN ochre!
        const crown = choPart.strokes.filter((s) => s.id === 'crown');
        const body = choPart.strokes.filter((s) => s.id !== 'crown');
        drawStrokes(ctx, body, chimSlot.x, chimSlot.y, chimSlot.size, { color: textColor, alpha: 1 });
        drawStrokes(ctx, crown, chimSlot.x, chimSlot.y, chimSlot.size, { color: accentColor, alpha: 1 });
      }

      const iU = easeOutCubic(invLerp(51.55, 52.35, t));
      if (iU > 0) {
        drawStrokes(ctx, jungPart.strokes, chimSlot.x, chimSlot.y, chimSlot.size, {
          color: textColor,
          alpha: clamp01(iU * 2.5),
          trim: iU,
        });
      }

      const mU = easeOutCubic(invLerp(51.65, 52.48, t));
      if (mU > 0) {
        const mDy = (1 - mU) * chimSlot.size * 0.28;
        drawStrokes(ctx, jongPart.strokes, chimSlot.x, chimSlot.y + mDy, chimSlot.size, {
          color: textColor,
          alpha: clamp01(mU * 2.5),
        });
      }
    }
  }
}

/**
 * Main deterministic frame renderer!
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t - Timeline time in seconds [0..60]
 * @param {number} W - Logical CSS width
 * @param {number} H - Logical CSS height
 * @param {boolean} isPortrait - True for 9:16 vertical direction, false for 16:9 horizontal direction
 */
export function renderScene(ctx, tRaw, W, H, isPortrait) {
  const t = Math.max(0, Math.min(60, tRaw));
  const maxDiag = Math.hypot(W, H) * 1.15;

  // Dawn circle expansion progress (starts strictly at Beat 68 = 51.0s!)
  const dawnExpandU = easeInOutCubic(invLerp(50.95, 52.35, t));
  const isFullMorning = dawnExpandU >= 0.999;

  // 1. Night Pass (drawn whenever night is still visible)
  if (!isFullMorning) {
    ctx.fillStyle = PALETTE.NIGHT;
    ctx.fillRect(0, 0, W, H);

    // Subtle ambient falling night jamo (quietens right before the comma pause at 48s)
    const nightRainFactor = 1 - easeInOutCubic(invLerp(47.2, 49.5, t));
    drawAmbientRain(ctx, t, W, H, isPortrait, nightRainFactor);

    // Subtle beat breathing frame ticks in the corners (minimal visual metronome)
    drawSubtleBeatPulse(ctx, t, W, H, 'PAPER', 0.14 * nightRainFactor);

    renderAct1(ctx, t, W, H, isPortrait);
    renderAct2(ctx, t, W, H, isPortrait);
    renderAct3(ctx, t, W, H, isPortrait);
    renderAct4(ctx, t, W, H, isPortrait);
    if (t >= 47.92) {
      renderAct5Content(ctx, t, W, H, isPortrait, false);
    }
  }

  // 2. Morning Pass (clipped to the expanding PAPER sun disc from '아'!)
  if (dawnExpandU > 0.001) {
    const act5 = getAct5Layout(W, H, isPortrait);
    const sunX = act5.morning[0].cx;
    const sunY = act5.morning[0].cy;
    const radius = maxDiag * dawnExpandU;

    ctx.save();
    if (!isFullMorning) {
      ctx.beginPath();
      ctx.arc(sunX, sunY, radius, 0, Math.PI * 2);
      ctx.clip();
    }

    ctx.fillStyle = PALETTE.PAPER;
    ctx.fillRect(0, 0, W, H);

    drawDawnMotes(ctx, t, W, H, invLerp(51.4, 53.0, t));
    renderAct5Content(ctx, t, W, H, isPortrait, true);

    ctx.restore();

    // Crisp Dawn Amber golden edge ring around the expanding sun disc during transition!
    if (!isFullMorning && dawnExpandU < 0.96) {
      ctx.save();
      ctx.strokeStyle = rgba('DAWN', 0.65 * (1 - dawnExpandU));
      ctx.lineWidth = Math.max(1.5, Math.min(W, H) * 0.004);
      ctx.beginPath();
      ctx.arc(sunX, sunY, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

// Quiet corner beat indicator (purely atmospheric, reinforces beat synchronization)
function drawSubtleBeatPulse(ctx, t, W, H, colorKey, maxAlpha) {
  if (maxAlpha <= 0.01) return;
  const p = beatPulse(t, 5.2);
  const pad = Math.min(W, H) * 0.045;
  const len = Math.min(W, H) * (0.016 + 0.010 * p);
  ctx.save();
  ctx.strokeStyle = rgba(colorKey, maxAlpha * (0.35 + 0.65 * p));
  ctx.lineWidth = 1.2;
  // Top-left & top-right minimalist registration marks
  ctx.beginPath();
  ctx.moveTo(pad, pad);
  ctx.lineTo(pad + len, pad);
  ctx.moveTo(W - pad, pad);
  ctx.lineTo(W - pad - len, pad);
  ctx.stroke();
  ctx.restore();
}
