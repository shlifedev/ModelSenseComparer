// Port type system, natural conversions, GLSL casting, and color palette.

export const PORT_TYPES = ['float', 'vec2', 'vec3', 'vec4'];

export const TYPE_DIM = {
  float: 1,
  vec2: 2,
  vec3: 3,
  vec4: 4,
  gen: 0,
};

export const DIM_TO_TYPE = {
  1: 'float',
  2: 'vec2',
  3: 'vec3',
  4: 'vec4',
};

export const TYPE_COLORS = {
  float: '#38bdf8', // sky cyan
  vec2: '#34d399',  // emerald
  vec3: '#fbbf24',  // amber gold
  vec4: '#f472b6',  // magenta rose
  gen: '#a78bfa',   // violet (dynamic)
};

export const TYPE_LABELS = {
  float: 'float',
  vec2: 'vec2',
  vec3: 'vec3',
  vec4: 'vec4',
  gen: 'any',
};

export const CATEGORY_META = {
  math: { id: 'math', label: '수학', labelEn: 'Math', color: '#3b82f6' },
  vector: { id: 'vector', label: '벡터', labelEn: 'Vector', color: '#10b981' },
  noise: { id: 'noise', label: '노이즈·패턴', labelEn: 'Noise', color: '#8b5cf6' },
  uv: { id: 'uv', label: 'UV·지오메트리', labelEn: 'UV / Geo', color: '#14b8a6' },
  time: { id: 'time', label: '시간', labelEn: 'Time', color: '#06b6d4' },
  color: { id: 'color', label: '색상', labelEn: 'Color', color: '#ec4899' },
  lighting: { id: 'lighting', label: '조명·표면', labelEn: 'Lighting', color: '#f59e0b' },
  special: { id: 'special', label: '특수·출력', labelEn: 'Special', color: '#f97316' },
};

/**
 * Format a finite JS number as a valid GLSL ES 3.00 float literal.
 * Always contains a decimal point and never emits NaN/Infinity/scientific notation.
 */
export function fmtFloat(value) {
  let n = Number(value);
  if (!Number.isFinite(n)) n = 0;
  if (Math.abs(n) < 1e-6) return '0.0';
  if (Math.abs(n) > 1e7) n = Math.sign(n) * 1e7;
  let s = n.toFixed(4);
  s = s.replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '.0');
  if (!s.includes('.')) s += '.0';
  if (s === '-0.0') s = '0.0';
  return s;
}

export function fmtVec(type, val) {
  if (type === 'float') return fmtFloat(Array.isArray(val) ? val[0] : val);
  const dim = TYPE_DIM[type] || 1;
  const arr = Array.isArray(val) ? val : [val ?? 0, val ?? 0, val ?? 0, 1];
  const parts = [];
  for (let i = 0; i < dim; i++) {
    const def = i === 3 ? 1 : 0;
    parts.push(fmtFloat(arr[i] ?? def));
  }
  return `${type}(${parts.join(', ')})`;
}

export function defaultForType(type) {
  switch (type) {
    case 'vec2': return [0, 0];
    case 'vec3': return [0, 0, 0];
    case 'vec4': return [0, 0, 0, 1];
    default: return 0;
  }
}

/**
 * Check whether an output port of type `fromType` can naturally connect to an
 * input port definition `toPort` (which may specify `type`, `strict`, `allowedTypes`).
 * Returns `{ ok: boolean, cast?: string, reason?: string }`.
 */
