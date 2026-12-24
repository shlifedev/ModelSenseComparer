// Pure deterministic fighting-game motion & command parser with realistic input leniency.
// Supports:
//   - 236 (QCF): accepts 2->3->6 OR skipped-diagonal 2->6 within 14 frames
//   - 214 (QCB): accepts 2->1->4 OR skipped-diagonal 2->4 within 14 frames
//   - 623 (DP):  accepts 6->2->3, 6->2->6, 3->2->3, 6->3->6 within 16 frames
//   - 236236 (Super): double QCF within 26 frames, OR 236 + (M & H) shortcut
//   - Throw (L+M): simultaneous press OR staggered within 3-frame leniency window

import {
  INPUT_HISTORY_SIZE,
  IN_L,
  IN_M,
  IN_H,
  THROW_LENIENCY_WINDOW,
  SUPER_MAX_METER,
} from '../core/constants.js';
import { getCharacter } from './frameData.js';

// Read direction/buttons k frames ago (k=0 is current frame)
function getHistDir(fighter, ago) {
  const idx = (fighter.histHead - ago + INPUT_HISTORY_SIZE) % INPUT_HISTORY_SIZE;
  return fighter.histDir[idx];
}

function getHistBtn(fighter, ago) {
  const idx = (fighter.histHead - ago + INPUT_HISTORY_SIZE) % INPUT_HISTORY_SIZE;
  return fighter.histBtn[idx];
}

// Match an ordered sequence of direction sets backwards from newest to oldest within maxWindow frames.
// Each step in `pattern` is an array of acceptable numpad directions (from oldest to newest).
function matchDirectionSequence(fighter, pattern, maxWindow) {
  let patIdx = pattern.length - 1;
  const limit = Math.min(maxWindow, INPUT_HISTORY_SIZE - 1);
  for (let ago = 0; ago <= limit; ago++) {
    const d = getHistDir(fighter, ago);
    if (pattern[patIdx].includes(d)) {
      patIdx--;
      if (patIdx < 0) return true;
    }
  }
  return false;
}

export function hasMotion236(fighter, windowFrames = 14) {
  // Exact 2->3->6 OR keyboard-friendly skipped-diagonal 2->6
  return (
    matchDirectionSequence(fighter, [[1, 2], [3], [6, 9]], windowFrames) ||
    matchDirectionSequence(fighter, [[2], [6]], Math.min(11, windowFrames))
  );
}

export function hasMotion214(fighter, windowFrames = 14) {
  // Exact 2->1->4 OR keyboard-friendly skipped-diagonal 2->4
  return (
    matchDirectionSequence(fighter, [[2, 3], [1], [4, 7]], windowFrames) ||
    matchDirectionSequence(fighter, [[2], [4]], Math.min(11, windowFrames))
  );
}

export function hasMotion623(fighter, windowFrames = 16) {
  // Classic DP plus standard SF-style lenient shortcuts:
  // 6->2->3, 6->2->6, 3->2->3, 6->3->6
  return (
    matchDirectionSequence(fighter, [[6], [2], [3, 6]], windowFrames) ||
    matchDirectionSequence(fighter, [[3], [2, 1], [3, 6]], windowFrames) ||
    matchDirectionSequence(fighter, [[6], [3], [6]], Math.min(13, windowFrames))
  );
}

export function hasMotion236236(fighter, windowFrames = 26) {
  // Double QCF with diagonal leniency: 2 -> (3|6) -> 2 -> (3|6)
  return (
    matchDirectionSequence(fighter, [[1, 2], [3, 6], [1, 2], [3, 6]], windowFrames)
  );
}

// Check if L and M were both newly pressed within the 3-frame throw leniency window
export function isThrowInput(fighter, pressedBtns) {
  if ((pressedBtns & (IN_L | IN_M)) === (IN_L | IN_M)) return true;
  if (pressedBtns & IN_L) {
    for (let ago = 1; ago <= THROW_LENIENCY_WINDOW; ago++) {
      const b = getHistBtn(fighter, ago);
      const prev = getHistBtn(fighter, Math.min(ago + 1, INPUT_HISTORY_SIZE - 1));
      if ((b & IN_M) && !(prev & IN_M)) return true;
    }
  }
  if (pressedBtns & IN_M) {
    for (let ago = 1; ago <= THROW_LENIENCY_WINDOW; ago++) {
      const b = getHistBtn(fighter, ago);
      const prev = getHistBtn(fighter, Math.min(ago + 1, INPUT_HISTORY_SIZE - 1));
      if ((b & IN_L) && !(prev & IN_L)) return true;
    }
  }
  return false;
}

// Check if M+H were pressed together (for 236+M+H easy super option)
function isSuperMacroButtons(fighter, pressedBtns) {
  if ((pressedBtns & (IN_M | IN_H)) === (IN_M | IN_H)) return true;
  if (pressedBtns & IN_H) {
    for (let ago = 1; ago <= 3; ago++) {
      if (getHistBtn(fighter, ago) & IN_M) return true;
    }
  }
  if (pressedBtns & IN_M) {
    for (let ago = 1; ago <= 3; ago++) {
      if (getHistBtn(fighter, ago) & IN_H) return true;
    }
  }
  return false;
}

// Pick button strength suffix ('H' > 'M' > 'L')
function getStrength(btns) {
  if (btns & IN_H) return 'H';
  if (btns & IN_M) return 'M';
  if (btns & IN_L) return 'L';
  return null;
}

// Resolve highest-priority command move from newly pressed (or buffered) buttons.
// `allowMask`: { super: bool, special: bool, throw: bool, normal: bool, chainOnly: bool }
export function resolveCommandMove(fighter, pressedBtns, isAir, isCrouching, allow) {
  if (!pressedBtns) return null;
  const strength = getStrength(pressedBtns);
  if (!strength) return null;

  const ch = getCharacter(fighter.charId);

  if (isAir) {
    if (!allow.normal) return null;
    return `j.${strength}`;
  }

  // 1. Super Art (highest priority when meter is full)
  if (allow.super && fighter.meter >= SUPER_MAX_METER) {
    if (hasMotion236236(fighter) || (hasMotion236(fighter, 14) && isSuperMacroButtons(fighter, pressedBtns))) {
      return ch.superId;
    }
  }

  // 2. Motion Specials (priority: 623 DP > 236 QCF > 214 QCB)
  if (allow.special) {
    if (hasMotion623(fighter)) return `623${strength}`;
    if (hasMotion236(fighter)) return `236${strength}`;
    if (hasMotion214(fighter)) return `214${strength}`;
  }

  // 3. Throw (L + M with leniency)
  if (allow.throw && isThrowInput(fighter, pressedBtns)) {
    return 'THROW';
  }

  // 4. Chain normals (during normal-to-normal chain cancel window)
  if (allow.chainOnly) {
    if (pressedBtns & IN_L) return isCrouching ? '2L' : '5L';
    if (pressedBtns & IN_M) return isCrouching ? '2M' : '5M';
    return null;
  }

  // 5. Normals (standing or crouching)
  if (allow.normal) {
    return `${isCrouching ? '2' : '5'}${strength}`;
  }

  return null;
}
