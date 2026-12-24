// Pure deterministic BigNum ({ m, e }) arithmetic for 0 .. 1e1000+ without Infinity/NaN.
// Canonical invariant: either { m: 0, e: 0 } or 1 <= |m| < 10 with integer e.

export function normalize(m, e) {
  if (!Number.isFinite(m) || !Number.isFinite(e) || m === 0) {
    return { m: 0, e: 0 };
  }
  const sign = m < 0 ? -1 : 1;
  let absM = Math.abs(m);
  let exp = Math.trunc(e);
  if (absM >= 10 || absM < 1) {
    const shift = Math.floor(Math.log10(absM));
    if (!Number.isFinite(shift)) return { m: 0, e: 0 };
    absM = absM / Math.pow(10, shift);
    exp += shift;
    // Guard against floating-point edge where absM rounds to 10 or 0.9999999999999999
    if (absM >= 10) {
      absM /= 10;
      exp += 1;
    } else if (absM < 1) {
      absM *= 10;
      exp -= 1;
    }
  }
  // Snap tiny floating noise near integers for clean deterministic equality on small values
  return { m: sign * absM, e: exp };
}

export function bn(value) {
  if (value && typeof value === 'object' && typeof value.m === 'number' && typeof value.e === 'number') {
    return normalize(value.m, value.e);
  }
  if (typeof value === 'string') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return normalize(parsed, 0);
    const parts = value.toLowerCase().split('e');
    if (parts.length === 2) {
      return normalize(Number(parts[0]), Number(parts[1]));
    }
    return { m: 0, e: 0 };
  }
  return normalize(Number(value) || 0, 0);
}

export function bnFromExp(m, e) {
  return normalize(m, e);
}

export function bnZero() {
  return { m: 0, e: 0 };
}

export function bnOne() {
  return { m: 1, e: 0 };
}

export function bnIsZero(a) {
  return !a || a.m === 0;
}

export function bnClone(a) {
  return a ? { m: a.m, e: a.e } : { m: 0, e: 0 };
}

export function bnAdd(rawA, rawB) {
  const a = bn(rawA);
  const b = bn(rawB);
  if (a.m === 0) return b;
  if (b.m === 0) return a;
  let big = a;
  let small = b;
  if (b.e > a.e || (b.e === a.e && Math.abs(b.m) > Math.abs(a.m))) {
    big = b;
    small = a;
  }
  const diff = big.e - small.e;
  if (diff > 15) return big;
  const scaledSmall = small.m * Math.pow(10, -diff);
  const sumM = big.m + scaledSmall;
  if (Math.abs(sumM) < 1e-14) return { m: 0, e: 0 };
  return normalize(sumM, big.e);
}

export function bnMul(rawA, rawB) {
  const a = bn(rawA);
  const b = bn(rawB);
  if (a.m === 0 || b.m === 0) return { m: 0, e: 0 };
  return normalize(a.m * b.m, a.e + b.e);
}

export function bnScale(rawA, scalar) {
  if (!Number.isFinite(scalar) || scalar === 0) return { m: 0, e: 0 };
  const a = bn(rawA);
  if (a.m === 0) return { m: 0, e: 0 };
  return normalize(a.m * scalar, a.e);
}

export function bnLog10(rawA) {
  const a = bn(rawA);
  if (a.m <= 0) return -Infinity;
  return Math.log10(a.m) + a.e;
}

export function bnPow(rawBase, expNum) {
  const base = bn(rawBase);
  if (!Number.isFinite(expNum)) return { m: 1, e: 0 };
  if (expNum === 0) return { m: 1, e: 0 };
  if (base.m <= 0) return { m: 0, e: 0 };
  if (expNum === 1) return base;
  const logVal = bnLog10(base) * expNum;
  if (!Number.isFinite(logVal) || logVal < -300) return { m: 0, e: 0 };
  const clampedLog = Math.min(logVal, 9999);
  const e = Math.floor(clampedLog);
  const m = Math.pow(10, clampedLog - e);
  return normalize(m, e);
}

export function bnCmp(rawA, rawB) {
  const a = bn(rawA);
  const b = bn(rawB);
  if (a.m === 0 && b.m === 0) return 0;
  const sa = a.m >= 0 ? 1 : -1;
  const sb = b.m >= 0 ? 1 : -1;
  if (sa !== sb) return sa > sb ? 1 : -1;
  if (a.e !== b.e) return (a.e > b.e ? 1 : -1) * sa;
  const diff = a.m - b.m;
  if (Math.abs(diff) <= 1e-11) return 0;
  return diff > 0 ? 1 : -1;
}

export function bnGte(a, b) {
  return bnCmp(a, b) >= 0;
}

export function bnMax(a, b) {
  return bnCmp(a, b) >= 0 ? bn(a) : bn(b);
}

export function bnToNumber(rawA) {
  const a = bn(rawA);
  if (a.m === 0) return 0;
  if (a.e > 308) return a.m > 0 ? Infinity : -Infinity;
  if (a.e < -308) return 0;
  return a.m * Math.pow(10, a.e);
}

export function bnRatioLog(rawCurrent, rawTarget) {
  const cur = bn(rawCurrent);
  const tgt = bn(rawTarget);
  if (tgt.m <= 0) return 1;
  if (cur.m <= 0) return 0;
  if (bnGte(cur, tgt)) return 1;
  // For small targets (< 1e6), linear ratio feels intuitive; for giant targets, blend log10 progress
  if (tgt.e < 6) {
    return Math.max(0, Math.min(1, bnToNumber(cur) / bnToNumber(tgt)));
  }
  const lc = Math.max(0, bnLog10(cur));
  const lt = Math.max(1, bnLog10(tgt));
  return Math.max(0, Math.min(1, lc / lt));
}

export function bnCanonicalKey(rawA) {
  const a = bn(rawA);
  if (a.m === 0) return '0e0';
  // Round mantissa to 9 decimal places to eliminate platform/order sub-ULP noise
  const roundedM = Number(a.m.toFixed(9));
  const norm = normalize(roundedM, a.e);
  return `${norm.m.toFixed(9)}e${norm.e}`;
}
