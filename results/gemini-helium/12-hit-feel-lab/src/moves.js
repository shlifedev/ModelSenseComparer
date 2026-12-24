(function (HFL) {
  'use strict';

  /**
   * Frame data at fixed 60 Hz.
   * Each move clearly separates startup (예비), active (타격), and recovery (회복).
   */
  const MOVES = {
    combo1: {
      id: 'combo1',
      label: '1타 가로 베기',
      shortLabel: '1타',
      startup: 6,
      active: 4,
      recovery: 11,
      total: 21,
      cancelStart: 10,
      damage: 22,
      weight: 1.0,
      hitstopMult: 1.0,
      shakeMult: 0.72,
      kbMult: 0.78,
      kbLift: 55,
      range: 128,
      zRange: 44,
      backMargin: 24,
      lungeMult: 0.65,
      lungeWindow: [4, 10],
      guardBreak: false,
      shieldMult: 0.9,
      flashColor: '#ffffff',
      smearColor: '#bae6fd',
      smearArc: [-1.15, 0.78],
      comboStep: 0,
      nextCombo: 'combo2',
      zoomMult: 0.25,
      slowmoTrigger: false
    },
    combo2: {
      id: 'combo2',
      label: '2타 역수 올려베기',
      shortLabel: '2타',
      startup: 5,
      active: 4,
      recovery: 12,
      total: 21,
      cancelStart: 10,
      damage: 26,
      weight: 1.15,
      hitstopMult: 1.08,
      shakeMult: 0.85,
      kbMult: 0.88,
      kbLift: 130,
      range: 132,
      zRange: 48,
      backMargin: 26,
      lungeMult: 0.78,
      lungeWindow: [3, 9],
      guardBreak: false,
      shieldMult: 1.05,
      flashColor: '#fffbeb',
      smearColor: '#7dd3fc',
      smearArc: [1.05, -1.25],
      comboStep: 1,
      nextCombo: 'combo3',
      zoomMult: 0.35,
      slowmoTrigger: false
    },
    combo3: {
      id: 'combo3',
      label: '3타 회전 내려치기',
      shortLabel: '3타',
      startup: 9,
      active: 5,
      recovery: 18,
      total: 32,
      cancelStart: 19,
      damage: 42,
      weight: 1.55,
      hitstopMult: 1.32,
      shakeMult: 1.25,
      kbMult: 1.22,
      kbLift: 250,
      range: 154,
      zRange: 56,
      backMargin: 36,
      lungeMult: 1.05,
      lungeWindow: [6, 14],
      guardBreak: false,
      shieldMult: 1.45,
      flashColor: '#fef08a',
      smearColor: '#fdba74',
      smearArc: [-2.15, 0.95],
      comboStep: 2,
      nextCombo: null,
      zoomMult: 0.72,
      slowmoTrigger: false
    },
    heavy: {
      id: 'heavy',
      label: '강공격 파쇄베기',
      shortLabel: '강공격',
      startup: 14,
      active: 5,
      recovery: 20,
      total: 39,
      cancelStart: 24,
      damage: 58,
      weight: 1.9,
      hitstopMult: 1.45,
      shakeMult: 1.48,
      kbMult: 1.38,
      kbLift: 210,
      range: 168,
      zRange: 58,
      backMargin: 36,
      lungeMult: 1.35,
      lungeWindow: [10, 19],
      guardBreak: true,
      shieldMult: 3.2,
      flashColor: '#ffedd5',
      smearColor: '#fb923c',
      smearArc: [-2.3, 0.65],
      comboStep: 3,
      nextCombo: null,
      zoomMult: 0.95,
      slowmoTrigger: true,
      slowmoFactor: 0.68
    },
    finisher: {
      id: 'finisher',
      label: '마무리 일격 폭쇄참',
      shortLabel: '마무리',
      startup: 16,
      active: 6,
      recovery: 26,
      total: 48,
      cancelStart: 34,
      damage: 96,
      weight: 2.5,
      hitstopMult: 1.85,
      shakeMult: 2.0,
      kbMult: 1.72,
      kbLift: 360,
      range: 208,
      zRange: 96,
      backMargin: 120,
      lungeMult: 1.65,
      lungeWindow: [12, 22],
      guardBreak: true,
      shieldMult: 5.0,
      flashColor: '#fef3c7',
      smearColor: '#fb7185',
      smearArc: [-2.15, 0.72],
      comboStep: 4,
      nextCombo: null,
      zoomMult: 1.3,
      slowmoTrigger: true,
      slowmoFactor: 1.0
    },
    dash: {
      id: 'dash',
      label: '대시 회피 스텝',
      shortLabel: '대시',
      startup: 2,
      active: 10,
      recovery: 6,
      total: 18,
      cancelStart: 9,
      damage: 0,
      weight: 0,
      speed: 760,
      lungeMult: 0,
      comboStep: 0,
      nextCombo: null
    }
  };

  /** Enemy archetypes: distinct silhouette, mass, HP, and guard mechanics */
  const ENEMY_TYPES = {
    light: {
      id: 'light',
      label: '경량',
      hp: 62,
      shieldHp: 0,
      mass: 0.72,
      radius: 18,
      height: 52,
      speed: 132,
      staggerMult: 1.25,
      attackRange: 58,
      attackWindup: 28,
      attackCooldown: 95,
      color: '#f08c4b',
      dark: '#7c3214',
      trim: '#fed7aa'
    },
    heavy: {
      id: 'heavy',
      label: '중량',
      hp: 185,
      shieldHp: 0,
      mass: 2.15,
      radius: 28,
      height: 76,
      speed: 68,
      staggerMult: 0.62,
      attackRange: 76,
      attackWindup: 44,
      attackCooldown: 135,
      color: '#d9534f',
      dark: '#5b1b1a',
      trim: '#fecaca'
    },
    shield: {
      id: 'shield',
      label: '방패',
      hp: 120,
      shieldHp: 70,
      mass: 1.28,
      radius: 23,
      height: 64,
      speed: 92,
      staggerMult: 0.9,
      attackRange: 66,
      attackWindup: 36,
      attackCooldown: 118,
      color: '#6ea8fe',
      dark: '#1e3a5f',
      trim: '#dbeafe'
    }
  };

  function getMovePhase(move, frame) {
    if (!move) return 'idle';
    if (move.id === 'dash') {
      if (frame < move.startup) return 'startup';
      if (frame < move.startup + move.active) return 'dash';
      return 'recovery';
    }
    if (frame < move.startup) return 'startup';
    if (frame < move.startup + move.active) return 'active';
    return 'recovery';
  }

  HFL.MOVES = MOVES;
  HFL.ENEMY_TYPES = ENEMY_TYPES;
  HFL.getMovePhase = getMovePhase;
})((window.HFL = window.HFL || {}));
