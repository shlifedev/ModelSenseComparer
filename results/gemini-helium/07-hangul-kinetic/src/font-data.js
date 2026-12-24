/*
 * 밤낱체 (Bamnatche) — Direct stroke data & 6-class contextual Hangul layout tables.
 * Zero system fonts, zero web fonts. All coordinates are normalized [0, 1] x [0, 1]
 * within each jamo's assigned box.
 *
 * Stroke schema:
 *   { k: 'B', p: [x0,y0, cx1,cy1, cx2,cy2, x1,y1], w: [w0,wm,w1], t: 'H'|'V'|'D', c0, c1 }
 *   { k: 'O', cx, cy, rx, ry, w, ang }   // calligraphic variable-width closed oval
 *
 * Cap styles (c0 / c1):
 *   'burl'  — subtle horizontal entry nib catch (부리)
 *   'beak'  — quiet upward-cut horizontal finish (맺음)
 *   'nib'   — angled top-left vertical entry shoulder
 *   'foot'  — gently tapered rounded vertical foot
 *   'taper' — fine calligraphic brush sweep end
 *   'flat'  — crisp clean joint cut
 *   'round' — soft rounded terminal
 */

export const CHOSEONG = [
  'ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'
];

export const JUNGSEONG = [
  'ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅘ','ㅙ','ㅚ','ㅛ','ㅜ','ㅝ','ㅞ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ'
];

export const JONGSEONG = [
  '','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'
];

// Double Jongseong decomposition into base consonant indices (matching CHOSEONG names)
export const DOUBLE_T_MAP = {
  3:  ['ㄱ','ㅅ'], // ㄳ
  5:  ['ㄴ','ㅈ'], // ㄵ
  6:  ['ㄴ','ㅎ'], // ㄶ
  9:  ['ㄹ','ㄱ'], // ㄺ
  10: ['ㄹ','ㅁ'], // ㄻ
  11: ['ㄹ','ㅂ'], // ㄼ
  12: ['ㄹ','ㅅ'], // ㄽ
  13: ['ㄹ','ㅌ'], // ㄾ
  14: ['ㄹ','ㅍ'], // ㄿ
  15: ['ㄹ','ㅎ'], // ㅀ
  18: ['ㅂ','ㅅ'], // ㅄ
};

// Compound Jungseong decomposition into horizontal + vertical components
export const MIX_V_MAP = {
  9:  { h: 'ㅗ', v: 'ㅏ', wideV: false }, // ㅘ
  10: { h: 'ㅗ', v: 'ㅐ', wideV: true  }, // ㅙ
  11: { h: 'ㅗ', v: 'ㅣ', wideV: false }, // ㅚ
  14: { h: 'ㅜ', v: 'ㅓ', wideV: false }, // ㅝ
  15: { h: 'ㅜ', v: 'ㅔ', wideV: true  }, // ㅞ
  16: { h: 'ㅜ', v: 'ㅣ', wideV: false }, // ㅟ
  19: { h: 'ㅡ', v: 'ㅣ', wideV: false }, // ㅢ
};

export const V_VERT = new Set([0, 1, 2, 3, 4, 5, 6, 7, 20]);
export const V_HORIZ = new Set([8, 12, 13, 17, 18]);
export const V_MIX = new Set([9, 10, 11, 14, 15, 16, 19]);
export const V_WIDE_VERT = new Set([1, 3, 5, 7]); // ㅐ ㅒ ㅔ ㅖ

export const DOUBLE_L_MAP = {
  'ㄲ': 'ㄱ',
  'ㄸ': 'ㄷ',
  'ㅃ': 'ㅂ',
  'ㅆ': 'ㅅ',
  'ㅉ': 'ㅈ',
};

// Stroke builders
function B(x0, y0, cx1, cy1, cx2, cy2, x1, y1, w, t, c0, c1) {
  return { k: 'B', p: [x0, y0, cx1, cy1, cx2, cy2, x1, y1], w, t, c0, c1 };
}

function H(x0, y0, x1, y1 = y0, w = [0.95, 0.90, 0.98], c0 = 'burl', c1 = 'beak') {
  const dx = x1 - x0;
  const dy = y1 - y0;
  // Tiny subtle optical arch (-0.008) gives warmth without losing architectural window-frame clarity
  return B(x0, y0, x0 + dx * 0.33, y0 + dy * 0.33 - 0.006, x0 + dx * 0.67, y0 + dy * 0.67 - 0.006, x1, y1, w, 'H', c0, c1);
}

function V(x0, y0, x1, y1, w = [1.06, 0.96, 1.00], c0 = 'nib', c1 = 'foot') {
  const dx = x1 - x0;
  const dy = y1 - y0;
  return B(x0, y0, x0 + dx * 0.33, y0 + dy * 0.33, x0 + dx * 0.67, y0 + dy * 0.67, x1, y1, w, 'V', c0, c1);
}

function D(x0, y0, cx1, cy1, cx2, cy2, x1, y1, w = [1.0, 0.88, 0.38], c0 = 'nib', c1 = 'taper') {
  return B(x0, y0, cx1, cy1, cx2, cy2, x1, y1, w, 'D', c0, c1);
}

function O(cx, cy, rx, ry, w = 0.88, ang = -0.35) {
  return { k: 'O', cx, cy, rx, ry, w, ang };
}

