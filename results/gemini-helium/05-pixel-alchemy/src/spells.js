import { MAT, MAT_STATE, STATE_SOLID } from './materials.js';

// 22 distinct spells: Projectiles, Modifiers, Triggers, and Alchemy Specials!
export const SPELL_TYPE = {
  PROJECTILE: 'projectile',
  MODIFIER: 'modifier',
  TRIGGER: 'trigger',
};

export const SPELLS = {
  // --- Projectiles (11) ---
  spark: {
    id: 'spark', name: '스파크', short: 'SPK', type: SPELL_TYPE.PROJECTILE,
    mana: 5, delay: 0.13, speed: 340, dmg: 12, life: 1.0, gravity: 45,
    color: '#7ef3ff', radius: 2, blast: 0, carve: 2, lightRad: 72,
    desc: '빠르고 가벼운 마력탄. 낮은 마나 소모.',
  },
  firebolt: {
    id: 'firebolt', name: '파이어볼트', short: 'FIR', type: SPELL_TYPE.PROJECTILE,
    mana: 14, delay: 0.24, speed: 270, dmg: 22, life: 1.3, gravity: 75,
    color: '#ff9630', radius: 3, blast: 9, carve: 3, ignite: true, lightRad: 96,
    desc: '작은 화염 폭발과 함께 주변에 불을 붙인다.',
  },
  bomb: {
    id: 'bomb', name: '폭탄', short: 'BMB', type: SPELL_TYPE.PROJECTILE,
    mana: 30, delay: 0.55, speed: 175, dmg: 48, life: 1.8, gravity: 240,
    color: '#ff5244', radius: 4, blast: 26, carve: 5, ignite: true, lightRad: 112,
    desc: '지형을 크게 파내고 강체 조각을 분리하는 중폭탄.',
  },
  acid_orb: {
    id: 'acid_orb', name: '산성 구체', short: 'ACD', type: SPELL_TYPE.PROJECTILE,
    mana: 20, delay: 0.30, speed: 230, dmg: 20, life: 1.4, gravity: 120,
    color: '#74ff5e', radius: 3, splashMat: MAT.ACID, splashRad: 8, lightRad: 82,
    desc: '명중 시 산성액을 흩뿌려 지형과 금속을 녹인다.',
  },
  water_jet: {
    id: 'water_jet', name: '물 대포', short: 'WTR', type: SPELL_TYPE.PROJECTILE,
    mana: 8, delay: 0.14, speed: 260, dmg: 6, life: 0.85, gravity: 160,
    color: '#4ab8ff', radius: 3, splashMat: MAT.WATER, splashRad: 9, lightRad: 50,
    desc: '물을 분사해 불을 끄고 용암을 돌과 증기로 식힌다.',
  },
  oil_flask: {
    id: 'oil_flask', name: '기름 병', short: 'OIL', type: SPELL_TYPE.PROJECTILE,
    mana: 12, delay: 0.25, speed: 215, dmg: 4, life: 1.6, gravity: 210,
    color: '#9d72b8', radius: 4, splashMat: MAT.OIL, splashRad: 11, lightRad: 36,
    desc: '깨지며 인화성 기름 웅덩이를 만든다.',
  },
  sand_shot: {
    id: 'sand_shot', name: '모래 탄', short: 'SND', type: SPELL_TYPE.PROJECTILE,
    mana: 9, delay: 0.16, speed: 250, dmg: 10, life: 1.1, gravity: 185,
    color: '#eccb7a', radius: 3, splashMat: MAT.SAND, splashRad: 8, lightRad: 36,
    desc: '명중 위치에 모래 더미를 쏟아낸다.',
  },
  ice_shard: {
    id: 'ice_shard', name: '얼음 창', short: 'ICE', type: SPELL_TYPE.PROJECTILE,
    mana: 14, delay: 0.22, speed: 355, dmg: 20, life: 1.1, gravity: 35,
    color: '#a8ecff', radius: 3, freeze: true, splashMat: MAT.SNOW, splashRad: 5, lightRad: 68,
    desc: '물을 얼리고 적을 둔화시키는 예리한 얼음 창.',
  },
  lightning: {
    id: 'lightning', name: '번개 줄기', short: 'ZAP', type: SPELL_TYPE.PROJECTILE,
    mana: 34, delay: 0.45, speed: 680, dmg: 42, life: 0.28, gravity: 0,
    color: '#e8fbff', radius: 3, blast: 15, carve: 4, lightning: true, lightRad: 140,
    desc: '지형을 뚫고 물·금속으로 번지는 전격 광선.',
  },
  lava_drop: {
    id: 'lava_drop', name: '용암 방울', short: 'LVA', type: SPELL_TYPE.PROJECTILE,
    mana: 22, delay: 0.34, speed: 205, dmg: 26, life: 1.5, gravity: 195,
    color: '#ff6420', radius: 4, splashMat: MAT.LAVA, splashRad: 7, ignite: true, lightRad: 106,
    desc: '녹아내린 용암 덩어리를 던진다.',
  },
  teleport: {
    id: 'teleport', name: '순간이동', short: 'TLP', type: SPELL_TYPE.PROJECTILE,
    mana: 26, delay: 0.35, speed: 390, dmg: 0, life: 0.65, gravity: 30,
    color: '#d48cff', radius: 2, teleport: true, lightRad: 84,
    desc: '명중한 안전한 빈 공간으로 시전자를 이동시킨다.',
  },

  // --- Modifiers (8) ---
  split: {
    id: 'split', name: '분열', short: '×3', type: SPELL_TYPE.MODIFIER,
    mana: 10, delay: 0.05, color: '#ffe169',
    desc: '다음 주문을 부채꼴 3발로 분열 발사한다.',
  },
  bounce: {
    id: 'bounce', name: '튕김', short: 'BNC', type: SPELL_TYPE.MODIFIER,
    mana: 6, delay: 0.02, color: '#7dffb2',
    desc: '다음 투사체가 지형 벽면에서 최대 4회 튕긴다.',
  },
  homing: {
    id: 'homing', name: '유도', short: 'HOM', type: SPELL_TYPE.MODIFIER,
    mana: 12, delay: 0.04, color: '#ff85d8',
    desc: '다음 투사체가 가까운 적을 추적해 휘어진다.',
  },
  accelerate: {
    id: 'accelerate', name: '가속', short: 'ACC', type: SPELL_TYPE.MODIFIER,
    mana: 5, delay: -0.04, color: '#8ab8ff',
    desc: '투사체 속도와 사거리, 피해량을 크게 높인다.',
  },
  trail_oil: {
    id: 'trail_oil', name: '기름 궤적', short: 'T-O', type: SPELL_TYPE.MODIFIER,
    mana: 7, delay: 0.03, color: '#b482cc', trailMat: MAT.OIL,
    desc: '비행 경로에 인화성 기름을 흩뿌린다.',
  },
  trail_fire: {
    id: 'trail_fire', name: '불꽃 궤적', short: 'T-F', type: SPELL_TYPE.MODIFIER,
    mana: 9, delay: 0.03, color: '#ffaa44', trailMat: MAT.FIRE,
    desc: '비행 경로에 불과 불씨를 남긴다.',
  },
  trail_acid: {
    id: 'trail_acid', name: '산성 궤적', short: 'T-A', type: SPELL_TYPE.MODIFIER,
    mana: 11, delay: 0.04, color: '#86ff5c', trailMat: MAT.ACID,
    desc: '비행 경로 아래로 산성을 흘린다.',
  },
  trail_gunpowder: {
    id: 'trail_gunpowder', name: '화약 궤적', short: 'T-G', type: SPELL_TYPE.MODIFIER,
    mana: 10, delay: 0.04, color: '#b4adb8', trailMat: MAT.GUNPOWDER,
    desc: '비행 경로에 폭발성 화약 가루를 뿌린다.',
  },

  // --- Triggers (3) ---
  trigger_hit: {
    id: 'trigger_hit', name: '명중 트리거', short: 'TRG', type: SPELL_TYPE.TRIGGER,
    mana: 8, delay: 0.05, color: '#ffd166', triggerOn: 'hit',
    desc: '다음 투사체가 지형/적에 명중하면 그 뒤의 주문을 발동한다.',
  },
  trigger_timer: {
    id: 'trigger_timer', name: '시한 트리거', short: 'TMR', type: SPELL_TYPE.TRIGGER,
    mana: 8, delay: 0.05, color: '#70e1ff', triggerOn: 'timer',
    desc: '다음 투사체가 0.42초 뒤 공중에서 그 뒤의 주문을 발동한다.',
  },
  trigger_death: {
    id: 'trigger_death', name: '소멸 트리거', short: 'END', type: SPELL_TYPE.TRIGGER,
    mana: 7, delay: 0.04, color: '#ff96a8', triggerOn: 'death',
    desc: '다음 투사체가 소멸할 때 그 뒤의 주문을 발동한다.',
  },
};

