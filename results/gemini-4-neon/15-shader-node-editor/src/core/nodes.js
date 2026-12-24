// Catalog of 70+ Shader Graph node definitions across Math, Vector, Noise,
// UV/Geometry, Time, Color, Lighting, and Special/Output categories.

import { castExpr, fmtFloat, fmtVec, hexToRgb, resolveGenType, DIM_TO_TYPE } from './types.js';

const defs = [];
function reg(def) {
  defs.push(def);
  return def;
}

// Helper for binary polymorphic math nodes
function regBinMath(type, title, titleKo, keywords, exprFn, defaults = [0, 0]) {
  return reg({
    type,
    title,
    titleKo,
    category: 'math',
    keywords,
    inputs: [
      { id: 'a', name: 'A', type: 'gen', default: defaults[0] },
      { id: 'b', name: 'B', type: 'gen', default: defaults[1] },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'gen' }],
    resolveTypes(inTypes) {
      const t = resolveGenType([inTypes.a, inTypes.b]);
      return { inputs: { a: t, b: t }, outputs: { out: t } };
    },
    emit(ctx) {
      const t = ctx.resolved.outputs.out;
      const a = ctx.in('a', t);
      const b = ctx.in('b', t);
      const v = ctx.emitVar(t, exprFn(a, b, t));
      return { out: v };
    },
  });
}

// Helper for unary polymorphic math nodes
function regUnaryMath(type, title, titleKo, keywords, exprFn, defA = 0) {
  return reg({
    type,
    title,
    titleKo,
    category: 'math',
    keywords,
    inputs: [{ id: 'a', name: 'In', type: 'gen', default: defA }],
    outputs: [{ id: 'out', name: 'Out', type: 'gen' }],
    resolveTypes(inTypes) {
      const t = resolveGenType([inTypes.a]);
      return { inputs: { a: t }, outputs: { out: t } };
    },
    emit(ctx) {
      const t = ctx.resolved.outputs.out;
      const a = ctx.in('a', t);
      const v = ctx.emitVar(t, exprFn(a, t));
      return { out: v };
    },
  });
}

// ============================================================================
// 1. MATH NODES (23)
// ============================================================================

reg({
  type: 'Float',
  title: 'Float',
  titleKo: '실수 (Float)',
  category: 'math',
  keywords: ['number', 'scalar', 'constant', 'value', '숫자', '상수', '실수'],
  inputs: [],
  outputs: [{ id: 'out', name: 'Out', type: 'float' }],
  params: [{ id: 'value', label: '값', kind: 'float', default: 0.5, min: -10, max: 10, step: 0.01 }],
  emit(ctx) {
    const v = ctx.emitVar('float', fmtFloat(ctx.param('value', 0.5)));
    return { out: v };
  },
});

regBinMath('Add', 'Add', '더하기 (Add)', ['plus', 'sum', '더하기', '합'], (a, b) => `${a} + ${b}`, [0, 0]);
regBinMath('Subtract', 'Subtract', '빼기 (Subtract)', ['minus', 'diff', '빼기', '차'], (a, b) => `${a} - ${b}`, [1, 0]);
regBinMath('Multiply', 'Multiply', '곱하기 (Multiply)', ['mul', 'scale', '곱하기', '배율'], (a, b) => `${a} * ${b}`, [1, 1]);
regBinMath('Divide', 'Divide', '나누기 (Divide)', ['div', '나누기'], (a, b, t) => `${a} / (max(abs(${b}), ${castExpr('0.0001', 'float', t)}) * sign(${b} + ${castExpr('0.00001', 'float', t)}))`, [1, 1]);
regBinMath('Power', 'Power', '거듭제곱 (Power)', ['pow', 'exp', '제곱', '감마'], (a, b, t) => `pow(max(abs(${a}), ${castExpr('0.0001', 'float', t)}), ${b})`, [0.5, 2]);
regBinMath('Mod', 'Modulo', '나머지 (Mod)', ['mod', 'repeat', '나머지'], (a, b, t) => `mod(${a}, max(abs(${b}), ${castExpr('0.0001', 'float', t)}))`, [0.5, 1]);
regBinMath('Min', 'Min', '최솟값 (Min)', ['minimum', '최소'], (a, b) => `min(${a}, ${b})`, [0, 1]);
regBinMath('Max', 'Max', '최댓값 (Max)', ['maximum', '최대'], (a, b) => `max(${a}, ${b})`, [0, 1]);

regUnaryMath('Sqrt', 'Sqrt', '제곱근 (Sqrt)', ['root', '제곱근'], (a, t) => `sqrt(max(${a}, ${castExpr('0.0', 'float', t)}))`, 0.5);
regUnaryMath('Abs', 'Abs', '절댓값 (Abs)', ['absolute', '절댓값'], (a) => `abs(${a})`, 0);
regUnaryMath('Negate', 'Negate', '부호 반전 (Negate)', ['neg', 'invert', '반전'], (a) => `-(${a})`, 1);
regUnaryMath('OneMinus', 'One Minus', '1 - X (OneMinus)', ['invert', '반전', '여집합'], (a, t) => `${castExpr('1.0', 'float', t)} - ${a}`, 0.5);
regUnaryMath('Sin', 'Sine', '사인 (Sin)', ['wave', 'trig', '사인', '파동'], (a) => `sin(${a})`, 0);
regUnaryMath('Cos', 'Cosine', '코사인 (Cos)', ['wave', 'trig', '코사인'], (a) => `cos(${a})`, 0);
regUnaryMath('Fract', 'Fract', '소수부 (Fract)', ['repeat', 'fractional', '소수', '반복'], (a) => `fract(${a})`, 0.5);
regUnaryMath('Floor', 'Floor', '내림 (Floor)', ['step', 'quantize', '내림', '계단'], (a) => `floor(${a})`, 0.5);
regUnaryMath('Saturate', 'Saturate', '0~1 클램프 (Saturate)', ['clamp01', '포화', '제한'], (a, t) => `clamp(${a}, ${castExpr('0.0', 'float', t)}, ${castExpr('1.0', 'float', t)})`, 0.5);

reg({
  type: 'Clamp',
  title: 'Clamp',
  titleKo: '범위 제한 (Clamp)',
  category: 'math',
  keywords: ['limit', 'range', '제한', '클램프'],
  inputs: [
    { id: 'x', name: 'In', type: 'gen', default: 0.5 },
    { id: 'min', name: 'Min', type: 'gen', default: 0 },
    { id: 'max', name: 'Max', type: 'gen', default: 1 },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'gen' }],
  resolveTypes(inTypes) {
    const t = resolveGenType([inTypes.x, inTypes.min, inTypes.max]);
    return { inputs: { x: t, min: t, max: t }, outputs: { out: t } };
  },
  emit(ctx) {
    const t = ctx.resolved.outputs.out;
    const v = ctx.emitVar(t, `clamp(${ctx.in('x', t)}, ${ctx.in('min', t)}, ${ctx.in('max', t)})`);
    return { out: v };
  },
});

reg({
  type: 'Step',
  title: 'Step',
  titleKo: '스텝 (Step)',
  category: 'math',
  keywords: ['threshold', 'mask', 'cutout', '임계값', '마스크', '스텝'],
  inputs: [
    { id: 'edge', name: 'Edge', type: 'gen', default: 0.5 },
    { id: 'x', name: 'In', type: 'gen', default: 0.5 },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'gen' }],
  resolveTypes(inTypes) {
    const t = resolveGenType([inTypes.edge, inTypes.x]);
    return { inputs: { edge: t, x: t }, outputs: { out: t } };
  },
  emit(ctx) {
    const t = ctx.resolved.outputs.out;
    const v = ctx.emitVar(t, `step(${ctx.in('edge', t)}, ${ctx.in('x', t)})`);
    return { out: v };
  },
});

