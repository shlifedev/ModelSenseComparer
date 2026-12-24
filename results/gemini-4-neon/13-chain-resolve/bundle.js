/* AETHER CIRCUIT — Built from out/src/ via zero-dependency bundler for file:// compatibility */
(function () {
  "use strict";

  // ==================== src/engine/bignum.js ====================
// Pure deterministic BigNum ({ m, e }) arithmetic for 0 .. 1e1000+ without Infinity/NaN.
// Canonical invariant: either { m: 0, e: 0 } or 1 <= |m| < 10 with integer e.

function normalize(m, e) {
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

function bn(value) {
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

function bnFromExp(m, e) {
  return normalize(m, e);
}

function bnZero() {
  return { m: 0, e: 0 };
}

function bnOne() {
  return { m: 1, e: 0 };
}

function bnIsZero(a) {
  return !a || a.m === 0;
}

function bnClone(a) {
  return a ? { m: a.m, e: a.e } : { m: 0, e: 0 };
}

function bnAdd(rawA, rawB) {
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

function bnMul(rawA, rawB) {
  const a = bn(rawA);
  const b = bn(rawB);
  if (a.m === 0 || b.m === 0) return { m: 0, e: 0 };
  return normalize(a.m * b.m, a.e + b.e);
}

function bnScale(rawA, scalar) {
  if (!Number.isFinite(scalar) || scalar === 0) return { m: 0, e: 0 };
  const a = bn(rawA);
  if (a.m === 0) return { m: 0, e: 0 };
  return normalize(a.m * scalar, a.e);
}

function bnLog10(rawA) {
  const a = bn(rawA);
  if (a.m <= 0) return -Infinity;
  return Math.log10(a.m) + a.e;
}

function bnPow(rawBase, expNum) {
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

function bnCmp(rawA, rawB) {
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

function bnGte(a, b) {
  return bnCmp(a, b) >= 0;
}

function bnMax(a, b) {
  return bnCmp(a, b) >= 0 ? bn(a) : bn(b);
}

function bnToNumber(rawA) {
  const a = bn(rawA);
  if (a.m === 0) return 0;
  if (a.e > 308) return a.m > 0 ? Infinity : -Infinity;
  if (a.e < -308) return 0;
  return a.m * Math.pow(10, a.e);
}

function bnRatioLog(rawCurrent, rawTarget) {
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

function bnCanonicalKey(rawA) {
  const a = bn(rawA);
  if (a.m === 0) return '0e0';
  // Round mantissa to 9 decimal places to eliminate platform/order sub-ULP noise
  const roundedM = Number(a.m.toFixed(9));
  const norm = normalize(roundedM, a.e);
  return `${norm.m.toFixed(9)}e${norm.e}`;
}

  // ==================== src/engine/rng.js ====================
// Pure deterministic PRNG (Mulberry32) with explicit state passing.
// Zero side effects, zero Date/Math.random usage.

function nextRand(rngState) {
  let t = (rngState + 0x6D2B79F5) >>> 0;
  const nextState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, state: nextState };
}

function randInt(rngState, min, maxInclusive) {
  const { value, state } = nextRand(rngState);
  const span = maxInclusive - min + 1;
  return { value: min + Math.floor(value * span), state };
}

function randPick(rngState, list) {
  if (!list || list.length === 0) return { value: null, state: rngState };
  const { value: idx, state } = randInt(rngState, 0, list.length - 1);
  return { value: list[idx], state };
}

function randShuffle(rngState, list) {
  const arr = list.slice();
  let s = rngState;
  for (let i = arr.length - 1; i > 0; i--) {
    const r = randInt(s, 0, i);
    s = r.state;
    const tmp = arr[i];
    arr[i] = arr[r.value];
    arr[r.value] = tmp;
  }
  return { value: arr, state: s };
}

  // ==================== src/engine/catalog.js ====================
// Pure catalog of 26 interlocking effects (18 Conduit Nodes + 8 Global Overclock Modules)
// plus the 10-round target score progression (3 digits -> 1e30).

const GRID_SIZE = 5;
const CELL_COUNT = GRID_SIZE * GRID_SIZE;
const MAX_ROUNDS = 10;
const TURNS_PER_ROUND = 3;
const MAX_MODULES = 6;
const MAX_NODE_LEVEL = 5;

// Cardinal directions: 0=North, 1=East, 2=South, 3=West
const DIRS = [
  { id: 0, dr: -1, dc: 0, name: 'N', arrow: '↑' },
  { id: 1, dr: 0, dc: 1, name: 'E', arrow: '→' },
  { id: 2, dr: 1, dc: 0, name: 'S', arrow: '↓' },
  { id: 3, dr: 0, dc: -1, name: 'W', arrow: '←' },
];

const DIAG_DIRS = [
  { dr: -1, dc: -1 },
  { dr: -1, dc: 1 },
  { dr: 1, dc: 1 },
  { dr: 1, dc: -1 },
];

// 10-round target scores: Round 1 = 350 (3 digits) ... Round 10 = 1.00e30
const ROUND_TARGETS = [
  bnFromExp(3.5, 2),   // R1:  350
  bnFromExp(2.4, 3),   // R2:  2,400
  bnFromExp(2.8, 4),   // R3:  28,000
  bnFromExp(6.5, 5),   // R4:  650,000
  bnFromExp(4.5, 7),   // R5:  45M
  bnFromExp(8.0, 10),  // R6:  80B
  bnFromExp(5.0, 14),  // R7:  500T
  bnFromExp(1.0, 19),  // R8:  1.00e19
  bnFromExp(2.5, 24),  // R9:  2.50e24
  bnFromExp(1.0, 30),  // R10: 1.00e30
];

// 18 Conduit Node Archetypes
const NODE_DEFS = {
  spark_core: {
    id: 'spark_core',
    kind: 'node',
    name: '스파크 코어',
    shortName: '스파크',
    category: 'base',
    tier: 1,
    cost: 12,
    maxHeat: 6,
    rotatable: true,
    desc: '기본 전하를 생성하고 정면과 우측 2방향으로 펄스를 방출합니다. 같은 연쇄에서 재발동 시 열기당 +35% 증폭.',
    synergy: '프리즘 분광기, 축전기',
  },
  accumulator: {
    id: 'accumulator',
    kind: 'node',
    name: '연쇄 축전기',
    shortName: '축전기',
    category: 'base',
    tier: 1,
    cost: 14,
    maxHeat: 6,
    rotatable: true,
    desc: '현재 연쇄 단계 수에 비례해 대량의 기본 전하(+BASE)를 추가합니다. 10단계 이상이면 직각 분기 펄스를 추가 발사.',
    synergy: '공명 종, 메아리 중계기',
  },
  resonance_bell: {
    id: 'resonance_bell',
    kind: 'node',
    name: '공명 종',
    shortName: '공명 종',
    category: 'base',
    tier: 1,
    cost: 16,
    maxHeat: 5,
    rotatable: false,
    desc: '기본 전하를 더하고 상하좌우 인접한 노드에 동시에 공명 펄스를 퍼뜨립니다(병렬 파동 생성).',
    synergy: '프리즘 분광기, 공명 조율기',
  },
  mineral_vein: {
    id: 'mineral_vein',
    kind: 'node',
    name: '에테르 광맥',
    shortName: '광맥',
    category: 'base',
    tier: 1,
    cost: 15,
    maxHeat: 6,
    rotatable: true,
    desc: '기본 전하를 더하고 발동할 때마다 영구적으로 자체 출력이 성장합니다. 시계 방향으로 펄스를 전달.',
    synergy: '메아리 중계기, 사이펀 흡수기',
  },
  siphon_drain: {
    id: 'siphon_drain',
    kind: 'node',
    name: '사이펀 흡수기',
    shortName: '사이펀',
    category: 'base',
    tier: 2,
    cost: 20,
    maxHeat: 5,
    rotatable: false,
    desc: '주변 4칸 노드의 누적 열기(Heat)를 읽어 막대한 기본 전하로 변환하고 가장 뜨거운 인접 노드로 펄스를 전송.',
    synergy: '공명 종, 엔트로피 증폭기',
  },

  prism_splitter: {
    id: 'prism_splitter',
    kind: 'node',
    name: '프리즘 분광기',
    shortName: '프리즘',
    category: 'chain',
    tier: 1,
    cost: 16,
    maxHeat: 5,
    rotatable: true,
    desc: '들어온 펄스를 양옆 2갈래로 동시에 분할(Lv3+ 정면 포함 3갈래)하고 배수 ×1.35를 부여합니다.',
    synergy: '플럭스 렌즈, 공명 조율기',
  },
  echo_relay: {
    id: 'echo_relay',
    kind: 'node',
    name: '메아리 중계기',
    shortName: '메아리',
    category: 'chain',
    tier: 1,
    cost: 18,
    maxHeat: 5,
    rotatable: true,
    desc: '펄스를 앞으로 보내면서 인과적으로 이어지는 메아리 잔향 펄스를 한 박 뒤에 추가 발사해 대상을 재발동합니다.',
    synergy: '에테르 광맥, 초신성 씨앗',
  },
  wormhole_gate: {
    id: 'wormhole_gate',
    kind: 'node',
    name: '웜홀 게이트',
    shortName: '웜홀',
    category: 'chain',
    tier: 2,
    cost: 22,
    maxHeat: 5,
    rotatable: false,
    desc: '펄스를 보드 반대편의 다른 웜홀 또는 가장 먼 노드로 도약시키며, 이동 거리당 ×1.45 배수를 곱합니다.',
    synergy: '플럭스 렌즈, 테슬라 코일',
  },
  phase_mirror: {
    id: 'phase_mirror',
    kind: 'node',
    name: '위상 거울',
    shortName: '위상 거울',
    category: 'chain',
    tier: 2,
    cost: 19,
    maxHeat: 6,
    rotatable: true,
    desc: '펄스를 90° 회전 반사시키며, 배수 계열 노드를 거쳐 온 펄스라면 직전 배수 상승을 공명 복제합니다.',
    synergy: '플럭스 렌즈, 진자 기어',
  },
  tesla_coil: {
    id: 'tesla_coil',
    kind: 'node',
    name: '테슬라 코일',
    shortName: '테슬라',
    category: 'chain',
    tier: 2,
    cost: 24,
    maxHeat: 4,
    rotatable: false,
    desc: '반경 2칸 이내 최대 3개 노드로 동시에 번개 아크를 방출하고 아크마다 기본 전하와 ×1.25 배수를 더합니다.',
    synergy: '초신성 씨앗, 충돌 넥서스',
  },

  flux_lens: {
    id: 'flux_lens',
    kind: 'node',
    name: '플럭스 렌즈',
    shortName: '플럭스',
    category: 'mult',
    tier: 1,
    cost: 15,
    maxHeat: 7,
    rotatable: true,
    desc: '배수(MULT)를 크게 증폭합니다. 프리즘이나 웜홀을 거쳐 들어온 펄스면 추가 ×1.5 굴절 보너스!',
    synergy: '프리즘 분광기, 웜홀 게이트',
  },
  catalyst_forge: {
    id: 'catalyst_forge',
    kind: 'node',
    name: '촉매 용광로',
    shortName: '촉매로',
    category: 'mult',
    tier: 2,
    cost: 22,
    maxHeat: 6,
    rotatable: true,
    desc: '배수를 증폭하고 인접 4칸 노드에 오버클럭(+35% 위력 중첩)을 영구 부여합니다.',
    synergy: '공명 종, 에테르 첨탑',
  },
  pendulum_gear: {
    id: 'pendulum_gear',
    kind: 'node',
    name: '진자 기어',
    shortName: '진자',
    category: 'mult',
    tier: 2,
    cost: 21,
    maxHeat: 7,
    rotatable: true,
    desc: '홀수 회차엔 강력한 배수(×MULT)와 시계 방향 전환, 짝수 회차엔 배수 비례 전하(+BASE)와 반시계 이중 방출!',
    synergy: '위상 거울, 메아리 중계기',
  },
  harmonic_chord: {
    id: 'harmonic_chord',
    kind: 'node',
    name: '화음 공진기',
    shortName: '화음기',
    category: 'mult',
    tier: 2,
    cost: 24,
    maxHeat: 6,
    rotatable: true,
    desc: '이번 연쇄에서 발동한 서로 다른 효과 종류 수만큼 지수적으로 배수(×1.24^종류)를 곱합니다.',
    synergy: '스펙트럼 왕관, 다양한 조합',
  },
  collider_nexus: {
    id: 'collider_nexus',
    kind: 'node',
    name: '충돌 넥서스',
    shortName: '넥서스',
    category: 'mult',
    tier: 3,
    cost: 28,
    maxHeat: 6,
    rotatable: false,
    desc: '여러 갈래 펄스가 합류해 2회 충전될 때마다 핵융합 폭발! 막대한 배수 곱셈과 대각선 4방향 충격파 방출.',
    synergy: '프리즘 분광기, 테슬라 코일, 중력 우물',
  },

  aether_spire: {
    id: 'aether_spire',
    kind: 'node',
    name: '에테르 첨탑',
    shortName: '첨탑',
    category: 'exp',
    tier: 2,
    cost: 26,
    maxHeat: 6,
    rotatable: true,
    desc: '지수(EXP)를 직접 끌어올립니다(+0.14~0.34). 점수 = BASE × MULT^EXP 이므로 후반 1e30 돌파의 핵심!',
    synergy: '특이점 코어, 촉매 용광로',
  },
  singularity_core: {
    id: 'singularity_core',
    kind: 'node',
    name: '특이점 코어',
    shortName: '특이점',
    category: 'exp',
    tier: 3,
    cost: 34,
    maxHeat: 5,
    rotatable: false,
    desc: '현재 지수(EXP)에 배율(×1.14~1.30)을 곱하고 주변 8칸 중 가장 활력이 높은 두 노드로 중력 파동을 발사합니다.',
    synergy: '에테르 첨탑, 초신성 씨앗',
  },
  supernova_seed: {
    id: 'supernova_seed',
    kind: 'node',
    name: '초신성 씨앗',
    shortName: '초신성',
    category: 'exp',
    tier: 3,
    cost: 32,
    maxHeat: 6,
    rotatable: false,
    desc: '펄스를 3회 흡수하면 초신성 폭발! 배수 ×12~36, 지수 +0.35~0.75를 더하고 4방향 플라즈마 빔을 동시 발사.',
    synergy: '테슬라 코일, 메아리 중계기, 중력 우물',
  },
};

// 8 Global Reactive Overclock Modules (Relics)
const MODULE_DEFS = {
  overdrive_cap: {
    id: 'overdrive_cap',
    kind: 'module',
    name: '과부하 축전기',
    shortName: '과부하',
    category: 'module',
    tier: 1,
    cost: 22,
    desc: '연쇄 5단계마다 자동 방전되어 배수 ×1.65를 증폭합니다.',
  },
  sympathetic_tuner: {
    id: 'sympathetic_tuner',
    kind: 'module',
    name: '공명 조율기',
    shortName: '조율기',
    category: 'module',
    tier: 2,
    cost: 28,
    desc: '펄스가 2갈래 이상 동시 분기할 때마다 공명이 일어나 지수 +0.08을 더합니다.',
  },
  chain_momentum: {
    id: 'chain_momentum',
    kind: 'module',
    name: '연쇄 가속기',
    shortName: '가속기',
    category: 'module',
    tier: 2,
    cost: 26,
    desc: '연쇄가 15 / 30 / 45 / 60단계를 돌파할 때마다 배수 ×3.0과 지수 +0.16을 터뜨립니다.',
  },
  quantum_reverb: {
    id: 'quantum_reverb',
    kind: 'module',
    name: '양자 잔향',
    shortName: '양자잔향',
    category: 'module',
    tier: 1,
    cost: 24,
    desc: '턴당 첫 프리즘 또는 메아리 발동 시 반대편 코너 노드에 유령 펄스를 동시 점화합니다.',
  },
  entropy_amp: {
    id: 'entropy_amp',
    kind: 'module',
    name: '엔트로피 증폭기',
    shortName: '엔트로피',
    category: 'module',
    tier: 2,
    cost: 28,
    desc: '어떤 노드든 열기(Heat)가 3에 도달하면 과열 폭발을 일으켜 배수 ×2.2, 지수 +0.07을 더합니다.',
  },
  spectrum_crown: {
    id: 'spectrum_crown',
    kind: 'module',
    name: '스펙트럼 왕관',
    shortName: '왕관',
    category: 'module',
    tier: 3,
    cost: 34,
    desc: '최종 폭발 직전, 이번 연쇄에 참여한 고유 효과 종류 수만큼 최종 점수를 ×(1.55^종류) 배 증폭합니다.',
  },
  gravity_well: {
    id: 'gravity_well',
    kind: 'module',
    name: '중력 우물',
    shortName: '중력우물',
    category: 'module',
    tier: 3,
    cost: 32,
    desc: '충돌 넥서스나 초신성이 폭발할 때마다 지수 ×1.14 증폭 및 인접 노드로 반동 펄스를 쏩니다.',
  },
  zero_point_reactor: {
    id: 'zero_point_reactor',
    kind: 'module',
    name: '영점 반응로',
    shortName: '영점로',
    category: 'module',
    tier: 3,
    cost: 36,
    desc: '최종 폭발 직전, 누적된 BASE 자릿수당 배수를 추가 증폭하고 6라운드 이상이면 지수 +0.35를 더합니다.',
  },
};

const ALL_NODE_IDS = Object.keys(NODE_DEFS);
const ALL_MODULE_IDS = Object.keys(MODULE_DEFS);
const ALL_EFFECT_COUNT = ALL_NODE_IDS.length + ALL_MODULE_IDS.length; // 26 effects!

function getEffectDef(id) {
  return NODE_DEFS[id] || MODULE_DEFS[id] || null;
}

function cellToRC(idx) {
  return { r: Math.floor(idx / GRID_SIZE), c: idx % GRID_SIZE };
}

function rcToCell(r, c) {
  if (r < 0 || r >= GRID_SIZE || c < 0 || c >= GRID_SIZE) return -1;
  return r * GRID_SIZE + c;
}

function stepInDir(cellIdx, dirId, wrap = false) {
  const { r, c } = cellToRC(cellIdx);
  const d = DIRS[((dirId % 4) + 4) % 4];
  let nr = r + d.dr;
  let nc = c + d.dc;
  if (wrap) {
    nr = (nr + GRID_SIZE) % GRID_SIZE;
    nc = (nc + GRID_SIZE) % GRID_SIZE;
    return rcToCell(nr, nc);
  }
  return rcToCell(nr, nc);
}

function manhattan(a, b) {
  const pa = cellToRC(a);
  const pb = cellToRC(b);
  return Math.abs(pa.r - pb.r) + Math.abs(pa.c - pb.c);
}

  // ==================== src/engine/rules.js ====================
// Pure synchronous Rules Engine for AETHER CIRCUIT.
// STRICT PURITY: Zero timers, zero animations, zero DOM/window/Date/Math.random references.
// Given (state, input), synchronously computes the complete chain outcome and causal DAG event list.



const MAX_PULSE_EVENTS = 78; // Main chain cap; leaves dedicated headroom for finale modules + climax
const MAX_EXP_CAP = 9.5;     // Keeps late-game peak squarely in the iconic 1e30..1e60 cosmic range

function cloneNode(node) {
  if (!node) return null;
  return {
    type: node.type,
    level: node.level,
    dir: node.dir,
    permBonus: node.permBonus || 0,
    overclock: node.overclock || 0,
  };
}

function cloneState(state) {
  return {
    seed: state.seed,
    rngState: state.rngState,
    mode: state.mode,
    phase: state.phase,
    round: state.round,
    turnsLeft: state.turnsLeft,
    roundScore: bnClone(state.roundScore),
    targetScore: bnClone(state.targetScore),
    bestChain: state.bestChain,
    peakScore: bnClone(state.peakScore),
    shards: state.shards,
    board: state.board.map(cloneNode),
    modules: state.modules.slice(),
    forge: state.forge
      ? {
          blueprintPicked: state.forge.blueprintPicked,
          blueprints: state.forge.blueprints.map((b) => ({ ...b })),
          shopOffers: state.forge.shopOffers.map((o) => ({ ...o })),
          rerollCost: state.forge.rerollCost,
        }
      : null,
    turnCount: state.turnCount,
    demoTriggerCell: state.demoTriggerCell !== undefined ? state.demoTriggerCell : null,
  };
}

function stateCanonicalHash(state) {
  const parts = [
    `p:${state.phase}`,
    `r:${state.round}`,
    `t:${state.turnsLeft}`,
    `tc:${state.turnCount}`,
    `rs:${bnCanonicalKey(state.roundScore)}`,
    `ts:${bnCanonicalKey(state.targetScore)}`,
    `ps:${bnCanonicalKey(state.peakScore)}`,
    `bc:${state.bestChain}`,
    `sh:${state.shards}`,
    `rng:${state.rngState}`,
    `m:${state.modules.join(',')}`,
    'b:' +
      state.board
        .map((n, i) =>
          n ? `${i}:${n.type}:${n.level}:${n.dir}:${n.permBonus}:${n.overclock}` : ''
        )
        .filter(Boolean)
        .join('|'),
  ];
  return parts.join(';');
}

function makeNode(type, level = 1, dir = 1, permBonus = 0, overclock = 0) {
  return { type, level, dir: ((dir % 4) + 4) % 4, permBonus, overclock };
}

function createInitialState(seed = 20261224) {
  const board = new Array(CELL_COUNT).fill(null);
  // Crafted starter circuit on the 5x5 lattice:
  // Round 1 target = 350. Good ignitions score crisp 3-digit numbers (~360-780) with a real parallel split!
  // Layout:
  //   .  .  .  .  .
  //   .  SC PS FL .
  //   .  AC MV .  .
  //   .  .  .  .  .
  board[rcToCell(1, 1)] = makeNode('spark_core', 1, 1);      // East & South -> Prism + Accumulator
  board[rcToCell(1, 2)] = makeNode('prism_splitter', 1, 1);  // Splits North & South -> Mineral Vein
  board[rcToCell(2, 1)] = makeNode('accumulator', 1, 1);     // East -> Mineral Vein
  board[rcToCell(2, 2)] = makeNode('mineral_vein', 1, 1);    // East -> Flux Lens
  board[rcToCell(2, 3)] = makeNode('flux_lens', 1, 0);       // North (clean 3-digit Round 1!)

  return {
    seed,
    rngState: (seed >>> 0) || 1,
    mode: 'run',
    phase: 'play',
    round: 1,
    turnsLeft: TURNS_PER_ROUND,
    roundScore: bnZero(),
    targetScore: bnClone(ROUND_TARGETS[0]),
    bestChain: 0,
    peakScore: bnZero(),
    shards: 30,
    board,
    modules: ['overdrive_cap'],
    forge: null,
    turnCount: 0,
    demoTriggerCell: null,
  };
}

// Showcase state for ?demo=1:
// 100% valid Round 10 board featuring ALL 18 distinct Node types + 6 Modules (24 effects total!),
// engineered so clicking the glowing origin node (cell 12) triggers a 75+ step DAG cascade
// with 21+ distinct effects firing and score surging past 1.00e30 in one single input.
function createDemoState(seed = 9001) {
  const board = new Array(CELL_COUNT).fill(null);

  // Row 0
  board[rcToCell(0, 0)] = makeNode('wormhole_gate', 2, 1);
  board[rcToCell(0, 1)] = makeNode('aether_spire', 2, 1);
  board[rcToCell(0, 2)] = makeNode('catalyst_forge', 2, 2);
  board[rcToCell(0, 3)] = makeNode('flux_lens', 2, 2);
  board[rcToCell(0, 4)] = makeNode('singularity_core', 2, 3);

  // Row 1
  board[rcToCell(1, 0)] = makeNode('siphon_drain', 2, 1);
  board[rcToCell(1, 1)] = makeNode('tesla_coil', 3, 1);
  board[rcToCell(1, 2)] = makeNode('supernova_seed', 2, 2);
  board[rcToCell(1, 3)] = makeNode('echo_relay', 3, 2);
  board[rcToCell(1, 4)] = makeNode('aether_spire', 2, 2);

  // Row 2
  board[rcToCell(2, 0)] = makeNode('mineral_vein', 2, 0, 140);
  board[rcToCell(2, 1)] = makeNode('resonance_bell', 3, 0);
  board[rcToCell(2, 2)] = makeNode('spark_core', 3, 1);        // Trigger Origin (cell 12)
  board[rcToCell(2, 3)] = makeNode('prism_splitter', 3, 1);
  board[rcToCell(2, 4)] = makeNode('phase_mirror', 2, 2);

  // Row 3
  board[rcToCell(3, 0)] = makeNode('wormhole_gate', 2, 0);
  board[rcToCell(3, 1)] = makeNode('pendulum_gear', 2, 0);
  board[rcToCell(3, 2)] = makeNode('collider_nexus', 3, 3);
  board[rcToCell(3, 3)] = makeNode('harmonic_chord', 2, 3);
  board[rcToCell(3, 4)] = makeNode('singularity_core', 2, 3);

  // Row 4
  board[rcToCell(4, 0)] = makeNode('accumulator', 2, 0);
  board[rcToCell(4, 1)] = makeNode('flux_lens', 2, 0);
  board[rcToCell(4, 2)] = makeNode('echo_relay', 3, 0);
  board[rcToCell(4, 3)] = makeNode('catalyst_forge', 2, 3);
  board[rcToCell(4, 4)] = makeNode('tesla_coil', 3, 0);

  return {
    seed,
    rngState: (seed >>> 0) || 9001,
    mode: 'demo',
    phase: 'play',
    round: MAX_ROUNDS,
    turnsLeft: TURNS_PER_ROUND,
    roundScore: bnZero(),
    targetScore: bnClone(ROUND_TARGETS[MAX_ROUNDS - 1]), // 1.00e30
    bestChain: 0,
    peakScore: bnZero(),
    shards: 120,
    board,
    modules: [
      'overdrive_cap',
      'sympathetic_tuner',
      'chain_momentum',
      'entropy_amp',
      'gravity_well',
      'spectrum_crown',
    ],
    forge: null,
    turnCount: 0,
    demoTriggerCell: rcToCell(2, 2),
  };
}

// Deterministic random state generator for ?verify=1 (1,000 random games across all 10 rounds)
function createRandomState(seed) {
  let rng = (seed * 2654435761 + 1013904223) >>> 0;
  if (rng === 0) rng = 1;

  const rRound = randInt(rng, 1, MAX_ROUNDS);
  rng = rRound.state;
  const round = rRound.value;

  const board = new Array(CELL_COUNT).fill(null);
  // Populate 7..22 nodes scaled loosely with round so we test short, medium, and giant chains
  const minNodes = Math.min(20, 6 + round);
  const maxNodes = Math.min(25, 11 + Math.floor(round * 1.4));
  const rCount = randInt(rng, minNodes, maxNodes);
  rng = rCount.state;
  const nodeCount = rCount.value;

  const indices = Array.from({ length: CELL_COUNT }, (_, i) => i);
  const shuf = randShuffle(rng, indices);
  rng = shuf.state;

  // Filter node pool slightly by round tier while keeping rich variety
  const maxTier = round <= 2 ? 2 : 3;
  const eligibleNodes = ALL_NODE_IDS.filter((id) => NODE_DEFS[id].tier <= maxTier);

  for (let i = 0; i < nodeCount; i++) {
    const cell = shuf.value[i];
    const rType = randPick(rng, eligibleNodes);
    rng = rType.state;
    const maxLvl = Math.min(MAX_NODE_LEVEL, 1 + Math.floor(round / 2));
    const rLvl = randInt(rng, 1, maxLvl);
    rng = rLvl.state;
    const rDir = randInt(rng, 0, 3);
    rng = rDir.state;
    board[cell] = makeNode(rType.value, rLvl.value, rDir.value, 0, 0);
  }

  // Equip 1..6 random distinct modules
  const modShuf = randShuffle(rng, ALL_MODULE_IDS);
  rng = modShuf.state;
  const rModCount = randInt(rng, 1, Math.min(MAX_MODULES, 1 + Math.ceil(round * 0.6)));
  rng = rModCount.state;
  const modules = modShuf.value.slice(0, rModCount.value);

  return {
    seed,
    rngState: rng,
    mode: 'run',
    phase: 'play',
    round,
    turnsLeft: TURNS_PER_ROUND,
    roundScore: bnZero(),
    targetScore: bnClone(ROUND_TARGETS[round - 1]),
    bestChain: 0,
    peakScore: bnZero(),
    shards: 20 + round * 10,
    board,
    modules,
    forge: null,
    turnCount: 0,
    demoTriggerCell: null,
  };
}

function getValidIgnitionCells(state) {
  if (!state || state.phase !== 'play' || state.turnsLeft <= 0) return [];
  const cells = [];
  for (let i = 0; i < CELL_COUNT; i++) {
    if (state.board[i]) cells.push(i);
  }
  return cells;
}

// Compute current projected score from (base, mult, exp, finalMult)
function computeTurnYield(base, mult, exp, finalMult) {
  const safeMult = bnMax(mult, bnOne());
  const powered = bnPow(safeMult, exp);
  return bnMul(bnMul(base, powered), finalMult);
}

function dedupeDeps(list) {
  if (!list || list.length <= 1) return list ? list.slice() : [];
  const seen = new Set();
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const id = list[i];
    if (id && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

// Create Forge offers deterministically using state.rngState
function buildForgeOffers(state) {
  let rng = state.rngState;
  const nextRound = Math.min(MAX_ROUNDS, state.round + 1);
  const maxTier = nextRound <= 2 ? 1 : nextRound <= 4 ? 2 : 3;

  const nodePool = ALL_NODE_IDS.filter((id) => NODE_DEFS[id].tier <= maxTier);
  const unownedModules = ALL_MODULE_IDS.filter(
    (id) => !state.modules.includes(id) && MODULE_DEFS[id].tier <= maxTier
  );

  // 3 Free Blueprint choices (2 nodes + 1 module if space & available, else 3 nodes)
  const bpNodesShuf = randShuffle(rng, nodePool);
  rng = bpNodesShuf.state;
  const blueprints = [
    { kind: 'node', id: bpNodesShuf.value[0] },
    { kind: 'node', id: bpNodesShuf.value[1] || bpNodesShuf.value[0] },
  ];
  if (state.modules.length < MAX_MODULES && unownedModules.length > 0) {
    const bpMod = randPick(rng, unownedModules);
    rng = bpMod.state;
    blueprints.push({ kind: 'module', id: bpMod.value });
  } else {
    blueprints.push({ kind: 'node', id: bpNodesShuf.value[2] || bpNodesShuf.value[0] });
  }

  // 4 Shop Offers (3 nodes + 1 module if eligible)
  const shopOffers = [];
  const shufShop = randShuffle(rng, nodePool);
  rng = shufShop.state;
  for (let i = 0; i < 3; i++) {
    const id = shufShop.value[i % shufShop.value.length];
    shopOffers.push({
      uid: `offer_${state.round}_${i}_${rng & 0xffff}`,
      kind: 'node',
      id,
      cost: NODE_DEFS[id].cost,
      bought: false,
    });
  }
  if (state.modules.length < MAX_MODULES && unownedModules.length > 0) {
    const mPick = randPick(rng, unownedModules);
    rng = mPick.state;
    shopOffers.push({
      uid: `offer_${state.round}_m_${rng & 0xffff}`,
      kind: 'module',
      id: mPick.value,
      cost: MODULE_DEFS[mPick.value].cost,
      bought: false,
    });
  } else {
    const id = shufShop.value[3 % shufShop.value.length];
    shopOffers.push({
      uid: `offer_${state.round}_3_${rng & 0xffff}`,
      kind: 'node',
      id,
      cost: NODE_DEFS[id].cost,
      bought: false,
    });
  }

  return {
    rngState: rng,
    forge: {
      blueprintPicked: false,
      blueprints,
      shopOffers,
      rerollCost: 10,
    },
  };
}

/**
 * Core synchronous chain resolution.
 * Accepts (state, startCell) and returns { valid, prevState, nextState, events, summary }.
 * Every emitted event has explicit causal `deps` derived strictly from pulse causation,
 * cell state hazards, convergence joins, and non-commutative channel hazards.
 */
function resolveIgnition(state, startCell) {
  if (!state || state.phase !== 'play' || state.turnsLeft <= 0) {
    return { valid: false, reason: 'not_playable', prevState: state, nextState: state, events: [], summary: null };
  }
  if (startCell < 0 || startCell >= CELL_COUNT || !state.board[startCell]) {
    return { valid: false, reason: 'empty_cell', prevState: state, nextState: state, events: [], summary: null };
  }

  const prevState = cloneState(state);
  const next = cloneState(state);
  next.turnsLeft -= 1;
  next.turnCount += 1;

  // Live accumulation channels during this ignition
  let base = bn(20 + next.round * 5);
  let mult = bnOne();
  let exp = 1.0;
  let finalMult = bnOne();

  // Per-chain runtime trackers (ephemeral to this ignition)
  const cellHeat = new Array(CELL_COUNT).fill(0);
  const cellLastEvent = new Array(CELL_COUNT).fill(null);
  const cellCharges = new Array(CELL_COUNT).fill(0);
  const cellChargeEventIds = Array.from({ length: CELL_COUNT }, () => []);
  const bellPingedFrom = Array.from({ length: CELL_COUNT }, () => new Set());
  const echoUsed = new Array(CELL_COUNT).fill(0);
  const entropyTriggered = new Set();
  const moduleLastEvent = {};
  const distinctEffects = new Set();
  const milestoneTriggered = new Set();
  let quantumReverbUsed = false;
  let lastMultFactor = 1.0;
  let totalActivations = 0;

  // Non-commutative channel hazard tracker for genuine DAG independence
  const channels = {
    base: { lastOp: 'none', barrier: [], batch: [] },
    mult: { lastOp: 'none', barrier: [], batch: [] },
    exp: { lastOp: 'none', barrier: [], batch: [] },
  };

  function getChannelDeps(chName, op) {
    const ch = channels[chName];
    if (ch.lastOp === 'none') return [];
    if (ch.lastOp === op) return ch.barrier;
    return ch.batch;
  }

  function recordChannelOp(chName, op, eventId) {
    const ch = channels[chName];
    if (ch.lastOp === 'none') {
      ch.lastOp = op;
      ch.barrier = [];
      ch.batch = [eventId];
    } else if (ch.lastOp === op) {
      ch.batch.push(eventId);
    } else {
      ch.barrier = ch.batch.slice();
      ch.lastOp = op;
      ch.batch = [eventId];
    }
  }

  const events = [];
  const hasChildren = new Set();
  let seqCounter = 0;

  function emitEvent(spec) {
    const id = `e${seqCounter}`;
    const deps = dedupeDeps(spec.deps || []);
    for (let i = 0; i < deps.length; i++) {
      hasChildren.add(deps[i]);
    }

    // Apply deltas to engine channels
    const d = spec.delta || {};
    if (d.baseAdd && d.baseAdd.m !== 0) {
      base = bnAdd(base, d.baseAdd);
      recordChannelOp('base', 'add', id);
    }
    if (d.multMul && d.multMul !== 1) {
      mult = bnScale(mult, d.multMul);
      recordChannelOp('mult', 'mul', id);
      lastMultFactor = d.multMul;
    }
    if (d.expAdd && d.expAdd !== 0) {
      exp = Math.min(MAX_EXP_CAP, Number((exp + d.expAdd).toFixed(6)));
      recordChannelOp('exp', 'add', id);
    }
    if (d.expMul && d.expMul !== 1) {
      exp = Math.min(MAX_EXP_CAP, Number((exp * d.expMul).toFixed(6)));
      recordChannelOp('exp', 'mul', id);
    }
    if (d.finalMultMul && d.finalMultMul !== 1) {
      finalMult = bnScale(finalMult, d.finalMultMul);
    }

    const projected = computeTurnYield(base, mult, exp, finalMult);
    const ev = {
      id,
      seq: seqCounter++,
      deps,
      kind: spec.kind,
      effectId: spec.effectId,
      effectName: spec.effectName,
      category: spec.category,
      cell: spec.cell !== undefined ? spec.cell : null,
      fromCell: spec.fromCell !== undefined ? spec.fromCell : null,
      beamStyle: spec.beamStyle || 'conduit',
      moduleSlot: spec.moduleSlot !== undefined ? spec.moduleSlot : null,
      delta: {
        baseAdd: d.baseAdd ? bnClone(d.baseAdd) : null,
        multMul: d.multMul || null,
        expAdd: d.expAdd || null,
        expMul: d.expMul || null,
        finalMultMul: d.finalMultMul || null,
        label: d.label || '',
      },
      cellHeatAfter: spec.cell !== undefined && spec.cell !== null ? cellHeat[spec.cell] : 0,
      cellChargeAfter: spec.cellChargeAfter !== undefined ? spec.cellChargeAfter : 0,
      cellChargeMax: spec.cellChargeMax !== undefined ? spec.cellChargeMax : 0,
      snapshot: {
        base: bnClone(base),
        mult: bnClone(mult),
        exp,
        finalMult: bnClone(finalMult),
        projectedTurnScore: projected,
        roundScore: bnClone(next.roundScore),
      },
    };
    events.push(ev);
    return ev;
  }

  function hasModule(modId) {
    return next.modules.indexOf(modId) !== -1;
  }

  function modSlot(modId) {
    return next.modules.indexOf(modId);
  }

  function emitModuleProc(modId, causeDeps, delta, extraCell = null, fromCell = null, isFinale = false) {
    if (!isFinale && events.length >= MAX_PULSE_EVENTS) return null;
    const def = MODULE_DEFS[modId];
    distinctEffects.add(modId);
    const allDeps = causeDeps.slice();
    if (moduleLastEvent[modId]) allDeps.push(moduleLastEvent[modId]);
    if (delta.baseAdd) allDeps.push(...getChannelDeps('base', 'add'));
    if (delta.multMul) allDeps.push(...getChannelDeps('mult', 'mul'));
    if (delta.expAdd) allDeps.push(...getChannelDeps('exp', 'add'));
    if (delta.expMul) allDeps.push(...getChannelDeps('exp', 'mul'));

    const ev = emitEvent({
      kind: 'MODULE_PROC',
      effectId: modId,
      effectName: def.name,
      category: 'module',
      cell: extraCell,
      fromCell,
      beamStyle: 'module',
      moduleSlot: modSlot(modId),
      deps: allDeps,
      delta,
    });
    moduleLastEvent[modId] = ev.id;
    return ev;
  }

  function effectiveMaxHeat(node) {
    const def = NODE_DEFS[node.type];
    if (node.type === 'supernova_seed') return Math.min(def.maxHeat, 2 + node.level);
    if (node.type === 'collider_nexus') return Math.min(def.maxHeat, 1 + node.level);
    return Math.min(def.maxHeat, 1 + node.level); // Lv1 -> 2, Lv2 -> 3, Lv3 -> 4, Lv4 -> 5, Lv5 -> 6
  }

  // Event 0: Player Ignition
  const startNode = next.board[startCell];
  const e0 = emitEvent({
    kind: 'IGNITE',
    effectId: startNode.type,
    effectName: `점화 · ${NODE_DEFS[startNode.type].name}`,
    category: 'chain',
    cell: startCell,
    fromCell: null,
    deps: [],
    delta: { label: 'IGNITE' },
  });

  // BFS Pulse Queue: each pulse carries causal sourceEventId
  const pulseQueue = [
    {
      targetCell: startCell,
      fromCell: null,
      inDir: startNode.dir,
      sourceEventId: e0.id,
      viaRefraction: false,
      viaMult: false,
      beamStyle: 'conduit',
    },
  ];

  let qHead = 0;
  while (qHead < pulseQueue.length && events.length < MAX_PULSE_EVENTS) {
    const pulse = pulseQueue[qHead++];
    const cell = pulse.targetCell;
    if (cell < 0 || cell >= CELL_COUNT) continue;
    const node = next.board[cell];
    if (!node) continue;

    const def = NODE_DEFS[node.type];
    if (cellHeat[cell] >= effectiveMaxHeat(node)) continue;

    cellHeat[cell] += 1;
    totalActivations += 1;
    distinctEffects.add(node.type);

    const heat = cellHeat[cell];
    const lvl = node.level;
    const ocBoost = Math.pow(1.22, node.overclock || 0);
    const baseDeps = [pulse.sourceEventId];
    if (cellLastEvent[cell]) baseDeps.push(cellLastEvent[cell]);

    const outgoing = [];
    let evKind = 'NODE_FIRE';
    let delta = {};
    let chargeAfter = 0;
    let chargeMax = 0;
    let didFork = false;
    let didBigEruption = false;

    const addOutgoing = (target, outDir, opts = {}) => {
      if (target >= 0 && target < CELL_COUNT && next.board[target] && cellHeat[target] < effectiveMaxHeat(next.board[target])) {
        outgoing.push({
          targetCell: target,
          fromCell: cell,
          inDir: outDir,
          viaRefraction: Boolean(opts.viaRefraction),
          viaMult: Boolean(opts.viaMult),
          beamStyle: opts.beamStyle || 'conduit',
        });
      }
    };

    const fwdDir = node.dir;
    const rightDir = (fwdDir + 1) % 4;
    const backDir = (fwdDir + 2) % 4;
    const leftDir = (fwdDir + 3) % 4;

    // Evaluate each of the 18 Node Archetypes
    switch (node.type) {
      case 'spark_core': {
        const gain = Math.round((24 + lvl * 18) * (1 + (heat - 1) * 0.3) * ocBoost);
        baseDeps.push(...getChannelDeps('base', 'add'));
        delta = { baseAdd: bn(gain), label: `+${gain} BASE` };
        addOutgoing(stepInDir(cell, fwdDir, false), fwdDir);
        addOutgoing(stepInDir(cell, rightDir, false), rightDir);
        didFork = outgoing.length >= 2;
        break;
      }

      case 'accumulator': {
        const gain = Math.round((16 + totalActivations * (8 + lvl * 8)) * ocBoost);
        baseDeps.push(...getChannelDeps('base', 'add'));
        delta = { baseAdd: bn(gain), label: `+${gain} BASE` };
        addOutgoing(stepInDir(cell, fwdDir, false), fwdDir);
        if (totalActivations >= 10) {
          addOutgoing(stepInDir(cell, rightDir, false), rightDir);
        }
        didFork = outgoing.length >= 2;
        break;
      }

      case 'resonance_bell': {
        const gain = Math.round((18 + lvl * 16) * ocBoost);
        baseDeps.push(...getChannelDeps('base', 'add'));
        delta = { baseAdd: bn(gain), label: `+${gain} · 공명파` };
        for (let d = 0; d < 4; d++) {
          const nb = stepInDir(cell, d, false);
          if (nb >= 0 && next.board[nb] && !bellPingedFrom[cell].has(nb)) {
            bellPingedFrom[cell].add(nb);
            addOutgoing(nb, d, { beamStyle: 'wave' });
          }
        }
        if (outgoing.length === 0) {
          addOutgoing(stepInDir(cell, (heat - 1) % 4, false), (heat - 1) % 4, { beamStyle: 'wave' });
        }
        didFork = outgoing.length >= 2;
        break;
      }

      case 'mineral_vein': {
        const gain = Math.round((20 + lvl * 18 + (node.permBonus || 0)) * ocBoost);
        node.permBonus = (node.permBonus || 0) + 12 * lvl;
        baseDeps.push(...getChannelDeps('base', 'add'));
        delta = { baseAdd: bn(gain), label: `+${gain} BASE (성장)` };
        const nextDir = (fwdDir + (heat - 1)) % 4;
        addOutgoing(stepInDir(cell, nextDir, false), nextDir);
        break;
      }

      case 'siphon_drain': {
        let sumAdjHeat = 0;
        let hottestCell = -1;
        let hottestVal = -1;
        let hottestDir = fwdDir;
        for (let d = 0; d < 4; d++) {
          const nb = stepInDir(cell, d, false);
          if (nb >= 0 && next.board[nb]) {
            if (cellLastEvent[nb]) baseDeps.push(cellLastEvent[nb]);
            sumAdjHeat += cellHeat[nb];
            if (cellHeat[nb] > hottestVal && cellHeat[nb] < effectiveMaxHeat(next.board[nb])) {
              hottestVal = cellHeat[nb];
              hottestCell = nb;
              hottestDir = d;
            }
          }
        }
        const gain = Math.round((30 + sumAdjHeat * (40 + lvl * 28)) * ocBoost);
        baseDeps.push(...getChannelDeps('base', 'add'));
        delta = { baseAdd: bn(gain), label: `+${gain} 흡수` };
        if (hottestCell >= 0) {
          addOutgoing(hottestCell, hottestDir);
        }
        break;
      }

      case 'prism_splitter': {
        const factor = Number(((1.12 + lvl * 0.08) * Math.pow(1.06, node.overclock || 0)).toFixed(3));
        baseDeps.push(...getChannelDeps('mult', 'mul'));
        delta = { multMul: factor, label: `×${factor.toFixed(2)} 분광` };
        const inD = pulse.inDir !== undefined ? pulse.inDir : fwdDir;
        const pLeft = (inD + 3) % 4;
        const pRight = (inD + 1) % 4;
        addOutgoing(stepInDir(cell, pLeft, false), pLeft, { viaRefraction: true, beamStyle: 'prism' });
        addOutgoing(stepInDir(cell, pRight, false), pRight, { viaRefraction: true, beamStyle: 'prism' });
        if (lvl >= 3) {
          addOutgoing(stepInDir(cell, inD, false), inD, { viaRefraction: true, beamStyle: 'prism' });
        }
        if (outgoing.length === 0) {
          addOutgoing(stepInDir(cell, fwdDir, false), fwdDir, { viaRefraction: true, beamStyle: 'prism' });
        }
        didFork = outgoing.length >= 2;
        break;
      }

      case 'echo_relay': {
        const factor = Number((1.14 + lvl * 0.08).toFixed(3));
        baseDeps.push(...getChannelDeps('mult', 'mul'));
        delta = { multMul: factor, label: `×${factor.toFixed(2)} 메아리` };
        const target = stepInDir(cell, fwdDir, false);
        addOutgoing(target, fwdDir, { beamStyle: 'echo' });
        const maxEchoes = 1 + Math.floor(lvl / 2);
        if (echoUsed[cell] < maxEchoes && target >= 0 && next.board[target]) {
          echoUsed[cell] += 1;
          addOutgoing(target, fwdDir, { beamStyle: 'echo' });
          if (lvl >= 3) {
            addOutgoing(stepInDir(cell, rightDir, false), rightDir, { beamStyle: 'echo' });
          }
        }
        didFork = outgoing.length >= 2;
        break;
      }

      case 'wormhole_gate': {
        let bestTarget = -1;
        let bestDist = -1;
        for (let i = 0; i < CELL_COUNT; i++) {
          if (i === cell || !next.board[i]) continue;
          if (cellHeat[i] >= effectiveMaxHeat(next.board[i])) continue;
          const dist = manhattan(cell, i);
          const isOtherWormhole = next.board[i].type === 'wormhole_gate' ? 10 : 0;
          const score = dist + isOtherWormhole;
          if (score > bestDist) {
            bestDist = score;
            bestTarget = i;
          }
        }
        const jumpDist = bestTarget >= 0 ? manhattan(cell, bestTarget) : 1;
        const factor = Number((Math.pow(1.18 + lvl * 0.05, Math.min(4, jumpDist))).toFixed(3));
        baseDeps.push(...getChannelDeps('mult', 'mul'));
        delta = { multMul: factor, label: `×${factor.toFixed(2)} 도약(${jumpDist}칸)` };
        if (bestTarget >= 0) {
          addOutgoing(bestTarget, fwdDir, { viaRefraction: true, beamStyle: 'wormhole' });
        }
        break;
      }

      case 'phase_mirror': {
        const outDir = (pulse.inDir + 1) % 4;
        const factor = pulse.viaMult
          ? Number(Math.max(1.25, Math.min(4.5, Math.pow(lastMultFactor, 0.55) * (1.15 + lvl * 0.1))).toFixed(3))
          : Number((1.22 + lvl * 0.1).toFixed(3));
        baseDeps.push(...getChannelDeps('mult', 'mul'));
        delta = {
          multMul: factor,
          label: pulse.viaMult ? `×${factor.toFixed(2)} 위상복제!` : `×${factor.toFixed(2)} 반사`,
        };
        const t1 = stepInDir(cell, outDir, false);
        const t2 = stepInDir(cell, (outDir + 1) % 4, false);
        addOutgoing(t1 >= 0 && next.board[t1] ? t1 : t2, t1 >= 0 && next.board[t1] ? outDir : (outDir + 1) % 4, {
          viaMult: true,
          beamStyle: 'prism',
        });
        break;
      }

      case 'tesla_coil': {
        const candidates = [];
        for (let i = 0; i < CELL_COUNT; i++) {
          if (i === cell || !next.board[i]) continue;
          const dist = manhattan(cell, i);
          if (dist <= 2 && cellHeat[i] < effectiveMaxHeat(next.board[i])) {
            candidates.push({ i, heat: cellHeat[i] });
          }
        }
        const shufCand = randShuffle(next.rngState, candidates);
        next.rngState = shufCand.state;
        const sorted = shufCand.value.sort((a, b) => a.heat - b.heat);
        const arcTargets = sorted.slice(0, Math.min(3, sorted.length));
        const arcCount = Math.max(1, arcTargets.length);
        const gain = Math.round((25 + lvl * 18) * arcCount * ocBoost);
        const factor = Number(Math.pow(1.14 + lvl * 0.03, arcCount).toFixed(3));
        baseDeps.push(...getChannelDeps('base', 'add'), ...getChannelDeps('mult', 'mul'));
        delta = {
          baseAdd: bn(gain),
          multMul: factor,
          label: `+${gain} · ×${factor.toFixed(2)} 번개(${arcCount})`,
        };
        for (let k = 0; k < arcTargets.length; k++) {
          addOutgoing(arcTargets[k].i, fwdDir, { beamStyle: 'lightning' });
        }
        didFork = outgoing.length >= 2;
        break;
      }

      case 'flux_lens': {
        let factor = (1.2 + lvl * 0.22) * Math.pow(1.08, node.overclock || 0);
        if (pulse.viaRefraction) factor *= 1.25;
        factor = Number(factor.toFixed(3));
        baseDeps.push(...getChannelDeps('mult', 'mul'));
        delta = {
          multMul: factor,
          label: pulse.viaRefraction ? `×${factor.toFixed(2)} 굴절 증폭!` : `×${factor.toFixed(2)} MULT`,
        };
        const t = stepInDir(cell, fwdDir, false);
        addOutgoing(t >= 0 && next.board[t] ? t : stepInDir(cell, rightDir, false), t >= 0 && next.board[t] ? fwdDir : rightDir, {
          viaMult: true,
        });
        break;
      }

      case 'catalyst_forge': {
        const factor = Number(((1.22 + lvl * 0.18) * Math.pow(1.08, node.overclock || 0)).toFixed(3));
        baseDeps.push(...getChannelDeps('mult', 'mul'));
        let buffed = 0;
        for (let d = 0; d < 4; d++) {
          const nb = stepInDir(cell, d, false);
          if (nb >= 0 && next.board[nb]) {
            next.board[nb].overclock = Math.min(5, (next.board[nb].overclock || 0) + 1);
            buffed += 1;
          }
        }
        delta = { multMul: factor, label: `×${factor.toFixed(2)} · 촉매(${buffed})` };
        addOutgoing(stepInDir(cell, fwdDir, false), fwdDir, { viaMult: true });
        break;
      }

      case 'pendulum_gear': {
        if (heat % 2 === 1) {
          const factor = Number((1.35 + lvl * 0.25).toFixed(3));
          baseDeps.push(...getChannelDeps('mult', 'mul'));
          delta = { multMul: factor, label: `×${factor.toFixed(2)} 시계회전` };
          addOutgoing(stepInDir(cell, rightDir, false), rightDir, { viaMult: true });
        } else {
          baseDeps.push(...getChannelDeps('base', 'add'), ...channels.mult.batch);
          const multLog = Math.max(0, bnLog10(mult));
          const gain = bnMul(bn(25 + lvl * 20), bnPow(bn(10), Math.min(5, multLog * 0.45)));
          delta = { baseAdd: gain, label: `+BASE 반시계 이중방출` };
          addOutgoing(stepInDir(cell, leftDir, false), leftDir);
          addOutgoing(stepInDir(cell, fwdDir, false), fwdDir);
          didFork = outgoing.length >= 2;
        }
        break;
      }

      case 'harmonic_chord': {
        const diversity = Math.max(1, distinctEffects.size);
        const factor = Number(Math.pow(1.09 + lvl * 0.02, Math.min(18, diversity)).toFixed(3));
        baseDeps.push(...getChannelDeps('mult', 'mul'));
        delta = { multMul: factor, label: `×${factor.toFixed(2)} 화음(${diversity}종)` };
        addOutgoing(stepInDir(cell, fwdDir, false), fwdDir, { viaMult: true });
        break;
      }

      case 'collider_nexus': {
        cellCharges[cell] += 1;
        chargeMax = 2;
        chargeAfter = cellCharges[cell];
        if (cellCharges[cell] < 2) {
          const factor = Number((1.25 + lvl * 0.12).toFixed(3));
          baseDeps.push(...getChannelDeps('mult', 'mul'));
          delta = { multMul: factor, label: `×${factor.toFixed(2)} · 넥서스 1/2` };
          addOutgoing(stepInDir(cell, fwdDir, false), fwdDir, { viaMult: true });
        } else {
          evKind = 'FUSION';
          baseDeps.push(...cellChargeEventIds[cell], ...getChannelDeps('mult', 'mul'));
          cellCharges[cell] = 0;
          cellChargeEventIds[cell] = [];
          chargeAfter = 2;
          didBigEruption = true;
          const factor = Number(((2.2 + lvl * 0.75) * Math.pow(1.1, node.overclock || 0)).toFixed(3));
          delta = { multMul: factor, label: `핵융합! ×${factor.toFixed(1)} MULT` };
          const { r, c } = cellToRC(cell);
          for (let k = 0; k < DIAG_DIRS.length; k++) {
            const target = rcToCell(r + DIAG_DIRS[k].dr, c + DIAG_DIRS[k].dc);
            addOutgoing(target, k % 4, { viaMult: true, beamStyle: 'fusion' });
          }
          didFork = outgoing.length >= 2;
        }
        break;
      }

      case 'aether_spire': {
        const expInc = Number(((0.1 + lvl * 0.04) * (1 + (node.overclock || 0) * 0.08)).toFixed(3));
        baseDeps.push(...getChannelDeps('exp', 'add'));
        delta = { expAdd: expInc, label: `+${expInc.toFixed(2)} EXP` };
        const t = stepInDir(cell, fwdDir, false);
        addOutgoing(t >= 0 && next.board[t] ? t : stepInDir(cell, fwdDir, true), fwdDir, { beamStyle: 'exp' });
        break;
      }

      case 'singularity_core': {
        const expFactor = Number((1.06 + lvl * 0.03).toFixed(3));
        baseDeps.push(...getChannelDeps('exp', 'mul'));
        delta = { expMul: expFactor, label: `×${expFactor.toFixed(2)} EXP 특이점!` };
        const { r, c } = cellToRC(cell);
        const nbs = [];
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const t = rcToCell(r + dr, c + dc);
            if (t >= 0 && next.board[t] && cellHeat[t] < effectiveMaxHeat(next.board[t])) {
              nbs.push({ t, heat: cellHeat[t] });
            }
          }
        }
        nbs.sort((a, b) => b.heat - a.heat || a.t - b.t);
        for (let k = 0; k < Math.min(2, nbs.length); k++) {
          addOutgoing(nbs[k].t, fwdDir, { beamStyle: 'exp' });
        }
        didFork = outgoing.length >= 2;
        break;
      }

      case 'supernova_seed': {
        cellCharges[cell] += 1;
        chargeMax = 3;
        chargeAfter = cellCharges[cell];
        if (cellCharges[cell] < 3) {
          const gain = Math.round((40 + lvl * 25) * ocBoost);
          baseDeps.push(...getChannelDeps('base', 'add'));
          delta = { baseAdd: bn(gain), label: `+${gain} · 초신성 ${chargeAfter}/3` };
          addOutgoing(stepInDir(cell, (fwdDir + chargeAfter - 1) % 4, false), (fwdDir + chargeAfter - 1) % 4);
        } else {
          evKind = 'SUPERNOVA';
          baseDeps.push(...cellChargeEventIds[cell], ...getChannelDeps('mult', 'mul'), ...getChannelDeps('exp', 'add'));
          cellCharges[cell] = 0;
          cellChargeEventIds[cell] = [];
          chargeAfter = 3;
          didBigEruption = true;
          const multFac = Number((4.5 + lvl * 2.2).toFixed(2));
          const expInc = Number((0.22 + lvl * 0.07).toFixed(3));
          delta = {
            multMul: multFac,
            expAdd: expInc,
            label: `초신성 폭발! ×${multFac} · +${expInc.toFixed(2)} EXP`,
          };
          for (let d = 0; d < 4; d++) {
            addOutgoing(stepInDir(cell, d, false), d, { viaMult: true, beamStyle: 'supernova' });
          }
          didFork = outgoing.length >= 2;
        }
        break;
      }

      default:
        break;
    }

    const ev = emitEvent({
      kind: evKind,
      effectId: node.type,
      effectName: def.name,
      category: def.category,
      cell,
      fromCell: pulse.fromCell,
      beamStyle: pulse.beamStyle,
      deps: baseDeps,
      delta,
      cellChargeAfter: chargeAfter,
      cellChargeMax: chargeMax,
    });

    cellLastEvent[cell] = ev.id;
    if ((node.type === 'collider_nexus' || node.type === 'supernova_seed') && !didBigEruption) {
      cellChargeEventIds[cell].push(ev.id);
    }

    // Enqueue outgoing pulses caused by `ev.id`
    for (let i = 0; i < outgoing.length; i++) {
      pulseQueue.push({
        ...outgoing[i],
        sourceEventId: ev.id,
      });
    }

    // === GLOBAL REACTIVE OVERCLOCK MODULES (causally linked via `deps: [ev.id]`) ===

    // 19. Overdrive Capacitor: every 5th activation
    if (hasModule('overdrive_cap') && totalActivations % 5 === 0) {
      emitModuleProc('overdrive_cap', [ev.id], { multMul: 1.32, label: '×1.32 과부하!' }, cell);
    }

    // 20. Sympathetic Tuner: whenever a node forks >= 2 parallel pulses
    if (hasModule('sympathetic_tuner') && didFork) {
      emitModuleProc('sympathetic_tuner', [ev.id], { expAdd: 0.05, label: '+0.05 EXP 공명' }, cell);
    }

    // 21. Chain Momentum: milestones at 15, 30, 45, 60 activations
    if (hasModule('chain_momentum')) {
      const milestones = [15, 30, 45, 60];
      for (let m = 0; m < milestones.length; m++) {
        const ms = milestones[m];
        if (totalActivations >= ms && !milestoneTriggered.has(ms)) {
          milestoneTriggered.add(ms);
          emitModuleProc(
            'chain_momentum',
            [ev.id],
            { multMul: 2.0, expAdd: 0.12, label: `${ms}연쇄 돌파! ×2.0 · +0.12 EXP` },
            cell
          );
        }
      }
    }

    // 22. Quantum Reverb: first Prism or Echo spawns phantom pulse at opposite corner
    if (
      hasModule('quantum_reverb') &&
      !quantumReverbUsed &&
      (node.type === 'prism_splitter' || node.type === 'echo_relay')
    ) {
      quantumReverbUsed = true;
      const corners = [0, 4, 20, 24];
      let targetCorner = -1;
      let maxD = -1;
      for (let k = 0; k < corners.length; k++) {
        const cc = corners[k];
        if (cc !== cell && next.board[cc] && cellHeat[cc] < effectiveMaxHeat(next.board[cc])) {
          const d = manhattan(cell, cc);
          if (d > maxD) {
            maxD = d;
            targetCorner = cc;
          }
        }
      }
      if (targetCorner >= 0) {
        const qrEv = emitModuleProc(
          'quantum_reverb',
          [ev.id],
          { multMul: 1.35, label: '양자 잔향 점화!' },
          targetCorner,
          cell
        );
        if (qrEv) {
          pulseQueue.push({
            targetCell: targetCorner,
            fromCell: cell,
            inDir: next.board[targetCorner].dir,
            sourceEventId: qrEv.id,
            viaRefraction: true,
            viaMult: false,
            beamStyle: 'wormhole',
          });
        }
      }
    }

    // 23. Entropy Amplifier: first time each node reaches Heat === 3
    if (hasModule('entropy_amp') && heat >= 3 && !entropyTriggered.has(cell)) {
      entropyTriggered.add(cell);
      emitModuleProc(
        'entropy_amp',
        [ev.id],
        { multMul: 1.65, expAdd: 0.05, label: '과열 폭발! ×1.65 · +0.05 EXP' },
        cell
      );
    }

    // 25. Gravity Well: whenever Collider Nexus or Supernova erupts
    if (hasModule('gravity_well') && didBigEruption) {
      const gwEv = emitModuleProc(
        'gravity_well',
        [ev.id],
        { expMul: 1.09, label: '중력 우물! ×1.09 EXP' },
        cell
      );
      if (gwEv) {
        for (let d = 0; d < 4; d++) {
          const nb = stepInDir(cell, d, false);
          if (nb >= 0 && next.board[nb] && cellHeat[nb] < effectiveMaxHeat(next.board[nb])) {
            pulseQueue.push({
              targetCell: nb,
              fromCell: cell,
              inDir: d,
              sourceEventId: gwEv.id,
              viaRefraction: false,
              viaMult: true,
              beamStyle: 'exp',
            });
            break;
          }
        }
      }
    }
  }

  // === FINALE PRE-CONVERGENCE MODULES ===
  const collectLeaves = () => {
    const leaves = [];
    for (let i = 0; i < events.length; i++) {
      if (!hasChildren.has(events[i].id)) leaves.push(events[i].id);
    }
    return leaves;
  };

  // 26. Zero-Point Reactor: converts Base orders of magnitude -> Mult, plus R6+ Exp boost
  if (hasModule('zero_point_reactor')) {
    const leaves = collectLeaves();
    const oom = Math.max(1, Math.floor(bnLog10(base)));
    const multFac = Number((1 + 0.45 * oom).toFixed(2));
    const expBoost = next.round >= 6 ? 0.35 : 0.12;
    emitModuleProc(
      'zero_point_reactor',
      leaves,
      {
        multMul: multFac,
        expAdd: expBoost,
        label: `영점 변환! ×${multFac} · +${expBoost.toFixed(2)} EXP`,
      },
      null,
      null,
      true
    );
  }

  // 24. Spectrum Crown: multiplies final yield by 1.38^distinctEffects
  if (hasModule('spectrum_crown')) {
    const leaves = collectLeaves();
    const count = Math.max(1, distinctEffects.size);
    const crownMult = Number(Math.pow(1.38, Math.min(20, count)).toFixed(2));
    emitModuleProc(
      'spectrum_crown',
      leaves,
      {
        finalMultMul: crownMult,
        label: `스펙트럼 왕관 (${count}종) ×${crownMult >= 1000 ? crownMult.toExponential(1) : crownMult}`,
      },
      null,
      null,
      true
    );
  }

  // === CLIMAX SEQUENCE: BREATH HOLD -> DETONATE -> OUTCOME ===
  const preBreathLeaves = collectLeaves();
  const breathEv = emitEvent({
    kind: 'BREATH',
    effectId: 'reactor_converge',
    effectName: '에테르 수렴 (숨 고르기)',
    category: 'climax',
    cell: null,
    deps: preBreathLeaves,
    delta: { label: '수렴 중...' },
  });

  // Final Detonation: commit TurnYield into RoundScore!
  const turnYield = computeTurnYield(base, mult, exp, finalMult);
  next.roundScore = bnAdd(next.roundScore, turnYield);
  next.peakScore = bnMax(next.peakScore, turnYield);
  next.peakScore = bnMax(next.peakScore, next.roundScore);

  const detonateEv = emitEvent({
    kind: 'DETONATE',
    effectId: 'reactor_detonate',
    effectName: '코어 기폭!',
    category: 'climax',
    cell: null,
    deps: [breathEv.id],
    delta: { label: 'DETONATE!' },
  });
  // Update detonate snapshot roundScore explicitly (already updated above, confirm)
  detonateEv.snapshot.roundScore = bnClone(next.roundScore);
  detonateEv.turnYield = bnClone(turnYield);

  // Check round clear or game over
  const cleared = bnGte(next.roundScore, next.targetScore);
  if (cleared) {
    const bonusShards = 24 + next.round * 7 + next.turnsLeft * 10;
    next.shards += bonusShards;
    if (next.round >= MAX_ROUNDS) {
      next.phase = 'victory';
    } else {
      next.phase = 'forge';
      const built = buildForgeOffers(next);
      next.rngState = built.rngState;
      next.forge = built.forge;
    }
    emitEvent({
      kind: 'ROUND_CLEAR',
      effectId: 'round_clear',
      effectName: next.round >= MAX_ROUNDS ? '특이점 돌파 · 최종 승리!' : `라운드 ${next.round} 돌파!`,
      category: 'climax',
      cell: null,
      deps: [detonateEv.id],
      delta: { label: `+${bonusShards} 샤드` },
    });
  } else if (next.turnsLeft <= 0) {
    next.phase = 'gameover';
    emitEvent({
      kind: 'RUN_OVER',
      effectId: 'run_over',
      effectName: '점화 횟수 소진',
      category: 'climax',
      cell: null,
      deps: [detonateEv.id],
      delta: { label: 'RUN OVER' },
    });
  }

  if (events.length > next.bestChain) {
    next.bestChain = events.length;
  }

  return {
    valid: true,
    prevState,
    nextState: next,
    events,
    summary: {
      startCell,
      totalEvents: events.length,
      activations: totalActivations,
      distinctEffects: Array.from(distinctEffects),
      distinctEffectCount: distinctEffects.size,
      base: bnClone(base),
      mult: bnClone(mult),
      exp,
      finalMult: bnClone(finalMult),
      turnYield: bnClone(turnYield),
      roundScore: bnClone(next.roundScore),
      cleared,
    },
  };
}

// === BOARD MANAGEMENT & FORGE PURE ACTIONS ===

function swapCells(state, cellA, cellB) {
  if (!state || (state.phase !== 'play' && state.phase !== 'forge')) return state;
  if (cellA === cellB || cellA < 0 || cellB < 0 || cellA >= CELL_COUNT || cellB >= CELL_COUNT) return state;
  const next = cloneState(state);
  const tmp = next.board[cellA];
  next.board[cellA] = next.board[cellB];
  next.board[cellB] = tmp;
  return next;
}

function rotateCell(state, cell) {
  if (!state || (state.phase !== 'play' && state.phase !== 'forge')) return state;
  if (cell < 0 || cell >= CELL_COUNT || !state.board[cell]) return state;
  const node = state.board[cell];
  if (!NODE_DEFS[node.type].rotatable) return state;
  const next = cloneState(state);
  next.board[cell].dir = (next.board[cell].dir + 1) % 4;
  return next;
}

function getUpgradeCost(node) {
  if (!node || node.level >= MAX_NODE_LEVEL) return Infinity;
  const baseCost = NODE_DEFS[node.type].cost;
  return Math.round(baseCost * (0.75 + node.level * 0.55));
}

function upgradeCell(state, cell) {
  if (!state || state.phase !== 'forge') return state;
  const node = state.board[cell];
  if (!node || node.level >= MAX_NODE_LEVEL) return state;
  const cost = getUpgradeCost(node);
  if (state.shards < cost) return state;
  const next = cloneState(state);
  next.shards -= cost;
  next.board[cell].level += 1;
  return next;
}

function pickBlueprint(state, bpIndex, targetCell = -1) {
  if (!state || state.phase !== 'forge' || !state.forge || state.forge.blueprintPicked) return state;
  const bp = state.forge.blueprints[bpIndex];
  if (!bp) return state;
  const next = cloneState(state);
  if (bp.kind === 'module') {
    if (next.modules.length >= MAX_MODULES || next.modules.includes(bp.id)) return state;
    next.modules.push(bp.id);
    next.forge.blueprintPicked = true;
    return next;
  }
  const dest = targetCell >= 0 && targetCell < CELL_COUNT ? targetCell : next.board.findIndex((c) => !c);
  if (dest < 0) return state;
  next.board[dest] = makeNode(bp.id, 1, 1);
  next.forge.blueprintPicked = true;
  return next;
}

function buyShopOffer(state, offerIndex, targetCell = -1) {
  if (!state || state.phase !== 'forge' || !state.forge) return state;
  const offer = state.forge.shopOffers[offerIndex];
  if (!offer || offer.bought || state.shards < offer.cost) return state;
  const next = cloneState(state);
  if (offer.kind === 'module') {
    if (next.modules.length >= MAX_MODULES || next.modules.includes(offer.id)) return state;
    next.shards -= offer.cost;
    next.modules.push(offer.id);
    next.forge.shopOffers[offerIndex].bought = true;
    return next;
  }
  const dest = targetCell >= 0 && targetCell < CELL_COUNT ? targetCell : next.board.findIndex((c) => !c);
  if (dest < 0) return state;
  next.shards -= offer.cost;
  next.board[dest] = makeNode(offer.id, 1, 1);
  next.forge.shopOffers[offerIndex].bought = true;
  return next;
}

function rerollForge(state) {
  if (!state || state.phase !== 'forge' || !state.forge) return state;
  if (state.shards < state.forge.rerollCost) return state;
  const next = cloneState(state);
  next.shards -= next.forge.rerollCost;
  const prevPicked = next.forge.blueprintPicked;
  const prevBps = next.forge.blueprints;
  const prevCost = next.forge.rerollCost;
  const built = buildForgeOffers(next);
  next.rngState = built.rngState;
  next.forge = built.forge;
  next.forge.blueprintPicked = prevPicked;
  next.forge.blueprints = prevBps;
  next.forge.rerollCost = prevCost + 6;
  return next;
}

function startNextRound(state) {
  if (!state || state.phase !== 'forge') return state;
  const next = cloneState(state);
  next.round = Math.min(MAX_ROUNDS, next.round + 1);
  next.phase = 'play';
  next.turnsLeft = TURNS_PER_ROUND;
  next.roundScore = bnZero();
  next.targetScore = bnClone(ROUND_TARGETS[next.round - 1]);
  next.forge = null;
  return next;
}

  // ==================== src/format/numbers.js ====================
// Progressive 6-Tier Number Formatter & Visual Presentation Metadata.
// Scales cleanly from 3-digit early scores (350) up through 1e30+ Singularity notation.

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

function toSuperscript(num) {
  return String(num)
    .split('')
    .map((ch) => SUPERSCRIPTS[ch] || ch)
    .join('');
}

const NUMBER_TIERS = [
  { tier: 0, id: 'tier-0', badge: 'UNIT', name: '기본 정수', minExp: 0 },
  { tier: 1, id: 'tier-1', badge: 'KILO', name: '천 단위', minExp: 3 },
  { tier: 2, id: 'tier-2', badge: 'MEGA', name: '축약 표기', minExp: 6 },
  { tier: 3, id: 'tier-3', badge: 'TERA', name: '초대형 단위', minExp: 12 },
  { tier: 4, id: 'tier-4', badge: 'SCI', name: '지수 표기', minExp: 18 },
  { tier: 5, id: 'tier-5', badge: '10³⁰+', name: '특이점 스케일', minExp: 27 },
];

function getNumberTier(rawVal) {
  const v = bn(rawVal);
  if (v.m === 0 || v.e < 3) return NUMBER_TIERS[0];
  if (v.e < 6) return NUMBER_TIERS[1];
  if (v.e < 12) return NUMBER_TIERS[2];
  if (v.e < 18) return NUMBER_TIERS[3];
  if (v.e < 27) return NUMBER_TIERS[4];
  return NUMBER_TIERS[5];
}

function formatScore(rawVal, { compact = false } = {}) {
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

function formatCompactChannel(rawVal) {
  const v = bn(rawVal);
  if (v.m === 0) return '0';
  if (v.e < 3) {
    const n = bnToNumber(v);
    return Number.isInteger(n) || Math.abs(n - Math.round(n)) < 0.05 ? String(Math.round(n)) : n.toFixed(1);
  }
  if (v.e < 6) return Math.round(bnToNumber(v)).toLocaleString('en-US');
  return formatScore(v, { compact: true }).text;
}

  // ==================== src/player/scheduler.js ====================
// Generic Causal DAG Scheduler & Tempo Engine.
// Computes sequential vs simultaneous playback EXCLUSIVELY from each event's `deps` array.
// Zero game-rule logic here.

// Step-by-step tempo curve (1x speed, in milliseconds per causal wave):
// Phase 1 (Opening, waves 0..5): crisp, deliberate one-beat-at-a-time clarity
const OPENING_WAVE_MS = [620, 550, 485, 430, 380, 340];

// Phase 2 (Acceleration, waves 6..15): progressive rhythmic ramp-up
const ACCEL_WAVE_MS = [305, 275, 250, 228, 208, 192, 178, 165, 154, 145];

// Phase 3 (Hyper-cascade, waves 16+): asymptotic electric rush, readable floor ~104ms
function hyperWaveMs(waveIndex) {
  const k = Math.max(0, waveIndex - 16);
  return Math.max(104, Math.round(100 + 48 * Math.exp(-k * 0.12)));
}

const TEMPO_SPEC = {
  openingMs: OPENING_WAVE_MS,
  accelMs: ACCEL_WAVE_MS,
  hyperFloorMs: 104,
  impactHitstopMs: 160,
  breathMs: { short: 380, medium: 640, epic: 940 },
  detonateMs: { short: 740, medium: 1150, epic: 1680 },
  epilogueMs: 780,
};

function scheduleEventDag(events) {
  const byId = new Map();
  for (let i = 0; i < events.length; i++) {
    byId.set(events[i].id, events[i]);
  }

  // Compute topological wave depth purely from `deps`
  const waveOf = new Map();
  const visiting = new Set();

  function computeWave(id) {
    if (waveOf.has(id)) return waveOf.get(id);
    if (visiting.has(id)) {
      throw new Error(`Cycle detected in event DAG at ${id}`);
    }
    visiting.add(id);
    const ev = byId.get(id);
    let w = 0;
    if (ev && ev.deps && ev.deps.length > 0) {
      for (let i = 0; i < ev.deps.length; i++) {
        const depId = ev.deps[i];
        if (byId.has(depId)) {
          const dw = computeWave(depId) + 1;
          if (dw > w) w = dw;
        }
      }
    }
    visiting.delete(id);
    waveOf.set(id, w);
    return w;
  }

  let maxWave = 0;
  for (let i = 0; i < events.length; i++) {
    const w = computeWave(events[i].id);
    if (w > maxWave) maxWave = w;
  }

  // Group events into causal waves (events in same wave are mutually independent -> simultaneous!)
  const grouped = Array.from({ length: events.length > 0 ? maxWave + 1 : 0 }, () => []);
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    grouped[waveOf.get(ev.id)].push(ev);
  }

  // Ensure canonical seq order within each simultaneous wave
  for (let w = 0; w < grouped.length; w++) {
    grouped[w].sort((a, b) => a.seq - b.seq);
  }

  const totalEvents = events.length;
  const scaleBucket = totalEvents >= 35 ? 'epic' : totalEvents >= 15 ? 'medium' : 'short';

  const waves = [];
  const eventTiming = new Map();
  let cursorMs = 0;
  let parallelWaveCount = 0;
  let maxConcurrency = 0;
  let pitchStep = 0;

  for (let w = 0; w < grouped.length; w++) {
    const waveEvents = grouped[w];
    if (waveEvents.length === 0) continue;

    const kinds = new Set(waveEvents.map((e) => e.kind));
    let phase = 'opening';
    let durationMs = 0;

    if (kinds.has('BREATH')) {
      phase = 'breath';
      durationMs = TEMPO_SPEC.breathMs[scaleBucket];
    } else if (kinds.has('DETONATE')) {
      phase = 'detonate';
      durationMs = TEMPO_SPEC.detonateMs[scaleBucket];
    } else if (kinds.has('ROUND_CLEAR') || kinds.has('RUN_OVER')) {
      phase = 'epilogue';
      durationMs = TEMPO_SPEC.epilogueMs;
    } else {
      if (w < OPENING_WAVE_MS.length) {
        phase = 'opening';
        durationMs = OPENING_WAVE_MS[w];
      } else if (w < OPENING_WAVE_MS.length + ACCEL_WAVE_MS.length) {
        phase = 'accel';
        durationMs = ACCEL_WAVE_MS[w - OPENING_WAVE_MS.length];
      } else {
        phase = 'hyper';
        durationMs = hyperWaveMs(w);
      }

      // Micro hit-stop accent on major convergence eruptions (Fusion / Supernova)
      if (kinds.has('FUSION') || kinds.has('SUPERNOVA')) {
        durationMs += TEMPO_SPEC.impactHitstopMs;
      }
    }

    if (waveEvents.length > 1) parallelWaveCount += 1;
    if (waveEvents.length > maxConcurrency) maxConcurrency = waveEvents.length;

    const startMs = cursorMs;
    const endMs = startMs + durationMs;

    waves.push({
      waveIndex: w,
      events: waveEvents,
      startMs,
      durationMs,
      endMs,
      phase,
      pitchStep,
      isParallel: waveEvents.length > 1,
    });

    for (let i = 0; i < waveEvents.length; i++) {
      eventTiming.set(waveEvents[i].id, {
        waveIndex: w,
        startMs,
        endMs,
        durationMs,
        phase,
      });
    }

    if (phase === 'opening' || phase === 'accel' || phase === 'hyper') {
      pitchStep += 1;
    }
    cursorMs = endMs;
  }

  return {
    waves,
    eventTiming,
    totalDurationMs: cursorMs,
    waveCount: waves.length,
    parallelWaveCount,
    maxConcurrency,
    criticalPathLength: waves.length,
    scaleBucket,
  };
}

// Formal verifier helper: checks that the schedule obeys BOTH causal sequentiality and independence concurrency.
function validateDagSchedule(events, schedule) {
  let causalViolations = 0;
  let edgeCount = 0;

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    const tEv = schedule.eventTiming.get(ev.id);
    if (!tEv) return { ok: false, causalViolations: 1, edgeCount: 0, simultaneousCount: 0 };
    for (let j = 0; j < ev.deps.length; j++) {
      edgeCount += 1;
      const tDep = schedule.eventTiming.get(ev.deps[j]);
      if (!tDep || tEv.startMs < tDep.endMs) {
        causalViolations += 1;
      }
    }
  }

  let simultaneousPairs = 0;
  for (let w = 0; w < schedule.waves.length; w++) {
    const k = schedule.waves[w].events.length;
    if (k > 1) {
      simultaneousPairs += (k * (k - 1)) / 2;
    }
  }

  return {
    ok: causalViolations === 0,
    causalViolations,
    edgeCount,
    parallelWaves: schedule.parallelWaveCount,
    maxConcurrency: schedule.maxConcurrency,
    simultaneousPairs,
  };
}

  // ==================== src/player/chain-player.js ====================
// Deterministic Playback Controller for ChainRecords.
// Drives both real-time rAF presentation AND deterministic virtual-clock verification (?verify=1).
// Supports 1x, 2x, 4x, Instant (live mid-playback switching), queued next move, and non-mutating Rewind/Replay.




const SPEED_MULTIPLIERS = {
  '1x': 1,
  '2x': 2,
  '4x': 4,
  instant: Infinity,
};

function createChainRecord(resolution, solveMs = 0) {
  const schedule = scheduleEventDag(resolution.events);
  return {
    prevState: resolution.prevState,
    nextState: resolution.nextState,
    events: resolution.events,
    summary: resolution.summary,
    schedule,
    solveMs,
  };
}

class ChainPlayer {
  constructor(callbacks = {}) {
    this.callbacks = callbacks; // { onWave, onUpdate, onComplete, onQueueChange }
    this.speedMode = '1x';
    this.record = null;
    this.isReplay = false;
    this.isPlaying = false;
    this.isPaused = false;
    this.elapsedMs = 0;
    this.nextWaveIdx = 0;
    this.queuedCell = null;
    this.display = null;
  }

  getSpeedMultiplier() {
    return SPEED_MULTIPLIERS[this.speedMode] || 1;
  }

  setSpeed(mode) {
    if (!(mode in SPEED_MULTIPLIERS)) return;
    this.speedMode = mode;
    if (this.isPlaying && mode === 'instant') {
      this.flushInstant();
    }
  }

  queueMove(cell) {
    if (!this.isPlaying || this.isReplay) return false;
    if (this.queuedCell === cell) {
      this.queuedCell = null;
    } else {
      this.queuedCell = cell;
    }
    if (this.callbacks.onQueueChange) {
      this.callbacks.onQueueChange(this.queuedCell);
    }
    return true;
  }

  clearQueue() {
    if (this.queuedCell !== null) {
      this.queuedCell = null;
      if (this.callbacks.onQueueChange) {
        this.callbacks.onQueueChange(null);
      }
    }
  }

  _initDisplayFromState(state) {
    return {
      round: state.round,
      turnsLeft: state.turnsLeft,
      phase: state.phase,
      shards: state.shards,
      targetScore: bnClone(state.targetScore),
      roundScore: bnClone(state.roundScore),
      base: bn(20 + state.round * 5),
      mult: bnOne(),
      exp: 1.0,
      finalMult: bnOne(),
      projectedTurnScore: bn(20 + state.round * 5),
      cellHeat: new Array(CELL_COUNT).fill(0),
      cellCharges: new Array(CELL_COUNT).fill(0),
      cellChargeMax: new Array(CELL_COUNT).fill(0),
      firedEvents: 0,
      totalEvents: this.record ? this.record.events.length : 0,
      activeWaveIndex: -1,
      activeWavePhase: 'idle',
      activeWaveEvents: [],
      feed: [],
      contribByEffect: new Map(),
    };
  }

  start(record, { isReplay = false } = {}) {
    this.record = record;
    this.isReplay = isReplay;
    this.isPlaying = true;
    this.isPaused = false;
    this.elapsedMs = 0;
    this.nextWaveIdx = 0;
    if (isReplay) {
      this.queuedCell = null;
    }
    this.display = this._initDisplayFromState(record.prevState);

    if (this.speedMode === 'instant') {
      this.flushInstant();
      return;
    }
    // Fire wave 0 immediately at t = 0 so there is zero dead frame on click
    this._fireDueWaves();
    if (this.callbacks.onUpdate) {
      this.callbacks.onUpdate(this.getSnapshot());
    }
  }

  pause() {
    if (!this.isPlaying) return;
    this.isPaused = true;
  }

  resume() {
    if (!this.isPlaying) return;
    this.isPaused = false;
  }

  _applyEventToDisplay(ev) {
    const d = this.display;
    d.firedEvents += 1;

    if (ev.kind === 'IGNITE') {
      d.turnsLeft = Math.max(0, this.record.prevState.turnsLeft - 1);
    }

    const delta = ev.delta || {};
    if (delta.baseAdd && delta.baseAdd.m !== 0) {
      d.base = bnAdd(d.base, delta.baseAdd);
    }
    if (delta.multMul && delta.multMul !== 1) {
      d.mult = bnScale(d.mult, delta.multMul);
    }
    if (delta.expAdd && delta.expAdd !== 0) {
      d.exp = Math.min(9.5, Number((d.exp + delta.expAdd).toFixed(6)));
    }
    if (delta.expMul && delta.expMul !== 1) {
      d.exp = Math.min(9.5, Number((d.exp * delta.expMul).toFixed(6)));
    }
    if (delta.finalMultMul && delta.finalMultMul !== 1) {
      d.finalMult = bnScale(d.finalMult, delta.finalMultMul);
    }

    if (ev.cell !== null && ev.cell !== undefined && ev.cell >= 0) {
      if (ev.cellHeatAfter > 0) {
        d.cellHeat[ev.cell] = ev.cellHeatAfter;
      }
      if (ev.cellChargeMax > 0) {
        d.cellCharges[ev.cell] = ev.cellChargeAfter;
        d.cellChargeMax[ev.cell] = ev.cellChargeMax;
      }
    }

    d.projectedTurnScore = computeTurnYield(d.base, d.mult, d.exp, d.finalMult);

    if (ev.kind === 'DETONATE') {
      d.roundScore = bnClone(this.record.nextState.roundScore);
    }
    if (ev.kind === 'ROUND_CLEAR' || ev.kind === 'RUN_OVER') {
      d.phase = this.record.nextState.phase;
      d.shards = this.record.nextState.shards;
    }

    // Track per-effect attribution summary for fast readability
    if (ev.kind !== 'IGNITE' && ev.kind !== 'BREATH' && ev.kind !== 'DETONATE' && ev.kind !== 'ROUND_CLEAR' && ev.kind !== 'RUN_OVER') {
      const prev = d.contribByEffect.get(ev.effectId) || {
        effectId: ev.effectId,
        effectName: ev.effectName,
        category: ev.category,
        count: 0,
        multProduct: 1,
        expAdded: 0,
        expMultiplied: 1,
        baseAdded: bn(0),
        finalMult: 1,
      };
      prev.count += 1;
      if (delta.baseAdd) prev.baseAdded = bnAdd(prev.baseAdded, delta.baseAdd);
      if (delta.multMul) prev.multProduct *= delta.multMul;
      if (delta.expAdd) prev.expAdded += delta.expAdd;
      if (delta.expMul) prev.expMultiplied *= delta.expMul;
      if (delta.finalMultMul) prev.finalMult *= delta.finalMultMul;
      d.contribByEffect.set(ev.effectId, prev);
    }

    d.feed.push(ev);
    if (d.feed.length > 40) {
      d.feed.shift();
    }
  }

  _fireDueWaves(isInstantFlush = false) {
    if (!this.record) return;
    const waves = this.record.schedule.waves;
    while (this.nextWaveIdx < waves.length && this.elapsedMs >= waves[this.nextWaveIdx].startMs) {
      const wave = waves[this.nextWaveIdx++];
      this.display.activeWaveIndex = wave.waveIndex;
      this.display.activeWavePhase = wave.phase;
      this.display.activeWaveEvents = wave.events;
      for (let i = 0; i < wave.events.length; i++) {
        this._applyEventToDisplay(wave.events[i]);
      }
      if (this.callbacks.onWave) {
        this.callbacks.onWave(wave, this.getSnapshot(), { isInstantFlush });
      }
    }
  }

  _finishPlayback() {
    if (!this.isPlaying || !this.record) return;
    // Guarantee exact synchronization to engine's nextState upon completion
    const ns = this.record.nextState;
    this.display.round = ns.round;
    this.display.turnsLeft = ns.turnsLeft;
    this.display.phase = ns.phase;
    this.display.shards = ns.shards;
    this.display.roundScore = bnClone(ns.roundScore);
    this.display.targetScore = bnClone(ns.targetScore);
    this.display.base = bnClone(this.record.summary.base);
    this.display.mult = bnClone(this.record.summary.mult);
    this.display.exp = this.record.summary.exp;
    this.display.finalMult = bnClone(this.record.summary.finalMult);
    this.display.projectedTurnScore = bnClone(this.record.summary.turnYield);
    this.display.activeWavePhase = 'complete';

    this.isPlaying = false;
    this.isPaused = false;
    const queued = this.isReplay ? null : this.queuedCell;
    this.queuedCell = null;

    if (this.callbacks.onUpdate) {
      this.callbacks.onUpdate(this.getSnapshot());
    }
    if (this.callbacks.onComplete) {
      this.callbacks.onComplete(this.record, { isReplay: this.isReplay, queuedCell: queued });
    }
  }

  flushInstant() {
    if (!this.isPlaying || !this.record) return;
    this.elapsedMs = this.record.schedule.totalDurationMs;
    this._fireDueWaves(true);
    this._finishPlayback();
  }

  // Deterministic virtual clock step (used by both rAF and ?verify=1!)
  tick(dtMs) {
    if (!this.isPlaying || this.isPaused || !this.record) return false;
    const mult = this.getSpeedMultiplier();
    if (!Number.isFinite(mult)) {
      this.flushInstant();
      return true;
    }

    const safeDt = Math.max(0, Math.min(dtMs, 100)); // clamp tab-switch spikes
    this.elapsedMs += safeDt * mult;
    this._fireDueWaves(false);

    if (this.elapsedMs >= this.record.schedule.totalDurationMs) {
      this._finishPlayback();
      return true;
    }

    if (this.callbacks.onUpdate) {
      this.callbacks.onUpdate(this.getSnapshot());
    }
    return false;
  }

  // Interactive Rewind Scrubber: jump cleanly to any wave index without mutating real state
  seekToWave(record, targetWaveIdx) {
    if (!record || !record.schedule.waves.length) return null;
    this.record = record;
    this.isReplay = true;
    this.isPlaying = true;
    this.isPaused = true;
    this.queuedCell = null;

    const waves = record.schedule.waves;
    const clampedIdx = Math.max(0, Math.min(waves.length - 1, targetWaveIdx));
    this.display = this._initDisplayFromState(record.prevState);

    for (let i = 0; i <= clampedIdx; i++) {
      const wave = waves[i];
      this.display.activeWaveIndex = wave.waveIndex;
      this.display.activeWavePhase = wave.phase;
      this.display.activeWaveEvents = wave.events;
      for (let j = 0; j < wave.events.length; j++) {
        this._applyEventToDisplay(wave.events[j]);
      }
    }
    this.nextWaveIdx = clampedIdx + 1;
    this.elapsedMs = waves[clampedIdx].startMs + waves[clampedIdx].durationMs * 0.5;
    const snap = this.getSnapshot();
    if (this.callbacks.onUpdate) {
      this.callbacks.onUpdate(snap);
    }
    return snap;
  }

  stopReplayAndRestore() {
    if (!this.isReplay || !this.record) return;
    this.isPlaying = false;
    this.isPaused = false;
    this.isReplay = false;
    this.queuedCell = null;
    if (this.callbacks.onComplete) {
      this.callbacks.onComplete(this.record, { isReplay: true, queuedCell: null, aborted: true });
    }
  }

  getSnapshot() {
    const totalMs = this.record ? this.record.schedule.totalDurationMs : 0;
    const progress = totalMs > 0 ? Math.max(0, Math.min(1, this.elapsedMs / totalMs)) : 1;
    return {
      isPlaying: this.isPlaying,
      isPaused: this.isPaused,
      isReplay: this.isReplay,
      speedMode: this.speedMode,
      elapsedMs: this.elapsedMs,
      totalDurationMs: totalMs,
      progress,
      queuedCell: this.queuedCell,
      display: this.display,
      record: this.record,
    };
  }
}

  // ==================== src/audio/synth.js ====================
// Procedural Web Audio Synthesizer for AETHER CIRCUIT.
// Zero external audio files.
// Ear-safe past 30-80+ chain steps via Shepard-folded Lydian pentatonic pitch synthesis,
// warm high-shelf/lowpass master filtering, dynamic compression, and velocity ducking.

const LYDIAN_SEMITONES = [0, 2, 4, 6, 7, 9, 11]; // C Lydian: consonant even in dense parallel waves

function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Shepard-Risset Gaussian loudness envelope centered around 520 Hz (comfortable warm midrange).
// Guarantees perceived pitch climbs EVERY step (0..90+) while never screeching above ~1150 Hz!
function shepardWeight(hz) {
  if (hz < 140 || hz > 1180) return 0;
  const centerLog = Math.log2(500);
  const dist = Math.log2(hz) - centerLog;
  return Math.exp(-0.5 * (dist / 0.72) * (dist / 0.72));
}

class AetherSynth {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.activeVoices = 0;
    this.maxVoices = 12;
  }

  ensureContext() {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
        const masterGain = this.ctx.createGain();
        masterGain.gain.value = 0.58;

        // Warm tone shaper: gently softens harsh highs above 2.6 kHz and caps ceiling at 5.2 kHz
        const highShelf = this.ctx.createBiquadFilter();
        highShelf.type = 'highshelf';
        highShelf.frequency.value = 2600;
        highShelf.gain.value = -5.5;

        const lowpass = this.ctx.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.frequency.value = 5000;
        lowpass.Q.value = 0.7;

        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 18;
        comp.ratio.value = 8;
        comp.attack.value = 0.004;
        comp.release.value = 0.14;

        masterGain.connect(highShelf);
        highShelf.connect(lowpass);
        lowpass.connect(comp);
        comp.connect(this.ctx.destination);
        this.master = masterGain;
      } catch (_) {
        return null;
      }
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.muted ? 0.0001 : 0.58, now, 0.02);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  // Compute ear-safe dual-octave Shepard frequencies for arbitrary step 0..100+
  getShepardLayers(stepIndex, intervalOffset = 0) {
    // Advance scale degree steadily every step, smoothly wrapping within a 2-octave Lydian band
    const degree = stepIndex + intervalOffset;
    const scaleIdx = ((degree % LYDIAN_SEMITONES.length) + LYDIAN_SEMITONES.length) % LYDIAN_SEMITONES.length;
    const semitone = LYDIAN_SEMITONES[scaleIdx];

    // Base pitch class climbs smoothly modulo 12 while octave layers cross-fade via Gaussian window
    const pitchClass = (semitone + Math.floor(degree / LYDIAN_SEMITONES.length) * 2) % 12;
    const baseMidi = 48 + pitchClass; // C3..B3 anchor

    const layers = [];
    for (let oct = 0; oct <= 2; oct++) {
      const hz = midiToHz(baseMidi + oct * 12);
      const w = shepardWeight(hz);
      if (w > 0.06) {
        layers.push({ hz, weight: w });
      }
    }
    return layers;
  }

  _playVoice(hz, startTime, duration, peakGain, waveType = 'sine', filterHz = 3200) {
    if (!this.ctx || !this.master || this.activeVoices >= this.maxVoices) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = waveType;
    osc.frequency.setValueAtTime(hz, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterHz, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);

    this.activeVoices += 1;
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      try {
        osc.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch (_) {}
    };

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  // Play a causal wave (handles parallel simultaneous events as a lush strummed Lydian chord!)
  playWave(wave, speedMult = 1, scoreTier = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !wave || !wave.events.length) return;
    if (!Number.isFinite(speedMult)) return;

    const now = ctx.currentTime + 0.005;

    if (wave.phase === 'breath') {
      this.playBreath(wave.durationMs / speedMult);
      return;
    }
    if (wave.phase === 'detonate') {
      this.playDetonate(scoreTier);
      return;
    }
    if (wave.phase === 'epilogue') {
      const ev = wave.events[0];
      if (ev && ev.kind === 'ROUND_CLEAR') this.playRoundClear();
      return;
    }

    const events = wave.events;
    const step = wave.pitchStep || 0;
    // Cap simultaneous audio notes per wave to 3 strummed voices for clarity & zero clipping
    const voiceCount = Math.min(3, events.length);
    // Automatically duck gain slightly as chain speed increases (step 25+ feels silky, never harsh)
    const speedDuck = speedMult >= 4 ? 0.58 : speedMult >= 2 ? 0.78 : 1.0;
    const stepDuck = Math.max(0.55, 1 - Math.min(40, step) * 0.01);
    const durScale = speedMult >= 4 ? 0.55 : speedMult >= 2 ? 0.75 : 1.0;

    for (let i = 0; i < voiceCount; i++) {
      const ev = events[i];
      const onset = now + i * (speedMult >= 4 ? 0.006 : 0.014);
      const chordOffset = i === 0 ? 0 : i === 1 ? 2 : 4; // root, 3rd, 5th in Lydian
      const layers = this.getShepardLayers(step, chordOffset);

      let waveType = 'sine';
      let dur = 0.16 * durScale;
      let baseGain = 0.14 * speedDuck * stepDuck / Math.sqrt(voiceCount);
      let filterHz = 3000;

      if (ev.kind === 'FUSION' || ev.kind === 'SUPERNOVA') {
        this._playImpactSub(onset, ev.kind === 'SUPERNOVA' ? 0.28 : 0.2);
        waveType = 'triangle';
        dur = 0.34 * durScale;
        baseGain *= 1.25;
        filterHz = 3800;
      } else if (ev.category === 'exp') {
        waveType = 'triangle';
        dur = 0.24 * durScale;
        filterHz = 2600;
      } else if (ev.category === 'mult') {
        waveType = 'triangle';
        dur = 0.18 * durScale;
        filterHz = 2800;
      } else if (ev.category === 'module') {
        waveType = 'sine';
        dur = 0.2 * durScale;
        filterHz = 3400;
      } else {
        waveType = 'sine';
        dur = 0.14 * durScale;
        filterHz = 2400;
      }

      for (let l = 0; l < layers.length; l++) {
        this._playVoice(layers[l].hz, onset, dur, baseGain * layers[l].weight, waveType, filterHz);
      }
    }
  }

  _playImpactSub(startTime, peakGain = 0.22) {
    if (!this.ctx || !this.master) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, startTime);
    osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.22);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.28);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(startTime);
    osc.stop(startTime + 0.3);
  }

  // The Breath Hold (숨 멈춤): filtered inward swell -> brief dead silence before explosion!
  playBreath(durationMs = 780) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime + 0.005;
    const swellSec = Math.max(0.18, Math.min(0.85, (durationMs * 0.82) / 1000));

    // Warm rising sine inhale that pulls tight and cuts to silence right before detonation
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + swellSec * 0.85);
    osc.frequency.exponentialRampToValueAtTime(220, now + swellSec);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(260, now);
    filter.frequency.exponentialRampToValueAtTime(880, now + swellSec * 0.8);
    filter.Q.value = 1.8;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + swellSec * 0.78);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + swellSec);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + swellSec + 0.02);
  }

  // Final Detonation: deep resonant boom + lush Lydian Maj9 chord scaling with score tier!
  playDetonate(scoreTier = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime + 0.005;

    // Deep sub-bass punch
    this._playImpactSub(now, 0.32);

    // Rich harmonic chord bloom (more lush shimmer for higher score tiers up to 1e30+)
    const chordMidis =
      scoreTier >= 5
        ? [48, 55, 62, 64, 67, 71, 74] // Full Cosmic Cmaj9#11 bloom
        : scoreTier >= 3
        ? [48, 55, 60, 64, 67, 71]     // Lush Cmaj7
        : [48, 55, 60, 64, 67];        // Warm C major

    chordMidis.forEach((m, idx) => {
      const hz = midiToHz(m);
      const delay = idx * 0.028;
      const g = Math.max(0.05, 0.14 - idx * 0.012);
      this._playVoice(hz, now + delay, 0.72 + scoreTier * 0.08, g, idx < 2 ? 'sine' : 'triangle', 3200);
    });
  }

  playInstantSnap(scoreTier = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playDetonate(scoreTier);
  }

  playRoundClear() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime + 0.01;
    const notes = [60, 64, 67, 72, 76];
    notes.forEach((m, i) => {
      this._playVoice(midiToHz(m), now + i * 0.065, 0.42, 0.11, 'triangle', 3400);
    });
  }

  playUiTick(pitch = 560) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    this._playVoice(pitch, ctx.currentTime + 0.002, 0.055, 0.06, 'sine', 2200);
  }
}

  // ==================== src/ui/icons.js ====================