export const SPELL_IDS = Object.keys(SPELLS);
export const SPELL_COUNT = SPELL_IDS.length;

function makeEmptyMod() {
  return {
    splitCount: 1,
    bounces: 0,
    homing: false,
    speedMult: 1,
    dmgMult: 1,
    trails: [],
    manaAdd: 0,
    delayAdd: 0,
  };
}

function cloneMod(m) {
  return {
    splitCount: m.splitCount,
    bounces: m.bounces,
    homing: m.homing,
    speedMult: m.speedMult,
    dmgMult: m.dmgMult,
    trails: m.trails.slice(),
    manaAdd: m.manaAdd,
    delayAdd: m.delayAdd,
  };
}

// Recursive sequence compiler: order strictly determines modifiers & trigger payloads!
// Examples:
//   [split, firebolt]                  -> 3x firebolt
//   [trail_oil, firebolt]              -> 1x firebolt dripping oil behind it
//   [trigger_hit, oil_flask, split, firebolt] -> 1x oil_flask; on hit casts 3x firebolt!
//   [split, trigger_hit, spark, bounce, bomb] -> 3x spark; each hit launches bouncing bomb!
export function compileSpellSequence(slots, startIdx = 0, inheritedMod = null) {
  const mod = inheritedMod ? cloneMod(inheritedMod) : makeEmptyMod();
  let i = startIdx;

  while (i < slots.length) {
    const id = slots[i];
    const sp = SPELLS[id];
    if (!sp) { i++; continue; }

    if (sp.type === SPELL_TYPE.MODIFIER) {
      mod.manaAdd += sp.mana;
      mod.delayAdd += sp.delay;
      if (id === 'split') mod.splitCount = Math.min(9, mod.splitCount * 3);
      else if (id === 'bounce') mod.bounces += 4;
      else if (id === 'homing') mod.homing = true;
      else if (id === 'accelerate') { mod.speedMult *= 1.55; mod.dmgMult *= 1.3; }
      else if (sp.trailMat) mod.trails.push(sp.trailMat);
      i++;
      continue;
    }

    if (sp.type === SPELL_TYPE.TRIGGER) {
      mod.manaAdd += sp.mana;
      mod.delayAdd += sp.delay;
      // Host projectile is the next node (with current modifiers!)
      const hostRes = compileSpellSequence(slots, i + 1, mod);
      if (!hostRes.node) {
        return { node: null, nextIdx: hostRes.nextIdx };
      }
      // Payload is the complete node immediately following the host!
      const payloadRes = compileSpellSequence(slots, hostRes.nextIdx, null);
      hostRes.node.trigger = {
        on: sp.triggerOn,
        payload: payloadRes.node,
      };
      return {
        node: hostRes.node,
        nextIdx: payloadRes.nextIdx,
      };
    }

    // Projectile
    return {
      node: {
        spellId: id,
        spell: sp,
        mod,
        trigger: null,
      },
      nextIdx: i + 1,
    };
  }

  return { node: null, nextIdx: i };
}

