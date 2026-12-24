// Exact CPython-compatible float formatting, banker's rounding, and Format Spec mini-language

const _f64Buf = new ArrayBuffer(8);
const _f64View = new DataView(_f64Buf);

/**
 * Exact CPython float repr/str matching PyOS_double_to_string(..., 'r', 0, Py_DTSF_ADD_DOT_0)
 */
export function pyFloatStr(x) {
  if (Number.isNaN(x)) return 'nan';
  if (!Number.isFinite(x)) return x < 0 ? '-inf' : 'inf';
  if (x === 0) return Object.is(x, -0) ? '-0.0' : '0.0';

  const neg = x < 0;
  const ax = neg ? -x : x;
  const sign = neg ? '-' : '';

  // JS toString() produces shortest round-trip significant digits.
  const raw = ax.toString();
  let digits = '';
  let exp10 = 0;

  const eIdx = raw.indexOf('e');
  let mantStr = raw;
  if (eIdx !== -1) {
    mantStr = raw.slice(0, eIdx);
    exp10 = parseInt(raw.slice(eIdx + 1), 10);
  }
  const dotIdx = mantStr.indexOf('.');
  if (dotIdx !== -1) {
    const intPart = mantStr.slice(0, dotIdx);
    const fracPart = mantStr.slice(dotIdx + 1);
    const combined = intPart + fracPart;
    exp10 += intPart.length - 1;
    // Strip leading zeros (for numbers like 0.000123)
    let firstNonZero = 0;
    while (firstNonZero < combined.length && combined[firstNonZero] === '0') {
      firstNonZero++;
      exp10--;
    }
    digits = combined.slice(firstNonZero);
  } else {
    exp10 += mantStr.length - 1;
    digits = mantStr;
  }
  // Strip trailing zeros
  while (digits.length > 1 && digits[digits.length - 1] === '0') {
    digits = digits.slice(0, -1);
  }

  // CPython switches to scientific notation for exp < -4 or exp >= 16
  if (exp10 < -4 || exp10 >= 16) {
    const expSign = exp10 >= 0 ? '+' : '-';
    const absExp = Math.abs(exp10).toString().padStart(2, '0');
    if (digits.length === 1) {
      return `${sign}${digits}e${expSign}${absExp}`;
    }
    return `${sign}${digits[0]}.${digits.slice(1)}e${expSign}${absExp}`;
  }

  // Fixed-point format with '.0' if no fractional part
  if (exp10 >= 0) {
    const intLen = exp10 + 1;
    if (digits.length <= intLen) {
      return `${sign}${digits}${'0'.repeat(intLen - digits.length)}.0`;
    }
    return `${sign}${digits.slice(0, intLen)}.${digits.slice(intLen)}`;
  }
  // exp10 in [-4, -1]
  return `${sign}0.${'0'.repeat(-exp10 - 1)}${digits}`;
}

/**
 * Extract exact IEEE-754 double into { sign, mant: BigInt, exp2: number }
 * such that x = (-1)^sign * mant * 2^exp2 (for finite nonzero x).
 */
export function floatToExactBinary(x) {
  _f64View.setFloat64(0, x, false);
  const hi = _f64View.getUint32(0, false);
  const lo = _f64View.getUint32(4, false);
  const sign = (hi >>> 31) !== 0;
  const rawExp = (hi >>> 20) & 0x7ff;
  const rawMantHi = hi & 0xfffff;
  let mant = (BigInt(rawMantHi) << 32n) | BigInt(lo);
  if (rawExp === 0) {
    if (mant === 0n) return { sign, mant: 0n, exp2: 0 };
    return { sign, mant, exp2: -1074 };
  }
  mant |= 1n << 52n;
  return { sign, mant, exp2: rawExp - 1023 - 52 };
}

/**
 * Exact decimal representation of a finite IEEE-754 double as integer * 10^(-scale),
 * with scale >= 0 (minimal scale? actually exact mant * 5^(-exp2) when exp2 < 0).
 */
