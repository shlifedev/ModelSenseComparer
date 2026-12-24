(function (root) {
  'use strict';

  const RBF = (root.RBF = root.RBF || {});
  const { C, FIGHTERS, Input } = RBF;
  const { SUB, STAGE_MIN_X, STAGE_MAX_X, FLOOR_Y, ROUND_FRAMES, MAX_ROUNDS_TO_WIN, INTRO_FRAMES, KO_FRAMES, ROUND_OVER_FRAMES, MATCH_OVER_FRAMES, MAX_METER, INPUT_BUFFER_LEN, BUTTON_BUFFER_FRAMES, BTN, STATE, COMBO_SCALING } = C;

  const FIGHTER_IDS = ['kaze', 'kraig'];

  function createFighter(slot, fighterId) {
    const def = FIGHTERS[fighterId];
    const isP1 = slot === 0;
    const startX = isP1 ? 300 * SUB : 660 * SUB;
    return {
      slot,
      fighterId,
      x: startX,
      y: FLOOR_Y * SUB,
      vx: 0,
      vy: 0,
      facing: isP1 ? 1 : -1,
      hp: def.maxHp,
      maxHp: def.maxHp,
      displayHp: def.maxHp,
      meter: 0,
      state: STATE.IDLE,
      stateFrame: 0,
      moveId: '',
      moveFrame: 0,
      hitFlags: 0, // bitmask for multi-hit indices already struck
      moveHasHit: 0, // 0 none, 1 hit, 2 block
      armorHitsLeft: 0,
      stunFrames: 0,
      knockdownDir: 1,
      comboCount: 0,
      comboDamage: 0,
      comboTimer: 0,
      lastScale: 100,
      throwTechTimer: 0,
      prevInput: 0,
      dirHist: new Array(INPUT_BUFFER_LEN).fill(5),
      bufAtk: 0, // buffered attack button mask
      bufAtkAge: 99,
      bufThrow: 0,
      bufThrowAge: 99,
      bufSuper: 0,
      bufSuperAge: 99,
      superStartFrame: -1,
      superDuration: 0,
      lastMoveId: '',
      lastOnHit: 0,
      lastOnBlock: 0,
      roundsWon: 0,
      flashFrames: 0,
    };
  }

  function createInitialState(opts) {
    const o = opts || {};
    const p1Id = o.p1Id || 'kaze';
    const p2Id = o.p2Id || 'kraig';
    const autoLoop = o.autoLoop !== undefined ? !!o.autoLoop : true;
    const startImmediately = !!o.startImmediately;
    return {
      frame: 0,
      round: 1,
      roundTimer: ROUND_FRAMES,
      phase: startImmediately ? 'fight' : 'intro', // intro | fight | ko | round_over | match_over
      phaseTimer: startImmediately ? 0 : INTRO_FRAMES,
      winner: -1, // -1 none, 0 p1, 1 p2, 2 draw
      hitstop: 0,
      superFlash: 0, // remaining superfreeze frames
      superOwner: -1,
      superStartFrame: -1,
      superDuration: 0,
      superMoveId: '',
      autoLoop: autoLoop ? 1 : 0,
      eventSeq: 0,
      nextProjId: 1,
      rng: 0x13579bdf >>> 0,
      fighters: [createFighter(0, p1Id), createFighter(1, p2Id)],
      projectiles: [],
      shakeFrames: 0,
      shakeMag: 0,
      lastCalloutText: '',
      lastCalloutOwner: -1,
      lastCalloutFrame: -999,
    };
  }

  function cloneFighter(f) {
    return {
      slot: f.slot,
      fighterId: f.fighterId,
      x: f.x,
      y: f.y,
      vx: f.vx,
      vy: f.vy,
      facing: f.facing,
      hp: f.hp,
      maxHp: f.maxHp,
      displayHp: f.displayHp,
      meter: f.meter,
      state: f.state,
      stateFrame: f.stateFrame,
      moveId: f.moveId,
      moveFrame: f.moveFrame,
      hitFlags: f.hitFlags,
      moveHasHit: f.moveHasHit,
      armorHitsLeft: f.armorHitsLeft,
      stunFrames: f.stunFrames,
      knockdownDir: f.knockdownDir,
      comboCount: f.comboCount,
      comboDamage: f.comboDamage,
      comboTimer: f.comboTimer,
      lastScale: f.lastScale,
      throwTechTimer: f.throwTechTimer,
      prevInput: f.prevInput,
      dirHist: f.dirHist.slice(),
      bufAtk: f.bufAtk,
      bufAtkAge: f.bufAtkAge,
      bufThrow: f.bufThrow,
      bufThrowAge: f.bufThrowAge,
      bufSuper: f.bufSuper,
      bufSuperAge: f.bufSuperAge,
      superStartFrame: f.superStartFrame,
      superDuration: f.superDuration,
      lastMoveId: f.lastMoveId,
      lastOnHit: f.lastOnHit,
      lastOnBlock: f.lastOnBlock,
      roundsWon: f.roundsWon,
      flashFrames: f.flashFrames,
    };
  }

  function saveState(s) {
    return {
      frame: s.frame,
      round: s.round,
      roundTimer: s.roundTimer,
      phase: s.phase,
      phaseTimer: s.phaseTimer,
      winner: s.winner,
      hitstop: s.hitstop,
      superFlash: s.superFlash,
      superOwner: s.superOwner,
      superStartFrame: s.superStartFrame,
      superDuration: s.superDuration,
      superMoveId: s.superMoveId,
      autoLoop: s.autoLoop,
      eventSeq: s.eventSeq,
      nextProjId: s.nextProjId,
      rng: s.rng,
      fighters: [cloneFighter(s.fighters[0]), cloneFighter(s.fighters[1])],
      projectiles: s.projectiles.map((p) => ({
        id: p.id,
        owner: p.owner,
        type: p.type,
        x: p.x,
        y: p.y,
        vx: p.vx,
        vy: p.vy,
        w: p.w,
        h: p.h,
        facing: p.facing,
        life: p.life,
        damage: p.damage,
        chipDamage: p.chipDamage,
        hitstun: p.hitstun,
        blockstun: p.blockstun,
        hitstop: p.hitstop,
        knockbackX: p.knockbackX,
        guardHeight: p.guardHeight,
      })),
      shakeFrames: s.shakeFrames,
      shakeMag: s.shakeMag,
      lastCalloutText: s.lastCalloutText,
      lastCalloutOwner: s.lastCalloutOwner,
      lastCalloutFrame: s.lastCalloutFrame,
    };
  }

  function loadState(target, snap) {
    target.frame = snap.frame;
    target.round = snap.round;
    target.roundTimer = snap.roundTimer;
    target.phase = snap.phase;
    target.phaseTimer = snap.phaseTimer;
    target.winner = snap.winner;
    target.hitstop = snap.hitstop;
    target.superFlash = snap.superFlash;
    target.superOwner = snap.superOwner;
    target.superStartFrame = snap.superStartFrame;
    target.superDuration = snap.superDuration;
    target.superMoveId = snap.superMoveId;
    target.autoLoop = snap.autoLoop;
    target.eventSeq = snap.eventSeq;
    target.nextProjId = snap.nextProjId;
    target.rng = snap.rng;
    target.fighters[0] = cloneFighter(snap.fighters[0]);
    target.fighters[1] = cloneFighter(snap.fighters[1]);
    target.projectiles = snap.projectiles.map((p) => ({
      id: p.id,
      owner: p.owner,
      type: p.type,
      x: p.x,
      y: p.y,
      vx: p.vx,
      vy: p.vy,
      w: p.w,
      h: p.h,
      facing: p.facing,
      life: p.life,
      damage: p.damage,
      chipDamage: p.chipDamage,
      hitstun: p.hitstun,
      blockstun: p.blockstun,
      hitstop: p.hitstop,
      knockbackX: p.knockbackX,
      guardHeight: p.guardHeight,
    }));
    target.shakeFrames = snap.shakeFrames;
    target.shakeMag = snap.shakeMag;
    target.lastCalloutText = snap.lastCalloutText;
    target.lastCalloutOwner = snap.lastCalloutOwner;
    target.lastCalloutFrame = snap.lastCalloutFrame;
  }

  // Dual 32-bit FNV-1a hash formatted as 16-hex-char string for zero-collision verification
  function hashState(s) {
    let h1 = 0x811c9dc5 | 0;
    let h2 = 0x9e3779b9 | 0;
    function mixInt(v) {
      const n = v | 0;
      h1 ^= n;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= (n + 0x7f4a7c15) | 0;
      h2 = Math.imul(h2, 0x85ebca6b);
      h2 ^= h2 >>> 13;
    }
    function mixStr(str) {
      for (let i = 0; i < str.length; i++) {
        mixInt(str.charCodeAt(i));
      }
      mixInt(0x2f);
    }

    mixInt(s.frame);
    mixInt(s.round);
    mixInt(s.roundTimer);
    mixStr(s.phase);
    mixInt(s.phaseTimer);
    mixInt(s.winner);
    mixInt(s.hitstop);
    mixInt(s.superFlash);
    mixInt(s.superOwner);
    mixInt(s.superStartFrame);
    mixInt(s.superDuration);
    mixStr(s.superMoveId);
    mixInt(s.nextProjId);
    mixInt(s.rng);
    mixInt(s.shakeFrames);
    mixInt(s.shakeMag);

    for (let i = 0; i < 2; i++) {
      const f = s.fighters[i];
      mixStr(f.fighterId);
      mixInt(f.x);
      mixInt(f.y);
      mixInt(f.vx);
      mixInt(f.vy);
      mixInt(f.facing);
      mixInt(f.hp);
      mixInt(f.meter);
      mixInt(f.state);
      mixInt(f.stateFrame);
      mixStr(f.moveId);
      mixInt(f.moveFrame);
      mixInt(f.hitFlags);
      mixInt(f.moveHasHit);
      mixInt(f.armorHitsLeft);
      mixInt(f.stunFrames);
      mixInt(f.comboCount);
      mixInt(f.comboDamage);
      mixInt(f.comboTimer);
      mixInt(f.lastScale);
      mixInt(f.throwTechTimer);
      mixInt(f.prevInput);
      mixInt(f.bufAtk);
      mixInt(f.bufAtkAge);
      mixInt(f.bufThrow);
      mixInt(f.bufThrowAge);
      mixInt(f.bufSuper);
      mixInt(f.bufSuperAge);
      mixInt(f.superStartFrame);
      mixInt(f.superDuration);
      mixInt(f.roundsWon);
      mixInt(f.flashFrames);
      for (let j = f.dirHist.length - 12; j < f.dirHist.length; j++) {
        mixInt(f.dirHist[j]);
      }
    }

    mixInt(s.projectiles.length);
    for (let i = 0; i < s.projectiles.length; i++) {
      const p = s.projectiles[i];
      mixInt(p.id);
      mixInt(p.owner);
      mixStr(p.type);
      mixInt(p.x);
      mixInt(p.y);
      mixInt(p.vx);
      mixInt(p.vy);
      mixInt(p.w);
      mixInt(p.h);
      mixInt(p.facing);
      mixInt(p.life);
    }

    const u1 = (h1 >>> 0).toString(16).padStart(8, '0');
    const u2 = (h2 >>> 0).toString(16).padStart(8, '0');
    return u1 + u2;
  }

  function resetRound(s, isFullMatchReset) {
    const f0 = s.fighters[0];
    const f1 = s.fighters[1];
    const id0 = f0.fighterId;
    const id1 = f1.fighterId;
    const wins0 = isFullMatchReset ? 0 : f0.roundsWon;
    const wins1 = isFullMatchReset ? 0 : f1.roundsWon;
    const meter0 = isFullMatchReset ? 0 : Math.min(MAX_METER, Math.trunc(f0.meter * 0.4));
    const meter1 = isFullMatchReset ? 0 : Math.min(MAX_METER, Math.trunc(f1.meter * 0.4));

    s.fighters[0] = createFighter(0, id0);
    s.fighters[1] = createFighter(1, id1);
    s.fighters[0].roundsWon = wins0;
    s.fighters[1].roundsWon = wins1;
    s.fighters[0].meter = meter0;
    s.fighters[1].meter = meter1;

    s.round = isFullMatchReset ? 1 : s.round + 1;
    s.roundTimer = ROUND_FRAMES;
    s.phase = 'intro';
    s.phaseTimer = INTRO_FRAMES;
    s.winner = -1;
    s.hitstop = 0;
    s.superFlash = 0;
    s.superOwner = -1;
    s.superStartFrame = -1;
    s.superDuration = 0;
    s.superMoveId = '';
    s.projectiles = [];
    s.shakeFrames = 0;
    s.shakeMag = 0;
  }

  function emit(s, events, kind, actor, soundId, vfxType, x, y, extra) {
    if (!events) return;
    const seq = s.eventSeq++;
    const moveId = extra && extra.moveId ? extra.moveId : '';
    const key = `${s.frame}:${seq}:${kind}:${actor}:${moveId}`;
    events.push({
      key,
      frame: s.frame,
      seq,
      kind,
      actor,
      soundId: soundId || '',
      vfxType: vfxType || '',
      x: Math.trunc(x / SUB),
      y: Math.trunc(y / SUB),
      facing: extra && extra.facing !== undefined ? extra.facing : s.fighters[actor] ? s.fighters[actor].facing : 1,
      defender: extra && extra.defender !== undefined ? extra.defender : -1,
      intensity: extra && extra.intensity !== undefined ? extra.intensity : 1,
      moveId,
      superDuration: extra && extra.superDuration ? extra.superDuration : 0,
      label: extra && extra.label ? extra.label : kind,
    });
  }

  function getWorldBox(f, localBox) {
    const px = Math.trunc(f.x / SUB);
    const py = Math.trunc(f.y / SUB);
    const x1 = f.facing === 1 ? px + localBox.x : px - localBox.x - localBox.w;
    return { x: x1, y: py + localBox.y, w: localBox.w, h: localBox.h };
  }

  function getHurtbox(f) {
    const def = FIGHTERS[f.fighterId];
    if (f.state === STATE.ATTACK && def.moves[f.moveId] && def.moves[f.moveId].hurtbox) {
      return getWorldBox(f, def.moves[f.moveId].hurtbox);
    }
    if (f.y < FLOOR_Y * SUB || f.state === STATE.AIRBORNE) {
      return getWorldBox(f, def.hurtboxAir);
    }
    if (f.state === STATE.CROUCH) {
      return getWorldBox(f, def.hurtboxCrouch);
    }
    return getWorldBox(f, def.hurtboxStand);
  }

  function getActiveHitboxes(f) {
    if (f.state !== STATE.ATTACK) return [];
    const def = FIGHTERS[f.fighterId];
    const mv = def.moves[f.moveId];
    if (!mv) return [];
    const out = [];
    for (let i = 0; i < mv.hitboxes.length; i++) {
      const hb = mv.hitboxes[i];
      if (f.moveFrame >= hb.start && f.moveFrame <= hb.end) {
        const hitIdx = hb.hitIndex !== undefined ? hb.hitIndex : 0;
        if ((f.hitFlags & (1 << hitIdx)) === 0) {
          out.push({ hb, hitIdx, box: getWorldBox(f, hb) });
        }
      }
    }
    return out;
  }

  function getPushbox(f) {
    const def = FIGHTERS[f.fighterId];
    const px = Math.trunc(f.x / SUB);
    const py = Math.trunc(f.y / SUB);
    const hw = Math.trunc(def.pushW / 2);
    return { x: px - hw, y: py - def.pushH, w: def.pushW, h: def.pushH };
  }

  function getThrowBox(f) {
    const def = FIGHTERS[f.fighterId];
    const px = Math.trunc(f.x / SUB);
    const py = Math.trunc(f.y / SUB);
    const w = def.throwRange;
    const x1 = f.facing === 1 ? px : px - w;
    return { x: x1, y: py - 110, w, h: 108 };
  }

  function boxesOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function isGrounded(f) {
    return f.y >= FLOOR_Y * SUB;
  }

  function isBlocking(defender, attackerX, guardHeight) {
    if (guardHeight === 'unblockable') return false;
    if (!isGrounded(defender)) return false;
    const canBlockState =
      defender.state === STATE.IDLE ||
      defender.state === STATE.WALK_B ||
      defender.state === STATE.CROUCH ||
      defender.state === STATE.BLOCKSTUN;
    if (!canBlockState) return false;

    const dir = defender.dirHist[defender.dirHist.length - 1];
    const holdingBack = dir === 4 || dir === 1 || dir === 7;
    const holdingDownBack = dir === 1;
    // Also continue blocking same stance during blockstun if holding back
    if (!holdingBack) return false;

    if (guardHeight === 'high') {
      // Must stand block (4); crouch block (1) gets hit by overheads / jump attacks!
      return !holdingDownBack;
    }
    if (guardHeight === 'low') {
      // Must crouch block (1); stand block (4) gets hit by lows!
      return holdingDownBack;
    }
    // 'mid': either stand or crouch block succeeds
    return true;
  }

  function isInvulnerable(f) {
    if (f.state === STATE.WAKEUP || f.state === STATE.KNOCKDOWN || f.state === STATE.KO || f.state === STATE.THROWN) {
      return true;
    }
    if (f.state === STATE.ATTACK) {
      const mv = FIGHTERS[f.fighterId].moves[f.moveId];
      if (mv && mv.invuln && f.moveFrame >= mv.invuln.start && f.moveFrame <= mv.invuln.end) {
        return true;
      }
    }
    return false;
  }

  function hasArmor(f) {
    if (f.state === STATE.ATTACK && f.armorHitsLeft > 0) {
      const mv = FIGHTERS[f.fighterId].moves[f.moveId];
      if (mv && mv.armor && f.moveFrame >= mv.armor.start && f.moveFrame <= mv.armor.end) {
        return true;
      }
    }
    return false;
  }

  function addMeter(f, amt) {
    f.meter = Math.min(MAX_METER, f.meter + amt);
  }

  function setCallout(s, owner, text) {
    s.lastCalloutOwner = owner;
    s.lastCalloutText = text;
    s.lastCalloutFrame = s.frame;
  }

  function startMove(s, f, moveId, events, isCancel) {
    const def = FIGHTERS[f.fighterId];
    const mv = def.moves[moveId];
    if (!mv) return false;
    if (mv.meterCost > 0 && f.meter < mv.meterCost) return false;

    f.meter -= mv.meterCost;
    f.state = STATE.ATTACK;
    f.stateFrame = 0;
    f.moveId = moveId;
    f.moveFrame = 0;
    f.hitFlags = 0;
    f.moveHasHit = 0;
    f.armorHitsLeft = mv.armor ? mv.armor.hits : 0;
    f.lastMoveId = moveId;
    f.lastOnHit = mv.onHitAdv;
    f.lastOnBlock = mv.onBlockAdv;
    f.bufAtk = 0;
    f.bufAtkAge = 99;
    f.bufSuper = 0;
    f.bufSuperAge = 99;

    if (!mv.air) {
      f.vx = 0;
    }

    if (mv.meterGainWhiff > 0) {
      addMeter(f, mv.meterGainWhiff);
    }

    if (mv.category === 'super') {
      f.superStartFrame = s.frame;
      f.superDuration = mv.superDuration;
      s.superFlash = mv.superFlashFrames;
      s.superOwner = f.slot;
      s.superStartFrame = s.frame;
      s.superDuration = mv.superDuration;
      s.superMoveId = moveId;
      s.shakeFrames = 14;
      s.shakeMag = 6;
      setCallout(s, f.slot, isCancel ? 'SUPER CANCEL!' : def.superName);
      emit(s, events, 'super_start', f.slot, mv.sfx, 'super_cutin', f.x, f.y - 84 * SUB, {
        moveId,
        superDuration: mv.superDuration,
        intensity: 3,
        label: def.superName,
      });
    } else if (mv.category === 'special') {
      emit(s, events, 'special', f.slot, mv.sfx, mv.vfx, f.x + f.facing * 24 * SUB, f.y - 72 * SUB, {
        moveId,
        intensity: 2,
        label: isCancel ? `${mv.name} (CANCEL)` : mv.name,
      });
      if (isCancel) {
        setCallout(s, f.slot, 'SPECIAL CANCEL!');
      }
    } else {
      emit(s, events, 'whiff', f.slot, mv.sfx, '', f.x, f.y - 72 * SUB, {
        moveId,
        intensity: 1,
        label: mv.name,
      });
    }
    return true;
  }

  function resolveBufferedSpecialOrNormal(f, isAir, isCrouch, allowSuper, allowedSet) {
    const def = FIGHTERS[f.fighterId];
    const hasAtk = f.bufAtk !== 0 && f.bufAtkAge <= BUTTON_BUFFER_FRAMES;
    const hasSuperBtn = f.bufSuper !== 0 && f.bufSuperAge <= BUTTON_BUFFER_FRAMES;
    const canPick = (id) => {
      if (!allowedSet) return true;
      if (allowedSet.indexOf(id) !== -1) return true;
      const mv = def.moves[id];
      return mv && allowedSet.indexOf(mv.category) !== -1;
    };

    // Super check (button shortcut or 236236 + attack)
    if (allowSuper && f.meter >= def.moves.super.meterCost && canPick('super')) {
      if (hasSuperBtn || (hasAtk && Input.hasDoubleQCF(f.dirHist))) {
        return 'super';
      }
    }

    if (!hasAtk) return '';

    if (!isAir) {
      // Special priority: DP > QCB/HCF > QCF
      if (canPick('sp_dp') && Input.hasDP(f.dirHist)) return 'sp_dp';
      if (
        canPick('sp_qcb') &&
        (Input.hasQCB(f.dirHist) || (f.fighterId === 'kraig' && Input.hasHCF(f.dirHist)))
      ) {
        return 'sp_qcb';
      }
      if (canPick('sp_qcf') && Input.hasQCF(f.dirHist)) return 'sp_qcf';
    }

    // Normals
    const btn = f.bufAtk;
    if (isAir) {
      if (btn & BTN.HEAVY && canPick('j_h')) return 'j_h';
      if (btn & BTN.MEDIUM && canPick('j_m')) return 'j_m';
      if (btn & BTN.LIGHT && canPick('j_l')) return 'j_l';
    } else if (isCrouch) {
      if (btn & BTN.HEAVY && canPick('cr_h')) return 'cr_h';
      if (btn & BTN.MEDIUM && canPick('cr_m')) return 'cr_m';
      if (btn & BTN.LIGHT && canPick('cr_l')) return 'cr_l';
    } else {
      if (btn & BTN.HEAVY && canPick('st_h')) return 'st_h';
      if (btn & BTN.MEDIUM && canPick('st_m')) return 'st_m';
      if (btn & BTN.LIGHT && canPick('st_l')) return 'st_l';
    }
    return '';
  }

  function updateInputBuffers(f, inp) {
    const dir = Input.inputToNumpad(inp, f.facing);
    f.dirHist.shift();
    f.dirHist.push(dir);

    const pressed = inp & ~f.prevInput;
    f.prevInput = inp;

    if (pressed & (BTN.LIGHT | BTN.MEDIUM | BTN.HEAVY)) {
      // Remember highest priority button pressed on this frame
      f.bufAtk = pressed & (BTN.LIGHT | BTN.MEDIUM | BTN.HEAVY);
      f.bufAtkAge = 0;
    } else if (f.bufAtkAge < 99) {
      f.bufAtkAge++;
      if (f.bufAtkAge > BUTTON_BUFFER_FRAMES) f.bufAtk = 0;
    }

    // Throw = dedicated Throw OR L+M pressed simultaneously
    const lm = (inp & BTN.LIGHT) && (inp & BTN.MEDIUM) && (pressed & (BTN.LIGHT | BTN.MEDIUM));
    if ((pressed & BTN.THROW) || lm) {
      f.bufThrow = 1;
      f.bufThrowAge = 0;
    } else if (f.bufThrowAge < 99) {
      f.bufThrowAge++;
      if (f.bufThrowAge > BUTTON_BUFFER_FRAMES) f.bufThrow = 0;
    }

    if (pressed & BTN.SUPER) {
      f.bufSuper = 1;
      f.bufSuperAge = 0;
    } else if (f.bufSuperAge < 99) {
      f.bufSuperAge++;
      if (f.bufSuperAge > BUTTON_BUFFER_FRAMES) f.bufSuper = 0;
    }
  }

  function faceOpponent(a, b) {
    if (a.x < b.x) a.facing = 1;
    else if (a.x > b.x) a.facing = -1;
  }

  function updateFighterState(s, f, opp, events) {
    const def = FIGHTERS[f.fighterId];
    const dir = f.dirHist[f.dirHist.length - 1];
    const grounded = isGrounded(f);

    if (f.comboTimer > 0) {
      f.comboTimer--;
      if (f.comboTimer === 0 && opp.state !== STATE.HITSTUN && opp.state !== STATE.KNOCKDOWN && opp.state !== STATE.THROWN) {
        // Note: combo counter tracks hits LANDED by f on opp; reset handled on opp recovery
      }
    }
    if (f.throwTechTimer > 0) f.throwTechTimer--;
    if (f.flashFrames > 0) f.flashFrames--;

    // Smooth visual HP trailing drain (integer deterministic!)
    if (f.displayHp > f.hp) {
      const diff = f.displayHp - f.hp;
      f.displayHp = Math.max(f.hp, f.displayHp - Math.max(2, Math.trunc(diff / 8)));
    } else {
      f.displayHp = f.hp;
    }

    if (f.state === STATE.KO || f.state === STATE.VICTORY) {
      f.vx = Math.trunc((f.vx * 85) / 100);
      f.stateFrame++;
      return;
    }

    if (f.state === STATE.THROW_TECH) {
      f.stateFrame++;
      f.vx = Math.trunc((f.vx * 88) / 100);
      if (f.stateFrame >= 16) {
        f.state = STATE.IDLE;
        f.stateFrame = 0;
        f.vx = 0;
      }
      return;
    }

    if (f.state === STATE.THROWN) {
      f.stateFrame++;
      // Held during throw startup/cinematic then tossed
      if (f.stateFrame === 18) {
        const oppDef = FIGHTERS[opp.fighterId];
        const isCmdGrab = opp.moveId === 'sp_qcb';
        const dmg = isCmdGrab ? oppDef.moves.sp_qcb.damage : oppDef.throwDamage;
        const kbx = isCmdGrab ? oppDef.moves.sp_qcb.knockbackX : oppDef.throwKnockbackX;
        const kby = isCmdGrab ? oppDef.moves.sp_qcb.knockbackY : oppDef.throwKnockbackY;
        f.hp = Math.max(0, f.hp - dmg);
        f.vx = -f.facing * kbx;
        f.vy = kby;
        f.flashFrames = 10;
        f.state = STATE.KNOCKDOWN;
        f.stateFrame = 0;
        f.stunFrames = 44;
        opp.comboCount++;
        opp.comboDamage += dmg;
        addMeter(opp, isCmdGrab ? 130 : 85);
        addMeter(f, 70);
        s.shakeFrames = isCmdGrab ? 18 : 10;
        s.shakeMag = isCmdGrab ? 10 : 6;
        emit(s, events, 'hit', opp.slot, 'hit_slam', isCmdGrab ? 'flame_burst' : 'spark_heavy', f.x, f.y - 42 * SUB, {
          defender: f.slot,
          intensity: 3,
          moveId: isCmdGrab ? 'sp_qcb' : 'throw',
          label: isCmdGrab ? 'Titan Grapple SLAM' : 'Throw SLAM',
        });
      }
      return;
    }

    if (f.state === STATE.THROW_ATTEMPT) {
      f.stateFrame++;
      const total = opp.state === STATE.THROWN ? 26 : 18;
      if (f.stateFrame >= total) {
        f.state = STATE.IDLE;
        f.stateFrame = 0;
        f.moveId = '';
      }
      return;
    }

    if (f.state === STATE.HITSTUN) {
      f.stateFrame++;
      f.stunFrames--;
      f.vx = Math.trunc((f.vx * 90) / 100);
      if (grounded && f.stunFrames <= 0) {
        f.state = STATE.IDLE;
        f.stateFrame = 0;
        f.vx = 0;
        opp.comboCount = 0;
        opp.comboDamage = 0;
      }
      return;
    }

    if (f.state === STATE.BLOCKSTUN) {
      f.stateFrame++;
      f.stunFrames--;
      f.vx = Math.trunc((f.vx * 88) / 100);
      if (f.stunFrames <= 0) {
        f.state = (dir === 1 || dir === 2 || dir === 3) ? STATE.CROUCH : STATE.IDLE;
        f.stateFrame = 0;
        f.vx = 0;
      }
      return;
    }

    if (f.state === STATE.KNOCKDOWN) {
      f.stateFrame++;
      if (grounded && f.vy >= 0) {
        f.vx = Math.trunc((f.vx * 82) / 100);
        if (f.stateFrame >= 28 && f.hp > 0) {
          f.state = STATE.WAKEUP;
          f.stateFrame = 0;
          opp.comboCount = 0;
          opp.comboDamage = 0;
        }
      }
      return;
    }

    if (f.state === STATE.WAKEUP) {
      f.stateFrame++;
      if (f.stateFrame >= 16) {
        f.state = STATE.IDLE;
        f.stateFrame = 0;
        faceOpponent(f, opp);
      }
      return;
    }

    if (f.state === STATE.LAND) {
      f.stateFrame++;
      f.vx = 0;
      if (f.stateFrame >= 3) {
        f.state = STATE.IDLE;
        f.stateFrame = 0;
        faceOpponent(f, opp);
      }
      return;
    }

    if (f.state === STATE.JUMPSQUAT) {
      f.stateFrame++;
      // Allow special/super cancel during jumpsquat (authentic FG feel)
      const sp = resolveBufferedSpecialOrNormal(f, false, false, true, ['sp_dp', 'sp_qcf', 'sp_qcb', 'super']);
      if (sp) {
        startMove(s, f, sp, events, false);
        return;
      }
      if (f.stateFrame >= def.jumpSquat) {
        f.state = STATE.AIRBORNE;
        f.stateFrame = 0;
        f.vy = def.jumpVy;
        const jDir = f.dirHist[f.dirHist.length - 1];
        if (jDir === 9 || jDir === 6 || jDir === 3) f.vx = f.facing * def.jumpVxF;
        else if (jDir === 7 || jDir === 4 || jDir === 1) f.vx = -f.facing * def.jumpVxB;
        else f.vx = 0;
        f.y -= 1 * SUB;
        emit(s, events, 'jump', f.slot, 'jump', 'dust', f.x, FLOOR_Y * SUB, { intensity: 1, label: 'Jump' });
      }
      return;
    }

    if (f.state === STATE.DASH_F) {
      f.stateFrame++;
      f.vx = f.facing * def.dashFSpeed;
      const move = resolveBufferedSpecialOrNormal(f, false, false, true, null);
      if (move) {
        startMove(s, f, move, events, false);
        return;
      }
      if (f.stateFrame >= def.dashFFrames) {
        f.state = STATE.IDLE;
        f.stateFrame = 0;
        f.vx = 0;
      }
      return;
    }

    if (f.state === STATE.DASH_B) {
      f.stateFrame++;
      f.vx = -f.facing * def.dashBSpeed;
      if (f.stateFrame >= def.dashBFrames) {
        f.state = STATE.IDLE;
        f.stateFrame = 0;
        f.vx = 0;
      }
      return;
    }

    if (f.state === STATE.AIRBORNE) {
      f.stateFrame++;
      const airMove = resolveBufferedSpecialOrNormal(f, true, false, false, null);
      if (airMove) {
        startMove(s, f, airMove, events, false);
      }
      return;
    }

    if (f.state === STATE.ATTACK) {
      const mv = def.moves[f.moveId];
      if (!mv) {
        f.state = STATE.IDLE;
        return;
      }
      f.moveFrame++;
      f.stateFrame++;

      // Scripted velocity segments
      let inSelfMove = false;
      for (let i = 0; i < mv.selfMove.length; i++) {
        const seg = mv.selfMove[i];
        if (f.moveFrame >= seg.start && f.moveFrame <= seg.end) {
          inSelfMove = true;
          if (seg.vx !== undefined) f.vx = f.facing * Math.round(seg.vx * SUB);
          if (seg.vy !== undefined) {
            if (seg.setVy) f.vy = Math.round(seg.vy * SUB);
            else f.vy += Math.round(seg.vy * SUB);
          }
        }
      }
      if (!inSelfMove && grounded && !mv.air) {
        f.vx = Math.trunc((f.vx * 78) / 100);
      }

      // Projectile spawn
      if (mv.projectile && f.moveFrame === mv.projectile.spawnFrame) {
        const pr = mv.projectile;
        s.projectiles.push({
          id: s.nextProjId++,
          owner: f.slot,
          type: pr.type,
          x: f.x + f.facing * pr.x * SUB,
          y: f.y + pr.y * SUB,
          vx: f.facing * Math.round(pr.vx * SUB),
          vy: Math.round(pr.vy * SUB),
          w: pr.w,
          h: pr.h,
          facing: f.facing,
          life: pr.life,
          damage: pr.damage,
          chipDamage: pr.chipDamage,
          hitstun: pr.hitstun,
          blockstun: pr.blockstun,
          hitstop: pr.hitstop,
          knockbackX: Math.round(pr.knockbackX * SUB),
          guardHeight: pr.guardHeight,
        });
        emit(s, events, 'projectile', f.slot, 'whiff_med', pr.type, f.x + f.facing * pr.x * SUB, f.y + pr.y * SUB, {
          moveId: mv.id,
          label: pr.type,
        });
      }

      // Cancel window on hit/block (and chain normals!)
      if (f.moveHasHit > 0 && mv.cancelTo.length > 0 && f.moveFrame >= mv.startup) {
        const isAir = mv.air || !grounded;
        const isCrouch = mv.crouch;
        const nextMove = resolveBufferedSpecialOrNormal(f, isAir, isCrouch, true, mv.cancelTo);
        if (nextMove && (nextMove !== f.moveId || nextMove === 'cr_l')) {
          startMove(s, f, nextMove, events, true);
          return;
        }
      }

      if (mv.category === 'super' && f.moveFrame === mv.superFlashFrames + 1) {
        // super_go is emitted cleanly once when s.superFlash hits 0 in simStep
      }

      if (f.moveFrame >= mv.total) {
        if (mv.category === 'super' && s.superOwner === f.slot) {
          s.superOwner = -1;
          s.superStartFrame = -1;
          s.superDuration = 0;
          s.superMoveId = '';
        }
        f.moveId = '';
        f.moveFrame = 0;
        f.state = grounded ? (dir === 1 || dir === 2 || dir === 3 ? STATE.CROUCH : STATE.IDLE) : STATE.AIRBORNE;
        f.stateFrame = 0;
        if (grounded) faceOpponent(f, opp);
      }
      return;
    }

    // Grounded free states: IDLE / WALK_F / WALK_B / CROUCH
    faceOpponent(f, opp);

    // Check throw
    if (f.bufThrow && f.bufThrowAge <= BUTTON_BUFFER_FRAMES) {
      f.bufThrow = 0;
      f.bufThrowAge = 99;
      if (opp.state === STATE.THROW_ATTEMPT && opp.stateFrame <= def.throwTechWindow && boxesOverlap(getThrowBox(f), getHurtbox(opp))) {
        // Throw Tech!
        triggerThrowTech(s, f, opp, events);
        return;
      }
      f.state = STATE.THROW_ATTEMPT;
      f.stateFrame = 0;
      f.moveId = 'throw';
      f.vx = 0;
      emit(s, events, 'whiff', f.slot, 'whiff_light', '', f.x, f.y - 80 * SUB, { moveId: 'throw', label: 'Throw Attempt' });

      // Immediate grab check after tiny reach
      if (
        !isInvulnerable(opp) &&
        isGrounded(opp) &&
        opp.state !== STATE.HITSTUN &&
        opp.state !== STATE.BLOCKSTUN &&
        boxesOverlap(getThrowBox(f), getHurtbox(opp))
      ) {
        // Check if opp also buffered throw for same-frame tech
        if (opp.throwTechTimer > 0 || (opp.bufThrow && opp.bufThrowAge <= 4)) {
          triggerThrowTech(s, f, opp, events);
        } else {
          opp.state = STATE.THROWN;
          opp.stateFrame = 0;
          opp.vx = 0;
          opp.vy = 0;
          opp.throwTechTimer = def.throwTechWindow;
          opp.x = f.x + f.facing * 52 * SUB;
          setCallout(s, f.slot, 'THROW!');
          emit(s, events, 'throw', f.slot, 'hit_grab', 'spark_med', opp.x, opp.y - 80 * SUB, {
            defender: opp.slot,
            moveId: 'throw',
            label: 'Throw Grab',
          });
        }
      }
      return;
    }

    // Check attacks/specials/super
    const isCrouch = dir === 1 || dir === 2 || dir === 3;
    const chosen = resolveBufferedSpecialOrNormal(f, false, isCrouch, true, null);
    if (chosen) {
      startMove(s, f, chosen, events, false);
      return;
    }

    // Double-tap dashes
    if (Input.hasDash(f.dirHist, 1)) {
      f.state = STATE.DASH_F;
      f.stateFrame = 0;
      f.vx = f.facing * def.dashFSpeed;
      emit(s, events, 'dash', f.slot, 'dash', 'dust', f.x, FLOOR_Y * SUB, { label: 'Dash F' });
      return;
    }
    if (Input.hasDash(f.dirHist, -1)) {
      f.state = STATE.DASH_B;
      f.stateFrame = 0;
      f.vx = -f.facing * def.dashBSpeed;
      emit(s, events, 'dash', f.slot, 'dash', 'dust', f.x, FLOOR_Y * SUB, { label: 'Dash B' });
      return;
    }

    // Jump
    if (dir === 7 || dir === 8 || dir === 9) {
      f.state = STATE.JUMPSQUAT;
      f.stateFrame = 0;
      f.vx = 0;
      return;
    }

    // Crouch / Walk / Idle
    if (isCrouch) {
      f.state = STATE.CROUCH;
      f.vx = 0;
    } else if (dir === 6) {
      f.state = STATE.WALK_F;
      f.vx = f.facing * def.walkF;
    } else if (dir === 4) {
      f.state = STATE.WALK_B;
      f.vx = -f.facing * def.walkB;
    } else {
      f.state = STATE.IDLE;
      f.vx = 0;
    }
    f.stateFrame++;
  }

  function triggerThrowTech(s, a, b, events) {
    a.state = STATE.THROW_TECH;
    b.state = STATE.THROW_TECH;
    a.stateFrame = 0;
    b.stateFrame = 0;
    a.vx = -a.facing * 7 * SUB;
    b.vx = -b.facing * 7 * SUB;
    a.bufThrow = 0;
    b.bufThrow = 0;
    s.hitstop = 8;
    s.shakeFrames = 8;
    s.shakeMag = 5;
    setCallout(s, a.slot, 'THROW TECH!');
    emit(s, events, 'tech', a.slot, 'tech', 'block_ring', Math.trunc((a.x + b.x) / 2), FLOOR_Y * SUB - 82 * SUB, {
      defender: b.slot,
      intensity: 2,
      label: 'Throw Tech',
    });
  }

  function applyHit(s, attacker, defender, spec, events) {
    const atkDef = FIGHTERS[attacker.fighterId];
    const hitX = Math.trunc((attacker.x + defender.x) / 2);
    const hitY = spec.hitY !== undefined ? spec.hitY : defender.y - 78 * SUB;

    // Check armor first (absorbs non-unblockable single hits!)
    if (spec.guardHeight !== 'unblockable' && hasArmor(defender)) {
      defender.armorHitsLeft--;
      const chipDmg = Math.max(1, Math.trunc((spec.damage * 35) / 100));
      defender.hp = Math.max(1, defender.hp - chipDmg);
      defender.flashFrames = 6;
      s.hitstop = Math.max(s.hitstop, 6);
      s.shakeFrames = 6;
      s.shakeMag = 4;
      setCallout(s, defender.slot, 'ARMOR!');
      emit(s, events, 'armor', defender.slot, 'armor', 'block_ring', hitX, hitY, {
        defender: attacker.slot,
        moveId: spec.moveId,
        intensity: 2,
        label: 'Armor Absorb',
      });
      return 'armor';
    }

    const blocked = isBlocking(defender, attacker.x, spec.guardHeight);
    if (blocked) {
      const chip = spec.chipDamage || 0;
      if (chip > 0 && defender.hp > 1) {
        defender.hp = Math.max(1, defender.hp - chip);
      }
      defender.state = STATE.BLOCKSTUN;
      defender.stateFrame = 0;
      defender.stunFrames = spec.blockstun;
      defender.vx = attacker.facing * Math.trunc((spec.knockbackX * 82) / 100);
      addMeter(attacker, spec.meterGainBlock || 30);
      addMeter(defender, Math.trunc((spec.meterGainBlock || 30) * 0.6));
      s.hitstop = Math.max(s.hitstop, Math.max(4, spec.hitstop - 2));
      s.shakeFrames = 4;
      s.shakeMag = 3;
      if (spec.isFinal) {
        s.shakeFrames = 10;
        s.shakeMag = 6;
      }
      emit(s, events, 'block', attacker.slot, 'block', 'block_ring', hitX, hitY, {
        defender: defender.slot,
        moveId: spec.moveId,
        intensity: spec.isFinal ? 2 : 1,
        label: `${spec.moveId} BLOCK`,
      });
      return 'block';
    }

    // Counter hit bonus if defender was in attack startup!
    const isCounter = defender.state === STATE.ATTACK && defender.moveFrame <= (FIGHTERS[defender.fighterId].moves[defender.moveId]?.startup || 0);
    attacker.comboCount++;
    attacker.comboTimer = 45;
    const scaleIdx = Math.min(COMBO_SCALING.length - 1, Math.max(0, attacker.comboCount - 1));
    const scale = Math.max(spec.minScaling || 20, COMBO_SCALING[scaleIdx]);
    attacker.lastScale = scale;
    const counterMul = isCounter ? 120 : 100;
    const rawDmg = Math.trunc((spec.damage * (spec.damageScale || 100)) / 100);
    const dmg = Math.max(10, Math.trunc((rawDmg * scale * counterMul) / 10000));

    defender.hp = Math.max(0, defender.hp - dmg);
    attacker.comboDamage += dmg;
    defender.flashFrames = 7;

    addMeter(attacker, spec.meterGainHit || 50);
    addMeter(defender, Math.min(110, Math.trunc(dmg * 0.72)));

    if (spec.isCommandGrab) {
      defender.state = STATE.THROWN;
      defender.stateFrame = 17; // next frame triggers immediate slam!
      attacker.state = STATE.THROW_ATTEMPT;
      attacker.stateFrame = 0;
      attacker.moveId = 'sp_qcb';
      setCallout(s, attacker.slot, 'COMMAND GRAB!');
      emit(s, events, 'throw', attacker.slot, 'hit_grab', 'flame_burst', hitX, hitY, {
        defender: defender.slot,
        moveId: spec.moveId,
        intensity: 3,
        label: 'Command Grab',
      });
      return 'hit';
    }

    const pushScale = 100 + Math.min(40, (attacker.comboCount - 1) * 6);
    const kbX = Math.trunc((spec.knockbackX * pushScale) / 100);
    defender.vx = attacker.facing * kbX;

    if (spec.knockdown || spec.launch || !isGrounded(defender)) {
      defender.vy = spec.knockbackY !== 0 ? spec.knockbackY : Math.round(-6.4 * SUB);
      defender.state = spec.knockdown ? STATE.KNOCKDOWN : STATE.HITSTUN;
      defender.stateFrame = 0;
      defender.stunFrames = spec.hitstun + (isCounter ? 4 : 0);
      if (defender.y >= FLOOR_Y * SUB) defender.y -= 1 * SUB;
    } else {
      defender.state = STATE.HITSTUN;
      defender.stateFrame = 0;
      defender.stunFrames = spec.hitstun + (isCounter ? 4 : 0);
    }

    // Wall pushback transfer if defender is pinned at stage edge!
    const atCorner =
      (defender.x <= (STAGE_MIN_X + 18) * SUB && defender.vx < 0) ||
      (defender.x >= (STAGE_MAX_X - 18) * SUB && defender.vx > 0);
    if (atCorner && !spec.isProjectile) {
      attacker.vx = -attacker.facing * Math.trunc(kbX * 0.65);
    }

    s.hitstop = Math.max(s.hitstop, spec.hitstop + (isCounter ? 3 : 0));
    s.shakeFrames = spec.isFinal ? 18 : spec.intensity >= 3 ? 12 : spec.intensity === 2 ? 7 : 4;
    s.shakeMag = spec.isFinal ? 11 : spec.intensity >= 3 ? 8 : spec.intensity === 2 ? 5 : 3;

    if (isCounter) setCallout(s, attacker.slot, 'COUNTER!');
    else if (spec.isFinal) setCallout(s, attacker.slot, `${atkDef.superName}!`);

    const evKind = spec.isSuper ? (spec.isFinal ? 'super_finish' : 'super_hit') : 'hit';
    emit(s, events, evKind, attacker.slot, spec.hitSfx, spec.vfx, hitX, hitY, {
      defender: defender.slot,
      moveId: spec.moveId,
      intensity: spec.isFinal ? 4 : spec.intensity || 1,
      label: spec.isFinal ? `${spec.moveId} FINISHER` : `${spec.moveId} HIT`,
    });
    return 'hit';
  }

  function stepPhysics(f) {
    f.x += f.vx;
    if (!isGrounded(f) || f.vy < 0) {
      const grav = FIGHTERS[f.fighterId].gravity;
      f.vy += grav;
      f.y += f.vy;
    }

    if (f.y >= FLOOR_Y * SUB) {
      const wasAir = f.state === STATE.AIRBORNE || (f.state === STATE.ATTACK && FIGHTERS[f.fighterId].moves[f.moveId]?.air);
      f.y = FLOOR_Y * SUB;
      f.vy = 0;
      if (wasAir) {
        f.state = STATE.LAND;
        f.stateFrame = 0;
        f.moveId = '';
        f.vx = 0;
      }
    }

    // Stage bounds
    const minX = STAGE_MIN_X * SUB;
    const maxX = STAGE_MAX_X * SUB;
    if (f.x < minX) f.x = minX;
    if (f.x > maxX) f.x = maxX;
  }

  function resolvePushboxes(f0, f1) {
    // Only collide pushboxes when vertically overlapping
    const b0 = getPushbox(f0);
    const b1 = getPushbox(f1);
    if (!boxesOverlap(b0, b1)) return;

    const overlap = Math.min(b0.x + b0.w, b1.x + b1.w) - Math.max(b0.x, b1.x);
    if (overlap <= 0) return;

    const push = Math.ceil(overlap / 2) * SUB;
    if (f0.x <= f1.x) {
      f0.x -= push;
      f1.x += push;
    } else {
      f0.x += push;
      f1.x -= push;
    }

    const minX = STAGE_MIN_X * SUB;
    const maxX = STAGE_MAX_X * SUB;
    if (f0.x < minX) {
      const diff = minX - f0.x;
      f0.x = minX;
      f1.x = Math.min(maxX, f1.x + diff);
    } else if (f1.x < minX) {
      const diff = minX - f1.x;
      f1.x = minX;
      f0.x = Math.min(maxX, f0.x + diff);
    }
    if (f0.x > maxX) {
      const diff = f0.x - maxX;
      f0.x = maxX;
      f1.x = Math.max(minX, f1.x - diff);
    } else if (f1.x > maxX) {
      const diff = f1.x - maxX;
      f1.x = maxX;
      f0.x = Math.max(minX, f0.x - diff);
    }
  }

  function checkMeleeHits(s, events) {
    const f0 = s.fighters[0];
    const f1 = s.fighters[1];
    const pairs = [
      [f0, f1],
      [f1, f0],
    ];
    for (let p = 0; p < 2; p++) {
      const atk = pairs[p][0];
      const def = pairs[p][1];
      if (isInvulnerable(def)) continue;
      const actives = getActiveHitboxes(atk);
      if (actives.length === 0) continue;
      const defHurt = getHurtbox(def);
      const mv = FIGHTERS[atk.fighterId].moves[atk.moveId];

      for (let i = 0; i < actives.length; i++) {
        const a = actives[i];
        if (!boxesOverlap(a.box, defHurt)) continue;
        atk.hitFlags |= 1 << a.hitIdx;
        const hb = a.hb;
        const res = applyHit(
          s,
          atk,
          def,
          {
            moveId: mv.id,
            damage: mv.damage,
            damageScale: hb.damageScale || 100,
            chipDamage: mv.chipDamage,
            hitstop: hb.hitstop !== undefined ? hb.hitstop : mv.hitstop,
            hitstun: mv.hitstun,
            blockstun: mv.blockstun,
            knockbackX: hb.knockbackX !== undefined ? Math.round(hb.knockbackX * SUB) : mv.knockbackX,
            knockbackY: hb.knockbackY !== undefined ? Math.round(hb.knockbackY * SUB) : mv.knockbackY,
            knockdown: hb.knockdown !== undefined ? hb.knockdown : mv.knockdown,
            launch: hb.launch !== undefined ? hb.launch : mv.launch,
            guardHeight: mv.guardHeight,
            meterGainHit: mv.meterGainHit,
            meterGainBlock: mv.meterGainBlock,
            minScaling: mv.minScaling,
            isCommandGrab: mv.isCommandGrab,
            isSuper: mv.category === 'super',
            isFinal: !!hb.isFinal,
            intensity: mv.category === 'super' ? 3 : mv.category === 'special' ? 2 : mv.damage >= 95 ? 2 : 1,
            hitSfx: hb.isFinal ? 'super_finish' : mv.hitSfx,
            vfx: hb.isFinal ? 'super_burst' : mv.vfx,
            hitY: Math.trunc((a.box.y + a.box.h / 2) * SUB),
          },
          events
        );
        atk.moveHasHit = res === 'block' ? 2 : 1;
        break;
      }
    }
  }

  function stepProjectiles(s, events) {
    const alive = [];
    for (let i = 0; i < s.projectiles.length; i++) {
      const pr = s.projectiles[i];
      pr.x += pr.vx;
      pr.y += pr.vy;
      pr.life--;
      const px = Math.trunc(pr.x / SUB);
      if (pr.life <= 0 || px < -100 || px > C.STAGE_W + 100) {
        continue;
      }

      const opp = s.fighters[1 - pr.owner];
      const atk = s.fighters[pr.owner];
      const pBox = { x: px - Math.trunc(pr.w / 2), y: Math.trunc(pr.y / SUB) - Math.trunc(pr.h / 2), w: pr.w, h: pr.h };
      if (!isInvulnerable(opp) && boxesOverlap(pBox, getHurtbox(opp))) {
        applyHit(
          s,
          atk,
          opp,
          {
            moveId: pr.type,
            damage: pr.damage,
            damageScale: 100,
            chipDamage: pr.chipDamage,
            hitstop: pr.hitstop,
            hitstun: pr.hitstun,
            blockstun: pr.blockstun,
            knockbackX: pr.knockbackX,
            knockbackY: 0,
            knockdown: false,
            launch: false,
            guardHeight: pr.guardHeight,
            meterGainHit: 60,
            meterGainBlock: 38,
            minScaling: 20,
            isProjectile: true,
            intensity: 2,
            hitSfx: pr.type === 'ember_wave' ? 'hit_heavy' : 'hit_slash',
            vfx: pr.type === 'ember_wave' ? 'flame_burst' : 'slash_cyan',
            hitY: pr.y,
          },
          events
        );
        continue;
      }
      alive.push(pr);
    }

    // Projectile vs projectile clash
    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++) {
        const a = alive[i];
        const b = alive[j];
        if (a.owner === b.owner || a.dead || b.dead) continue;
        const ba = { x: Math.trunc(a.x / SUB) - Math.trunc(a.w / 2), y: Math.trunc(a.y / SUB) - Math.trunc(a.h / 2), w: a.w, h: a.h };
        const bb = { x: Math.trunc(b.x / SUB) - Math.trunc(b.w / 2), y: Math.trunc(b.y / SUB) - Math.trunc(b.h / 2), w: b.w, h: b.h };
        if (boxesOverlap(ba, bb)) {
          a.dead = true;
          b.dead = true;
          emit(s, events, 'clash', a.owner, 'block', 'block_ring', Math.trunc((a.x + b.x) / 2), Math.trunc((a.y + b.y) / 2), {
            intensity: 2,
            label: 'Projectile Clash',
          });
        }
      }
    }

    s.projectiles = alive.filter((p) => !p.dead);
  }

  function checkRoundEnd(s, events) {
    const f0 = s.fighters[0];
    const f1 = s.fighters[1];
    if (f0.hp <= 0 || f1.hp <= 0 || s.roundTimer <= 0) {
      let winner = -1;
      if (f0.hp <= 0 && f1.hp <= 0) winner = 2;
      else if (f1.hp <= 0) winner = 0;
      else if (f0.hp <= 0) winner = 1;
      else if (f0.hp > f1.hp) winner = 0;
      else if (f1.hp > f0.hp) winner = 1;
      else winner = 2;

      s.phase = 'ko';
      s.phaseTimer = KO_FRAMES;
      s.winner = winner;
      s.superFlash = 0;
      s.superOwner = -1;
      s.superStartFrame = -1;
      s.superDuration = 0;
      s.superMoveId = '';
      s.shakeFrames = 22;
      s.shakeMag = 12;

      if (winner === 0) {
        f0.roundsWon++;
        f0.state = STATE.VICTORY;
        f1.state = STATE.KO;
      } else if (winner === 1) {
        f1.roundsWon++;
        f1.state = STATE.VICTORY;
        f0.state = STATE.KO;
      } else {
        f0.state = STATE.KO;
        f1.state = STATE.KO;
      }
      f0.stateFrame = 0;
      f1.stateFrame = 0;

      emit(s, events, 'ko', winner === 2 ? 0 : winner, 'ko', 'ko_burst', Math.trunc((f0.x + f1.x) / 2), FLOOR_Y * SUB - 90 * SUB, {
        intensity: 4,
        label: winner === 2 ? 'DOUBLE K.O.' : 'K.O.!',
      });
    }
  }

  // Pure deterministic 60Hz simulation step!
  function simStep(s, inp0, inp1, events) {
    s.eventSeq = 0;

    if (s.shakeFrames > 0) s.shakeFrames--;

    // Always sample directional/button history so inputs pressed during superflash/hitstop buffer cleanly!
    if (s.phase === 'fight') {
      updateInputBuffers(s.fighters[0], inp0 | 0);
      updateInputBuffers(s.fighters[1], inp1 | 0);
    }

    if (s.phase === 'intro') {
      s.phaseTimer--;
      if (s.phaseTimer === Math.trunc(INTRO_FRAMES / 2)) {
        emit(s, events, 'round_start', 0, 'round_start', '', C.STAGE_W * SUB / 2, FLOOR_Y * SUB / 2, {
          label: `ROUND ${s.round}`,
        });
      }
      if (s.phaseTimer <= 0) {
        s.phase = 'fight';
      }
      s.frame++;
      return;
    }

    if (s.phase === 'ko') {
      s.phaseTimer--;
      stepPhysics(s.fighters[0]);
      stepPhysics(s.fighters[1]);
      if (s.phaseTimer <= 0) {
        const matchDone =
          s.fighters[0].roundsWon >= MAX_ROUNDS_TO_WIN || s.fighters[1].roundsWon >= MAX_ROUNDS_TO_WIN;
        s.phase = matchDone ? 'match_over' : 'round_over';
        s.phaseTimer = matchDone ? MATCH_OVER_FRAMES : ROUND_OVER_FRAMES;
      }
      s.frame++;
      return;
    }

    if (s.phase === 'round_over') {
      s.phaseTimer--;
      if (s.phaseTimer <= 0) {
        resetRound(s, false);
      }
      s.frame++;
      return;
    }

    if (s.phase === 'match_over') {
      s.phaseTimer--;
      if (s.phaseTimer <= 0 && s.autoLoop) {
        resetRound(s, true);
      }
      s.frame++;
      return;
    }

    // Superfreeze: only caster advances moveFrame up to superFlashFrames; world & opponent freeze!
    if (s.superFlash > 0) {
      s.superFlash--;
      const owner = s.fighters[s.superOwner];
      if (owner) {
        owner.moveFrame++;
        owner.stateFrame++;
        if (s.superFlash === 0) {
          emit(s, events, 'super_go', owner.slot, 'super_flash_end', 'shockwave', owner.x, owner.y - 78 * SUB, {
            moveId: owner.moveId,
            intensity: 3,
            label: 'SUPER UNLEASH',
          });
        }
      }
      s.frame++;
      return;
    }

    // Hitstop: fighters vibrate in place, inputs stay buffered
    if (s.hitstop > 0) {
      s.hitstop--;
      s.frame++;
      return;
    }

    // Normal fight step
    if (s.roundTimer > 0) s.roundTimer--;

    updateFighterState(s, s.fighters[0], s.fighters[1], events);
    updateFighterState(s, s.fighters[1], s.fighters[0], events);

    // If a super triggered on this very frame, stop before physics move on flash frame
    if (s.superFlash > 0) {
      s.frame++;
      return;
    }

    stepPhysics(s.fighters[0]);
    stepPhysics(s.fighters[1]);
    resolvePushboxes(s.fighters[0], s.fighters[1]);
    stepProjectiles(s, events);
    checkMeleeHits(s, events);
    checkRoundEnd(s, events);

    s.frame++;
  }

  RBF.Sim = {
    FIGHTER_IDS,
    createInitialState,
    saveState,
    loadState,
    hashState,
    simStep,
    resetRound,
    getHurtbox,
    getActiveHitboxes,
    getPushbox,
    getThrowBox,
    isGrounded,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { Sim: RBF.Sim };
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