reg({
  type: 'Smoothstep',
  title: 'Smoothstep',
  titleKo: '부드러운 스텝 (Smoothstep)',
  category: 'math',
  keywords: ['feather', 'edge', 'falloff', '경계', '스무스스텝'],
  inputs: [
    { id: 'edge0', name: 'Edge0', type: 'gen', default: 0.2 },
    { id: 'edge1', name: 'Edge1', type: 'gen', default: 0.8 },
    { id: 'x', name: 'In', type: 'gen', default: 0.5 },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'gen' }],
  resolveTypes(inTypes) {
    const t = resolveGenType([inTypes.edge0, inTypes.edge1, inTypes.x]);
    return { inputs: { edge0: t, edge1: t, x: t }, outputs: { out: t } };
  },
  emit(ctx) {
    const t = ctx.resolved.outputs.out;
    const v = ctx.emitVar(t, `smoothstep(${ctx.in('edge0', t)}, ${ctx.in('edge1', t)}, ${ctx.in('x', t)})`);
    return { out: v };
  },
});

reg({
  type: 'Lerp',
  title: 'Lerp (Mix)',
  titleKo: '선형 보간 (Lerp)',
  category: 'math',
  keywords: ['mix', 'blend', 'interpolate', '보간', '혼합', '러프'],
  inputs: [
    { id: 'a', name: 'A', type: 'gen', default: 0 },
    { id: 'b', name: 'B', type: 'gen', default: 1 },
    { id: 't', name: 'T', type: 'gen', default: 0.5 },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'gen' }],
  resolveTypes(inTypes) {
    const t = resolveGenType([inTypes.a, inTypes.b, inTypes.t]);
    const tType = inTypes.t === 'float' ? 'float' : t;
    return { inputs: { a: t, b: t, t: tType }, outputs: { out: t } };
  },
  emit(ctx) {
    const t = ctx.resolved.outputs.out;
    const tType = ctx.resolved.inputs.t;
    const v = ctx.emitVar(t, `mix(${ctx.in('a', t)}, ${ctx.in('b', t)}, ${ctx.in('t', tType)})`);
    return { out: v };
  },
});

reg({
  type: 'Remap',
  title: 'Remap',
  titleKo: '범위 재매핑 (Remap)',
  category: 'math',
  keywords: ['range', 'map', 'normalize', '재매핑', '범위'],
  inputs: [
    { id: 'x', name: 'In', type: 'gen', default: 0.5 },
    { id: 'inMin', name: 'InMin', type: 'float', default: 0 },
    { id: 'inMax', name: 'InMax', type: 'float', default: 1 },
    { id: 'outMin', name: 'OutMin', type: 'float', default: 0 },
    { id: 'outMax', name: 'OutMax', type: 'float', default: 1 },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'gen' }],
  params: [{ id: 'clampOut', label: '출력 클램프', kind: 'bool', default: false }],
  resolveTypes(inTypes) {
    const t = resolveGenType([inTypes.x]);
    return {
      inputs: { x: t, inMin: 'float', inMax: 'float', outMin: 'float', outMax: 'float' },
      outputs: { out: t },
    };
  },
  emit(ctx) {
    const t = ctx.resolved.outputs.out;
    const x = ctx.in('x', t);
    const i0 = ctx.in('inMin', 'float');
    const i1 = ctx.in('inMax', 'float');
    const o0 = ctx.in('outMin', 'float');
    const o1 = ctx.in('outMax', 'float');
    const denom = `((abs((${i1}) - (${i0})) < 0.0001) ? 0.0001 : ((${i1}) - (${i0})))`;
    let frac = `(${x} - ${castExpr(i0, 'float', t)}) / ${castExpr(denom, 'float', t)}`;
    if (ctx.param('clampOut', false)) {
      frac = `clamp(${frac}, ${castExpr('0.0', 'float', t)}, ${castExpr('1.0', 'float', t)})`;
    }
    const expr = `${castExpr(o0, 'float', t)} + (${frac}) * ${castExpr(`((${o1}) - (${o0}))`, 'float', t)}`;
    return { out: ctx.emitVar(t, expr) };
  },
});

// ============================================================================
// 2. VECTOR NODES (12)
// ============================================================================

reg({
  type: 'Vec2',
  title: 'Vector 2',
  titleKo: '2D 벡터 (Vec2)',
  category: 'vector',
  keywords: ['vec2', 'xy', 'pair', '벡터'],
  inputs: [],
  outputs: [{ id: 'out', name: 'Out', type: 'vec2' }],
  params: [
    { id: 'x', label: 'X', kind: 'float', default: 1, min: -20, max: 20, step: 0.05 },
    { id: 'y', label: 'Y', kind: 'float', default: 1, min: -20, max: 20, step: 0.05 },
  ],
  emit(ctx) {
    return { out: ctx.emitVar('vec2', fmtVec('vec2', [ctx.param('x', 1), ctx.param('y', 1)])) };
  },
});

reg({
  type: 'Vec3',
  title: 'Vector 3',
  titleKo: '3D 벡터 (Vec3)',
  category: 'vector',
  keywords: ['vec3', 'xyz', 'dir', '방향', '벡터'],
  inputs: [],
  outputs: [{ id: 'out', name: 'Out', type: 'vec3' }],
  params: [
    { id: 'x', label: 'X', kind: 'float', default: 0.4, min: -10, max: 10, step: 0.05 },
    { id: 'y', label: 'Y', kind: 'float', default: 0.8, min: -10, max: 10, step: 0.05 },
    { id: 'z', label: 'Z', kind: 'float', default: 0.5, min: -10, max: 10, step: 0.05 },
  ],
  emit(ctx) {
    return { out: ctx.emitVar('vec3', fmtVec('vec3', [ctx.param('x', 0.4), ctx.param('y', 0.8), ctx.param('z', 0.5)])) };
  },
});

reg({
  type: 'Vec4',
  title: 'Vector 4',
  titleKo: '4D 벡터 (Vec4)',
  category: 'vector',
  keywords: ['vec4', 'xyzw', 'rgba', '벡터'],
  inputs: [],
  outputs: [{ id: 'out', name: 'Out', type: 'vec4' }],
  params: [
    { id: 'x', label: 'X', kind: 'float', default: 1, min: -10, max: 10, step: 0.05 },
    { id: 'y', label: 'Y', kind: 'float', default: 1, min: -10, max: 10, step: 0.05 },
    { id: 'z', label: 'Z', kind: 'float', default: 1, min: -10, max: 10, step: 0.05 },
    { id: 'w', label: 'W', kind: 'float', default: 1, min: -10, max: 10, step: 0.05 },
  ],
  emit(ctx) {
    return {
      out: ctx.emitVar('vec4', fmtVec('vec4', [ctx.param('x', 1), ctx.param('y', 1), ctx.param('z', 1), ctx.param('w', 1)])),
    };
  },
});

reg({
  type: 'Combine',
  title: 'Combine',
  titleKo: '채널 합치기 (Combine)',
  category: 'vector',
  keywords: ['make', 'pack', 'rgba', 'xyzw', '합치기', '결합'],
  inputs: [
    { id: 'r', name: 'R / X', type: 'float', default: 0 },
    { id: 'g', name: 'G / Y', type: 'float', default: 0 },
    { id: 'b', name: 'B / Z', type: 'float', default: 0 },
    { id: 'a', name: 'A / W', type: 'float', default: 1 },
  ],
  outputs: [
    { id: 'rg', name: 'RG', type: 'vec2' },
    { id: 'rgb', name: 'RGB', type: 'vec3' },
    { id: 'rgba', name: 'RGBA', type: 'vec4' },
  ],
  emit(ctx) {
    const r = ctx.in('r', 'float');
    const g = ctx.in('g', 'float');
    const b = ctx.in('b', 'float');
    const a = ctx.in('a', 'float');
    const v4 = ctx.emitVar('vec4', `vec4(${r}, ${g}, ${b}, ${a})`);
    return { rg: `${v4}.xy`, rgb: `${v4}.xyz`, rgba: v4 };
  },
});

