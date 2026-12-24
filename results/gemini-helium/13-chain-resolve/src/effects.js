// 24 distinct interlocking module effects across 4 families.
// Pure catalog: zero DOM, timers, or random globals.

import { bnFrom } from './bignum.js';

export const BOARD_COLS = 4;
export const BOARD_ROWS = 4;
export const BOARD_SIZE = BOARD_COLS * BOARD_ROWS;

export const MAX_ROUNDS = 10;
export const PULSES_PER_ROUND = 3;
export const BASE_NODE_CAP = 3;
export const HARD_NODE_CAP = 7;
export const HARD_CHAIN_STEPS = 96;

export const FAMILIES = {
  ignis: {
    id: 'ignis',
    name: '점화',
    en: 'IGNIS',
    color: '#ff7d47',
    glow: 'rgba(255, 125, 71, 0.45)',
    soft: 'rgba(255, 125, 71, 0.14)',
    role: '풀 생성 · 열기 확산',
  },
  volt: {
    id: 'volt',
    name: '증폭',
    en: 'VOLT',
    color: '#2dd4cf',
    glow: 'rgba(45, 212, 207, 0.45)',
    soft: 'rgba(45, 212, 207, 0.14)',
    role: '배율 증폭 · 분기 전파',
  },
  echo: {
    id: 'echo',
    name: '공명',
    en: 'ECHO',
    color: '#b88aff',
    glow: 'rgba(184, 138, 255, 0.45)',
    soft: 'rgba(184, 138, 255, 0.14)',
    role: '재발화 · 거울 · 잔향',
  },
  prism: {
    id: 'prism',
    name: '결정',
    en: 'PRISM',
    color: '#34e39e',
    glow: 'rgba(52, 227, 158, 0.45)',
    soft: 'rgba(52, 227, 158, 0.14)',
    role: '지수 상승 · 초월 스케일',
  },
};

export const FAMILY_KEYS = Object.keys(FAMILIES);

// 10 rounds scaling from 3-digit opening score (600) to 1e30 climax target.
export const ROUND_TARGETS = [
  bnFrom(600),
  bnFrom(2000),
  bnFrom(1.2e4),
  bnFrom(1.2e5),
  bnFrom(4.0e6),
  bnFrom(4.0e8),
  bnFrom(6.0e11),
  bnFrom(1.2e16),
  bnFrom(4.0e21),
  bnFrom({ m: 1, e: 30 }),
];

