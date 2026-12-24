// Fighter & SimState data factories, deep deterministic cloning for rollback snapshots,
// collision box computation, combo scaling, and cancel eligibility.

import {
  FP,
  toFP,
  INPUT_HISTORY_SIZE,
  P1_START_X,
  P2_START_X,
  STATE_IDLE,
  STATE_CROUCH,
  STATE_AIR,
  STATE_ATTACK,
  STATE_KNOCKDOWN,
  STATE_WAKEUP,
  STATE_KO,
  ROUND_INTRO,
  ROUND_INTRO_FRAMES,
  ROUND_TIME_FRAMES,
  CANCEL_CHAIN,
  CANCEL_SPECIAL,
  CANCEL_SUPER,
} from '../core/constants.js';
import { getCharacter, getMove } from './frameData.js';

export function createFighter(id, charId, startX, facing) {
  const ch = getCharacter(charId);
  return {
    id,
    charId: ch.id,
    x: startX | 0,
    y: 0,
    vx: 0,
    vy: 0,
    facing: facing | 0, // +1 right, -1 left
    hp: ch.maxHp,
    maxHp: ch.maxHp,
    meter: 350, // Start with 35% meter so early rounds build into Supers quickly!
    state: STATE_IDLE,
    stateFrame: 0,
    moveId: '',
    moveFrame: 0,
    moveHitCount: 0,
    moveConnected: 0, // 1 if hit landed during this move
    moveBlocked: 0, // 1 if blocked during this move
    stunFrames: 0,
    invulnFrames: 0,
    armorHits: 0,
    comboCount: 0,
    comboDamage: 0,
    comboInitialScale: 100,
    throwTechTimer: 0,
    jumpDir: 0,
    prevInput: 0,
    bufferedBits: 0,
    bufferedTimer: 0,
    superCinematicFrames: 0,
    superCinematicId: '',
    superCinematicStart: -1,
    histHead: 0,
    histDir: new Int8Array(INPUT_HISTORY_SIZE).fill(5),
    histBtn: new Uint8Array(INPUT_HISTORY_SIZE),
  };
}

export function createInitialSimState(p1Char = 'kaze', p2Char = 'tetsuo', seed = 0x51a7f00d) {
  return {
    frame: 0,
    rng: seed >>> 0,
    round: 1,
    roundPhase: ROUND_INTRO,
    roundTimer: ROUND_TIME_FRAMES,
    phaseTimer: ROUND_INTRO_FRAMES,
    hitstop: 0,
    winner: -1, // -1 none, 0 P1, 1 P2, 2 draw
    scores: [0, 0],
    nextProjId: 1,
    superFreeze: {
      active: false,
      owner: -1,
      superId: '',
      startFrame: -1,
      duration: 0,
      elapsed: 0,
      totalCinematic: 0,
    },
    fighters: [
      createFighter(0, p1Char, P1_START_X, 1),
      createFighter(1, p2Char, P2_START_X, -1),
    ],
    projectiles: [],
  };
}

export function resetRoundState(state, keepScores = true) {
  const p1 = state.fighters[0];
  const p2 = state.fighters[1];
  const p1Meter = Math.min(1000, Math.max(350, p1.meter));
  const p2Meter = Math.min(1000, Math.max(350, p2.meter));
  const scores = keepScores ? [state.scores[0], state.scores[1]] : [0, 0];
  const nextRound = keepScores ? state.round + 1 : 1;

  state.round = nextRound;
  state.roundPhase = ROUND_INTRO;
  state.roundTimer = ROUND_TIME_FRAMES;
  state.phaseTimer = ROUND_INTRO_FRAMES;
  state.hitstop = 0;
  state.winner = -1;
  state.scores = scores;
  state.projectiles = [];
  state.superFreeze = {
    active: false,
    owner: -1,
    superId: '',
    startFrame: -1,
    duration: 0,
    elapsed: 0,
    totalCinematic: 0,
  };

  state.fighters[0] = createFighter(0, p1.charId, P1_START_X, 1);
  state.fighters[1] = createFighter(1, p2.charId, P2_START_X, -1);
  if (keepScores) {
    state.fighters[0].meter = p1Meter;
    state.fighters[1].meter = p2Meter;
  }
}

