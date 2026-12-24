// Pure 60Hz deterministic fighting game simulation.
// Mutates `state` in place (callers clone before stepping for snapshots) and returns
// canonical simulation events with deterministic eventIds for Audio/VFX/Super reconciliation.

import {
  FP,
  toFP,
  clampInt,
  absInt,
  STAGE_LEFT,
  STAGE_RIGHT,
  MAX_FIGHTER_SEPARATION,
  INPUT_HISTORY_SIZE,
  IN_L,
  IN_M,
  IN_H,
  GUARD_LOW,
  GUARD_OVERHEAD,
  GUARD_UNBLOCKABLE,
  STATE_IDLE,
  STATE_WALK_F,
  STATE_WALK_B,
  STATE_CROUCH,
  STATE_PREJUMP,
  STATE_AIR,
  STATE_LAND,
  STATE_ATTACK,
  STATE_HITSTUN,
  STATE_BLOCKSTUN,
  STATE_KNOCKDOWN,
  STATE_WAKEUP,
  STATE_THROW_HOLD,
  STATE_THROWN,
  STATE_THROW_TECH,
  STATE_KO,
  STATE_VICTORY,
  ROUND_INTRO,
  ROUND_FIGHT,
  ROUND_KO_SLOW,
  ROUND_OVER,
  ROUND_KO_FRAMES,
  ROUND_OVER_FRAMES,
  SUPER_MAX_METER,
  THROW_TECH_WINDOW,
  BUFFER_WINDOW,
  cleanSOCD,
  bitsToNumpad,
} from '../core/constants.js';
import { stepSeed } from '../core/prng.js';
import { getCharacter, getMove, getMoveTotalFrames } from './frameData.js';
import { resolveCommandMove, isThrowInput } from './motionParser.js';
import {
  resetRoundState,
  getPushboxFP,
  getHurtboxFP,
  getActiveHitboxFP,
  getActiveHitIndex,
  boxesOverlap,
  computeScaledDamage,
  getCancelAllow,
} from './fighter.js';

function makeEvent(frame, category, type, actor, moveId, hitIndex, extra = null) {
  const eventId = `${frame}:${category}:${type}:${actor}:${moveId}:${hitIndex}`;
  return extra
    ? { eventId, frame, category, type, actor, moveId, hitIndex, ...extra }
    : { eventId, frame, category, type, actor, moveId, hitIndex };
}

function recordInputHistory(fighter, rawBits) {
  const bits = cleanSOCD(rawBits);
  const dir = bitsToNumpad(bits, fighter.facing);
  const btn = bits & (IN_L | IN_M | IN_H);
  const prevBtn = fighter.prevInput & (IN_L | IN_M | IN_H);
  const pressedBtn = btn & ~prevBtn;

  fighter.histHead = (fighter.histHead + 1) % INPUT_HISTORY_SIZE;
  fighter.histDir[fighter.histHead] = dir;
  fighter.histBtn[fighter.histHead] = btn;
  fighter.prevInput = bits;

  if (pressedBtn) {
    fighter.bufferedBits = pressedBtn;
    fighter.bufferedTimer = BUFFER_WINDOW;
  } else if (fighter.bufferedTimer > 0) {
    fighter.bufferedTimer--;
    if (fighter.bufferedTimer === 0) fighter.bufferedBits = 0;
  }

  return { bits, dir, btn, pressedBtn };
}

function canActFreely(f) {
  return (
    f.state === STATE_IDLE ||
    f.state === STATE_WALK_F ||
    f.state === STATE_WALK_B ||
    f.state === STATE_CROUCH
  );
}

function startMove(state, f, moveId, events) {
  const move = getMove(f.charId, moveId);
  if (!move) return false;
  const simFrame = state.frame;

  f.state = STATE_ATTACK;
  f.stateFrame = 0;
  f.moveId = moveId;
  f.moveFrame = 0;
  f.moveHitCount = 0;
  f.moveConnected = 0;
  f.moveBlocked = 0;
  f.bufferedBits = 0;
  f.bufferedTimer = 0;
  f.armorHits = move.armor ? move.armor.hits : 0;

  // Grounded attack stops walk velocity cleanly unless move has momentum
  if (f.y === 0) {
    f.vx = 0;
  }

  // Meter bonus on special execution
  if (move.kind === 'special') {
    f.meter = clampInt(f.meter + 36, 0, SUPER_MAX_METER);
  }

  // Super Art activation -> triggers canonical Super Freeze!
  if (move.kind === 'super') {
    f.meter = clampInt(f.meter - (move.meterCost || SUPER_MAX_METER), 0, SUPER_MAX_METER);
    f.superCinematicFrames = move.totalCinematic;
    f.superCinematicId = move.id;
    f.superCinematicStart = simFrame;

    state.superFreeze = {
      active: true,
      owner: f.id,
      superId: move.id,
      startFrame: simFrame,
      duration: move.freezeFrames,
      elapsed: 0,
      totalCinematic: move.totalCinematic,
    };

    events.push(
      makeEvent(simFrame, 'sfx', 'super_flash', f.id, move.id, 0, {
        charId: f.charId,
      })
    );
    events.push(
      makeEvent(simFrame, 'vfx', 'super_flash_ring', f.id, move.id, 0, {
        x: f.x / FP,
        y: f.y / FP + 64,
        facing: f.facing,
        charId: f.charId,
        duration: 38,
      })
    );
    events.push(
      makeEvent(simFrame, 'super', 'super_start', f.id, move.id, 0, {
        charId: f.charId,
        freezeFrames: move.freezeFrames,
        totalCinematic: move.totalCinematic,
      })
    );
  } else if (move.whiffSfx) {
    events.push(makeEvent(simFrame, 'sfx', move.whiffSfx, f.id, move.id, 0));
    if (move.kind === 'special') {
      events.push(
        makeEvent(simFrame, 'vfx', 'special_burst', f.id, move.id, 0, {
          x: f.x / FP + f.facing * 24,
          y: f.y / FP + 56,
          facing: f.facing,
          charId: f.charId,
          duration: 14,
        })
      );
    }
  }

  return true;
}