// Code-generated SVG geometric glyphs for all 26 effects (18 Nodes + 8 Global Modules).
// Zero external image assets.

const CATEGORY_COLORS = {
  base: { main: '#38bdf8', glow: 'rgba(56, 189, 248, 0.45)', bg: 'rgba(14, 165, 233, 0.14)', label: 'BASE' },
  chain: { main: '#34d399', glow: 'rgba(52, 211, 153, 0.45)', bg: 'rgba(16, 185, 129, 0.14)', label: 'CHAIN' },
  mult: { main: '#fbbf24', glow: 'rgba(251, 191, 36, 0.48)', bg: 'rgba(245, 158, 11, 0.15)', label: 'MULT' },
  exp: { main: '#e879f9', glow: 'rgba(232, 121, 249, 0.52)', bg: 'rgba(192, 38, 211, 0.16)', label: 'EXP' },
  module: { main: '#fb7185', glow: 'rgba(251, 113, 133, 0.48)', bg: 'rgba(244, 63, 94, 0.15)', label: 'MOD' },
  climax: { main: '#fef08a', glow: 'rgba(254, 240, 138, 0.65)', bg: 'rgba(250, 204, 21, 0.2)', label: 'CORE' },
};

const ICON_PATHS = {
  // Category A: Base
  spark_core:
    '<polygon points="12,2 15,9 22,12 15,15 12,22 9,15 2,12 9,9" fill="currentColor" opacity="0.22"/><polygon points="12,3.5 14.5,9.5 20.5,12 14.5,14.5 12,20.5 9.5,14.5 3.5,12 9.5,9.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/>',
  accumulator:
    '<rect x="5" y="4" width="14" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><line x1="8" y1="9" x2="16" y2="9" stroke="currentColor" stroke-width="2"/><line x1="8" y1="13" x2="16" y2="13" stroke="currentColor" stroke-width="2"/><line x1="8" y1="17" x2="13" y2="17" stroke="currentColor" stroke-width="2"/>',
  resonance_bell:
    '<circle cx="12" cy="12" r="3" fill="currentColor"/><circle cx="12" cy="12" r="6.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>',
  mineral_vein:
    '<polygon points="12,2.5 19.5,8.5 16.5,20.5 7.5,20.5 4.5,8.5" fill="currentColor" opacity="0.18" stroke="currentColor" stroke-width="1.8"/><polyline points="12,2.5 12,20.5" stroke="currentColor" stroke-width="1.4"/><polyline points="4.5,8.5 12,12 19.5,8.5" fill="none" stroke="currentColor" stroke-width="1.4"/>',
  siphon_drain:
    '<path d="M12 3 C17 3 21 7 21 12 C21 17 17 21 12 21 C7 21 3 17 3 12" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 7 C14.8 7 17 9.2 17 12 C17 14.8 14.8 17 12 17" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/>',

  // Category B: Chain / Split
  prism_splitter:
    '<polygon points="12,3 21,19 3,19" fill="currentColor" opacity="0.18" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><line x1="12" y1="3" x2="12" y2="12" stroke="currentColor" stroke-width="1.4"/><line x1="12" y1="12" x2="5" y2="18.5" stroke="currentColor" stroke-width="1.4"/><line x1="12" y1="12" x2="19" y2="18.5" stroke="currentColor" stroke-width="1.4"/>',
  echo_relay:
    '<path d="M4 12 L10 6 L10 18 Z" fill="currentColor" opacity="0.3" stroke="currentColor" stroke-width="1.6"/><path d="M11 12 L16 7.5 L16 16.5 Z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M18.5 8.5 Q21.5 12 18.5 15.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  wormhole_gate:
    '<ellipse cx="12" cy="12" rx="9" ry="5" transform="rotate(-30 12 12)" fill="none" stroke="currentColor" stroke-width="1.8"/><ellipse cx="12" cy="12" rx="9" ry="5" transform="rotate(30 12 12)" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.75"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/>',
  phase_mirror:
    '<line x1="5" y1="19" x2="19" y2="5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><polyline points="5,9 11,9 11,15" fill="none" stroke="currentColor" stroke-width="1.5"/><polyline points="19,15 13,15 13,9" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.7"/>',
  tesla_coil:
    '<polyline points="13,2 6,13 12,13 11,22 18,11 12,11 13,2" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',

  // Category C: Mult
  flux_lens:
    '<path d="M12 3 Q19 12 12 21 Q5 12 12 3 Z" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.8"/><line x1="3" y1="12" x2="21" y2="12" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="12" r="2" fill="currentColor"/>',
  catalyst_forge:
    '<polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.8"/><line x1="12" y1="7" x2="12" y2="17" stroke="currentColor" stroke-width="2"/><line x1="7" y1="12" x2="17" y2="12" stroke="currentColor" stroke-width="2"/>',
  pendulum_gear:
    '<circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 2 L12 6 M12 18 L12 22 M2 12 L6 12 M18 12 L22 12 M5 5 L7.8 7.8 M16.2 16.2 L19 19" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="12" r="2" fill="currentColor"/>',
  harmonic_chord:
    '<path d="M3 12 Q6 5 9 12 T15 12 T21 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M3 16 Q7.5 10 12 16 T21 16" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.7" stroke-linecap="round"/><path d="M3 8 Q7.5 14 12 8 T21 8" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.7" stroke-linecap="round"/>',
  collider_nexus:
    '<polygon points="12,2 15,9 22,12 15,15 12,22 9,15 2,12 9,9" fill="none" stroke="currentColor" stroke-width="1.6"/><line x1="4" y1="4" x2="20" y2="20" stroke="currentColor" stroke-width="1.8"/><line x1="20" y1="4" x2="4" y2="20" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3" fill="currentColor"/>',

  // Category D: Exp / Singularity
  aether_spire:
    '<polygon points="12,2 17,19 12,16 7,19" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><polyline points="6,12 12,6 18,12" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  singularity_core:
    '<circle cx="12" cy="12" r="4" fill="currentColor"/><circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M2 12 Q12 5 22 12 Q12 19 2 12 Z" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.8"/>',
  supernova_seed:
    '<circle cx="12" cy="12" r="4.5" fill="currentColor" opacity="0.25" stroke="currentColor" stroke-width="1.8"/><path d="M12 2 L12 6 M12 18 L12 22 M2 12 L6 12 M18 12 L22 12 M4.9 4.9 L7.8 7.8 M16.2 16.2 L19.1 19.1 M19.1 4.9 L16.2 7.8 M7.8 16.2 L4.9 19.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',

  // Category E: Global Modules
  overdrive_cap:
    '<rect x="4" y="6" width="16" height="12" rx="3" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.8"/><polyline points="12,8 9,12.5 13,12.5 11,16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  sympathetic_tuner:
    '<path d="M7 4 L7 13 Q7 17 12 17 Q17 17 17 13 L17 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="12" y1="17" x2="12" y2="21" stroke="currentColor" stroke-width="2"/>',
  chain_momentum:
    '<polyline points="4,16 9,12 4,8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><polyline points="10,16 15,12 10,8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><polyline points="16,16 21,12 16,8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  quantum_reverb:
    '<circle cx="8.5" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="15.5" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="2.5 2"/>',
  entropy_amp:
    '<path d="M12 2 C15 7 19 9 19 14 C19 18 16 21 12 21 C8 21 5 18 5 14 C5 10 8 8 10 5 C10 8 12 9 12 2 Z" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
  spectrum_crown:
    '<polygon points="3,17 5,7 9.5,12 12,5 14.5,12 19,7 21,17" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><line x1="4" y1="20" x2="20" y2="20" stroke="currentColor" stroke-width="2"/>',
  gravity_well:
    '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="2" fill="currentColor"/>',
  zero_point_reactor:
    '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><polygon points="12,5.5 17.6,15.5 6.4,15.5" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="12.5" r="1.8" fill="currentColor"/>',
};

