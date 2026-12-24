(function (S) {
  'use strict';

  S.CONFIG = {
    TITLE: '일식의 파수꾼 · SOLVEX',
    FIXED_DT: 1 / 60,
    MAX_DT: 0.05,

    // Logical camera viewport (scaled to cover/fit canvas cleanly with DPR)
    VIEW_W: 1280,
    VIEW_H: 720,

    // Phase HP thresholds (total 11400 -> ~2:40-3:05 dramatic 3-phase battle!)
    BOSS_MAX_HP: 11400,
    PHASE_2_HP: 7600,
    PHASE_3_HP: 3800,
    BOSS_MAX_POSTURE: 100,

    // Player tuning
    PLAYER_MAX_HP: 100,
    PLAYER_MAX_RESOLVE: 100,
    PLAYER_HURT_W: 24,
    PLAYER_HURT_H: 42,
    PLAYER_SPEED_GROUND: 390,
    PLAYER_JUMP_VEL: 650,
    PLAYER_GRAVITY: 1780,
    PLAYER_COYOTE_MS: 115,
    PLAYER_JUMP_BUFFER_MS: 145,

    // Free-fall (Phase II)
    P2_MOVE_SPEED: 430,
    P2_DRAG: 5.4,
    P2_DASH_SPEED: 880,

    // Dash / Dodge i-frames
    DODGE_DURATION: 0.26,
    DODGE_IFRAMES: 0.27,
    DODGE_SPEED: 820,
    DODGE_COOLDOWN: 0.46,

    // Parry tuning (generous, rhythmic, rewarding!)
    PARRY_WINDOW: 0.21,        // Total active deflect window
    PARRY_JUST_WINDOW: 0.10,   // Extra bonus inside first 100ms
    PARRY_RECOVERY: 0.28,      // Whiff punish delay
    PARRY_SPAM_LOCKOUT: 0.34,
    PARRY_SUCCESS_GRACE: 0.26, // Post-parry grace i-frames
    PARRY_COUNTER_WINDOW: 0.70,

    // Input buffer
    INPUT_BUFFER_MS: 240,
    INPUT_HOLD_CUTSCENE_MS: 1400,

    // Arena bounds
    P1_GROUND_Y: 185,
    P1_MIN_X: -520,
    P1_MAX_X: 520,

    P2_MIN_X: -490,
    P2_MAX_X: 490,
    P2_MIN_Y: -255,
    P2_MAX_Y: 225,
    P2_FALL_SPEED: 560,

    P3_HALF_W: 455,
    P3_HALF_H: 255,

    // Music
    BPM: 120,
    BEATS_PER_BAR: 4, // 1 beat = 0.5s, 1 bar = 2.0s

    // Transition durations (full / short when already seen)
    TRANS_12_FULL: 3.4,
    TRANS_12_SHORT: 1.15,
    TRANS_23_FULL: 3.6,
    TRANS_23_SHORT: 1.2,

    // Death restart (< 2s guarantee)
    DEATH_RESTART_DELAY: 1.45,

    // Phase-break heal
    PHASE_HEAL_AMOUNT: 30,

    // 5-tier impact hierarchy (hitstop in sec, shake px, slowScale, slowDur sec, flash alpha, afterimages)
    IMPACT: {
      LIGHT:   { hitstop: 0.026, shake: 2.6,  zoomPunch: 0.008, slowScale: 1.0,  slowDur: 0.0,  flash: 0.0,  afterimages: 0 },
      HEAVY:   { hitstop: 0.058, shake: 7.2,  zoomPunch: 0.028, slowScale: 1.0,  slowDur: 0.0,  flash: 0.08, afterimages: 2 },
      PARRY:   { hitstop: 0.145, shake: 12.5, zoomPunch: 0.095, slowScale: 0.28, slowDur: 0.24, flash: 0.52, afterimages: 4 },
      ULT:     { hitstop: 0.165, shake: 16.0, zoomPunch: 0.115, slowScale: 0.20, slowDur: 0.34, flash: 0.45, afterimages: 8 },
      FINAL:   { hitstop: 0.280, shake: 28.0, zoomPunch: 0.17,  slowScale: 0.08, slowDur: 0.95, flash: 0.85, afterimages: 14 },
      HURT:    { hitstop: 0.075, shake: 11.0, zoomPunch: 0.04,  slowScale: 0.55, slowDur: 0.14, flash: 0.28, afterimages: 0 },
    },

    // Rich painterly color palettes per phase
    PALETTE: {
      1: {
        skyTop: '#0d1324',
        skyMid: '#1a253d',
        skyBot: '#303b54',
        mist: '#566480',
        stoneTop: '#768299',
        stoneFace: '#384152',
        stoneDark: '#1c2230',
        brass: '#cfa256',
        brassBright: '#f4d998',
        accent: '#7cd4c8',
        lantern: '#ffb454',
      },
      2: {
        skyTop: '#161129',
        skyMid: '#372347',
        skyBot: '#8f4f3c',
        mist: '#c87e52',
        stoneTop: '#7c6f7e',
        stoneFace: '#3d3345',
        stoneDark: '#1e1826',
        brass: '#e1a955',
        brassBright: '#ffe1a1',
        accent: '#f2b86d',
        lantern: '#ff9642',
      },
      3: {
        skyTop: '#1a1514',
        skyMid: '#3c2a21',
        skyBot: '#7d5b3b',
        mist: '#d9b578',
        stoneTop: '#d7cab4',
        stoneFace: '#7a6955',
        stoneDark: '#2a221d',
        brass: '#e7b857',
        brassBright: '#fff1c9',
        accent: '#ffcf6b',
        lantern: '#fff0be',
      },
    },

    // Telegraph & Combat Signal Colors (universal across all phases!)
    COLORS: {
      PARRY: '#ffd36b',
      PARRY_CORE: '#fff7d6',
      UNBLOCK: '#ff3b5e',
      UNBLOCK_CORE: '#ffbdc9',
      HERO_BODY: '#eef3f5',
      HERO_SCARF: '#64d5ca',
      HERO_IFRAME: '#8df4ff',
      HERO_RESOLVE: '#ffd978',
      BOSS_OBSIDIAN: '#1d1c26',
      BOSS_ARMOR: '#3c3a4c',
      BOSS_GOLD: '#e4b75b',
      BOSS_IVORY: '#e8dec8',
    },

    // Gravity direction table for Phase III
    GRAVITIES: [
      { id: 0, label: 'DOWN',  gx:  0, gy:  1, ux:  0, uy: -1, angle: 0,            hint: 'A/D 이동 · SPACE 도약' },
      { id: 1, label: 'RIGHT', gx:  1, gy:  0, ux: -1, uy:  0, angle: -Math.PI / 2, hint: 'W/S 벽 이동 · SPACE 도약' },
      { id: 2, label: 'UP',    gx:  0, gy: -1, ux:  0, uy:  1, angle: Math.PI,      hint: 'A/D 천장 이동 · SPACE 도약' },
      { id: 3, label: 'LEFT',  gx: -1, gy:  0, ux:  1, uy:  0, angle:  Math.PI / 2, hint: 'W/S 벽 이동 · SPACE 도약' },
    ],
  };

  // Shared key bindings
  S.KEYS = {
    LEFT:  ['KeyA', 'ArrowLeft'],
    RIGHT: ['KeyD', 'ArrowRight'],
    UP:    ['KeyW', 'ArrowUp'],
    DOWN:  ['KeyS', 'ArrowDown'],
    JUMP:  ['Space'],
    ATTACK:['KeyJ', 'KeyZ'],
    PARRY: ['KeyK', 'KeyX'],
    DODGE: ['ShiftLeft', 'ShiftRight', 'KeyL', 'KeyC'],
    ULT:   ['KeyR', 'KeyF', 'KeyQ', 'Enter'],
    SKIP:  ['Space', 'Escape', 'Enter'],
    DEBUG: ['F3'],
  };
})(window.Solvex = window.Solvex || {});