function isGuardingAttack(defender, defenderDir, guardHeight) {
  if (guardHeight === GUARD_UNBLOCKABLE) return false;
  if (defender.y > 0) return false;
  if (
    defender.state !== STATE_IDLE &&
    defender.state !== STATE_WALK_B &&
    defender.state !== STATE_CROUCH &&
    defender.state !== STATE_BLOCKSTUN
  ) {
    return false;
  }
  const holdingBack = defenderDir === 4 || defenderDir === 1;
  if (!holdingBack) return false;

  const isCrouchGuard = defenderDir === 1;
  if (guardHeight === GUARD_LOW) return isCrouchGuard;
  if (guardHeight === GUARD_OVERHEAD) return !isCrouchGuard;
  return true; // GUARD_HIGH blocked by both 4 and 1
}

function applyHitOrBlock(state, attacker, defender, defenderDir, hitInfo, events) {
  const simFrame = state.frame;
  const {
    moveId,
    hitIndex,
    damage,
    chip,
    hitstun,
    blockstun,
    hitstop,
    guard,
    pushback,
    meterGain,
    initialScale,
    knockdown,
    launchVx,
    launchVy,
    isSuper,
    isFinalHit,
    sfx,
    impactX,
    impactY,
    isProjectile,
  } = hitInfo;

  // Check if blocked
  const blocked = isGuardingAttack(defender, defenderDir, guard);
  const attackerDir = attacker.facing;

  if (blocked) {
    if (!isProjectile) attacker.moveBlocked = 1;
    defender.state = STATE_BLOCKSTUN;
    defender.stateFrame = 0;
    defender.moveId = '';
    defender.stunFrames = blockstun;
    defender.vx = (-defender.facing * toFP(Math.max(2.5, pushback / 9))) | 0;

    // Chip damage (never KOs — leaves at least 1 HP!)
    if (chip > 0 && defender.hp > 1) {
      defender.hp = Math.max(1, defender.hp - chip);
    }

    // Meter gain on block
    if (meterGain > 0) {
      attacker.meter = clampInt(attacker.meter + Math.floor(meterGain * 0.65), 0, SUPER_MAX_METER);
      defender.meter = clampInt(defender.meter + Math.floor(meterGain * 0.55), 0, SUPER_MAX_METER);
    }

    // Corner pushback to attacker if defender is pinned
    const nearLeft = defender.x <= STAGE_LEFT + toFP(20);
    const nearRight = defender.x >= STAGE_RIGHT - toFP(20);
    if (!isProjectile && ((attackerDir > 0 && nearRight) || (attackerDir < 0 && nearLeft))) {
      attacker.x = clampInt(attacker.x - attackerDir * toFP(pushback * 0.65), STAGE_LEFT, STAGE_RIGHT);
    } else {
      defender.x = clampInt(defender.x + attackerDir * toFP(pushback * 0.5), STAGE_LEFT, STAGE_RIGHT);
    }

    state.hitstop = Math.max(state.hitstop, Math.max(4, hitstop - 1));

    events.push(makeEvent(simFrame, 'sfx', 'block', attacker.id, moveId, hitIndex));
    events.push(
      makeEvent(simFrame, 'vfx', 'spark_block', attacker.id, moveId, hitIndex, {
        x: impactX / FP,
        y: impactY / FP,
        facing: attackerDir,
        duration: 14,
      })
    );
    return 'blocked';
  }

  // Check armor absorption (Tetsuo's heavy armored specials! Supers break armor!)
  if (
    !isSuper &&
    defender.state === STATE_ATTACK &&
    defender.armorHits > 0 &&
    defender.moveId
  ) {
    const defMove = getMove(defender.charId, defender.moveId);
    if (
      defMove &&
      defMove.armor &&
      defender.moveFrame >= defMove.armor.start &&
      defender.moveFrame <= defMove.armor.end
    ) {
      defender.armorHits--;
      const armorDmg = Math.max(1, Math.floor(damage * 0.45));
      defender.hp = Math.max(1, defender.hp - armorDmg);
      if (!isProjectile) attacker.moveConnected = 1;
      state.hitstop = Math.max(state.hitstop, Math.max(5, hitstop));
      events.push(makeEvent(simFrame, 'sfx', 'armor_hit', attacker.id, moveId, hitIndex));
      events.push(
        makeEvent(simFrame, 'vfx', 'spark_armor', attacker.id, moveId, hitIndex, {
          x: impactX / FP,
          y: impactY / FP,
          facing: attackerDir,
          duration: 16,
        })
      );
      return 'armored';
    }
  }

  // Clean Hit!
  if (!isProjectile) attacker.moveConnected = 1;

  if (defender.comboCount === 0) {
    defender.comboInitialScale = initialScale || 100;
    defender.comboDamage = 0;
  }
  const scaledDmg = computeScaledDamage(damage, defender, isSuper);
  defender.comboCount++;
  defender.comboDamage += scaledDmg;
  defender.hp = Math.max(0, defender.hp - scaledDmg);

  // Hitstun decay on long combos
  const decay = defender.comboCount >= 8 ? 3 : defender.comboCount >= 5 ? 1 : 0;
  const effHitstun = Math.max(8, hitstun - decay);

  // Meter gain on hit (both attacker & defender gain meter so Supers happen actively!)
  if (meterGain > 0) {
    attacker.meter = clampInt(attacker.meter + meterGain, 0, SUPER_MAX_METER);
    defender.meter = clampInt(defender.meter + Math.floor(meterGain * 0.72), 0, SUPER_MAX_METER);
  } else if (isSuper) {
    defender.meter = clampInt(defender.meter + 26, 0, SUPER_MAX_METER);
  }

  const shouldKnockdown = (knockdown && isFinalHit) || defender.hp <= 0;

  if (defender.hp <= 0) {
    defender.state = STATE_KO;
    defender.stateFrame = 0;
    defender.moveId = '';
    defender.vx = (attackerDir * toFP(6.5)) | 0;
    defender.vy = toFP(10.0);
    state.hitstop = Math.max(state.hitstop, 16);
  } else if (shouldKnockdown || defender.y > 0) {
    defender.state = STATE_HITSTUN;
    defender.stateFrame = 0;
    defender.moveId = '';
    defender.stunFrames = Math.max(effHitstun, 24);
    defender.vx = (attackerDir * toFP(launchVx || 4.2)) | 0;
    defender.vy = toFP(launchVy || 7.6);
    if (defender.y === 0) defender.y = toFP(2);
    state.hitstop = Math.max(state.hitstop, hitstop);
  } else {
    defender.state = STATE_HITSTUN;
    defender.stateFrame = 0;
    defender.moveId = '';
    defender.stunFrames = effHitstun;
    defender.vx = (attackerDir * toFP(Math.max(2.8, pushback / 8))) | 0;
    state.hitstop = Math.max(state.hitstop, hitstop);
  }

  // Corner pushback on attacker
  const nearLeft = defender.x <= STAGE_LEFT + toFP(20);
  const nearRight = defender.x >= STAGE_RIGHT - toFP(20);
  if (!isProjectile && ((attackerDir > 0 && nearRight) || (attackerDir < 0 && nearLeft))) {
    attacker.x = clampInt(attacker.x - attackerDir * toFP(pushback * 0.55), STAGE_LEFT, STAGE_RIGHT);
  }

  const sparkKind = isSuper ? 'spark_super' : damage >= 100 ? 'spark_heavy' : damage >= 65 ? 'spark_med' : 'spark_light';
  events.push(makeEvent(simFrame, 'sfx', sfx || 'hit_med', attacker.id, moveId, hitIndex));
  events.push(
    makeEvent(simFrame, 'vfx', sparkKind, attacker.id, moveId, hitIndex, {
      x: impactX / FP,
      y: impactY / FP,
      facing: attackerDir,
      charId: attacker.charId,
      intensity: isSuper ? 1.5 : damage >= 100 ? 1.25 : 0.9,
      duration: isSuper ? 22 : damage >= 100 ? 18 : 13,
    })
  );

  if (defender.hp <= 0 && state.roundPhase === ROUND_FIGHT) {
    triggerKO(state, attacker.id, events);
  }

  return 'hit';
}