/*
 * Role keys for contextual anatomical adjustments:
 *   'L_VERT'   — choseong beside a vertical vowel (narrower, taller — e.g. '밤'의 ㅂ, '가'의 ㄱ)
 *   'L_HORIZ'  — choseong above a horizontal vowel (wider, flatter — e.g. '부'의 ㅂ, '고'의 ㄱ)
 *   'L_MIX'    — choseong tucked upper-left of compound vowel (compact balanced — e.g. '봐', '되')
 *   'T_SINGLE' — single batchim (wide, grounded — e.g. '밤'의 ㅁ, '집'의 ㅂ)
 *   'T_DOUBLE' — half of double batchim (tight, crisp — e.g. '뷁'의 ㄹ·ㄱ)
 *   'SOLO'     — standalone jamo (specimen / falling lone jamo)
 */
export function getConsonantStrokes(ch, role = 'SOLO') {
  const isVert = role === 'L_VERT';
  const isHoriz = role === 'L_HORIZ';
  const isMix = role === 'L_MIX';
  const isT = role === 'T_SINGLE' || role === 'T_DOUBLE';
  const isT2 = role === 'T_DOUBLE';

  switch (ch) {
    case 'ㄱ': {
      if (isVert) {
        // Tall sweeping leg beside vertical vowel
        return [
          H(0.08, 0.14, 0.86, 0.13, [0.98, 0.94, 1.06], 'burl', 'flat'),
          B(0.84, 0.11, 0.83, 0.44, 0.78, 0.74, 0.62, 0.96, [1.06, 0.98, 0.62], 'V', 'nib', 'taper'),
        ];
      }
      if (isHoriz || isMix) {
        // Architectural roofed ㄱ with shorter crisp drop above horizontal vowel
        return [
          H(0.08, 0.18, 0.87, 0.16, [0.96, 0.92, 1.04], 'burl', 'flat'),
          B(0.85, 0.14, 0.85, 0.44, 0.83, 0.69, 0.76, 0.91, [1.06, 0.96, 0.72], 'V', 'nib', 'foot'),
        ];
      }
      if (isT) {
        return [
          H(0.10, 0.19, 0.86, 0.18, [0.96, 0.92, 1.04], 'burl', 'flat'),
          B(0.84, 0.16, 0.84, 0.48, 0.82, 0.72, 0.78, 0.92, [1.04, 0.94, 0.82], 'V', 'nib', 'foot'),
        ];
      }
      return [
        H(0.12, 0.18, 0.84, 0.16, [0.98, 0.92, 1.06], 'burl', 'flat'),
        B(0.82, 0.14, 0.82, 0.46, 0.77, 0.73, 0.68, 0.91, [1.08, 0.98, 0.64], 'V', 'nib', 'taper'),
      ];
    }

    case 'ㄴ': {
      const topY = isT ? 0.12 : (isHoriz ? 0.14 : 0.10);
      const botY = isT ? 0.86 : 0.88;
      const xL = isVert ? 0.17 : 0.15;
      const xR = isVert ? 0.91 : 0.89;
      return [
        V(xL, topY, xL + 0.01, botY, [1.08, 0.98, 1.00], 'nib', 'flat'),
        H(xL - 0.01, botY - 0.01, xR, botY - 0.02, [0.96, 0.92, 1.02], 'flat', 'beak'),
      ];
    }

    case 'ㄷ': {
      // Ordered [leftV, topH, botH] for kinship with ㄴ/ㅌ
      const topY = isT ? 0.15 : 0.14;
      const botY = isT ? 0.85 : 0.86;
      const xL = 0.16;
      const xR = 0.88;
      return [
        V(xL, topY - 0.01, xL, botY + 0.01, [1.05, 0.96, 0.98], 'nib', 'flat'),
        H(xL - 0.02, topY, xR - 0.01, topY, [0.96, 0.92, 1.02], 'burl', 'beak'),
        H(xL - 0.01, botY, xR + 0.01, botY - 0.01, [0.96, 0.92, 1.02], 'flat', 'beak'),
      ];
    }

    case 'ㄹ': {
      const xL = isT2 ? 0.11 : 0.13;
      const xR = isT2 ? 0.89 : 0.87;
      const yT = isT ? 0.12 : 0.11;
      const yM = isT ? 0.49 : 0.48;
      const yB = isT ? 0.88 : 0.88;
      return [
        H(xL, yT, xR, yT, [0.92, 0.88, 1.00], 'burl', 'flat'),
        V(xR - 0.01, yT - 0.01, xR - 0.01, yM + 0.01, [1.00, 0.92, 0.94], 'nib', 'flat'),
        H(xL - 0.01, yM, xR + 0.01, yM, [0.90, 0.86, 0.96], 'flat', 'flat'),
        V(xL + 0.01, yM - 0.01, xL + 0.01, yB + 0.01, [1.00, 0.92, 0.94], 'flat', 'flat'),
        H(xL - 0.01, yB, xR + 0.02, yB - 0.01, [0.92, 0.88, 1.00], 'flat', 'beak'),
      ];
    }

    case 'ㅁ': {
      // Ordered EXACTLY [leftV, mid/topH, rightV, botH] so ㅁ -> ㅂ -> ㅍ morphs seamlessly!
      const xL = isVert ? 0.14 : (isHoriz ? 0.21 : (isT && !isT2 ? 0.20 : 0.14));
      const xR = isVert ? 0.86 : (isHoriz ? 0.79 : (isT && !isT2 ? 0.80 : 0.86));
      const yT = isVert ? 0.15 : (isT ? 0.16 : 0.17);
      const yB = isVert ? 0.85 : (isT ? 0.86 : 0.84);
      // Slight inward taper of vertical walls gives refined woodblock/window-frame poise
      return [
        V(xL, yT, xL + 0.008, yB + 0.012, [1.04, 0.96, 1.00], 'nib', 'flat'),
        H(xL - 0.02, yT, xR + 0.02, yT, [0.92, 0.88, 0.94], 'burl', 'flat'),
        V(xR, yT, xR - 0.008, yB + 0.012, [1.04, 0.96, 1.00], 'nib', 'flat'),
        H(xL - 0.025, yB, xR + 0.025, yB, [0.92, 0.88, 0.94], 'flat', 'flat'),
      ];
    }

    case 'ㅂ': {
      // Explicitly DISTINCT silhouettes between '밤' (L_VERT), '부' (L_HORIZ), and batchim (T)!
      if (isVert) {
        // Tall, narrow, upright '밤' ㅂ — crossbar sits lower (0.56) creating crisp upper horns
        return [
          V(0.14, 0.07, 0.155, 0.885, [1.06, 0.96, 1.00], 'nib', 'flat'),
          H(0.14, 0.56, 0.86, 0.56, [0.88, 0.84, 0.88], 'flat', 'flat'),
          V(0.86, 0.07, 0.845, 0.885, [1.06, 0.96, 1.00], 'nib', 'flat'),
          H(0.125, 0.875, 0.875, 0.875, [0.92, 0.88, 0.92], 'flat', 'flat'),
        ];
      }
      if (isHoriz) {
        // Broad, relaxed, architectural '부' ㅂ — crossbar sits higher (0.48) with gently flared shoulders
        return [
          V(0.11, 0.10, 0.155, 0.885, [1.04, 0.94, 0.98], 'nib', 'flat'),
          H(0.13, 0.48, 0.87, 0.48, [0.88, 0.84, 0.88], 'flat', 'flat'),
          V(0.89, 0.10, 0.845, 0.885, [1.04, 0.94, 0.98], 'nib', 'flat'),
          H(0.125, 0.875, 0.875, 0.875, [0.92, 0.88, 0.92], 'flat', 'flat'),
        ];
      }
      if (isMix) {
        return [
          V(0.12, 0.08, 0.155, 0.89, [1.04, 0.94, 0.98], 'nib', 'flat'),
          H(0.13, 0.51, 0.87, 0.51, [0.86, 0.82, 0.86], 'flat', 'flat'),
          V(0.88, 0.08, 0.845, 0.89, [1.04, 0.94, 0.98], 'nib', 'flat'),
          H(0.125, 0.88, 0.875, 0.88, [0.90, 0.86, 0.90], 'flat', 'flat'),
        ];
      }
      if (isT) {
        // Squat grounded batchim ㅂ (e.g. '집', '갑', '없')
        return [
          V(0.14, 0.08, 0.165, 0.875, [1.02, 0.92, 0.96], 'nib', 'flat'),
          H(0.15, 0.46, 0.85, 0.46, [0.86, 0.82, 0.86], 'flat', 'flat'),
          V(0.86, 0.08, 0.835, 0.875, [1.02, 0.92, 0.96], 'nib', 'flat'),
          H(0.135, 0.865, 0.865, 0.865, [0.90, 0.86, 0.90], 'flat', 'flat'),
        ];
      }
      // SOLO specimen / falling hero ㅂ
      return [
        V(0.16, 0.09, 0.185, 0.875, [1.04, 0.95, 0.98], 'nib', 'flat'),
        H(0.17, 0.50, 0.83, 0.50, [0.88, 0.84, 0.88], 'flat', 'flat'),
        V(0.84, 0.09, 0.815, 0.875, [1.04, 0.95, 0.98], 'nib', 'flat'),
        H(0.155, 0.865, 0.845, 0.865, [0.92, 0.88, 0.92], 'flat', 'flat'),
      ];
    }

    case 'ㅅ': {
      const topX = 0.50;
      const topY = isT ? 0.10 : 0.09;
      if (isHoriz || isMix) {
        // Wide graceful tent over horizontal vowel
        return [
          D(topX, topY, 0.47, 0.42, 0.34, 0.72, 0.07, 0.92, [1.08, 0.92, 0.34], 'nib', 'taper'),
          D(topX + 0.01, 0.36, 0.60, 0.58, 0.74, 0.77, 0.93, 0.91, [0.94, 0.86, 0.36], 'flat', 'taper'),
        ];
      }
      if (isVert) {
        return [
          D(topX + 0.02, topY, 0.49, 0.44, 0.35, 0.75, 0.08, 0.95, [1.08, 0.92, 0.34], 'nib', 'taper'),
          D(topX + 0.02, 0.36, 0.62, 0.58, 0.76, 0.78, 0.93, 0.94, [0.94, 0.86, 0.36], 'flat', 'taper'),
        ];
      }
      return [
        D(topX, topY, 0.46, 0.42, 0.34, 0.72, 0.10, 0.92, [1.08, 0.92, 0.34], 'nib', 'taper'),
        D(topX + 0.01, 0.38, 0.60, 0.58, 0.73, 0.75, 0.90, 0.90, [0.94, 0.86, 0.36], 'flat', 'taper'),
      ];
    }

    case 'ㅇ': {
      // Calligraphic subtly elongated oval with quiet dignity (aspect kept clean inside boxes)
      const rx = isHoriz ? 0.33 : (isT && !isT2 ? 0.28 : 0.37);
      const ry = isT && !isT2 ? 0.41 : 0.38;
      return [O(0.50, 0.50, rx, ry, 0.94, -0.35)];
    }

    case 'ㅈ': {
      const topY = isT ? 0.16 : 0.14;
      const xL = isHoriz ? 0.13 : 0.11;
      const xR = isHoriz ? 0.87 : 0.89;
      return [
        H(xL, topY, xR, topY, [0.96, 0.90, 1.04], 'burl', 'beak'),
        D(0.51, topY + 0.01, 0.48, 0.45, 0.34, 0.74, 0.08, 0.93, [1.06, 0.92, 0.34], 'flat', 'taper'),
        D(0.51, 0.43, 0.62, 0.63, 0.76, 0.79, 0.92, 0.92, [0.94, 0.86, 0.36], 'flat', 'taper'),
      ];
    }

    case 'ㅊ': {
      const capY = isT ? 0.08 : 0.07;
      const barY = isT ? 0.28 : 0.27;
      const xL = isHoriz ? 0.14 : 0.11;
      const xR = isHoriz ? 0.86 : 0.89;
      return [
        // Quiet angled-top roof dot-stroke (꼭지)
        D(0.45, capY, 0.49, capY + 0.03, 0.54, capY + 0.07, 0.57, capY + 0.11, [0.95, 0.88, 0.72], 'nib', 'round'),
        H(xL, barY, xR, barY, [0.94, 0.88, 1.02], 'burl', 'beak'),
        D(0.51, barY + 0.01, 0.48, 0.54, 0.34, 0.77, 0.08, 0.94, [1.06, 0.90, 0.34], 'flat', 'taper'),
        D(0.51, 0.50, 0.62, 0.68, 0.76, 0.82, 0.92, 0.93, [0.94, 0.86, 0.36], 'flat', 'taper'),
      ];
    }

    case 'ㅋ': {
      const legEnd = isVert ? 0.95 : 0.91;
      return [
        H(0.09, 0.15, 0.86, 0.14, [0.96, 0.92, 1.04], 'burl', 'flat'),
        B(0.84, 0.12, 0.83, 0.43, 0.79, 0.70, isVert ? 0.66 : 0.76, legEnd, [1.06, 0.96, 0.66], 'V', 'nib', 'taper'),
        H(0.14, 0.49, 0.81, 0.48, [0.90, 0.84, 0.92], 'burl', 'flat'),
      ];
    }

    case 'ㅌ': {
      const topY = isT ? 0.13 : 0.12;
      const midY = isT ? 0.49 : 0.48;
      const botY = isT ? 0.87 : 0.87;
      const xL = 0.15;
      const xR = 0.89;
      return [
        V(xL, topY - 0.01, xL, botY + 0.01, [1.04, 0.95, 0.98], 'nib', 'flat'),
        H(xL - 0.02, topY, xR - 0.01, topY, [0.94, 0.88, 1.00], 'burl', 'beak'),
        H(xL - 0.01, midY, xR - 0.04, midY, [0.88, 0.82, 0.92], 'flat', 'beak'),
        H(xL - 0.01, botY, xR + 0.02, botY - 0.01, [0.94, 0.88, 1.02], 'flat', 'beak'),
      ];
    }

    case 'ㅍ': {
      // Ordered EXACTLY [leftV, topH, rightV, botH] matching ㅁ & ㅂ for seamless ㅁ -> ㅂ -> ㅍ morph!
      const xL = isVert ? 0.28 : 0.30;
      const xR = isVert ? 0.72 : 0.70;
      const yT = isT ? 0.14 : 0.14;
      const yB = isT ? 0.86 : 0.86;
      return [
        V(xL, yT + 0.01, xL + 0.02, yB - 0.01, [1.02, 0.92, 0.96], 'flat', 'flat'),
        H(0.08, yT, 0.92, yT, [0.96, 0.90, 1.04], 'burl', 'beak'),
        V(xR, yT + 0.01, xR - 0.02, yB - 0.01, [1.02, 0.92, 0.96], 'flat', 'flat'),
        H(0.09, yB, 0.91, yB, [0.96, 0.90, 1.04], 'burl', 'beak'),
      ];
    }

    case 'ㅎ': {
      const rx = isHoriz ? 0.28 : (isT && !isT2 ? 0.24 : 0.30);
      const ry = isT ? 0.26 : 0.26;
      const oY = isT ? 0.67 : 0.66;
      const barY = isT ? 0.29 : 0.28;
      const dotY = isT ? 0.07 : 0.06;
      return [
        D(0.45, dotY, 0.49, dotY + 0.03, 0.54, dotY + 0.07, 0.57, dotY + 0.10, [0.92, 0.86, 0.72], 'nib', 'round'),
        H(0.11, barY, 0.89, barY, [0.94, 0.88, 1.02], 'burl', 'beak'),
        O(0.50, oY, rx, ry, 0.90, -0.35),
      ];
    }

    default: {
      // Double consonants: ㄲ ㄸ ㅃ ㅆ ㅉ
      const base = DOUBLE_L_MAP[ch];
      if (!base) return [];
      const raw = getConsonantStrokes(base, role);
      const scaleW = ch === 'ㅃ' ? 0.68 : 0.74;
      const gap = ch === 'ㅃ' ? 0.02 : 0.03;
      const left = transformStrokes(raw, 0.01, 0, 0.49 - gap * 0.5, 1, scaleW);
      const right = transformStrokes(raw, 0.51 + gap * 0.5, 0, 0.49 - gap * 0.5, 1, scaleW);
      return [...left, ...right];
    }
  }
}

