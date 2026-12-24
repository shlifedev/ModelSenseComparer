// Core constants, tuning tables, and query configuration for SOLVANE: THE THREEFOLD SPIRE

const VIEW_W = 1280;
const VIEW_H = 720;
const FIXED_DT = 1 / 120; // High-precision fixed timestep for crisp parries and frame-exact continuity

// Phase 1 Sanctum Bridge geometry
const P1_FLOOR_Y = 584;
const P1_LEFT_X = 96;
const P1_RIGHT_X = 1184;

// Phase 2 Shattered Freefall bounds
const P2_LEFT_X = 110;
const P2_RIGHT_X = 1170;
const P2_TOP_Y = 74;
const P2_UPDRAFT_Y = 652;

// Phase 3 Tilted Orrery chamber bounds
const P3_BOUNDS = {
  left: 136,
  right: 1144,
  top: 90,
  bottom: 630,
  cx: 640,
  cy: 360,
};

// Gravity directions for Phase 3 (index 0..3)
// 0: DOWN (Floor), 1: RIGHT (Right Wall), 2: LEFT (Left Wall), 3: UP (Ceiling)
const GRAVITY_MODES = [
  { id: 'FLOOR',      gx: 0,  gy: 1,  angle: 0,           tiltDeg: 0,    label: 'FLOOR' },
  { id: 'RIGHT_WALL', gx: 1,  gy: 0,  angle: -Math.PI/2,  tiltDeg: 13,   label: 'RIGHT WALL' },
  { id: 'LEFT_WALL',  gx: -1, gy: 0,  angle: Math.PI/2,   tiltDeg: -13,  label: 'LEFT WALL' },
  { id: 'CEILING',    gx: 0,  gy: -1, angle: Math.PI,     tiltDeg: 0,    label: 'CEILING' },
];

// Boss HP & Phase thresholds (calibrated for ~2m40s-3m10s epic 3-phase boss fight)
const BOSS_MAX_HP = 11700;
const PHASE2_HP_THRESHOLD = 7800;
const PHASE3_HP_THRESHOLD = 3900;
const BOSS_MAX_POSTURE = 140;

// Player stats & combat timings (seconds)
const PLAYER_CONFIG = {
  maxHp: 100,
  maxFocus: 100,
  width: 30,
  height: 54,
  hurtRadius: 16,          // Forgiving inner hurtbox
  runSpeed: 410,
  airAccel: 1750,
  groundAccel: 3400,
  gravityP1: 1850,
  gravityP2: 1180,
  gravityP3: 1580,
  jumpVelP1: 715,
  jumpVelP2: 620,
  jumpVelP3: 690,
  coyoteTime: 0.11,
  dodgeDuration: 0.29,
  dodgeIFrames: 0.225,
  dodgeSpeed: 840,
  dodgeCooldown: 0.42,
  parryActive: 0.20,       // Crisp instant startup, generous fair window
  parryRecovery: 0.24,     // Punishable only if completely whiffed
  parrySuccessIFrames: 0.34,
  riposteWindow: 0.95,
  specialDuration: 0.66,
  specialDamage: 210,
  specialPosture: 56,
  hitIFrames: 0.68,
  comboWindow: 0.52,
};

// 3-hit melee combo + Empowered Riposte table
const ATTACK_DATA = {
  1: { name: 'SLASH_1', startup: 0.085, active: 0.085, recovery: 0.14, damage: 24, posture: 7,  focus: 4,  range: 108, arc: 1.45, hitstop: 0.022, shake: 2.0, flash: 0.0,  zoom: 0.0,   lunge: 150 },
  2: { name: 'SLASH_2', startup: 0.08,  active: 0.09,  recovery: 0.15, damage: 30, posture: 9,  focus: 5,  range: 118, arc: 1.65, hitstop: 0.028, shake: 2.6, flash: 0.0,  zoom: 0.0,   lunge: 180 },
  3: { name: 'SLASH_3', startup: 0.13,  active: 0.105, recovery: 0.21, damage: 50, posture: 16, focus: 9,  range: 144, arc: 2.05, hitstop: 0.048, shake: 5.0, flash: 0.06, zoom: 0.018, lunge: 250 },
  RIPOSTE: { name: 'RIPOSTE', startup: 0.075, active: 0.11, recovery: 0.17, damage: 84, posture: 28, focus: 10, range: 168, arc: 2.15, hitstop: 0.072, shake: 7.2, flash: 0.14, zoom: 0.036, lunge: 390 },
};

