// Wand & Spell Crafting System (22 Spells: 8 Projectiles, 4 Triggers/Multicasts, 10 Modifiers)
// Sequential deck execution with recursive Triggers & Multicasts where slot order dramatically alters behavior.

import { MAT } from './materials.js';

export const SPELL_TYPE = {
  PROJECTILE: 'projectile',
  TRIGGER: 'trigger',
  MULTICAST: 'multicast',
  MODIFIER: 'modifier',
};

export const SPELLS = {
  // ===== PROJECTILES (8) =====
  SPARK_BOLT: {
    id: 'SPARK_BOLT',
    type: SPELL_TYPE.PROJECTILE,
    nameKo: '불꽃 화살',
    nameEn: 'Spark Bolt',
    descKo: '빠르고 정확한 마력 화살',
    mana: 5,
    delay: 6,
    speed: 6.2,
    damage: 11,
    life: 62,
    gravity: 0.015,
    bounces: 0,
    radius: 2,
    color: '#c87cff',
    light: [200, 118, 255, 1.3],
    sound: 'spark',
  },
  FIREBOLT: {
    id: 'FIREBOLT',
    type: SPELL_TYPE.PROJECTILE,
    nameKo: '화염구',
    nameEn: 'Firebolt',
    descKo: '폭발하며 기름·나무·화약을 점화',
    mana: 18,
    delay: 16,
    speed: 4.9,
    damage: 22,
    life: 72,
    gravity: 0.045,
    bounces: 0,
    radius: 3,
    explodeRadius: 13,
    ignite: true,
    trailMat: MAT.FIRE,
    trailChance: 0.55,
    color: '#ff8a2a',
    light: [255, 146, 44, 1.85],
    sound: 'firebolt',
  },
  BOUNCING_BURST: {
    id: 'BOUNCING_BURST',
    type: SPELL_TYPE.PROJECTILE,
    nameKo: '탄성 탄환',
    nameEn: 'Bouncing Burst',
    descKo: '벽과 강체에 여러 번 튕기는 고속탄',
    mana: 7,
    delay: 5,
    speed: 6.4,
    damage: 10,
    life: 110,
    gravity: 0.04,
    bounces: 5,
    radius: 2,
    color: '#5effb0',
    light: [92, 255, 176, 1.15],
    sound: 'bounce',
  },
  BOMB: {
    id: 'BOMB',
    type: SPELL_TYPE.PROJECTILE,
    nameKo: '폭탄',
    nameEn: 'Bomb',
    descKo: '지형을 크게 파내 강체를 만드는 폭탄',
    mana: 28,
    delay: 26,
    speed: 3.1,
    damage: 48,
    life: 88,
    gravity: 0.12,
    bounces: 4,
    radius: 4,
    fuseExplode: true,
    explodeRadius: 24,
    ignite: true,
    color: '#ff4e3a',
    light: [255, 108, 48, 1.4],
    sound: 'bomb',
  },
  DIGGER: {
    id: 'DIGGER',
    type: SPELL_TYPE.PROJECTILE,
    nameKo: '굴착 광선',
    nameEn: 'Digging Bolt',
    descKo: '돌·나무·얼음을 파내 통로를 개척',
    mana: 4,
    delay: 4,
    speed: 4.5,
    damage: 5,
    life: 16,
    gravity: 0,
    bounces: 0,
    radius: 5,
    digRadius: 5,
    digPower: 0.72,
    color: '#ffe26a',
    light: [255, 224, 110, 1.1],
    sound: 'dig',
  },
  ACID_BALL: {
    id: 'ACID_BALL',
    type: SPELL_TYPE.PROJECTILE,
    nameKo: '산성 구체',
    nameEn: 'Acid Ball',
    descKo: '명중 시 부식성 산 웅덩이를 뿌림',
    mana: 20,
    delay: 16,
    speed: 4.7,
    damage: 16,
    life: 68,
    gravity: 0.06,
    bounces: 0,
    radius: 3,
    splashMat: MAT.ACID,
    splashRadius: 6,
    trailMat: MAT.ACID,
    trailChance: 0.35,
    color: '#84ff4a',
    light: [120, 255, 80, 1.35],
    sound: 'acid',
  },
  ICE_SHARD: {
    id: 'ICE_SHARD',
    type: SPELL_TYPE.PROJECTILE,
    nameKo: '얼음 창',
    nameEn: 'Ice Shard',
    descKo: '물을 얼리고 용암을 식히는 냉기 창',
    mana: 12,
    delay: 9,
    speed: 6.8,
    damage: 17,
    life: 64,
    gravity: 0.01,
    bounces: 0,
    radius: 2,
    freezeRadius: 7,
    color: '#7ce8ff',
    light: [124, 232, 255, 1.35],
    sound: 'ice',
  },
  LIGHTNING_ARC: {
    id: 'LIGHTNING_ARC',
    type: SPELL_TYPE.PROJECTILE,
    nameKo: '번개 구슬',
    nameEn: 'Lightning Bolt',
    descKo: '초고속 전격 폭발, 동굴을 환하게 밝힘',
    mana: 32,
    delay: 24,
    speed: 8.6,
    damage: 34,
    life: 44,
    gravity: 0,
    bounces: 1,
    radius: 3,
    explodeRadius: 16,
    ignite: true,
    electric: true,
    color: '#9cf6ff',
    light: [176, 245, 255, 2.5],
    sound: 'lightning',
  },

  // ===== TRIGGERS & MULTICASTS (4) =====
  SPARK_TRIGGER: {
    id: 'SPARK_TRIGGER',
    type: SPELL_TYPE.TRIGGER,
    nameKo: '명중 트리거',
    nameEn: 'Spark Trigger',
    descKo: '명중한 지점에서 다음 주문을 발동!',
    mana: 11,
    delay: 8,
    speed: 6.2,
    damage: 8,
    life: 66,
    gravity: 0.015,
    bounces: 0,
    radius: 2,
    triggerMode: 'hit',
    color: '#ff52d8',
    light: [255, 108, 224, 1.45],
    sound: 'spark',
  },
  TIMER_BOLT: {
    id: 'TIMER_BOLT',
    type: SPELL_TYPE.TRIGGER,
    nameKo: '시한 트리거',
    nameEn: 'Timer Trigger',
    descKo: '일정 시간 뒤 또는 명중 시 다음 주문 발동',
    mana: 13,
    delay: 10,
    speed: 4.8,
    damage: 6,
    life: 28,
    gravity: 0.03,
    bounces: 2,
    radius: 3,
    triggerMode: 'timer',
    color: '#ffd24c',
    light: [255, 210, 82, 1.45],
    sound: 'spark',
  },
  DOUBLE_CAST: {
    id: 'DOUBLE_CAST',
    type: SPELL_TYPE.MULTICAST,
    nameKo: '이중 시전',
    nameEn: 'Double Cast',
    descKo: '뒤따르는 주문 2개를 동시에 발사',
    mana: 3,
    delay: 0,
    multicastCount: 2,
    spreadBonus: 0.14,
    color: '#6ec6ff',
  },
  TRIPLE_SCATTER: {
    id: 'TRIPLE_SCATTER',
    type: SPELL_TYPE.MULTICAST,
    nameKo: '삼중 산탄',
    nameEn: 'Triple Scatter',
    descKo: '뒤따르는 주문 3개를 부채꼴로 동시 발사',
    mana: 6,
    delay: 2,
    multicastCount: 3,
    spreadBonus: 0.34,
    color: '#4de2ff',
  },

  // ===== MODIFIERS (10) =====
  MOD_SPLIT: {
    id: 'MOD_SPLIT',
    type: SPELL_TYPE.MODIFIER,
    nameKo: '분열 ×3',
    nameEn: 'Splitter x3',
    descKo: '다음 투사체를 3갈래로 분열 (중첩 가능)',
    mana: 14,
    delay: 4,
    mod: { splitMult: 3, spreadAdd: 0.28 },
    color: '#ff70a6',
  },
  MOD_BOUNCE: {
    id: 'MOD_BOUNCE',
    type: SPELL_TYPE.MODIFIER,
    nameKo: '튕김',
    nameEn: 'Bouncing',
    descKo: '지형·강체 반사 +5회, 수명 연장',
    mana: 4,
    delay: 1,
    mod: { bouncesAdd: 5, lifeAdd: 48 },
    color: '#5cf29c',
  },
  MOD_HOMING: {
    id: 'MOD_HOMING',
    type: SPELL_TYPE.MODIFIER,
    nameKo: '유도',
    nameEn: 'Homing',
    descKo: '가까운 적을 추적하여 방향 전환',
    mana: 12,
    delay: 2,
    mod: { homingAdd: 1 },
    color: '#ff6680',
  },
  MOD_OIL_TRAIL: {
    id: 'MOD_OIL_TRAIL',
    type: SPELL_TYPE.MODIFIER,
    nameKo: '기름 궤적',
    nameEn: 'Oil Trail',
    descKo: '비행 궤적에 기름을 쏟아냄',
    mana: 7,
    delay: 1,
    mod: { trailMat: MAT.OIL },
    color: '#b88456',
  },
  MOD_WATER_TRAIL: {
    id: 'MOD_WATER_TRAIL',
    type: SPELL_TYPE.MODIFIER,
    nameKo: '물 궤적',
    nameEn: 'Water Trail',
    descKo: '비행 궤적에 물을 뿌림 (소화·용암 냉각)',
    mana: 6,
    delay: 1,
    mod: { trailMat: MAT.WATER },
    color: '#4ea8ff',
  },
  MOD_LAVA_TRAIL: {
    id: 'MOD_LAVA_TRAIL',
    type: SPELL_TYPE.MODIFIER,
    nameKo: '용암 궤적',
    nameEn: 'Lava Trail',
    descKo: '비행 궤적에 뜨거운 용암을 흘림',
    mana: 16,
    delay: 4,
    mod: { trailMat: MAT.LAVA },
    color: '#ff5d1c',
  },
  MOD_GUNPOWDER_TRAIL: {
    id: 'MOD_GUNPOWDER_TRAIL',
    type: SPELL_TYPE.MODIFIER,
    nameKo: '화약 궤적',
    nameEn: 'Gunpowder Trail',
    descKo: '비행 궤적에 폭발성 화약을 흩뿌림',
    mana: 11,
    delay: 2,
    mod: { trailMat: MAT.GUNPOWDER },
    color: '#a89cb0',
  },
  MOD_ACID_TRAIL: {
    id: 'MOD_ACID_TRAIL',
    type: SPELL_TYPE.MODIFIER,
    nameKo: '산성 궤적',
    nameEn: 'Acid Trail',
    descKo: '비행 궤적에 지형을 녹이는 산을 뿌림',
    mana: 15,
    delay: 3,
    mod: { trailMat: MAT.ACID },
    color: '#88ff52',
  },
  MOD_SPEED_PIERCE: {
    id: 'MOD_SPEED_PIERCE',
    type: SPELL_TYPE.MODIFIER,
    nameKo: '가속 관통',
    nameEn: 'Accelerate & Pierce',
    descKo: '속도 1.55배 + 지형 관통 굴착 + 추가 피해',
    mana: 10,
    delay: 2,
    mod: { speedMult: 1.55, damageAdd: 7, pierceAdd: 2, digBonus: 3 },
    color: '#ffe875',
  },
  MOD_ORBIT_FIRE: {
    id: 'MOD_ORBIT_FIRE',
    type: SPELL_TYPE.MODIFIER,
    nameKo: '화염 궤도',
    nameEn: 'Fire Orbit',
    descKo: '투사체 주변을 도는 불꽃 위성 생성',
    mana: 11,
    delay: 2,
    mod: { orbitFireAdd: 2 },
    color: '#ffaa33',
  },
};