export function canConnectTypes(fromType, toPort) {
  const toType = typeof toPort === 'string' ? toPort : toPort.type;
  const strict = typeof toPort === 'object' && !!toPort.strict;
  const allowed = typeof toPort === 'object' ? toPort.allowedTypes : null;

  if (allowed && allowed.length > 0) {
    if (fromType === 'gen') return { ok: true, cast: 'dynamic' };
    if (allowed.includes(fromType)) return { ok: true, cast: 'exact' };
    return {
      ok: false,
      reason: `${toPort.name || '이 포트'}은(는) ${allowed.join(' / ')} 타입만 연결할 수 있어요 (현재: ${fromType}).`,
    };
  }

  if (fromType === toType) return { ok: true, cast: 'exact' };
  if (toType === 'gen') return { ok: true, cast: 'dynamic' };

  if (strict) {
    if (fromType === 'gen') return { ok: true, cast: 'dynamic' };
    return {
      ok: false,
      reason: `${toPort.name || '이 포트'}은(는) 엄격한 ${toType} 입력이라 ${fromType}을(를) 직접 연결할 수 없어요.`,
    };
  }

  if (fromType === 'gen') return { ok: true, cast: 'dynamic' };

  // Natural automatic conversions:
  // 1) Scalar broadcast: float -> vec2, vec3, vec4
  if (fromType === 'float' && (toType === 'vec2' || toType === 'vec3' || toType === 'vec4')) {
    return { ok: true, cast: 'broadcast' };
  }
  // 2) 2D <-> 3D coordinate projection/padding
  if (fromType === 'vec2' && toType === 'vec3') return { ok: true, cast: 'pad' };
  if (fromType === 'vec3' && toType === 'vec2') return { ok: true, cast: 'truncate' };
  // 3) RGB <-> RGBA alpha padding/stripping
  if (fromType === 'vec3' && toType === 'vec4') return { ok: true, cast: 'pad' };
  if (fromType === 'vec4' && toType === 'vec3') return { ok: true, cast: 'truncate' };

  // Blocked conversions with clear, actionable guidance:
  if (toType === 'float') {
    return {
      ok: false,
      reason: `${fromType} → float는 채널 손실이 발생해 자동 변환되지 않아요. Split 또는 Length 노드를 거쳐 연결하세요.`,
    };
  }
  if (fromType === 'vec2' && toType === 'vec4') {
    return {
      ok: false,
      reason: `vec2 → vec4는 차원 차이가 커서 자동 변환되지 않아요. Combine 또는 Vec4 노드를 사용하세요.`,
    };
  }
  if (fromType === 'vec4' && toType === 'vec2') {
    return {
      ok: false,
      reason: `vec4 → vec2는 채널 손실이 커서 자동 변환되지 않아요. Split 또는 Swizzle 노드를 사용하세요.`,
    };
  }

  return {
    ok: false,
    reason: `${fromType} 타입을 ${toType} 포트에 연결할 수 없어요.`,
  };
}

/**
 * Emit a GLSL ES 3.00 expression casting `expr` from `fromType` to `toType`.
 * Handles all concrete combinations safely so compiler output is always valid GLSL.
 */
export function castExpr(expr, fromType, toType) {
  if (!fromType || !toType || fromType === toType || toType === 'gen') return expr;
  const wrapped = /^[a-zA-Z0-9_.\[\]]+$/.test(expr) ? expr : `(${expr})`;

  if (fromType === 'float') {
    if (toType === 'vec2') return `vec2(${expr})`;
    if (toType === 'vec3') return `vec3(${expr})`;
    if (toType === 'vec4') return `vec4(${expr})`;
  }
  if (fromType === 'vec2') {
    if (toType === 'float') return `${wrapped}.x`;
    if (toType === 'vec3') return `vec3(${expr}, 0.0)`;
    if (toType === 'vec4') return `vec4(${expr}, 0.0, 1.0)`;
  }
  if (fromType === 'vec3') {
    if (toType === 'float') return `${wrapped}.x`;
    if (toType === 'vec2') return `${wrapped}.xy`;
    if (toType === 'vec4') return `vec4(${expr}, 1.0)`;
  }
  if (fromType === 'vec4') {
    if (toType === 'float') return `${wrapped}.x`;
    if (toType === 'vec2') return `${wrapped}.xy`;
    if (toType === 'vec3') return `${wrapped}.xyz`;
  }
  return expr;
}

/**
 * Resolve concrete dynamic vector type from an array of input types.
 */
export function resolveGenType(types, minDim = 1) {
  let maxDim = minDim;
  for (const t of types) {
    const d = TYPE_DIM[t] || 0;
    if (d > maxDim) maxDim = d;
  }
  return DIM_TO_TYPE[Math.min(4, Math.max(1, maxDim))];
}

/**
 * Parse hex color string (#rrggbb) into [r, g, b] in 0..1.
 */
export function hexToRgb(hex) {
  if (Array.isArray(hex)) return [hex[0] ?? 0, hex[1] ?? 0, hex[2] ?? 0];
  const s = String(hex || '#ffffff').replace('#', '').trim();
  const full = s.length === 3 ? s.split('').map(c => c + c).join('') : s.padEnd(6, '0');
  const num = parseInt(full.slice(0, 6), 16);
  if (Number.isNaN(num)) return [1, 1, 1];
  return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}

export function rgbToHex(rgb) {
  const c = (v) => Math.max(0, Math.min(255, Math.round((v ?? 0) * 255))).toString(16).padStart(2, '0');
  return `#${c(rgb[0])}${c(rgb[1])}${c(rgb[2])}`;
}
