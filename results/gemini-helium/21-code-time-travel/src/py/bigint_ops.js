// Exact Python BigInt / numeric operations

import { floatToExactBinary } from './float_fmt.js';

export function pyErr(pyType, message) {
  const err = new Error(message);
  err.pyType = pyType;
  return err;
}

export function pyFloorDivBig(a, b) {
  if (b === 0n) throw pyErr('ZeroDivisionError', 'division by zero');
  const q = a / b;
  const r = a % b;
  if (r !== 0n && (r > 0n) !== (b > 0n)) {
    return q - 1n;
  }
  return q;
}

export function pyModBig(a, b) {
  if (b === 0n) throw pyErr('ZeroDivisionError', 'modulo by zero');
  const r = a % b;
  if (r !== 0n && (r > 0n) !== (b > 0n)) {
    return r + b;
  }
  return r;
}

export function pyDivmodBig(a, b) {
  if (b === 0n) throw pyErr('ZeroDivisionError', 'division by zero');
  let q = a / b;
  let r = a % b;
  if (r !== 0n && (r > 0n) !== (b > 0n)) {
    q -= 1n;
    r += b;
  }
  return [q, r];
}

export function pyDivmodFloat(vx, wx) {
  if (wx === 0) throw pyErr('ZeroDivisionError', 'float divmod()');
  let mod = vx % wx;
  let div = (vx - mod) / wx;
  if (mod !== 0) {
    if ((wx < 0) !== (mod < 0)) {
      mod += wx;
      div -= 1.0;
    }
  } else {
    mod = wx < 0 ? -0.0 : 0.0;
  }
  let floordiv;
  if (div !== 0) {
    floordiv = Math.floor(div);
    if (div - floordiv > 0.5) floordiv += 1.0;
  } else {
    floordiv = (vx / wx) < 0 ? -0.0 : 0.0;
  }
  return [floordiv, mod];
}

export function pyFloorDivFloat(a, b) {
  if (b === 0) throw pyErr('ZeroDivisionError', 'float floor division by zero');
  return pyDivmodFloat(a, b)[0];
}

export function pyModFloat(a, b) {
  if (b === 0) throw pyErr('ZeroDivisionError', 'float modulo');
  return pyDivmodFloat(a, b)[1];
}

export function bigIntToFloat(n) {
  // Fast path
  if (n >= -9007199254740991n && n <= 9007199254740991n) {
    return Number(n);
  }
  const f = Number(n);
  if (!Number.isFinite(f)) {
    throw pyErr('OverflowError', 'int too large to convert to float');
  }
  return f;
}

export function pyTrueDivBig(a, b) {
  if (b === 0n) throw pyErr('ZeroDivisionError', 'division by zero');
  // Accurate true division for arbitrarily large BigInts whose quotient fits in float
  const neg = (a < 0n) !== (b < 0n);
  const aa = a < 0n ? -a : a;
  const bb = b < 0n ? -b : b;
  if (aa === 0n) return neg ? -0.0 : 0.0;

  const fa = Number(aa);
  const fb = Number(bb);
  if (Number.isFinite(fa) && Number.isFinite(fb)) {
    // Wait: if aa or bb > 2^53, Number() could round slightly differently from exact quotient.
    // For values within 2^53, IEEE-754 division is exact!
    if (aa <= 9007199254740992n && bb <= 9007199254740992n) {
      return neg ? -(fa / fb) : (fa / fb);
    }
  }
  // Exact binary shift scaling to 56 bits of precision + round-to-even bit
  const la = aa.toString(2).length;
  const lb = bb.toString(2).length;
  const shift = 56 - (la - lb);
  let num = shift >= 0 ? (aa << BigInt(shift)) : aa;
  let den = shift >= 0 ? bb : (bb << BigInt(-shift));
  let q = num / den;
  const r = num % den;
  if (r !== 0n) q |= 1n; // sticky bit for correct rounding
  const res = Number(q) * Math.pow(2, -shift);
  if (!Number.isFinite(res)) {
    throw pyErr('OverflowError', 'integer division result too large for a float');
  }
  return neg ? -res : res;
}

function modInverse(a, m) {
  let [oldR, r] = [pyModBig(a, m), m];
  let [oldS, s] = [1n, 0n];
  while (r !== 0n) {
    const q = oldR / r;
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
  }
  if (oldR !== 1n) {
    throw pyErr('ValueError', 'base is not invertible for the given modulus');
  }
  return pyModBig(oldS, m);
}