// Strict intensity hierarchy so light hits stay clean and peak moments hit hard
const INTENSITY = {
  lightHit:     { hitstop: 0.022, slowScale: 1.0,  slowDur: 0.0,  shake: 2.0,  flash: 0.0,  zoom: 0.0 },
  heavyHit:     { hitstop: 0.048, slowScale: 1.0,  slowDur: 0.0,  shake: 5.0,  flash: 0.06, zoom: 0.018 },
  perfectDodge: { hitstop: 0.032, slowScale: 0.72, slowDur: 0.10, shake: 2.2,  flash: 0.06, zoom: 0.022 },
  parry:        { hitstop: 0.092, slowScale: 0.80, slowDur: 0.08, shake: 7.8,  flash: 0.22, zoom: 0.065 },
  parryHeavy:   { hitstop: 0.120, slowScale: 0.48, slowDur: 0.14, shake: 11.0, flash: 0.34, zoom: 0.095 },
  postureBreak: { hitstop: 0.140, slowScale: 0.34, slowDur: 0.24, shake: 12.5, flash: 0.30, zoom: 0.088 },
  special:      { hitstop: 0.118, slowScale: 0.30, slowDur: 0.22, shake: 11.5, flash: 0.26, zoom: 0.09 },
  playerHurt:   { hitstop: 0.055, slowScale: 0.85, slowDur: 0.08, shake: 9.0,  flash: 0.18, zoom: -0.025 },
  phaseBreak:   { hitstop: 0.115, slowScale: 0.45, slowDur: 0.25, shake: 15.0, flash: 0.30, zoom: 0.07 },
  finalBlow:    { hitstop: 0.270, slowScale: 0.14, slowDur: 0.95, shake: 22.0, flash: 0.86, zoom: 0.165 },
};

// Palette tokens (Strict Foreground / Telegraph / Background separation)
const COLORS = {
  // Telegraph Grammar
  parryGold:     '#ffe38a',
  parryCore:     '#ffffff',
  parryHalo:     '#f5b038',
  dangerCrimson: '#ff2b5e',
  dangerDeep:    '#8a0f32',
  dangerGlow:    '#ff6b8b',
  playerCyan:    '#5ce6ff',
  playerBlade:   '#e8fcff',
  playerCloak:   '#d8e4f0',
  riposteGold:   '#ffd65c',
  // Stage palettes
  p1BgTop:       '#090b16',
  p1BgBot:       '#231819',
  p1Stone:       '#222536',
  p1StoneEdge:   '#c9a25e',
  p2BgTop:       '#070a18',
  p2BgBot:       '#152340',
  p2Debris:      '#28334d',
  p2DebrisEdge:  '#7bc8e8',
  p3BgTop:       '#060512',
  p3BgBot:       '#1e161d',
  p3Brass:       '#c89c4e',
  p3BrassDim:    '#594426',
  p3WallActive:  '#ffe28a',
};

const TRANSITION_DURATIONS = {
  p1to2Full: 3.3,
  p1to2Short: 1.15,
  p2to3Full: 3.5,
  p2to3Short: 1.2,
};

function parseQueryConfig(searchStr) {
  const s = (searchStr || '').replace(/^\?/, '');
  const params = new URLSearchParams(s);
  const demo = params.get('demo') === '1' || params.get('demo') === 'true';
  const phaseRaw = parseInt(params.get('phase') || '1', 10);
  const startPhase = phaseRaw === 2 || phaseRaw === 3 ? phaseRaw : 1;
  const debug = params.get('debug') === '1';
  const seed = parseInt(params.get('seed') || '0', 10) || 0;
  return { demo, startPhase, debug, seed };
}

module.exports = {
  VIEW_W,
  VIEW_H,
  FIXED_DT,
  P1_FLOOR_Y,
  P1_LEFT_X,
  P1_RIGHT_X,
  P2_LEFT_X,
  P2_RIGHT_X,
  P2_TOP_Y,
  P2_UPDRAFT_Y,
  P3_BOUNDS,
  GRAVITY_MODES,
  BOSS_MAX_HP,
  PHASE2_HP_THRESHOLD,
  PHASE3_HP_THRESHOLD,
  BOSS_MAX_POSTURE,
  PLAYER_CONFIG,
  ATTACK_DATA,
  INTENSITY,
  COLORS,
  TRANSITION_DURATIONS,
  parseQueryConfig,
};