function triggerKO(state, winnerId, events) {
  state.roundPhase = ROUND_KO_SLOW;
  state.phaseTimer = ROUND_KO_FRAMES;
  state.winner = winnerId;
  if (winnerId === 0 || winnerId === 1) {
    state.scores[winnerId]++;
  }
  events.push(makeEvent(state.frame, 'sfx', 'ko', winnerId >= 0 ? winnerId : 0, 'KO', 0));
  events.push(
    makeEvent(state.frame, 'vfx', 'ko_burst', winnerId >= 0 ? winnerId : 0, 'KO', 0, {
      x: (state.fighters[0].x + state.fighters[1].x) / (2 * FP),
      y: 110,
      facing: 1,
      duration: 36,
    })
  );
}

function updateFighterAction(state, f, opp, input, oppInput, events) {
  const ch = getCharacter(f.charId);
  const simFrame = state.frame;
  f.stateFrame++;

  if (f.invulnFrames > 0) f.invulnFrames--;
  if (f.superCinematicFrames > 0) {
    f.superCinematicFrames--;
    if (f.superCinematicFrames === 0) {
      f.superCinematicId = '';
      f.superCinematicStart = -1;
    }
  }

  // Passive slow meter trickle during active fight to keep pacing exciting
  if (state.roundPhase === ROUND_FIGHT && (simFrame & 7) === 0 && f.meter < SUPER_MAX_METER) {
    f.meter = clampInt(f.meter + 3, 0, SUPER_MAX_METER);
  }

  // Handle states
  switch (f.state) {
    case STATE_KO:
    case STATE_VICTORY:
      break;

    case STATE_THROW_HOLD: {
      // Throw animation: check defender throw tech during initial 7 frames!
      if (f.stateFrame <= THROW_TECH_WINDOW && isThrowInput(opp, oppInput.pressedBtn)) {
        // Throw Tech! Both push back cleanly
        f.state = STATE_THROW_TECH;
        f.stateFrame = 0;
        f.moveId = '';
        f.vx = (-f.facing * toFP(7.0)) | 0;
        opp.state = STATE_THROW_TECH;
        opp.stateFrame = 0;
        opp.moveId = '';
        opp.vx = (-opp.facing * toFP(7.0)) | 0;
        state.hitstop = 8;
        events.push(makeEvent(simFrame, 'sfx', 'throw_tech', f.id, 'THROW_TECH', 0));
        events.push(
          makeEvent(simFrame, 'vfx', 'spark_tech', f.id, 'THROW_TECH', 0, {
            x: (f.x + opp.x) / (2 * FP),
            y: 74,
            facing: f.facing,
            duration: 18,
          })
        );
        return;
      }
      // Lock opponent in front during throw hold
      opp.x = clampInt(f.x + f.facing * toFP(52), STAGE_LEFT, STAGE_RIGHT);
      opp.y = f.stateFrame > 8 ? toFP(26) : toFP(12);
      if (f.stateFrame === 14) {
        const move = getMove(f.charId, 'THROW');
        const dmg = move ? move.damage : 120;
        opp.hp = Math.max(0, opp.hp - dmg);
        opp.comboCount = 1;
        opp.comboDamage = dmg;
        f.meter = clampInt(f.meter + 90, 0, SUPER_MAX_METER);
        opp.meter = clampInt(opp.meter + 65, 0, SUPER_MAX_METER);
        opp.state = opp.hp <= 0 ? STATE_KO : STATE_HITSTUN;
        opp.stateFrame = 0;
        opp.stunFrames = 32;
        opp.vx = (f.facing * toFP(6.8)) | 0;
        opp.vy = toFP(8.2);
        opp.y = toFP(16);
        state.hitstop = 10;
        events.push(makeEvent(simFrame, 'sfx', 'throw_hit', f.id, 'THROW', 0));
        events.push(
          makeEvent(simFrame, 'vfx', 'spark_heavy', f.id, 'THROW', 0, {
            x: opp.x / FP,
            y: 42,
            facing: f.facing,
            charId: f.charId,
            intensity: 1.3,
            duration: 18,
          })
        );
        if (opp.hp <= 0 && state.roundPhase === ROUND_FIGHT) {
          triggerKO(state, f.id, events);
        }
      }
      if (f.stateFrame >= 24) {
        f.state = STATE_IDLE;
        f.stateFrame = 0;
        f.moveId = '';
      }
      return;
    }

    case STATE_THROWN:
      return;

    case STATE_THROW_TECH:
      f.vx = ((f.vx * 82) / 100) | 0;
      if (f.stateFrame >= 16) {
        f.state = STATE_IDLE;
        f.stateFrame = 0;
        f.vx = 0;
      }
      return;

    case STATE_HITSTUN: {
      if (f.y === 0) {
        f.vx = ((f.vx * 82) / 100) | 0;
        if (f.stunFrames > 0) f.stunFrames--;
        if (f.stunFrames <= 0) {
          f.state = STATE_IDLE;
          f.stateFrame = 0;
          f.vx = 0;
          f.comboCount = 0;
          f.comboDamage = 0;
        }
      }
      return;
    }

    case STATE_BLOCKSTUN: {
      f.vx = ((f.vx * 82) / 100) | 0;
      if (f.stunFrames > 0) f.stunFrames--;
      if (f.stunFrames <= 0) {
        f.state = STATE_IDLE;
        f.stateFrame = 0;
        f.vx = 0;
      }
      return;
    }

    case STATE_KNOCKDOWN: {
      f.vx = ((f.vx * 78) / 100) | 0;
      if (f.stateFrame >= 26) {
        f.state = STATE_WAKEUP;
        f.stateFrame = 0;
        f.invulnFrames = 14;
        f.vx = 0;
        f.comboCount = 0;
        f.comboDamage = 0;
      }
      return;
    }

    case STATE_WAKEUP: {
      if (f.stateFrame >= 12) {
        f.state = STATE_IDLE;
        f.stateFrame = 0;
      }
      return;
    }

    case STATE_PREJUMP: {
      f.vx = 0;
      if (f.stateFrame >= ch.prejump) {
        f.state = STATE_AIR;
        f.stateFrame = 0;
        f.vy = toFP(ch.jumpVy);
        if (f.jumpDir > 0) f.vx = (f.facing * toFP(ch.jumpVxF)) | 0;
        else if (f.jumpDir < 0) f.vx = (f.facing * toFP(ch.jumpVxB)) | 0;
        else f.vx = 0;
        f.y = toFP(2);
        events.push(makeEvent(simFrame, 'sfx', 'jump', f.id, 'JUMP', 0));
        events.push(
          makeEvent(simFrame, 'vfx', 'dust_puff', f.id, 'JUMP', 0, {
            x: f.x / FP,
            y: 4,
            facing: f.facing,
            duration: 12,
          })
        );
      }
      return;
    }

    case STATE_LAND: {
      f.vx = 0;
      if (f.stateFrame >= ch.landFrames) {
        f.state = STATE_IDLE;
        f.stateFrame = 0;
      }
      return;
    }

    case STATE_ATTACK: {
      const move = getMove(f.charId, f.moveId);
      if (!move) {
        f.state = STATE_IDLE;
        f.moveId = '';
        return;
      }

      // Check cancels (Chain, Special, Super) using pressed OR buffered buttons!
      if (state.roundPhase === ROUND_FIGHT) {
        const allow = getCancelAllow(f);
        const btnSource = input.pressedBtn || f.bufferedBits;
        if (btnSource && (allow.super || allow.special || allow.chainOnly)) {
          const isCrouch = input.dir === 1 || input.dir === 2 || input.dir === 3;
          const cancelMove = resolveCommandMove(f, btnSource, f.y > 0, isCrouch, allow);
          if (cancelMove && cancelMove !== f.moveId) {
            startMove(state, f, cancelMove, events);
            return;
          }
        }
      }

      f.moveFrame++;

      // Move-specific velocity curves (advancing slashes, DP launches, shoulder charges)
      if (move.velX) {
        if (f.moveFrame >= move.velX.start && f.moveFrame <= move.velX.end) {
          f.vx = (f.facing * toFP(move.velX.v)) | 0;
        } else if (f.y === 0) {
          f.vx = ((f.vx * 72) / 100) | 0;
        }
      } else if (f.y === 0) {
        f.vx = ((f.vx * 75) / 100) | 0;
      }

      if (move.velY && f.moveFrame === move.velY.frame) {
        f.vy = toFP(move.velY.v);
        if (f.y === 0) f.y = toFP(2);
      }

      // Projectile spawn frame
      if (move.spawnProjectile && f.moveFrame === move.spawnProjectile.frame) {
        const sp = move.spawnProjectile;
        const projId = state.nextProjId++;
        state.projectiles.push({
          id: projId,
          owner: f.id,
          kind: sp.kind,
          x: (f.x + f.facing * toFP(sp.offsetX)) | 0,
          y: (f.y + toFP(sp.offsetY)) | 0,
          vx: (f.facing * toFP(sp.vx)) | 0,
          vy: 0,
          facing: f.facing,
          life: sp.life,
          hitsLeft: sp.hits,
          hitCooldown: 0,
          damage: sp.damage,
          hitstun: sp.hitstun,
          blockstun: sp.blockstun,
          hitstop: sp.hitstop,
          pushback: sp.pushback,
          chipDamage: sp.chip,
          w: toFP(sp.w),
          h: toFP(sp.h),
          isSuper: false,
          hitIndex: 0,
        });
        events.push(
          makeEvent(simFrame, 'vfx', 'proj_muzzle', f.id, `${move.id}_p${projId}`, 0, {
            x: (f.x + f.facing * toFP(sp.offsetX)) / FP,
            y: (f.y + toFP(sp.offsetY)) / FP,
            facing: f.facing,
            charId: f.charId,
            duration: 12,
          })
        );
      }

      // Finish move
      const total = getMoveTotalFrames(move);
      if (f.moveFrame >= total) {
        f.moveId = '';
        f.moveFrame = 0;
        f.armorHits = 0;
        f.state = f.y > 0 ? STATE_AIR : STATE_IDLE;
        f.stateFrame = 0;
        if (f.y === 0) f.vx = 0;
      }
      return;
    }

    case STATE_AIR: {
      // Allow air normals once per jump (from buffered or pressed)
      if (state.roundPhase === ROUND_FIGHT) {
        const btnSource = input.pressedBtn || f.bufferedBits;
        if (btnSource) {
          const airMove = resolveCommandMove(f, btnSource, true, false, {
            super: false,
            special: false,
            throw: false,
            normal: true,
            chainOnly: false,
          });
          if (airMove) {
            startMove(state, f, airMove, events);
            return;
          }
        }
      }
      return;
    }

    default:
      break;
  }

  // Neutral grounded states (IDLE, WALK_F, WALK_B, CROUCH)
  if (!canActFreely(f)) return;

  // Auto-face opponent when grounded & idle/walking/crouching
  if (opp.x > f.x + toFP(4)) f.facing = 1;
  else if (opp.x < f.x - toFP(4)) f.facing = -1;

  if (state.roundPhase !== ROUND_FIGHT) {
    f.state = STATE_IDLE;
    f.vx = 0;
    return;
  }

  // Check attack / special / super / throw commands (using pressed OR buffered buttons)
  const dir = input.dir;
  const isCrouch = dir === 1 || dir === 2 || dir === 3;
  const btnSource = input.pressedBtn || f.bufferedBits;
  if (btnSource) {
    const moveId = resolveCommandMove(f, btnSource, false, isCrouch, {
      super: true,
      special: true,
      throw: true,
      normal: true,
      chainOnly: false,
    });
    if (moveId) {
      startMove(state, f, moveId, events);
      return;
    }
  }

  // Jump initiation
  if (dir === 7 || dir === 8 || dir === 9) {
    f.state = STATE_PREJUMP;
    f.stateFrame = 0;
    f.vx = 0;
    f.jumpDir = dir === 9 ? 1 : dir === 7 ? -1 : 0;
    return;
  }

  // Crouch
  if (isCrouch) {
    f.state = STATE_CROUCH;
    f.vx = 0;
    return;
  }

  // Walk Forward / Backward
  if (dir === 6) {
    f.state = STATE_WALK_F;
    f.vx = (f.facing * toFP(ch.walkF)) | 0;
    return;
  }
  if (dir === 4) {
    f.state = STATE_WALK_B;
    f.vx = (-f.facing * toFP(ch.walkB)) | 0;
    return;
  }

  f.state = STATE_IDLE;
  f.vx = 0;
}