function exactFloatToDecimal(x) {
  const { sign, mant, exp2 } = floatToExactBinary(x);
  if (mant === 0n) return { sign, num: 0n, scale: 0 };
  if (exp2 >= 0) {
    return { sign, num: mant << BigInt(exp2), scale: 0 };
  }
  const s = -exp2;
  // mant / 2^s = (mant * 5^s) / 10^s
  return { sign, num: mant * (5n ** BigInt(s)), scale: s };
}

/**
 * Divide positive BigInt num by pos BigInt den with round-half-to-even.
 */
export function divRoundHalfEven(num, den) {
  let q = num / den;
  const r = num % den;
  const twice = r << 1n;
  if (twice > den || (twice === den && (q & 1n) === 1n)) {
    q += 1n;
  }
  return q;
}

/**
 * Exact round-half-to-even for Python's round(x, ndigits).
 * Returns BigInt when ndigits is null/undefined, float when float & ndigits is int,
 * BigInt when int & ndigits is int.
 */
export function pyRoundNumber(val, ndigits) {
  const isInt = typeof val === 'bigint';
  if (ndigits === null || ndigits === undefined) {
    if (isInt) return val;
    if (Number.isNaN(val)) {
      const e = new Error('cannot convert float NaN to integer');
      e.pyType = 'ValueError';
      throw e;
    }
    if (!Number.isFinite(val)) {
      const e = new Error('cannot convert float infinity to integer');
      e.pyType = 'OverflowError';
      throw e;
    }
    const { sign, num, scale } = exactFloatToDecimal(val);
    if (num === 0n) return 0n;
    const den = 10n ** BigInt(scale);
    const q = divRoundHalfEven(num, den);
    return sign ? -q : q;
  }

  // ndigits is BigInt
  if (isInt) {
    if (ndigits >= 0n) return val;
    const k = -ndigits;
    if (k > 10000n) return 0n;
    const neg = val < 0n;
    const abs = neg ? -val : val;
    const factor = 10n ** k;
    const q = divRoundHalfEven(abs, factor) * factor;
    return neg ? -q : q;
  }

  // float with ndigits
  if (!Number.isFinite(val) || val === 0) return val;
  const n = Number(ndigits);
  if (n > 325) return val;
  if (n < -325) return val < 0 ? -0.0 : 0.0;

  const { sign, num, scale } = exactFloatToDecimal(val);
  let roundedInt;
  if (n >= 0) {
    if (n >= scale) {
      return val;
    }
    const diff = BigInt(scale - n);
    roundedInt = divRoundHalfEven(num, 10n ** diff);
    if (roundedInt === 0n) return sign ? -0.0 : 0.0;
    const s = roundedInt.toString();
    const res = parseFloat((sign ? '-' : '') + s + 'e-' + n);
    return res;
  } else {
    const diff = BigInt(scale + (-n));
    roundedInt = divRoundHalfEven(num, 10n ** diff);
    if (roundedInt === 0n) return sign ? -0.0 : 0.0;
    const s = roundedInt.toString();
    const res = parseFloat((sign ? '-' : '') + s + 'e' + (-n));
    if (!Number.isFinite(res)) return sign ? -Infinity : Infinity;
    return res;
  }
}

/**
 * Format an exact finite double as fixed-point string with exactly `prec` digits after decimal point
 * using round-half-to-even.
 */
function formatFloatFixed(x, prec) {
  const { sign, num, scale } = exactFloatToDecimal(x);
  let intDigits;
  let fracDigits;
  if (prec >= scale) {
    const s = num.toString();
    if (scale === 0) {
      intDigits = s;
      fracDigits = '0'.repeat(prec);
    } else if (s.length <= scale) {
      intDigits = '0';
      fracDigits = '0'.repeat(scale - s.length) + s + '0'.repeat(prec - scale);
    } else {
      const split = s.length - scale;
      intDigits = s.slice(0, split);
      fracDigits = s.slice(split) + '0'.repeat(prec - scale);
    }
  } else {
    const diff = BigInt(scale - prec);
    const rounded = divRoundHalfEven(num, 10n ** diff);
    const s = rounded.toString();
    if (prec === 0) {
      intDigits = s;
      fracDigits = '';
    } else if (s.length <= prec) {
      intDigits = '0';
      fracDigits = '0'.repeat(prec - s.length) + s;
    } else {
      const split = s.length - prec;
      intDigits = s.slice(0, split);
      fracDigits = s.slice(split);
    }
  }
  return { sign, intDigits, fracDigits };
}

