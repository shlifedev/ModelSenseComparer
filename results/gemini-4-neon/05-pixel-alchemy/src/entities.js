// Entities, Player Controller, 7 Enemy Types + 1 Boss, and Shared Material Physics & Stain Rules
// CRITICAL DESIGN: Player, ALL 7 Enemies, and the Boss run through the EXACT SAME
// `stepActorPhysicsAndAlchemy()` function — so luring enemies or the boss into oil + lighting them,
// dousing fire with water, dissolving metal golems in acid, or crushing foes with falling rigid bodies
// works 100% emergently from shared material rules with zero special-case hacks!

import { MAT, MAT_LIQUID } from './materials.js';
import { SPELLS, createStarterWands, createStarterInventory } from './spells.js';

// ============================================================================
// Enemy & Boss Catalog (7 Distinct Enemies + 1 Boss)
// ============================================================================
export const ENEMY_DEFS = {
  CAVE_IMP: {
    type: 'CAVE_IMP',
    nameKo: '동굴 고블린',
    w: 8, h: 12,
    hp: 42,
    speed: 1.05,
    fly: false,
    gravity: 0.14,
    gold: 12,
    range: 135,
    fireRate: 78,
    spell: 'SPARK_BOLT',
    bleedMat: null,
    colors: { body: '#6e8c54', hood: '#495c3a', eye: '#ffd44a', accent: '#9bb878' },
  },
  EMBER_BAT: {
    type: 'EMBER_BAT',
    nameKo: '화염 박쥐',
    w: 10, h: 8,
    hp: 32,
    speed: 1.35,
    fly: true,
    gravity: 0.0,
    gold: 14,
    range: 115,
    fireRate: 95,
    spell: 'SPARK_BOLT',
    bleedMat: MAT.FIRE,
    wetWeak: true, // quenching wet wings causes extra shock!
    colors: { body: '#6e2824', hood: '#ff7b24', eye: '#fff088', accent: '#c43e20' },
  },
  OIL_SLIME: {
    type: 'OIL_SLIME',
    nameKo: '기름 슬라임',
    w: 10, h: 9,
    hp: 48,
    speed: 0.78,
    fly: false,
    gravity: 0.14,
    gold: 15,
    range: 68,
    fireRate: 90,
    spell: null, // melee jumper + bleeds OIL!
    bleedMat: MAT.OIL,
    colors: { body: '#3b2e26', hood: '#665042', eye: '#ffae38', accent: '#241b16' },
  },
  ACID_CRAWLER: {
    type: 'ACID_CRAWLER',
    nameKo: '산성 거미',
    w: 11, h: 9,
    hp: 54,
    speed: 1.12,
    fly: false,
    gravity: 0.13,
    gold: 20,
    range: 140,
    fireRate: 96,
    spell: 'ACID_BALL',
    bleedMat: MAT.ACID,
    colors: { body: '#2e592c', hood: '#78e84a', eye: '#e4ff90', accent: '#1d381e' },
  },
  TOXIC_SPORE: {
    type: 'TOXIC_SPORE',
    nameKo: '독 포자체',
    w: 10, h: 12,
    hp: 44,
    speed: 0.68,
    fly: true,
    gravity: 0.0,
    gold: 18,
    range: 110,
    fireRate: 85,
    spell: null, // emits clouds of POISON & TOXIC_GAS!
    bleedMat: MAT.POISON,
    colors: { body: '#6c2e8a', hood: '#b854e8', eye: '#a6ff78', accent: '#481b5e' },
  },
  IRON_GOLEM: {
    type: 'IRON_GOLEM',
    nameKo: '강철 골렘',
    w: 12, h: 16,
    hp: 115,
    speed: 0.56,
    fly: false,
    gravity: 0.22,
    gold: 35,
    range: 145,
    fireRate: 105,
    spell: 'BOMB',
    bleedMat: null,
    armor: 0.45, // resists raw magic, but acid/oil+fire/lava melt it via shared rules!
    colors: { body: '#6c7a8c', hood: '#98a8bc', eye: '#ff5238', accent: '#404a58' },
  },
  PYRO_ACOLYTE: {
    type: 'PYRO_ACOLYTE',
    nameKo: '용암 마도사',
    w: 9, h: 14,
    hp: 68,
    speed: 0.92,
    fly: true,
    gravity: 0.0,
    gold: 28,
    range: 165,
    fireRate: 82,
    spell: 'FIREBOLT',
    bleedMat: MAT.LAVA,
    colors: { body: '#7c2420', hood: '#c83c24', eye: '#ffde58', accent: '#ff962e' },
  },
  BOSS_COLOSSUS: {
    type: 'BOSS_COLOSSUS',
    nameKo: '연금술 거신 · 아케인 콜로서스',
    isBoss: true,
    w: 24, h: 30,
    hp: 460,
    speed: 0.72,
    fly: true,
    gravity: 0.02,
    gold: 250,
    range: 240,
    fireRate: 70,
    spell: 'FIREBOLT',
    bleedMat: MAT.GOLD,
    armor: 0.2,
    colors: { body: '#4b4668', hood: '#7e70a8', eye: '#ff6e2e', accent: '#e8c454' },
  },
};