export function cloneFighter(f) {
  return {
    id: f.id,
    charId: f.charId,
    x: f.x,
    y: f.y,
    vx: f.vx,
    vy: f.vy,
    facing: f.facing,
    hp: f.hp,
    maxHp: f.maxHp,
    meter: f.meter,
    state: f.state,
    stateFrame: f.stateFrame,
    moveId: f.moveId,
    moveFrame: f.moveFrame,
    moveHitCount: f.moveHitCount,
    moveConnected: f.moveConnected,
    moveBlocked: f.moveBlocked,
    stunFrames: f.stunFrames,
    invulnFrames: f.invulnFrames,
    armorHits: f.armorHits,
    comboCount: f.comboCount,
    comboDamage: f.comboDamage,
    comboInitialScale: f.comboInitialScale,
    throwTechTimer: f.throwTechTimer,
    jumpDir: f.jumpDir,
    prevInput: f.prevInput,
    bufferedBits: f.bufferedBits,
    bufferedTimer: f.bufferedTimer,
    superCinematicFrames: f.superCinematicFrames,
    superCinematicId: f.superCinematicId,
    superCinematicStart: f.superCinematicStart,
    histHead: f.histHead,
    histDir: new Int8Array(f.histDir),
    histBtn: new Uint8Array(f.histBtn),
  };
}

export function cloneSimState(s) {
  const projs = new Array(s.projectiles.length);
  for (let i = 0; i < s.projectiles.length; i++) {
    projs[i] = { ...s.projectiles[i] };
  }
  return {
    frame: s.frame,
    rng: s.rng,
    round: s.round,
    roundPhase: s.roundPhase,
    roundTimer: s.roundTimer,
    phaseTimer: s.phaseTimer,
    hitstop: s.hitstop,
    winner: s.winner,
    scores: [s.scores[0], s.scores[1]],
    nextProjId: s.nextProjId,
    superFreeze: { ...s.superFreeze },
    fighters: [cloneFighter(s.fighters[0]), cloneFighter(s.fighters[1])],
    projectiles: projs,
  };
}

// Compute pushbox in fixed-point world coordinates { x1, y1, x2, y2 } (y increases upward)
export function getPushboxFP(fighter) {
  const ch = getCharacter(fighter.charId);
  const hw = toFP(ch.pushHalfW);
  const h = fighter.state === STATE_CROUCH ? toFP(ch.crouchH) : toFP(ch.standH);
  return {
    x1: fighter.x - hw,
    x2: fighter.x + hw,
    y1: fighter.y,
    y2: fighter.y + h,
  };
}

// Compute hurtbox in fixed-point world coordinates
export function getHurtboxFP(fighter) {
  if (
    fighter.state === STATE_KNOCKDOWN ||
    fighter.state === STATE_WAKEUP ||
    fighter.state === STATE_KO ||
    fighter.invulnFrames > 0
  ) {
    return null;
  }
  const ch = getCharacter(fighter.charId);
  let hw = ch.pushHalfW + 8;
  let h = ch.standH;
  if (fighter.state === STATE_CROUCH) {
    h = ch.crouchH;
    hw += 4;
  } else if (fighter.state === STATE_ATTACK && fighter.moveId) {
    const move = getMove(fighter.charId, fighter.moveId);
    if (move && move.crouch) h = ch.crouchH;
    if (move && move.invuln && fighter.moveFrame >= move.invuln.start && fighter.moveFrame <= move.invuln.end) {
      return null;
    }
  } else if (fighter.state === STATE_AIR) {
    h = Math.round(ch.standH * 0.78);
  }
  const hwFP = toFP(hw);
  return {
    x1: fighter.x - hwFP,
    x2: fighter.x + hwFP,
    y1: fighter.y + (fighter.state === STATE_AIR ? toFP(10) : 0),
    y2: fighter.y + toFP(h),
  };
}

// Return active multi-hit index (0+) if an attack hit window is currently open, or -1 if inactive.
export function getActiveHitIndex(fighter, move) {
  if (!move || !move.hitbox) return -1;
  const f = fighter.moveFrame;
  if (move.multiHit && move.multiHit.length > 0) {
    for (let i = 0; i < move.multiHit.length; i++) {
      const hitStart = move.multiHit[i];
      if (f >= hitStart && f < hitStart + 5) {
        return fighter.moveHitCount <= i ? i : -1;
      }
    }
    return -1;
  }
  if (fighter.moveHitCount > 0) return -1;
  return f >= move.startup && f < move.startup + move.active ? 0 : -1;
}

