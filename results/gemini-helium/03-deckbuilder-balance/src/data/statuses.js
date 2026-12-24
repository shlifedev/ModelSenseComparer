// Canonical status registry. Engine reads metadata & order strictly from here.

export const STATUS_DEFS = [
  {
    id: 'strength',
    name: '힘',
    kind: 'buff',
    allowNegative: true,
    icon: 'sword',
    color: '#ee7a48',
    decay: 'none',
    desc: (v) => `공격 피해가 ${v >= 0 ? `+${v}` : v} 증가/감소합니다.`,
  },
  {
    id: 'dexterity',
    name: '민첩',
    kind: 'buff',
    allowNegative: true,
    icon: 'feather',
    color: '#52d1a0',
    decay: 'none',
    desc: (v) => `카드로 얻는 방어도가 ${v >= 0 ? `+${v}` : v} 변화합니다.`,
  },
  {
    id: 'overtone',
    name: '배음',
    kind: 'buff',
    icon: 'spark',
    color: '#f2c15b',
    decay: 'consumeOnAttack',
    desc: (v) => `다음 공격 카드의 피해가 +${v} 증가하고 소모됩니다.`,
  },
  {
    id: 'vulnerable',
    name: '취약',
    kind: 'debuff',
    icon: 'crack',
    color: '#f06363',
    decay: 'roundEnd',
    desc: (v) => `받는 공격 피해가 ×1.5로 증가합니다. (${v}턴 남음)`,
  },
  {
    id: 'weak',
    name: '약화',
    kind: 'debuff',
    icon: 'down',
    color: '#a389d4',
    decay: 'roundEnd',
    desc: (v) => `주는 공격 피해가 ×0.75로 감소합니다. (${v}턴 남음)`,
  },
  {
    id: 'frail',
    name: '손상',
    kind: 'debuff',
    icon: 'brokenShield',
    color: '#d98a5f',
    decay: 'roundEnd',
    desc: (v) => `카드로 얻는 방어도가 ×0.75로 감소합니다. (${v}턴 남음)`,
  },
  {
    id: 'echo',
    name: '잔향',
    kind: 'debuff',
    icon: 'wave',
    color: '#4ab6d6',
    decay: 'echoTick',
    desc: (v) => `턴 종료 시 ${v}의 피해를 입고 잔향이 1 감소합니다.`,
    triggers: [
      {
        event: 'onActorTurnEnd',
        effects: [
          { op: 'damage', target: 'owner', amountFromStatus: 'echo', isAttack: false, reason: '잔향' },
          { op: 'addStatus', target: 'owner', status: 'echo', amount: -1 },
        ],
      },
    ],
  },
  {
    id: 'thorns',
    name: '가시',
    kind: 'buff',
    icon: 'thorn',
    color: '#e59a5c',
    decay: 'none',
    desc: (v) => `공격에 피격될 때마다 공격자에게 ${v}의 피해를 돌려줍니다.`,
    triggers: [
      {
        event: 'onAttackHitTaken',
        effects: [
          { op: 'damage', target: 'source', amountFromStatus: 'thorns', isAttack: false, reason: '가시 반사' },
        ],
      },
    ],
  },
  {
    id: 'plated',
    name: '철갑',
    kind: 'buff',
    icon: 'plate',
    color: '#88b3d8',
    decay: 'none',
    desc: (v) => `내 턴 종료 시 방어도 +${v}를 얻습니다.`,
    triggers: [
      {
        event: 'onActorTurnEnd',
        effects: [
          { op: 'block', target: 'owner', amountFromStatus: 'plated', fromCard: false, reason: '철갑' },
        ],
      },
    ],
  },
  {
    id: 'harmonic',
    name: '화음 증폭',
    kind: 'buff',
    icon: 'chord',
    color: '#52d1a0',
    decay: 'none',
    desc: (v) => `화음(0 교차) 발동 시 방어도와 전체 피해가 각각 +${v} 증가합니다.`,
  },
  {
    id: 'shatterBoost',
    name: '파열 증폭',
    kind: 'buff',
    icon: 'burst',
    color: '#f2785c',
    decay: 'none',
    desc: (v) => `파열(±3 초과) 발동 시 적 전체 피해가 +${v} 증가합니다.`,
  },
  {
    id: 'shatterGuard',
    name: '방진',
    kind: 'buff',
    icon: 'cushion',
    color: '#6ec4c7',
    decay: 'consumeOnShatter',
    desc: (v) => `다음 ${v}회의 파열 반동 피해를 완전히 막습니다.`,
  },
  {
    id: 'ritual',
    name: '의식',
    kind: 'buff',
    icon: 'flame',
    color: '#ee7a48',
    decay: 'none',
    desc: (v) => `턴 종료 시 힘 +${v}를 얻습니다.`,
    triggers: [
      {
        event: 'onActorTurnEnd',
        effects: [
          { op: 'addStatus', target: 'owner', status: 'strength', amountFromStatus: 'ritual' },
        ],
      },
    ],
  },
  {
    id: 'shieldEcho',
    name: '방패 공명',
    kind: 'buff',
    icon: 'shieldPulse',
    color: '#6bd1e3',
    decay: 'none',
    desc: (v) => `방어도를 얻을 때마다 무작위 적에게 ${v}의 피해를 줍니다.`,
    triggers: [
      {
        event: 'onBlockGained',
        onlyWhenPlayer: true,
        effects: [
          { op: 'damage', target: 'randomEnemy', amountFromStatus: 'shieldEcho', isAttack: false, reason: '방패 공명' },
        ],
      },
    ],
  },
  {
    id: 'painGuard',
    name: '충격 흡수',
    kind: 'buff',
    icon: 'absorb',
    color: '#91c99a',
    decay: 'none',
    desc: (v) => `피해로 체력을 잃을 때마다 방어도 +${v}를 얻습니다.`,
    triggers: [
      {
        event: 'onHpLost',
        onlyWhenPlayer: true,
        effects: [
          { op: 'block', target: 'owner', amountFromStatus: 'painGuard', fromCard: false, reason: '충격 흡수' },
        ],
      },
    ],
  },
  {
    id: 'artifact',
    name: '내성',
    kind: 'buff',
    icon: 'ward',
    color: '#e8c77b',
    decay: 'consumeOnDebuff',
    desc: (v) => `다음 ${v}회의 해로운 효과를 무효화합니다.`,
  },
  {
    id: 'phaseLock',
    name: '위상 고정',
    kind: 'debuff',
    icon: 'lock',
    color: '#9da5b8',
    decay: 'roundEnd',
    desc: (v) => `진자의 위상이 고정되어 변하지 않습니다. (${v}턴 남음)`,
  },
  {
    id: 'blur',
    name: '잔상',
    kind: 'buff',
    icon: 'ghost',
    color: '#8aa4d6',
    decay: 'roundStart',
    desc: (v) => `다음 턴 시작 시 방어도가 사라지지 않습니다. (${v}턴 남음)`,
  },
  {
    id: 'drawNext',
    name: '예고 인출',
    kind: 'buff',
    icon: 'cards',
    color: '#d8b46a',
    decay: 'consumeOnTurnStart',
    desc: (v) => `다음 턴 시작 시 카드를 ${v}장 추가로 뽑습니다.`,
    triggers: [
      {
        event: 'onActorTurnStart',
        effects: [
          { op: 'draw', amountFromStatus: 'drawNext' },
          { op: 'clearStatus', target: 'owner', status: 'drawNext' },
        ],
      },
    ],
  },
  {
    id: 'energyNext',
    name: '축전',
    kind: 'buff',
    icon: 'bolt',
    color: '#f2cb5b',
    decay: 'consumeOnTurnStart',
    desc: (v) => `다음 턴 시작 시 에너지 +${v}를 얻습니다.`,
    triggers: [
      {
        event: 'onActorTurnStart',
        effects: [
          { op: 'gainEnergy', amountFromStatus: 'energyNext' },
          { op: 'clearStatus', target: 'owner', status: 'energyNext' },
        ],
      },
    ],
  },
  {
    id: 'shatterSurge',
    name: '과공명',
    kind: 'buff',
    icon: 'nova',
    color: '#f57e63',
    decay: 'none',
    desc: (v) => `파열(±3 초과) 발동 시 힘 +${v}, 카드 ${v}장 뽑기.`,
    triggers: [
      {
        event: 'onShatter',
        effects: [
          { op: 'addStatus', target: 'player', status: 'strength', amountFromStatus: 'shatterSurge' },
          { op: 'draw', amountFromStatus: 'shatterSurge' },
        ],
      },
    ],
  },
  {
    id: 'chordBattery',
    name: '태엽 공명',
    kind: 'buff',
    icon: 'gear',
    color: '#e8c77b',
    decay: 'none',
    desc: (v) => `화음 발동 시 턴당 1회 에너지 +${v} 및 방어도 +${v * 3} 획득.`,
    triggers: [
      {
        event: 'onChord',
        perTurnLimit: 1,
        effects: [
          { op: 'gainEnergy', amountFromStatus: 'chordBattery' },
          { op: 'block', target: 'player', amountFromStatus: 'chordBattery', scale: 3, fromCard: false, reason: '태엽 공명' },
        ],
      },
    ],
  },
  {
    id: 'metronomeAura',
    name: '영원 박자',
    kind: 'buff',
    icon: 'metronome',
    color: '#e8c77b',
    decay: 'none',
    desc: (v) => `턴 시작 시 카드를 +${v}장 추가로 뽑습니다.`,
    triggers: [
      {
        event: 'onActorTurnStart',
        effects: [
          { op: 'draw', amountFromStatus: 'metronomeAura' },
        ],
      },
    ],
  },
  {
    id: 'shatterFury',
    name: '균열 분노',
    kind: 'buff',
    icon: 'rage',
    color: '#e65a5a',
    decay: 'none',
    desc: (v) => `플레이어가 파열을 일으킬 때마다 힘 +${v}를 얻습니다.`,
    triggers: [
      {
        event: 'onShatter',
        effects: [
          { op: 'addStatus', target: 'owner', status: 'strength', amountFromStatus: 'shatterFury' },
        ],
      },
    ],
  },
];

export const STATUS_MAP = Object.fromEntries(STATUS_DEFS.map((s) => [s.id, s]));
export const STATUS_ORDER = STATUS_DEFS.map((s) => s.id);
