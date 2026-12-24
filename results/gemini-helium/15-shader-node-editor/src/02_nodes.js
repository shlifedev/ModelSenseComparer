/* =====================================================================
 * 02_nodes.js — 64+ Shader Node definitions across all categories
 * ===================================================================== */
(function (SGE) {
  'use strict';

  const f = SGE.fmtFloat;
  const fd = SGE.fmtDefault;

  const NODE_DEFS = {};

  function reg(def) {
    def.inputs = def.inputs || [];
    def.outputs = def.outputs || [];
    def.params = def.params || [];
    def.helpers = def.helpers || [];
    def.shortTitle = def.shortTitle || def.title.split(' (')[0];
    def.previewable = def.previewable !== false;
    NODE_DEFS[def.type] = def;
  }

  /* ----------------------- INPUT / SPACE (12) ----------------------- */
  reg({
    type: 'Float',
    title: '상수 실수 (Float)',
    shortTitle: 'Float',
    category: 'input',
    keywords: 'float constant number scalar 상수 실수 숫자 값',
    inputs: [],
    outputs: [{ id: 'out', name: 'Value', type: 'float' }],
    params: [{ id: 'value', label: '값', type: 'float', default: 1.0, min: -10, max: 10, step: 0.01 }],
    emit: ({ params }) => ({ out: f(params.value) }),
  });

  reg({
    type: 'Vec2',
    title: '벡터2 (Vec2)',
    shortTitle: 'Vec2',
    category: 'input',
    keywords: 'vec2 vector2 pair xy 벡터 상수',
    inputs: [],
    outputs: [{ id: 'out', name: 'XY', type: 'vec2' }],
    params: [{ id: 'value', label: 'XY', type: 'vec2', default: [1.0, 1.0], step: 0.01 }],
    emit: ({ params }) => ({ out: fd('vec2', params.value) }),
  });

  reg({
    type: 'Vec3',
    title: '벡터3 (Vec3)',
    shortTitle: 'Vec3',
    category: 'input',
    keywords: 'vec3 vector3 xyz rgb 벡터 상수',
    inputs: [],
    outputs: [{ id: 'out', name: 'XYZ', type: 'vec3' }],
    params: [{ id: 'value', label: 'XYZ', type: 'vec3', default: [0.5, 0.7, 1.0], step: 0.01 }],
    emit: ({ params }) => ({ out: fd('vec3', params.value) }),
  });

  reg({
    type: 'Vec4',
    title: '벡터4 (Vec4)',
    shortTitle: 'Vec4',
    category: 'input',
    keywords: 'vec4 vector4 xyzw rgba 벡터 상수',
    inputs: [],
    outputs: [{ id: 'out', name: 'XYZW', type: 'vec4' }],
    params: [{ id: 'value', label: 'XYZW', type: 'vec4', default: [1.0, 1.0, 1.0, 1.0], step: 0.01 }],
    emit: ({ params }) => ({ out: fd('vec4', params.value) }),
  });

  reg({
    type: 'UV',
    title: 'UV 좌표 (UV)',
    shortTitle: 'UV',
    category: 'input',
    keywords: 'uv texture coord texcoord 좌표 텍스처',
    inputs: [],
    outputs: [{ id: 'out', name: 'UV', type: 'vec2' }],
    params: [{ id: 'channel', label: '채널', type: 'select', default: '0', options: [['0', 'UV0 (기본)'], ['1', 'UV1 (월드 XZ)']] }],
    emit: ({ params, ctx }) => {
      if (ctx.mode === 'thumb') return { out: params.channel === '1' ? '(vUv * 2.0 - 1.0)' : 'vUv' };
      return { out: params.channel === '1' ? 'vWorldPos.xz' : 'vUv' };
    },
  });

  reg({
    type: 'TilingAndOffset',
    title: '타일링·오프셋 (Tiling & Offset)',
    shortTitle: 'Tiling/Offset',
    category: 'input',
    keywords: 'tiling offset uv scale pan scroll 타일링 오프셋 스케일 이동 스크롤',
    inputs: [
      { id: 'uv', name: 'UV', type: 'vec2', defaultSource: 'uv' },
      { id: 'tiling', name: 'Tiling', type: 'vec2', default: [1, 1] },
      { id: 'offset', name: 'Offset', type: 'vec2', default: [0, 0] },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'vec2' }],
    emit: ({ ins }) => ({ out: `(${ins.uv} * ${ins.tiling} + ${ins.offset})` }),
  });

  reg({
    type: 'RotateUV',
    title: 'UV 회전 (Rotate UV)',
    shortTitle: 'RotateUV',
    category: 'input',
    keywords: 'rotate spin uv angle 회전 각도',
    inputs: [
      { id: 'uv', name: 'UV', type: 'vec2', defaultSource: 'uv' },
      { id: 'center', name: 'Center', type: 'vec2', default: [0.5, 0.5] },
      { id: 'angle', name: 'Angle', type: 'float', default: 0.0 },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'vec2' }],
    helpers: ['rotate2d'],
    emit: ({ ins }) => ({ out: `sge_rotateUV(${ins.uv}, ${ins.center}, ${ins.angle})` }),
  });

  reg({
    type: 'PolarCoordinates',
    title: '극좌표 (Polar Coordinates)',
    shortTitle: 'Polar',
    category: 'input',
    keywords: 'polar radial angle uv 극좌표 원형 방사',
    inputs: [
      { id: 'uv', name: 'UV', type: 'vec2', defaultSource: 'uv' },
      { id: 'center', name: 'Center', type: 'vec2', default: [0.5, 0.5] },
      { id: 'radialScale', name: 'Radial', type: 'float', default: 1.0 },
      { id: 'lengthScale', name: 'AngleScale', type: 'float', default: 1.0 },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'vec2' }],
    emit: ({ ins }) => ({
      out: `vec2(length((${ins.uv}) - (${ins.center})) * ${ins.radialScale} * 2.0, atan((${ins.uv}).y - (${ins.center}).y, (${ins.uv}).x - (${ins.center}).x) / 6.28318 * ${ins.lengthScale})`,
    }),
  });

  reg({
    type: 'WorldPosition',
    title: '월드 위치 (World Position)',
    shortTitle: 'WorldPos',
    category: 'input',
    keywords: 'world position pos xyz 월드 위치 좌표',
    inputs: [],
    outputs: [{ id: 'out', name: 'Pos', type: 'vec3' }],
    emit: ({ ctx }) => ({ out: ctx.mode === 'thumb' ? 'vec3(vUv * 2.0 - 1.0, 0.0)' : 'vWorldPos' }),
  });

  reg({
    type: 'LocalPosition',
    title: '로컬 위치 (Object Position)',
    shortTitle: 'LocalPos',
    category: 'input',
    keywords: 'local object position mesh 로컬 오브젝트 위치',
    inputs: [],
    outputs: [{ id: 'out', name: 'Pos', type: 'vec3' }],
    emit: ({ ctx }) => ({ out: ctx.mode === 'thumb' ? 'vec3(vUv * 2.0 - 1.0, 0.0)' : 'vLocalPos' }),
  });

  reg({
    type: 'WorldNormal',
    title: '월드 노멀 (Normal)',
    shortTitle: 'Normal',
    category: 'input',
    keywords: 'normal world surface direction 노멀 법선',
    inputs: [],
    outputs: [{ id: 'out', name: 'Normal', type: 'vec3' }],
    emit: ({ ctx }) => ({
      out: ctx.mode === 'thumb' ? 'normalize(vec3(vUv * 2.0 - 1.0, 1.0))' : 'normalize(vWorldNormal)',
    }),
  });

  reg({
    type: 'ViewDirection',
    title: '시선 방향 (View Dir)',
    shortTitle: 'ViewDir',
    category: 'input',
    keywords: 'view camera direction eye 시선 카메라 방향',
    inputs: [],
    outputs: [{ id: 'out', name: 'View', type: 'vec3' }],
    emit: ({ ctx }) => ({
      out: ctx.mode === 'thumb' ? 'vec3(0.0, 0.0, 1.0)' : 'normalize(uCamPos - vWorldPos)',
    }),
  });

  reg({
    type: 'ScreenPosition',
    title: '화면 좌표 (Screen UV)',
    shortTitle: 'ScreenPos',
    category: 'input',
    keywords: 'screen fragcoord viewport position 화면 좌표',
    inputs: [],
    outputs: [{ id: 'out', name: 'UV', type: 'vec2' }],
    emit: ({ ctx }) => ({
      out: ctx.mode === 'thumb' || ctx.stage === 'vert' ? 'vUv' : '(gl_FragCoord.xy / max(uResolution, vec2(1.0)))',
    }),
  });

  /* ----------------------- TIME (4) ----------------------- */
  reg({
    type: 'Time',
    title: '시간 (Time)',
    shortTitle: 'Time',
    category: 'time',
    keywords: 'time clock elapsed animation 시간 애니메이션',
    timeDependent: true,
    inputs: [],
    outputs: [
      { id: 'out', name: 'Time', type: 'float' },
      { id: 'sin', name: 'Sin', type: 'float' },
      { id: 'cos', name: 'Cos', type: 'float' },
    ],
    params: [{ id: 'speed', label: '배속', type: 'float', default: 1.0, min: -10, max: 10, step: 0.05 }],
    emit: ({ params }) => {
      const t = `(uTime * ${f(params.speed)})`;
      return {
        out: t,
        sin: `sin(${t})`,
        cos: `cos(${t})`,
      };
    },
  });

  reg({
    type: 'SineTime',
    title: '사인 파형 시간 (Sine Time)',
    shortTitle: 'SinTime',
    category: 'time',
    keywords: 'sine wave pulse oscillate time 사인 펄스 진동',
    timeDependent: true,
    inputs: [],
    outputs: [{ id: 'out', name: 'Out', type: 'float' }],
    params: [
      { id: 'speed', label: '속도', type: 'float', default: 1.0, min: 0, max: 10, step: 0.05 },
      { id: 'min', label: '최소', type: 'float', default: 0.0, min: -5, max: 5, step: 0.05 },
      { id: 'max', label: '최대', type: 'float', default: 1.0, min: -5, max: 5, step: 0.05 },
    ],
    emit: ({ params }) => ({
      out: `mix(${f(params.min)}, ${f(params.max)}, sin(uTime * ${f(params.speed)}) * 0.5 + 0.5)`,
    }),
  });

  reg({
    type: 'SawtoothWave',
    title: '톱니파 (Sawtooth)',
    shortTitle: 'Sawtooth',
    category: 'time',
    keywords: 'sawtooth wave repeat fract 톱니파 반복',
    inputs: [{ id: 'x', name: 'In', type: 'float', default: 0 }],
    outputs: [{ id: 'out', name: 'Out', type: 'float' }],
    emit: ({ ins }) => ({ out: `fract(${ins.x})` }),
  });

  reg({
    type: 'TriangleWave',
    title: '삼각파 (Triangle Wave)',
    shortTitle: 'Triangle',
    category: 'time',
    keywords: 'triangle wave pingpong zig zag 삼각파 왕복',
    inputs: [{ id: 'x', name: 'In', type: 'float', default: 0 }],
    outputs: [{ id: 'out', name: 'Out', type: 'float' }],
    emit: ({ ins }) => ({ out: `abs(fract(${ins.x}) * 2.0 - 1.0)` }),
  });

  /* ----------------------- MATH (25) ----------------------- */
  function binMath(type, title, shortTitle, keywords, op, defB = 1.0) {
    reg({
      type,
      title,
      shortTitle,
      category: 'math',
      keywords,
      dynamicOutput: true,
      inputs: [
        { id: 'a', name: 'A', type: 'float', default: 0.0 },
        { id: 'b', name: 'B', type: 'float', default: defB },
      ],
      outputs: [{ id: 'out', name: 'Out', type: 'float' }],
      resolveTypes: (inTypes) => {
        const dim = Math.max(SGE.TYPE_DIM[inTypes.a] || 1, SGE.TYPE_DIM[inTypes.b] || 1);
        const t = SGE.PORT_TYPES[dim - 1];
        return { a: t, b: t, out: t };
      },
      emit: ({ ins }) => ({ out: op(ins.a, ins.b) }),
    });
  }

  binMath('Add', '더하기 (Add)', 'Add', 'add plus sum + 더하기 합', (a, b) => `(${a} + ${b})`, 0.0);
  binMath('Subtract', '빼기 (Subtract)', 'Sub', 'subtract sub minus - 빼기 차', (a, b) => `(${a} - ${b})`, 0.0);
  binMath('Multiply', '곱하기 (Multiply)', 'Mul', 'multiply mul times * 곱하기 배수', (a, b) => `(${a} * ${b})`, 1.0);
  binMath('Divide', '나누기 (Divide)', 'Div', 'divide div / 나누기 비율', (a, b) => `(${a} / (abs(${b}) + 1e-5))`, 1.0);
  binMath('Power', '거듭제곱 (Power)', 'Pow', 'power pow exponent ^ 거듭제곱 제곱', (a, b) => `pow(max(${a}, 0.0001), ${b})`, 2.0);
  binMath('Min', '최솟값 (Min)', 'Min', 'min minimum 최소', (a, b) => `min(${a}, ${b})`, 1.0);
  binMath('Max', '최댓값 (Max)', 'Max', 'max maximum 최대', (a, b) => `max(${a}, ${b})`, 0.0);
  binMath('Modulo', '나머지 (Modulo)', 'Mod', 'mod modulo remainder 나머지', (a, b) => `mod(${a}, max(abs(${b}), 1e-5))`, 1.0);
  binMath('Step', '스텝 (Step)', 'Step', 'step threshold edge hard 스텝 경계 임계값', (a, b) => `step(${a}, ${b})`, 0.5);
  binMath('Atan2', '아크탄젠트2 (Atan2)', 'Atan2', 'atan2 angle 역탄젠트 각도', (a, b) => `atan(${a}, ${b})`, 1.0);

  function unaryMath(type, title, shortTitle, keywords, fn) {
    reg({
      type,
      title,
      shortTitle,
      category: 'math',
      keywords,
      dynamicOutput: true,
      inputs: [{ id: 'x', name: 'In', type: 'float', default: 0.5 }],
      outputs: [{ id: 'out', name: 'Out', type: 'float' }],
      resolveTypes: (inTypes) => {
        const t = inTypes.x || 'float';
        return { x: t, out: t };
      },
      emit: ({ ins }) => ({ out: fn(ins.x) }),
    });
  }

  unaryMath('Abs', '절댓값 (Abs)', 'Abs', 'abs absolute 절댓값', (x) => `abs(${x})`);
  unaryMath('Negate', '부호 반전 (Negate)', 'Neg', 'negate minus flip 부호 반전 음수', (x) => `(-(${x}))`);
  unaryMath('OneMinus', '1 - X (One Minus)', '1-X', 'oneminus invert 1-x 반전', (x) => `(1.0 - ${x})`);
  unaryMath('Saturate', '포화 0~1 (Saturate)', 'Saturate', 'saturate clamp01 포화 제한', (x) => `clamp(${x}, 0.0, 1.0)`);
  unaryMath('Sqrt', '제곱근 (Sqrt)', 'Sqrt', 'sqrt root 제곱근 루트', (x) => `sqrt(max(${x}, 0.0))`);
  unaryMath('Floor', '내림 (Floor)', 'Floor', 'floor round down 내림 버림', (x) => `floor(${x})`);
  unaryMath('Ceil', '올림 (Ceil)', 'Ceil', 'ceil round up 올림', (x) => `ceil(${x})`);
  unaryMath('Fract', '소수부 (Fract)', 'Fract', 'fract repeat tile 소수부 반복', (x) => `fract(${x})`);
  unaryMath('Sin', '사인 (Sin)', 'Sin', 'sin sine wave 사인 삼각함수', (x) => `sin(${x})`);
  unaryMath('Cos', '코사인 (Cos)', 'Cos', 'cos cosine wave 코사인 삼각함수', (x) => `cos(${x})`);
  unaryMath('Tan', '탄젠트 (Tan)', 'Tan', 'tan tangent 탄젠트 삼각함수', (x) => `tan(${x})`);
  unaryMath('Exp', '지수 (Exp)', 'Exp', 'exp exponential 지수', (x) => `exp(clamp(${x}, -12.0, 12.0))`);
  unaryMath('Log', '로그 (Log)', 'Log', 'log ln logarithm 로그', (x) => `log(max(${x}, 1e-5))`);
  unaryMath('Sign', '부호 (Sign)', 'Sign', 'sign polarity 부호', (x) => `sign(${x})`);
  unaryMath('Round', '반올림 (Round)', 'Round', 'round snap 반올림', (x) => `floor(${x} + 0.5)`);

  reg({
    type: 'Clamp',
    title: '범위 제한 (Clamp)',
    shortTitle: 'Clamp',
    category: 'math',
    keywords: 'clamp limit range 범위 제한 클램프',
    dynamicOutput: true,
    inputs: [
      { id: 'x', name: 'In', type: 'float', default: 0.5 },
      { id: 'min', name: 'Min', type: 'float', default: 0.0 },
      { id: 'max', name: 'Max', type: 'float', default: 1.0 },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'float' }],
    resolveTypes: (inTypes) => {
      const t = inTypes.x || 'float';
      return { x: t, min: t, max: t, out: t };
    },
    emit: ({ ins }) => ({ out: `clamp(${ins.x}, ${ins.min}, ${ins.max})` }),
  });

  reg({
    type: 'Lerp',
    title: '선형 보간 (Lerp / Mix)',
    shortTitle: 'Lerp',
    category: 'math',
    keywords: 'lerp mix interpolate blend 선형 보간 믹스 섞기',
    dynamicOutput: true,
    inputs: [
      { id: 'a', name: 'A', type: 'vec3', default: [0, 0, 0] },
      { id: 'b', name: 'B', type: 'vec3', default: [1, 1, 1] },
      { id: 't', name: 'T', type: 'float', default: 0.5 },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'vec3' }],
    resolveTypes: (inTypes) => {
      const dim = Math.max(SGE.TYPE_DIM[inTypes.a] || 1, SGE.TYPE_DIM[inTypes.b] || 1);
      const t = SGE.PORT_TYPES[dim - 1];
      return { a: t, b: t, t: 'float', out: t };
    },
    emit: ({ ins }) => ({ out: `mix(${ins.a}, ${ins.b}, clamp(${ins.t}, 0.0, 1.0))` }),
  });

  reg({
    type: 'Smoothstep',
    title: '부드러운 경계 (Smoothstep)',
    shortTitle: 'Smoothstep',
    category: 'math',
    keywords: 'smoothstep edge feather soft 부드러운 경계 스무스',
    inputs: [
      { id: 'edge0', name: 'Edge0', type: 'float', default: 0.2 },
      { id: 'edge1', name: 'Edge1', type: 'float', default: 0.8 },
      { id: 'x', name: 'In', type: 'float', default: 0.5 },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'float' }],
    emit: ({ ins }) => {
      const lo = `min(${ins.edge0}, ${ins.edge1})`;
      const hi = `max(${ins.edge0}, ${ins.edge1})`;
      const s = `smoothstep(${lo}, ${hi} + 1e-4, ${ins.x})`;
      return { out: `mix(${s}, 1.0 - ${s}, step(${ins.edge1}, ${ins.edge0}))` };
    },
  });

  reg({
    type: 'Remap',
    title: '범위 재매핑 (Remap)',
    shortTitle: 'Remap',
    category: 'math',
    keywords: 'remap map range rescale 범위 재매핑 변환',
    inputs: [
      { id: 'x', name: 'In', type: 'float', default: 0.5 },
      { id: 'inMin', name: 'InMin', type: 'float', default: 0.0 },
      { id: 'inMax', name: 'InMax', type: 'float', default: 1.0 },
      { id: 'outMin', name: 'OutMin', type: 'float', default: 0.0 },
      { id: 'outMax', name: 'OutMax', type: 'float', default: 1.0 },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'float' }],
    emit: ({ ins }) => ({
      out: `(${ins.outMin} + (${ins.x} - ${ins.inMin}) / (sign(${ins.inMax} - ${ins.inMin} + 1e-5) * max(abs(${ins.inMax} - ${ins.inMin}), 1e-5)) * (${ins.outMax} - ${ins.outMin}))`,
    }),
  });

  /* ----------------------- VECTOR (10) ----------------------- */
  reg({
    type: 'Combine',
    title: '벡터 합치기 (Combine)',
    shortTitle: 'Combine',
    category: 'vector',
    keywords: 'combine pack make vec2 vec3 vec4 합치기 구성',
    inputs: [
      { id: 'x', name: 'X', type: 'float', default: 0.0 },
      { id: 'y', name: 'Y', type: 'float', default: 0.0 },
      { id: 'z', name: 'Z', type: 'float', default: 0.0 },
      { id: 'w', name: 'W', type: 'float', default: 1.0 },
    ],
    outputs: [
      { id: 'xy', name: 'XY', type: 'vec2' },
      { id: 'xyz', name: 'XYZ', type: 'vec3' },
      { id: 'xyzw', name: 'XYZW', type: 'vec4' },
    ],
    emit: ({ ins }) => ({
      xy: `vec2(${ins.x}, ${ins.y})`,
      xyz: `vec3(${ins.x}, ${ins.y}, ${ins.z})`,
      xyzw: `vec4(${ins.x}, ${ins.y}, ${ins.z}, ${ins.w})`,
    }),
  });

  reg({
    type: 'Split',
    title: '벡터 나누기 (Split)',
    shortTitle: 'Split',
    category: 'vector',
    keywords: 'split separate unpack rgb xyz 나누기 분리 채널',
    inputs: [{ id: 'v', name: 'In', type: 'vec4', default: [0, 0, 0, 1] }],
    outputs: [
      { id: 'x', name: 'R / X', type: 'float' },
      { id: 'y', name: 'G / Y', type: 'float' },
      { id: 'z', name: 'B / Z', type: 'float' },
      { id: 'w', name: 'A / W', type: 'float' },
      { id: 'xy', name: 'XY', type: 'vec2' },
      { id: 'xyz', name: 'XYZ', type: 'vec3' },
    ],
    emit: ({ ins }) => ({
      x: `(${ins.v}).x`,
      y: `(${ins.v}).y`,
      z: `(${ins.v}).z`,
      w: `(${ins.v}).w`,
      xy: `(${ins.v}).xy`,
      xyz: `(${ins.v}).xyz`,
    }),
  });

  reg({
    type: 'Dot',
    title: '내적 (Dot)',
    shortTitle: 'Dot',
    category: 'vector',
    keywords: 'dot product scalar inner 내적 벡터',
    inputs: [
      { id: 'a', name: 'A', type: 'vec3', default: [0, 1, 0] },
      { id: 'b', name: 'B', type: 'vec3', default: [0, 1, 0] },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'float' }],
    emit: ({ ins }) => ({ out: `dot(${ins.a}, ${ins.b})` }),
  });

  reg({
    type: 'Cross',
    title: '외적 (Cross)',
    shortTitle: 'Cross',
    category: 'vector',
    keywords: 'cross product perpendicular 외적 벡터',
    inputs: [
      { id: 'a', name: 'A', type: 'vec3', default: [1, 0, 0] },
      { id: 'b', name: 'B', type: 'vec3', default: [0, 1, 0] },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'vec3' }],
    emit: ({ ins }) => ({ out: `cross(${ins.a}, ${ins.b})` }),
  });

  reg({
    type: 'Normalize',
    title: '정규화 (Normalize)',
    shortTitle: 'Normalize',
    category: 'vector',
    keywords: 'normalize unit vector 정규화 단위벡터',
    inputs: [{ id: 'v', name: 'In', type: 'vec3', default: [0, 1, 0] }],
    outputs: [{ id: 'out', name: 'Out', type: 'vec3' }],
    emit: ({ ins }) => ({ out: `normalize(${ins.v} + vec3(0.0, 1e-6, 0.0))` }),
  });

  reg({
    type: 'Length',
    title: '길이 (Length)',
    shortTitle: 'Length',
    category: 'vector',
    keywords: 'length magnitude norm 길이 크기',
    inputs: [{ id: 'v', name: 'In', type: 'vec3', default: [0, 0, 0] }],
    outputs: [{ id: 'out', name: 'Len', type: 'float' }],
    emit: ({ ins }) => ({ out: `length(${ins.v})` }),
  });

  reg({
    type: 'Distance',
    title: '거리 (Distance)',
    shortTitle: 'Distance',
    category: 'vector',
    keywords: 'distance dist circle radial 거리 원',
    inputs: [
      { id: 'a', name: 'A', type: 'vec2', default: [0.5, 0.5] },
      { id: 'b', name: 'B', type: 'vec2', default: [0.5, 0.5] },
    ],
    outputs: [{ id: 'out', name: 'Dist', type: 'float' }],
    emit: ({ ins }) => ({ out: `distance(${ins.a}, ${ins.b})` }),
  });

  reg({
    type: 'Reflect',
    title: '반사 (Reflect)',
    shortTitle: 'Reflect',
    category: 'vector',
    keywords: 'reflect mirror bounce 반사 거울',
    inputs: [
      { id: 'i', name: 'Incident', type: 'vec3', default: [0, -1, 0] },
      { id: 'n', name: 'Normal', type: 'vec3', default: [0, 1, 0] },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'vec3' }],
    emit: ({ ins }) => ({ out: `reflect(${ins.i}, normalize(${ins.n} + vec3(0.0, 1e-6, 0.0)))` }),
  });

  reg({
    type: 'Refract',
    title: '굴절 (Refract)',
    shortTitle: 'Refract',
    category: 'vector',
    keywords: 'refract ior water glass 굴절 유리 물',
    inputs: [
      { id: 'i', name: 'Incident', type: 'vec3', default: [0, -1, 0] },
      { id: 'n', name: 'Normal', type: 'vec3', default: [0, 1, 0] },
      { id: 'eta', name: 'IOR', type: 'float', default: 0.75 },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'vec3' }],
    emit: ({ ins }) => ({ out: `refract(${ins.i}, normalize(${ins.n} + vec3(0.0, 1e-6, 0.0)), ${ins.eta})` }),
  });

  reg({
    type: 'Swizzle',
    title: '스위즐 (Swizzle)',
    shortTitle: 'Swizzle',
    category: 'vector',
    keywords: 'swizzle channel reorder xy yx rgb 스위즐 채널 재배열',
    inputs: [{ id: 'v', name: 'In', type: 'vec4', default: [0, 0, 0, 1] }],
    outputs: [{ id: 'out', name: 'Out', type: 'vec3' }],
    params: [
      {
        id: 'mask',
        label: '마스크',
        type: 'select',
        default: 'xyz',
        options: [
          ['xyz', 'xyz'], ['yxz', 'yxz'], ['zyx', 'zyx'], ['xxx', 'xxx'],
          ['yyy', 'yyy'], ['zzz', 'zzz'], ['xzy', 'xzy'], ['yzx', 'yzx'],
          ['xyx', 'xyx'], ['zxz', 'zxz'],
        ],
      },
    ],
    emit: ({ ins, params }) => {
      const m = /^[xyzw]{3}$/.test(params.mask) ? params.mask : 'xyz';
      return { out: `(${ins.v}).${m}` };
    },
  });

  /* ----------------------- NOISE (6) ----------------------- */
  reg({
    type: 'ValueNoise',
    title: '밸류 노이즈 (Value Noise)',
    shortTitle: 'ValueNoise',
    category: 'noise',
    keywords: 'noise value random smooth 노이즈 랜덤 밸류',
    inputs: [
      { id: 'uv', name: 'UV', type: 'vec2', defaultSource: 'uv' },
      { id: 'scale', name: 'Scale', type: 'float', default: 6.0 },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'float' }],
    helpers: ['valueNoise'],
    emit: ({ ins }) => ({ out: `sge_valueNoise((${ins.uv}) * ${ins.scale})` }),
  });

  reg({
    type: 'GradientNoise',
    title: '펄린 노이즈 (Gradient / Perlin)',
    shortTitle: 'Perlin',
    category: 'noise',
    keywords: 'perlin gradient noise organic 펄린 노이즈 그라디언트',
    inputs: [
      { id: 'uv', name: 'UV', type: 'vec2', defaultSource: 'uv' },
      { id: 'scale', name: 'Scale', type: 'float', default: 5.0 },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'float' }],
    helpers: ['gradNoise'],
    emit: ({ ins }) => ({ out: `sge_gradNoise((${ins.uv}) * ${ins.scale})` }),
  });

  reg({
    type: 'SimplexNoise',
    title: '심플렉스 노이즈 (Simplex)',
    shortTitle: 'Simplex',
    category: 'noise',
    keywords: 'simplex noise smooth organic 심플렉스 노이즈',
    inputs: [
      { id: 'uv', name: 'UV', type: 'vec2', defaultSource: 'uv' },
      { id: 'scale', name: 'Scale', type: 'float', default: 4.0 },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'float' }],
    helpers: ['simplexNoise'],
    emit: ({ ins }) => ({ out: `sge_simplexNoise((${ins.uv}) * ${ins.scale})` }),
  });

  reg({
    type: 'FBM',
    title: '프랙탈 노이즈 (FBM)',
    shortTitle: 'FBM',
    category: 'noise',
    keywords: 'fbm fractal noise cloud lava fire 프랙탈 노이즈 구름 용암',
    inputs: [
      { id: 'uv', name: 'UV', type: 'vec2', defaultSource: 'uv' },
      { id: 'scale', name: 'Scale', type: 'float', default: 4.0 },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'float' }],
    params: [
      { id: 'octaves', label: '옥타브', type: 'int', default: 5, min: 1, max: 8, step: 1 },
      { id: 'lacunarity', label: '주파수 배수', type: 'float', default: 2.05, min: 1.1, max: 4.0, step: 0.05 },
      { id: 'gain', label: '진폭 감쇠', type: 'float', default: 0.5, min: 0.1, max: 0.9, step: 0.02 },
    ],
    helpers: ['fbm'],
    emit: ({ ins, params }) => ({
      out: `sge_fbm((${ins.uv}) * ${ins.scale}, ${Math.max(1, Math.min(8, params.octaves | 0))}, ${f(params.lacunarity)}, ${f(params.gain)})`,
    }),
  });

  reg({
    type: 'Voronoi',
    title: '보로노이 (Voronoi)',
    shortTitle: 'Voronoi',
    category: 'noise',
    keywords: 'voronoi cell caustic water 보로노이 셀 물결 카우스틱',
    inputs: [
      { id: 'uv', name: 'UV', type: 'vec2', defaultSource: 'uv' },
      { id: 'scale', name: 'Scale', type: 'float', default: 6.0 },
      { id: 'angle', name: 'Angle', type: 'float', default: 2.0 },
    ],
    outputs: [
      { id: 'dist', name: 'Dist', type: 'float' },
      { id: 'cell', name: 'CellID', type: 'float' },
    ],
    helpers: ['voronoi'],
    emit: ({ ins, varName }) => ({
      _pre: `vec2 ${varName}_v = sge_voronoi((${ins.uv}) * ${ins.scale}, ${ins.angle});`,
      dist: `${varName}_v.x`,
      cell: `${varName}_v.y`,
    }),
  });

  reg({
    type: 'WorleyEdge',
    title: '워를리 균열 (Worley Edge)',
    shortTitle: 'WorleyEdge',
    category: 'noise',
    keywords: 'worley crack edge cell lava 균열 워를리 용암',
    inputs: [
      { id: 'uv', name: 'UV', type: 'vec2', defaultSource: 'uv' },
      { id: 'scale', name: 'Scale', type: 'float', default: 5.0 },
      { id: 'angle', name: 'Angle', type: 'float', default: 1.5 },
    ],
    outputs: [{ id: 'out', name: 'Edge', type: 'float' }],
    helpers: ['worley'],
    emit: ({ ins }) => ({ out: `sge_worleyEdge((${ins.uv}) * ${ins.scale}, ${ins.angle})` }),
  });

  /* ----------------------- COLOR (9) ----------------------- */
  reg({
    type: 'Color',
    title: '색상 (Color)',
    shortTitle: 'Color',
    category: 'color',
    keywords: 'color rgb picker swatch 색상 컬러 피커',
    inputs: [],
    outputs: [
      { id: 'rgb', name: 'RGB', type: 'vec3' },
      { id: 'a', name: 'A', type: 'float' },
    ],
    params: [
      { id: 'color', label: '색상', type: 'color', default: [0.35, 0.72, 1.0] },
      { id: 'alpha', label: '알파', type: 'float', default: 1.0, min: 0, max: 1, step: 0.01 },
    ],
    emit: ({ params }) => ({
      rgb: fd('vec3', params.color),
      a: f(params.alpha),
    }),
  });

  reg({
    type: 'ColorRamp',
    title: '컬러 램프 (Color Ramp)',
    shortTitle: 'ColorRamp',
    category: 'color',
    keywords: 'gradient color ramp stops 그라디언트 컬러램프 색띠',
    inputs: [{ id: 't', name: 'Fac', type: 'float', default: 0.5 }],
    outputs: [{ id: 'out', name: 'Color', type: 'vec3' }],
    params: [
      {
        id: 'stops',
        label: '그라디언트',
        type: 'ramp',
        default: [
          { pos: 0.0, color: [0.08, 0.1, 0.22] },
          { pos: 0.5, color: [0.25, 0.6, 0.9] },
          { pos: 1.0, color: [1.0, 0.95, 0.8] },
        ],
      },
    ],
    emit: ({ ins, params }) => {
      const raw = Array.isArray(params.stops) && params.stops.length >= 2
        ? params.stops
        : [
            { pos: 0, color: [0, 0, 0] },
            { pos: 1, color: [1, 1, 1] },
          ];
      const stops = raw
        .map((s) => ({ pos: SGE.clamp(Number(s.pos) || 0, 0, 1), color: s.color || [1, 1, 1] }))
        .sort((a, b) => a.pos - b.pos);
      const t = `clamp(${ins.t}, 0.0, 1.0)`;
      let expr = fd('vec3', stops[0].color);
      for (let i = 1; i < stops.length; i++) {
        const a = stops[i - 1];
        const b = stops[i];
        const cB = fd('vec3', b.color);
        const span = Math.max(b.pos - a.pos, 1e-4);
        expr = `mix(${expr}, ${cB}, clamp((${t} - ${f(a.pos)}) / ${f(span)}, 0.0, 1.0))`;
      }
      return { out: expr };
    },
  });

  reg({
    type: 'Blend',
    title: '색 혼합 (Blend)',
    shortTitle: 'Blend',
    category: 'color',
    keywords: 'blend overlay multiply screen add 혼합 블렌드 합성',
    inputs: [
      { id: 'a', name: 'Base', type: 'vec3', default: [0.5, 0.5, 0.5] },
      { id: 'b', name: 'Blend', type: 'vec3', default: [1.0, 0.5, 0.2] },
      { id: 't', name: 'Opacity', type: 'float', default: 1.0 },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'vec3' }],
    params: [
      {
        id: 'mode',
        label: '모드',
        type: 'select',
        default: '0',
        options: [
          ['0', 'Normal'], ['1', 'Multiply'], ['2', 'Screen'], ['3', 'Overlay'],
          ['4', 'Add'], ['5', 'Darken'], ['6', 'Lighten'], ['7', 'Difference'],
        ],
      },
    ],
    helpers: ['blend'],
    emit: ({ ins, params }) => ({
      out: `sge_blend(${ins.a}, ${ins.b}, ${ins.t}, ${parseInt(params.mode, 10) || 0})`,
    }),
  });

  reg({
    type: 'HueShift',
    title: '색조/채도 (HSV Adjust)',
    shortTitle: 'HSV',
    category: 'color',
    keywords: 'hue saturation value hsv 색조 채도 명도',
    inputs: [
      { id: 'col', name: 'Color', type: 'vec3', default: [1, 0.4, 0.4] },
      { id: 'hue', name: 'Hue', type: 'float', default: 0.0 },
      { id: 'sat', name: 'Sat', type: 'float', default: 1.0 },
      { id: 'val', name: 'Val', type: 'float', default: 1.0 },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'vec3' }],
    helpers: ['hsv'],
    emit: ({ ins }) => ({
      out: `sge_hsv2rgb(vec3(fract(sge_rgb2hsv(${ins.col}).x + ${ins.hue}), clamp(sge_rgb2hsv(${ins.col}).y * ${ins.sat}, 0.0, 1.0), max(sge_rgb2hsv(${ins.col}).z * ${ins.val}, 0.0)))`,
    }),
  });

  reg({
    type: 'Desaturate',
    title: '흑백 변환 (Desaturate)',
    shortTitle: 'Desat',
    category: 'color',
    keywords: 'grayscale desaturate luminance luma 흑백 채도 휘도',
    inputs: [
      { id: 'col', name: 'Color', type: 'vec3', default: [1, 1, 1] },
      { id: 'amount', name: 'Amount', type: 'float', default: 1.0 },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'vec3' }],
    emit: ({ ins }) => ({
      out: `mix(${ins.col}, vec3(dot(${ins.col}, vec3(0.2126, 0.7152, 0.0722))), clamp(${ins.amount}, 0.0, 1.0))`,
    }),
  });

  reg({
    type: 'Contrast',
    title: '대비 (Contrast)',
    shortTitle: 'Contrast',
    category: 'color',
    keywords: 'contrast brightness 대비 밝기',
    inputs: [
      { id: 'col', name: 'Color', type: 'vec3', default: [0.5, 0.5, 0.5] },
      { id: 'contrast', name: 'Contrast', type: 'float', default: 1.2 },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'vec3' }],
    emit: ({ ins }) => ({
      out: `max(((${ins.col}) - 0.5) * ${ins.contrast} + 0.5, vec3(0.0))`,
    }),
  });

  reg({
    type: 'Invert',
    title: '색 반전 (Invert)',
    shortTitle: 'Invert',
    category: 'color',
    keywords: 'invert negative reverse 색 반전 네거티브',
    inputs: [{ id: 'col', name: 'Color', type: 'vec3', default: [1, 1, 1] }],
    outputs: [{ id: 'out', name: 'Out', type: 'vec3' }],
    emit: ({ ins }) => ({ out: `(1.0 - ${ins.col})` }),
  });

  reg({
    type: 'Posterize',
    title: '포스터라이즈 (Posterize)',
    shortTitle: 'Posterize',
    category: 'color',
    keywords: 'posterize quantize toon cel band 계단화 툰 셀',
    dynamicOutput: true,
    inputs: [
      { id: 'x', name: 'In', type: 'float', default: 0.5 },
      { id: 'steps', name: 'Steps', type: 'float', default: 4.0 },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'float' }],
    resolveTypes: (inTypes) => {
      const t = inTypes.x || 'float';
      return { x: t, steps: 'float', out: t };
    },
    emit: ({ ins }) => ({
      out: `(floor(${ins.x} * max(${ins.steps}, 1.0)) / max(${ins.steps}, 1.0))`,
    }),
  });

  reg({
    type: 'Checkerboard',
    title: '체커보드 (Checkerboard)',
    shortTitle: 'Checker',
    category: 'color',
    keywords: 'checkerboard pattern grid tile 체커보드 격자 패턴',
    inputs: [
      { id: 'uv', name: 'UV', type: 'vec2', defaultSource: 'uv' },
      { id: 'scale', name: 'Scale', type: 'float', default: 8.0 },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'float' }],
    emit: ({ ins }) => ({
      out: `mod(floor((${ins.uv}).x * ${ins.scale}) + floor((${ins.uv}).y * ${ins.scale}), 2.0)`,
    }),
  });

  /* ----------------------- LIGHTING (7) ----------------------- */
  reg({
    type: 'Fresnel',
    title: '프레넬 (Fresnel)',
    shortTitle: 'Fresnel',
    category: 'lighting',
    keywords: 'fresnel rim edge glow hologram water 프레넬 림 가장자리 반사',
    inputs: [
      { id: 'normal', name: 'Normal', type: 'vec3', defaultSource: 'normal' },
      { id: 'view', name: 'ViewDir', type: 'vec3', defaultSource: 'view' },
      { id: 'power', name: 'Power', type: 'float', default: 3.0 },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'float' }],
    emit: ({ ins }) => ({
      out: `pow(clamp(1.0 - max(dot(normalize(${ins.normal} + vec3(0.0,1e-6,0.0)), normalize(${ins.view} + vec3(0.0,1e-6,0.0))), 0.0), 0.0, 1.0), max(${ins.power}, 0.05))`,
    }),
  });

  reg({
    type: 'Lambert',
    title: '람베르트 (N·L)',
    shortTitle: 'Lambert',
    category: 'lighting',
    keywords: 'lambert diffuse ndotl light 조명 확산광',
    inputs: [
      { id: 'normal', name: 'Normal', type: 'vec3', defaultSource: 'normal' },
      { id: 'lightDir', name: 'LightDir', type: 'vec3', defaultSource: 'lightDir' },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'float' }],
    emit: ({ ins }) => ({
      out: `max(dot(normalize(${ins.normal} + vec3(0.0,1e-6,0.0)), normalize(${ins.lightDir} + vec3(0.0,1e-6,0.0))), 0.0)`,
    }),
  });

  reg({
    type: 'HalfLambert',
    title: '하프 람베르트 (Half Lambert)',
    shortTitle: 'HalfLambert',
    category: 'lighting',
    keywords: 'half lambert wrap toon cel diffuse 하프 람베르트 툰',
    inputs: [
      { id: 'normal', name: 'Normal', type: 'vec3', defaultSource: 'normal' },
      { id: 'lightDir', name: 'LightDir', type: 'vec3', defaultSource: 'lightDir' },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'float' }],
    emit: ({ ins }) => ({
      out: `(dot(normalize(${ins.normal} + vec3(0.0,1e-6,0.0)), normalize(${ins.lightDir} + vec3(0.0,1e-6,0.0))) * 0.5 + 0.5)`,
    }),
  });

  reg({
    type: 'BlinnPhong',
    title: '블린-퐁 스페큘러 (Specular)',
    shortTitle: 'Specular',
    category: 'lighting',
    keywords: 'specular blinn phong highlight gloss 반사 하이라이트 광택',
    inputs: [
      { id: 'normal', name: 'Normal', type: 'vec3', defaultSource: 'normal' },
      { id: 'view', name: 'ViewDir', type: 'vec3', defaultSource: 'view' },
      { id: 'lightDir', name: 'LightDir', type: 'vec3', defaultSource: 'lightDir' },
      { id: 'shininess', name: 'Shininess', type: 'float', default: 48.0 },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'float' }],
    emit: ({ ins }) => ({
      out: `pow(max(dot(normalize(${ins.normal} + vec3(0.0,1e-6,0.0)), normalize(normalize(${ins.lightDir} + vec3(0.0,1e-6,0.0)) + normalize(${ins.view} + vec3(0.0,1e-6,0.0)))), 0.0), max(${ins.shininess}, 1.0))`,
    }),
  });

  reg({
    type: 'RimLight',
    title: '림 라이트 (Rim Light)',
    shortTitle: 'Rim',
    category: 'lighting',
    keywords: 'rim backlight edge silhouette toon 림라이트 역광 윤곽',
    inputs: [
      { id: 'normal', name: 'Normal', type: 'vec3', defaultSource: 'normal' },
      { id: 'view', name: 'ViewDir', type: 'vec3', defaultSource: 'view' },
      { id: 'min', name: 'Min', type: 'float', default: 0.45 },
      { id: 'max', name: 'Max', type: 'float', default: 0.9 },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'float' }],
    emit: ({ ins }) => ({
      out: `smoothstep(${ins.min}, ${ins.min} + max(${ins.max} - ${ins.min}, 0.001), 1.0 - max(dot(normalize(${ins.normal} + vec3(0.0,1e-6,0.0)), normalize(${ins.view} + vec3(0.0,1e-6,0.0))), 0.0))`,
    }),
  });

  reg({
    type: 'NormalFromHeight',
    title: '높이→노멀 (Normal From Height)',
    shortTitle: 'BumpNormal',
    category: 'lighting',
    keywords: 'normal bump height perturb wave 노멀 범프 높이',
    inputs: [
      { id: 'height', name: 'Height', type: 'float', default: 0.5 },
      { id: 'strength', name: 'Strength', type: 'float', default: 1.0 },
    ],
    outputs: [{ id: 'out', name: 'Normal', type: 'vec3' }],
    helpers: ['normalFromHeight'],
    emit: ({ ins, ctx }) => {
      if (ctx.stage === 'vert') return { out: 'normalize(vWorldNormal)' };
      if (ctx.mode === 'thumb') return { out: 'normalize(vec3(0.0, 0.0, 1.0))' };
      return { out: `sge_normalFromHeight(${ins.height}, ${ins.strength}, normalize(vWorldNormal), vWorldPos)` };
    },
  });

  reg({
    type: 'LightDirection',
    title: '조명 방향 (Light Dir)',
    shortTitle: 'LightDir',
    category: 'lighting',
    keywords: 'light direction sun key 조명 방향 태양',
    inputs: [],
    outputs: [{ id: 'out', name: 'Dir', type: 'vec3' }],
    emit: ({ ctx }) => ({
      out: ctx.mode === 'thumb' ? 'normalize(vec3(0.6, 0.7, 0.5))' : 'normalize(uLightDir)',
    }),
  });

  /* ----------------------- CUSTOM GLSL (1) ----------------------- */
  reg({
    type: 'CustomGLSL',
    title: '커스텀 GLSL (Expression)',
    shortTitle: 'GLSL',
    category: 'custom',
    keywords: 'custom glsl expression code script 커스텀 코드 식',
    inputs: [
      { id: 'a', name: 'A', type: 'float', default: 0.5 },
      { id: 'b', name: 'B', type: 'vec2', default: [0.5, 0.5] },
      { id: 'c', name: 'C', type: 'vec3', default: [1, 1, 1] },
    ],
    outputs: [{ id: 'out', name: 'Out', type: 'vec3' }],
    params: [
      { id: 'expr', label: 'GLSL 식 (a, b, c, uTime)', type: 'code', default: 'vec3(sin(a * 6.28 + uTime) * 0.5 + 0.5, b.x, b.y) * c' },
      { id: 'outType', label: '출력 타입', type: 'select', default: 'vec3', options: [['float', 'float'], ['vec2', 'vec2'], ['vec3', 'vec3'], ['vec4', 'vec4']] },
    ],
    resolveTypes: (inTypes, params) => ({
      a: 'float',
      b: 'vec2',
      c: 'vec3',
      out: params.outType || 'vec3',
    }),
    emit: ({ ins, params }) => {
      const expr = String(params.expr || 'vec3(0.0)')
        .replace(/\ba\b/g, `(${ins.a})`)
        .replace(/\bb\b/g, `(${ins.b})`)
        .replace(/\bc\b/g, `(${ins.c})`);
      return { out: `(${expr})` };
    },
  });

  /* ----------------------- SUBGRAPH (3) ----------------------- */
  reg({
    type: 'Subgraph',
    title: '서브그래프 (Subgraph)',
    shortTitle: 'Subgraph',
    category: 'subgraph',
    keywords: 'subgraph group macro reusable 서브그래프 묶음',
    inputs: [],
    outputs: [],
    params: [{ id: 'subgraphId', label: '서브그래프 ID', type: 'text', default: '' }],
    previewable: true,
    emit: () => ({}),
  });

  reg({
    type: 'SubgraphInput',
    title: '서브그래프 입력 (In)',
    shortTitle: 'SG Input',
    category: 'subgraph',
    keywords: 'subgraph input port 서브그래프 입력',
    hiddenInSearch: true,
    inputs: [],
    outputs: [{ id: 'out', name: 'Value', type: 'float' }],
    params: [
      { id: 'portId', label: '포트 ID', type: 'text', default: 'in_0' },
      { id: 'portName', label: '포트 이름', type: 'text', default: 'In' },
      { id: 'portType', label: '타입', type: 'select', default: 'float', options: [['float', 'float'], ['vec2', 'vec2'], ['vec3', 'vec3'], ['vec4', 'vec4']] },
    ],
    emit: () => ({ out: '0.0' }),
  });

  reg({
    type: 'SubgraphOutput',
    title: '서브그래프 출력 (Out)',
    shortTitle: 'SG Output',
    category: 'subgraph',
    keywords: 'subgraph output port 서브그래프 출력',
    hiddenInSearch: true,
    inputs: [{ id: 'in', name: 'Value', type: 'float', default: 0 }],
    outputs: [],
    params: [
      { id: 'portId', label: '포트 ID', type: 'text', default: 'out_0' },
      { id: 'portName', label: '포트 이름', type: 'text', default: 'Out' },
      { id: 'portType', label: '타입', type: 'select', default: 'float', options: [['float', 'float'], ['vec2', 'vec2'], ['vec3', 'vec3'], ['vec4', 'vec4']] },
    ],
    emit: () => ({}),
  });

  /* ----------------------- MASTER OUTPUT (1) ----------------------- */
  reg({
    type: 'Output',
    title: '셰이더 출력 (Master Output)',
    shortTitle: 'Output',
    category: 'output',
    keywords: 'output master final pbr 출력 마스터 최종',
    hiddenInSearch: true,
    previewable: false,
    inputs: [
      { id: 'albedo', name: 'Albedo', type: 'vec3', default: [0.65, 0.68, 0.75] },
      { id: 'emission', name: 'Emission', type: 'vec3', default: [0.0, 0.0, 0.0] },
      { id: 'alpha', name: 'Alpha', type: 'float', default: 1.0 },
      { id: 'alphaClip', name: 'AlphaClip', type: 'float', default: 0.0 },
      { id: 'metallic', name: 'Metallic', type: 'float', default: 0.05 },
      { id: 'roughness', name: 'Roughness', type: 'float', default: 0.38 },
      { id: 'normal', name: 'Normal', type: 'vec3', defaultSource: 'normal' },
      { id: 'vertexOffset', name: 'VertexOffset', type: 'vec3', default: [0.0, 0.0, 0.0] },
    ],
    outputs: [],
    params: [
      {
        id: 'blendMode',
        label: '블렌드 모드',
        type: 'select',
        default: 'opaque',
        options: [
          ['opaque', 'Opaque (불투명)'],
          ['alpha', 'Transparent (투명)'],
          ['additive', 'Additive (가산)'],
          ['cutout', 'Cutout (알파 클립)'],
        ],
      },
      { id: 'unlit', label: '언릿 (조명 끄기)', type: 'bool', default: false },
      { id: 'twoSided', label: '양면 렌더링', type: 'bool', default: false },
    ],
    emit: () => ({}),
  });

  function getNodeDef(type) {
    return NODE_DEFS[type] || null;
  }

  function getDefaultParams(type) {
    const def = NODE_DEFS[type];
    const out = {};
    if (!def) return out;
    for (const p of def.params) {
      out[p.id] = SGE.deepClone(p.default);
    }
    return out;
  }

  /**
   * Resolve ports for a specific node instance (handles dynamic Subgraph/SubgraphInput/SubgraphOutput/CustomGLSL ports).
   */
  function getNodePorts(node, rootGraph) {
    const def = NODE_DEFS[node.type];
    if (!def) return { inputs: [], outputs: [] };

    if (node.type === 'Subgraph') {
      const sgId = node.params && node.params.subgraphId;
      const sg = rootGraph && rootGraph.subgraphs && rootGraph.subgraphs[sgId];
      if (!sg) return { inputs: [], outputs: [] };
      return {
        inputs: (sg.inputs || []).map((p) => ({ id: p.id, name: p.name, type: p.type, default: p.type === 'float' ? 0 : [0, 0, 0, 1] })),
        outputs: (sg.outputs || []).map((p) => ({ id: p.id, name: p.name, type: p.type })),
      };
    }

    if (node.type === 'SubgraphInput') {
      const pt = (node.params && node.params.portType) || 'float';
      return { inputs: [], outputs: [{ id: 'out', name: (node.params && node.params.portName) || 'In', type: pt }] };
    }

    if (node.type === 'SubgraphOutput') {
      const pt = (node.params && node.params.portType) || 'float';
      return { inputs: [{ id: 'in', name: (node.params && node.params.portName) || 'Out', type: pt, default: pt === 'float' ? 0 : [0, 0, 0, 1] }], outputs: [] };
    }

    if (node.type === 'CustomGLSL') {
      const outType = (node.params && node.params.outType) || 'vec3';
      return {
        inputs: def.inputs,
        outputs: [{ id: 'out', name: 'Out', type: outType }],
      };
    }

    return {
      inputs: def.inputs,
      outputs: def.outputs,
    };
  }

  function getNodeDisplayTitle(node, rootGraph) {
    if (node.label) return node.label;
    if (node.type === 'Subgraph') {
      const sg = rootGraph && rootGraph.subgraphs && rootGraph.subgraphs[node.params.subgraphId];
      return sg ? sg.name : '서브그래프';
    }
    if (node.type === 'SubgraphInput') return '입력: ' + ((node.params && node.params.portName) || 'In');
    if (node.type === 'SubgraphOutput') return '출력: ' + ((node.params && node.params.portName) || 'Out');
    const def = NODE_DEFS[node.type];
    return def ? def.shortTitle : node.type;
  }

  function getNodeCatalogList(rootGraph) {
    const list = [];
    for (const key of Object.keys(NODE_DEFS)) {
      const def = NODE_DEFS[key];
      if (def.hiddenInSearch || def.type === 'Subgraph') continue;
      list.push({
        type: def.type,
        title: def.title,
        shortTitle: def.shortTitle,
        category: def.category,
        keywords: def.keywords || '',
        inputs: def.inputs,
        outputs: def.outputs,
      });
    }
    // Add saved user subgraphs
    if (rootGraph && rootGraph.subgraphs) {
      for (const sg of Object.values(rootGraph.subgraphs)) {
        list.push({
          type: 'Subgraph',
          subgraphId: sg.id,
          title: `${sg.name} (Subgraph)`,
          shortTitle: sg.name,
          category: 'subgraph',
          keywords: `subgraph 서브그래프 ${sg.name}`,
          inputs: sg.inputs || [],
          outputs: sg.outputs || [],
        });
      }
    }
    return list;
  }

  function countPlaceableNodeTypes() {
    let n = 0;
    for (const k of Object.keys(NODE_DEFS)) {
      const d = NODE_DEFS[k];
      if (!d.hiddenInSearch && d.type !== 'Subgraph') n++;
    }
    return n;
  }

  SGE.NODE_DEFS = NODE_DEFS;
  SGE.getNodeDef = getNodeDef;
  SGE.getDefaultParams = getDefaultParams;
  SGE.getNodePorts = getNodePorts;
  SGE.getNodeDisplayTitle = getNodeDisplayTitle;
  SGE.getNodeCatalogList = getNodeCatalogList;
  SGE.countPlaceableNodeTypes = countPlaceableNodeTypes;
})((window.SGE = window.SGE || {}));
