// Topological stroke-level Hangul jamo morph engine
// Enables true stroke-by-stroke transformations:
//   ㅁ ↔ ㅂ ↔ ㅍ  (4-stroke exact bijection: walls extend, roof sinks/rises, pillars slide!)
//   ㄴ ↔ ㄷ ↔ ㅌ  (top and middle horizontal bars sprout directly from left stem)
//   ㄷ ↔ ㅁ        (right wall drops down to seal the enclosure)
//   ㄱ ↔ ㄷ        (vertical leg sweeps across while bottom bar unfurls)
//   ㅅ ↔ ㅈ ↔ ㅊ  (roof bar unfurls across apex; dewdrop crown blooms above)
//   ㅇ ↔ ㅎ        (ring descends as roof bar and dewdrop crown emerge above)
//   ㅗ ↔ ㅜ / ㅗ ↔ ㅏ / ㅏ ↔ ㅓ ↔ ㅕ (vowel stroke rotations and tick splits)
//   AND contextual Beol morphing (e.g., solo ㅂ → '밤' V1 ㅂ → '부' H0 ㅂ)

import { getConsonantStrokes, getVowelStrokes, mapStrokesToBox } from './jamo-strokes.js';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function easeInOutCubic(t) {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutQuint(t) {
  const x = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - x, 5);
}

// Collapse a curve stroke to a zero-length point at either its start, end, or midpoint
function collapseCurve(stroke, mode = 'start') {
  let anchor;
  if (mode === 'end') anchor = stroke.pts[3];
  else if (mode === 'mid') {
    anchor = [
      (stroke.pts[0][0] + stroke.pts[3][0]) * 0.5,
      (stroke.pts[0][1] + stroke.pts[3][1]) * 0.5,
    ];
  } else {
    anchor = stroke.pts[0];
  }
  return {
    ...stroke,
    pts: [anchor, anchor, anchor, anchor],
    weight: stroke.weight * 0.4,
    alpha: 0,
  };
}

function lerpCurveStroke(a, b, t) {
  const pts = a.pts.map((p, i) => [
    lerp(p[0], b.pts[i][0], t),
    lerp(p[1], b.pts[i][1], t),
  ]);
  const alphaA = a.alpha ?? 1;
  const alphaB = b.alpha ?? 1;
  return {
    id: b.id,
    kind: 'curve',
    role: t < 0.5 ? a.role : b.role,
    pts,
    weight: lerp(a.weight, b.weight, t),
    capStart: t < 0.5 ? a.capStart : b.capStart,
    capEnd: t < 0.5 ? a.capEnd : b.capEnd,
    drawOrder: b.drawOrder ?? 0,
    alpha: lerp(alphaA, alphaB, t),
  };
}

function lerpRingStroke(a, b, t) {
  return {
    id: b.id,
    kind: 'ring',
    role: 'ring',
    cx: lerp(a.cx, b.cx, t),
    cy: lerp(a.cy, b.cy, t),
    rx: lerp(a.rx, b.rx, t),
    ry: lerp(a.ry, b.ry, t),
    weight: lerp(a.weight, b.weight, t),
    drawOrder: b.drawOrder ?? 0,
    alpha: lerp(a.alpha ?? 1, b.alpha ?? 1, t),
  };
}