reg({
  type: 'Split',
  title: 'Split',
  titleKo: '채널 분리 (Split)',
  category: 'vector',
  keywords: ['separate', 'break', 'channel', 'rgba', '분리', '채널'],
  inputs: [
    { id: 'in', name: 'In', type: 'vec4', allowedTypes: ['vec2', 'vec3', 'vec4'], default: [0, 0, 0, 1] },
  ],
  outputs: [
    { id: 'r', name: 'R / X', type: 'float' },
    { id: 'g', name: 'G / Y', type: 'float' },
    { id: 'b', name: 'B / Z', type: 'float' },
    { id: 'a', name: 'A / W', type: 'float' },
    { id: 'rg', name: 'RG', type: 'vec2' },
    { id: 'rgb', name: 'RGB', type: 'vec3' },
  ],
  resolveTypes(inTypes) {
    const t = inTypes.in || 'vec4';
    return { inputs: { in: t }, outputs: { r: 'float', g: 'float', b: 'float', a: 'float', rg: 'vec2', rgb: 'vec3' } };
  },
  emit(ctx) {
    const inT = ctx.resolved.inputs.in;
    const raw = ctx.in('in', inT);
    const v4 = ctx.emitVar('vec4', castExpr(raw, inT, 'vec4'));
    return {
      r: `${v4}.x`,
      g: `${v4}.y`,
      b: `${v4}.z`,
      a: `${v4}.w`,
      rg: `${v4}.xy`,
      rgb: `${v4}.xyz`,
    };
  },
});

function cleanSwizzleMask(mask) {
  const map = { r: 'x', g: 'y', b: 'z', a: 'w', x: 'x', y: 'y', z: 'z', w: 'w' };
  const chars = String(mask || 'xy')
    .toLowerCase()
    .split('')
    .map(c => map[c])
    .filter(Boolean)
    .slice(0, 4);
  return chars.length ? chars.join('') : 'xy';
}

reg({
  type: 'Swizzle',
  title: 'Swizzle',
  titleKo: '스위즐 (Swizzle)',
  category: 'vector',
  keywords: ['mask', 'reorder', 'xy', 'zyx', '스위즐', '재배열'],
  inputs: [
    { id: 'in', name: 'In', type: 'vec4', allowedTypes: ['vec2', 'vec3', 'vec4'], default: [0, 0, 0, 1] },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'gen' }],
  params: [{ id: 'mask', label: '마스크 (xyzw/rgba)', kind: 'text', default: 'xy' }],
  resolveTypes(inTypes, params) {
    const mask = cleanSwizzleMask(params?.mask);
    const outT = DIM_TO_TYPE[mask.length] || 'vec2';
    return { inputs: { in: inTypes.in || 'vec4' }, outputs: { out: outT } };
  },
  emit(ctx) {
    const mask = cleanSwizzleMask(ctx.param('mask', 'xy'));
    const inT = ctx.resolved.inputs.in;
    const outT = DIM_TO_TYPE[mask.length];
    const v4 = castExpr(ctx.in('in', inT), inT, 'vec4');
    return { out: ctx.emitVar(outT, `(${v4}).${mask}`) };
  },
});

reg({
  type: 'Dot',
  title: 'Dot Product',
  titleKo: '내적 (Dot)',
  category: 'vector',
  keywords: ['dot', 'angle', '내적'],
  inputs: [
    { id: 'a', name: 'A', type: 'vec3', allowedTypes: ['vec2', 'vec3', 'vec4'], default: [0, 1, 0] },
    { id: 'b', name: 'B', type: 'vec3', allowedTypes: ['vec2', 'vec3', 'vec4'], default: [0, 1, 0] },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'float' }],
  resolveTypes(inTypes) {
    const t = resolveGenType([inTypes.a, inTypes.b], 2);
    return { inputs: { a: t, b: t }, outputs: { out: 'float' } };
  },
  emit(ctx) {
    const t = ctx.resolved.inputs.a;
    return { out: ctx.emitVar('float', `dot(${ctx.in('a', t)}, ${ctx.in('b', t)})`) };
  },
});

reg({
  type: 'Cross',
  title: 'Cross Product',
  titleKo: '외적 (Cross)',
  category: 'vector',
  keywords: ['cross', 'perpendicular', '외적'],
  inputs: [
    { id: 'a', name: 'A', type: 'vec3', strict: true, default: [1, 0, 0] },
    { id: 'b', name: 'B', type: 'vec3', strict: true, default: [0, 1, 0] },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'vec3' }],
  emit(ctx) {
    return { out: ctx.emitVar('vec3', `cross(${ctx.in('a', 'vec3')}, ${ctx.in('b', 'vec3')})`) };
  },
});

reg({
  type: 'Normalize',
  title: 'Normalize',
  titleKo: '정규화 (Normalize)',
  category: 'vector',
  keywords: ['unit', 'direction', '정규화'],
  inputs: [
    { id: 'in', name: 'In', type: 'vec3', allowedTypes: ['vec2', 'vec3', 'vec4'], default: [0, 1, 0] },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'gen' }],
  resolveTypes(inTypes) {
    const t = resolveGenType([inTypes.in], 2);
    return { inputs: { in: t }, outputs: { out: t } };
  },
  emit(ctx) {
    const t = ctx.resolved.outputs.out;
    const x = ctx.in('in', t);
    return { out: ctx.emitVar(t, `(${x}) / max(length(${x}), 0.0001)`) };
  },
});

reg({
  type: 'Length',
  title: 'Length',
  titleKo: '벡터 길이 (Length)',
  category: 'vector',
  keywords: ['magnitude', 'size', '길이', '크기'],
  inputs: [
    { id: 'in', name: 'In', type: 'vec3', allowedTypes: ['vec2', 'vec3', 'vec4'], default: [1, 0, 0] },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'float' }],
  resolveTypes(inTypes) {
    const t = resolveGenType([inTypes.in], 2);
    return { inputs: { in: t }, outputs: { out: 'float' } };
  },
  emit(ctx) {
    const t = ctx.resolved.inputs.in;
    return { out: ctx.emitVar('float', `length(${ctx.in('in', t)})`) };
  },
});

reg({
  type: 'Distance',
  title: 'Distance',
  titleKo: '거리 (Distance)',
  category: 'vector',
  keywords: ['dist', 'gap', '거리'],
  inputs: [
    { id: 'a', name: 'A', type: 'vec2', allowedTypes: ['vec2', 'vec3', 'vec4'], default: [0, 0] },
    { id: 'b', name: 'B', type: 'vec2', allowedTypes: ['vec2', 'vec3', 'vec4'], default: [0.5, 0.5] },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'float' }],
  resolveTypes(inTypes) {
    const t = resolveGenType([inTypes.a, inTypes.b], 2);
    return { inputs: { a: t, b: t }, outputs: { out: 'float' } };
  },
  emit(ctx) {
    const t = ctx.resolved.inputs.a;
    return { out: ctx.emitVar('float', `distance(${ctx.in('a', t)}, ${ctx.in('b', t)})`) };
  },
});

reg({
  type: 'Reflect',
  title: 'Reflect',
  titleKo: '반사 벡터 (Reflect)',
  category: 'vector',
  keywords: ['mirror', 'bounce', '반사'],
  inputs: [
    { id: 'incident', name: 'Incident', type: 'vec3', strict: true, default: [0, -1, 0] },
    { id: 'normal', name: 'Normal', type: 'vec3', strict: true, default: [0, 1, 0] },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'vec3' }],
  emit(ctx) {
    return { out: ctx.emitVar('vec3', `reflect(${ctx.in('incident', 'vec3')}, normalize(${ctx.in('normal', 'vec3')}))`) };
  },
});

// ============================================================================
// 3. NOISE & PROCEDURAL NODES (7)
// ============================================================================

reg({
  type: 'ValueNoise',
  title: 'Value Noise',
  titleKo: '밸류 노이즈 (Value Noise)',
  category: 'noise',
  keywords: ['noise', 'random', 'procedural', '노이즈', '밸류'],
  inputs: [
    { id: 'uv', name: 'UV', type: 'vec2', default: null, fallbackExpr: 'vUv' },
    { id: 'scale', name: 'Scale', type: 'float', default: 6.0 },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'float' }],
  helpers: ['valueNoise2D'],
  emit(ctx) {
    const uv = ctx.in('uv', 'vec2');
    const sc = ctx.in('scale', 'float');
    return { out: ctx.emitVar('float', `valueNoise2D((${uv}) * (${sc}))`) };
  },
});