/**
 * Format exact finite double as scientific string with `prec` digits after decimal point.
 */
function formatFloatSci(x, prec) {
  const { sign, num, scale } = exactFloatToDecimal(x);
  if (num === 0n) {
    return { sign, lead: '0', frac: '0'.repeat(prec), exp: 0 };
  }
  const s = num.toString();
  let exp = s.length - 1 - scale;
  let digits;
  const targetLen = prec + 1;
  if (s.length > targetLen) {
    const diff = BigInt(s.length - targetLen);
    const rounded = divRoundHalfEven(num, 10n ** diff);
    digits = rounded.toString();
    if (digits.length > targetLen) {
      digits = digits.slice(0, targetLen);
      exp += 1;
    }
  } else {
    digits = s + '0'.repeat(targetLen - s.length);
  }
  return { sign, lead: digits[0], frac: digits.slice(1), exp };
}

function addGrouping(intStr, sep) {
  if (!sep || intStr.length <= 3) return intStr;
  let out = '';
  let count = 0;
  for (let i = intStr.length - 1; i >= 0; i--) {
    if (count === 3) {
      out = sep + out;
      count = 0;
    }
    out = intStr[i] + out;
    count++;
  }
  return out;
}

function addZeroGrouping(intStr, sep, width) {
  if (!sep) return intStr.padStart(width, '0');
  let res = intStr;
  while (res.length < width) {
    // Only add digit if adding group sep won't overshoot improperly
    const remaining = width - res.length;
    const rawDigits = res.replaceAll(sep, '');
    if (rawDigits.length > 0 && rawDigits.length % 3 === 0 && remaining >= 2) {
      res = sep + res;
    } else {
      res = '0' + res;
    }
  }
  return res;
}