export const SPELL_LIST = Object.values(SPELLS);

export function createBaseMods() {
  return {
    split: 1,
    bounces: 0,
    lifeAdd: 0,
    homing: 0,
    trails: [],
    speedMult: 1.0,
    damageAdd: 0,
    pierce: 0,
    digBonus: 0,
    orbitFire: 0,
    spread: 0,
  };
}

function cloneMods(m) {
  return {
    split: m.split,
    bounces: m.bounces,
    lifeAdd: m.lifeAdd,
    homing: m.homing,
    trails: m.trails.slice(),
    speedMult: m.speedMult,
    damageAdd: m.damageAdd,
    pierce: m.pierce,
    digBonus: m.digBonus,
    orbitFire: m.orbitFire,
    spread: m.spread,
  };
}

function applyModifier(mods, spell) {
  const md = spell.mod;
  if (!md) return;
  if (md.splitMult) mods.split = Math.min(9, mods.split * md.splitMult);
  if (md.spreadAdd) mods.spread += md.spreadAdd;
  if (md.bouncesAdd) mods.bounces += md.bouncesAdd;
  if (md.lifeAdd) mods.lifeAdd += md.lifeAdd;
  if (md.homingAdd) mods.homing += md.homingAdd;
  if (md.trailMat !== undefined) mods.trails.push(md.trailMat);
  if (md.speedMult) mods.speedMult = Math.min(2.6, mods.speedMult * md.speedMult);
  if (md.damageAdd) mods.damageAdd += md.damageAdd;
  if (md.pierceAdd) mods.pierce += md.pierceAdd;
  if (md.digBonus) mods.digBonus = Math.min(7, mods.digBonus + md.digBonus);
  if (md.orbitFireAdd) mods.orbitFire = Math.min(6, mods.orbitFire + md.orbitFireAdd);
}