export function getVowelStrokes(vChar, subRole = 'FULL') {
  // subRole: 'FULL' | 'H_PART' (under L inside mix vowel) | 'V_PART' (right of L inside mix vowel)
  const isPart = subRole !== 'FULL';

  switch (vChar) {
    case 'ㅏ':
      return [
        V(0.32, 0.04, 0.32, 0.96, [1.08, 0.96, 0.92], 'nib', 'foot'),
        H(0.31, 0.47, 0.90, 0.47, [0.92, 0.88, 1.00], 'flat', 'beak'),
      ];
    case 'ㅐ':
      return [
        V(0.24, 0.06, 0.24, 0.94, [0.98, 0.88, 0.86], 'nib', 'foot'),
        H(0.23, 0.47, 0.73, 0.47, [0.84, 0.80, 0.84], 'flat', 'flat'),
        V(0.74, 0.04, 0.74, 0.96, [1.02, 0.92, 0.88], 'nib', 'foot'),
      ];
    case 'ㅑ':
      return [
        V(0.32, 0.04, 0.32, 0.96, [1.08, 0.96, 0.92], 'nib', 'foot'),
        H(0.31, 0.35, 0.89, 0.35, [0.90, 0.86, 0.98], 'flat', 'beak'),
        H(0.31, 0.59, 0.89, 0.59, [0.90, 0.86, 0.98], 'flat', 'beak'),
      ];
    case 'ㅒ':
      return [
        V(0.24, 0.06, 0.24, 0.94, [0.98, 0.88, 0.86], 'nib', 'foot'),
        H(0.23, 0.35, 0.73, 0.35, [0.82, 0.78, 0.82], 'flat', 'flat'),
        H(0.23, 0.59, 0.73, 0.59, [0.82, 0.78, 0.82], 'flat', 'flat'),
        V(0.74, 0.04, 0.74, 0.96, [1.02, 0.92, 0.88], 'nib', 'foot'),
      ];
    case 'ㅓ':
      return [
        H(0.06, 0.47, 0.67, 0.47, [0.94, 0.88, 0.96], 'burl', 'flat'),
        V(0.68, 0.04, 0.68, 0.96, [1.08, 0.96, 0.92], 'nib', 'foot'),
      ];
    case 'ㅔ':
      return [
        H(0.04, 0.47, 0.36, 0.47, [0.88, 0.82, 0.86], 'burl', 'flat'),
        V(0.38, 0.06, 0.38, 0.94, [0.96, 0.86, 0.84], 'nib', 'foot'),
        V(0.79, 0.04, 0.79, 0.96, [1.02, 0.92, 0.88], 'nib', 'foot'),
      ];
    case 'ㅕ':
      return [
        H(0.06, 0.35, 0.67, 0.35, [0.92, 0.86, 0.94], 'burl', 'flat'),
        H(0.06, 0.59, 0.67, 0.59, [0.92, 0.86, 0.94], 'burl', 'flat'),
        V(0.68, 0.04, 0.68, 0.96, [1.08, 0.96, 0.92], 'nib', 'foot'),
      ];
    case 'ㅖ':
      return [
        H(0.04, 0.35, 0.36, 0.35, [0.86, 0.80, 0.84], 'burl', 'flat'),
        H(0.04, 0.59, 0.36, 0.59, [0.86, 0.80, 0.84], 'burl', 'flat'),
        V(0.38, 0.06, 0.38, 0.94, [0.96, 0.86, 0.84], 'nib', 'foot'),
        V(0.79, 0.04, 0.79, 0.96, [1.02, 0.92, 0.88], 'nib', 'foot'),
      ];
    case 'ㅗ':
      return [
        V(isPart ? 0.49 : 0.50, 0.10, isPart ? 0.49 : 0.50, 0.69, [1.04, 0.94, 0.96], 'nib', 'flat'),
        H(0.04, 0.70, 0.96, 0.70, [0.96, 0.92, 1.02], 'burl', 'beak'),
      ];
    case 'ㅛ':
      return [
        V(0.34, 0.10, 0.34, 0.69, [1.02, 0.92, 0.94], 'nib', 'flat'),
        V(0.66, 0.10, 0.66, 0.69, [1.02, 0.92, 0.94], 'nib', 'flat'),
        H(0.04, 0.70, 0.96, 0.70, [0.96, 0.92, 1.02], 'burl', 'beak'),
      ];
    case 'ㅜ':
      return [
        H(0.04, 0.28, 0.96, 0.28, [0.96, 0.92, 1.02], 'burl', 'beak'),
        V(isPart ? 0.49 : 0.50, 0.27, isPart ? 0.49 : 0.50, 0.91, [1.04, 0.94, 0.92], 'flat', 'foot'),
      ];
    case 'ㅠ':
      return [
        H(0.04, 0.28, 0.96, 0.28, [0.96, 0.92, 1.02], 'burl', 'beak'),
        V(0.34, 0.27, 0.34, 0.91, [1.02, 0.92, 0.90], 'flat', 'foot'),
        V(0.66, 0.27, 0.66, 0.91, [1.02, 0.92, 0.90], 'flat', 'foot'),
      ];
    case 'ㅡ':
      return [
        H(0.04, 0.50, 0.96, 0.50, [0.98, 0.94, 1.04], 'burl', 'beak'),
      ];
    case 'ㅣ':
      return [
        V(0.50, 0.04, 0.50, 0.96, [1.08, 0.96, 0.92], 'nib', 'foot'),
      ];
    default:
      return [];
  }
}