// 24 distinct effects (6 per family)
export const EFFECTS = [
  // ── IGNIS (6) ──
  {
    id: 'ignis_spark',
    family: 'ignis',
    name: '불씨',
    tier: 1,
    cost: 4,
    baseCap: 3,
    ports: ['E', 'S'],
    shortRule: '+풀 · 동/남 전파',
    desc: '풀에 20+열기×10(Mk/열기 배수)을 더하고 오른쪽·아래 이웃에 신호를 동시에 보냅니다.',
  },
  {
    id: 'ignis_furnace',
    family: 'ignis',
    name: '용광로',
    tier: 1,
    cost: 5,
    baseCap: 3,
    ports: ['W', 'E'],
    shortRule: '+열기 · 수평 전파',
    desc: '주변 십자 칸에 열기 +1을 입히고 풀을 더한 뒤 양옆으로 전파합니다.',
  },
  {
    id: 'ignis_flare',
    family: 'ignis',
    name: '플레어',
    tier: 2,
    cost: 7,
    baseCap: 3,
    ports: ['N', 'E', 'S', 'W'],
    shortRule: '+풀 · 4방향 동시',
    desc: '풀을 올리고 상·하·좌·우 모든 이웃에게 동시에 불꽃 신호를 쏩니다.',
  },
  {
    id: 'ignis_anvil',
    family: 'ignis',
    name: '모루',
    tier: 1,
    cost: 6,
    baseCap: 3,
    ports: ['NE', 'SW'],
    shortRule: '+풀 · 대각 가열',
    desc: '강한 풀을 쌓고 자신과 대각선 대상(↗, ↙)을 가열하며 동시에 발화합니다.',
  },
  {
    id: 'ignis_pyre',
    family: 'ignis',
    name: '화덕',
    tier: 2,
    cost: 8,
    baseCap: 4,
    ports: ['E', 'W'],
    shortRule: '열기 비례 풀 · 행 끝',
    desc: '보드 전체 열기 합에 비례해 풀을 크게 늘리고 같은 행 양끝으로 퍼집니다.',
  },
  {
    id: 'ignis_nova',
    family: 'ignis',
    name: '초신성',
    tier: 3,
    cost: 10,
    baseCap: 3,
    ports: ['*'],
    shortRule: '열기 폭식 · 상위3',
    desc: '열기가 높은 상위 3개 노드로 동시에 폭발하며 풀과 배율을 함께 높입니다.',
  },

  // ── VOLT (6) ──
  {
    id: 'volt_coil',
    family: 'volt',
    name: '코일',
    tier: 1,
    cost: 4,
    baseCap: 3,
    ports: ['E'],
    shortRule: '×배율 · 시계 전파',
    desc: '배율을 ×1.20(강화 시 +0.45) 올리고 시계 방향으로 가장 가까운 이웃에 전류를 넘깁니다.',
  },
  {
    id: 'volt_splitter',
    family: 'volt',
    name: '분배기',
    tier: 1,
    cost: 5,
    baseCap: 4,
    ports: ['W', 'E'],
    shortRule: '×배율 · 2갈래 분기',
    desc: '배율을 ×1.18(강화 시 +0.42) 올리고 좌·우(막히면 상·하) 두 갈래로 동시에 분기합니다.',
  },
  {
    id: 'volt_amp',
    family: 'volt',
    name: '증폭기',
    tier: 2,
    cost: 7,
    baseCap: 4,
    ports: ['S'],
    shortRule: '계열수 배율 · 순환',
    desc: '이번 연쇄에서 켜진 계열 수만큼 배율이 급등하며 아래 칸(순환)으로 보냅니다.',
  },
  {
    id: 'volt_capacitor',
    family: 'volt',
    name: '축전기',
    tier: 2,
    cost: 8,
    baseCap: 4,
    ports: ['NW', 'SE'],
    shortRule: '충전 후 ×2.4+ 방전',
    desc: '첫 발동에 충전하고 2회차부터 ×2.4(강화 시 +1.2) 배율로 대각선 2칸에 동시 방전합니다.',
  },
  {
    id: 'volt_dynamo',
    family: 'volt',
    name: '발전기',
    tier: 2,
    cost: 8,
    baseCap: 4,
    ports: ['*'],
    shortRule: '연쇄수 비례 배율',
    desc: '현재 연쇄 단계가 길수록 배율이 커지며 가장 덜 켜진 이웃을 찾아 발화합니다.',
  },
  {
    id: 'volt_overdrive',
    family: 'volt',
    name: '과부하',
    tier: 3,
    cost: 11,
    baseCap: 3,
    ports: ['ROW'],
    shortRule: '×2.8+ · 행 과전류',
    desc: '배율을 ×2.8(강화 시 +1.55) 올리고 같은 행의 모든 증폭/결정 노드를 동시에 깨웁니다.',
  },

  // ── ECHO (6) ──
  {
    id: 'echo_bell',
    family: 'echo',
    name: '공명종',
    tier: 1,
    cost: 5,
    baseCap: 4,
    ports: ['PARENT'],
    shortRule: '부모 재발화 · ×배율',
    desc: '신호를 보낸 부모 노드를 다시 울리고 풀(+14+)과 ×1.16(강화 시 +0.26) 배율을 보탭니다.',
  },
  {
    id: 'echo_mirror',
    family: 'echo',
    name: '거울',
    tier: 1,
    cost: 6,
    baseCap: 4,
    ports: ['SYM', 'HMIR'],
    shortRule: '점대칭·수평 동시복제',
    desc: '맞은편 점대칭 칸과 수평 대칭 칸으로 동시에 신호를 반사하고 ×1.28(강화 시 +0.34) 증폭합니다.',
  },
  {
    id: 'echo_pendulum',
    family: 'echo',
    name: '진자',
    tier: 2,
    cost: 7,
    baseCap: 4,
    ports: ['N', 'S'],
    shortRule: '잔향 누적 · 열 전파',
    desc: '잔향 스택을 +1 쌓아 스택 비례 배율을 올리고 위·아래 칸을 동시에 울립니다.',
  },
  {
    id: 'echo_twin',
    family: 'echo',
    name: '쌍둥이',
    tier: 2,
    cost: 7,
    baseCap: 4,
    ports: ['*'],
    shortRule: '공명/점화 2곳 복제',
    desc: '가장 가까운 공명·점화 노드 2곳을 동시에 호출하고 배율을 ×1.36(강화 시 +0.36) 올립니다.',
  },
  {
    id: 'echo_chorus',
    family: 'echo',
    name: '합창',
    tier: 2,
    cost: 8,
    baseCap: 4,
    ports: ['*'],
    shortRule: '방문 노드수 비례 배율',
    desc: '이번 연쇄에서 켜진 고유 노드 수에 비례해 배율을 높이고 미방문 노드를 깨웁니다.',
  },
  {
    id: 'echo_timewell',
    family: 'echo',
    name: '시계우물',
    tier: 3,
    cost: 10,
    baseCap: 3,
    ports: ['N', 'E', 'S', 'W'],
    shortRule: '인접 발동상한 +1',
    desc: '십자 이웃의 이번 연쇄 발동 상한을 +1 늘리고 남은 칸을 모두 동시에 재호출합니다.',
  },

  // ── PRISM (6) ──
  {
    id: 'prism_lens',
    family: 'prism',
    name: '프리즘',
    tier: 2,
    cost: 7,
    baseCap: 3,
    ports: ['ROW'],
    shortRule: '+지수 · 행 전체 굴절',
    desc: '공명 지수 ^EXP를 +0.018(강화 시 +0.012) 올리고 같은 행 전체로 빔을 동시에 굴절합니다.',
  },
  {
    id: 'prism_lattice',
    family: 'prism',
    name: '격자',
    tier: 2,
    cost: 8,
    baseCap: 4,
    ports: ['COL'],
    shortRule: '배율 자릿수 변환 · 열',
    desc: '현재 배율의 자릿수(log10)를 증폭과 +지수(^0.014+)로 전환해 열 양끝을 울립니다.',
  },
  {
    id: 'prism_reactor',
    family: 'prism',
    name: '결정로',
    tier: 2,
    cost: 9,
    baseCap: 3,
    ports: ['*'],
    shortRule: '풀 ×2.2+ 직접 증폭',
    desc: '배율과 별개로 풀 자체를 ×2.2(강화 시 +0.9) 배수화하고 가장 등급이 높은 이웃을 깨웁니다.',
  },
  {
    id: 'prism_crown',
    family: 'prism',
    name: '왕관',
    tier: 3,
    cost: 11,
    baseCap: 3,
    ports: ['NE', 'NW'],
    shortRule: '+지수 · 대각 발사',
    desc: '결정 수에 비례해 배율을 크게 곱하고 지수를 +0.028(강화 시 +0.018) 올려 2개 모서리로 발사합니다.',
  },
  {
    id: 'prism_seed',
    family: 'prism',
    name: '씨앗',
    tier: 1,
    cost: 6,
    baseCap: 4,
    ports: ['*'],
    shortRule: '영구 성장 · 증폭 호출',
    desc: '발동할 때마다 자체 성숙도가 영구 상승하며 무작위 결정/증폭 노드를 깨웁니다.',
  },
  {
    id: 'prism_singularity',
    family: 'prism',
    name: '특이점',
    tier: 3,
    cost: 12,
    baseCap: 4,
    ports: ['NW', 'NE', 'SW', 'SE'],
    shortRule: '고연쇄 폭발 +지수',
    desc: '6단계 이후 지수 +0.042(강화 시 +0.025)와 대규모 배율 폭발을 일으키며 4대각으로 파동을 보냅니다.',
  },
];