// ============================================================================
// Sequential Wand Cast Evaluator (Noita-style Recursive Deck Compiler)
// Given ordered spell slots & startIndex, produces the exact Cast Plan for 1 shot!
// Order changes everything:
//   [Trigger, Split, OilTrail, Firebolt] -> 1 Trigger that bursts into 3 Oil Firebolts on hit
//   [Split, Trigger, OilTrail, Firebolt] -> 3 Triggers, each launching 1 Oil Firebolt on hit
//   [Double, OilTrail, Spark, Firebolt]  -> Spark gets OilTrail; Firebolt does NOT!
//   [OilTrail, Double, Spark, Firebolt]  -> BOTH Spark and Firebolt get OilTrail!
// ============================================================================
export function compileWandShot(slots, startIndex = 0) {
  const validSlots = [];
  for (let i = 0; i < slots.length; i++) {
    if (slots[i] && SPELLS[slots[i]]) validSlots.push(slots[i]);
  }
  if (validSlots.length === 0) {
    return { actions: [], manaCost: 0, delay: 8, nextIndex: 0, wrapped: false };
  }

  let cursor = startIndex % validSlots.length;
  let wrapped = false;
  let consumed = 0;
  let totalMana = 0;
  let totalDelay = 0;

  function drawNextSpell(allowWrap) {
    if (consumed >= validSlots.length) return null;
    if (cursor >= validSlots.length) {
      if (!allowWrap) return null;
      cursor = 0;
      wrapped = true;
    }
    const id = validSlots[cursor++];
    consumed++;
    return SPELLS[id];
  }

  function evaluateAction(inheritedMods, depth, allowWrap) {
    if (depth > 5) return [];
    const mods = cloneMods(inheritedMods);

    while (consumed < validSlots.length) {
      const sp = drawNextSpell(allowWrap);
      if (!sp) break;
      totalMana += sp.mana || 0;
      totalDelay += sp.delay || 0;

      if (sp.type === SPELL_TYPE.MODIFIER) {
        applyModifier(mods, sp);
        // Modifiers keep reading forward; if at end of wand, allow wrapping to slot 0!
        allowWrap = true;
        continue;
      }

      if (sp.type === SPELL_TYPE.MULTICAST) {
        const out = [];
        mods.spread += sp.spreadBonus || 0;
        const count = sp.multicastCount || 2;
        for (let k = 0; k < count; k++) {
          const child = evaluateAction(mods, depth + 1, false);
          for (let j = 0; j < child.length; j++) out.push(child[j]);
        }
        return out;
      }

      if (sp.type === SPELL_TYPE.TRIGGER) {
        // Payload inherits FRESH base mods (so modifiers BEFORE trigger modify the trigger bolt,
        // while modifiers AFTER trigger modify the payload fired on impact/timer!).
        const payload = evaluateAction(createBaseMods(), depth + 1, false);
        return [{
          spell: sp,
          mods,
          payload,
        }];
      }

      if (sp.type === SPELL_TYPE.PROJECTILE) {
        return [{
          spell: sp,
          mods,
          payload: null,
        }];
      }
    }
    return [];
  }

  const actions = evaluateAction(createBaseMods(), 0, false);
  const reachedEnd = cursor >= validSlots.length;
  return {
    actions,
    manaCost: totalMana,
    delay: Math.max(3, totalDelay),
    nextIndex: reachedEnd ? 0 : cursor,
    wrapped: wrapped || reachedEnd,
  };
}

