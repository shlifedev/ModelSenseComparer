// Safe scientific BigNum { m, e } where value = m * 10^e.
// Supports arbitrary exponents well beyond IEEE-754 limits (e.g., 1e30 -> 1e10000).
// Pure module: zero DOM, timers, or side effects.

const SUPERSCRIPTS = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
  '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '-': '⁻', '+': '⁺',
};

export function toSuperscript(num) {
  return String(num).split('').map((ch) => SUPERSCRIPTS[ch] || ch).join('');
}

export function bnNormalize(m, e) {
  if (!Number.isFinite(m) || !Number.isFinite(e) || m === 0) {
    return { m: 0, e: 0 };
  }
  const sign = m < 0 ? -1 : 1;
  let am = Math.abs(m);
  let exp = e;
  // Fold fractional exponent if any
  const floorE = Math.floor(exp);
  if (floorE !== exp) {
    am *= Math.pow(10, exp - floorE);
    exp = floorE;
  }
  if (!Number.isFinite(am) || am === 0) {
    return { m: 0, e: 0 };
  }
  const shift = Math.floor(Math.log10(am));
  am /= Math.pow(10, shift);
  exp += shift;
  // Guard boundary rounding (e.g. 9.999999999999998 vs 10)
  if (am >= 10) {
    am /= 10;
    exp += 1;
  } else if (am < 1) {
    am *= 10;
    exp -= 1;
  }
  if (am === 0 || exp < -300) {
    return { m: 0, e: 0 };
  }
  return { m: sign * am, e: exp };
}

export function bnZero() {
  return { m: 0, e: 0 };
}

export function bnOne() {
  return { m: 1, e: 0 };
}

export function bnFrom(value) {
  if (value && typeof value === 'object' && 'm' in value && 'e' in value) {
    return bnNormalize(value.m, value.e);
  }
  if (typeof value !== 'number' || !Number.isFinite(value) || value === 0) {
    return { m: 0, e: 0 };
  }
  return bnNormalize(value, 0);
}

export function bnIsFinite(a) {
  return Boolean(a) && Number.isFinite(a.m) && Number.isFinite(a.e) && !Number.isNaN(a.m) && !Number.isNaN(a.e);
}

export function bnCmp(a, b) {
  const x = bnFrom(a);
  const y = bnFrom(b);
  if (x.m === 0 && y.m === 0) return 0;
  if (x.m === 0) return y.m > 0 ? -1 : 1;
  if (y.m === 0) return x.m > 0 ? 1 : -1;
  if (x.m > 0 && y.m < 0) return 1;
  if (x.m < 0 && y.m > 0) return -1;
  const sign = x.m > 0 ? 1 : -1;
  if (x.e !== y.e) return (x.e > y.e ? 1 : -1) * sign;
  if (Math.abs(x.m - y.m) <= 1e-13) return 0;
  return (x.m > y.m ? 1 : -1) * sign;
}

export function bnEq(a, b) {
  return bnCanonical(a) === bnCanonical(b);
}

export function bnAdd(a, b) {
  const x = bnFrom(a);
  const y = bnFrom(b);
  if (x.m === 0) return y;
  if (y.m === 0) return x;
  if (x.e < y.e) return bnAdd(y, x);
  const diff = x.e - y.e;
  if (diff > 15) return x;
  return bnNormalize(x.m + y.m * Math.pow(10, -diff), x.e);
}

export function bnMul(a, b) {
  const x = bnFrom(a);
  const y = bnFrom(b);
  if (x.m === 0 || y.m === 0) return { m: 0, e: 0 };
  return bnNormalize(x.m * y.m, x.e + y.e);
}

export function bnPow(a, exponent) {
  const x = bnFrom(a);
  if (x.m <= 0) return x;
  if (!Number.isFinite(exponent) || exponent === 1) return x;
  if (exponent === 0) return bnOne();
  const logVal = (Math.log10(x.m) + x.e) * exponent;
  const capped = Math.min(logVal, 99999);
  const exp = Math.floor(capped);
  const mant = Math.pow(10, capped - exp);
  return bnNormalize(mant, exp);
}

export function bnLog10(a) {
  const x = bnFrom(a);
  if (x.m <= 0) return 0;
  return Math.log10(x.m) + x.e;
}

export function bnToNumber(a) {
  const x = bnFrom(a);
  if (x.m === 0) return 0;
  if (x.e > 300) return Number.MAX_VALUE;
  if (x.e < -300) return 0;
  return x.m * Math.pow(10, x.e);
}