export const ENEMY_SPECIES_LIST = Object.values(ENEMY_DEFS).filter((d) => !d.isBoss);
export const BOSS_DEF = ENEMY_DEFS.BOSS_COLOSSUS;

// ============================================================================
// Base Actor (Shared by Player, Enemies, and Boss)
// ============================================================================
export class Actor {
  constructor(x, y, w, h, maxHp, isPlayer = false) {
    this.x = x; // horizontal center
    this.y = y; // bottom (feet)
    this.vx = 0;
    this.vy = 0;
    this.w = w;
    this.h = h;
    this.hp = maxHp;
    this.maxHp = maxHp;
    this.isPlayer = isPlayer;
    this.alive = true;
    this.facing = 1;
    this.onGround = false;
    this.inLiquid = false;
    this.submergeFrac = 0;
    this.headSubmerged = false;
    this.oxygen = 100;
    this.maxOxygen = 100;
    this.armor = 0;
    this.hurtFlash = 0;
    this.animTimer = 0;
    this.bleedMat = null;
    this.wetWeak = false;

    // Shared material stains (0..100) — identical rules for player, enemies & boss!
    this.stains = {
      wet: 0,
      oiled: 0,
      burning: 0,
      poisoned: 0,
      acidic: 0,
      slimed: 0,
    };
  }

  ignite(amount = 55) {
    // Being WET prevents catching fire! (Core rule)
    if (this.stains.wet > 14) {
      this.stains.wet = Math.max(0, this.stains.wet - 10);
      return false;
    }
    // Being OILED makes ignition dramatically stronger!
    const oilBoost = this.stains.oiled > 8 ? 1.85 : 1.0;
    this.stains.burning = Math.min(100, Math.max(this.stains.burning, amount * oilBoost));
    return true;
  }

  takeDamage(amount, kind = 'magic', kbX = 0, kbY = 0) {
    if (!this.alive || amount <= 0) return;
    let dmg = amount;
    if (kind === 'magic' && this.armor > 0) {
      dmg *= (1 - this.armor);
    }
    if (kind === 'fire' && this.stains.wet > 15) {
      dmg *= 0.2; // wet reduces fire damage drastically
    }
    if (kind === 'fire' && this.stains.oiled > 10) {
      dmg *= 1.85; // oil amplifies fire damage!
    }
    this.hp -= dmg;
    this.hurtFlash = 8;
    if (kbX || kbY) {
      this.vx += kbX;
      this.vy += kbY;
    }
    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
    }
  }
}

export class Player extends Actor {
  constructor(x, y) {
    super(x, y, 8, 14, 120, true);
    this.levitateFuel = 100;
    this.maxLevitateFuel = 100;
    this.wands = createStarterWands();
    this.activeWand = 0;
    this.spellInventory = createStarterInventory();
    this.aimAngle = 0;
    this.gold = 0;
    this.kills = 0;
    this.bossDefeated = false;
    this.invulnFrames = 0;
  }

  get wand() {
    return this.wands[this.activeWand];
  }

  takeDamage(amount, kind = 'magic', kbX = 0, kbY = 0) {
    if (kind === 'contact' && this.invulnFrames > 0) return;
    super.takeDamage(amount, kind, kbX, kbY);
    if (kind === 'contact' || kind === 'magic' || kind === 'explosion') {
      this.invulnFrames = 14;
    }
  }
}