export function compileWandCast(slots) {
  const actions = [];
  let idx = 0;
  let guard = 0;
  while (idx < slots.length && guard++ < 24) {
    const res = compileSpellSequence(slots, idx, null);
    if (!res.node) break;
    actions.push(res.node);
    if (res.nextIdx <= idx) break;
    idx = res.nextIdx;
  }
  return actions;
}

export function estimateNodeMana(node) {
  if (!node) return 0;
  let total = node.spell.mana + node.mod.manaAdd;
  if (node.trigger && node.trigger.payload) {
    total += estimateNodeMana(node.trigger.payload);
  }
  return Math.max(1, total);
}

export function estimateNodeDelay(node) {
  if (!node) return 0.1;
  let d = node.spell.delay + node.mod.delayAdd;
  if (node.trigger && node.trigger.payload) d += 0.04;
  return Math.max(0.06, d);
}

export function formatNodeTree(node) {
  if (!node) return '(없음)';
  const mods = [];
  if (node.mod.splitCount > 1) mods.push(`×${node.mod.splitCount}`);
  if (node.mod.bounces > 0) mods.push('튕김');
  if (node.mod.homing) mods.push('유도');
  if (node.mod.speedMult > 1.05) mods.push('가속');
  for (const t of node.mod.trails) {
    mods.push(t === MAT.OIL ? '기름궤적' : t === MAT.FIRE ? '불궤적' : t === MAT.ACID ? '산궤적' : '화약궤적');
  }
  const head = (mods.length ? `[${mods.join('+')}] ` : '') + node.spell.name;
  if (node.trigger && node.trigger.payload) {
    const trg = node.trigger.on === 'hit' ? '명중→' : node.trigger.on === 'timer' ? '시한→' : '소멸→';
    return `${head} (${trg} ${formatNodeTree(node.trigger.payload)})`;
  }
  return head;
}