reg({
  type: 'SimplexNoise',
  title: 'Simplex Noise',
  titleKo: '심플렉스 노이즈 (Simplex)',
  category: 'noise',
  keywords: ['perlin', 'gradient', 'organic', '노이즈', '심플렉스', '펄린'],
  inputs: [
    { id: 'uv', name: 'UV', type: 'vec2', default: null, fallbackExpr: 'vUv' },
    { id: 'scale', name: 'Scale', type: 'float', default: 5.0 },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'float' }],
  helpers: ['simplexNoise2D'],
  emit(ctx) {
    const uv = ctx.in('uv', 'vec2');
    const sc = ctx.in('scale', 'float');
    return { out: ctx.emitVar('float', `simplexNoise2D((${uv}) * (${sc}))`) };
  },
});

reg({
  type: 'FBM',
  title: 'FBM Noise',
  titleKo: '프랙탈 노이즈 (FBM)',
  category: 'noise',
  keywords: ['fractal', 'turbulence', 'cloud', 'smoke', '노이즈', '프랙탈', '구름'],
  inputs: [
    { id: 'uv', name: 'UV', type: 'vec2', default: null, fallbackExpr: 'vUv' },
    { id: 'scale', name: 'Scale', type: 'float', default: 4.0 },
    { id: 'lacunarity', name: 'Lacunarity', type: 'float', default: 2.0 },
    { id: 'gain', name: 'Gain', type: 'float', default: 0.5 },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'float' }],
  params: [{ id: 'octaves', label: '옥타브', kind: 'int', default: 4, min: 1, max: 7, step: 1 }],
  helpers: ['fbm2D'],
  emit(ctx) {
    const uv = ctx.in('uv', 'vec2');
    const sc = ctx.in('scale', 'float');
    const lac = ctx.in('lacunarity', 'float');
    const gain = ctx.in('gain', 'float');
    const oct = Math.max(1, Math.min(7, Math.round(ctx.param('octaves', 4))));
    return { out: ctx.emitVar('float', `fbm2D((${uv}) * (${sc}), ${oct}, ${lac}, ${gain})`) };
  },
});

reg({
  type: 'Voronoi',
  title: 'Voronoi',
  titleKo: '보로노이 (Voronoi)',
  category: 'noise',
  keywords: ['cellular', 'caustic', 'cracks', 'water', 'lava', '보로노이', '세포', '균열', '물결'],
  inputs: [
    { id: 'uv', name: 'UV', type: 'vec2', default: null, fallbackExpr: 'vUv' },
    { id: 'scale', name: 'Scale', type: 'float', default: 5.0 },
    { id: 'angle', name: 'AngleOffset', type: 'float', default: 2.0 },
  ],
  outputs: [
    { id: 'dist', name: 'Dist (F1)', type: 'float' },
    { id: 'edge', name: 'Edge (F2-F1)', type: 'float' },
    { id: 'cell', name: 'Cell ID', type: 'float' },
  ],
  helpers: ['voronoi2D'],
  emit(ctx) {
    const uv = ctx.in('uv', 'vec2');
    const sc = ctx.in('scale', 'float');
    const ang = ctx.in('angle', 'float');
    const v = ctx.emitVar('vec3', `voronoi2D((${uv}) * (${sc}), ${ang})`);
    return { dist: `${v}.x`, edge: `${v}.y`, cell: `${v}.z` };
  },
});

reg({
  type: 'Checkerboard',
  title: 'Checkerboard',
  titleKo: '체커보드 (Checkerboard)',
  category: 'noise',
  keywords: ['grid', 'tile', 'pattern', '체커', '격자'],
  inputs: [
    { id: 'uv', name: 'UV', type: 'vec2', default: null, fallbackExpr: 'vUv' },
    { id: 'scale', name: 'Scale', type: 'float', default: 8.0 },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'float' }],
  helpers: ['checkerboard'],
  emit(ctx) {
    return { out: ctx.emitVar('float', `checkerboard(${ctx.in('uv', 'vec2')}, ${ctx.in('scale', 'float')})`) };
  },
});

reg({
  type: 'RadialGradient',
  title: 'Radial Gradient',
  titleKo: '원형 그라데이션 (Radial)',
  category: 'noise',
  keywords: ['circle', 'vignette', 'sphere', 'mask', '원형', '그라데이션'],
  inputs: [
    { id: 'uv', name: 'UV', type: 'vec2', default: null, fallbackExpr: 'vUv' },
    { id: 'center', name: 'Center', type: 'vec2', default: [0.5, 0.5] },
    { id: 'radius', name: 'Radius', type: 'float', default: 0.45 },
    { id: 'softness', name: 'Softness', type: 'float', default: 0.25 },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'float' }],
  emit(ctx) {
    const d = `distance(${ctx.in('uv', 'vec2')}, ${ctx.in('center', 'vec2')})`;
    const r = ctx.in('radius', 'float');
    const s = ctx.in('softness', 'float');
    return { out: ctx.emitVar('float', `1.0 - smoothstep(max(${r} - ${s}, 0.0), ${r} + max(${s}, 0.001), ${d})`) };
  },
});

reg({
  type: 'WavePattern',
  title: 'Wave Pattern',
  titleKo: '파동 패턴 (Wave)',
  category: 'noise',
  keywords: ['stripes', 'scanline', 'aurora', 'ripple', '파동', '스캔라인', '줄무늬'],
  inputs: [
    { id: 'uv', name: 'UV', type: 'vec2', default: null, fallbackExpr: 'vUv' },
    { id: 'freq', name: 'Frequency', type: 'float', default: 8.0 },
    { id: 'phase', name: 'Phase', type: 'float', default: 0.0 },
    { id: 'distort', name: 'Distortion', type: 'float', default: 0.2 },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'float' }],
  helpers: ['wavePattern'],
  emit(ctx) {
    return {
      out: ctx.emitVar('float', `wavePattern(${ctx.in('uv', 'vec2')}, ${ctx.in('freq', 'float')}, ${ctx.in('phase', 'float')}, ${ctx.in('distort', 'float')})`),
    };
  },
});

// ============================================================================
// 4. UV & GEOMETRY NODES (10)
// ============================================================================

reg({
  type: 'UV',
  title: 'UV',
  titleKo: 'UV 좌표 (UV)',
  category: 'uv',
  keywords: ['texcoord', 'texture', '좌표', 'uv'],
  inputs: [],
  outputs: [{ id: 'uv', name: 'UV', type: 'vec2' }],
  emit(ctx) {
    return { uv: ctx.emitVar('vec2', 'vUv') };
  },
});

reg({
  type: 'TilingOffset',
  title: 'Tiling & Offset',
  titleKo: '타일링·오프셋 (Tiling)',
  category: 'uv',
  keywords: ['scroll', 'pan', 'scale', 'uv', '타일링', '스크롤', '이동'],
  inputs: [
    { id: 'uv', name: 'UV', type: 'vec2', default: null, fallbackExpr: 'vUv' },
    { id: 'tiling', name: 'Tiling', type: 'vec2', default: [1, 1] },
    { id: 'offset', name: 'Offset', type: 'vec2', default: [0, 0] },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'vec2' }],
  emit(ctx) {
    return {
      out: ctx.emitVar('vec2', `(${ctx.in('uv', 'vec2')}) * (${ctx.in('tiling', 'vec2')}) + (${ctx.in('offset', 'vec2')})`),
    };
  },
});

reg({
  type: 'PolarCoords',
  title: 'Polar Coordinates',
  titleKo: '극좌표 (Polar UV)',
  category: 'uv',
  keywords: ['radial', 'swirl', 'angle', '극좌표'],
  inputs: [
    { id: 'uv', name: 'UV', type: 'vec2', default: null, fallbackExpr: 'vUv' },
    { id: 'center', name: 'Center', type: 'vec2', default: [0.5, 0.5] },
    { id: 'radialScale', name: 'RadialScale', type: 'float', default: 1.0 },
    { id: 'lengthScale', name: 'LengthScale', type: 'float', default: 1.0 },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'vec2' }],
  helpers: ['polarCoords'],
  emit(ctx) {
    return {
      out: ctx.emitVar('vec2', `polarCoords(${ctx.in('uv', 'vec2')}, ${ctx.in('center', 'vec2')}, ${ctx.in('radialScale', 'float')}, ${ctx.in('lengthScale', 'float')})`),
    };
  },
});