export function transformStrokes(strokes, ox, oy, sx, sy, wScale = 1.0) {
  return strokes.map((st) => {
    if (st.k === 'B') {
      const p = st.p;
      return {
        k: 'B',
        p: [
          ox + p[0] * sx, oy + p[1] * sy,
          ox + p[2] * sx, oy + p[3] * sy,
          ox + p[4] * sx, oy + p[5] * sy,
          ox + p[6] * sx, oy + p[7] * sy,
        ],
        w: [st.w[0] * wScale, st.w[1] * wScale, st.w[2] * wScale],
        t: st.t,
        c0: st.c0,
        c1: st.c1,
      };
    }
    return {
      k: 'O',
      cx: ox + st.cx * sx,
      cy: oy + st.cy * sy,
      rx: st.rx * sx,
      ry: st.ry * sy,
      w: st.w * wScale,
      ang: st.ang,
    };
  });
}

// Compute 6-class (+ compound/double refinements) normalized boxes inside [0,1]x[0,1]
// Returns { cls, L, Vh?, Vv?, V?, T?, T2? } each as { x, y, w, h, ws } where ws = optical stroke scale
export function getSyllableLayout(L, V, T) {
  const hasT = T !== 0;
  const isDoubleT = hasT && Boolean(DOUBLE_T_MAP[T]);
  const lCh = CHOSEONG[L];
  const isDoubleL = Boolean(DOUBLE_L_MAP[lCh]);
  const lDense = isDoubleL || lCh === 'ㄹ' || lCh === 'ㅍ' || lCh === 'ㅎ' || lCh === 'ㅊ';

  if (V_VERT.has(V)) {
    const wideV = V_WIDE_VERT.has(V);
    const isI = V === 20;
    if (!hasT) {
      // Class 1: L + Vertical V (no batchim)
      const lb = wideV
        ? { x: 0.06, y: 0.14, w: 0.37, h: 0.69, ws: lDense ? 0.80 : 0.88, role: 'L_VERT' }
        : isI
          ? { x: 0.11, y: 0.13, w: 0.45, h: 0.71, ws: lDense ? 0.86 : 0.94, role: 'L_VERT' }
          : { x: 0.08, y: 0.13, w: 0.41, h: 0.71, ws: lDense ? 0.84 : 0.92, role: 'L_VERT' };
      const vb = wideV
        ? { x: 0.49, y: 0.08, w: 0.44, h: 0.84, ws: 0.85 }
        : isI
          ? { x: 0.61, y: 0.08, w: 0.24, h: 0.84, ws: 0.96 }
          : { x: 0.55, y: 0.08, w: 0.35, h: 0.84, ws: 0.94 };
      return { cls: 1, L: lb, V: vb };
    }
    // Class 2: L + Vertical V + T (e.g. '밤', '낱', '린', '말', '침', '있')
    const lb = wideV
      ? { x: 0.06, y: 0.08, w: 0.37, h: 0.44, ws: lDense ? 0.74 : 0.82, role: 'L_VERT' }
      : isI
        ? { x: 0.11, y: 0.07, w: 0.44, h: 0.45, ws: lDense ? 0.80 : 0.88, role: 'L_VERT' }
        : { x: 0.08, y: 0.07, w: 0.40, h: 0.45, ws: lDense ? 0.78 : 0.86, role: 'L_VERT' };
    const vb = wideV
      ? { x: 0.49, y: 0.05, w: 0.44, h: 0.50, ws: 0.80 }
      : isI
        ? { x: 0.61, y: 0.05, w: 0.24, h: 0.51, ws: 0.90 }
        : { x: 0.54, y: 0.05, w: 0.36, h: 0.51, ws: 0.88 };
    const tBox = isDoubleT
      ? { x: 0.09, y: 0.62, w: 0.82, h: 0.32, ws: 0.72, role: 'T_DOUBLE' }
      : { x: 0.15, y: 0.62, w: 0.70, h: 0.32, ws: 0.86, role: 'T_SINGLE' };
    return { cls: 2, L: lb, V: vb, T: tBox };
  }

  if (V_HORIZ.has(V)) {
    const isEu = V === 18;
    const isOh = V === 8 || V === 12;
    if (!hasT) {
      // Class 3: L + Horizontal V (no batchim — e.g. '부', '고', '로', '르', '보')
      // Notice '부' ㅂ gets wide relaxed box (w=0.66, h=0.41) vs '밤' ㅂ (w=0.40, h=0.45)!
      const lb = isEu
        ? { x: 0.17, y: 0.15, w: 0.66, h: 0.44, ws: lDense ? 0.86 : 0.95, role: 'L_HORIZ' }
        : { x: 0.17, y: 0.10, w: 0.66, h: 0.42, ws: lDense ? 0.86 : 0.94, role: 'L_HORIZ' };
      const vb = isEu
        ? { x: 0.08, y: 0.66, w: 0.84, h: 0.16, ws: 0.96 }
        : isOh
          ? { x: 0.08, y: 0.58, w: 0.84, h: 0.30, ws: 0.94 }
          : { x: 0.08, y: 0.59, w: 0.84, h: 0.31, ws: 0.94 };
      return { cls: 3, L: lb, V: vb };
    }
    // Class 4: L + Horizontal V + T (e.g. '은', '붕', '틀', '흩', '들', '읊')
    const lb = { x: 0.21, y: 0.05, w: 0.58, h: 0.33, ws: lDense ? 0.72 : 0.80, role: 'L_HORIZ' };
    const vb = isEu
      ? { x: 0.09, y: 0.46, w: 0.82, h: 0.12, ws: 0.84 }
      : { x: 0.09, y: 0.42, w: 0.82, h: 0.20, ws: 0.80 };
    const tBox = isDoubleT
      ? { x: 0.09, y: 0.67, w: 0.82, h: 0.28, ws: 0.67, role: 'T_DOUBLE' }
      : { x: 0.18, y: 0.67, w: 0.64, h: 0.28, ws: 0.80, role: 'T_SINGLE' };
    return { cls: 4, L: lb, V: vb, T: tBox };
  }

  // Compound/Mixed vowels: ㅘ ㅙ ㅚ ㅝ ㅞ ㅟ ㅢ
  const mix = MIX_V_MAP[V];
  const isWideV = mix.wideV;
  const isEuI = V === 19; // ㅢ

  if (!hasT) {
    // Class 5: L + Mix V (no batchim — e.g. '되', '희', '봐', '웨', '위')
    const lb = isWideV
      ? { x: 0.07, y: 0.09, w: 0.40, h: 0.41, ws: lDense ? 0.70 : 0.78, role: 'L_MIX' }
      : { x: 0.10, y: 0.09, w: 0.46, h: 0.42, ws: lDense ? 0.76 : 0.84, role: 'L_MIX' };
    const vH = isWideV
      ? { x: 0.05, y: 0.56, w: 0.50, h: 0.29, ws: 0.76 }
      : isEuI
        ? { x: 0.07, y: 0.61, w: 0.54, h: 0.18, ws: 0.82 }
        : { x: 0.06, y: 0.56, w: 0.55, h: 0.30, ws: 0.80 };
    const vV = isWideV
      ? { x: 0.56, y: 0.06, w: 0.38, h: 0.87, ws: 0.74 }
      : mix.v === 'ㅣ'
        ? { x: 0.66, y: 0.06, w: 0.22, h: 0.87, ws: 0.88 }
        : { x: 0.62, y: 0.06, w: 0.31, h: 0.87, ws: 0.82 };
    return { cls: 5, L: lb, Vh: vH, Vv: vV, mix };
  }

  // Class 6: L + Mix V + T (e.g. '된', '뷁', '붾', '쐍', '뽧', '꿻', '읫')
  const lb = isWideV
    ? { x: 0.07, y: 0.05, w: 0.39, h: 0.32, ws: lDense ? 0.64 : 0.72, role: 'L_MIX' }
    : { x: 0.09, y: 0.05, w: 0.43, h: 0.32, ws: lDense ? 0.68 : 0.76, role: 'L_MIX' };
  const vH = isWideV
    ? { x: 0.05, y: 0.41, w: 0.47, h: 0.18, ws: 0.68 }
    : isEuI
      ? { x: 0.06, y: 0.44, w: 0.51, h: 0.12, ws: 0.74 }
      : { x: 0.06, y: 0.41, w: 0.52, h: 0.18, ws: 0.72 };
  const vV = isWideV
    ? { x: 0.54, y: 0.04, w: 0.40, h: 0.55, ws: 0.66 }
    : mix.v === 'ㅣ'
      ? { x: 0.64, y: 0.04, w: 0.24, h: 0.55, ws: 0.80 }
      : { x: 0.60, y: 0.04, w: 0.33, h: 0.55, ws: 0.74 };
  const tBox = isDoubleT
    ? { x: 0.08, y: 0.65, w: 0.84, h: 0.29, ws: 0.62, role: 'T_DOUBLE' }
    : { x: 0.16, y: 0.65, w: 0.68, h: 0.29, ws: 0.76, role: 'T_SINGLE' };
  return { cls: 6, L: lb, Vh: vH, Vv: vV, T: tBox, mix };
}