function parseFormatSpec(spec) {
  // [[fill]align][sign][z][#][0][width][grouping_option][.precision][type]
  const re = /^(?:(.)?([<>=^]))?([+\- ])?(z)?(#)?(0)?(\d+)?([_,])?(?:\.(\d+))?([bcdeEfFgGnosxX%])?$/;
  const m = re.exec(spec);
  if (!m) {
    const e = new Error(`Invalid format specifier '${spec}'`);
    e.pyType = 'ValueError';
    throw e;
  }
  return {
    fill: m[1] || '',
    align: m[2] || '',
    sign: m[3] || '-',
    z: !!m[4],
    alt: !!m[5],
    zero: !!m[6],
    width: m[7] ? parseInt(m[7], 10) : 0,
    grouping: m[8] || '',
    precision: m[9] !== undefined ? parseInt(m[9], 10) : null,
    type: m[10] || '',
  };
}

function applyAlignment(signStr, body, spec, defaultAlign) {
  const fill = spec.fill || (spec.zero && !spec.align ? '0' : ' ');
  const align = spec.align || (spec.zero ? '=' : defaultAlign);
  const totalLen = signStr.length + body.length;
  const padLen = Math.max(0, spec.width - totalLen);
  if (padLen === 0) return signStr + body;
  if (align === '<') return signStr + body + fill.repeat(padLen);
  if (align === '>') return fill.repeat(padLen) + signStr + body;
  if (align === '=') return signStr + fill.repeat(padLen) + body;
  if (align === '^') {
    const left = Math.floor(padLen / 2);
    const right = padLen - left;
    return fill.repeat(left) + signStr + body + fill.repeat(right);
  }
  return signStr + body;
}

export function pyFormatStr(str, specStr) {
  if (!specStr) return str;
  const spec = parseFormatSpec(specStr);
  if (spec.type && spec.type !== 's') {
    const e = new Error(`Unknown format code '${spec.type}' for object of type 'str'`);
    e.pyType = 'ValueError';
    throw e;
  }
  let out = str;
  if (spec.precision !== null) {
    // Slice by unicode code points
    const cps = Array.from(out);
    if (cps.length > spec.precision) out = cps.slice(0, spec.precision).join('');
  }
  return applyAlignment('', out, { ...spec, zero: false }, '<');
}

export function pyFormatInt(val, specStr) {
  if (!specStr) return val.toString();
  const spec = parseFormatSpec(specStr);
  if (spec.precision !== null) {
    const e = new Error(`Precision not allowed in integer format specifier`);
    e.pyType = 'ValueError';
    throw e;
  }
  const type = spec.type || 'd';
  if ('eEfFgG%'.includes(type)) {
    const f = Number(val);
    if (!Number.isFinite(f)) {
      const e = new Error('int too large to convert to float');
      e.pyType = 'OverflowError';
      throw e;
    }
    return pyFormatFloat(f, specStr);
  }
  const neg = val < 0n;
  const abs = neg ? -val : val;
  let prefix = '';
  let digits = '';
  if (type === 'c') {
    if (val < 0n || val > 0x10ffffn) {
      const e = new Error('%c arg not in range(0x110000)');
      e.pyType = 'OverflowError';
      throw e;
    }
    return applyAlignment('', String.fromCodePoint(Number(val)), { ...spec, zero: false }, '>');
  } else if (type === 'd' || type === 'n') {
    digits = abs.toString(10);
  } else if (type === 'b') {
    digits = abs.toString(2);
    if (spec.alt) prefix = '0b';
  } else if (type === 'o') {
    digits = abs.toString(8);
    if (spec.alt) prefix = '0o';
  } else if (type === 'x' || type === 'X') {
    digits = abs.toString(16);
    if (type === 'X') digits = digits.toUpperCase();
    if (spec.alt) prefix = type === 'X' ? '0X' : '0x';
  } else {
    const e = new Error(`Unknown format code '${type}' for object of type 'int'`);
    e.pyType = 'ValueError';
    throw e;
  }

  let signStr = '';
  if (neg) signStr = '-';
  else if (spec.sign === '+') signStr = '+';
  else if (spec.sign === ' ') signStr = ' ';
  signStr += prefix;

  if (spec.grouping) {
    const groupSize = (type === 'd' || type === 'n') ? 3 : 4;
    const sep = spec.grouping;
    const addG = (s) => {
      if (s.length <= groupSize) return s;
      let o = '';
      let c = 0;
      for (let i = s.length - 1; i >= 0; i--) {
        if (c === groupSize) { o = sep + o; c = 0; }
        o = s[i] + o;
        c++;
      }
      return o;
    };
    if (spec.zero && !spec.align && spec.width > signStr.length + addG(digits).length) {
      let target = spec.width - signStr.length;
      let res = addG(digits);
      while (res.length < target) {
        const raw = res.replaceAll(sep, '');
        if (raw.length % groupSize === 0 && target - res.length >= 2) {
          res = sep + res;
        } else {
          res = '0' + res;
        }
      }
      return signStr + res;
    }
    digits = addG(digits);
  }
  return applyAlignment(signStr, digits, spec, '>');
}

export function pyFormatFloat(val, specStr) {
  if (!specStr) return pyFloatStr(val);
  const spec = parseFormatSpec(specStr);
  const type = spec.type || '';
  if ('bcdoxX'.includes(type) && type !== '') {
    const e = new Error(`Unknown format code '${type}' for object of type 'float'`);
    e.pyType = 'ValueError';
    throw e;
  }
  let x = val;
  if (type === '%') x = val * 100;
  let isNeg = x < 0 || Object.is(x, -0);
  if (spec.z && x === 0) {
    isNeg = false;
    x = 0;
  }
  const upper = type === 'E' || type === 'F' || type === 'G';

  let signStr = '';
  if (Number.isNaN(x)) {
    signStr = spec.sign === '+' ? '+' : (spec.sign === ' ' ? ' ' : '');
    return applyAlignment(signStr, upper ? 'NAN' : 'nan', { ...spec, zero: false }, '>');
  }
  if (isNeg) signStr = '-';
  else if (spec.sign === '+') signStr = '+';
  else if (spec.sign === ' ') signStr = ' ';

  if (!Number.isFinite(x)) {
    return applyAlignment(signStr, upper ? 'INF' : 'inf', { ...spec, zero: false }, '>');
  }

  let body = '';
  const prec = spec.precision !== null ? spec.precision : 6;

  if (type === '' && spec.precision === null) {
    // Default float presentation (like str(float))
    let s = pyFloatStr(Math.abs(x));
    const eIdx = s.indexOf('e');
    if (eIdx !== -1) {
      let intPart = s.slice(0, eIdx);
      const expPart = s.slice(eIdx);
      if (spec.alt && !intPart.includes('.')) intPart += '.';
      body = intPart + expPart;
    } else {
      const dot = s.indexOf('.');
      const ip = dot === -1 ? s : s.slice(0, dot);
      const fp = dot === -1 ? '' : s.slice(dot + 1);
      body = (spec.grouping ? addGrouping(ip, spec.grouping) : ip) + (dot !== -1 ? '.' + fp : (spec.alt ? '.' : ''));
    }
  } else if (type === 'f' || type === 'F' || type === '%') {
    const { intDigits, fracDigits } = formatFloatFixed(Math.abs(x), prec);
    const ip = spec.grouping ? addGrouping(intDigits, spec.grouping) : intDigits;
    body = ip + (prec > 0 || spec.alt ? '.' + fracDigits : '') + (type === '%' ? '%' : '');
  } else if (type === 'e' || type === 'E') {
    const { lead, frac, exp } = formatFloatSci(Math.abs(x), prec);
    const expSign = exp >= 0 ? '+' : '-';
    const expDigits = Math.abs(exp).toString().padStart(2, '0');
    body = lead + (prec > 0 || spec.alt ? '.' + frac : '') + (upper ? 'E' : 'e') + expSign + expDigits;
  } else {
    // g, G, n, or '' with explicit precision
    const p = spec.precision !== null ? Math.max(1, spec.precision) : 6;
    const { lead, frac, exp } = formatFloatSci(Math.abs(x), p - 1);
    if (exp >= -4 && exp < p) {
      const fixedPrec = Math.max(0, p - 1 - exp);
      const { intDigits, fracDigits } = formatFloatFixed(Math.abs(x), fixedPrec);
      let fp = fracDigits;
      if (!spec.alt) fp = fp.replace(/0+$/, '');
      const ip = spec.grouping ? addGrouping(intDigits, spec.grouping) : intDigits;
      body = ip + (fp.length > 0 || spec.alt ? '.' + fp : '');
    } else {
      let fp = frac;
      if (!spec.alt) fp = fp.replace(/0+$/, '');
      const expSign = exp >= 0 ? '+' : '-';
      const expDigits = Math.abs(exp).toString().padStart(2, '0');
      body = lead + (fp.length > 0 || spec.alt ? '.' + fp : '') + (upper ? 'E' : 'e') + expSign + expDigits;
    }
  }

  if (spec.grouping && spec.zero && !spec.align && !body.includes('e') && !body.includes('E')) {
    const dot = body.indexOf('.');
    const rawInt = (dot === -1 ? body : body.slice(0, dot)).replaceAll(spec.grouping, '');
    const rest = dot === -1 ? '' : body.slice(dot);
    const target = Math.max(0, spec.width - signStr.length - rest.length);
    const paddedInt = addZeroGrouping(rawInt, spec.grouping, target);
    return signStr + paddedInt + rest;
  }
  return applyAlignment(signStr, body, spec, '>');
}