function renderEffectIcon(effectId, size = 24) {
  const inner = ICON_PATHS[effectId] || '<circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" stroke-width="2"/>';
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;
}

  // ==================== src/ui/fx-canvas.js ====================
// Layered HTML5 Canvas Visual FX Renderer overlaid pixel-perfectly on the 5x5 Conduit Lattice.
// Draws causal energy beams (parallel branches simultaneously!), lightning arcs, wormhole curves,
// fusion/supernova shockwaves, Breath Hold convergence tendrils, Detonation bursts, and floating delta labels.

class FxCanvas {
  constructor(canvasEl, boardGridEl) {
    this.canvas = canvasEl;
    this.boardEl = boardGridEl;
    this.ctx = canvasEl ? canvasEl.getContext('2d') : null;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;

    this.beams = [];
    this.rings = [];
    this.particles = [];
    this.popups = [];
    this.breathState = null; // { progress, activeCells[], durationMs, elapsedMs }
    this.shakeMs = 0;
    this.shakeAmp = 0;
    this.cellCenters = new Array(25).fill(null);
    this.popupStagger = new Map();
  }

  resize() {
    if (!this.canvas || !this.boardEl) return;
    const rect = this.boardEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.round(rect.width * this.dpr);
    this.canvas.height = Math.round(rect.height * this.dpr);
    this.canvas.style.width = `${rect.width}px`;
    this.canvas.style.height = `${rect.height}px`;

    const cells = this.boardEl.querySelectorAll('[data-cell-index]');
    for (let i = 0; i < cells.length; i++) {
      const idx = Number(cells[i].dataset.cellIndex);
      const cr = cells[i].getBoundingClientRect();
      this.cellCenters[idx] = {
        x: cr.left - rect.left + cr.width / 2,
        y: cr.top - rect.top + cr.height / 2,
        w: cr.width,
        h: cr.height,
      };
    }
  }