export function bnCanonical(a) {
  const x = bnFrom(a);
  if (x.m === 0) return '0e0';
  // Round mantissa to 10 significant digits for rock-solid canonical equality
  const rounded = Number(x.m.toPrecision(10));
  const norm = bnNormalize(rounded, x.e);
  return `${norm.m.toFixed(9)}e${norm.e}`;
}

export function bnTier(a) {
  const x = bnFrom(a);
  if (x.m === 0) return 0;
  const absLog = Math.log10(Math.abs(x.m)) + x.e;
  if (absLog < 3) return 0;
  if (absLog < 6) return 1;
  if (absLog < 12) return 2;
  if (absLog < 21) return 3;
  return 4;
}

export const TIER_META = [
  { tier: 0, code: 'UNIT', name: '기본' },
  { tier: 1, code: 'KILO', name: '천 단위' },
  { tier: 2, code: 'COMPACT', name: '메가·기가' },
  { tier: 3, code: 'SCI', name: '과학 표기' },
  { tier: 4, code: 'HYPER', name: '초지수' },
];

export function formatBigNumParts(a) {
  const x = bnFrom(a);
  const tier = bnTier(x);
  if (x.m === 0) {
    return { tier: 0, label: 'UNIT', main: '0', suffix: '', exp: '', full: '0' };
  }
  const sign = x.m < 0 ? '-' : '';
  const am = Math.abs(x.m);

  if (tier === 0) {
    const val = Math.round(am * Math.pow(10, x.e));
    const str = sign + String(val);
    return { tier: 0, label: 'UNIT', main: str, suffix: '', exp: '', full: str };
  }

  if (tier === 1) {
    const val = Math.round(am * Math.pow(10, x.e));
    const str = sign + val.toLocaleString('en-US');
    return { tier: 1, label: 'KILO', main: str, suffix: '', exp: '', full: str };
  }

  if (tier === 2) {
    if (x.e < 9) {
      const scaled = am * Math.pow(10, x.e - 6);
      const decimals = scaled >= 100 ? 1 : 2;
      const main = sign + scaled.toFixed(decimals);
      return { tier: 2, label: 'MEGA', main, suffix: 'M', exp: '', full: `${main}M` };
    }
    const scaled = am * Math.pow(10, x.e - 9);
    const decimals = scaled >= 100 ? 1 : 2;
    const main = sign + scaled.toFixed(decimals);
    return { tier: 2, label: 'GIGA', main, suffix: 'B', exp: '', full: `${main}B` };
  }

  if (tier === 3) {
    const main = sign + am.toFixed(2);
    const expStr = String(x.e);
    return {
      tier: 3,
      label: 'SCI',
      main,
      suffix: '×10',
      exp: expStr,
      full: `${main}×10${toSuperscript(expStr)}`,
    };
  }

  // Tier 4: Hyper-scale (1e21 -> 1e30+)
  const main = sign + am.toFixed(2);
  const expStr = String(x.e);
  return {
    tier: 4,
    label: 'HYPER',
    main,
    suffix: '×10',
    exp: expStr,
    full: `${main}×10${toSuperscript(expStr)}`,
  };
}

export function formatBigNum(a) {
  return formatBigNumParts(a).full;
}

export function formatMult(a) {
  const x = bnFrom(a);
  if (x.m === 0) return '×0';
  const absLog = Math.log10(Math.abs(x.m)) + x.e;
  if (absLog < 2) {
    const v = bnToNumber(x);
    return `×${v >= 10 ? v.toFixed(1) : v.toFixed(2).replace(/\.00$/, '')}`;
  }
  if (absLog < 3) {
    return `×${Math.round(bnToNumber(x))}`;
  }
  return `×${formatBigNum(x)}`;
}

export function formatRatioProgress(current, target) {
  const cLog = bnLog10(current);
  const tLog = bnLog10(target);
  if (bnCmp(current, target) >= 0) return 1;
  if (bnCmp(current, bnZero()) <= 0) return 0;
  if (tLog <= 3.5) {
    return Math.min(1, Math.max(0, bnToNumber(current) / Math.max(1, bnToNumber(target))));
  }
  // Hybrid log scale so 1e10 -> 1e30 climbs visibly with order-of-magnitude milestones
  return Math.min(1, Math.max(0.015, Math.max(0, cLog) / tLog));
}