export const EFFECT_MAP = Object.fromEntries(EFFECTS.map((e) => [e.id, e]));

export function getEffect(id) {
  return EFFECT_MAP[id];
}

export function getRoundTarget(round) {
  const idx = Math.max(0, Math.min(ROUND_TARGETS.length - 1, round - 1));
  return ROUND_TARGETS[idx];
}

export function cellCoords(idx) {
  return { r: Math.floor(idx / BOARD_COLS), c: idx % BOARD_COLS };
}

export function cellIndex(r, c) {
  if (r < 0 || r >= BOARD_ROWS || c < 0 || c >= BOARD_COLS) return -1;
  return r * BOARD_COLS + c;
}

export function makeNode(effectId, level = 1, growth = 0) {
  return {
    effectId,
    level,
    growth,
  };
}

// Curated starter board: 4 crisp modules so Round 1 genuinely opens with
// 3-digit bursts (~280–780), then balloons toward 1e30 as you draft & fuse!
export function createStarterBoard() {
  const board = new Array(BOARD_SIZE).fill(null);
  board[5] = makeNode('ignis_spark', 1);
  board[6] = makeNode('ignis_furnace', 1);
  board[9] = makeNode('volt_coil', 1);
  board[10] = makeNode('echo_bell', 1);
  return board;
}

// Curated ?demo=1 showcase board: 1 click creates 65+ organic causal steps,
// layered waves (13–16 waves) with strong parallelism, breath-hold, and >= 1e30 detonation!
export function createDemoBoard() {
  const board = new Array(BOARD_SIZE).fill(null);
  board[0] = makeNode('echo_timewell', 4);
  board[1] = makeNode('ignis_spark', 3);
  board[2] = makeNode('prism_lens', 3);
  board[3] = makeNode('echo_mirror', 3);

  board[4] = makeNode('ignis_furnace', 3);
  board[5] = makeNode('volt_coil', 4);
  board[6] = makeNode('echo_pendulum', 4);
  board[7] = makeNode('prism_singularity', 4);

  board[8] = makeNode('ignis_pyre', 3);
  board[9] = makeNode('volt_splitter', 3);
  board[10] = makeNode('echo_twin', 3);
  board[11] = makeNode('prism_crown', 3);

  board[12] = makeNode('ignis_nova', 3);
  board[13] = makeNode('volt_dynamo', 3);
  board[14] = makeNode('prism_reactor', 3);
  board[15] = makeNode('prism_lattice', 3);
  return board;
}

export const DEMO_TRIGGER_CELL = 13; // volt_dynamo -> climbs smoothly into 66–75 steps & ~12s!