function integratePhysics(state, f, events) {
  const ch = getCharacter(f.charId);
  f.x = clampInt((f.x + f.vx) | 0, STAGE_LEFT, STAGE_RIGHT);

  if (f.y > 0 || f.vy !== 0) {
    f.y = (f.y + f.vy) | 0;
    f.vy = (f.vy - toFP(ch.gravity)) | 0;
    if (f.y <= 0) {
      f.y = 0;
      f.vy = 0;
      if (f.state === STATE_HITSTUN) {
        // Hard knockdown on ground impact after air hit / launch!
        f.state = STATE_KNOCKDOWN;
        f.stateFrame = 0;
        f.vx = (f.vx / 2) | 0;
        events.push(makeEvent(state.frame, 'sfx', 'land', f.id, 'KD_LAND', 0));
        events.push(
          makeEvent(state.frame, 'vfx', 'dust_puff', f.id, 'KD_LAND', 0, {
            x: f.x / FP,
            y: 4,
            facing: f.facing,
            duration: 16,
          })
        );
      } else if (f.state === STATE_KO) {
        f.vx = ((f.vx * 55) / 100) | 0;
      } else if (f.state === STATE_AIR) {
        f.state = STATE_LAND;
        f.stateFrame = 0;
        f.vx = 0;
        events.push(makeEvent(state.frame, 'sfx', 'land', f.id, 'LAND', 0));
      } else if (f.state === STATE_ATTACK) {
        const move = getMove(f.charId, f.moveId);
        if (move && move.air) {
          // Cancel air normal into landing recovery
          f.state = STATE_LAND;
          f.stateFrame = 0;
          f.moveId = '';
          f.moveFrame = 0;
          f.vx = 0;
          events.push(makeEvent(state.frame, 'sfx', 'land', f.id, 'AIR_LAND', 0));
        }
      }
    }
  }
}