// Human-readable cast preview for the Wand Editor UI
export function describeWandSequence(slots) {
  const valid = slots.filter((s) => s && SPELLS[s]);
  if (valid.length === 0) return ['(빈 마법봉 — 주문을 끼워 넣어 주세요)'];
  const lines = [];
  let idx = 0;
  let guard = 0;

  function fmtAction(act) {
    const modTags = [];
    if (act.mods.split > 1) modTags.push(`분열×${act.mods.split}`);
    if (act.mods.bounces > 0) modTags.push(`튕김+${act.mods.bounces}`);
    if (act.mods.homing > 0) modTags.push('유도');
    if (act.mods.speedMult > 1.05) modTags.push('가속관통');
    if (act.mods.orbitFire > 0) modTags.push('화염궤도');
    for (const tm of act.mods.trails) {
      if (tm === MAT.OIL) modTags.push('기름궤적');
      else if (tm === MAT.WATER) modTags.push('물궤적');
      else if (tm === MAT.LAVA) modTags.push('용암궤적');
      else if (tm === MAT.GUNPOWDER) modTags.push('화약궤적');
      else if (tm === MAT.ACID) modTags.push('산성궤적');
    }
    const prefix = modTags.length ? `[${modTags.join('+')}] ` : '';
    let s = `${prefix}${act.spell.nameKo}`;
    if (act.payload && act.payload.length > 0) {
      const triggerTxt = act.spell.triggerMode === 'timer' ? '시한발동' : '명중발동';
      s += ` ──${triggerTxt}▶ (${act.payload.map(fmtAction).join(' + ')})`;
    }
    return s;
  }

  while (guard < 8) {
    guard++;
    const shot = compileWandShot(valid, idx);
    if (shot.actions.length === 0) {
      lines.push(`발사 ${guard}: (투사체 없음 — 투사체를 추가하세요)`);
      break;
    }
    lines.push(`발사 ${guard} (마나 ${shot.manaCost}): ${shot.actions.map(fmtAction).join(' + ')}`);
    idx = shot.nextIndex;
    if (shot.wrapped || idx === 0) break;
  }
  return lines;
}

// Create preset starter & discoverable wands
export function createStarterWands() {
  return [
    {
      name: '연금술사의 기본봉',
      maxMana: 120,
      mana: 120,
      manaRegen: 38,
      rechargeTime: 18,
      capacity: 6,
      deckIndex: 0,
      cooldown: 0,
      slots: ['SPARK_TRIGGER', 'MOD_SPLIT', 'MOD_OIL_TRAIL', 'FIREBOLT', null, null],
    },
    {
      name: '도탄 화약봉',
      maxMana: 150,
      mana: 150,
      manaRegen: 34,
      rechargeTime: 24,
      capacity: 7,
      deckIndex: 0,
      cooldown: 0,
      slots: ['MOD_BOUNCE', 'MOD_GUNPOWDER_TRAIL', 'TIMER_BOLT', 'DOUBLE_CAST', 'FIREBOLT', 'BOMB', null],
    },
    {
      name: '굴착·산성봉',
      maxMana: 130,
      mana: 130,
      manaRegen: 46,
      rechargeTime: 14,
      capacity: 6,
      deckIndex: 0,
      cooldown: 0,
      slots: ['DOUBLE_CAST', 'DIGGER', 'MOD_WATER_TRAIL', 'ICE_SHARD', null, null],
    },
  ];
}

export function createStarterInventory() {
  return [
    'SPARK_BOLT',
    'BOUNCING_BURST',
    'ACID_BALL',
    'LIGHTNING_ARC',
    'TRIPLE_SCATTER',
    'MOD_HOMING',
    'MOD_LAVA_TRAIL',
    'MOD_ACID_TRAIL',
    'MOD_SPEED_PIERCE',
    'MOD_ORBIT_FIRE',
    'MOD_SPLIT',
    'SPARK_TRIGGER',
  ];
}

// ============================================================================
// Projectile Simulation Manager
// ============================================================================
export class ProjectileManager {
  constructor(world, rigidBodies, audio) {
    this.world = world;
    this.rigidBodies = rigidBodies;
    this.audio = audio;
    this.projectiles = [];
    this.particles = []; // lightweight glowing visual sparks
    this.flashes = []; // transient bright dynamic light bursts from explosions/lightning
  }

  clear() {
    this.projectiles.length = 0;
    this.particles.length = 0;
    this.flashes.length = 0;
  }

  addFlash(x, y, r, g, b, intensity, duration = 12) {
    if (this.flashes.length > 24) this.flashes.shift();
    this.flashes.push({ x, y, r, g, b, intensity, life: duration, maxLife: duration });
  }