export function pyPowBigMod(base, exp, mod) {
  if (mod === 0n) throw pyErr('ValueError', 'pow() 3rd argument cannot be 0');
  const negMod = mod < 0n;
  const absMod = negMod ? -mod : mod;
  if (absMod === 1n) return 0n;
  let b = base;
  let e = exp;
  if (e < 0n) {
    b = modInverse(b, absMod);
    e = -e;
  }
  b = pyModBig(b, absMod);
  let res = 1n;
  while (e > 0n) {
    if (e & 1n) res = (res * b) % absMod;
    e >>= 1n;
    b = (b * b) % absMod;
  }
  if (negMod && res !== 0n) res -= absMod;
  return res;
}

export function pyPowBig(a, b) {
  if (b < 0n) {
    const fa = bigIntToFloat(a);
    const fb = bigIntToFloat(b);
    if (fa === 0) throw pyErr('ZeroDivisionError', '0.0 cannot be raised to a negative power');
    return Math.pow(fa, fb);
  }
  if (b > 100000n && a !== 0n && a !== 1n && a !== -1n) {
    throw pyErr('OverflowError', 'Exponent too large for educational VM');
  }
  return a ** b;
}

/**
 * Convert an IEEE-754 float to exact BigInt if it represents an exact integer, else null.
 */
export function floatToExactBigInt(x) {
  if (!Number.isFinite(x) || !Number.isInteger(x)) return null;
  if (x === 0) return 0n;
  if (x >= -9007199254740992 && x <= 9007199254740992) {
    return BigInt(x);
  }
  const { sign, mant, exp2 } = floatToExactBinary(x);
  if (exp2 >= 0) {
    const v = mant << BigInt(exp2);
    return sign ? -v : v;
  }
  const shift = BigInt(-exp2);
  const v = mant >> shift;
  return sign ? -v : v;
}

export function pyCompareBigFloat(bi, fl) {
  if (Number.isNaN(fl)) return null; // unordered
  if (!Number.isFinite(fl)) return fl > 0 ? -1 : 1;
  const { sign, mant, exp2 } = floatToExactBinary(fl);
  if (mant === 0n) return bi === 0n ? 0 : (bi > 0n ? 1 : -1);
  if (bi === 0n) return sign ? 1 : -1;
  if ((bi < 0n) !== sign) return sign ? 1 : -1;
  let flNum = mant;
  let biScaled = bi < 0n ? -bi : bi;
  if (exp2 >= 0) {
    flNum = mant << BigInt(exp2);
  } else {
    biScaled = biScaled << BigInt(-exp2);
  }
  if (biScaled === flNum) return 0;
  const absCmp = biScaled < flNum ? -1 : 1;
  return sign ? -absCmp : absCmp;
}

export function parsePyInt(str, base = 10) {
  let s = str.trim().replaceAll('_', '');
  if (!s) throw pyErr('ValueError', `invalid literal for int() with base ${base}: '${str}'`);
  let sign = 1n;
  if (s[0] === '+' || s[0] === '-') {
    if (s[0] === '-') sign = -1n;
    s = s.slice(1);
  }
  if (base === 0) {
    if (s.startsWith('0x') || s.startsWith('0X')) { base = 16; s = s.slice(2); }
    else if (s.startsWith('0o') || s.startsWith('0O')) { base = 8; s = s.slice(2); }
    else if (s.startsWith('0b') || s.startsWith('0B')) { base = 2; s = s.slice(2); }
    else {
      if (s.length > 1 && s[0] === '0') {
        throw pyErr('ValueError', `invalid literal for int() with base 0: '${str}'`);
      }
      base = 10;
    }
  } else {
    if (base < 2 || base > 36) throw pyErr('ValueError', 'int() base must be >= 2 and <= 36, or 0');
    if (base === 16 && (s.startsWith('0x') || s.startsWith('0X'))) s = s.slice(2);
    else if (base === 8 && (s.startsWith('0o') || s.startsWith('0O'))) s = s.slice(2);
    else if (base === 2 && (s.startsWith('0b') || s.startsWith('0B'))) s = s.slice(2);
  }
  if (!s) throw pyErr('ValueError', `invalid literal for int() with base ${base}: '${str}'`);
  const alphabet = '0123456789abcdefghijklmnopqrstuvwxyz';
  const b = BigInt(base);
  let res = 0n;
  const lower = s.toLowerCase();
  for (let i = 0; i < lower.length; i++) {
    const d = alphabet.indexOf(lower[i]);
    if (d < 0 || d >= base) {
      throw pyErr('ValueError', `invalid literal for int() with base ${base}: '${str}'`);
    }
    res = res * b + BigInt(d);
  }
  return sign * res;
}