reg({
  type: 'Twirl',
  title: 'Twirl UV',
  titleKo: '소용돌이 UV (Twirl)',
  category: 'uv',
  keywords: ['vortex', 'swirl', 'distort', '소용돌이', '왜곡'],
  inputs: [
    { id: 'uv', name: 'UV', type: 'vec2', default: null, fallbackExpr: 'vUv' },
    { id: 'center', name: 'Center', type: 'vec2', default: [0.5, 0.5] },
    { id: 'strength', name: 'Strength', type: 'float', default: 4.0 },
    { id: 'offset', name: 'Offset', type: 'vec2', default: [0, 0] },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'vec2' }],
  helpers: ['twirlUV'],
  emit(ctx) {
    return {
      out: ctx.emitVar('vec2', `twirlUV(${ctx.in('uv', 'vec2')}, ${ctx.in('center', 'vec2')}, ${ctx.in('strength', 'float')}, ${ctx.in('offset', 'vec2')})`),
    };
  },
});

reg({
  type: 'RotateUV',
  title: 'Rotate UV',
  titleKo: 'UV 회전 (Rotate UV)',
  category: 'uv',
  keywords: ['spin', 'angle', '회전'],
  inputs: [
    { id: 'uv', name: 'UV', type: 'vec2', default: null, fallbackExpr: 'vUv' },
    { id: 'center', name: 'Center', type: 'vec2', default: [0.5, 0.5] },
    { id: 'angle', name: 'Angle', type: 'float', default: 0.785 },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'vec2' }],
  helpers: ['rotate2D'],
  emit(ctx) {
    return {
      out: ctx.emitVar('vec2', `rotate2D(${ctx.in('uv', 'vec2')}, ${ctx.in('center', 'vec2')}, ${ctx.in('angle', 'float')})`),
    };
  },
});

reg({
  type: 'WorldPosition',
  title: 'World Position',
  titleKo: '월드 위치 (WorldPos)',
  category: 'uv',
  keywords: ['position', 'world', 'xyz', '위치', '월드'],
  inputs: [],
  outputs: [{ id: 'pos', name: 'Pos', type: 'vec3' }],
  emit(ctx) {
    return { pos: ctx.emitVar('vec3', ctx.stage === 'vertex' ? 'worldPos' : 'vWorldPos') };
  },
});

reg({
  type: 'ObjectPosition',
  title: 'Object Position',
  titleKo: '오브젝트 위치 (LocalPos)',
  category: 'uv',
  keywords: ['local', 'mesh', 'position', '오브젝트', '로컬'],
  inputs: [],
  outputs: [{ id: 'pos', name: 'Pos', type: 'vec3' }],
  emit(ctx) {
    return { pos: ctx.emitVar('vec3', ctx.stage === 'vertex' ? 'aPosition' : 'vLocalPos') };
  },
});

reg({
  type: 'NormalVector',
  title: 'Normal Vector',
  titleKo: '노멀 벡터 (Normal)',
  category: 'uv',
  keywords: ['surface', 'direction', '노멀', '법선'],
  inputs: [],
  outputs: [{ id: 'normal', name: 'Normal', type: 'vec3' }],
  emit(ctx) {
    return { normal: ctx.emitVar('vec3', ctx.stage === 'vertex' ? 'worldNormal' : 'normalize(vWorldNormal)') };
  },
});

reg({
  type: 'ViewDirection',
  title: 'View Direction',
  titleKo: '시선 벡터 (ViewDir)',
  category: 'uv',
  keywords: ['camera', 'eye', 'view', '카메라', '시선'],
  inputs: [],
  outputs: [{ id: 'viewDir', name: 'ViewDir', type: 'vec3' }],
  emit(ctx) {
    return { viewDir: ctx.emitVar('vec3', ctx.stage === 'vertex' ? 'normalize(uCameraPos - worldPos)' : 'normalize(uCameraPos - vWorldPos)') };
  },
});

reg({
  type: 'ScreenPosition',
  title: 'Screen Position',
  titleKo: '화면 좌표 (ScreenPos)',
  category: 'uv',
  keywords: ['screen', 'viewport', 'pixel', '화면', '스크린'],
  fragmentOnly: true,
  inputs: [],
  outputs: [{ id: 'uv', name: 'ScreenUV', type: 'vec2' }],
  emit(ctx) {
    return { uv: ctx.emitVar('vec2', 'gl_FragCoord.xy / max(uResolution, vec2(1.0))') };
  },
});

// ============================================================================
// 5. TIME NODES (3)
// ============================================================================

reg({
  type: 'Time',
  title: 'Time',
  titleKo: '시간 (Time)',
  category: 'time',
  keywords: ['animate', 'clock', 'elapsed', '시간', '애니메이션'],
  inputs: [],
  outputs: [
    { id: 'time', name: 'Time', type: 'float' },
    { id: 'sinTime', name: 'SinTime', type: 'float' },
    { id: 'cosTime', name: 'CosTime', type: 'float' },
    { id: 'halfTime', name: 'Time*0.5', type: 'float' },
  ],
  emit(ctx) {
    const t = ctx.emitVar('float', 'uTime');
    return {
      time: t,
      sinTime: `sin(${t})`,
      cosTime: `cos(${t})`,
      halfTime: `(${t} * 0.5)`,
    };
  },
});

reg({
  type: 'SinTime',
  title: 'Oscillator',
  titleKo: '사인 진동 (SinTime)',
  category: 'time',
  keywords: ['oscillate', 'pulse', 'breath', 'wave', '진동', '사인'],
  inputs: [
    { id: 'speed', name: 'Speed', type: 'float', default: 1.0 },
    { id: 'min', name: 'Min', type: 'float', default: 0.0 },
    { id: 'max', name: 'Max', type: 'float', default: 1.0 },
    { id: 'phase', name: 'Phase', type: 'float', default: 0.0 },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'float' }],
  emit(ctx) {
    const s = ctx.in('speed', 'float');
    const mn = ctx.in('min', 'float');
    const mx = ctx.in('max', 'float');
    const ph = ctx.in('phase', 'float');
    return { out: ctx.emitVar('float', `mix(${mn}, ${mx}, 0.5 + 0.5 * sin(uTime * (${s}) + (${ph})))`) };
  },
});

reg({
  type: 'Pulse',
  title: 'Pulse Wave',
  titleKo: '펄스 파형 (Pulse)',
  category: 'time',
  keywords: ['beat', 'blink', 'flash', '펄스', '깜빡임'],
  inputs: [
    { id: 'speed', name: 'Speed', type: 'float', default: 1.0 },
    { id: 'sharpness', name: 'Sharpness', type: 'float', default: 4.0 },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'float' }],
  emit(ctx) {
    const s = ctx.in('speed', 'float');
    const sh = ctx.in('sharpness', 'float');
    return { out: ctx.emitVar('float', `pow(0.5 + 0.5 * sin(uTime * (${s}) * 6.2831853), max(${sh}, 0.2))`) };
  },
});

// ============================================================================
// 6. COLOR NODES (8)
// ============================================================================

reg({
  type: 'Color',
  title: 'Color',
  titleKo: '색상 (Color)',
  category: 'color',
  keywords: ['rgb', 'rgba', 'tint', 'swatch', '색상', '컬러'],
  inputs: [],
  outputs: [
    { id: 'rgb', name: 'RGB', type: 'vec3' },
    { id: 'a', name: 'Alpha', type: 'float' },
    { id: 'rgba', name: 'RGBA', type: 'vec4' },
  ],
  params: [
    { id: 'color', label: '색상', kind: 'color', default: '#38bdf8' },
    { id: 'alpha', label: '알파', kind: 'float', default: 1.0, min: 0, max: 1, step: 0.01 },
  ],
  emit(ctx) {
    const [r, g, b] = hexToRgb(ctx.param('color', '#38bdf8'));
    const a = ctx.param('alpha', 1.0);
    const v = ctx.emitVar('vec4', fmtVec('vec4', [r, g, b, a]));
    return { rgb: `${v}.rgb`, a: `${v}.a`, rgba: v };
  },
});