function resolvePushboxesAndLeash(state) {
  const f0 = state.fighters[0];
  const f1 = state.fighters[1];

  // Pushbox collision separation
  if (f0.state !== STATE_THROW_HOLD && f1.state !== STATE_THROW_HOLD) {
    const b0 = getPushboxFP(f0);
    const b1 = getPushboxFP(f1);
    if (boxesOverlap(b0, b1)) {
      const overlapX = Math.min(b0.x2, b1.x2) - Math.max(b0.x1, b1.x1);
      if (overlapX > 0) {
        const half = ((overlapX + 1) >> 1) | 0;
        if (f0.x < f1.x || (f0.x === f1.x && f0.facing >= 0)) {
          f0.x = clampInt(f0.x - half, STAGE_LEFT, STAGE_RIGHT);
          f1.x = clampInt(f1.x + half, STAGE_LEFT, STAGE_RIGHT);
          // Corner resolve if one was pinned
          const b0b = getPushboxFP(f0);
          const b1b = getPushboxFP(f1);
          const rem = Math.min(b0b.x2, b1b.x2) - Math.max(b0b.x1, b1b.x1);
          if (rem > 0) {
            if (f0.x <= STAGE_LEFT) f1.x = clampInt(f1.x + rem, STAGE_LEFT, STAGE_RIGHT);
            else if (f1.x >= STAGE_RIGHT) f0.x = clampInt(f0.x - rem, STAGE_LEFT, STAGE_RIGHT);
          }
        } else {
          f1.x = clampInt(f1.x - half, STAGE_LEFT, STAGE_RIGHT);
          f0.x = clampInt(f0.x + half, STAGE_LEFT, STAGE_RIGHT);
          const b0b = getPushboxFP(f0);
          const b1b = getPushboxFP(f1);
          const rem = Math.min(b0b.x2, b1b.x2) - Math.max(b0b.x1, b1b.x1);
          if (rem > 0) {
            if (f1.x <= STAGE_LEFT) f0.x = clampInt(f0.x + rem, STAGE_LEFT, STAGE_RIGHT);
            else if (f0.x >= STAGE_RIGHT) f1.x = clampInt(f1.x - rem, STAGE_LEFT, STAGE_RIGHT);
          }
        }
      }
    }
  }

  // Max camera separation leash
  const dist = absInt(f1.x - f0.x);
  if (dist > MAX_FIGHTER_SEPARATION) {
    const excess = ((dist - MAX_FIGHTER_SEPARATION + 1) >> 1) | 0;
    if (f0.x < f1.x) {
      f0.x = clampInt(f0.x + excess, STAGE_LEFT, STAGE_RIGHT);
      f1.x = clampInt(f1.x - excess, STAGE_LEFT, STAGE_RIGHT);
    } else {
      f0.x = clampInt(f0.x - excess, STAGE_LEFT, STAGE_RIGHT);
      f1.x = clampInt(f1.x + excess, STAGE_LEFT, STAGE_RIGHT);
    }
  }
}