// Explicit semantic pairing tables so keystroke morphs look sculptural & physical
const PAIR_RULES = {
  'ㅁ->ㅂ': [
    ['leftV', 'leftV'],
    ['rightV', 'rightV'],
    ['topH', 'midH'],   // ㅁ's roof sinks into ㅂ's inner waist!
    ['botH', 'botH'],
  ],
  'ㅂ->ㅁ': [
    ['leftV', 'leftV'],
    ['rightV', 'rightV'],
    ['midH', 'topH'],   // ㅂ's inner waist rises to become ㅁ's roof while ears retract!
    ['botH', 'botH'],
  ],
  'ㅂ->ㅍ': [
    ['leftV', 'leftV'], // ㅂ's outer walls glide inward to become ㅍ's inner pillars!
    ['rightV', 'rightV'],
    ['midH', 'topH'],   // ㅂ's waist rises & widens into ㅍ's roof bar!
    ['botH', 'botH'],   // ㅂ's base widens into ㅍ's floor bar!
  ],
  'ㅍ->ㅂ': [
    ['leftV', 'leftV'],
    ['rightV', 'rightV'],
    ['topH', 'midH'],
    ['botH', 'botH'],
  ],
  'ㅁ->ㅍ': [
    ['leftV', 'leftV'],
    ['rightV', 'rightV'],
    ['topH', 'topH'],
    ['botH', 'botH'],
  ],
  'ㅍ->ㅁ': [
    ['leftV', 'leftV'],
    ['rightV', 'rightV'],
    ['topH', 'topH'],
    ['botH', 'botH'],
  ],
  'ㄴ->ㄷ': [
    ['leftV', 'leftV'],
    ['botH', 'botH'],
    [null, 'topH', 'start'], // top bar sprouts rightward out of top of leftV!
  ],
  'ㄷ->ㅌ': [
    ['topH', 'topH'],
    ['leftV', 'leftV'],
    ['botH', 'botH'],
    [null, 'midH', 'start'], // middle bar sprouts rightward from leftV!
  ],
  'ㄴ->ㅌ': [
    ['leftV', 'leftV'],
    ['botH', 'botH'],
    [null, 'topH', 'start'],
    [null, 'midH', 'start'],
  ],
  'ㄷ->ㅁ': [
    ['topH', 'topH'],
    ['leftV', 'leftV'],
    ['botH', 'botH'],
    [null, 'rightV', 'start'], // right wall drops down from top-right to close the box!
  ],
  'ㄱ->ㄷ': [
    ['topH', 'topH'],
    ['rightV', 'leftV'],     // right leg sweeps cleanly across to left vertical!
    [null, 'botH', 'start'], // bottom bar unfurls rightward!
  ],
  'ㄱ->ㅋ': [
    ['topH', 'topH'],
    ['rightV', 'rightV'],
    [null, 'midH', 'start'],
  ],
  'ㅅ->ㅈ': [
    ['leftLeg', 'leftLeg'],
    ['rightLeg', 'rightLeg'],
    [null, 'topH', 'mid'],   // roof bar unfurls outward from apex!
  ],
  'ㅈ->ㅊ': [
    ['topH', 'topH'],
    ['leftLeg', 'leftLeg'],
    ['rightLeg', 'rightLeg'],
    [null, 'crown', 'end'],  // dewdrop crown rises out above topH!
  ],
  'ㅅ->ㅊ': [
    ['leftLeg', 'leftLeg'],
    ['rightLeg', 'rightLeg'],
    [null, 'topH', 'mid'],
    [null, 'crown', 'end'],
  ],
  'ㅇ->ㅎ': [
    ['ring', 'ring'],
    [null, 'topH', 'mid'],
    [null, 'crown', 'end'],
  ],
  'ㅗ->ㅜ': [
    ['hStem', 'hStem'],
    ['tick1', 'tick1'],
  ],
  'ㅜ->ㅗ': [
    ['hStem', 'hStem'],
    ['tick1', 'tick1'],
  ],
  'ㅗ->ㅏ': [
    ['hStem', 'vStem'],  // horizontal bar pivots 90° into vertical stem!
    ['tick1', 'tick1'],  // upward tick pivots 90° into rightward tick!
  ],
  'ㅏ->ㅓ': [
    ['vStem', 'vStem'],
    ['tick1', 'tick1'],
  ],
  'ㅏ->ㅕ': [
    ['vStem', 'vStem'],
    ['tick1', 'tick1'],
    [null, 'tick2', 'end'],
  ],
};

function getRawJamoStrokes(ch, ctx = 'solo', box = null, weight = 1.0) {
  const isVowel = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'.includes(ch);
  const raw = isVowel ? getVowelStrokes(ch, ctx) : getConsonantStrokes(ch, ctx);
  if (!box) return raw.map((s) => ({ ...s, weight: s.weight * weight }));
  return mapStrokesToBox(raw, box, weight);
}

/**
 * Morphs topologically from jamo A (in boxA/ctxA) to jamo B (in boxB/ctxB) at progress t ∈ [0, 1].
 * Returns an interpolated Stroke[] ready for drawStrokes().
 */
