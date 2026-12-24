// Progressive 6-Tier Number Formatter & Visual Presentation Metadata.
// Scales cleanly from 3-digit early scores (350) up through 1e30+ Singularity notation.

import { bn, bnLog10, bnToNumber, bnCanonicalKey } from '../engine/bignum.js';

const SUPERSCRIPTS = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '-': '⁻',
  '+': '⁺',
};

export function toSuperscript(num) {
  return String(num)
    .split('')
    .map((ch) => SUPERSCRIPTS[ch] || ch)
    .join('');
}

export const NUMBER_TIERS = [
  { tier: 0, id: 'tier-0', badge: 'UNIT', name: '기본 정수', minExp: 0 },
  { tier: 1, id: 'tier-1', badge: 'KILO', name: '천 단위', minExp: 3 },
  { tier: 2, id: 'tier-2', badge: 'MEGA', name: '축약 표기', minExp: 6 },
  { tier: 3, id: 'tier-3', badge: 'TERA', name: '초대형 단위', minExp: 12 },
  { tier: 4, id: 'tier-4', badge: 'SCI', name: '지수 표기', minExp: 18 },
  { tier: 5, id: 'tier-5', badge: '10³⁰+', name: '특이점 스케일', minExp: 27 },
];

export function getNumberTier(rawVal) {
  const v = bn(rawVal);
  if (v.m === 0 || v.e < 3) return NUMBER_TIERS[0];
  if (v.e < 6) return NUMBER_TIERS[1];
  if (v.e < 12) return NUMBER_TIERS[2];
  if (v.e < 18) return NUMBER_TIERS[3];
  if (v.e < 27) return NUMBER_TIERS[4];
  return NUMBER_TIERS[5];
}

export function formatScore(rawVal, { compact = false } = {}) {
  const v = bn(rawVal);
  const canonical = bnCanonicalKey(v);

  if (v.m === 0) {
    return {
      text: '0',
      html: '<span class="num-main">0</span>',
      tier: 0,
      tierInfo: NUMBER_TIERS[0],
      oom: 0,
      canonical,
    };
  }

  const tierInfo = getNumberTier(v);
  const oom = Math.max(0, Math.floor(bnLog10(v)));

  // Tier 0: 0 .. 999 (crisp plain integer)
  if (v.e < 3) {
    const num = Math.round(bnToNumber(v));
    const text = String(num);
    return {
      text,
      html: `<span class="num-main">${text}</span>`,
      tier: 0,
      tierInfo,
      oom,
      canonical,
    };
  }

  // Tier 1: 1,000 .. 999,999 (comma-grouped integer)
  if (v.e < 6) {
    const num = Math.round(bnToNumber(v));
    const text = num.toLocaleString('en-US');
    return {
      text,
      html: `<span class="num-main">${text}</span>`,
      tier: 1,
      tierInfo,
      oom,
      canonical,
    };
  }

  // Tier 2: 1e6 .. 9.99e11 (M / B suffix with styled unit badge)
  if (v.e < 12) {
    const isB = v.e >= 9;
    const baseExp = isB ? 9 : 6;
    const suffix = isB ? 'B' : 'M';
    const scaled = v.m * Math.pow(10, v.e - baseExp);
    const digits = scaled >= 100 ? 1 : scaled >= 10 ? 2 : 2;
    const numStr = scaled.toFixed(digits);
    const text = `${numStr}${suffix}`;
    return {
      text,
      html: `<span class="num-main">${numStr}</span><span class="num-unit">${suffix}</span>`,
      tier: 2,
      tierInfo,
      oom,
      canonical,
    };
  }

  // Tier 3: 1e12 .. 9.99e17 (T / Qa suffix with glowing unit badge)
  if (v.e < 18) {
    const isQa = v.e >= 15;
    const baseExp = isQa ? 15 : 12;
    const suffix = isQa ? 'Qa' : 'T';
    const scaled = v.m * Math.pow(10, v.e - baseExp);
    const digits = scaled >= 100 ? 1 : 2;
    const numStr = scaled.toFixed(digits);
    const text = `${numStr}${suffix}`;
    return {
      text,
      html: `<span class="num-main">${numStr}</span><span class="num-unit num-unit-hi">${suffix}</span>`,
      tier: 3,
      tierInfo,
      oom,
      canonical,
    };
  }

  // Tier 4 (1e18..9.99e26) & Tier 5 (1e27+ Singularity): Scientific notation with raised exponent!
  const mantStr = v.m.toFixed(compact ? 1 : 2);
  const sup = toSuperscript(v.e);
  const text = `${mantStr}×10${sup}`;
  const isSingularity = tierInfo.tier >= 5;
  const html = isSingularity
    ? `<span class="num-mantissa">${mantStr}</span><span class="num-times">×</span><span class="num-exp-pill">10<sup>${v.e}</sup></span>`
    : `<span class="num-mantissa">${mantStr}</span><span class="num-times">×10</span><sup class="num-sup">${v.e}</sup>`;

  return {
    text,
    html,
    tier: tierInfo.tier,
    tierInfo,
    oom,
    canonical,
  };
}

export function formatCompactChannel(rawVal) {
  const v = bn(rawVal);
  if (v.m === 0) return '0';
  if (v.e < 3) {
    const n = bnToNumber(v);
    return Number.isInteger(n) || Math.abs(n - Math.round(n)) < 0.05 ? String(Math.round(n)) : n.toFixed(1);
  }
  if (v.e < 6) return Math.round(bnToNumber(v)).toLocaleString('en-US');
  return formatScore(v, { compact: true }).text;
}
