(function (root) {
  'use strict';

  const RBF = (root.RBF = root.RBF || {});

  // Fixed-point scale: 1 logical pixel = 256 subpixels (integer math only in sim)
  const SUB = 256;
  const STAGE_W = 960;
  const STAGE_H = 540;
  const FLOOR_Y = 448;
  const STAGE_MIN_X = 76;
  const STAGE_MAX_X = STAGE_W - 76;
  const ROUND_FRAMES = 99 * 60;
  const MAX_ROUNDS_TO_WIN = 2;
  const INTRO_FRAMES = 54;
  const KO_FRAMES = 108;
  const ROUND_OVER_FRAMES = 132;
  const MATCH_OVER_FRAMES = 180;

  // Netcode constants
  const FPS = 60;
  const FIXED_DT_MS = 1000 / FPS;
  const MAX_ROLLBACK = 8;
  const MAX_INPUT_DELAY = 4;
  const PACKET_HISTORY_LEN = 16; // redundant inputs bundled in each UDP packet
  const INPUT_BUFFER_LEN = 32; // frames of direction history for motion parsing
  const BUTTON_BUFFER_FRAMES = 8; // generous attack input buffer
  const MAX_METER = 1000; // displayed as 0..100%

  // Input bitmask
  const BTN = {
    LEFT: 1 << 0,
    RIGHT: 1 << 1,
    UP: 1 << 2,
    DOWN: 1 << 3,
    LIGHT: 1 << 4,
    MEDIUM: 1 << 5,
    HEAVY: 1 << 6,
    THROW: 1 << 7,
    SUPER: 1 << 8,
  };

  // Canonical fighter states
  const STATE = {
    IDLE: 0,
    WALK_F: 1,
    WALK_B: 2,
    CROUCH: 3,
    JUMPSQUAT: 4,
    AIRBORNE: 5,
    LAND: 6,
    DASH_F: 7,
    DASH_B: 8,
    ATTACK: 9,
    THROW_ATTEMPT: 10,
    THROWN: 11,
    THROW_TECH: 12,
    HITSTUN: 13,
    BLOCKSTUN: 14,
    KNOCKDOWN: 15,
    WAKEUP: 16,
    VICTORY: 17,
    KO: 18,
  };

  const STATE_NAME = [
    'IDLE',
    'WALK_F',
    'WALK_B',
    'CROUCH',
    'JUMPSQUAT',
    'AIRBORNE',
    'LAND',
    'DASH_F',
    'DASH_B',
    'ATTACK',
    'THROW',
    'THROWN',
    'TECH',
    'HITSTUN',
    'BLOCKSTUN',
    'KNOCKDOWN',
    'WAKEUP',
    'VICTORY',
    'KO',
  ];

  // Combo damage scaling table (percent, out of 100)
  const COMBO_SCALING = [100, 90, 80, 70, 60, 50, 40, 30, 20];

  // Deterministic xorshift32 PRNG
  function nextRand(rng) {
    let x = rng | 0;
    if (x === 0) x = 0x9e3779b9 | 0;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return x >>> 0;
  }

  function randRange(rng, max) {
    const n = nextRand(rng);
    return { rng: n, value: max > 0 ? n % max : 0 };
  }

  RBF.C = {
    SUB,
    STAGE_W,
    STAGE_H,
    FLOOR_Y,
    STAGE_MIN_X,
    STAGE_MAX_X,
    ROUND_FRAMES,
    MAX_ROUNDS_TO_WIN,
    INTRO_FRAMES,
    KO_FRAMES,
    ROUND_OVER_FRAMES,
    MATCH_OVER_FRAMES,
    FPS,
    FIXED_DT_MS,
    MAX_ROLLBACK,
    MAX_INPUT_DELAY,
    PACKET_HISTORY_LEN,
    INPUT_BUFFER_LEN,
    BUTTON_BUFFER_FRAMES,
    MAX_METER,
    BTN,
    STATE,
    STATE_NAME,
    COMBO_SCALING,
  };

  RBF.nextRand = nextRand;
  RBF.randRange = randRange;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { C: RBF.C, nextRand, randRange };
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