export const DEFAULT_GRADIENT_STOPS = [
  { pos: 0.0, color: '#0f172a' },
  { pos: 0.45, color: '#ea580c' },
  { pos: 0.8, color: '#facc15' },
  { pos: 1.0, color: '#fef9c3' },
];

reg({
  type: 'Gradient',
  title: 'Color Gradient',
  titleKo: '컬러 그라데이션 (Gradient)',
  category: 'color',
  keywords: ['ramp', 'palette', 'colormap', 'fire', 'aurora', '그라데이션', '램프', '팔레트'],
  inputs: [{ id: 't', name: 'T', type: 'float', default: 0.5 }],
  outputs: [{ id: 'rgb', name: 'RGB', type: 'vec3' }],
  params: [{ id: 'stops', label: '색상 정지점', kind: 'gradient', default: DEFAULT_GRADIENT_STOPS }],
  emit(ctx) {
    const rawStops = Array.isArray(ctx.param('stops')) && ctx.param('stops').length >= 2
      ? ctx.param('stops')
      : DEFAULT_GRADIENT_STOPS;
    const stops = [...rawStops]
      .map(s => ({ pos: Math.max(0, Math.min(1, Number(s.pos) || 0)), color: hexToRgb(s.color) }))
      .sort((a, b) => a.pos - b.pos);
    const tVar = ctx.in('t', 'float');
    const cName = ctx.allocVar('grad');
    const lines = [];
    lines.push(`vec3 ${cName} = ${fmtVec('vec3', stops[0].color)};`);
    for (let i = 1; i < stops.length; i++) {
      const p0 = fmtFloat(stops[i - 1].pos);
      const p1 = fmtFloat(Math.max(stops[i - 1].pos + 0.001, stops[i].pos));
      const c1 = fmtVec('vec3', stops[i].color);
      lines.push(`${cName} = mix(${cName}, ${c1}, smoothstep(${p0}, ${p1}, clamp(${tVar}, 0.0, 1.0)));`);
    }
    ctx.emitBlock(lines);
    return { rgb: cName };
  },
});

reg({
  type: 'HSVtoRGB',
  title: 'HSV to RGB',
  titleKo: 'HSV → RGB',
  category: 'color',
  keywords: ['hsv', 'rainbow', 'color', '색공간'],
  inputs: [{ id: 'hsv', name: 'HSV', type: 'vec3', default: [0.55, 0.85, 0.95] }],
  outputs: [{ id: 'rgb', name: 'RGB', type: 'vec3' }],
  helpers: ['hsv2rgb'],
  emit(ctx) {
    return { rgb: ctx.emitVar('vec3', `hsv2rgb(${ctx.in('hsv', 'vec3')})`) };
  },
});

reg({
  type: 'RGBtoHSV',
  title: 'RGB to HSV',
  titleKo: 'RGB → HSV',
  category: 'color',
  keywords: ['hsv', 'color', '색공간'],
  inputs: [{ id: 'rgb', name: 'RGB', type: 'vec3', default: [0.2, 0.7, 0.95] }],
  outputs: [{ id: 'hsv', name: 'HSV', type: 'vec3' }],
  helpers: ['rgb2hsv'],
  emit(ctx) {
    return { hsv: ctx.emitVar('vec3', `rgb2hsv(${ctx.in('rgb', 'vec3')})`) };
  },
});

reg({
  type: 'HueShift',
  title: 'Hue Shift',
  titleKo: '색조 회전 (Hue Shift)',
  category: 'color',
  keywords: ['hue', 'rainbow', 'aurora', '색조', '회전'],
  inputs: [
    { id: 'color', name: 'Color', type: 'vec3', default: [0.2, 0.85, 0.65] },
    { id: 'shift', name: 'Shift', type: 'float', default: 0.25 },
  ],
  outputs: [{ id: 'rgb', name: 'RGB', type: 'vec3' }],
  helpers: ['hueShift'],
  emit(ctx) {
    return { rgb: ctx.emitVar('vec3', `hueShift(${ctx.in('color', 'vec3')}, ${ctx.in('shift', 'float')})`) };
  },
});

reg({
  type: 'BrightnessContrast',
  title: 'Brightness / Contrast',
  titleKo: '밝기·대비 (Bright/Contrast)',
  category: 'color',
  keywords: ['exposure', 'levels', '밝기', '대비'],
  inputs: [
    { id: 'color', name: 'Color', type: 'vec3', default: [0.5, 0.5, 0.5] },
    { id: 'brightness', name: 'Brightness', type: 'float', default: 0.0 },
    { id: 'contrast', name: 'Contrast', type: 'float', default: 1.2 },
  ],
  outputs: [{ id: 'rgb', name: 'RGB', type: 'vec3' }],
  emit(ctx) {
    const c = ctx.in('color', 'vec3');
    const b = ctx.in('brightness', 'float');
    const k = ctx.in('contrast', 'float');
    return { rgb: ctx.emitVar('vec3', `max(((${c}) - 0.5) * (${k}) + 0.5 + (${b}), vec3(0.0))`) };
  },
});

reg({
  type: 'Desaturate',
  title: 'Desaturate',
  titleKo: '채도 조절 (Desaturate)',
  category: 'color',
  keywords: ['grayscale', 'luma', 'saturation', '흑백', '채도', '휘도'],
  inputs: [
    { id: 'color', name: 'Color', type: 'vec3', default: [0.8, 0.4, 0.2] },
    { id: 'amount', name: 'Amount', type: 'float', default: 0.5 },
  ],
  outputs: [
    { id: 'rgb', name: 'RGB', type: 'vec3' },
    { id: 'luma', name: 'Luma', type: 'float' },
  ],
  emit(ctx) {
    const c = ctx.in('color', 'vec3');
    const a = ctx.in('amount', 'float');
    const luma = ctx.emitVar('float', `dot(${c}, vec3(0.2126, 0.7152, 0.0722))`);
    const rgb = ctx.emitVar('vec3', `mix(${c}, vec3(${luma}), clamp(${a}, 0.0, 1.0))`);
    return { rgb, luma };
  },
});

const BLEND_MODES = [
  { value: 'mix', label: 'Mix', idx: 0 },
  { value: 'multiply', label: 'Multiply', idx: 1 },
  { value: 'screen', label: 'Screen', idx: 2 },
  { value: 'overlay', label: 'Overlay', idx: 3 },
  { value: 'add', label: 'Add', idx: 4 },
  { value: 'softlight', label: 'Soft Light', idx: 5 },
];

reg({
  type: 'BlendColor',
  title: 'Blend Color',
  titleKo: '색상 블렌드 (Blend)',
  category: 'color',
  keywords: ['overlay', 'screen', 'multiply', 'add', 'composite', '블렌드', '합성'],
  inputs: [
    { id: 'base', name: 'Base', type: 'vec3', default: [0.1, 0.2, 0.4] },
    { id: 'blend', name: 'Blend', type: 'vec3', default: [0.9, 0.5, 0.2] },
    { id: 'opacity', name: 'Opacity', type: 'float', default: 0.5 },
  ],
  outputs: [{ id: 'rgb', name: 'RGB', type: 'vec3' }],
  params: [{ id: 'mode', label: '블렌드 모드', kind: 'select', default: 'screen', options: BLEND_MODES }],
  helpers: ['blendColor'],
  emit(ctx) {
    const m = BLEND_MODES.find(x => x.value === ctx.param('mode', 'screen')) || BLEND_MODES[0];
    return {
      rgb: ctx.emitVar('vec3', `blendColor(${ctx.in('base', 'vec3')}, ${ctx.in('blend', 'vec3')}, ${ctx.in('opacity', 'float')}, ${m.idx})`),
    };
  },
});

// ============================================================================
// 7. LIGHTING & SURFACE NODES (7)
// ============================================================================