function resolveCombatHits(state, inputs, events) {
  const f0 = state.fighters[0];
  const f1 = state.fighters[1];

  // Check melee attacks & throws (simultaneous evaluation for fair trades!)
  const pendingHits = [];

  for (let i = 0; i < 2; i++) {
    const att = state.fighters[i];
    const def = state.fighters[1 - i];
    if (att.state !== STATE_ATTACK || !att.moveId) continue;

    const move = getMove(att.charId, att.moveId);
    if (!move) continue;

    // Throw check
    if (move.kind === 'throw') {
      if (att.moveHitCount > 0) continue;
      if (att.moveFrame < move.startup || att.moveFrame >= move.startup + move.active) continue;
      if (def.y > 0) continue;
      const defHurt = getHurtboxFP(def);
      if (!defHurt) continue;
      if (def.state === STATE_HITSTUN || def.state === STATE_BLOCKSTUN) continue;
      const dist = absInt(att.x - def.x);
      if (dist <= toFP(move.throwRange || 78)) {
        pendingHits.push({ type: 'throw', att, def, move });
      }
      continue;
    }

    const hb = getActiveHitboxFP(att);
    const hurt = getHurtboxFP(def);
    if (hb && hurt && boxesOverlap(hb, hurt)) {
      const impactX = ((Math.max(hb.x1, hurt.x1) + Math.min(hb.x2, hurt.x2)) >> 1) | 0;
      const impactY = ((Math.max(hb.y1, hurt.y1) + Math.min(hb.y2, hurt.y2)) >> 1) | 0;
      const hitIndex = getActiveHitIndex(att, move);
      if (hitIndex < 0) continue;
      const totalHits = move.multiHit ? move.multiHit.length : 1;
      const isFinalHit = hitIndex >= totalHits - 1;
      pendingHits.push({
        type: 'strike',
        att,
        def,
        defDir: inputs[1 - i].dir,
        move,
        hitIndex,
        isFinalHit,
        impactX,
        impactY,
      });
    }
  }

  // Handle simultaneous throw tech if both threw on same frame
  if (pendingHits.length === 2 && pendingHits[0].type === 'throw' && pendingHits[1].type === 'throw') {
    f0.state = STATE_THROW_TECH;
    f0.stateFrame = 0;
    f0.moveId = '';
    f0.vx = (-f0.facing * toFP(7.0)) | 0;
    f1.state = STATE_THROW_TECH;
    f1.stateFrame = 0;
    f1.moveId = '';
    f1.vx = (-f1.facing * toFP(7.0)) | 0;
    state.hitstop = 8;
    events.push(makeEvent(state.frame, 'sfx', 'throw_tech', 0, 'THROW_TECH', 0));
    events.push(
      makeEvent(state.frame, 'vfx', 'spark_tech', 0, 'THROW_TECH', 0, {
        x: (f0.x + f1.x) / (2 * FP),
        y: 74,
        facing: 1,
        duration: 18,
      })
    );
    return;
  }

  for (let i = 0; i < pendingHits.length; i++) {
    const h = pendingHits[i];
    if (h.type === 'throw') {
      if (h.att.state !== STATE_ATTACK) continue;
      h.att.moveHitCount = 1;
      h.att.state = STATE_THROW_HOLD;
      h.att.stateFrame = 0;
      h.att.vx = 0;
      h.def.state = STATE_THROWN;
      h.def.stateFrame = 0;
      h.def.moveId = '';
      h.def.vx = 0;
      h.def.vy = 0;
      h.def.facing = -h.att.facing;
      return;
    }
    h.att.moveHitCount = h.hitIndex + 1;
    const m = h.move;
    const isSuper = m.kind === 'super';
    applyHitOrBlock(
      state,
      h.att,
      h.def,
      h.defDir,
      {
        moveId: m.id,
        hitIndex: h.hitIndex,
        damage: m.damage,
        chip: m.chip || 0,
        hitstun: m.hitstun,
        blockstun: m.blockstun,
        hitstop: h.isFinalHit && m.finalHitstop ? m.finalHitstop : m.hitstop,
        guard: m.guard,
        pushback: h.isFinalHit && m.finalPushback ? m.finalPushback : m.pushback,
        meterGain: h.hitIndex === 0 ? m.meterGain : Math.floor((m.meterGain || 0) / 3),
        initialScale: m.initialScale,
        knockdown: Boolean(m.knockdown),
        launchVx: m.launchVx,
        launchVy: m.launchVy,
        isSuper,
        isFinalHit: h.isFinalHit,
        sfx: m.sfx,
        impactX: h.impactX,
        impactY: h.impactY,
        isProjectile: false,
      },
      events
    );
  }
}