  addParticle(x, y, vx, vy, color, life = 18, size = 1) {
    if (this.particles.length > 260) return;
    this.particles.push({ x, y, vx, vy, color, life, maxLife: life, size });
  }

  // Fire a wand owned by player or enemy
  fireWand(wand, x, y, angle, owner = 'player') {
    if (wand.cooldown > 0) return false;
    const shot = compileWandShot(wand.slots, wand.deckIndex);
    if (shot.actions.length === 0) return false;
    if (wand.mana < shot.manaCost && owner === 'player') {
      // Allow casting if wand is full enough or skip until regen
      if (wand.mana < Math.min(wand.maxMana, shot.manaCost)) return false;
    }

    wand.mana = Math.max(0, wand.mana - shot.manaCost);
    wand.deckIndex = shot.nextIndex;
    wand.cooldown = shot.delay + (shot.wrapped ? wand.rechargeTime : 0);

    this.spawnActions(shot.actions, x, y, angle, owner);
    return true;
  }

  // Spawn compiled actions (also invoked recursively by Trigger payloads!)
  spawnActions(actions, x, y, baseAngle, owner, depth = 0) {
    if (!actions || actions.length === 0 || depth > 4) return;
    const totalActs = actions.length;

    for (let i = 0; i < totalActs; i++) {
      const act = actions[i];
      const sp = act.spell;
      const mods = act.mods;
      const count = Math.max(1, Math.min(9, mods.split));
      const baseOffset = totalActs > 1 ? ((i / (totalActs - 1)) - 0.5) * Math.max(0.18, mods.spread) : 0;

      if (this.audio && sp.sound && i === 0) {
        this.audio.play(sp.sound, x, y);
      }

      for (let k = 0; k < count; k++) {
        if (this.projectiles.length >= 160) break;
        const splitOffset = count > 1
          ? ((k / (count - 1)) - 0.5) * Math.max(0.26, mods.spread)
          : ((Math.random() - 0.5) * Math.min(0.12, mods.spread));
        const ang = baseAngle + baseOffset + splitOffset;
        const speed = sp.speed * mods.speedMult * (0.94 + Math.random() * 0.12);

        this.projectiles.push({
          x,
          y,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          spell: sp,
          mods,
          payload: act.payload,
          depth,
          owner,
          damage: sp.damage + mods.damageAdd,
          bouncesLeft: (sp.bounces || 0) + mods.bounces,
          pierceLeft: mods.pierce,
          life: (sp.life || 60) + mods.lifeAdd,
          age: 0,
          orbitAngle: Math.random() * Math.PI * 2,
          hitSet: null,
        });
      }
    }
  }

  _triggerPayload(p, nx, ny) {
    if (!p.payload || p.payload.length === 0) return;
    // Aim payload along reflected or forward direction
    let outAng;
    if (nx !== 0 || ny !== 0) {
      outAng = Math.atan2(ny, nx);
    } else {
      outAng = Math.atan2(p.vy, p.vx);
    }
    const sx = p.x + Math.cos(outAng) * 3;
    const sy = p.y + Math.sin(outAng) * 3;
    this.spawnActions(p.payload, sx, sy, outAng, p.owner, p.depth + 1);
    p.payload = null; // fire once
  }

  _detonateProjectile(p, nx = 0, ny = 0, hitEnemy = false) {
    const sp = p.spell;
    const wx = p.x | 0;
    const wy = p.y | 0;

    if (sp.explodeRadius) {
      this.world.explode(wx, wy, sp.explodeRadius, sp.electric ? 1.25 : 1.0);
      this.rigidBodies.damageInRadius(wx, wy, sp.explodeRadius + 3, 1.15, !!sp.ignite, 3.8);
      if (sp.electric) {
        this.addFlash(p.x, p.y, 175, 244, 255, 3.2, 14);
      } else {
        this.addFlash(p.x, p.y, 255, 162, 58, 2.5, 14);
      }
    }

    if (sp.splashMat !== undefined) {
      this.world.paintCircle(wx, wy, sp.splashRadius || 5, sp.splashMat, { overwriteSolid: false });
      this.addFlash(p.x, p.y, 110, 255, 82, 1.5, 10);
    }

    if (sp.freezeRadius) {
      const r = sp.freezeRadius;
      for (let oy = -r; oy <= r; oy++) {
        for (let ox = -r; ox <= r; ox++) {
          if (ox * ox + oy * oy > r * r) continue;
          const m = this.world.get(wx + ox, wy + oy);
          if (m === MAT.WATER) this.world.set(wx + ox, wy + oy, MAT.ICE);
          else if (m === MAT.LAVA) this.world.set(wx + ox, wy + oy, MAT.STONE);
          else if (m === MAT.FIRE) this.world.set(wx + ox, wy + oy, MAT.STEAM);
        }
      }
      this.addFlash(p.x, p.y, 128, 234, 255, 1.6, 10);
    }

    if (sp.ignite) {
      this.world.paintCircle(wx, wy, 3, MAT.FIRE, { overwriteSolid: false, probability: 0.65 });
      this.rigidBodies.igniteAt(wx, wy, 6);
    }

    // Visual burst particles
    for (let k = 0; k < (sp.explodeRadius ? 12 : 5); k++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.8 + Math.random() * (sp.explodeRadius ? 3.4 : 2.0);
      this.addParticle(p.x, p.y, Math.cos(a) * spd, Math.sin(a) * spd, sp.color, 12 + Math.floor(Math.random() * 12), 1);
    }

    // Fire Trigger payload!
    if (p.payload) {
      this._triggerPayload(p, hitEnemy ? Math.cos(Math.atan2(p.vy, p.vx)) : nx, hitEnemy ? Math.sin(Math.atan2(p.vy, p.vx)) : ny);
    }
  }