reg({
  type: 'Fresnel',
  title: 'Fresnel',
  titleKo: '프레넬 (Fresnel)',
  category: 'lighting',
  keywords: ['rim', 'edge', 'glow', 'glass', 'hologram', '프레넬', '외곽광'],
  inputs: [
    { id: 'normal', name: 'Normal', type: 'vec3', default: null, fallbackExpr: 'normalize(vWorldNormal)' },
    { id: 'viewDir', name: 'ViewDir', type: 'vec3', default: null, fallbackExpr: 'normalize(uCameraPos - vWorldPos)' },
    { id: 'power', name: 'Power', type: 'float', default: 3.0 },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'float' }],
  helpers: ['fresnelTerm'],
  emit(ctx) {
    return {
      out: ctx.emitVar('float', `fresnelTerm(${ctx.in('normal', 'vec3')}, ${ctx.in('viewDir', 'vec3')}, ${ctx.in('power', 'float')})`),
    };
  },
});

reg({
  type: 'Lambert',
  title: 'Lambert Diffuse',
  titleKo: '램버트 확산광 (Lambert)',
  category: 'lighting',
  keywords: ['diffuse', 'light', 'ndl', 'shading', '조명', '확산광', '램버트'],
  inputs: [
    { id: 'normal', name: 'Normal', type: 'vec3', default: null, fallbackExpr: 'normalize(vWorldNormal)' },
    { id: 'lightDir', name: 'LightDir', type: 'vec3', default: null, fallbackExpr: 'uLightDir' },
    { id: 'ambient', name: 'Ambient', type: 'float', default: 0.15 },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'float' }],
  params: [{ id: 'halfLambert', label: 'Half-Lambert', kind: 'bool', default: false }],
  emit(ctx) {
    const n = ctx.in('normal', 'vec3');
    const l = ctx.in('lightDir', 'vec3');
    const amb = ctx.in('ambient', 'float');
    const raw = `dot(normalize(${n}), normalize(${l}))`;
    const diff = ctx.param('halfLambert', false) ? `pow(${raw} * 0.5 + 0.5, 2.0)` : `max(${raw}, 0.0)`;
    return { out: ctx.emitVar('float', `clamp(${diff} * (1.0 - ${amb}) + ${amb}, 0.0, 1.0)`) };
  },
});

reg({
  type: 'BlinnPhong',
  title: 'Blinn-Phong Specular',
  titleKo: '블린-퐁 하이라이트 (Specular)',
  category: 'lighting',
  keywords: ['specular', 'gloss', 'highlight', 'shiny', '하이라이트', '반사광', '스페큘러'],
  inputs: [
    { id: 'normal', name: 'Normal', type: 'vec3', default: null, fallbackExpr: 'normalize(vWorldNormal)' },
    { id: 'viewDir', name: 'ViewDir', type: 'vec3', default: null, fallbackExpr: 'normalize(uCameraPos - vWorldPos)' },
    { id: 'lightDir', name: 'LightDir', type: 'vec3', default: null, fallbackExpr: 'uLightDir' },
    { id: 'shininess', name: 'Shininess', type: 'float', default: 48.0 },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'float' }],
  helpers: ['blinnPhongSpec'],
  emit(ctx) {
    return {
      out: ctx.emitVar('float', `blinnPhongSpec(${ctx.in('normal', 'vec3')}, ${ctx.in('viewDir', 'vec3')}, ${ctx.in('lightDir', 'vec3')}, ${ctx.in('shininess', 'float')})`),
    };
  },
});

reg({
  type: 'ToonRamp',
  title: 'Toon Ramp',
  titleKo: '툰 셰이딩 램프 (Toon)',
  category: 'lighting',
  keywords: ['cel', 'cartoon', 'anime', 'stepped', '툰', '셀셰이딩', '만화'],
  inputs: [
    { id: 'normal', name: 'Normal', type: 'vec3', default: null, fallbackExpr: 'normalize(vWorldNormal)' },
    { id: 'lightDir', name: 'LightDir', type: 'vec3', default: null, fallbackExpr: 'uLightDir' },
    { id: 'shadow', name: 'ShadowCol', type: 'vec3', default: [0.16, 0.14, 0.34] },
    { id: 'lit', name: 'LitCol', type: 'vec3', default: [1.0, 0.72, 0.45] },
  ],
  outputs: [{ id: 'rgb', name: 'RGB', type: 'vec3' }],
  params: [
    { id: 'bands', label: '단계 수 (Bands)', kind: 'int', default: 3, min: 2, max: 6, step: 1 },
    { id: 'smoothness', label: '경계 부드러움', kind: 'float', default: 0.04, min: 0.005, max: 0.4, step: 0.005 },
  ],
  helpers: ['toonRamp'],
  emit(ctx) {
    const bands = fmtFloat(Math.max(2, Math.min(6, Number(ctx.param('bands', 3)))));
    const sm = fmtFloat(ctx.param('smoothness', 0.04));
    return {
      rgb: ctx.emitVar('vec3', `toonRamp(${ctx.in('normal', 'vec3')}, ${ctx.in('lightDir', 'vec3')}, ${bands}, ${sm}, ${ctx.in('shadow', 'vec3')}, ${ctx.in('lit', 'vec3')})`),
    };
  },
});

reg({
  type: 'RimLight',
  title: 'Rim Light',
  titleKo: '림 라이트 (Rim Light)',
  category: 'lighting',
  keywords: ['backlight', 'silhouette', 'edge', '림라이트', '외곽선'],
  inputs: [
    { id: 'normal', name: 'Normal', type: 'vec3', default: null, fallbackExpr: 'normalize(vWorldNormal)' },
    { id: 'viewDir', name: 'ViewDir', type: 'vec3', default: null, fallbackExpr: 'normalize(uCameraPos - vWorldPos)' },
    { id: 'color', name: 'Color', type: 'vec3', default: [0.4, 0.85, 1.0] },
    { id: 'power', name: 'Power', type: 'float', default: 3.0 },
    { id: 'intensity', name: 'Intensity', type: 'float', default: 1.2 },
  ],
  outputs: [{ id: 'rgb', name: 'RGB', type: 'vec3' }],
  helpers: ['fresnelTerm'],
  emit(ctx) {
    return {
      rgb: ctx.emitVar('vec3', `(${ctx.in('color', 'vec3')}) * fresnelTerm(${ctx.in('normal', 'vec3')}, ${ctx.in('viewDir', 'vec3')}, ${ctx.in('power', 'float')}) * (${ctx.in('intensity', 'float')})`),
    };
  },
});

reg({
  type: 'NormalPerturb',
  title: 'Bump Normal',
  titleKo: '노멀 범프 (Normal Perturb)',
  category: 'lighting',
  keywords: ['bump', 'height', 'ripple', 'normal', '범프', '요철', '노멀'],
  fragmentOnly: true,
  inputs: [
    { id: 'height', name: 'Height', type: 'float', default: 0.5 },
    { id: 'strength', name: 'Strength', type: 'float', default: 0.35 },
  ],
  outputs: [{ id: 'normal', name: 'Normal', type: 'vec3' }],
  helpers: ['normalPerturb'],
  emit(ctx) {
    return {
      normal: ctx.emitVar('vec3', `perturbNormal(vWorldPos, vWorldNormal, ${ctx.in('height', 'float')}, ${ctx.in('strength', 'float')})`),
    };
  },
});

reg({
  type: 'HemisphereLight',
  title: 'Hemisphere Light',
  titleKo: '반구 환경광 (Hemisphere)',
  category: 'lighting',
  keywords: ['ambient', 'sky', 'ground', 'ibl', '환경광', '하늘'],
  inputs: [
    { id: 'normal', name: 'Normal', type: 'vec3', default: null, fallbackExpr: 'normalize(vWorldNormal)' },
    { id: 'sky', name: 'SkyColor', type: 'vec3', default: [0.45, 0.72, 1.0] },
    { id: 'ground', name: 'GroundColor', type: 'vec3', default: [0.12, 0.1, 0.16] },
  ],
  outputs: [{ id: 'rgb', name: 'RGB', type: 'vec3' }],
  emit(ctx) {
    return {
      rgb: ctx.emitVar('vec3', `mix(${ctx.in('ground', 'vec3')}, ${ctx.in('sky', 'vec3')}, normalize(${ctx.in('normal', 'vec3')}).y * 0.5 + 0.5)`),
    };
  },
});