  getCellPos(cellIdx) {
    if (cellIdx === null || cellIdx === undefined || cellIdx < 0 || cellIdx >= 25) {
      return { x: this.width / 2, y: this.height / 2, w: 60, h: 60 };
    }
    if (!this.cellCenters[cellIdx]) this.resize();
    return this.cellCenters[cellIdx] || { x: this.width / 2, y: this.height / 2, w: 60, h: 60 };
  }

  clearAll() {
    this.beams = [];
    this.rings = [];
    this.particles = [];
    this.popups = [];
    this.breathState = null;
    this.shakeMs = 0;
    this.shakeAmp = 0;
    this.popupStagger.clear();
    if (this.ctx) {
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  spawnWaveFx(wave, speedMult = 1, activeHeatCells = []) {
    if (!this.ctx) return;
    if (!this.width) this.resize();

    const lifeScale = speedMult >= 4 ? 0.52 : speedMult >= 2 ? 0.72 : 1.0;

    if (wave.phase === 'breath') {
      const lit = [];
      for (let i = 0; i < activeHeatCells.length; i++) {
        if (activeHeatCells[i] > 0) lit.push(i);
      }
      this.breathState = {
        elapsedMs: 0,
        durationMs: Math.max(180, wave.durationMs / Math.max(1, speedMult)),
        cells: lit.length > 0 ? lit : [12],
      };
      return;
    }

    if (wave.phase === 'detonate') {
      this.breathState = null;
      this.triggerDetonationBurst();
      return;
    }

    if (wave.phase === 'epilogue') {
      this.breathState = null;
      return;
    }

    const events = wave.events;
    this.popupStagger.clear();

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      const col = (CATEGORY_COLORS[ev.category] || CATEGORY_COLORS.chain).main;
      const dest = this.getCellPos(ev.cell);

      // Causal beam from parent cell -> destination cell
      if (ev.fromCell !== null && ev.fromCell !== undefined && ev.cell !== null && ev.cell !== undefined && ev.fromCell !== ev.cell) {
        const src = this.getCellPos(ev.fromCell);
        this.beams.push({
          x1: src.x,
          y1: src.y,
          x2: dest.x,
          y2: dest.y,
          color: col,
          style: ev.beamStyle || 'conduit',
          age: 0,
          ttl: Math.max(160, 460 * lifeScale),
        });
      }

      // Impact ring + burst particles at active node
      if (ev.cell !== null && ev.cell !== undefined) {
        const isBig = ev.kind === 'FUSION' || ev.kind === 'SUPERNOVA';
        this.rings.push({
          x: dest.x,
          y: dest.y,
          r0: dest.w * 0.22,
          r1: isBig ? dest.w * 2.1 : dest.w * 0.85,
          color: isBig ? '#fef08a' : col,
          lineWidth: isBig ? 4.5 : 2.4,
          age: 0,
          ttl: Math.max(170, (isBig ? 620 : 380) * lifeScale),
        });

        const pCount = isBig ? 18 : ev.kind === 'IGNITE' ? 12 : 5;
        for (let p = 0; p < pCount; p++) {
          const ang = (Math.PI * 2 * p) / pCount + (ev.seq % 7) * 0.3;
          const spd = (isBig ? 170 : 85) + ((p * 37 + ev.seq * 13) % 70);
          this.particles.push({
            x: dest.x,
            y: dest.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            size: isBig ? 3.2 : 2.1,
            color: isBig ? '#fde047' : col,
            age: 0,
            ttl: Math.max(180, (isBig ? 560 : 320) * lifeScale),
          });
        }

        if (isBig) {
          this.shakeMs = 220;
          this.shakeAmp = ev.kind === 'SUPERNOVA' ? 6 : 4.5;
        }

        // Floating crisp delta popup with per-cell stagger
        if (ev.delta && ev.delta.label && ev.kind !== 'IGNITE') {
          const stackIdx = this.popupStagger.get(ev.cell) || 0;
          this.popupStagger.set(ev.cell, stackIdx + 1);
          this.popups.push({
            x: dest.x + (stackIdx % 2 === 0 ? 0 : 12),
            y: dest.y - dest.h * 0.25 - stackIdx * 18,
            text: ev.delta.label,
            color: isBig ? '#fef08a' : col,
            isBig,
            age: 0,
            ttl: Math.max(360, (isBig ? 1050 : 720) * lifeScale),
          });
        }
      }
    }

    // Keep pools bounded during blazing 4x chains
    if (this.beams.length > 90) this.beams.splice(0, this.beams.length - 90);
    if (this.particles.length > 180) this.particles.splice(0, this.particles.length - 180);
    if (this.popups.length > 36) this.popups.splice(0, this.popups.length - 36);
  }

  triggerDetonationBurst() {
    if (!this.width) this.resize();
    const cx = this.width / 2;
    const cy = this.height / 2;
    this.shakeMs = 360;
    this.shakeAmp = 7.5;

    const ringColors = ['#fef08a', '#e879f9', '#38bdf8'];
    ringColors.forEach((color, idx) => {
      this.rings.push({
        x: cx,
        y: cy,
        r0: 14,
        r1: Math.max(this.width, this.height) * (0.68 + idx * 0.14),
        color,
        lineWidth: 5 - idx,
        age: -idx * 55,
        ttl: 760,
      });
    });

    for (let i = 0; i < 42; i++) {
      const ang = (Math.PI * 2 * i) / 42;
      const spd = 120 + (i % 5) * 65;
      this.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2.5 + (i % 3),
        color: ringColors[i % ringColors.length],
        age: 0,
        ttl: 720,
      });
    }
  }

  // Highlight causal dependency arrows statically when inspecting a wave via the Replay Scrubber
  drawStaticInspectWave(wave, allEventsMap) {
    if (!this.ctx) return;
    if (!this.width) this.resize();
    this.clearAll();
    if (!wave) return;
    for (let i = 0; i < wave.events.length; i++) {
      const ev = wave.events[i];
      const col = (CATEGORY_COLORS[ev.category] || CATEGORY_COLORS.chain).main;
      if (ev.fromCell !== null && ev.fromCell !== undefined && ev.cell !== null && ev.cell !== undefined && ev.fromCell !== ev.cell) {
        const src = this.getCellPos(ev.fromCell);
        const dst = this.getCellPos(ev.cell);
        this.beams.push({
          x1: src.x,
          y1: src.y,
          x2: dst.x,
          y2: dst.y,
          color: col,
          style: ev.beamStyle || 'conduit',
          age: 120,
          ttl: 999999,
        });
      }
      if (ev.cell !== null && ev.cell !== undefined && ev.delta && ev.delta.label) {
        const dst = this.getCellPos(ev.cell);
        this.popups.push({
          x: dst.x,
          y: dst.y - dst.h * 0.28,
          text: ev.delta.label,
          color: col,
          isBig: ev.kind === 'FUSION' || ev.kind === 'SUPERNOVA',
          age: 50,
          ttl: 999999,
        });
      }
    }
    this.render(0);
  }

  render(dtMs) {
    if (!this.ctx || !this.width) return;
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    // Subtle capped screen shake
    if (this.shakeMs > 0) {
      this.shakeMs = Math.max(0, this.shakeMs - dtMs);
      const decay = this.shakeMs / 360;
      const sx = (Math.sin(this.shakeMs * 0.14) * this.shakeAmp) * decay;
      const sy = (Math.cos(this.shakeMs * 0.19) * this.shakeAmp) * decay;
      ctx.translate(sx, sy);
    }

    // 1. Breath Hold (숨 멈춤) inward convergence tendrils & vacuum vignette
    if (this.breathState) {
      this.breathState.elapsedMs += dtMs;
      const p = Math.min(1, this.breathState.elapsedMs / this.breathState.durationMs);
      const cx = this.width / 2;
      const cy = this.height / 2;

      // Vignette tightening inward
      const grad = ctx.createRadialGradient(cx, cy, 18, cx, cy, this.width * 0.7);
      grad.addColorStop(0, `rgba(232, 121, 249, ${0.18 * p})`);
      grad.addColorStop(0.55, `rgba(10, 14, 28, ${0.28 * p})`);
      grad.addColorStop(1, `rgba(4, 6, 14, ${0.58 * p})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);

      // Inward energy threads pulling from every lit cell to center core!
      const eased = 1 - Math.pow(1 - p, 3);
      ctx.save();
      for (let i = 0; i < this.breathState.cells.length; i++) {
        const pos = this.getCellPos(this.breathState.cells[i]);
        const headX = pos.x + (cx - pos.x) * eased;
        const headY = pos.y + (cy - pos.y) * eased;
        const tailX = pos.x + (cx - pos.x) * Math.max(0, eased - 0.35);
        const tailY = pos.y + (cy - pos.y) * Math.max(0, eased - 0.35);

        ctx.strokeStyle = `rgba(240, 171, 252, ${0.25 + 0.65 * p})`;
        ctx.lineWidth = 1.6 + p * 1.6;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(headX, headY);
        ctx.stroke();

        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(headX, headY, 2.5 + p * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Pulsing core singularity orb contracting tightly before detonation!
      const orbR = Math.max(6, 36 * (1 - p * 0.72));
      const orbGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, orbR * 2.2);
      orbGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      orbGrad.addColorStop(0.4, 'rgba(232, 121, 249, 0.75)');
      orbGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = orbGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, orbR * 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Causal Beams & Arcs
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.age += dtMs;
      if (b.age >= b.ttl) {
        this.beams.splice(i, 1);
        continue;
      }
      const t = b.age / b.ttl;
      const alpha = b.ttl > 99999 ? 0.9 : Math.max(0, 1 - t);
      const travel = b.ttl > 99999 ? 1 : Math.min(1, t * 2.4);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = b.color;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 10;
      ctx.lineCap = 'round';

      if (b.style === 'wormhole') {
        const mx = (b.x1 + b.x2) / 2;
        const my = (b.y1 + b.y2) / 2 - 38;
        ctx.lineWidth = 2.6;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.quadraticCurveTo(mx, my, b.x2, b.y2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (b.style === 'lightning') {
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        const steps = 4;
        for (let s = 1; s < steps; s++) {
          const frac = s / steps;
          const jitter = ((s % 2 === 0 ? 1 : -1) * 9);
          const dx = b.x2 - b.x1;
          const dy = b.y2 - b.y1;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len;
          const ny = dx / len;
          ctx.lineTo(b.x1 + dx * frac + nx * jitter, b.y1 + dy * frac + ny * jitter);
        }
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
      } else {
        ctx.lineWidth = b.style === 'supernova' || b.style === 'fusion' ? 4.2 : 2.8;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x1 + (b.x2 - b.x1) * travel, b.y1 + (b.y2 - b.y1) * travel);
        ctx.stroke();

        // Bright white pulse core traveling along beam
        const hx = b.x1 + (b.x2 - b.x1) * travel;
        const hy = b.y1 + (b.y2 - b.y1) * travel;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(hx, hy, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Expanding Shockwave Rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dtMs;
      if (r.age < 0) continue;
      if (r.age >= r.ttl) {
        this.rings.splice(i, 1);
        continue;
      }
      const t = r.age / r.ttl;
      const eased = 1 - Math.pow(1 - t, 3);
      const rad = r.r0 + (r.r1 - r.r0) * eased;
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - t) * 0.85);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(1, r.lineWidth * (1 - t * 0.6));
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Particles
    const dtSec = dtMs / 1000;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dtMs;
      if (p.age >= p.ttl) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      p.vx *= 0.94;
      p.vy *= 0.94;
      const alpha = Math.max(0, 1 - p.age / p.ttl);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. Floating Crisp Delta Popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.age += dtMs;
      if (pop.age >= pop.ttl) {
        this.popups.splice(i, 1);
        continue;
      }
      const t = pop.ttl > 99999 ? 0.2 : pop.age / pop.ttl;
      const rise = pop.ttl > 99999 ? 0 : t * 26;
      const alpha = pop.ttl > 99999 ? 1 : t < 0.72 ? 1 : Math.max(0, (1 - t) / 0.28);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = pop.isBig
        ? '700 13px ui-monospace, SFMono-Regular, Menlo, sans-serif'
        : '700 11px ui-monospace, SFMono-Regular, Menlo, sans-serif';
      const tw = ctx.measureText(pop.text).width;
      const padX = 7;
      const bh = pop.isBig ? 22 : 19;
      const bx = Math.max(4, Math.min(this.width - tw - padX * 2 - 4, pop.x - tw / 2 - padX));
      const by = Math.max(4, pop.y - rise - bh / 2);

      // Pill backdrop for ultra-high readability even at 4x rapid-fire!
      ctx.fillStyle = 'rgba(7, 11, 22, 0.88)';
      ctx.strokeStyle = pop.color;
      ctx.lineWidth = pop.isBig ? 1.6 : 1.1;
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(bx, by, tw + padX * 2, bh, 6);
      } else {
        ctx.rect(bx, by, tw + padX * 2, bh);
      }
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pop.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pop.text, bx + (tw + padX * 2) / 2, by + bh / 2 + 0.5);
      ctx.restore();
    }
  }
}

  // ==================== src/ui/app.js ====================
// Main UI & Interaction Controller for AETHER CIRCUIT.
// Connects pure rules engine -> DAG ChainPlayer -> FxCanvas + AetherSynth + DOM.
// Never implements game rules; purely invokes the engine and plays back ChainRecords.








class AetherApp {
  constructor(rootEl, { mode = 'run', headless = false } = {}) {
    this.root = rootEl;
    this.headless = headless;
    this.state = mode === 'demo' ? createDemoState() : createInitialState();
    this.lastRecord = null;
    this.editMode = 'ignite'; // 'ignite' | 'arrange'
    this.swapSourceCell = null;
    this.selectedCell = this.state.demoTriggerCell !== null ? this.state.demoTriggerCell : 6;
    this.pendingPlaceOffer = null; // { kind: 'blueprint' | 'shop', index: number, nodeId: string }
    this.activeWaveCells = new Set();
    this.activeModuleSlots = new Set();
    this.hoverPreviewCache = new Map();
    this.previewVersion = 0;
    this.rafId = null;
    this.lastFrameTime = 0;

    this.lastRenderedWave = -2;
    this.synth = new AetherSynth();
    this.player = new ChainPlayer({
      onWave: (wave, snap, opts) => this._handleWave(wave, snap, opts),
      onUpdate: (snap) => {
        // Avoid redundant 60fps DOM rebuilds when no wave changed (fxCanvas handles smooth 60fps motion)
        if (!snap || !snap.display) return;
        if (this.headless) return;
        if (snap.display.activeWaveIndex !== this.lastRenderedWave) {
          this.lastRenderedWave = snap.display.activeWaveIndex;
          this._renderPlaybackState(snap);
        }
      },
      onComplete: (record, meta) => this._handlePlaybackComplete(record, meta),
      onQueueChange: () => {
        if (!this.headless) {
          this._renderQueueCard();
          this._renderBoardCells();
        }
      },
    });

    this._buildShell();
    this.fx = new FxCanvas(this.els.fxCanvas, this.els.boardGrid);
    this._bindEvents();
    this.syncFromState(this.state);

    if (!this.headless) {
      this._startLoop();
    }
  }

  _buildShell() {
    this.root.innerHTML = `
      <div class="app-shell">
        <header class="top-bar">
          <div class="brand-cluster">
            <div class="brand-title">
              <span class="brand-glyph">◈</span>
              <span>AETHER CIRCUIT</span>
              <span class="mode-pill" data-mode-badge>RUN</span>
            </div>
            <div class="run-meta">
              <span class="meta-chip">ROUND <strong data-round-display>1</strong> / ${MAX_ROUNDS}</span>
              <span class="meta-chip">점화 <strong data-turns-display>${TURNS_PER_ROUND}</strong> / ${TURNS_PER_ROUND}</span>
              <span class="meta-chip meta-shard">◆ <strong data-shards-display>30</strong></span>
              <span class="meta-chip meta-phase" data-phase-display>PLAY</span>
            </div>
          </div>

          <div class="reactor-banner" data-reactor-banner>
            <div class="score-row">
              <div class="score-block">
                <div class="score-label">
                  <span>ROUND SCORE</span>
                  <span class="tier-badge" data-tier-badge>UNIT</span>
                </div>
                <div class="score-value tier-0" data-score-display data-canonical="0e0">0</div>
              </div>
              <div class="score-divider">/</div>
              <div class="target-block">
                <div class="score-label">TARGET</div>
                <div class="target-value" data-target-display data-canonical="3.500000000e2">350</div>
              </div>
            </div>
            <div class="progress-track">
              <div class="progress-fill" data-progress-fill style="width: 0%"></div>
            </div>
            <div class="formula-strip">
              <span class="f-chip f-base">BASE <strong data-formula-base>25</strong></span>
              <span class="f-op">×</span>
              <span class="f-chip f-mult">MULT <strong data-formula-mult>1</strong></span>
              <span class="f-op">^</span>
              <span class="f-chip f-exp">EXP <strong data-formula-exp>1.00</strong></span>
              <span class="f-op">⇒</span>
              <span class="f-chip f-yield">YIELD <strong data-formula-yield>25</strong></span>
              <span class="oom-pill" data-oom-pill>10⁰ / 10³⁰</span>
            </div>
          </div>

          <div class="controls-cluster">
            <div class="speed-group" role="group" aria-label="재생 배속">
              <button class="spd-btn active" data-speed="1x" title="1배속 (단축키 1)">1×</button>
              <button class="spd-btn" data-speed="2x" title="2배속 (단축키 2)">2×</button>
              <button class="spd-btn" data-speed="4x" title="4배속 (단축키 3)">4×</button>
              <button class="spd-btn spd-instant" data-speed="instant" title="즉시 완료 (단축키 4/Space)">즉시</button>
            </div>
            <div class="util-group">
              <button class="util-btn" data-action="rewind" disabled title="직전 연쇄 되감기 (단축키 R)">↺ 되감기</button>
              <button class="util-btn" data-action="mute" title="음소거 전환 (M)">🔊</button>
              <button class="util-btn util-demo" data-action="load-demo" title="60+단계 데모 보드 열기">DEMO 60+</button>
              <button class="util-btn" data-action="new-run" title="1라운드부터 새 게임">새 게임</button>
            </div>
          </div>
        </header>

        <div class="demo-callout hidden" data-demo-callout>
          <div class="demo-callout-text">
            <strong>DEMO MODE · 60+단계 연쇄 &amp; 1e30 돌파 시연</strong>
            <span data-demo-preview>빛나는 중앙 스파크 코어를 클릭하거나 우측 버튼을 눌러 1입력 초거대 연쇄를 확인하세요.</span>
          </div>
          <div class="demo-callout-actions">
            <button class="primary-btn" data-action="fire-demo">⚡ 82단계 데모 연쇄 발동</button>
            <button class="util-btn" data-action="reset-demo">초기화</button>
          </div>
        </div>

        <main class="workspace">
          <!-- LEFT COLUMN: Modules + Inspector + Forge/Status -->
          <aside class="panel left-panel">
            <section class="card-section">
              <div class="section-head">
                <h2>오버클럭 모듈</h2>
                <span class="sub-count" data-mod-count>1 / ${MAX_MODULES}</span>
              </div>
              <div class="modules-rack" data-modules-rack></div>
            </section>

            <section class="card-section queue-card hidden" data-queue-card>
              <div class="section-head">
                <h2>다음 수 예약됨</h2>
                <button class="mini-btn" data-action="cancel-queue">취소</button>
              </div>
              <div class="queue-info" data-queue-info></div>
            </section>

            <section class="card-section inspector-section">
              <div class="section-head">
                <h2>노드 정보</h2>
                <div class="mode-toggle">
                  <button class="mini-btn active" data-edit-mode="ignite">⚡ 점화</button>
                  <button class="mini-btn" data-edit-mode="arrange">⇄ 재배치</button>
                </div>
              </div>
              <div class="inspector-body" data-inspector></div>
            </section>
          </aside>

          <!-- CENTER COLUMN: 5x5 Conduit Lattice + FX Canvas + Forge Drawer -->
          <section class="center-stage">
            <div class="board-toolbar">
              <div class="board-hint" data-board-hint>
                노드를 클릭해 에테르 펄스를 점화하세요 · 연출 중 클릭 시 다음 수 예약
              </div>
              <div class="solve-badge" data-solve-ms>엔진 계산: 0.00ms</div>
            </div>

            <div class="board-frame" data-board-frame>
              <div class="board-grid" data-board-grid></div>
              <canvas class="fx-canvas" data-fx-canvas></canvas>
              <div class="breath-banner hidden" data-breath-banner>에테르 수렴 · BREATH HOLD</div>
              <div class="detonate-banner hidden" data-detonate-banner></div>
            </div>

            <!-- Forge / Outcome Drawer (inline below board so player can click board directly!) -->
            <div class="forge-panel hidden" data-forge-panel></div>
          </section>

          <!-- RIGHT COLUMN: Live Chain Attribution + DAG Parallel Telemetry + Replay Scrubber -->
          <aside class="panel right-panel">
            <section class="card-section chain-header-card">
              <div class="chain-stats-row">
                <div class="stat-pill">
                  <span class="stat-k">CHAIN</span>
                  <strong class="stat-v" data-chain-step>0 / 0</strong>
                </div>
                <div class="stat-pill">
                  <span class="stat-k">DAG WAVE</span>
                  <strong class="stat-v" data-wave-info>0 / 0</strong>
                </div>
                <div class="stat-pill stat-parallel">
                  <span class="stat-k">동시 발동</span>
                  <strong class="stat-v" data-parallel-info>×1</strong>
                </div>
              </div>
              <div class="replay-bar hidden" data-replay-bar>
                <div class="replay-head">
                  <span class="replay-label" data-replay-label>직전 연쇄 타임라인</span>
                  <div class="replay-btns">
                    <button class="mini-btn" data-action="step-prev" title="이전 파동">◀</button>
                    <button class="mini-btn" data-action="rewind" title="처음부터 재생">↺</button>
                    <button class="mini-btn" data-action="step-next" title="다음 파동">▶</button>
                    <button class="mini-btn hidden" data-action="exit-replay">복귀</button>
                  </div>
                </div>
                <div class="wave-strip" data-wave-strip></div>
              </div>
            </section>

            <section class="card-section feed-section">
              <div class="section-head">
                <h2>실시간 효과 기여도</h2>
                <div class="feed-tabs">
                  <button class="mini-btn active" data-feed-tab="live">실시간</button>
                  <button class="mini-btn" data-feed-tab="summary">핵심 Top</button>
                </div>
              </div>
              <div class="feed-list" data-feed-list>
                <div class="empty-note">노드를 점화하면 각 효과가 점수를 얼마나 증폭했는지 파동(W) 단위로 표시됩니다.</div>
              </div>
            </section>
          </aside>
        </main>
      </div>
    `;

    const q = (sel) => this.root.querySelector(sel);
    this.els = {
      modeBadge: q('[data-mode-badge]'),
      roundDisplay: q('[data-round-display]'),
      turnsDisplay: q('[data-turns-display]'),
      shardsDisplay: q('[data-shards-display]'),
      phaseDisplay: q('[data-phase-display]'),
      reactorBanner: q('[data-reactor-banner]'),
      tierBadge: q('[data-tier-badge]'),
      scoreDisplay: q('[data-score-display]'),
      targetDisplay: q('[data-target-display]'),
      progressFill: q('[data-progress-fill]'),
      formulaBase: q('[data-formula-base]'),
      formulaMult: q('[data-formula-mult]'),
      formulaExp: q('[data-formula-exp]'),
      formulaYield: q('[data-formula-yield]'),
      oomPill: q('[data-oom-pill]'),
      demoCallout: q('[data-demo-callout]'),
      demoPreview: q('[data-demo-preview]'),
      modulesRack: q('[data-modules-rack]'),
      modCount: q('[data-mod-count]'),
      queueCard: q('[data-queue-card]'),
      queueInfo: q('[data-queue-info]'),
      inspector: q('[data-inspector]'),
      boardHint: q('[data-board-hint]'),
      solveMs: q('[data-solve-ms]'),
      boardFrame: q('[data-board-frame]'),
      boardGrid: q('[data-board-grid]'),
      fxCanvas: q('[data-fx-canvas]'),
      breathBanner: q('[data-breath-banner]'),
      detonateBanner: q('[data-detonate-banner]'),
      forgePanel: q('[data-forge-panel]'),
      chainStep: q('[data-chain-step]'),
      waveInfo: q('[data-wave-info]'),
      parallelInfo: q('[data-parallel-info]'),
      replayBar: q('[data-replay-bar]'),
      replayLabel: q('[data-replay-label]'),
      waveStrip: q('[data-wave-strip]'),
      feedList: q('[data-feed-list]'),
    };
    this.feedTab = 'live';
    this._createGridCells();
  }

  _createGridCells() {
    this.cellEls = [];
    this.els.boardGrid.innerHTML = '';
    for (let i = 0; i < CELL_COUNT; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lattice-cell empty';
      btn.dataset.cellIndex = String(i);
      this.els.boardGrid.appendChild(btn);
      this.cellEls.push(btn);
    }
  }

  _bindEvents() {
    this.root.addEventListener('click', (e) => {
      const spdBtn = e.target.closest('[data-speed]');
      if (spdBtn) {
        this.setSpeed(spdBtn.dataset.speed);
        return;
      }

      const editBtn = e.target.closest('[data-edit-mode]');
      if (editBtn) {
        this.editMode = editBtn.dataset.editMode;
        this.swapSourceCell = null;
        this._updateEditButtons();
        this._renderBoardCells();
        return;
      }

      const tabBtn = e.target.closest('[data-feed-tab]');
      if (tabBtn) {
        this.feedTab = tabBtn.dataset.feedTab;
        this.root.querySelectorAll('[data-feed-tab]').forEach((b) =>
          b.classList.toggle('active', b.dataset.feedTab === this.feedTab)
        );
        this._renderFeed(this.player.display);
        return;
      }

      const waveBtn = e.target.closest('[data-wave-jump]');
      if (waveBtn && this.lastRecord) {
        const wIdx = Number(waveBtn.dataset.waveJump);
        this.inspectWave(wIdx);
        return;
      }

      const actionEl = e.target.closest('[data-action]');
      if (actionEl) {
        this._handleAction(actionEl.dataset.action, actionEl);
        return;
      }

      const cellEl = e.target.closest('[data-cell-index]');
      if (cellEl) {
        const idx = Number(cellEl.dataset.cellIndex);
        this._handleCellClick(idx);
      }
    });

    this.root.addEventListener('contextmenu', (e) => {
      const cellEl = e.target.closest('[data-cell-index]');
      if (!cellEl) return;
      e.preventDefault();
      if (this.player.isPlaying) return;
      const idx = Number(cellEl.dataset.cellIndex);
      if (this.state.board[idx] && NODE_DEFS[this.state.board[idx].type].rotatable) {
        this.state = rotateCell(this.state, idx);
        this.synth.playUiTick(640);
        this.syncFromState(this.state);
      }
    });

    this.els.boardGrid.addEventListener('mouseover', (e) => {
      const cellEl = e.target.closest('[data-cell-index]');
      if (!cellEl) return;
      const idx = Number(cellEl.dataset.cellIndex);
      if (this.state.board[idx]) {
        this.selectedCell = idx;
        this._renderInspector();
      }
    });

    if (!this.headless && typeof window !== 'undefined') {
      window.addEventListener('resize', () => this.fx.resize());
      window.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
        if (e.key === '1') this.setSpeed('1x');
        else if (e.key === '2') this.setSpeed('2x');
        else if (e.key === '3') this.setSpeed('4x');
        else if (e.key === '4' || e.key === ' ') {
          if (this.player.isPlaying) {
            e.preventDefault();
            this.setSpeed('instant');
          }
        } else if (e.key === 'r' || e.key === 'R') {
          if (this.lastRecord) this.startRewindReplay();
        } else if (e.key === 'm' || e.key === 'M') {
          this._toggleMute();
        }
      });
    }
  }

  _handleAction(action, el) {
    switch (action) {
      case 'rewind':
        this.startRewindReplay();
        break;
      case 'exit-replay':
        this.player.stopReplayAndRestore();
        break;
      case 'step-prev':
        if (this.lastRecord) {
          const cur = this.player.display ? this.player.display.activeWaveIndex : this.lastRecord.schedule.waveCount - 1;
          this.inspectWave(Math.max(0, cur - 1));
        }
        break;
      case 'step-next':
        if (this.lastRecord) {
          const cur = this.player.display ? this.player.display.activeWaveIndex : -1;
          this.inspectWave(Math.min(this.lastRecord.schedule.waveCount - 1, cur + 1));
        }
        break;
      case 'mute':
        this._toggleMute();
        break;
      case 'cancel-queue':
        this.player.clearQueue();
        this._renderQueueCard();
        break;
      case 'load-demo':
      case 'reset-demo':
        this._resetToState(createDemoState());
        break;
      case 'new-run':
        this._resetToState(createInitialState(Math.floor(Date.now() % 1000000) || 20261224));
        break;
      case 'fire-demo':
        if (this.state.mode === 'demo' && this.state.phase === 'play' && this.state.demoTriggerCell !== null) {
          this.triggerIgnition(this.state.demoTriggerCell);
        }
        break;
      case 'rotate-selected':
        if (!this.player.isPlaying && this.selectedCell !== null) {
          this.state = rotateCell(this.state, this.selectedCell);
          this.synth.playUiTick(660);
          this.syncFromState(this.state);
        }
        break;
      case 'upgrade-selected':
        if (!this.player.isPlaying && this.state.phase === 'forge' && this.selectedCell !== null) {
          const next = upgradeCell(this.state, this.selectedCell);
          if (next !== this.state) {
            this.state = next;
            this.synth.playUiTick(780);
            this.syncFromState(this.state);
          }
        }
        break;
      case 'pick-blueprint': {
        const idx = Number(el.dataset.index);
        const bp = this.state.forge && this.state.forge.blueprints[idx];
        if (!bp) return;
        if (bp.kind === 'module') {
          this.state = pickBlueprint(this.state, idx);
          this.pendingPlaceOffer = null;
          this.synth.playUiTick(760);
          this.syncFromState(this.state);
        } else {
          // Allow clicking a board cell to place, or auto-place if clicking again
          if (this.pendingPlaceOffer && this.pendingPlaceOffer.kind === 'blueprint' && this.pendingPlaceOffer.index === idx) {
            this.state = pickBlueprint(this.state, idx, -1);
            this.pendingPlaceOffer = null;
            this.synth.playUiTick(720);
            this.syncFromState(this.state);
          } else {
            this.pendingPlaceOffer = { kind: 'blueprint', index: idx, nodeId: bp.id };
            this._renderForge();
            this._renderBoardCells();
          }
        }
        break;
      }
      case 'buy-offer': {
        const idx = Number(el.dataset.index);
        const offer = this.state.forge && this.state.forge.shopOffers[idx];
        if (!offer || offer.bought || this.state.shards < offer.cost) return;
        if (offer.kind === 'module') {
          this.state = buyShopOffer(this.state, idx);
          this.pendingPlaceOffer = null;
          this.synth.playUiTick(760);
          this.syncFromState(this.state);
        } else {
          if (this.pendingPlaceOffer && this.pendingPlaceOffer.kind === 'shop' && this.pendingPlaceOffer.index === idx) {
            this.state = buyShopOffer(this.state, idx, -1);
            this.pendingPlaceOffer = null;
            this.synth.playUiTick(720);
            this.syncFromState(this.state);
          } else {
            this.pendingPlaceOffer = { kind: 'shop', index: idx, nodeId: offer.id };
            this._renderForge();
            this._renderBoardCells();
          }
        }
        break;
      }
      case 'cancel-place':
        this.pendingPlaceOffer = null;
        this._renderForge();
        this._renderBoardCells();
        break;
      case 'reroll-forge':
        this.state = rerollForge(this.state);
        this.pendingPlaceOffer = null;
        this.synth.playUiTick(520);
        this.syncFromState(this.state);
        break;
      case 'next-round':
        this.pendingPlaceOffer = null;
        this.editMode = 'ignite';
        this.swapSourceCell = null;
        this.state = startNextRound(this.state);
        this.lastRecord = null;
        this.fx.clearAll();
        this.synth.playUiTick(680);
        this.syncFromState(this.state);
        break;
      default:
        break;
    }
  }

  _resetToState(newState) {
    this.player.isPlaying = false;
    this.player.isReplay = false;
    this.player.isPaused = false;
    this.player.queuedCell = null;
    this.player.record = null;
    this.player.display = null;
    this.state = newState;
    this.lastRecord = null;
    this.editMode = 'ignite';
    this.swapSourceCell = null;
    this.pendingPlaceOffer = null;
    this.selectedCell = newState.demoTriggerCell !== null ? newState.demoTriggerCell : (getValidIgnitionCells(newState)[0] ?? null);
    this.activeWaveCells.clear();
    this.activeModuleSlots.clear();
    this.fx.clearAll();
    this.syncFromState(this.state);
  }

  _toggleMute() {
    const muted = this.synth.toggleMute();
    const btn = this.root.querySelector('[data-action="mute"]');
    if (btn) btn.textContent = muted ? '🔇' : '🔊';
  }

  setSpeed(mode) {
    this.player.setSpeed(mode);
    this.root.querySelectorAll('[data-speed]').forEach((b) =>
      b.classList.toggle('active', b.dataset.speed === mode)
    );
  }

  _handleCellClick(cellIdx) {
    // 1. If actively playing a real chain -> QUEUE NEXT MOVE!
    if (this.player.isPlaying) {
      if (this.player.isReplay) {
        this.player.stopReplayAndRestore();
        return;
      }
      if (this.state.board[cellIdx]) {
        this.player.queueMove(cellIdx);
        this.synth.playUiTick(620);
        this._renderQueueCard();
        this._renderBoardCells();
      }
      return;
    }

    // 2. If Forge placement pending -> place node on clicked cell!
    if (this.state.phase === 'forge' && this.pendingPlaceOffer) {
      const p = this.pendingPlaceOffer;
      this.state = p.kind === 'blueprint'
        ? pickBlueprint(this.state, p.index, cellIdx)
        : buyShopOffer(this.state, p.index, cellIdx);
      this.pendingPlaceOffer = null;
      this.selectedCell = cellIdx;
      this.synth.playUiTick(740);
      this.syncFromState(this.state);
      return;
    }

    // 3. Arrange / Swap mode (available in play or forge!)
    if (this.editMode === 'arrange' || this.state.phase === 'forge') {
      if (this.swapSourceCell === null) {
        if (this.state.board[cellIdx]) {
          this.swapSourceCell = cellIdx;
          this.selectedCell = cellIdx;
          this.synth.playUiTick(520);
          this._renderBoardCells();
          this._renderInspector();
        }
      } else if (this.swapSourceCell === cellIdx) {
        this.swapSourceCell = null;
        this._renderBoardCells();
      } else {
        this.state = swapCells(this.state, this.swapSourceCell, cellIdx);
        this.selectedCell = cellIdx;
        this.swapSourceCell = null;
        this.synth.playUiTick(660);
        this.syncFromState(this.state);
      }
      return;
    }

    // 4. Default Play Mode -> IGNITE!
    if (this.state.phase === 'play' && this.state.board[cellIdx] && this.state.turnsLeft > 0) {
      this.selectedCell = cellIdx;
      this.triggerIgnition(cellIdx);
    }
  }

  // Executes pure synchronous engine resolution (~0.5ms) and launches playback
  triggerIgnition(cellIdx) {
    if (this.player.isPlaying) return false;
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    const resolution = resolveIgnition(this.state, cellIdx);
    const solveMs = typeof performance !== 'undefined' ? performance.now() - t0 : 0;
    if (!resolution.valid) return false;

    const record = createChainRecord(resolution, solveMs);
    this.lastRecord = record;
    // Commit real engine nextState immediately in memory; display plays out prevState -> nextState
    this.state = resolution.nextState;
    this.previewVersion += 1;
    this.hoverPreviewCache.clear();
    this.activeWaveCells.clear();
    this.activeModuleSlots.clear();
    this.fx.clearAll();
    this.els.solveMs.textContent = `엔진 계산: ${solveMs.toFixed(2)}ms · ${record.events.length}단계`;

    this.els.breathBanner.classList.add('hidden');
    this.els.detonateBanner.classList.add('hidden');
    this.els.forgePanel.classList.add('hidden');
    this.els.demoCallout.classList.add('hidden');
    this.lastRenderedWave = -2;

    this.player.start(record, { isReplay: false });
    if (!this.headless) {
      this._renderWaveStrip(record, -1);
    }
    return true;
  }

  startRewindReplay() {
    if (!this.lastRecord) return;
    if (this.player.isPlaying && !this.player.isReplay) return;
    this.fx.clearAll();
    this.activeWaveCells.clear();
    this.activeModuleSlots.clear();
    this.els.breathBanner.classList.add('hidden');
    this.els.detonateBanner.classList.add('hidden');
    this.els.forgePanel.classList.add('hidden');

    // If user currently sits on Instant, drop to 1x when explicitly hitting Rewind so they actually watch it!
    if (this.player.speedMode === 'instant') {
      this.setSpeed('1x');
    }
    this.player.start(this.lastRecord, { isReplay: true });
    this._renderWaveStrip(this.lastRecord, 0);
  }

  inspectWave(waveIdx) {
    if (!this.lastRecord) return;
    if (this.player.isPlaying && !this.player.isReplay) return;
    const snap = this.player.seekToWave(this.lastRecord, waveIdx);
    if (!snap) return;
    const wave = this.lastRecord.schedule.waves[waveIdx];
    this.activeWaveCells = new Set(wave.events.map((e) => e.cell).filter((c) => c !== null && c !== undefined));
    this.activeModuleSlots = new Set(wave.events.map((e) => e.moduleSlot).filter((m) => m !== null && m !== undefined));
    this.fx.drawStaticInspectWave(wave);
    this._renderPlaybackState(snap);
  }

  _handleWave(wave, snap, { isInstantFlush }) {
    if (this.headless) return;
    this.activeWaveCells = new Set(
      wave.events.map((e) => e.cell).filter((c) => c !== null && c !== undefined)
    );
    this.activeModuleSlots = new Set(
      wave.events.map((e) => e.moduleSlot).filter((m) => m !== null && m !== undefined)
    );

    const scoreFmt = formatScore(snap.display.projectedTurnScore);

    if (isInstantFlush) {
      if (wave.phase === 'detonate') {
        this.synth.playInstantSnap(scoreFmt.tier);
        this.fx.triggerDetonationBurst();
      }
    } else {
      this.synth.playWave(wave, this.player.getSpeedMultiplier(), scoreFmt.tier);
      this.fx.spawnWaveFx(wave, this.player.getSpeedMultiplier(), snap.display.cellHeat);
    }

    // Breath & Detonate Banners
    if (wave.phase === 'breath' && !isInstantFlush) {
      this.els.breathBanner.classList.remove('hidden');
      this.els.detonateBanner.classList.add('hidden');
      this.els.boardFrame.classList.add('is-breathing');
    } else if (wave.phase === 'detonate') {
      this.els.breathBanner.classList.add('hidden');
      this.els.boardFrame.classList.remove('is-breathing');
      if (!isInstantFlush) {
        const yFmt = formatScore(snap.record.summary.turnYield);
        this.els.detonateBanner.innerHTML = `<span class="det-tag">CORE DETONATION</span><span class="det-val">+${yFmt.text}</span>`;
        this.els.detonateBanner.classList.remove('hidden');
      }
    } else if (wave.phase === 'epilogue') {
      this.els.breathBanner.classList.add('hidden');
      this.els.detonateBanner.classList.add('hidden');
      this.els.boardFrame.classList.remove('is-breathing');
    }

    this.lastRenderedWave = wave.waveIndex;
    this._renderPlaybackState(snap);
  }

  _handlePlaybackComplete(record, { isReplay, queuedCell }) {
    this.els.breathBanner.classList.add('hidden');
    this.els.detonateBanner.classList.add('hidden');
    this.els.boardFrame.classList.remove('is-breathing');
    this.activeWaveCells.clear();
    this.activeModuleSlots.clear();

    // Always restore exact real engine state to DOM after playback or replay ends
    this.syncFromState(this.state, { keepFeed: true });

    // Auto-execute queued move if valid in the post-chain state!
    if (!isReplay && queuedCell !== null && queuedCell !== undefined) {
      if (this.state.phase === 'play' && this.state.turnsLeft > 0 && this.state.board[queuedCell]) {
        this.triggerIgnition(queuedCell);
      }
    }
  }

  _startLoop() {
    this.lastFrameTime = performance.now();
    const step = (now) => {
      const dt = Math.min(80, Math.max(0, now - this.lastFrameTime));
      this.lastFrameTime = now;
      if (this.player.isPlaying) {
        this.player.tick(dt);
      }
      this.fx.render(dt);
      this.rafId = requestAnimationFrame(step);
    };
    this.rafId = requestAnimationFrame(step);
  }

  destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  // === RENDER HELPERS (Purely reflects engine state OR playback display snapshot) ===

  _getDryRunPreview(cellIdx) {
    if (this.state.phase !== 'play' || !this.state.board[cellIdx]) return null;
    const key = `${this.previewVersion}_${cellIdx}`;
    if (this.hoverPreviewCache.has(key)) return this.hoverPreviewCache.get(key);
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    const res = resolveIgnition(this.state, cellIdx);
    const ms = typeof performance !== 'undefined' ? performance.now() - t0 : 0;
    const info = res.valid ? { steps: res.events.length, ms, yield: res.summary.turnYield } : null;
    this.hoverPreviewCache.set(key, info);
    return info;
  }

  _renderScoreDisplay(roundScore, targetScore, base, mult, exp, projected) {
    const sFmt = formatScore(roundScore);
    const tFmt = formatScore(targetScore);

    this.els.scoreDisplay.innerHTML = sFmt.html;
    this.els.scoreDisplay.dataset.canonical = sFmt.canonical;
    this.els.scoreDisplay.dataset.plainText = sFmt.text;
    this.els.scoreDisplay.className = `score-value ${sFmt.tierInfo.id}`;

    this.els.tierBadge.textContent = sFmt.tierInfo.badge;
    this.els.tierBadge.className = `tier-badge ${sFmt.tierInfo.id}`;

    this.els.targetDisplay.innerHTML = tFmt.html;
    this.els.targetDisplay.dataset.canonical = tFmt.canonical;
    this.els.targetDisplay.dataset.plainText = tFmt.text;

    const pct = Math.round(bnRatioLog(roundScore, targetScore) * 1000) / 10;
    this.els.progressFill.style.width = `${Math.min(100, pct)}%`;
    this.els.reactorBanner.classList.toggle('tier-singularity', sFmt.tier >= 5 || formatScore(projected).tier >= 5);

    this.els.formulaBase.textContent = formatCompactChannel(base);
    this.els.formulaMult.textContent = formatCompactChannel(mult);
    this.els.formulaExp.textContent = Number(exp).toFixed(2);
    const pFmt = formatScore(projected, { compact: true });
    this.els.formulaYield.innerHTML = pFmt.html;
    this.els.formulaYield.className = `yield-val ${pFmt.tierInfo.id}`;

    const curOom = Math.max(sFmt.oom, pFmt.oom);
    const tgtOom = Math.max(2, Math.floor(bnLog10(targetScore)));
    this.els.oomPill.textContent = `10^${curOom} / 10^${tgtOom}`;
  }

  _renderPlaybackState(snap) {
    if (!snap || !snap.display) return;
    const d = snap.display;
    const rec = snap.record;

    this.els.roundDisplay.textContent = String(d.round);
    this.els.turnsDisplay.textContent = String(d.turnsLeft);
    this.els.shardsDisplay.textContent = String(d.shards);
    this.els.phaseDisplay.textContent = snap.isReplay ? 'REPLAY' : d.phase.toUpperCase();

    this._renderScoreDisplay(d.roundScore, d.targetScore, d.base, d.mult, d.exp, d.projectedTurnScore);

    this.els.chainStep.textContent = `${d.firedEvents} / ${d.totalEvents}`;
    const wDisplay = Math.max(0, d.activeWaveIndex + 1);
    this.els.waveInfo.textContent = `${wDisplay} / ${rec.schedule.waveCount}`;
    const parCount = d.activeWaveEvents ? d.activeWaveEvents.length : 1;
    this.els.parallelInfo.textContent = `×${Math.max(1, parCount)}`;
    this.els.parallelInfo.parentElement.classList.toggle('is-burst', parCount >= 2);

    this._renderModulesRack();
    this._renderBoardCells(d);
    this._renderQueueCard();
    this._renderReplayBar(rec, d.activeWaveIndex, snap.isReplay);
    this._renderFeed(d);
  }

  syncFromState(state, { keepFeed = false } = {}) {
    this.state = state;
    this.previewVersion += 1;
    this.hoverPreviewCache.clear();

    this.els.modeBadge.textContent = state.mode === 'demo' ? 'DEMO 60+' : 'RUN';
    this.els.modeBadge.classList.toggle('is-demo', state.mode === 'demo');

    this.els.roundDisplay.textContent = String(state.round);
    this.els.turnsDisplay.textContent = String(state.turnsLeft);
    this.els.shardsDisplay.textContent = String(state.shards);
    this.els.phaseDisplay.textContent = state.phase.toUpperCase();

    const baseVal = this.lastRecord ? this.lastRecord.summary.base : { m: (20 + state.round * 5) / 10, e: 1 };
    const multVal = this.lastRecord ? this.lastRecord.summary.mult : { m: 1, e: 0 };
    const expVal = this.lastRecord ? this.lastRecord.summary.exp : 1.0;
    const yieldVal = this.lastRecord ? this.lastRecord.summary.turnYield : baseVal;

    this._renderScoreDisplay(state.roundScore, state.targetScore, baseVal, multVal, expVal, yieldVal);

    this.els.boardFrame.classList.toggle('is-compact', state.phase === 'forge');
    if (this.headless) {
      // Minimal fast DOM sync for verification readout checks (updates exact displayed numbers without SVG churn)
      return;
    }

    // Demo callout banner
    const showDemo = state.mode === 'demo' && state.phase === 'play';
    this.els.demoCallout.classList.toggle('hidden', !showDemo);
    if (showDemo && state.demoTriggerCell !== null) {
      const prev = this._getDryRunPreview(state.demoTriggerCell);
      if (prev) {
        const yText = formatScore(prev.yield).text;
        this.els.demoPreview.textContent = `엔진 즉시 예측: ${prev.steps}단계 연쇄 · 예상 점수 ${yText} (로직 계산 ${prev.ms.toFixed(2)}ms)`;
        const fireBtn = this.root.querySelector('[data-action="fire-demo"]');
        if (fireBtn) fireBtn.textContent = `⚡ ${prev.steps}단계 데모 연쇄 발동`;
      }
    }

    // Rewind button enablement
    const rwBtn = this.root.querySelector('[data-action="rewind"]');
    if (rwBtn) rwBtn.disabled = !this.lastRecord;

    if (this.lastRecord) {
      this.els.chainStep.textContent = `${this.lastRecord.events.length} / ${this.lastRecord.events.length}`;
      this.els.waveInfo.textContent = `${this.lastRecord.schedule.waveCount} / ${this.lastRecord.schedule.waveCount}`;
      this.els.parallelInfo.textContent = `최대 ×${this.lastRecord.schedule.maxConcurrency}`;
      this._renderReplayBar(this.lastRecord, this.lastRecord.schedule.waveCount - 1, false);
    } else {
      this.els.chainStep.textContent = '0 / 0';
      this.els.waveInfo.textContent = '0 / 0';
      this.els.parallelInfo.textContent = '×1';
      this.els.replayBar.classList.add('hidden');
    }

    this._updateEditButtons();
    this._renderModulesRack();
    this._renderBoardCells(null);
    this._renderInspector();
    this._renderQueueCard();
    this._renderForge();

    if (!keepFeed && !this.lastRecord) {
      this.els.feedList.innerHTML =
        '<div class="empty-note">노드를 점화하면 각 효과가 점수를 얼마나 증폭했는지 파동(W) 단위로 표시됩니다.</div>';
    } else if (this.lastRecord && this.player.display) {
      this._renderFeed(this.player.display);
    }

    if (!this.headless) {
      this.fx.resize();
    }
  }

  _updateEditButtons() {
    this.root.querySelectorAll('[data-edit-mode]').forEach((b) =>
      b.classList.toggle('active', b.dataset.editMode === this.editMode)
    );
    if (this.state.phase === 'forge') {
      this.els.boardHint.textContent = this.pendingPlaceOffer
        ? `배치할 보드 칸을 클릭하세요 (${NODE_DEFS[this.pendingPlaceOffer.nodeId].name})`
        : '정비 단계: 보드 두 칸을 클릭해 위치 교체 · 우클릭으로 회전 · 클릭 후 업그레이드 가능';
    } else if (this.editMode === 'arrange') {
      this.els.boardHint.textContent = '재배치 모드: 두 칸을 차례로 클릭해 위치 교체 · 우클릭으로 방향 회전';
    } else {
      this.els.boardHint.textContent = '점화 모드: 노드를 클릭해 연쇄 시작 · 연출 중 다른 노드 클릭 시 다음 수 예약';
    }
  }

  _renderModulesRack() {
    const mods = this.state.modules;
    this.els.modCount.textContent = `${mods.length} / ${MAX_MODULES}`;
    let html = '';
    for (let i = 0; i < MAX_MODULES; i++) {
      const modId = mods[i];
      if (modId) {
        const def = MODULE_DEFS[modId];
        const active = this.activeModuleSlots.has(i) ? 'is-firing' : '';
        html += `
          <div class="module-slot filled ${active}" title="${def.name}: ${def.desc}">
            <div class="mod-icon">${renderEffectIcon(modId, 18)}</div>
            <div class="mod-text">
              <div class="mod-name">${def.shortName}</div>
              <div class="mod-desc">${def.desc}</div>
            </div>
          </div>`;
      } else {
        html += `<div class="module-slot empty"><span>빈 모듈 슬롯</span></div>`;
      }
    }
    this.els.modulesRack.innerHTML = html;
  }

  _renderBoardCells(playDisplay = null) {
    const board = this.player.isPlaying && this.player.record ? this.player.record.prevState.board : this.state.board;
    const queued = this.player.queuedCell;

    for (let i = 0; i < CELL_COUNT; i++) {
      const el = this.cellEls[i];
      const node = board[i];
      const isActive = this.activeWaveCells.has(i);
      const isQueued = queued === i;
      const isSelected = this.selectedCell === i;
      const isSwapSrc = this.swapSourceCell === i;
      const isDemoOrigin =
        this.state.mode === 'demo' &&
        this.state.phase === 'play' &&
        !this.player.isPlaying &&
        this.state.demoTriggerCell === i;
      const isPlaceTarget = Boolean(this.pendingPlaceOffer);

      if (!node) {
        el.className = `lattice-cell empty${isPlaceTarget ? ' place-target' : ''}${isSwapSrc ? ' swap-src' : ''}`;
        el.innerHTML = isPlaceTarget ? '<span class="place-plus">+</span>' : '<span class="cell-dot"></span>';
        continue;
      }

      const def = NODE_DEFS[node.type];
      const heat = playDisplay ? playDisplay.cellHeat[i] : 0;
      const ch = playDisplay ? playDisplay.cellCharges[i] : 0;
      const chMax = playDisplay ? playDisplay.cellChargeMax[i] : 0;
      const arrow = def.rotatable ? DIRS[node.dir].arrow : '✦';

      el.className = [
        'lattice-cell',
        `cat-${def.category}`,
        isActive ? 'is-firing' : '',
        isQueued ? 'is-queued' : '',
        isSelected ? 'is-selected' : '',
        isSwapSrc ? 'swap-src' : '',
        isDemoOrigin ? 'demo-origin' : '',
        isPlaceTarget ? 'place-target' : '',
        heat > 0 ? 'has-heat' : '',
      ]
        .filter(Boolean)
        .join(' ');

      const dirClass = def.rotatable ? `dir-pip dir-${node.dir}` : 'dir-pip dir-omni';

      el.innerHTML = `
        <span class="${dirClass}">${arrow}</span>
        <span class="cell-lvl">Lv${node.level}</span>
        ${heat > 0 ? `<span class="cell-heat">🔥${heat}</span>` : ''}
        ${node.overclock > 0 ? `<span class="cell-oc">+${node.overclock}</span>` : ''}
        ${chMax > 0 && ch > 0 ? `<span class="cell-charge">${ch}/${chMax}</span>` : ''}
        ${isQueued ? '<span class="queued-tag">NEXT</span>' : ''}
        <div class="cell-icon">${renderEffectIcon(node.type, 24)}</div>
        <div class="cell-name">${def.shortName}</div>
      `;
    }
  }

  _renderQueueCard() {
    const q = this.player.queuedCell;
    if (q === null || q === undefined || !this.state.board[q]) {
      this.els.queueCard.classList.add('hidden');
      return;
    }
    const def = NODE_DEFS[this.state.board[q].type];
    const { r, c } = cellToRC(q);
    this.els.queueCard.classList.remove('hidden');
    this.els.queueInfo.innerHTML = `
      <span class="q-badge">NEXT</span>
      <strong>${def.name}</strong>
      <span class="q-pos">(${r + 1}, ${c + 1})</span>
    `;
  }

  _renderInspector() {
    const cell = this.selectedCell;
    const node = cell !== null && cell !== undefined ? this.state.board[cell] : null;
    if (!node) {
      this.els.inspector.innerHTML = '<div class="empty-note">보드 위 노드에 마우스를 올리면 상세 효과와 시너지를 볼 수 있습니다.</div>';
      return;
    }
    const def = NODE_DEFS[node.type];
    const col = CATEGORY_COLORS[def.category];
    const { r, c } = cellToRC(cell);
    const prev = !this.player.isPlaying && this.state.phase === 'play' ? this._getDryRunPreview(cell) : null;
    const upgCost = getUpgradeCost(node);
    const canUpg = this.state.phase === 'forge' && node.level < MAX_NODE_LEVEL && this.state.shards >= upgCost;

    this.els.inspector.innerHTML = `
      <div class="insp-head">
        <div class="insp-icon" style="color:${col.main};background:${col.bg}">${renderEffectIcon(node.type, 24)}</div>
        <div>
          <div class="insp-name">${def.name} <span class="insp-lvl">Lv.${node.level}</span></div>
          <div class="insp-meta">${col.label} · (${r + 1},${c + 1}) · 방향 ${def.rotatable ? DIRS[node.dir].arrow : '전방위'}${node.overclock ? ` · 촉매 +${node.overclock}` : ''}</div>
        </div>
      </div>
      <p class="insp-desc">${def.desc}</p>
      <div class="insp-syn">시너지: <span>${def.synergy}</span></div>
      ${
        prev
          ? `<div class="insp-preview">⚡ 점화 시 예상: <strong>${prev.steps}단계 연쇄</strong> · ${formatScore(prev.yield, { compact: true }).text} <em>(${prev.ms.toFixed(2)}ms)</em></div>`
          : ''
      }
      <div class="insp-actions">
        ${def.rotatable ? '<button class="mini-btn" data-action="rotate-selected">↻ 회전 (우클릭)</button>' : ''}
        ${
          this.state.phase === 'forge' && node.level < MAX_NODE_LEVEL
            ? `<button class="mini-btn ${canUpg ? 'btn-accent' : ''}" data-action="upgrade-selected" ${canUpg ? '' : 'disabled'}>▲ 강화 (◆${upgCost})</button>`
            : ''
        }
      </div>
    `;
  }

  _renderReplayBar(record, activeWaveIdx, isReplay) {
    this.els.replayBar.classList.remove('hidden');
    const exitBtn = this.root.querySelector('[data-action="exit-replay"]');
    if (exitBtn) exitBtn.classList.toggle('hidden', !isReplay);
    this.els.replayLabel.textContent = isReplay
      ? `되감기 재생 중 · W${Math.max(1, activeWaveIdx + 1)}/${record.schedule.waveCount}`
      : `직전 연쇄 타임라인 (${record.schedule.parallelWaveCount}개 병렬 파동)`;
    this._renderWaveStrip(record, activeWaveIdx);
  }

  _renderWaveStrip(record, activeWaveIdx) {
    const waves = record.schedule.waves;
    const maxC = Math.max(1, record.schedule.maxConcurrency);
    let html = '';
    for (let i = 0; i < waves.length; i++) {
      const w = waves[i];
      const hPct = w.phase === 'breath' ? 28 : w.phase === 'detonate' ? 100 : Math.max(24, Math.round((w.events.length / maxC) * 100));
      const cls = [
        'wave-bar',
        `phase-${w.phase}`,
        w.isParallel ? 'is-par' : '',
        i === activeWaveIdx ? 'is-cur' : i < activeWaveIdx ? 'is-done' : '',
      ]
        .filter(Boolean)
        .join(' ');
      html += `<button type="button" class="${cls}" data-wave-jump="${i}" style="height:${hPct}%" title="Wave ${i + 1}: ${w.events.length}개 사건 (${w.phase})"></button>`;
    }
    this.els.waveStrip.innerHTML = html;
  }

  _renderFeed(display) {
    if (!display) return;
    if (this.feedTab === 'summary') {
      const rows = Array.from(display.contribByEffect.values()).sort((a, b) => {
        const scoreA = a.expAdded * 100 + (a.expMultiplied - 1) * 300 + Math.log10(Math.max(1, a.multProduct)) * 20 + Math.log10(Math.max(1, a.finalMult)) * 25 + a.count;
        const scoreB = b.expAdded * 100 + (b.expMultiplied - 1) * 300 + Math.log10(Math.max(1, b.multProduct)) * 20 + Math.log10(Math.max(1, b.finalMult)) * 25 + b.count;
        return scoreB - scoreA;
      });

      if (rows.length === 0) {
        this.els.feedList.innerHTML = '<div class="empty-note">아직 집계된 효과 기여가 없습니다.</div>';
        return;
      }

      this.els.feedList.innerHTML = rows
        .slice(0, 14)
        .map((r) => {
          const col = (CATEGORY_COLORS[r.category] || CATEGORY_COLORS.chain).main;
          const chips = [];
          if (r.expMultiplied > 1.001) chips.push(`×${r.expMultiplied.toFixed(2)} EXP`);
          if (r.expAdded > 0.001) chips.push(`+${r.expAdded.toFixed(2)} EXP`);
          if (r.multProduct > 1.001) {
            chips.push(r.multProduct >= 1000 ? `×${r.multProduct.toExponential(1)} MULT` : `×${r.multProduct.toFixed(1)} MULT`);
          }
          if (r.finalMult > 1.001) chips.push(`×${r.finalMult >= 1000 ? r.finalMult.toExponential(1) : r.finalMult.toFixed(1)} 최종`);
          if (r.baseAdded && r.baseAdded.m > 0) chips.push(`+${formatCompactChannel(r.baseAdded)} BASE`);
          return `
            <div class="feed-item" style="border-left-color:${col}">
              <div class="feed-top">
                <span class="feed-name">${r.effectName}</span>
                <span class="feed-cnt">×${r.count}회</span>
              </div>
              <div class="feed-delta" style="color:${col}">${chips.join(' · ') || '연쇄 중계'}</div>
            </div>`;
        })
        .join('');
      return;
    }

    // Live Attribution Feed (most recent at top so fast cascades stay easy to read!)
    const feed = display.feed;
    const timing = this.player.record ? this.player.record.schedule.eventTiming : null;
    if (!feed || feed.length === 0) return;

    const latest = feed.slice(-20).reverse();
    this.els.feedList.innerHTML = latest
      .map((ev) => {
        const col = (CATEGORY_COLORS[ev.category] || CATEGORY_COLORS.chain).main;
        const tInfo = timing ? timing.get(ev.id) : null;
        const wTag = tInfo ? `W${tInfo.waveIndex + 1}` : '';
        const isDepMerge = ev.deps && ev.deps.length >= 2 && (ev.kind === 'FUSION' || ev.kind === 'SUPERNOVA');
        return `
          <div class="feed-item ${isDepMerge ? 'feed-merge' : ''}" style="border-left-color:${col}">
            <div class="feed-top">
              <span class="feed-w">${wTag}</span>
              <span class="feed-name">${ev.effectName}</span>
              ${isDepMerge ? '<span class="merge-tag">합류</span>' : ''}
            </div>
            <div class="feed-delta" style="color:${col}">${ev.delta.label || ev.kind}</div>
          </div>`;
      })
      .join('');
  }

  _renderForge() {
    const phase = this.state.phase;
    if (phase === 'play') {
      this.els.forgePanel.classList.add('hidden');
      return;
    }

    this.els.forgePanel.classList.remove('hidden');

    if (phase === 'victory') {
      const peakFmt = formatScore(this.state.peakScore);
      const roundFmt = formatScore(this.state.roundScore);
      this.els.forgePanel.innerHTML = `
        <div class="outcome-card outcome-victory">
          <div class="outcome-badge">SINGULARITY ACHIEVED</div>
          <h2>${this.state.mode === 'demo' ? '60+ 연쇄 & 1e30 특이점 돌파 완료!' : '10라운드 완전 정복 · 특이점 돌파!'}</h2>
          <p>최종 점수 <strong>${roundFmt.text}</strong> · 최고 연쇄 <strong>${this.state.bestChain}단계</strong> · 최대 단일 출력 <strong>${peakFmt.text}</strong></p>
          <div class="outcome-actions">
            <button class="primary-btn" data-action="rewind">↺ 직전 연쇄 다시 보기</button>
            ${this.state.mode === 'demo' ? '<button class="util-btn" data-action="reset-demo">데모 보드 리셋</button>' : ''}
            <button class="util-btn" data-action="new-run">1라운드부터 새 게임</button>
          </div>
        </div>`;
      return;
    }

    if (phase === 'gameover') {
      const roundFmt = formatScore(this.state.roundScore);
      const tgtFmt = formatScore(this.state.targetScore);
      this.els.forgePanel.innerHTML = `
        <div class="outcome-card outcome-over">
          <div class="outcome-badge">CIRCUIT EXHAUSTED</div>
          <h2>라운드 ${this.state.round} 목표 미달 (${roundFmt.text} / ${tgtFmt.text})</h2>
          <p>최고 연쇄 <strong>${this.state.bestChain}단계</strong> · 방향 회전과 분광·첨탑 조합으로 다시 도전하세요.</p>
          <div class="outcome-actions">
            <button class="primary-btn" data-action="new-run">새 게임 시작</button>
            <button class="util-btn" data-action="rewind">↺ 직전 연쇄 되감기</button>
          </div>
        </div>`;
      return;
    }

    // Forge Phase (between rounds 1..9)
    const forge = this.state.forge;
    const nextRound = Math.min(MAX_ROUNDS, this.state.round + 1);
    const nextTargetFmt = formatScore(ROUND_TARGETS[nextRound - 1]);

    const renderOfferCard = (item, idx, kind) => {
      const isMod = item.kind === 'module';
      const def = isMod ? MODULE_DEFS[item.id] : NODE_DEFS[item.id];
      const col = CATEGORY_COLORS[def.category];
      const isSelectedPlace =
        this.pendingPlaceOffer && this.pendingPlaceOffer.kind === kind && this.pendingPlaceOffer.index === idx;
      const disabled =
        (kind === 'blueprint' && forge.blueprintPicked) ||
        (kind === 'shop' && (item.bought || this.state.shards < item.cost)) ||
        (isMod && (this.state.modules.length >= MAX_MODULES || this.state.modules.includes(item.id)));

      const act = kind === 'blueprint' ? 'pick-blueprint' : 'buy-offer';
      const priceLabel = kind === 'blueprint' ? '무료' : item.bought ? '구매됨' : `◆ ${item.cost}`;

      return `
        <button type="button" class="offer-card ${isSelectedPlace ? 'is-pending' : ''}" data-action="${act}" data-index="${idx}" ${disabled ? 'disabled' : ''}>
          <div class="offer-top">
            <span class="offer-icon" style="color:${col.main}">${renderEffectIcon(item.id, 18)}</span>
            <span class="offer-name">${def.name}</span>
            <span class="offer-price">${priceLabel}</span>
          </div>
          <div class="offer-desc">${def.desc}</div>
          ${isSelectedPlace ? '<div class="offer-hint">보드 칸 클릭 배치 (다시 클릭 시 자동 배치)</div>' : ''}
        </button>`;
    };

    this.els.forgePanel.innerHTML = `
      <div class="forge-header">
        <div>
          <span class="forge-tag">ROUND ${this.state.round} CLEARED</span>
          <h3>에테르 공방 · 회로 확장 (보유 샤드 ◆${this.state.shards})</h3>
        </div>
        <div class="forge-head-actions">
          ${this.pendingPlaceOffer ? '<button class="mini-btn" data-action="cancel-place">배치 취소</button>' : ''}
          <button class="util-btn" data-action="reroll-forge" ${this.state.shards < forge.rerollCost ? 'disabled' : ''}>↻ 상점 갱신 (◆${forge.rerollCost})</button>
          <button class="primary-btn" data-action="next-round">라운드 ${nextRound} 시작 (목표 ${nextTargetFmt.text}) →</button>
        </div>
      </div>

      <div class="forge-body">
        <div class="forge-group">
          <div class="forge-subhead">1. 무료 설계도 1종 선택 ${forge.blueprintPicked ? '<em>(선택 완료)</em>' : ''}</div>
          <div class="offers-grid">
            ${forge.blueprints.map((b, i) => renderOfferCard(b, i, 'blueprint')).join('')}
          </div>
        </div>
        <div class="forge-group">
          <div class="forge-subhead">2. 에테르 상점 (노드 구매 · 보드 클릭 시 위치 교체/강화)</div>
          <div class="offers-grid offers-grid-4">
            ${forge.shopOffers.map((o, i) => renderOfferCard(o, i, 'shop')).join('')}
          </div>
        </div>
      </div>
    `;
  }
}

  // ==================== src/verify/runner.js ====================
// Automated Self-Verification Suite (?verify=1).
// Runs 1,000 random games across all 4 playback speeds, live DOM readout checks,
// mid-playback speed switches, queued input invariance, rewind non-mutation,
// causal DAG ordering/parallelism validation, and Demo/Scale specs.
// Renders results table on screen and populates window.__verify.







function nextFrame() {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

function readDomNumbers(appRoot) {
  const scoreEl = appRoot.querySelector('[data-score-display]');
  const targetEl = appRoot.querySelector('[data-target-display]');
  const roundEl = appRoot.querySelector('[data-round-display]');
  const turnsEl = appRoot.querySelector('[data-turns-display]');
  const shardsEl = appRoot.querySelector('[data-shards-display]');
  return {
    scoreText: scoreEl ? (scoreEl.dataset.plainText || scoreEl.textContent.trim()) : '',
    scoreCanonical: scoreEl ? scoreEl.dataset.canonical : '',
    targetCanonical: targetEl ? targetEl.dataset.canonical : '',
    round: roundEl ? Number(roundEl.textContent.trim()) : -1,
    turns: turnsEl ? Number(turnsEl.textContent.trim()) : -1,
    shards: shardsEl ? Number(shardsEl.textContent.trim()) : -1,
  };
}

function domMatchesEngineState(dom, state) {
  const expectedScoreFmt = formatScore(state.roundScore);
  const expectedTargetFmt = formatScore(state.targetScore);
  return (
    dom.scoreText === expectedScoreFmt.text &&
    dom.scoreCanonical === expectedScoreFmt.canonical &&
    dom.targetCanonical === expectedTargetFmt.canonical &&
    dom.round === state.round &&
    dom.turns === state.turnsLeft &&
    dom.shards === state.shards
  );
}

function runPlayerToEnd(player, dtMs = 16.6667) {
  let guard = 0;
  while (player.isPlaying && guard < 20000) {
    player.tick(dtMs);
    guard += 1;
  }
  return guard;
}

async function runVerifyMode(rootEl) {
  window.__verify = { done: false, checks: [] };

  rootEl.innerHTML = `
    <div class="verify-page">
      <header class="verify-header">
        <div>
          <span class="mode-pill is-demo">VERIFY MODE</span>
          <h1>AETHER CIRCUIT · 무결성 자동 검증 (?verify=1)</h1>
          <p class="verify-sub">무작위 1,000판 × 4배속 상태 동일성, 연출 종료 후 DOM 숫자 일치, 중도 배속 전환, 예약 입력, 되감기, DAG 인과/병렬성 검증</p>
        </div>
        <div class="verify-actions">
          <a class="util-btn" href="./index.html">일반 모드</a>
          <a class="util-btn util-demo" href="./index.html?demo=1">데모 모드 (?demo=1)</a>
        </div>
      </header>

      <div class="verify-progress-box">
        <div class="verify-status-row">
          <strong data-v-status>검증 준비 중...</strong>
          <span data-v-elapsed>0ms</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" data-v-bar style="width: 0%"></div>
        </div>
      </div>

      <div class="verify-table-wrap">
        <table class="verify-table">
          <thead>
            <tr>
              <th>검증 항목 (Check)</th>
              <th>결과</th>
              <th>측정값 (Measured)</th>
              <th>기대 기준 (Expected)</th>
            </tr>
          </thead>
          <tbody data-v-tbody>
            <tr><td colspan="4" class="v-loading">실행 중...</td></tr>
          </tbody>
        </table>
      </div>

      <details class="verify-stage-details">
        <summary>실제 DOM 검증 마운트 영역 보기 (DOM 숫자 일치 검사에 사용됨)</summary>
        <div class="verify-mount" data-v-mount></div>
      </details>
    </div>
  `;

  const statusEl = rootEl.querySelector('[data-v-status]');
  const elapsedEl = rootEl.querySelector('[data-v-elapsed]');
  const barEl = rootEl.querySelector('[data-v-bar]');
  const tbodyEl = rootEl.querySelector('[data-v-tbody]');
  const mountEl = rootEl.querySelector('[data-v-mount]');

  const tStart = performance.now();
  const app = new AetherApp(mountEl, { mode: 'run', headless: true });
  const checks = [];

  const updateProgress = (pct, msg) => {
    barEl.style.width = `${Math.min(100, pct)}%`;
    statusEl.textContent = msg;
    elapsedEl.textContent = `${Math.round(performance.now() - tStart)}ms`;
  };

  // ============================================================================
  // CHECK 1 & 2 & 6: 1,000 random games × 4 speeds + Post-playback DOM + DAG check
  // ============================================================================
  const TOTAL_GAMES = 1000;
  const SPEEDS = ['1x', '2x', '4x', 'instant'];
  let speedMatches = 0;
  let domMatches = 0;
  let dagValidGames = 0;
  let totalDagEdges = 0;
  let totalCausalViolations = 0;
  let totalParallelWaves = 0;
  let maxObservedConcurrency = 0;
  let totalEngineSolveMs = 0;
  let totalEventsSimulated = 0;

  const CHUNK = 50;
  for (let start = 1; start <= TOTAL_GAMES; start += CHUNK) {
    const end = Math.min(TOTAL_GAMES, start + CHUNK - 1);
    updateProgress(
      (start / TOTAL_GAMES) * 58,
      `1,000판 × 4배속 재생 및 DOM/DAG 검증 중... (${start}~${end} / ${TOTAL_GAMES})`
    );
    await nextFrame();

    for (let seed = start; seed <= end; seed++) {
      const state0 = createRandomState(seed);
      const validCells = getValidIgnitionCells(state0);
      const pickCell = validCells[seed % validCells.length];

      const e0 = performance.now();
      const res = resolveIgnition(state0, pickCell);
      totalEngineSolveMs += performance.now() - e0;
      totalEventsSimulated += res.events.length;

      const expectedScoreKey = bnCanonicalKey(res.nextState.roundScore);
      const expectedTargetKey = bnCanonicalKey(res.nextState.targetScore);
      const expectedPhase = res.nextState.phase;
      const expectedTurns = res.nextState.turnsLeft;
      const expectedShards = res.nextState.shards;

      const record = createChainRecord(res, 0);

      // Check 6 (DAG causal ordering & parallelism)
      const dag = validateDagSchedule(res.events, record.schedule);
      totalDagEdges += dag.edgeCount;
      totalCausalViolations += dag.causalViolations;
      totalParallelWaves += dag.parallelWaves;
      if (dag.maxConcurrency > maxObservedConcurrency) {
        maxObservedConcurrency = dag.maxConcurrency;
      }
      if (dag.ok) dagValidGames += 1;

      // Check 1 (All 4 speeds produce identical final state through real ChainPlayer!)
      let all4Match = true;
      for (let s = 0; s < SPEEDS.length; s++) {
        const p = new ChainPlayer();
        p.setSpeed(SPEEDS[s]);
        p.start(record, { isReplay: false });
        runPlayerToEnd(p);

        const d = p.display;
        if (
          bnCanonicalKey(d.roundScore) !== expectedScoreKey ||
          bnCanonicalKey(d.targetScore) !== expectedTargetKey ||
          d.phase !== expectedPhase ||
          d.turnsLeft !== expectedTurns ||
          d.shards !== expectedShards
        ) {
          all4Match = false;
        }
      }
      if (all4Match) speedMatches += 1;

      // Check 2 (Actual rendered DOM matches engine state after playback ends!)
      app.state = cloneState(state0);
      app.lastRecord = null;
      app.setSpeed(SPEEDS[seed % SPEEDS.length]);
      app.triggerIgnition(pickCell);
      runPlayerToEnd(app.player);
      const domVals = readDomNumbers(mountEl);
      if (domMatchesEngineState(domVals, res.nextState)) {
        domMatches += 1;
      }
    }
  }

  checks.push({
    name: 'random_1000_four_speeds_state_equality',
    pass: speedMatches === TOTAL_GAMES,
    measured: `${speedMatches}/${TOTAL_GAMES} games identical across 1x/2x/4x/instant (${TOTAL_GAMES * 4} runs, avg engine ${(totalEngineSolveMs / TOTAL_GAMES).toFixed(3)}ms)`,
    expected: `${TOTAL_GAMES}/${TOTAL_GAMES} identical (0 mismatches)`,
  });

  checks.push({
    name: 'post_playback_dom_matches_engine',
    pass: domMatches === TOTAL_GAMES,
    measured: `${domMatches}/${TOTAL_GAMES} games exact DOM score/target/round/turns/shards match`,
    expected: `${TOTAL_GAMES}/${TOTAL_GAMES} exact DOM matches`,
  });

  // ============================================================================
  // CHECK 3: Mid-playback speed switching invariance (120 random games)
  // ============================================================================
  updateProgress(68, '연출 도중 배속 전환 무결성 검증 중 (120판)...');
  await nextFrame();

  const SWITCH_GAMES = 120;
  let switchPassCount = 0;
  const switchPlans = [
    ['1x', 0.25, '4x', 0.65, '2x'],
    ['2x', 0.4, 'instant', null, null],
    ['4x', 0.3, '1x', 0.7, '4x'],
    ['1x', 0.5, '2x', 0.85, 'instant'],
  ];

  for (let i = 0; i < SWITCH_GAMES; i++) {
    const seed = 5000 + i;
    const state0 = createRandomState(seed);
    const validCells = getValidIgnitionCells(state0);
    const pickCell = validCells[i % validCells.length];
    const directRes = resolveIgnition(state0, pickCell);
    const expectedHash = stateCanonicalHash(directRes.nextState);

    const plan = switchPlans[i % switchPlans.length];
    app.state = cloneState(state0);
    app.lastRecord = null;
    app.setSpeed(plan[0]);
    app.triggerIgnition(pickCell);

    let switched1 = false;
    let switched2 = false;
    let guard = 0;
    while (app.player.isPlaying && guard < 20000) {
      app.player.tick(16.6667);
      guard += 1;
      const prog = app.player.getSnapshot().progress;
      if (!switched1 && plan[1] !== null && prog >= plan[1]) {
        switched1 = true;
        app.setSpeed(plan[2]);
      } else if (!switched2 && plan[3] !== null && prog >= plan[3]) {
        switched2 = true;
        app.setSpeed(plan[4]);
      }
    }

    const domOk = domMatchesEngineState(readDomNumbers(mountEl), directRes.nextState);
    if (stateCanonicalHash(app.state) === expectedHash && domOk) {
      switchPassCount += 1;
    }
  }

  checks.push({
    name: 'mid_playback_speed_switch_invariance',
    pass: switchPassCount === SWITCH_GAMES,
    measured: `${switchPassCount}/${SWITCH_GAMES} games exact state & DOM match after mid-chain speed switches`,
    expected: `${SWITCH_GAMES}/${SWITCH_GAMES} exact matches`,
  });

  // ============================================================================
  // CHECK 4: Queued input during active playback invariance (120 random games)
  // ============================================================================
  updateProgress(80, '연출 중 예약 입력(Queue) 무결성 검증 중 (120판)...');
  await nextFrame();

  const QUEUE_GAMES = 120;
  let queuePassCount = 0;
  let queueTested = 0;
  let qSeed = 8000;

  while (queueTested < QUEUE_GAMES && qSeed < 12000) {
    qSeed += 1;
    const state0 = createRandomState(qSeed);
    const validCells = getValidIgnitionCells(state0);
    if (validCells.length < 2) continue;

    // Pick a move1 that keeps phase === 'play' && turnsLeft >= 1 so move2 genuinely executes
    let cell1 = -1;
    let res1 = null;
    for (let k = 0; k < Math.min(4, validCells.length); k++) {
      const c = validCells[(qSeed + k) % validCells.length];
      const r = resolveIgnition(state0, c);
      if (r.valid && r.nextState.phase === 'play' && r.nextState.turnsLeft >= 1) {
        cell1 = c;
        res1 = r;
        break;
      }
    }
    if (cell1 < 0) continue;

    const cellsAfter1 = getValidIgnitionCells(res1.nextState);
    const cell2 = cellsAfter1[(qSeed + 1) % cellsAfter1.length];
    const directRes2 = resolveIgnition(res1.nextState, cell2);
    const expectedHash = stateCanonicalHash(directRes2.nextState);

    queueTested += 1;
    app.state = cloneState(state0);
    app.lastRecord = null;
    app.setSpeed(queueTested % 2 === 0 ? '2x' : '1x');
    app.triggerIgnition(cell1);

    let queued = false;
    let midSwitched = false;
    let guard = 0;
    while (app.player.isPlaying && guard < 30000) {
      app.player.tick(16.6667);
      guard += 1;
      const prog = app.player.getSnapshot().progress;
      if (!queued && prog >= 0.3) {
        queued = true;
        app.player.queueMove(cell2);
      }
      if (queued && !midSwitched && queueTested % 3 === 0 && prog >= 0.65) {
        midSwitched = true;
        app.setSpeed('4x');
      }
    }

    const domOk = domMatchesEngineState(readDomNumbers(mountEl), directRes2.nextState);
    if (stateCanonicalHash(app.state) === expectedHash && domOk) {
      queuePassCount += 1;
    }
  }

  checks.push({
    name: 'queued_input_during_playback_invariance',
    pass: queueTested === QUEUE_GAMES && queuePassCount === QUEUE_GAMES,
    measured: `${queuePassCount}/${queueTested} two-move queued sequences matched direct engine & DOM`,
    expected: `${QUEUE_GAMES}/${QUEUE_GAMES} exact matches`,
  });

  // ============================================================================
  // CHECK 5: Rewind & Replay non-mutation invariance (60 chains)
  // ============================================================================
  updateProgress(90, '직전 연쇄 되감기/다시 보기 비변이 검증 중 (60판)...');
  await nextFrame();

  const REWIND_GAMES = 60;
  let rewindPassCount = 0;
  for (let i = 0; i < REWIND_GAMES; i++) {
    const state0 = createRandomState(14000 + i);
    const cells = getValidIgnitionCells(state0);
    const cell = cells[i % cells.length];
    const directRes = resolveIgnition(state0, cell);
    const beforeHash = stateCanonicalHash(directRes.nextState);

    app.state = cloneState(state0);
    app.setSpeed('instant');
    app.triggerIgnition(cell);

    // Start rewind replay at 2x
    app.setSpeed('2x');
    app.startRewindReplay();
    if (i % 3 === 0) {
      // Full replay to completion
      runPlayerToEnd(app.player);
    } else if (i % 3 === 1) {
      // Partial replay then early abort
      for (let t = 0; t < 20 && app.player.isPlaying; t++) app.player.tick(16.6667);
      app.player.stopReplayAndRestore();
    } else {
      // Wave scrubber inspection + restore
      const midW = Math.floor(app.lastRecord.schedule.waveCount / 2);
      app.inspectWave(midW);
      app.player.stopReplayAndRestore();
    }

    const domOk = domMatchesEngineState(readDomNumbers(mountEl), directRes.nextState);
    if (stateCanonicalHash(app.state) === beforeHash && domOk) {
      rewindPassCount += 1;
    }
  }

  checks.push({
    name: 'rewind_replay_non_mutation',
    pass: rewindPassCount === REWIND_GAMES,
    measured: `${rewindPassCount}/${REWIND_GAMES} replays (full/abort/scrub) preserved exact state & DOM`,
    expected: `${REWIND_GAMES}/${REWIND_GAMES} zero-mutation matches`,
  });

  // ============================================================================
  // CHECK 6 (summary), CHECK 7 (Demo 60+ & 1e30), CHECK 8 (Game spec)
  // ============================================================================
  updateProgress(96, '데모 모드(60+연쇄, 1e30) 및 게임 스펙 검증 중...');
  await nextFrame();

  const demoState = createDemoState();
  const td0 = performance.now();
  const demoRes = resolveIgnition(demoState, demoState.demoTriggerCell);
  const demoSolveMs = performance.now() - td0;
  const demoRec = createChainRecord(demoRes, demoSolveMs);
  const demoDag = validateDagSchedule(demoRes.events, demoRec.schedule);

  checks.push({
    name: 'causal_dag_ordering_and_parallelism',
    pass:
      dagValidGames === TOTAL_GAMES &&
      totalCausalViolations === 0 &&
      demoDag.ok &&
      totalParallelWaves > 0 &&
      demoDag.parallelWaves >= 10 &&
      demoDag.maxConcurrency >= 4,
    measured: `0 violations across ${totalDagEdges + demoDag.edgeCount} causal edges; ${totalParallelWaves} parallel waves in 1000 runs; demo=${demoDag.parallelWaves} parallel waves (max ×${demoDag.maxConcurrency})`,
    expected: `0 causal violations & automatic parallel waves derived from event.deps`,
  });

  const demoMeets1e30 = bnGte(demoRes.summary.turnYield, bnFromExp(1, 30));
  const demoFmt = formatScore(demoRes.summary.turnYield);
  checks.push({
    name: 'demo_60plus_chain_and_1e30_scale',
    pass:
      demoRes.events.length >= 60 &&
      demoRes.summary.distinctEffectCount >= 20 &&
      demoMeets1e30 &&
      demoSolveMs < 50,
    measured: `${demoRes.events.length} chain steps, ${demoRes.summary.distinctEffectCount} distinct effects, score ${demoFmt.text}, engine ${demoSolveMs.toFixed(2)}ms, 1x tempo ${(demoRec.schedule.totalDurationMs / 1000).toFixed(2)}s`,
    expected: `>=60 steps, >=20 effects active, >=1e30 score, engine <50ms`,
  });

  const r1State = createInitialState();
  const r1Res = resolveIgnition(r1State, 6);
  const r1ScoreNum = Math.round(bnToNumber(r1Res.summary.turnYield));
  const r1Is3Digits = r1ScoreNum >= 100 && r1ScoreNum <= 999;
  const r10TargetIs1e30 = bnCanonicalKey(ROUND_TARGETS[MAX_ROUNDS - 1]) === bnCanonicalKey(bnFromExp(1, 30));

  // Verify number formatting tier transitions across magnitudes 10^2 .. 10^30
  const tierSamples = [420, 14800, 3.5e7, 4.2e13, 8.1e20, bnFromExp(2.5, 30)].map((v) => formatScore(v).tier);
  const all6TiersDistinct = new Set(tierSamples).size === 6;

  checks.push({
    name: 'game_spec_effects_rounds_and_number_tiers',
    pass: ALL_EFFECT_COUNT >= 20 && MAX_ROUNDS === 10 && r1Is3Digits && r10TargetIs1e30 && all6TiersDistinct,
    measured: `${ALL_EFFECT_COUNT} effects, ${MAX_ROUNDS} rounds, R1 score=${r1ScoreNum} (3-digit), R10 target=1e30, 6 display tiers [${tierSamples.join(',')}]`,
    expected: `>=20 effects, 10 rounds, R1 3-digit score, R10 1e30 target, progressive display tiers`,
  });

  // Finalize UI & window.__verify
  const totalMs = Math.round(performance.now() - tStart);
  const allPassed = checks.every((c) => c.pass);
  updateProgress(
    100,
    allPassed
      ? `전체 ${checks.length}개 항목 통과! (총 ${totalEventsSimulated.toLocaleString()}건 사건 검증 · ${totalMs}ms)`
      : `일부 항목 실패 (${checks.filter((c) => c.pass).length}/${checks.length} 통과)`
  );

  tbodyEl.innerHTML = checks
    .map(
      (c) => `
      <tr class="${c.pass ? 'v-pass' : 'v-fail'}">
        <td class="v-name"><code>${c.name}</code></td>
        <td class="v-badge"><span>${c.pass ? 'PASS' : 'FAIL'}</span></td>
        <td class="v-val">${c.measured}</td>
        <td class="v-exp">${c.expected}</td>
      </tr>`
    )
    .join('');

  window.__verify = {
    done: true,
    allPassed,
    elapsedMs: totalMs,
    checks,
  };
}

  // ==================== src/main.js ====================
// Entry point for AETHER CIRCUIT.
// Inspects URL search params (?demo=1, ?verify=1) and boots the corresponding mode.


function boot() {
  const root = document.getElementById('app');
  if (!root) return;

  const params = new URLSearchParams(window.location.search);
  const isVerify = params.get('verify') === '1';
  const isDemo = params.get('demo') === '1';

  if (isVerify) {
    runVerifyMode(root);
    return;
  }

  const app = new AetherApp(root, { mode: isDemo ? 'demo' : 'run' });
  window.__aetherApp = app;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}

})();