export class Enemy extends Actor {
  constructor(def, x, y) {
    super(x, y, def.w, def.h, def.hp, false);
    this.def = def;
    this.type = def.type;
    this.isBoss = !!def.isBoss;
    this.armor = def.armor || 0;
    this.bleedMat = def.bleedMat;
    this.wetWeak = !!def.wetWeak;
    this.aiTimer = Math.floor(Math.random() * 40);
    this.fireCooldown = 30 + Math.floor(Math.random() * 50);
    this.patrolDir = Math.random() < 0.5 ? -1 : 1;
    this.bossPhase = 0;
    this.bossAttackIdx = 0;
    this.telegraphTimer = 0;
    this.homeX = x;
    this.homeY = y;
  }
}

// ============================================================================
// Shared Pixel-Terrain Movement, Swimming, Buoyancy, RigidBody Interaction,
// and Material Stain/Alchemy Engine (100% shared across Player, Enemies & Boss)
// ============================================================================
function overlapsSolidTerrain(world, rigidBodies, cx, bottomY, w, h) {
  const hw = w * 0.5;
  const x0 = Math.floor(cx - hw + 0.6);
  const x1 = Math.floor(cx + hw - 0.6);
  const y0 = Math.floor(bottomY - h + 0.6);
  const y1 = Math.floor(bottomY - 0.2);

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (world.isSolid(x, y)) return true;
    }
  }
  // Also allow standing on & colliding with Rigid Bodies!
  if (rigidBodies && rigidBodies.bodies.length > 0) {
    const samplePts = [
      [x0, y1], [x1, y1], [cx, y1],
      [x0, (y0 + y1) * 0.5], [x1, (y0 + y1) * 0.5],
      [cx, y0],
    ];
    for (let i = 0; i < samplePts.length; i++) {
      if (rigidBodies.samplePoint(samplePts[i][0], samplePts[i][1])) return true;
    }
  }
  return false;
}

