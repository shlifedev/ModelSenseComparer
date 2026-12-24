// Pure catalog of 26 interlocking effects (18 Conduit Nodes + 8 Global Overclock Modules)
// plus the 10-round target score progression (3 digits -> 1e30).

import { bnFromExp } from './bignum.js';

export const GRID_SIZE = 5;
export const CELL_COUNT = GRID_SIZE * GRID_SIZE;
export const MAX_ROUNDS = 10;
export const TURNS_PER_ROUND = 3;
export const MAX_MODULES = 6;
export const MAX_NODE_LEVEL = 5;

// Cardinal directions: 0=North, 1=East, 2=South, 3=West
export const DIRS = [
  { id: 0, dr: -1, dc: 0, name: 'N', arrow: '↑' },
  { id: 1, dr: 0, dc: 1, name: 'E', arrow: '→' },
  { id: 2, dr: 1, dc: 0, name: 'S', arrow: '↓' },
  { id: 3, dr: 0, dc: -1, name: 'W', arrow: '←' },
];

export const DIAG_DIRS = [
  { dr: -1, dc: -1 },
  { dr: -1, dc: 1 },
  { dr: 1, dc: 1 },
  { dr: 1, dc: -1 },
];

// 10-round target scores: Round 1 = 350 (3 digits) ... Round 10 = 1.00e30
export const ROUND_TARGETS = [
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
export const NODE_DEFS = {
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
export const MODULE_DEFS = {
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

export const ALL_NODE_IDS = Object.keys(NODE_DEFS);
export const ALL_MODULE_IDS = Object.keys(MODULE_DEFS);
export const ALL_EFFECT_COUNT = ALL_NODE_IDS.length + ALL_MODULE_IDS.length; // 26 effects!

export function getEffectDef(id) {
  return NODE_DEFS[id] || MODULE_DEFS[id] || null;
}

export function cellToRC(idx) {
  return { r: Math.floor(idx / GRID_SIZE), c: idx % GRID_SIZE };
}

export function rcToCell(r, c) {
  if (r < 0 || r >= GRID_SIZE || c < 0 || c >= GRID_SIZE) return -1;
  return r * GRID_SIZE + c;
}

export function stepInDir(cellIdx, dirId, wrap = false) {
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

export function manhattan(a, b) {
  const pa = cellToRC(a);
  const pb = cellToRC(b);
  return Math.abs(pa.r - pb.r) + Math.abs(pa.c - pb.c);
}
