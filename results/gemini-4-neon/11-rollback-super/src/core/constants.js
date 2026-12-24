// Core deterministic constants, fixed-point helpers, and input bitmasks.
// All simulation math uses integer fixed-point (FP = 256 subpixels per pixel)
// so rollback resimulation and cross-client hashing are bit-exact.

export const SIM_HZ = 60;
export const SIM_STEP_MS = 1000 / SIM_HZ;
export const MAX_ROLLBACK = 8;
export const SNAPSHOT_RING_SIZE = 24; // Must exceed MAX_ROLLBACK + safety margin
export const INPUT_HISTORY_SIZE = 28; // Frames kept per fighter for motion detection
export const REDUNDANT_INPUT_COUNT = 24; // Past frames attached to every network packet

export const FP = 256;
export const toFP = (px) => Math.round(px * FP) | 0;
export const fromFP = (v) => v / FP;
export const clampInt = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v) | 0;
export const absInt = (v) => (v < 0 ? -v : v) | 0;
export const signInt = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);

// Logical stage & viewport geometry
export const VIEW_W = 640;
export const VIEW_H = 360;
export const GROUND_SCREEN_Y = 306;
export const STAGE_W = 960;
export const STAGE_LEFT = toFP(56);
export const STAGE_RIGHT = toFP(STAGE_W - 56);
export const MAX_FIGHTER_SEPARATION = toFP(510);
export const P1_START_X = toFP(372);
export const P2_START_X = toFP(588);

// Input bitmasks (7 bits total — compact, input-only netcode)
export const IN_LEFT = 1 << 0;
export const IN_RIGHT = 1 << 1;
export const IN_UP = 1 << 2;
export const IN_DOWN = 1 << 3;
export const IN_L = 1 << 4;
export const IN_M = 1 << 5;
export const IN_H = 1 << 6;
export const IN_MASK_ALL = 0x7f;

// Guard heights
export const GUARD_HIGH = 0; // Blocked standing OR crouching
export const GUARD_LOW = 1; // Must crouch-block
export const GUARD_OVERHEAD = 2; // Must stand-block
export const GUARD_UNBLOCKABLE = 3; // Throws

// Cancel flags (bitmask)
export const CANCEL_NONE = 0;
export const CANCEL_CHAIN = 1 << 0; // Light -> Light/Med chain
export const CANCEL_SPECIAL = 1 << 1; // Normal -> Special
export const CANCEL_SUPER = 1 << 2; // Normal/Special -> Super

// Fighter states
export const STATE_IDLE = 0;
export const STATE_WALK_F = 1;
export const STATE_WALK_B = 2;
export const STATE_CROUCH = 3;
export const STATE_PREJUMP = 4;
export const STATE_AIR = 5;
export const STATE_LAND = 6;
export const STATE_ATTACK = 7;
export const STATE_HITSTUN = 8;
export const STATE_BLOCKSTUN = 9;
export const STATE_KNOCKDOWN = 10;
export const STATE_WAKEUP = 11;
export const STATE_THROW_HOLD = 12;
export const STATE_THROWN = 13;
export const STATE_THROW_TECH = 14;
export const STATE_KO = 15;
export const STATE_VICTORY = 16;

export const STATE_NAMES = [
  'IDLE',
  'WALK_F',
  'WALK_B',
  'CROUCH',
  'PREJUMP',
  'AIR',
  'LAND',
  'ATTACK',
  'HITSTUN',
  'BLOCKSTUN',
  'KNOCKDOWN',
  'WAKEUP',
  'THROW_HOLD',
  'THROWN',
  'THROW_TECH',
  'KO',
  'VICTORY',
];

// Round phases
export const ROUND_INTRO = 0;
export const ROUND_FIGHT = 1;
export const ROUND_KO_SLOW = 2;
export const ROUND_OVER = 3;

// Gameplay tuning constants
export const SUPER_MAX_METER = 1000;
export const ROUND_TIME_FRAMES = 99 * SIM_HZ;
export const ROUND_INTRO_FRAMES = 42;
export const ROUND_KO_FRAMES = 90;
export const ROUND_OVER_FRAMES = 60;
export const THROW_TECH_WINDOW = 7;
export const THROW_LENIENCY_WINDOW = 3;
export const BUFFER_WINDOW = 6;

// SOCD cleaning (standard neutral resolution)
export function cleanSOCD(bits) {
  let b = bits & IN_MASK_ALL;
  if ((b & IN_LEFT) && (b & IN_RIGHT)) {
    b &= ~(IN_LEFT | IN_RIGHT);
  }
  if ((b & IN_UP) && (b & IN_DOWN)) {
    b &= ~(IN_UP | IN_DOWN);
  }
  return b;
}

// Convert raw directional bits + facing (+1 right, -1 left) into fighting-game numpad 1..9
export function bitsToNumpad(bits, facing) {
  const b = cleanSOCD(bits);
  let horiz = 0;
  if (b & IN_RIGHT) horiz = 1;
  else if (b & IN_LEFT) horiz = -1;
  const relH = horiz * facing; // +1 forward, -1 back, 0 neutral
  let vert = 0;
  if (b & IN_UP) vert = 1;
  else if (b & IN_DOWN) vert = -1;

  if (vert === -1) return relH < 0 ? 1 : relH > 0 ? 3 : 2;
  if (vert === 1) return relH < 0 ? 7 : relH > 0 ? 9 : 8;
  return relH < 0 ? 4 : relH > 0 ? 6 : 5;
}