export class Wand {
  constructor(name, slots, maxMana = 120, manaRegen = 42, castDelay = 0.06, maxSlots = 7) {
    this.name = name;
    this.slots = slots.slice();
    this.maxSlots = maxSlots;
    this.maxMana = maxMana;
    this.mana = maxMana;
    this.manaRegen = manaRegen;
    this.baseDelay = castDelay;
    this.cooldown = 0;
  }

  getCompiled() {
    return compileWandCast(this.slots);
  }
}

export function createStarterWands() {
  return [
    new Wand('연금술 지팡이', ['trigger_hit', 'oil_flask', 'split', 'firebolt'], 140, 48, 0.06, 7),
    new Wand('파괴의 봉', ['bounce', 'trail_gunpowder', 'spark', 'bomb'], 160, 44, 0.08, 7),
    new Wand('원소 변환기', ['water_jet', 'ice_shard', 'acid_orb'], 135, 52, 0.05, 7),
  ];
}

export class ProjectileManager {
  constructor() {
    this.list = [];
    this.onCast = null; // audio hook
    this.onHit = null;
    this.onTeleport = null;
    this.maxProjectiles = 180;
  }

  clear() {
    this.list.length = 0;
  }

  castNode(node, x, y, angle, ownerIsPlayer, owner = null) {
    if (!node) return;
    const count = Math.min(9, node.mod.splitCount || 1);
    const spreadStep = count === 1 ? 0 : Math.min(0.24, 0.56 / Math.max(1, count - 1));
    const startA = angle - (spreadStep * (count - 1)) * 0.5;

    for (let i = 0; i < count; i++) {
      if (this.list.length >= this.maxProjectiles) break;
      const a = startA + spreadStep * i;
      const spd = node.spell.speed * (node.mod.speedMult || 1);
      this.list.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        angle: a,
        spellId: node.spellId,
        spell: node.spell,
        mod: node.mod,
        bouncesLeft: node.mod.bounces || 0,
        trigger: node.trigger,
        timerFired: false,
        age: 0,
        life: node.spell.life * (node.mod.speedMult > 1 ? 1.1 : 1),
        ownerIsPlayer,
        owner,
        alive: true,
        hist: [[x, y]],
        trailAccum: 0,
      });
    }
    if (this.onCast) this.onCast(node.spellId, x, y);
  }

  fireDirect(spellId, x, y, angle, ownerIsPlayer = false, owner = null) {
    const sp = SPELLS[spellId];
    if (!sp) return;
    this.castNode({ spellId, spell: sp, mod: makeEmptyMod(), trigger: null }, x, y, angle, ownerIsPlayer, owner);
  }

  step(world, rigidBodies, entities, dt) {
    const list = this.list;
    const spawnedTriggers = [];

    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (!p.alive) continue;
      const sp = p.spell;

      p.age += dt;

      // Timer trigger in midair!
      if (p.trigger && p.trigger.on === 'timer' && !p.timerFired && p.age >= 0.42) {
        p.timerFired = true;
        spawnedTriggers.push({ node: p.trigger.payload, x: p.x, y: p.y, angle: Math.atan2(p.vy, p.vx), op: p.ownerIsPlayer, owner: p.owner });
      }

      if (p.age >= p.life) {
        if (p.trigger && p.trigger.on === 'death' && p.trigger.payload) {
          spawnedTriggers.push({ node: p.trigger.payload, x: p.x, y: p.y, angle: Math.atan2(p.vy, p.vx), op: p.ownerIsPlayer, owner: p.owner });
        }
        p.alive = false;
        continue;
      }

      // Homing modifier curves toward nearest living target
      if (p.mod.homing) {
        let best = null;
        let bestD = 260;
        for (const e of entities) {
          if (!e.alive) continue;
          if (p.ownerIsPlayer ? e.isPlayer : !e.isPlayer) continue;
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d < bestD) { bestD = d; best = e; }
        }
        if (best) {
          const curA = Math.atan2(p.vy, p.vx);
          const tgtA = Math.atan2(best.y - p.y, best.x - p.x);
          let da = tgtA - curA;
          while (da > Math.PI) da -= Math.PI * 2;
          while (da < -Math.PI) da += Math.PI * 2;
          const spd = Math.hypot(p.vx, p.vy);
          const na = curA + Math.max(-7.5 * dt, Math.min(7.5 * dt, da));
          p.vx = Math.cos(na) * spd;
          p.vy = Math.sin(na) * spd;
        }
      }

      p.vy += sp.gravity * dt;

      // Sub-step ray march so fast projectiles never tunnel through thin walls!
      const moveX = p.vx * dt;
      const moveY = p.vy * dt;
      const dist = Math.hypot(moveX, moveY);
      const steps = Math.max(1, Math.ceil(dist / 2.2));
      const sx = moveX / steps;
      const sy = moveY / steps;

      let hit = false;
      let hitEntity = null;
      let hitNx = 0, hitNy = 0;

      for (let s = 0; s < steps; s++) {
        const nx = p.x + sx;
        const ny = p.y + sy;

        // Trail modifiers paint materials right along the flight path!
        if (p.mod.trails && p.mod.trails.length > 0) {
          p.trailAccum += 1;
          if (p.trailAccum >= 2) {
            p.trailAccum = 0;
            for (const tm of p.mod.trails) {
              if (tm === MAT.FIRE) {
                world.paintCircle(p.x, p.y, 1.5, Math.random() < 0.8 ? MAT.FIRE : MAT.EMBER, true);
              } else {
                world.paintCircle(p.x, p.y + 1, 1.8, tm, true, 0.85);
              }
            }
          }
        }

        // Spell innate sparks/effects
        if (p.spellId === 'firebolt' && Math.random() < 0.35) {
          world.set(p.x | 0, p.y | 0, MAT.FIRE, true, 16);
        } else if (p.spellId === 'lightning' && Math.random() < 0.5) {
          world.set((p.x + (Math.random() - 0.5) * 4) | 0, (p.y + (Math.random() - 0.5) * 4) | 0, MAT.FIRE, true, 10);
        } else if (p.spellId === 'water_jet' && Math.random() < 0.7) {
          world.set(p.x | 0, p.y | 0, MAT.WATER, true);
        } else if (p.spellId === 'lava_drop' && Math.random() < 0.4) {
          world.set(p.x | 0, p.y | 0, MAT.LAVA, true);
        }

        // Check enemy/player hit
        for (const e of entities) {
          if (!e.alive) continue;
          if (e === p.owner && p.age < 0.14) continue;
          if (p.ownerIsPlayer ? e.isPlayer : !e.isPlayer) continue;
          const rx = nx - e.x;
          const ry = ny - (e.y - e.h * 0.1);
          if (Math.abs(rx) < e.w * 0.58 + sp.radius && Math.abs(ry) < e.h * 0.56 + sp.radius) {
            hit = true;
            hitEntity = e;
            p.x = nx;
            p.y = ny;
            break;
          }
        }
        if (hit) break;

        // Check terrain & rigid body hit
        const hitWorld = world.isSolid(nx | 0, ny | 0);
        const hitRB = !hitWorld && rigidBodies && rigidBodies.sampleSolidAtWorld(nx, ny);
        if (hitWorld || hitRB) {
          if (p.bouncesLeft > 0) {
            p.bouncesLeft--;
            // Estimate reflection normal
            const solidX = world.isSolid((p.x + Math.sign(sx) * 2) | 0, p.y | 0) || (rigidBodies && rigidBodies.sampleSolidAtWorld(p.x + Math.sign(sx) * 2, p.y));
            const solidY = world.isSolid(p.x | 0, (p.y + Math.sign(sy) * 2) | 0) || (rigidBodies && rigidBodies.sampleSolidAtWorld(p.x, p.y + Math.sign(sy) * 2));
            if (solidX) { p.vx = -p.vx * 0.85; hitNx = -Math.sign(sx); }
            if (solidY) { p.vy = -p.vy * 0.82; hitNy = -Math.sign(sy); }
            if (!solidX && !solidY) { p.vx = -p.vx * 0.8; p.vy = -p.vy * 0.8; }
            if (p.onBounce) p.onBounce(p);
            break;
          }
          hit = true;
          hitNx = -Math.sign(sx);
          hitNy = -Math.sign(sy);
          // Slight pullback for splash/teleport safety
          break;
        }

        // Firebolt/spark ignites flammable powders/liquids mid-flight!
        if (sp.ignite) {
          const m = world.get(nx | 0, ny | 0);
          if (m === MAT.OIL || m === MAT.GUNPOWDER || m === MAT.TOXIC_GAS) {
            world.set(nx | 0, ny | 0, MAT.FIRE, true, 36);
            if (m === MAT.GUNPOWDER) world.queueExplosion(nx | 0, ny | 0, 20, 5);
          }
        }
        // Ice shard freezes water on contact!
        if (sp.freeze) {
          const m = world.get(nx | 0, ny | 0);
          if (m === MAT.WATER) {
            world.paintCircle(nx, ny, 4, MAT.ICE, false);
          }
        }

        p.x = nx;
        p.y = ny;
      }

      p.angle = Math.atan2(p.vy, p.vx);
      p.hist.push([p.x, p.y]);
      if (p.hist.length > 7) p.hist.shift();

      if (hit) {
        this._resolveImpact(p, hitEntity, hitNx, hitNy, world, rigidBodies, entities, spawnedTriggers);
        p.alive = false;
      }
    }

    // Remove dead
    let wIdx = 0;
    for (let i = 0; i < list.length; i++) {
      if (list[i].alive) list[wIdx++] = list[i];
    }
    list.length = wIdx;

    // Spawn triggered payloads!
    for (const tr of spawnedTriggers) {
      if (tr.node) {
        this.castNode(tr.node, tr.x, tr.y, tr.angle, tr.op, tr.owner);
      }
    }
  }

  _resolveImpact(p, hitEntity, nx, ny, world, rigidBodies, entities, spawnedTriggers) {
    const sp = p.spell;
    const dmg = sp.dmg * (p.mod.dmgMult || 1);

    if (hitEntity && dmg > 0) {
      const kind = sp.ignite ? 'fire' : sp.freeze ? 'ice' : sp.splashMat === MAT.ACID ? 'acid' : sp.lightning ? 'lightning' : 'magic';
      hitEntity.takeDamage(dmg, kind, world);
      if (sp.freeze) hitEntity.frozen = Math.min(100, hitEntity.frozen + 55);
      if (sp.ignite && hitEntity.wet < 6) {
        hitEntity.onFire = Math.min(100, hitEntity.onFire + (hitEntity.oiled > 5 ? 95 : 35));
      }
    }

    // Material splash
    if (sp.splashMat) {
      world.paintCircle(p.x, p.y, sp.splashRad || 7, sp.splashMat, false, 0.92);
    }

    // Blast / terrain carving
    if (sp.blast && sp.blast > 0) {
      world.queueExplosion(p.x, p.y, sp.blast, sp.carve || 4);
      if (rigidBodies) rigidBodies.damageCircle(p.x, p.y, sp.blast, sp.carve || 4, world);
      // Area splash damage to entities
      for (const e of entities) {
        if (!e.alive) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < sp.blast + 14) {
          const f = 1 - d / (sp.blast + 14);
          if (e !== hitEntity) {
            e.takeDamage(dmg * f * 0.75, sp.ignite ? 'fire' : 'blast', world);
          }
          e.vx += ((e.x - p.x) / (d || 1)) * 120 * f;
          e.vy += ((e.y - p.y) / (d || 1)) * 90 * f - 45 * f;
        }
      }
    } else if (sp.ignite) {
      world.paintCircle(p.x, p.y, 4, MAT.FIRE, true);
      if (rigidBodies) {
        for (const rb of rigidBodies.bodies) {
          if (Math.hypot(rb.x - p.x, rb.y - p.y) < rb.radius + 8) {
            const loc = rb.worldToLocal(p.x, p.y);
            if (loc.lx >= 0 && loc.lx < rb.w && loc.ly >= 0 && loc.ly < rb.h) {
              rb.igniteAtLocal(loc.lx, loc.ly, 32);
            }
          }
        }
      }
    } else if (sp.carve) {
      world.paintCircle(p.x, p.y, sp.carve, MAT.EMPTY, false);
      if (sp.carve >= 2) {
        world.markStructuralDirty(p.x - 28, p.y - 28, p.x + 28, p.y + 28);
      }
      if (rigidBodies) rigidBodies.damageCircle(p.x, p.y, sp.carve + 2, 2, world);
    }

    // Lightning conductive shock through water/metal!
    if (sp.lightning) {
      for (const e of entities) {
        if (!e.alive || e === hitEntity) continue;
        if (e.wet > 8 && Math.hypot(e.x - p.x, e.y - p.y) < 95) {
          e.takeDamage(28, 'lightning', world);
        }
      }
    }

    // Teleport player safely
    if (sp.teleport && p.owner && p.owner.isPlayer && this.onTeleport) {
      this.onTeleport(p.owner, p.x + nx * 8, p.y + ny * 8);
    }

    if (this.onHit) this.onHit(p.spellId, p.x, p.y);

    // Fire trigger payload on hit OR death!
    if (p.trigger && (p.trigger.on === 'hit' || p.trigger.on === 'death') && p.trigger.payload) {
      const outA = hitEntity ? Math.atan2(p.vy, p.vx) : (nx !== 0 || ny !== 0 ? Math.atan2(ny, nx) : -Math.PI * 0.5);
      spawnedTriggers.push({
        node: p.trigger.payload,
        x: p.x + nx * 3,
        y: p.y + ny * 3,
        angle: outA,
        op: p.ownerIsPlayer,
        owner: p.owner,
      });
    }
  }

  render(ctx, camX, camY) {
    for (const p of this.list) {
      if (!p.alive) continue;
      const sx = p.x - camX;
      const sy = p.y - camY;
      // Trail line
      if (p.hist.length >= 2) {
        ctx.save();
        ctx.strokeStyle = p.spell.color;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = p.spellId === 'lightning' ? 2.5 : Math.max(1.5, p.spell.radius * 0.85);
        ctx.beginPath();
        ctx.moveTo(p.hist[0][0] - camX, p.hist[0][1] - camY);
        for (let k = 1; k < p.hist.length; k++) {
          ctx.lineTo(p.hist[k][0] - camX, p.hist[k][1] - camY);
        }
        ctx.stroke();
        ctx.restore();
      }
      // Bright core
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1.5, p.spell.radius * 0.65), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.spell.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx, sy, p.spell.radius + 0.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}