export function stepActorPhysicsAndAlchemy(actor, world, rigidBodies, projectiles, audio, opts = {}) {
  if (!actor.alive) return;
  const {
    moveX = 0,
    moveY = 0,
    levitate = false,
    gravity = 0.15,
    maxWalkSpeed = 1.65,
    fly = false,
  } = opts;

  actor.animTimer++;
  if (actor.hurtFlash > 0) actor.hurtFlash--;
  if (actor.isPlayer && actor.invulnFrames > 0) actor.invulnFrames--;

  // 1. Sample surrounding world cells for liquids, fire, hazards, gold!
  const hw = actor.w * 0.5;
  const x0 = Math.max(1, Math.floor(actor.x - hw));
  const x1 = Math.min(world.width - 2, Math.floor(actor.x + hw));
  const y0 = Math.max(1, Math.floor(actor.y - actor.h));
  const y1 = Math.min(world.height - 2, Math.floor(actor.y));

  let totalSamples = 0;
  let liquidCount = 0;
  let waterHits = 0, oilHits = 0, lavaHits = 0, acidHits = 0, fireHits = 0, poisonHits = 0, slimeHits = 0;
  let goldCollected = 0;

  const stepX = actor.w > 14 ? 2 : 1;
  const stepY = actor.h > 18 ? 2 : 1;
  for (let y = y0; y <= y1; y += stepY) {
    for (let x = x0; x <= x1; x += stepX) {
      totalSamples++;
      const m = world.get(x, y);
      if (m === MAT.EMPTY) continue;
      if (MAT_LIQUID[m]) liquidCount++;
      if (m === MAT.WATER) waterHits++;
      else if (m === MAT.OIL) oilHits++;
      else if (m === MAT.LAVA) lavaHits++;
      else if (m === MAT.ACID) acidHits++;
      else if (m === MAT.FIRE || m === MAT.EMBER) fireHits++;
      else if (m === MAT.POISON || m === MAT.TOXIC_GAS) poisonHits++;
      else if (m === MAT.SLIME) slimeHits++;
      else if (m === MAT.GOLD && actor.isPlayer) {
        world.set(x, y, MAT.EMPTY);
        goldCollected++;
      }
    }
  }

  if (goldCollected > 0 && actor.isPlayer) {
    actor.gold += goldCollected;
    if (audio) audio.play('gold', actor.x, actor.y);
  }

  const prevInLiquid = actor.inLiquid;
  actor.submergeFrac = totalSamples > 0 ? liquidCount / totalSamples : 0;
  actor.inLiquid = actor.submergeFrac > 0.18;
  if (actor.inLiquid && !prevInLiquid && Math.abs(actor.vy) > 1.2 && audio) {
    audio.play('splash', actor.x, actor.y);
  }

  // Head submersion & breath
  const headM = world.get(Math.round(actor.x), Math.round(actor.y - actor.h + 2));
  actor.headSubmerged = MAT_LIQUID[headM] === 1;
  if (actor.isPlayer) {
    if (actor.headSubmerged) {
      actor.oxygen = Math.max(0, actor.oxygen - 0.16);
      if (actor.oxygen <= 0 && (world.tick % 20 === 0)) {
        actor.takeDamage(4, 'drown');
      }
      if ((world.tick % 14 === 0) && projectiles) {
        projectiles.addParticle(actor.x, actor.y - actor.h, (Math.random() - 0.5) * 0.3, -0.7, '#b4e8ff', 22, 1);
      }
    } else {
      actor.oxygen = Math.min(actor.maxOxygen, actor.oxygen + 1.2);
    }
  }

  // 2. Shared Material Stain & Alchemy Status Rules (IDENTICAL for Player, Enemies, Boss!)
  const st = actor.stains;

  // Water wets actor, extinguishes fire, washes off oil/poison/slime
  if (waterHits > 0) {
    st.wet = Math.min(100, st.wet + 6 + waterHits * 2.5);
    if (st.burning > 0) {
      st.burning = 0;
      if (audio) audio.play('steam', actor.x, actor.y);
      world.set(Math.round(actor.x), Math.round(actor.y - actor.h), MAT.STEAM);
    }
    st.oiled = Math.max(0, st.oiled - 4);
    st.poisoned = Math.max(0, st.poisoned - 4);
    st.slimed = Math.max(0, st.slimed - 5);
    if (actor.wetWeak && (world.tick % 12 === 0)) {
      actor.takeDamage(5, 'water');
    }
  }

  // Oil coats actor -> slippery & super flammable!
  if (oilHits > 0) {
    st.oiled = Math.min(100, st.oiled + 5 + oilHits * 2.5);
    st.wet = Math.max(0, st.wet - 2.5);
  }

  // Slime slows movement & is flammable
  if (slimeHits > 0) {
    st.slimed = Math.min(100, st.slimed + 6 + slimeHits * 2);
  }

  // Poison / Toxic Gas -> toxic stain & DoT
  if (poisonHits > 0) {
    st.poisoned = Math.min(100, st.poisoned + 3.5 + poisonHits * 1.4);
  }

  // Acid -> immediate corrosive burn + acidic stain
  if (acidHits > 0) {
    st.acidic = Math.min(100, st.acidic + 8 + acidHits * 3);
    if ((world.tick % 6) === 0) {
      actor.takeDamage(actor.isPlayer ? 3.5 : 6.5, 'acid');
      if (audio) audio.play('acid', actor.x, actor.y);
    }
  }

  // Fire / Ember contact -> ignites UNLESS wet! (Much faster & stronger if oiled!)
  if (fireHits > 0) {
    if (st.wet > 14) {
      st.wet = Math.max(0, st.wet - 3.5);
      if (Math.random() < 0.2) world.set(Math.round(actor.x), Math.round(actor.y - actor.h), MAT.STEAM);
    } else {
      const rate = st.oiled > 8 ? 22 : 9;
      st.burning = Math.min(100, st.burning + rate);
    }
  }

  // Lava contact -> dries wet rapidly, heavy heat damage & intense ignition!
  if (lavaHits > 0) {
    if (st.wet > 0) st.wet = Math.max(0, st.wet - 10);
    st.burning = Math.min(100, st.burning + 30);
    if ((world.tick % 6) === 0) {
      actor.takeDamage(actor.isPlayer ? 5.5 : 10.5, 'fire');
    }
  }

  // Active stain ticking & environmental feedback
  if (st.burning > 0) {
    const oilFactor = st.oiled > 6 ? 2.1 : 1.0;
    const slimeFactor = st.slimed > 10 ? 1.45 : 1.0;
    if ((world.tick % 10) === 0) {
      const baseFireDmg = actor.isPlayer ? 2.2 : 4.2;
      actor.takeDamage(baseFireDmg * oilFactor * slimeFactor, 'fire');
    }
    // Burning actors emit real FIRE & SMOKE pixels -> they ignite oil/wood/gunpowder/moss around them!
    if (Math.random() < (st.oiled > 6 ? 0.52 : 0.26)) {
      const fx = Math.round(actor.x + (Math.random() - 0.5) * actor.w);
      const fy = Math.round(actor.y - Math.random() * actor.h);
      if (world.inBounds(fx, fy) && world.get(fx, fy) === MAT.EMPTY) {
        world.set(fx, fy, Math.random() < 0.72 ? MAT.FIRE : MAT.SMOKE, 26);
      }
    }
    // Oil feeds the fire longer before burning off!
    if (st.oiled > 0) {
      st.oiled = Math.max(0, st.oiled - 0.38);
      st.burning = Math.max(0, st.burning - 0.14);
    } else {
      st.burning = Math.max(0, st.burning - 0.42);
    }
  }

  if (st.poisoned > 0) {
    if ((world.tick % 16) === 0) {
      actor.takeDamage(actor.isPlayer ? 1.8 : 3.4, 'poison');
    }
    st.poisoned = Math.max(0, st.poisoned - 0.22);
  }

  if (st.acidic > 0) {
    if ((world.tick % 14) === 0) {
      actor.takeDamage(actor.isPlayer ? 1.5 : 3.0, 'acid');
    }
    st.acidic = Math.max(0, st.acidic - 0.85);
  }

  if (st.wet > 0) st.wet = Math.max(0, st.wet - 0.14);
  if (st.oiled > 0 && st.burning <= 0) st.oiled = Math.max(0, st.oiled - 0.08);
  if (st.slimed > 0) st.slimed = Math.max(0, st.slimed - 0.16);

  // Drip stain droplets into world occasionally for crisp visual feedback
  if (projectiles && (world.tick % 9 === 0)) {
    if (st.wet > 15) projectiles.addParticle(actor.x + (Math.random() - 0.5) * actor.w, actor.y - actor.h * 0.4, 0, 0.4, '#4caeff', 14, 1);
    else if (st.oiled > 15) projectiles.addParticle(actor.x + (Math.random() - 0.5) * actor.w, actor.y - actor.h * 0.4, 0, 0.3, '#543c2c', 16, 1);
    if (st.poisoned > 15) projectiles.addParticle(actor.x + (Math.random() - 0.5) * actor.w, actor.y - actor.h * 0.8, (Math.random() - 0.5) * 0.3, -0.4, '#c85eff', 16, 1);
  }

  // 3. Crush / impact check from heavy fast Rigid Bodies!
  if (rigidBodies && rigidBodies.bodies.length > 0) {
    for (let i = 0; i < rigidBodies.bodies.length; i++) {
      const rb = rigidBodies.bodies[i];
      if (!rb.alive) continue;
      const spd = Math.hypot(rb.vx, rb.vy);
      if (spd < 1.35 || rb.mass < 30) continue;
      const dx = actor.x - rb.x;
      const dy = (actor.y - actor.h * 0.5) - rb.y;
      const reach = rb.radius + actor.w * 0.55;
      if (dx * dx + dy * dy < reach * reach) {
        const crushDmg = Math.min(45, spd * rb.mass * 0.045);
        actor.takeDamage(crushDmg, 'crush', rb.vx * 0.6, rb.vy * 0.4);
        rb.vx *= 0.55;
        rb.vy *= 0.55;
      }
    }
  }

  if (!actor.alive) return;

  // 4. Horizontal & Vertical Movement (Step-up over bumpy pixel terrain + Swimming + Levitation!)
  const slimeSlow = st.slimed > 15 ? 0.6 : 1.0;
  const oilSlip = st.oiled > 20 ? 1.18 : 1.0;
  const effSpeed = maxWalkSpeed * slimeSlow * oilSlip;

  if (moveX !== 0) {
    actor.facing = moveX > 0 ? 1 : -1;
    const accel = actor.onGround ? 0.34 : actor.inLiquid ? 0.22 : 0.24;
    actor.vx += (moveX * effSpeed - actor.vx) * accel;
  } else {
    const friction = st.oiled > 20 ? 0.90 : actor.onGround ? 0.72 : actor.inLiquid ? 0.84 : 0.92;
    actor.vx *= friction;
    if (Math.abs(actor.vx) < 0.03) actor.vx = 0;
  }

  if (fly) {
    // Flying enemies / Boss
    const wetPenalty = actor.wetWeak && st.wet > 15 ? 0.45 : 1.0;
    actor.vy += (moveY * effSpeed * wetPenalty - actor.vy) * 0.16;
    if (actor.wetWeak && st.wet > 15) actor.vy += 0.10; // drenched bats sag downward!
  } else if (actor.inLiquid) {
    // Swimming & Buoyancy!
    const buoy = 0.045 * actor.submergeFrac;
    actor.vy += (gravity * 0.32 - buoy);
    if (levitate || moveY < 0) {
      actor.vy -= 0.24;
    } else if (moveY > 0) {
      actor.vy += 0.14;
    }
    actor.vy *= 0.86;
    if (actor.isPlayer) {
      actor.levitateFuel = Math.min(actor.maxLevitateFuel, actor.levitateFuel + 1.1);
    }
  } else {
    // Air / Ground + Levitation Pack!
    actor.vy += gravity;
    if (levitate) {
      if (!actor.isPlayer || actor.levitateFuel > 0) {
        actor.vy -= 0.34;
        if (actor.vy < -2.6) actor.vy = -2.6;
        if (actor.isPlayer) {
          actor.levitateFuel = Math.max(0, actor.levitateFuel - 1.35);
          if (projectiles && (world.tick & 1) === 0) {
            projectiles.addParticle(
              actor.x + (Math.random() - 0.5) * 4,
              actor.y + 1,
              (Math.random() - 0.5) * 0.4,
              1.1 + Math.random() * 0.7,
              '#9ce8ff',
              11,
              1
            );
          }
        }
      }
    }
  }

  // Clamp terminal velocities
  if (actor.vy > 4.6) actor.vy = 4.6;
  if (actor.vy < -4.0) actor.vy = -4.0;

  // Horizontal move with smooth pixel step-up (climbs uneven pixel caves up to 5px!)
  const maxStepUp = actor.isBoss ? 7 : 5;
  if (actor.vx !== 0) {
    const steps = Math.max(1, Math.ceil(Math.abs(actor.vx)));
    const dx = actor.vx / steps;
    for (let s = 0; s < steps; s++) {
      const nextX = actor.x + dx;
      if (!overlapsSolidTerrain(world, rigidBodies, nextX, actor.y, actor.w, actor.h)) {
        actor.x = nextX;
      } else {
        // Attempt smooth step-up over jagged pixels
        let stepped = false;
        for (let up = 1; up <= maxStepUp; up++) {
          if (!overlapsSolidTerrain(world, rigidBodies, nextX, actor.y - up, actor.w, actor.h)) {
            actor.x = nextX;
            actor.y -= up;
            stepped = true;
            break;
          }
        }
        if (!stepped) {
          actor.vx = 0;
          break;
        }
      }
    }
  }

  // Vertical move
  actor.onGround = false;
  if (actor.vy !== 0) {
    const steps = Math.max(1, Math.ceil(Math.abs(actor.vy)));
    const dy = actor.vy / steps;
    for (let s = 0; s < steps; s++) {
      const nextY = actor.y + dy;
      if (!overlapsSolidTerrain(world, rigidBodies, actor.x, nextY, actor.w, actor.h)) {
        actor.y = nextY;
      } else {
        if (dy > 0) actor.onGround = true;
        actor.vy = 0;
        break;
      }
    }
  } else {
    // Check if resting on ground
    if (overlapsSolidTerrain(world, rigidBodies, actor.x, actor.y + 1, actor.w, actor.h)) {
      actor.onGround = true;
    }
  }

  // Recharge player levitation fuel when grounded
  if (actor.isPlayer && actor.onGround) {
    actor.levitateFuel = Math.min(actor.maxLevitateFuel, actor.levitateFuel + 2.6);
  }

  // Safety anti-stuck nudge if terrain fell/froze around actor
  if (overlapsSolidTerrain(world, rigidBodies, actor.x, actor.y, actor.w, actor.h)) {
    for (let r = 1; r <= 6; r++) {
      if (!overlapsSolidTerrain(world, rigidBodies, actor.x, actor.y - r, actor.w, actor.h)) { actor.y -= r; break; }
      if (!overlapsSolidTerrain(world, rigidBodies, actor.x + r, actor.y, actor.w, actor.h)) { actor.x += r; break; }
      if (!overlapsSolidTerrain(world, rigidBodies, actor.x - r, actor.y, actor.w, actor.h)) { actor.x -= r; break; }
    }
  }
}