// ============================================================================
// 8. SPECIAL, SUBGRAPH & MASTER OUTPUT NODES (6)
// ============================================================================

reg({
  type: 'CustomGLSL',
  title: 'Custom GLSL',
  titleKo: '커스텀 GLSL 식',
  category: 'special',
  keywords: ['code', 'expression', 'glsl', 'custom', '커스텀', '수식'],
  inputs: [
    { id: 'a', name: 'a (float)', type: 'float', default: 0.5 },
    { id: 'b', name: 'b (float)', type: 'float', default: 1.0 },
    { id: 'v', name: 'v (vec3)', type: 'vec3', default: [1, 1, 1] },
    { id: 'uv', name: 'uv (vec2)', type: 'vec2', default: null, fallbackExpr: 'vUv' },
  ],
  outputs: [{ id: 'out', name: 'Out', type: 'gen' }],
  params: [
    {
      id: 'outputType',
      label: '출력 타입',
      kind: 'select',
      default: 'float',
      options: [
        { value: 'float', label: 'float' },
        { value: 'vec2', label: 'vec2' },
        { value: 'vec3', label: 'vec3' },
        { value: 'vec4', label: 'vec4' },
      ],
    },
    { id: 'expression', label: 'GLSL 식 (a, b, v, uv, uTime 사용 가능)', kind: 'code', default: '0.5 + 0.5 * sin(a * 6.2831 + uTime * b)' },
  ],
  resolveTypes(inTypes, params) {
    const outT = params?.outputType || 'float';
    return {
      inputs: { a: 'float', b: 'float', v: 'vec3', uv: 'vec2' },
      outputs: { out: outT },
    };
  },
  emit(ctx) {
    const outT = ctx.param('outputType', 'float');
    const expr = String(ctx.param('expression', '0.5')).trim() || '0.0';
    const a = ctx.in('a', 'float');
    const b = ctx.in('b', 'float');
    const v = ctx.in('v', 'vec3');
    const uv = ctx.in('uv', 'vec2');
    const outVar = ctx.allocVar('custom');
    ctx.emitBlock([
      `${outT} ${outVar};`,
      `{ float a = ${a}; float b = ${b}; vec3 v = ${v}; vec2 uv = ${uv}; ${outVar} = (${expr}); }`,
    ]);
    return { out: outVar };
  },
});

reg({
  type: 'Reroute',
  title: 'Reroute',
  titleKo: '경로 정리 (Reroute)',
  category: 'special',
  keywords: ['dot', 'knot', 'pass', '정리', '분기'],
  compact: true,
  inputs: [{ id: 'in', name: 'In', type: 'gen', default: 0 }],
  outputs: [{ id: 'out', name: 'Out', type: 'gen' }],
  resolveTypes(inTypes) {
    const t = resolveGenType([inTypes.in]);
    return { inputs: { in: t }, outputs: { out: t } };
  },
  emit(ctx) {
    const t = ctx.resolved.outputs.out;
    return { out: ctx.in('in', t) };
  },
});

reg({
  type: 'Output',
  title: 'Surface Output',
  titleKo: '최종 출력 (Output)',
  category: 'special',
  singleton: true,
  noPreview: false,
  keywords: ['master', 'output', 'material', 'pbr', '출력', '머티리얼'],
  inputs: [
    { id: 'baseColor', name: 'BaseColor', type: 'vec3', default: [0.72, 0.76, 0.84] },
    { id: 'emission', name: 'Emission', type: 'vec3', default: [0, 0, 0] },
    { id: 'alpha', name: 'Alpha', type: 'float', default: 1.0 },
    { id: 'roughness', name: 'Roughness', type: 'float', default: 0.35 },
    { id: 'metallic', name: 'Metallic', type: 'float', default: 0.0 },
    { id: 'normal', name: 'Normal', type: 'vec3', default: null, fallbackExpr: 'normalize(vWorldNormal)' },
    { id: 'vertexOffset', name: 'VertexOffset', type: 'vec3', default: [0, 0, 0] },
  ],
  outputs: [],
  params: [
    {
      id: 'surfaceMode',
      label: '셰이딩 모드',
      kind: 'select',
      default: 'lit',
      options: [
        { value: 'lit', label: 'Lit (PBR 조명)' },
        { value: 'unlit', label: 'Unlit (커스텀·발광)' },
      ],
    },
    { id: 'doubleSided', label: '양면 렌더링', kind: 'bool', default: false },
    { id: 'alphaClip', label: '알파 컷아웃 (Clip)', kind: 'float', default: 0.0, min: 0, max: 0.99, step: 0.01 },
  ],
  emit() {
    return {};
  },
});

// Dynamic Subgraph boundary & instance definitions (ports come from graph.subgraphs[id])
reg({
  type: 'Subgraph',
  title: 'Subgraph',
  titleKo: '서브그래프',
  category: 'special',
  internalOnly: true,
  keywords: ['group', 'subgraph', 'module', '서브그래프', '그룹'],
  inputs: [],
  outputs: [],
  params: [{ id: 'name', label: '서브그래프 이름', kind: 'text', default: 'Subgraph' }],
  emit() {
    return {};
  },
});

reg({
  type: 'SubgraphInput',
  title: 'Subgraph Input',
  titleKo: '서브그래프 입력',
  category: 'special',
  internalOnly: true,
  singleton: true,
  inputs: [],
  outputs: [],
  params: [],
  emit() {
    return {};
  },
});

reg({
  type: 'SubgraphOutput',
  title: 'Subgraph Output',
  titleKo: '서브그래프 출력',
  category: 'special',
  internalOnly: true,
  singleton: true,
  inputs: [],
  outputs: [],
  params: [],
  emit() {
    return {};
  },
});

export const NODE_DEFS = defs;
export const NODE_DEF_MAP = Object.fromEntries(defs.map(d => [d.type, d]));

/**
 * User-creatable shader node types (excludes Subgraph internal boundary nodes & singleton Output).
 */
export const CREATABLE_NODE_DEFS = defs.filter(d => !d.internalOnly && !d.singleton);

/**
 * Return dynamic inputs & outputs for any node instance (handles Subgraph / SubgraphInput / SubgraphOutput).
 */
export function getNodePorts(node, rootDoc) {
  const def = NODE_DEF_MAP[node.type];
  if (!def) return { inputs: [], outputs: [] };

  if (node.type === 'Subgraph') {
    const sg = rootDoc?.subgraphs?.[node.params?.subgraphId];
    if (!sg) return { inputs: [], outputs: [] };
    return {
      inputs: (sg.inputs || []).map(p => ({ id: p.id, name: p.name, type: p.type, default: p.default })),
      outputs: (sg.outputs || []).map(p => ({ id: p.id, name: p.name, type: p.type })),
    };
  }
  if (node.type === 'SubgraphInput') {
    const sg = rootDoc?.subgraphs?.[node.params?.subgraphId];
    if (!sg) return { inputs: [], outputs: [] };
    return {
      inputs: [],
      outputs: (sg.inputs || []).map(p => ({ id: p.id, name: p.name, type: p.type })),
    };
  }
  if (node.type === 'SubgraphOutput') {
    const sg = rootDoc?.subgraphs?.[node.params?.subgraphId];
    if (!sg) return { inputs: [], outputs: [] };
    return {
      inputs: (sg.outputs || []).map(p => ({ id: p.id, name: p.name, type: p.type, default: p.default })),
      outputs: [],
    };
  }
  return { inputs: def.inputs || [], outputs: def.outputs || [] };
}

export function getDefaultParams(type) {
  const def = NODE_DEF_MAP[type];
  const out = {};
  if (!def?.params) return out;
  for (const p of def.params) {
    out[p.id] = Array.isArray(p.default)
      ? p.default.map(x => (typeof x === 'object' && x !== null ? { ...x } : x))
      : p.default;
  }
  return out;
}