// Punctuation, digits, and minimal Latin glyph strokes (normalized [0,1]x[0,1])
// so even timestamps, commas, and labels never require system fonts!
export const EXTRA_GLYPHS = {
  ',': {
    adv: 0.24,
    strokes: [
      B(0.24, 0.72, 0.28, 0.80, 0.22, 0.91, 0.04, 1.00, [1.10, 0.90, 0.30], 'D', 'round', 'taper'),
    ],
  },
  '.': {
    adv: 0.26,
    strokes: [{ k: 'O', cx: 0.42, cy: 0.82, rx: 0.085, ry: 0.085, w: 1, ang: 0, filled: true }],
  },
  '·': {
    adv: 0.34,
    strokes: [{ k: 'O', cx: 0.50, cy: 0.50, rx: 0.08, ry: 0.08, w: 1, ang: 0, filled: true }],
  },
  ':': {
    adv: 0.30,
    strokes: [
      { k: 'O', cx: 0.50, cy: 0.34, rx: 0.08, ry: 0.08, w: 1, ang: 0, filled: true },
      { k: 'O', cx: 0.50, cy: 0.74, rx: 0.08, ry: 0.08, w: 1, ang: 0, filled: true },
    ],
  },
  '-': {
    adv: 0.48,
    strokes: [H(0.18, 0.52, 0.82, 0.52, [0.9, 0.85, 0.9], 'flat', 'flat')],
  },
  '—': {
    adv: 0.76,
    strokes: [H(0.08, 0.52, 0.92, 0.52, [0.85, 0.8, 0.85], 'flat', 'flat')],
  },
  '/': {
    adv: 0.42,
    strokes: [D(0.76, 0.12, 0.60, 0.38, 0.42, 0.65, 0.24, 0.90, [0.76, 0.72, 0.76], 'flat', 'flat')],
  },
  '?': {
    adv: 0.50,
    strokes: [
      B(0.24, 0.28, 0.24, 0.08, 0.76, 0.08, 0.76, 0.30, [0.82, 0.84, 0.82], 'round', 'round'),
      B(0.76, 0.30, 0.76, 0.46, 0.50, 0.48, 0.50, 0.66, [0.82, 0.8, 0.76], 'round', 'flat'),
      { k: 'O', cx: 0.50, cy: 0.84, rx: 0.075, ry: 0.075, w: 1, ang: 0, filled: true },
    ],
  },
  '!': {
    adv: 0.30,
    strokes: [
      V(0.50, 0.14, 0.50, 0.67, [0.92, 0.82, 0.72], 'nib', 'flat'),
      { k: 'O', cx: 0.50, cy: 0.84, rx: 0.075, ry: 0.075, w: 1, ang: 0, filled: true },
    ],
  },
  '(': {
    adv: 0.36,
    strokes: [B(0.72, 0.10, 0.34, 0.30, 0.34, 0.70, 0.72, 0.92, [0.8, 0.85, 0.8], 'flat', 'flat')],
  },
  ')': {
    adv: 0.36,
    strokes: [B(0.28, 0.10, 0.66, 0.30, 0.66, 0.70, 0.28, 0.92, [0.8, 0.85, 0.8], 'flat', 'flat')],
  },
  '0': {
    adv: 0.58,
    strokes: [O(0.50, 0.50, 0.30, 0.36, 0.86, -0.3)],
  },
  '1': {
    adv: 0.44,
    strokes: [
      D(0.28, 0.26, 0.38, 0.21, 0.46, 0.17, 0.52, 0.14, [0.76, 0.78, 0.82], 'burl', 'flat'),
      V(0.52, 0.14, 0.52, 0.86, [0.92, 0.86, 0.90], 'flat', 'flat'),
      H(0.28, 0.86, 0.76, 0.86, [0.78, 0.76, 0.78], 'flat', 'flat'),
    ],
  },
  '2': {
    adv: 0.56,
    strokes: [
      B(0.22, 0.30, 0.22, 0.09, 0.78, 0.09, 0.78, 0.32, [0.82, 0.86, 0.86], 'round', 'round'),
      B(0.78, 0.32, 0.78, 0.50, 0.40, 0.64, 0.20, 0.86, [0.86, 0.84, 0.84], 'round', 'flat'),
      H(0.18, 0.86, 0.82, 0.86, [0.86, 0.82, 0.88], 'flat', 'beak'),
    ],
  },
  '3': {
    adv: 0.56,
    strokes: [
      B(0.22, 0.26, 0.30, 0.09, 0.76, 0.10, 0.76, 0.30, [0.8, 0.84, 0.84], 'round', 'round'),
      B(0.76, 0.30, 0.76, 0.44, 0.58, 0.49, 0.40, 0.49, [0.84, 0.80, 0.78], 'round', 'flat'),
      B(0.40, 0.49, 0.66, 0.49, 0.80, 0.56, 0.80, 0.70, [0.78, 0.86, 0.86], 'flat', 'round'),
      B(0.80, 0.70, 0.80, 0.90, 0.30, 0.92, 0.20, 0.74, [0.86, 0.82, 0.76], 'round', 'round'),
    ],
  },
  '4': {
    adv: 0.58,
    strokes: [
      D(0.64, 0.14, 0.48, 0.34, 0.32, 0.52, 0.16, 0.66, [0.82, 0.8, 0.8], 'flat', 'flat'),
      H(0.15, 0.66, 0.86, 0.66, [0.84, 0.8, 0.84], 'flat', 'flat'),
      V(0.64, 0.14, 0.64, 0.87, [0.92, 0.86, 0.88], 'nib', 'foot'),
    ],
  },
  '5': {
    adv: 0.56,
    strokes: [
      H(0.24, 0.15, 0.78, 0.15, [0.84, 0.82, 0.86], 'flat', 'beak'),
      V(0.24, 0.15, 0.22, 0.48, [0.86, 0.84, 0.84], 'flat', 'flat'),
      B(0.22, 0.48, 0.44, 0.38, 0.80, 0.44, 0.80, 0.68, [0.82, 0.86, 0.88], 'flat', 'round'),
      B(0.80, 0.68, 0.80, 0.89, 0.34, 0.92, 0.20, 0.74, [0.88, 0.82, 0.76], 'round', 'round'),
    ],
  },
  '6': {
    adv: 0.56,
    strokes: [
      B(0.72, 0.18, 0.46, 0.08, 0.20, 0.28, 0.20, 0.62, [0.78, 0.86, 0.88], 'round', 'round'),
      O(0.50, 0.65, 0.29, 0.22, 0.84, -0.25),
    ],
  },
  '7': {
    adv: 0.54,
    strokes: [
      H(0.18, 0.15, 0.82, 0.15, [0.86, 0.84, 0.90], 'burl', 'flat'),
      B(0.81, 0.15, 0.68, 0.38, 0.50, 0.64, 0.38, 0.87, [0.92, 0.86, 0.82], 'flat', 'foot'),
    ],
  },
  '8': {
    adv: 0.56,
    strokes: [
      O(0.50, 0.31, 0.24, 0.17, 0.80, -0.3),
      O(0.50, 0.68, 0.29, 0.20, 0.84, -0.3),
    ],
  },
  '9': {
    adv: 0.56,
    strokes: [
      O(0.50, 0.35, 0.28, 0.21, 0.84, -0.25),
      B(0.78, 0.36, 0.78, 0.72, 0.52, 0.92, 0.26, 0.84, [0.88, 0.86, 0.76], 'round', 'round'),
    ],
  },
  '+': {
    adv: 0.54,
    strokes: [
      H(0.18, 0.50, 0.82, 0.50, [0.82, 0.8, 0.82], 'flat', 'flat'),
      V(0.50, 0.22, 0.50, 0.78, [0.84, 0.8, 0.84], 'flat', 'flat'),
    ],
  },
  '→': {
    adv: 0.66,
    strokes: [
      H(0.10, 0.50, 0.86, 0.50, [0.76, 0.76, 0.76], 'flat', 'flat'),
      D(0.64, 0.28, 0.72, 0.36, 0.80, 0.43, 0.88, 0.50, [0.76, 0.76, 0.76], 'flat', 'flat'),
      D(0.64, 0.72, 0.72, 0.64, 0.80, 0.57, 0.88, 0.50, [0.76, 0.76, 0.76], 'flat', 'flat'),
    ],
  },
  ' ': {
    adv: 0.36,
    strokes: [],
  },
};