function updateProjectiles(state, inputs, events) {
  const survivors = [];
  const projs = state.projectiles;

  // Projectile vs Projectile clash
  for (let i = 0; i < projs.length; i++) {
    const a = projs[i];
    if (a.hitsLeft <= 0 || a.life <= 0) continue;
    const ba = { x1: a.x - (a.w >> 1), x2: a.x + (a.w >> 1), y1: a.y - (a.h >> 1), y2: a.y + (a.h >> 1) };
    for (let j = i + 1; j < projs.length; j++) {
      const b = projs[j];
      if (b.owner === a.owner || b.hitsLeft <= 0 || b.life <= 0) continue;
      const bb = { x1: b.x - (b.w >> 1), x2: b.x + (b.w >> 1), y1: b.y - (b.h >> 1), y2: b.y + (b.h >> 1) };
      if (boxesOverlap(ba, bb)) {
        a.hitsLeft--;
        b.hitsLeft--;
        events.push(makeEvent(state.frame, 'sfx', 'block', a.owner, `clash_${a.id}_${b.id}`, 0));
        events.push(
          makeEvent(state.frame, 'vfx', 'spark_block', a.owner, `clash_${a.id}_${b.id}`, 0, {
            x: (a.x + b.x) / (2 * FP),
            y: (a.y + b.y) / (2 * FP),
            facing: 1,
            duration: 15,
          })
        );
      }
    }
  }

  for (let i = 0; i < projs.length; i++) {
    const p = projs[i];
    if (p.hitsLeft <= 0 || p.life <= 0) continue;
    p.x = (p.x + p.vx) | 0;
    p.y = (p.y + p.vy) | 0;
    p.life--;
    if (p.hitCooldown > 0) p.hitCooldown--;

    if (p.x < STAGE_LEFT - toFP(120) || p.x > STAGE_RIGHT + toFP(120) || p.life <= 0) {
      continue;
    }

    const oppIdx = 1 - p.owner;
    const att = state.fighters[p.owner];
    const def = state.fighters[oppIdx];
    const hurt = getHurtboxFP(def);
    const pb = { x1: p.x - (p.w >> 1), x2: p.x + (p.w >> 1), y1: p.y - (p.h >> 1), y2: p.y + (p.h >> 1) };

    if (p.hitCooldown === 0 && hurt && boxesOverlap(pb, hurt)) {
      const hitIdx = p.hitIndex++;
      p.hitsLeft--;
      p.hitCooldown = 5;
      applyHitOrBlock(
        state,
        att,
        def,
        inputs[oppIdx].dir,
        {
          moveId: `proj_${p.id}`,
          hitIndex: hitIdx,
          damage: p.damage,
          chip: p.chipDamage,
          hitstun: p.hitstun,
          blockstun: p.blockstun,
          hitstop: p.hitstop,
          guard: 0,
          pushback: p.pushback,
          meterGain: 45,
          initialScale: 90,
          knockdown: false,
          isSuper: p.isSuper,
          isFinalHit: p.hitsLeft <= 0,
          sfx: p.damage >= 100 ? 'hit_heavy' : 'hit_med',
          impactX: p.x,
          impactY: p.y,
          isProjectile: true,
        },
        events
      );
    }

    if (p.hitsLeft > 0 && p.life > 0) {
      survivors.push(p);
    }
  }

  state.projectiles = survivors;
}