  step(entities, player) {
    const world = this.world;
    const W = world.width;
    const H = world.height;

    // Update light flashes
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.life--;
      if (f.life <= 0) this.flashes.splice(i, 1);
    }

    // Update cosmetic sparks
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vy += 0.05;
      pt.life--;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    // Update active projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const sp = p.spell;
      const mods = p.mods;
      p.age++;
      p.life--;

      // Timer trigger expires mid-flight -> fires payload & removes or keeps going
      if (p.life <= 0) {
        if (sp.fuseExplode || sp.triggerMode === 'timer' || sp.explodeRadius) {
          this._detonateProjectile(p, 0, -1, false);
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      // Gravity
      p.vy += sp.gravity || 0;

      // Homing modifier: steer smoothly toward nearest enemy (or player if enemy-owned)
      if (mods.homing > 0) {
        let bestTarget = null;
        let bestD2 = 140 * 140;
        if (p.owner === 'player') {
          for (let eIdx = 0; eIdx < entities.length; eIdx++) {
            const e = entities[eIdx];
            if (!e.alive) continue;
            const dx = e.x - p.x;
            const dy = (e.y - e.h * 0.5) - p.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < bestD2) { bestD2 = d2; bestTarget = e; }
          }
        } else if (player && player.alive) {
          const dx = player.x - p.x;
          const dy = (player.y - player.h * 0.5) - p.y;
          if (dx * dx + dy * dy < bestD2) bestTarget = player;
        }
        if (bestTarget) {
          const tx = bestTarget.x - p.x;
          const ty = (bestTarget.y - bestTarget.h * 0.5) - p.y;
          const dist = Math.hypot(tx, ty) || 1;
          const spd = Math.hypot(p.vx, p.vy) || sp.speed;
          const turn = Math.min(0.32, 0.14 * mods.homing);
          p.vx += ((tx / dist) * spd - p.vx) * turn;
          p.vy += ((ty / dist) * spd - p.vy) * turn;
        }
      }

      // Emit spell material trails (built-in + all Trail Modifiers!)
      const px = p.x | 0;
      const py = p.y | 0;
      if (sp.trailMat !== undefined && Math.random() < (sp.trailChance || 0.5)) {
        world.paintCircle(px, py, 1, sp.trailMat, { overwriteSolid: false });
      }
      if (mods.trails.length > 0) {
        for (let t = 0; t < mods.trails.length; t++) {
          const tm = mods.trails[t];
          world.paintCircle(px, py, 2, tm, { overwriteSolid: false, probability: 0.72 });
        }
      }

      // Orbit Fire modifier: spinning fiery satellites ignite terrain & enemies nearby!
      if (mods.orbitFire > 0) {
        p.orbitAngle += 0.34;
        for (let o = 0; o < mods.orbitFire; o++) {
          const oa = p.orbitAngle + (o * Math.PI * 2) / mods.orbitFire;
          const ox = Math.round(p.x + Math.cos(oa) * 8);
          const oy = Math.round(p.y + Math.sin(oa) * 8);
          if (world.inBounds(ox, oy) && !world.isSolid(ox, oy)) {
            world.set(ox, oy, MAT.FIRE, 18);
          }
        }
      }

      // Swept ray-step movement to prevent tunneling through thin pixel walls
      const totalSpeed = Math.hypot(p.vx, p.vy);
      const steps = Math.max(1, Math.ceil(totalSpeed / 2.2));
      const sx = p.vx / steps;
      const sy = p.vy / steps;
      let alive = true;

      for (let st = 0; st < steps && alive; st++) {
        const nx = p.x + sx;
        const ny = p.y + sy;
        const ix = nx | 0;
        const iy = ny | 0;

        if (ix <= 2 || ix >= W - 3 || iy <= 2 || iy >= H - 3) {
          this._detonateProjectile(p, 0, 0, false);
          alive = false;
          break;
        }

        // Digging spell or Accelerate+Pierce carves through terrain!
        const digR = (sp.digRadius || 0) + mods.digBonus;
        if (digR > 0 && world.isSolid(ix, iy)) {
          const mHit = world.get(ix, iy);
          if (mHit !== MAT.BEDROCK) {
            world.paintCircle(ix, iy, digR, MAT.EMPTY, { triggerDetach: true });
            this.rigidBodies.damageInRadius(ix, iy, digR, 0.9, false, 1.2);
            if (sp.digRadius && !mods.digBonus) {
              // Dedicated digger beam slows slightly per rock carved
              p.life -= 2;
            }
          } else {
            alive = false;
            break;
          }
        }

        // Check enemy / player hit
        if (p.owner === 'player') {
          for (let eIdx = 0; eIdx < entities.length; eIdx++) {
            const e = entities[eIdx];
            if (!e.alive) continue;
            if (p.hitSet && p.hitSet.has(e)) continue;
            if (nx >= e.x - e.w * 0.5 - p.spell.radius && nx <= e.x + e.w * 0.5 + p.spell.radius &&
                ny >= e.y - e.h - p.spell.radius && ny <= e.y + p.spell.radius) {
              // Apply hit damage, knockback & elemental effects
              e.takeDamage(p.damage, sp.ignite ? 'fire' : sp.freezeRadius ? 'ice' : sp.electric ? 'electric' : 'magic', p.vx * 0.25, p.vy * 0.2 - 0.5);
              if (sp.ignite) e.ignite(60);
              if (sp.splashMat === MAT.ACID) e.stains.acidic = Math.min(100, e.stains.acidic + 45);
              if (this.audio) this.audio.play('hit', nx, ny);

              if (p.pierceLeft > 0) {
                p.pierceLeft--;
                if (!p.hitSet) p.hitSet = new Set();
                p.hitSet.add(e);
                if (p.payload) this._triggerPayload(p, p.vx, p.vy);
              } else {
                p.x = nx; p.y = ny;
                this._detonateProjectile(p, p.vx, p.vy, true);
                alive = false;
                break;
              }
            }
          }
          if (!alive) break;
        } else if (player && player.alive && p.age > 3) {
          if (nx >= player.x - player.w * 0.5 - 2 && nx <= player.x + player.w * 0.5 + 2 &&
              ny >= player.y - player.h - 2 && ny <= player.y + 2) {
            player.takeDamage(p.damage, sp.ignite ? 'fire' : 'magic', p.vx * 0.25, p.vy * 0.15 - 0.5);
            if (sp.ignite) player.ignite(45);
            p.x = nx; p.y = ny;
            this._detonateProjectile(p, p.vx, p.vy, true);
            alive = false;
            break;
          }
        }

        // Check static terrain or RigidBody hit
        const hitTerrain = world.isSolid(ix, iy);
        const hitRB = !hitTerrain ? this.rigidBodies.samplePoint(nx, ny) : null;

        if (hitTerrain || hitRB) {
          // Estimate surface normal
          let normX = 0, normY = 0;
          if (hitTerrain) {
            const leftSolid = world.isSolid(ix - 2, iy);
            const rightSolid = world.isSolid(ix + 2, iy);
            const upSolid = world.isSolid(ix, iy - 2);
            const downSolid = world.isSolid(ix, iy + 2);
            if (!leftSolid) normX -= 1;
            if (!rightSolid) normX += 1;
            if (!upSolid) normY -= 1;
            if (!downSolid) normY += 1;
          } else if (hitRB) {
            const dx = nx - hitRB.body.x;
            const dy = ny - hitRB.body.y;
            const dl = Math.hypot(dx, dy) || 1;
            normX = dx / dl;
            normY = dy / dl;
            // Knock & ignite rigid body on projectile impact!
            hitRB.body.applyImpulse(p.vx * 1.4, p.vy * 1.4, nx - hitRB.body.x, ny - hitRB.body.y);
            if (sp.ignite) this.rigidBodies.igniteAt(nx, ny, 5);
          }

          const nLen = Math.hypot(normX, normY);
          if (nLen > 0.01) { normX /= nLen; normY /= nLen; }
          else {
            const vLen = Math.hypot(p.vx, p.vy) || 1;
            normX = -p.vx / vLen;
            normY = -p.vy / vLen;
          }

          if (p.bouncesLeft > 0) {
            p.bouncesLeft--;
            const dot = p.vx * normX + p.vy * normY;
            p.vx = (p.vx - 2 * dot * normX) * (sp.fuseExplode ? 0.58 : 0.86);
            p.vy = (p.vy - 2 * dot * normY) * (sp.fuseExplode ? 0.58 : 0.86);
            p.x += normX * 1.6;
            p.y += normY * 1.6;
            // On final bounce of a trigger or bounce-only bomb, keep bouncing until bouncesLeft===0
            if (this.audio && p.bouncesLeft % 2 === 0) this.audio.play('bounce', p.x, p.y);
            break;
          } else {
            this._detonateProjectile(p, normX, normY, false);
            alive = false;
            break;
          }
        }

        // Check fire/lava ignition if gunpowder projectile/ice hits fluid
        if (sp.freezeRadius && world.get(ix, iy) === MAT.WATER) {
          world.paintCircle(ix, iy, 3, MAT.ICE);
        }

        p.x = nx;
        p.y = ny;
      }

      if (!alive) {
        this.projectiles.splice(i, 1);
      }
    }
  }
}