export function isMoveHitActive(fighter, move) {
  return getActiveHitIndex(fighter, move) >= 0;
}

// Compute active hitbox in fixed-point world coordinates
export function getActiveHitboxFP(fighter) {
  if (fighter.state !== STATE_ATTACK || !fighter.moveId) return null;
  const move = getMove(fighter.charId, fighter.moveId);
  if (!isMoveHitActive(fighter, move)) return null;

  const hb = move.hitbox;
  const xOff = toFP(hb.x);
  const wFP = toFP(hb.w);
  const y1 = fighter.y + toFP(hb.y);
  const y2 = y1 + toFP(hb.h);
  if (fighter.facing >= 0) {
    return { x1: fighter.x + xOff, x2: fighter.x + xOff + wFP, y1, y2 };
  }
  return { x1: fighter.x - xOff - wFP, x2: fighter.x - xOff, y1, y2 };
}

export function boxesOverlap(a, b) {
  if (!a || !b) return false;
  return a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
}

// Integer combo damage scaling:
// First hit uses 100%, subsequent hits scale by max(floor, initialScale - (comboCount - 1) * 10%).
// Super Arts have a guaranteed 50% minimum scaling floor so late-combo Supers always hit hard!
export function computeScaledDamage(baseDamage, defender, isSuper) {
  if (defender.comboCount <= 0) return baseDamage | 0;
  const floor = isSuper ? 50 : 20;
  const rawPct = defender.comboInitialScale - (defender.comboCount - 1) * 10;
  const pct = rawPct < floor ? floor : rawPct > 100 ? 100 : rawPct;
  const scaled = Math.floor((baseDamage * pct) / 100);
  return Math.max(1, scaled) | 0;
}

export function getComboScalePct(defender, isSuper = false) {
  if (defender.comboCount <= 0) return 100;
  const floor = isSuper ? 50 : 20;
  const rawPct = defender.comboInitialScale - (defender.comboCount - 1) * 10;
  return rawPct < floor ? floor : rawPct > 100 ? 100 : rawPct;
}

// Cancel eligibility during STATE_ATTACK (must have connected on hit or block)
export function getCancelAllow(fighter) {
  if (fighter.state !== STATE_ATTACK || !fighter.moveId) {
    return { super: false, special: false, throw: false, normal: false, chainOnly: false };
  }
  const connected = fighter.moveConnected || fighter.moveBlocked;
  if (!connected) {
    return { super: false, special: false, throw: false, normal: false, chainOnly: false };
  }
  const move = getMove(fighter.charId, fighter.moveId);
  if (!move) {
    return { super: false, special: false, throw: false, normal: false, chainOnly: false };
  }
  // Cancel window stays open for 12 frames after active start
  if (fighter.moveFrame > move.startup + move.active + 8) {
    return { super: false, special: false, throw: false, normal: false, chainOnly: false };
  }
  return {
    super: Boolean(move.cancel & CANCEL_SUPER),
    special: Boolean(move.cancel & CANCEL_SPECIAL),
    throw: false,
    normal: false,
    chainOnly: Boolean(move.cancel & CANCEL_CHAIN),
  };
}

// Current frame advantage estimate for Debug UI display
export function estimateFrameAdvantage(attacker, defender) {
  const attRem = getRemainingActionFrames(attacker);
  const defRem = getRemainingActionFrames(defender);
  return defRem - attRem;
}

export function getRemainingActionFrames(f) {
  if (f.state === STATE_ATTACK && f.moveId) {
    const move = getMove(f.charId, f.moveId);
    if (!move) return 0;
    const total = move.startup + move.active + move.recovery;
    return Math.max(0, total - f.moveFrame);
  }
  if (f.state === 8 || f.state === 9) {
    // HITSTUN or BLOCKSTUN
    return Math.max(0, f.stunFrames);
  }
  return 0;
}

export function getMovePhaseLabel(f) {
  if (f.state !== STATE_ATTACK || !f.moveId) return '-';
  const move = getMove(f.charId, f.moveId);
  if (!move) return '-';
  if (f.moveFrame < move.startup) return 'STARTUP';
  if (f.moveFrame < move.startup + move.active) return 'ACTIVE';
  return 'RECOVERY';
}

export function pxFromFP(v) {
  return v / FP;
}