// ============================================================================
// Enemy & Boss AI Update Loop
// ============================================================================
export function stepEnemies(enemies, player, world, rigidBodies, projectiles, audio) {
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (!e.alive) {
      // Death reward: drop shimmering GOLD powder + bleed material into the CA world!
      const goldCount = e.isBoss ? 80 : Math.min(20, Math.max(6, Math.round(e.def.gold * 0.6)));
      for (let g = 0; g < goldCount; g++) {
        const gx = Math.round(e.x + (Math.random() - 0.5) * e.w);
        const gy = Math.round(e.y - Math.random() * e.h);
        if (world.inBounds(gx, gy) && !world.isSolid(gx, gy)) world.set(gx, gy, MAT.GOLD);
      }
      if (e.bleedMat !== null) {
        world.paintCircle(Math.round(e.x), Math.round(e.y - e.h * 0.5), e.isBoss ? 10 : 5, e.bleedMat, { overwriteSolid: false });
      }
      if (e.isBoss) {
        world.explode(Math.round(e.x), Math.round(e.y - e.h * 0.5), 32, 1.15);
        player.bossDefeated = true;
        if (audio) audio.play('bossRoar', e.x, e.y);
      }
      player.kills++;
      enemies.splice(i, 1);
      continue;
    }

    // Bleed material when hit! (Oil Slime bleeds OIL, Acid Crawler bleeds ACID, etc.)
    if (e.hurtFlash === 7 && e.bleedMat !== null) {
      world.paintCircle(Math.round(e.x), Math.round(e.y - e.h * 0.5), 2, e.bleedMat, { overwriteSolid: false });
    }

    const dx = player.x - e.x;
    const dy = (player.y - player.h * 0.5) - (e.y - e.h * 0.5);
    const dist = Math.hypot(dx, dy);

    // Skip far-away enemies (> 420px from player) to preserve CPU unless burning/boss
    if (dist > 420 && !e.isBoss && e.stains.burning <= 0) continue;

    e.aiTimer++;
    if (e.fireCooldown > 0) e.fireCooldown--;

    let moveX = 0;
    let moveY = 0;
    let levitate = false;

    if (e.isBoss) {
      // ===== BOSS AI: THE ALCHEMICAL COLOSSUS =====
      if (dist < 300 && player.alive) {
        // Hover smoothly toward optimal combat distance & drift over the arena
        const desiredX = Math.max(1650, Math.min(1920, player.x + (dx > 0 ? -72 : 72)));
        const desiredY = 740 + Math.sin(e.aiTimer * 0.03) * 55;
        moveX = Math.abs(desiredX - e.x) > 10 ? Math.sign(desiredX - e.x) : 0;
        moveY = Math.abs(desiredY - e.y) > 8 ? Math.sign(desiredY - e.y) : 0;
        e.facing = dx >= 0 ? 1 : -1;

        if (e.fireCooldown <= 0) {
          e.bossAttackIdx = (e.bossAttackIdx + 1) % 3;
          const aim = Math.atan2(dy, dx);
          if (e.bossAttackIdx === 0) {
            // Pattern 1: Sweeping Firebolt + Oil-Trail fan!
            for (let k = -2; k <= 2; k++) {
              projectiles.spawnActions([{
                spell: SPELLS.FIREBOLT,
                mods: { split: 1, bounces: 1, lifeAdd: 10, homing: 0, trails: k === 0 ? [MAT.LAVA] : [], speedMult: 0.85, damageAdd: -6, pierce: 0, digBonus: 0, orbitFire: 0, spread: 0 },
                payload: null,
              }], e.x, e.y - e.h * 0.55, aim + k * 0.22, 'enemy');
            }
            if (audio) audio.play('firebolt', e.x, e.y);
            e.fireCooldown = 92;
          } else if (e.bossAttackIdx === 1) {
            // Pattern 2: Acid & Bomb Alchemy Barrage!
            projectiles.spawnActions([{
              spell: SPELLS.ACID_BALL,
              mods: { split: 3, bounces: 0, lifeAdd: 0, homing: 0, trails: [], speedMult: 0.85, damageAdd: -4, pierce: 0, digBonus: 0, orbitFire: 0, spread: 0.35 },
              payload: null,
            }], e.x, e.y - e.h * 0.6, aim, 'enemy');
            projectiles.spawnActions([{
              spell: SPELLS.BOMB,
              mods: { split: 1, bounces: 2, lifeAdd: -12, homing: 0, trails: [MAT.OIL], speedMult: 0.9, damageAdd: -15, pierce: 0, digBonus: 0, orbitFire: 0, spread: 0 },
              payload: null,
            }], e.x, e.y - e.h * 0.4, aim - 0.15, 'enemy');
            e.fireCooldown = 105;
          } else {
            // Pattern 3: Cave-Quake Slam! Carves ceiling struts so stone chunks detach into falling Rigid Bodies!
            const slamX = Math.round(player.x + (Math.random() - 0.5) * 60);
            world.explode(Math.max(1620, Math.min(1950, slamX)), 668, 16, 1.0);
            projectiles.addFlash(e.x, e.y - 16, 255, 190, 80, 2.4, 14);
            if (audio) audio.play('bossRoar', e.x, e.y);
            e.fireCooldown = 98;
          }
        }
      }
    } else {
      // ===== STANDARD 7 ENEMY SPECIES AI =====
      const aware = dist < 210 && player.alive;
      if (e.stains.burning > 30 && !e.def.fly && (e.aiTimer % 35 < 20)) {
        // Burning walkers run around erratically (and can spread fire!)
        moveX = (e.aiTimer % 70 < 35) ? 1 : -1;
      } else if (aware) {
        if (e.def.fly) {
          const keepDist = e.type === 'PYRO_ACOLYTE' ? 95 : e.type === 'TOXIC_SPORE' ? 45 : 32;
          if (dist > keepDist) {
            moveX = dx > 4 ? 1 : dx < -4 ? -1 : 0;
            moveY = dy > 4 ? 1 : dy < -4 ? -1 : 0;
          } else if (e.type === 'PYRO_ACOLYTE' && dist < 55) {
            moveX = dx > 0 ? -1 : 1;
            moveY = -0.6;
          } else {
            moveY = Math.sin(e.aiTimer * 0.08) * 0.6;
          }
        } else {
          // Ground enemies chase player (can easily be lured into oil/acid/gunpowder traps!)
          if (Math.abs(dx) > (e.def.spell ? 56 : 6)) {
            moveX = dx > 0 ? 1 : -1;
          }
          // Hop occasionally when chasing or blocked or swimming
          if ((e.onGround && (e.type === 'OIL_SLIME' || e.type === 'ACID_CRAWLER') && (e.aiTimer % 48 === 0)) ||
              (e.onGround && dy < -18 && (e.aiTimer % 42 === 0))) {
            e.vy = -2.45;
          }
          if (e.inLiquid) levitate = true;
        }

        // Special species attacks
        if (e.type === 'TOXIC_SPORE' && (e.aiTimer % 28 === 0) && dist < 130) {
          world.paintCircle(Math.round(e.x), Math.round(e.y - 6), 3, Math.random() < 0.65 ? MAT.TOXIC_GAS : MAT.POISON, { overwriteSolid: false });
        }

        if (e.def.spell && e.fireCooldown <= 0 && dist < e.def.range) {
          const aim = Math.atan2(dy, dx);
          const sp = SPELLS[e.def.spell];
          if (sp) {
            projectiles.spawnActions([{
              spell: sp,
              mods: { split: 1, bounces: 0, lifeAdd: 0, homing: 0, trails: [], speedMult: 0.72, damageAdd: -Math.round(sp.damage * 0.35), pierce: 0, digBonus: 0, orbitFire: 0, spread: 0.06 },
              payload: null,
            }], e.x + Math.cos(aim) * 6, e.y - e.h * 0.55 + Math.sin(aim) * 6, aim, 'enemy');
          }
          e.fireCooldown = e.def.fireRate + Math.floor(Math.random() * 25);
        }
      } else {
        // Gentle patrol
        if (e.aiTimer % 95 === 0) e.patrolDir = -e.patrolDir;
        moveX = e.patrolDir * 0.45;
        if (e.def.fly) moveY = Math.sin(e.aiTimer * 0.05) * 0.4;
      }

      // Melee contact damage with player
      if (player.alive && dist < (e.w + player.w) * 0.58) {
        player.takeDamage(e.type === 'IRON_GOLEM' ? 14 : 8, 'contact', Math.sign(dx) * 1.8, -1.2);
        if (audio) audio.play('hurt', player.x, player.y);
      }
    }

    // Run IDENTICAL shared physics & material alchemy rules!
    stepActorPhysicsAndAlchemy(e, world, rigidBodies, projectiles, audio, {
      moveX,
      moveY,
      levitate,
      gravity: e.def.gravity,
      maxWalkSpeed: e.def.speed,
      fly: e.def.fly,
    });
  }
}