// ============================================================================
// Procedural Pixel-Art Spell Icon Renderer (100% Code-Generated, Zero External Images)
// ============================================================================
const ICON_CACHE = new Map();

export function getSpellIconDataURL(spellId) {
  if (ICON_CACHE.has(spellId)) return ICON_CACHE.get(spellId);
  if (typeof document === 'undefined') return '';
  const sp = SPELLS[spellId];
  if (!sp) return '';

  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // Background badge tinted by spell type
  const bg = sp.type === SPELL_TYPE.PROJECTILE ? '#1b1d30'
    : sp.type === SPELL_TYPE.TRIGGER ? '#2d1633'
    : sp.type === SPELL_TYPE.MULTICAST ? '#132738'
    : '#1d2b1d';
  const border = sp.type === SPELL_TYPE.PROJECTILE ? '#586496'
    : sp.type === SPELL_TYPE.TRIGGER ? '#d858c8'
    : sp.type === SPELL_TYPE.MULTICAST ? '#4bb8f0'
    : '#6ec46e';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 16, 16);
  ctx.strokeStyle = border;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 15, 15);

  ctx.fillStyle = sp.color;
  const p = (x, y, w = 1, h = 1, col = null) => {
    if (col) ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  };

  switch (spellId) {
    case 'SPARK_BOLT':
      p(3, 8, 8, 2); p(9, 6, 3, 6); p(11, 7, 2, 4, '#ffffff'); break;
    case 'FIREBOLT':
      p(5, 5, 6, 6, '#ff5514'); p(6, 4, 4, 8, '#ff9922'); p(7, 6, 3, 4, '#fff299'); break;
    case 'BOUNCING_BURST':
      p(3, 11, 2, 2); p(6, 8, 2, 2); p(9, 5, 3, 3, '#c8ffe0'); p(11, 9, 2, 2); break;
    case 'BOMB':
      p(4, 6, 8, 7, '#343642'); p(5, 5, 6, 1, '#525668'); p(7, 3, 2, 2, '#c8a878'); p(9, 2, 2, 2, '#ff6a22'); break;
    case 'DIGGER':
      p(3, 7, 4, 2, '#ffe26a'); p(7, 5, 4, 6, '#ffd044'); p(11, 4, 2, 8, '#ffffff'); break;
    case 'ACID_BALL':
      p(5, 5, 6, 6, '#62d62a'); p(6, 4, 4, 8, '#9aff54'); p(7, 6, 2, 2, '#ecffce'); p(4, 12, 2, 1, '#62d62a'); break;
    case 'ICE_SHARD':
      p(3, 11, 3, 2, '#5ac4e8'); p(5, 8, 4, 4, '#7ce8ff'); p(8, 5, 5, 4, '#d6f8ff'); p(11, 3, 2, 3, '#ffffff'); break;
    case 'LIGHTNING_ARC':
      p(9, 2, 3, 3, '#ffffff'); p(6, 5, 4, 3, '#9cf6ff'); p(8, 8, 4, 3, '#62e0ff'); p(5, 11, 4, 3, '#ffffff'); break;
    case 'SPARK_TRIGGER':
      p(2, 7, 6, 2, '#ff52d8'); p(8, 4, 2, 8, '#ffffff'); p(10, 6, 3, 4, '#ff98ee'); p(12, 4, 2, 2, '#ffeb66'); p(12, 10, 2, 2, '#ffeb66'); break;
    case 'TIMER_BOLT':
      p(5, 4, 6, 8, '#ffd24c'); p(4, 5, 8, 6, '#ffd24c'); p(6, 6, 4, 4, '#241a2a'); p(7, 6, 1, 3, '#ffffff'); p(8, 8, 2, 1, '#ffffff'); break;
    case 'DOUBLE_CAST':
      p(3, 4, 8, 2, '#6ec6ff'); p(10, 3, 3, 4, '#ffffff'); p(3, 10, 8, 2, '#6ec6ff'); p(10, 9, 3, 4, '#ffffff'); break;
    case 'TRIPLE_SCATTER':
      p(3, 7, 3, 2, '#ffffff'); p(6, 3, 7, 2, '#4de2ff'); p(6, 7, 7, 2, '#4de2ff'); p(6, 11, 7, 2, '#4de2ff'); break;
    case 'MOD_SPLIT':
      p(2, 7, 4, 2, '#ffffff'); p(6, 4, 7, 2, '#ff70a6'); p(6, 7, 7, 2, '#ff70a6'); p(6, 10, 7, 2, '#ff70a6'); break;
    case 'MOD_BOUNCE':
      p(2, 12, 12, 2, '#7d8ca8'); p(3, 5, 2, 5, '#5cf29c'); p(5, 9, 3, 2, '#5cf29c'); p(8, 6, 3, 3, '#ffffff'); p(11, 4, 2, 2, '#5cf29c'); break;
    case 'MOD_HOMING':
      p(7, 3, 2, 10, '#ff6680'); p(3, 7, 10, 2, '#ff6680'); p(5, 5, 6, 6, '#2a1622'); p(7, 7, 2, 2, '#ffffff'); break;
    case 'MOD_OIL_TRAIL':
      p(4, 9, 8, 4, '#5a3d28'); p(6, 5, 4, 5, '#8c6242'); p(7, 3, 2, 3, '#c89468'); break;
    case 'MOD_WATER_TRAIL':
      p(4, 9, 8, 4, '#2478d8'); p(6, 5, 4, 5, '#4ea8ff'); p(7, 3, 2, 3, '#b8e4ff'); break;
    case 'MOD_LAVA_TRAIL':
      p(4, 9, 8, 4, '#e83d10'); p(6, 5, 4, 5, '#ff7b24'); p(7, 3, 2, 3, '#ffe266'); break;
    case 'MOD_GUNPOWDER_TRAIL':
      p(3, 10, 10, 3, '#544e5c'); p(5, 7, 6, 3, '#766e80'); p(7, 4, 2, 3, '#ff9030'); break;
    case 'MOD_ACID_TRAIL':
      p(4, 9, 8, 4, '#44b820'); p(6, 5, 4, 5, '#88ff52'); p(7, 3, 2, 3, '#dcffba'); break;
    case 'MOD_SPEED_PIERCE':
      p(2, 6, 5, 4, '#ffe875'); p(7, 4, 4, 8, '#ffba32'); p(11, 6, 3, 4, '#ffffff'); break;
    case 'MOD_ORBIT_FIRE':
      p(6, 6, 4, 4, '#ffffff'); p(3, 3, 3, 3, '#ff8020'); p(10, 10, 3, 3, '#ff8020'); p(10, 3, 2, 2, '#ffe066'); p(3, 10, 2, 2, '#ffe066'); break;
    default:
      p(5, 5, 6, 6);
  }

  const url = c.toDataURL();
  ICON_CACHE.set(spellId, url);
  return url;
}