// Pure deterministic single-frame 60Hz simulation step!
export function stepSimulation(state, rawInputP1, rawInputP2, options = null) {
  const events = [];
  const simFrame = state.frame;
  state.rng = stepSeed(state.rng);

  // Always record player input history (even during hitstop and super freeze for responsive buffering!)
  const in0 = recordInputHistory(state.fighters[0], rawInputP1);
  const in1 = recordInputHistory(state.fighters[1], rawInputP2);
  const inputs = [in0, in1];

  // 1. Canonical Super Freeze phase (gameplay freezes deterministically, cut-in plays!)
  if (state.superFreeze.active) {
    state.superFreeze.elapsed++;
    for (let i = 0; i < 2; i++) {
      if (state.fighters[i].superCinematicFrames > 0) {
        state.fighters[i].superCinematicFrames--;
      }
    }
    if (state.superFreeze.elapsed >= state.superFreeze.duration) {
      events.push(
        makeEvent(simFrame, 'super', 'super_release', state.superFreeze.owner, state.superFreeze.superId, 0)
      );
      state.superFreeze.active = false;
    }
    state.frame = simFrame + 1;
    return { frame: simFrame, events };
  }

  // 2. Hitstop freeze (impact pause — still preserves buffered inputs!)
  if (state.hitstop > 0) {
    state.hitstop--;
    state.frame = simFrame + 1;
    return { frame: simFrame, events };
  }

  // 3. Round phase management
  if (state.roundPhase === ROUND_INTRO) {
    state.phaseTimer--;
    if (state.phaseTimer <= 0) {
      state.roundPhase = ROUND_FIGHT;
    }
  } else if (state.roundPhase === ROUND_FIGHT) {
    if (state.roundTimer > 0) {
      state.roundTimer--;
      if (state.roundTimer === 0) {
        const f0 = state.fighters[0];
        const f1 = state.fighters[1];
        const p0Pct = Math.floor((f0.hp * 1000) / f0.maxHp);
        const p1Pct = Math.floor((f1.hp * 1000) / f1.maxHp);
        const winner = p0Pct > p1Pct ? 0 : p1Pct > p0Pct ? 1 : 2;
        triggerKO(state, winner, events);
      }
    }
  } else if (state.roundPhase === ROUND_KO_SLOW) {
    state.phaseTimer--;
    if (state.phaseTimer <= 0) {
      state.roundPhase = ROUND_OVER;
      state.phaseTimer = ROUND_OVER_FRAMES;
      if (state.winner === 0 || state.winner === 1) {
        state.fighters[state.winner].state = STATE_VICTORY;
        state.fighters[state.winner].stateFrame = 0;
      }
    }
  } else if (state.roundPhase === ROUND_OVER) {
    state.phaseTimer--;
    if (state.phaseTimer <= 0) {
      const matchDone = state.scores[0] >= 2 || state.scores[1] >= 2;
      const keepScores = !matchDone;
      if (!options || options.autoContinue !== false) {
        resetRoundState(state, keepScores);
      }
    }
  }

  // During KO slow-mo, advance physics every other frame for dramatic arcade slow-mo!
  const slowSkip = state.roundPhase === ROUND_KO_SLOW && (simFrame & 1) === 1;
  if (!slowSkip) {
    updateFighterAction(state, state.fighters[0], state.fighters[1], in0, in1, events);
    if (!state.superFreeze.active) {
      updateFighterAction(state, state.fighters[1], state.fighters[0], in1, in0, events);
    }

    // If a Super Freeze just started on this frame, pause physics immediately
    if (!state.superFreeze.active) {
      integratePhysics(state, state.fighters[0], events);
      integratePhysics(state, state.fighters[1], events);
      resolvePushboxesAndLeash(state);
      if (state.roundPhase === ROUND_FIGHT) {
        resolveCombatHits(state, inputs, events);
        updateProjectiles(state, inputs, events);
      }
    }
  }

  state.frame = simFrame + 1;
  return { frame: simFrame, events };
}