export function morphJamo(specA, specB, rawT) {
  const t = easeInOutCubic(rawT);
  const strokesA = getRawJamoStrokes(specA.ch, specA.ctx ?? 'solo', specA.box ?? null, specA.weight ?? 1.0);
  const strokesB = getRawJamoStrokes(specB.ch, specB.ctx ?? 'solo', specB.box ?? null, specB.weight ?? 1.0);

  if (t <= 0.001) return strokesA;
  if (t >= 0.999) return strokesB;

  const mapA = new Map(strokesA.map((s) => [s.id, s]));
  const mapB = new Map(strokesB.map((s) => [s.id, s]));

  const key = `${specA.ch}->${specB.ch}`;
  const rules = PAIR_RULES[key];
  const out = [];

  if (rules) {
    for (const [idA, idB, collapseMode] of rules) {
      const sA = idA ? mapA.get(idA) : null;
      const sB = idB ? mapB.get(idB) : null;

      if (sA && sB) {
        if (sA.kind === 'ring' && sB.kind === 'ring') {
          out.push(lerpRingStroke(sA, sB, t));
        } else if (sA.kind === 'curve' && sB.kind === 'curve') {
          out.push(lerpCurveStroke(sA, sB, t));
        }
      } else if (!sA && sB && sB.kind === 'curve') {
        // Sprout new stroke cleanly from collapseMode anchor!
        const collapsed = collapseCurve(sB, collapseMode || 'start');
        const growT = Math.max(0, Math.min(1, (t - 0.15) / 0.85));
        if (growT > 0.01) {
          const interp = lerpCurveStroke(collapsed, sB, easeOutQuint(growT));
          interp.alpha = Math.min(1, growT * 1.8);
          out.push(interp);
        }
      } else if (sA && !sB && sA.kind === 'curve') {
        // Retract disappearing stroke into its anchor
        const collapsed = collapseCurve(sA, collapseMode || 'start');
        const shrinkT = Math.max(0, Math.min(1, t / 0.85));
        if (shrinkT < 0.99) {
          const interp = lerpCurveStroke(sA, collapsed, shrinkT);
          interp.alpha = Math.max(0, 1 - shrinkT * 1.4);
          out.push(interp);
        }
      }
    }
    return out;
  }

  // Fallback: match by identical stroke ID (works great for contextual morphing like '밤' ㅂ -> '부' ㅂ!)
  const usedB = new Set();
  for (const sA of strokesA) {
    const sB = mapB.get(sA.id);
    if (sB && sA.kind === sB.kind) {
      usedB.add(sB.id);
      if (sA.kind === 'ring') out.push(lerpRingStroke(sA, sB, t));
      else out.push(lerpCurveStroke(sA, sB, t));
    } else if (sA.kind === 'curve') {
      const c = collapseCurve(sA, 'mid');
      const interp = lerpCurveStroke(sA, c, t);
      interp.alpha = Math.max(0, 1 - t * 1.6);
      out.push(interp);
    } else if (sA.kind === 'ring') {
      out.push({ ...sA, alpha: Math.max(0, 1 - t * 1.6) });
    }
  }
  for (const sB of strokesB) {
    if (usedB.has(sB.id)) continue;
    if (sB.kind === 'curve') {
      const c = collapseCurve(sB, 'mid');
      const interp = lerpCurveStroke(c, sB, t);
      interp.alpha = Math.min(1, Math.max(0, (t - 0.2) * 1.6));
      out.push(interp);
    } else if (sB.kind === 'ring') {
      out.push({ ...sB, alpha: Math.min(1, Math.max(0, (t - 0.2) * 1.6)) });
    }
  }
  return out;
}

/**
 * Convenience for multi-stage morph chains, e.g.:
 *   morphChain([{ ch: 'ㅁ' }, { ch: 'ㅂ' }, { ch: 'ㅍ' }, { ch: 'ㅂ' }], progress0to1)
 */
export function morphChain(stages, u) {
  const clamped = Math.max(0, Math.min(1, u));
  const segCount = stages.length - 1;
  const scaled = clamped * segCount;
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const localT = scaled - idx;
  return morphJamo(stages[idx], stages[idx + 1], localT);
}
