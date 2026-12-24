import { MAT, STATE_LIQUID, MAT_STATE, MAT_FLAGS, FLAG_SLIPPERY } from './materials.js';
import { estimateNodeDelay, estimateNodeMana } from './spells.js';

// Unified base Entity — player, all 7 enemy species, and the boss share the EXACT SAME
// material coating, burning, wetting, oil-amplification, acid, poison, freezing & drowning rules!
export class Entity {
  constructor(kind, x, y, w, h, maxHp, isPlayer = false) {
    this.kind = kind;
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.maxHp = maxHp;
    this.hp = maxHp;
    this.isPlayer = isPlayer;
    this.alive = true;
    this.onGround = false;
    this.inLiquid = 0;
    this.submergedRatio = 0;
    this.flying = false;
    this.gravityScale = 1.0;

    // Unified material coatings (0..100)
    this.wet = 0;
    this.oiled = 0;
    this.onFire = 0;
    this.poisoned = 0;
    this.acidic = 0;
    this.frozen = 0;

    // Resistances / elemental identity (still obeys the same coating rules!)
    this.fireResist = 1.0;
    this.acidResist = 1.0;
    this.waterWeak = false;
    this.bleedMat = MAT.BLOOD;

    this.hurtFlash = 0;
    this.animTime = Math.random() * 10;
    this.aiTimer = 0;
    this.attackCooldown = 0.8;
    this.goldValue = 0;
    this.onDamage = null;
    this.onDeath = null;
    this.stepUp = 6;
  }

  takeDamage(amount, kind, world) {
    if (!this.alive || amount <= 0) return;
    let dmg = amount;
    if (kind === 'fire') dmg *= this.fireResist;
    if (kind === 'acid') dmg *= this.acidResist;
    if (dmg <= 0.1) return;

    this.hp -= dmg;
    this.hurtFlash = 0.08;

    // Bleed species-appropriate real material pixels!
    if (world && dmg >= 2) {
      const drops = Math.min(8, Math.ceil(dmg * 0.25));
      for (let i = 0; i < drops; i++) {
        const bx = (this.x + (Math.random() - 0.5) * this.w) | 0;
        const by = (this.y + (Math.random() - 0.5) * this.h) | 0;
        if (world.isEmpty(bx, by)) {
          world.set(bx, by, this.bleedMat, true);
        }
      }
    }

    if (this.onDamage) this.onDamage(this, dmg, kind);

    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      if (this.onDeath) this.onDeath(this, world);
    }
  }

  // Exact same material physics & coating simulation for Player, Enemies, AND Boss!
  updateMaterials(world, dt) {
    const x0 = Math.floor(this.x - this.w * 0.5);
    const x1 = Math.floor(this.x + this.w * 0.5);
    const y0 = Math.floor(this.y - this.h * 0.5);
    const y1 = Math.floor(this.y + this.h * 0.5);

    let totalSamples = 0;
    let liqSamples = 0;
    let dominantLiq = 0;
    let touchingFire = false;
    let touchingLava = false;
    let touchingAcid = false;
    let touchingPoison = false;
    let touchingWater = false;
    let touchingOil = false;
    let touchingCold = false;
    let slip = false;

    const sxStep = Math.max(1, Math.floor((x1 - x0) / 5));
    const syStep = Math.max(1, Math.floor((y1 - y0) / 6));

    for (let y = y0; y <= y1; y += syStep) {
      for (let x = x0; x <= x1; x += sxStep) {
        totalSamples++;
        const m = world.get(x, y);
        if (m === 0) continue;
        if (MAT_STATE[m] === STATE_LIQUID) {
          liqSamples++;
          dominantLiq = m;
        }
        if (m === MAT.WATER || m === MAT.BLOOD) touchingWater = true;
        else if (m === MAT.OIL) touchingOil = true;
        else if (m === MAT.FIRE || m === MAT.EMBER) touchingFire = true;
        else if (m === MAT.LAVA) touchingLava = true;
        else if (m === MAT.ACID) touchingAcid = true;
        else if (m === MAT.POISON || m === MAT.TOXIC_GAS) touchingPoison = true;
        else if (m === MAT.ICE || m === MAT.SNOW) touchingCold = true;
        else if (m === MAT.GOLD && this.isPlayer) {
          world.set(x, y, MAT.EMPTY, true);
          this.gold = (this.gold || 0) + 5;
          if (this.onPickup) this.onPickup('gold', 5, x, y);
        }
      }
    }

    // Check floor material directly underneath for slipperiness & contact stains
    const fm = world.get(this.x | 0, (y1 + 2) | 0);
    if (MAT_FLAGS[fm] & FLAG_SLIPPERY) slip = true;
    if (fm === MAT.OIL) touchingOil = true;
    if (fm === MAT.ICE || fm === MAT.SNOW) touchingCold = true;
    if (fm === MAT.LAVA) touchingLava = true;

    this.inLiquid = dominantLiq;
    this.submergedRatio = totalSamples > 0 ? liqSamples / totalSamples : 0;
    this.onSlippery = slip || this.oiled > 30;

    // Stain accumulation
    if (touchingWater) {
      this.wet = Math.min(100, this.wet + 130 * dt);
      this.oiled = Math.max(0, this.oiled - 45 * dt);
      // Water extinguishes fire!
      if (this.onFire > 0) {
        this.onFire = Math.max(0, this.onFire - 180 * dt);
        if (Math.random() < 0.35) world.set(this.x | 0, (y0 - 1) | 0, MAT.STEAM, true);
      }
      if (this.waterWeak) {
        this.takeDamage(28 * dt, 'water', world);
        if (Math.random() < 0.35) world.set(this.x | 0, y0 | 0, MAT.STEAM, true);
      }
    } else {
      this.wet = Math.max(0, this.wet - 9 * dt);
    }

    if (touchingOil) {
      this.oiled = Math.min(100, this.oiled + 125 * dt);
    } else {
      this.oiled = Math.max(0, this.oiled - 5 * dt);
    }

    if (touchingCold) {
      this.frozen = Math.min(100, this.frozen + 55 * dt);
    } else {
      this.frozen = Math.max(0, this.frozen - 18 * dt);
    }

    // Fire & Oil emergent interaction (NO enemy-specific special case!)
    if (touchingLava) {
      this.wet = Math.max(0, this.wet - 120 * dt);
      this.onFire = Math.min(100, this.onFire + 150 * dt);
      this.takeDamage(48 * dt, 'fire', world);
      if (Math.random() < 0.4) world.set(this.x | 0, y0 | 0, MAT.STEAM, true);
    } else if (touchingFire) {
      if (this.wet < 6) {
        const oilBoost = this.oiled > 5 ? 3.2 : 1.0;
        this.onFire = Math.min(100, this.onFire + 95 * oilBoost * dt);
      } else {
        // Wet entity resists catching fire, boils off water first!
        this.wet = Math.max(0, this.wet - 45 * dt);
      }
    }

    if (this.onFire > 0) {
      if (this.wet > 12 && !touchingLava) {
        this.onFire = Math.max(0, this.onFire - 120 * dt);
      } else {
        const oilMult = this.oiled > 5 ? 2.4 : 1.0;
        this.takeDamage(9.5 * oilMult * dt, 'fire', world);
        if (this.oiled > 0) this.oiled = Math.max(0, this.oiled - 20 * dt);
        this.onFire = Math.max(0, this.onFire - (this.oiled > 5 ? 5 : 14) * dt);
        // Burning entity spreads real fire pixels into the world! (ignites oil pools, moss, wood!)
        if (Math.random() < (this.oiled > 5 ? 0.55 : 0.25)) {
          const fx = (this.x + (Math.random() - 0.5) * this.w * 1.1) | 0;
          const fy = (y0 + Math.random() * this.h * 0.8) | 0;
          if (world.isEmpty(fx, fy)) {
            world.set(fx, fy, Math.random() < 0.72 ? MAT.FIRE : MAT.SMOKE, true, 24);
          }
        }
        // Also ignite oil right beneath feet!
        if (Math.random() < 0.45) {
          const bx = (this.x + (Math.random() - 0.5) * this.w) | 0;
          const by = (y1 + 1) | 0;
          if (world.get(bx, by) === MAT.OIL || world.get(bx, by) === MAT.GUNPOWDER) {
            world.set(bx, by, MAT.FIRE, true, 36);
          }
        }
      }
    }

    if (touchingAcid) {
      this.acidic = Math.min(100, this.acidic + 120 * dt);
      this.takeDamage(26 * dt, 'acid', world);
    } else if (this.acidic > 0) {
      this.takeDamage(6 * dt, 'acid', world);
      this.acidic = Math.max(0, this.acidic - 18 * dt);
    }

    if (touchingPoison) {
      this.poisoned = Math.min(100, this.poisoned + 85 * dt);
    }
    if (this.poisoned > 0) {
      this.takeDamage(5.5 * dt, 'poison', world);
      this.poisoned = Math.max(0, this.poisoned - 12 * dt);
    }

    // Visual coating drips
    if (this.wet > 35 && Math.random() < 0.08) {
      const dx = (this.x + (Math.random() - 0.5) * this.w) | 0;
      if (world.isEmpty(dx, y1 + 1)) world.set(dx, y1 + 1, MAT.WATER, true);
    } else if (this.oiled > 35 && Math.random() < 0.08) {
      const dx = (this.x + (Math.random() - 0.5) * this.w) | 0;
      if (world.isEmpty(dx, y1 + 1)) world.set(dx, y1 + 1, MAT.OIL, true);
    }
  }

  // Smooth uneven pixel terrain collision with auto step-up & swimming buoyancy!
  moveWithTerrain(world, rigidBodies, dt) {
    const isSolidAt = (x, y) => {
      if (world.isSolid(x | 0, y | 0)) return true;
      if (rigidBodies && rigidBodies.sampleSolidAtWorld(x, y)) return true;
      return false;
    };

    const inWater = this.submergedRatio > 0.25;
    if (!this.flying) {
      if (inWater) {
        // Gentle liquid buoyancy & fluid damping
        this.vy += 65 * this.gravityScale * dt;
        this.vx *= Math.pow(0.28, dt);
        this.vy *= Math.pow(0.18, dt);
      } else {
        this.vy += 420 * this.gravityScale * dt;
        if (this.vy > 320) this.vy = 320;
      }
    }

    // Horizontal move with smooth step-up for ragged sand/stone terrain!
    const hw = this.w * 0.45;
    const hh = this.h * 0.5;
    const moveX = this.vx * dt;
    const xSteps = Math.max(1, Math.ceil(Math.abs(moveX) / 1.5));
    const sx = moveX / xSteps;

    for (let i = 0; i < xSteps; i++) {
      const nx = this.x + sx;
      const sideX = nx + (sx >= 0 ? hw : -hw);
      let blocked = false;
      for (let py = this.y - hh + 2; py <= this.y + hh - 2; py += 4) {
        if (isSolidAt(sideX, py)) { blocked = true; break; }
      }
      if (!blocked) {
        this.x = nx;
      } else if (!this.flying && (this.onGround || inWater)) {
        // Probe upward up to stepUp pixels for smooth slope climbing!
        let stepped = false;
        for (let up = 1; up <= this.stepUp; up++) {
          let clear = true;
          for (let py = this.y - up - hh + 2; py <= this.y - up + hh - 2; py += 4) {
            if (isSolidAt(sideX, py)) { clear = false; break; }
          }
          if (clear && !isSolidAt(nx, this.y - up - hh)) {
            this.x = nx;
            this.y -= up;
            stepped = true;
            break;
          }
        }
        if (!stepped) {
          this.vx = 0;
          break;
        }
      } else {
        this.vx = 0;
        break;
      }
    }

    // Vertical move
    const moveY = this.vy * dt;
    const ySteps = Math.max(1, Math.ceil(Math.abs(moveY) / 1.5));
    const sy = moveY / ySteps;
    this.onGround = false;

    for (let i = 0; i < ySteps; i++) {
      const ny = this.y + sy;
      if (sy >= 0) {
        const bot = ny + hh;
        if (isSolidAt(this.x - hw * 0.7, bot) || isSolidAt(this.x, bot) || isSolidAt(this.x + hw * 0.7, bot)) {
          this.onGround = true;
          this.vy = 0;
          break;
        }
        this.y = ny;
      } else {
        const top = ny - hh;
        if (isSolidAt(this.x - hw * 0.7, top) || isSolidAt(this.x, top) || isSolidAt(this.x + hw * 0.7, top)) {
          this.vy = 0;
          break;
        }
        this.y = ny;
      }
    }

    // Clamp to world bounds
    this.x = Math.max(12, Math.min(world.w - 12, this.x));
    this.y = Math.max(16, Math.min(world.h - 14, this.y));
  }
}

export class Player extends Entity {
  constructor(x, y, wands) {
    super('player', x, y, 10, 18, 120, true);
    this.wands = wands;
    this.activeWand = 0;
    this.inventorySpells = ['split', 'bounce', 'homing', 'trail_oil', 'trail_fire', 'trail_acid', 'trigger_timer', 'trigger_death', 'acid_orb', 'sand_shot', 'lightning', 'lava_drop', 'teleport', 'accelerate'];
    this.energy = 100; // Levitation jetpack energy
    this.maxEnergy = 100;
    this.coyote = 0;
    this.jumpBuf = 0;
    this.gold = 0;
    this.kills = 0;
    this.aimX = x + 40;
    this.aimY = y;
    this.scarf = Array.from({ length: 6 }, (_, i) => ({ x: x - i * 2, y: y - 4 }));
    this.onPickup = null;
  }

  getWand() {
    return this.wands[this.activeWand];
  }

  updatePlayer(input, world, rigidBodies, projectiles, dt) {
    if (!this.alive) return;
    this.animTime += dt;
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);

    // Regenerate all wand manas and tick cooldowns
    for (const w of this.wands) {
      w.mana = Math.min(w.maxMana, w.mana + w.manaRegen * dt);
      w.cooldown = Math.max(0, w.cooldown - dt);
    }

    // Material physics (shared unified system!)
    this.updateMaterials(world, dt);

    // Horizontal movement with slipperiness on Oil/Ice
    const slowMult = this.frozen > 20 ? 0.58 : 1.0;
    const targetVx = input.moveX * 112 * slowMult;
    const accel = this.onGround ? (this.onSlippery ? 3.2 : 15) : 9.5;
    this.vx += (targetVx - this.vx) * Math.min(1, accel * dt);

    // Face cursor when aiming
    this.facing = this.aimX >= this.x ? 1 : -1;

    // Coyote time & jump buffer
    if (this.onGround) this.coyote = 0.13;
    else this.coyote = Math.max(0, this.coyote - dt);

    if (input.jumpPressed) this.jumpBuf = 0.13;
    else this.jumpBuf = Math.max(0, this.jumpBuf - dt);

    const inWater = this.submergedRatio > 0.25;
    if (inWater) {
      this.energy = Math.min(this.maxEnergy, this.energy + 38 * dt);
      if (input.jump) {
        this.vy -= 260 * dt;
        this.vy = Math.max(this.vy, -125);
      }
    } else if (this.jumpBuf > 0 && this.coyote > 0) {
      this.vy = -175;
      this.onGround = false;
      this.coyote = 0;
      this.jumpBuf = 0;
    } else if (input.jump && this.energy > 4 && !this.onGround) {
      // Classic Noita levitation jetpack!
      this.vy -= 660 * dt;
      if (this.vy < -118) this.vy = -118;
      this.energy = Math.max(0, this.energy - 42 * dt);
      if (Math.random() < 0.55) {
        const px = (this.x + (Math.random() - 0.5) * 6) | 0;
        const py = (this.y + this.h * 0.5 + 1) | 0;
        if (world.isEmpty(px, py)) world.set(px, py, MAT.SMOKE, true, 16);
      }
    } else if (this.onGround) {
      this.energy = Math.min(this.maxEnergy, this.energy + 78 * dt);
    }

    this.moveWithTerrain(world, rigidBodies, dt);

    // Scarf verlet-lite trail
    this.scarf[0].x = this.x - this.facing * 2;
    this.scarf[0].y = this.y - 3;
    for (let i = 1; i < this.scarf.length; i++) {
      const prev = this.scarf[i - 1];
      const cur = this.scarf[i];
      cur.x += (-this.facing * 18 - this.vx * 0.25) * dt;
      cur.y += (14 + Math.sin(this.animTime * 7 + i) * 14) * dt;
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > 2.4) {
        cur.x = prev.x + (dx / d) * 2.4;
        cur.y = prev.y + (dy / d) * 2.4;
      }
    }

    // Wand firing!
    if (input.fire) {
      this.tryCast(projectiles);
    }
  }

  tryCast(projectiles) {
    const wand = this.getWand();
    if (!wand || wand.cooldown > 0) return false;
    const nodes = wand.getCompiled();
    if (nodes.length === 0) return false;
    const node = nodes[0];
    const manaCost = estimateNodeMana(node);
    if (wand.mana < manaCost) return false;

    wand.mana -= manaCost;
    wand.cooldown = wand.baseDelay + estimateNodeDelay(node);
    const angle = Math.atan2(this.aimY - (this.y - 2), this.aimX - this.x);
    const muzzleX = this.x + Math.cos(angle) * 9;
    const muzzleY = (this.y - 2) + Math.sin(angle) * 9;
    projectiles.castNode(node, muzzleX, muzzleY, angle, true, this);
    return true;
  }
}

// 7 distinct enemy archetypes + 1 multi-phase Boss!
export const ENEMY_SPECS = {
  slime: { name: '산성 슬라임', w: 12, h: 10, hp: 36, speed: 44, fly: false, bleed: MAT.ACID, gold: 12, acidRes: 0.1, fireRes: 1.4, color: '#64f25c' },
  goblin: { name: '화염 고블린', w: 10, h: 16, hp: 46, speed: 68, fly: false, bleed: MAT.BLOOD, gold: 18, acidRes: 1.0, fireRes: 1.0, color: '#d46c44' },
  imp: { name: '독 임프', w: 12, h: 12, hp: 40, speed: 74, fly: true, bleed: MAT.POISON, gold: 20, acidRes: 0.7, fireRes: 1.2, color: '#b458eb' },
  automaton: { name: '기계 골렘', w: 14, h: 20, hp: 92, speed: 40, fly: false, bleed: MAT.GOLD, gold: 38, acidRes: 2.3, fireRes: 0.35, color: '#8f9eb5' },
  beetle: { name: '화약 박쥐', w: 11, h: 10, hp: 26, speed: 86, fly: true, bleed: MAT.GUNPOWDER, gold: 15, acidRes: 1.0, fireRes: 1.6, color: '#f25749' },
  wraith: { name: '서리 정령', w: 12, h: 16, hp: 62, speed: 62, fly: true, bleed: MAT.SNOW, gold: 28, acidRes: 1.0, fireRes: 1.9, color: '#8be8ff' },
  hound: { name: '마그마 하운드', w: 15, h: 11, hp: 70, speed: 94, fly: false, bleed: MAT.LAVA, gold: 32, acidRes: 0.8, fireRes: 0.1, waterWeak: true, color: '#ff6e24' },
  boss: { name: '연금술 대군주', w: 32, h: 42, hp: 560, speed: 58, fly: true, bleed: MAT.LAVA, gold: 250, acidRes: 1.6, fireRes: 0.55, waterWeak: true, color: '#ffaa30' },
};

export const ENEMY_SPECIES_COUNT = 7;

export class Enemy extends Entity {
  constructor(kind, x, y) {
    const sp = ENEMY_SPECS[kind];
    super(kind, x, y, sp.w, sp.h, sp.hp, false);
    this.spec = sp;
    this.flying = sp.fly;
    this.bleedMat = sp.bleed;
    this.acidResist = sp.acidRes;
    this.fireResist = sp.fireRes;
    this.waterWeak = !!sp.waterWeak;
    this.goldValue = sp.gold;
    this.homeX = x;
    this.homeY = y;
    this.aggro = false;
    this.bossPhase = 1;
    this.bossPattern = 0;
  }

  updateAI(player, world, rigidBodies, projectiles, dt) {
    if (!this.alive) return;
    this.animTime += dt;
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);

    // Exact SAME material simulation as player!
    this.updateMaterials(world, dt);
    if (!this.alive) return;

    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy);
    const aggroRange = this.kind === 'boss' ? 320 : 210;
    if (dist < aggroRange && player.alive) this.aggro = true;
    if (dist > aggroRange * 1.9 && this.kind !== 'boss') this.aggro = false;

    const slow = this.frozen > 20 ? 0.52 : 1.0;
    const spd = this.spec.speed * slow;
    if (Math.abs(dx) > 4) this.facing = dx >= 0 ? 1 : -1;

    if (!this.aggro) {
      // Idle patrol
      this.aiTimer -= dt;
      if (this.aiTimer <= 0) {
        this.aiTimer = 1.2 + Math.random() * 1.5;
        this.patrolDir = Math.random() < 0.5 ? -1 : 1;
      }
      this.vx += (this.patrolDir * spd * 0.25 - this.vx) * 4 * dt;
      if (this.flying) this.vy += ((this.homeY + Math.sin(this.animTime * 2) * 14 - this.y) * 1.8 - this.vy) * 3 * dt;
      this.moveWithTerrain(world, rigidBodies, dt);
      return;
    }

    if (this.kind === 'boss') {
      this._updateBoss(player, world, projectiles, dx, dy, dist, spd, dt);
    } else if (this.kind === 'slime') {
      if (this.onGround && this.attackCooldown <= 0) {
        this.vy = -145;
        this.vx = this.facing * spd * 1.35;
        this.attackCooldown = 0.85;
      }
      if (dist < 14 && this.attackCooldown < 0.5) {
        player.takeDamage(10, 'acid', world);
        player.acidic = Math.min(100, player.acidic + 20);
        this.attackCooldown = 1.0;
      }
    } else if (this.kind === 'goblin') {
      const desired = dist > 95 ? this.facing * spd : dist < 48 ? -this.facing * spd * 0.7 : 0;
      this.vx += (desired - this.vx) * 6 * dt;
      if (this.onGround && dy < -24 && Math.random() < 0.04) this.vy = -165;
      if (dist < 175 && this.attackCooldown <= 0) {
        projectiles.fireDirect('firebolt', this.x, this.y - 2, Math.atan2(dy, dx), false, this);
        this.attackCooldown = 2.0 + Math.random() * 0.6;
      }
    } else if (this.kind === 'imp') {
      const hoverY = player.y - 36 + Math.sin(this.animTime * 3.2) * 14;
      const desiredVx = dist > 110 ? (dx / (dist || 1)) * spd : -Math.sign(dx) * spd * 0.35;
      this.vx += (desiredVx - this.vx) * 3.5 * dt;
      this.vy += ((hoverY - this.y) * 2.4 - this.vy) * 4 * dt;
      if (dist < 190 && this.attackCooldown <= 0) {
        projectiles.fireDirect('acid_orb', this.x, this.y, Math.atan2(dy, dx), false, this);
        this.attackCooldown = 2.2;
      }
    } else if (this.kind === 'automaton') {
      this.vx += ((dist > 60 ? this.facing * spd : 0) - this.vx) * 5 * dt;
      if (dist < 185 && this.attackCooldown <= 0) {
        projectiles.fireDirect('spark', this.x, this.y - 4, Math.atan2(dy, dx), false, this);
        this.attackCooldown = 1.45;
      }
    } else if (this.kind === 'beetle') {
      const a = Math.atan2(dy, dx);
      this.vx += (Math.cos(a) * spd - this.vx) * 4.5 * dt;
      this.vy += (Math.sin(a) * spd - this.vy) * 4.5 * dt;
      if (dist < 16 || this.onFire > 25) {
        // Kamikaze gunpowder detonation!
        world.queueExplosion(this.x, this.y, 24, 5);
        this.takeDamage(999, 'blast', world);
        return;
      }
    } else if (this.kind === 'wraith') {
      const hoverY = player.y - 26 + Math.cos(this.animTime * 2.6) * 16;
      this.vx += ((dx / (dist || 1)) * spd * 0.7 - this.vx) * 3 * dt;
      this.vy += ((hoverY - this.y) * 2.1 - this.vy) * 3 * dt;
      if (dist < 195 && this.attackCooldown <= 0) {
        projectiles.fireDirect('ice_shard', this.x, this.y, Math.atan2(dy, dx), false, this);
        this.attackCooldown = 1.85;
      }
      if (Math.random() < 0.08) {
        const bx = this.x | 0;
        const by = (this.y + 18) | 0;
        if (world.get(bx, by) === MAT.WATER) world.set(bx, by, MAT.ICE, true);
      }
    } else if (this.kind === 'hound') {
      this.vx += (this.facing * spd - this.vx) * 7.5 * dt;
      if (this.onGround && (dy < -18 || Math.random() < 0.03)) this.vy = -170;
      if (Math.random() < 0.25 && world.isEmpty(this.x | 0, (this.y + 5) | 0)) {
        world.set(this.x | 0, (this.y + 5) | 0, MAT.EMBER, true, 30);
      }
      if (dist < 16 && this.attackCooldown <= 0) {
        player.takeDamage(14, 'fire', world);
        if (player.wet < 6) player.onFire = Math.min(100, player.onFire + 25);
        this.attackCooldown = 0.85;
      }
    }

    this.moveWithTerrain(world, rigidBodies, dt);
  }

  _updateBoss(player, world, projectiles, dx, dy, dist, spd, dt) {
    const hpRatio = this.hp / this.maxHp;
    this.bossPhase = hpRatio > 0.65 ? 1 : hpRatio > 0.35 ? 2 : 3;
    const hoverX = player.x + Math.sin(this.animTime * (0.9 + this.bossPhase * 0.25)) * 78;
    const hoverY = Math.max(460, Math.min(this.homeY - 22, player.y - 44 + Math.cos(this.animTime * 1.4) * 20));
    this.vx += ((hoverX - this.x) * 1.8 - this.vx) * 2.5 * dt;
    this.vy += ((hoverY - this.y) * 2.1 - this.vy) * 2.5 * dt;

    // Gentle glowing ember aura
    if (Math.random() < 0.35) {
      const fx = (this.x + (Math.random() - 0.5) * this.w) | 0;
      const fy = (this.y + (Math.random() - 0.5) * this.h) | 0;
      if (world.isEmpty(fx, fy)) world.set(fx, fy, this.wet > 15 ? MAT.STEAM : MAT.EMBER, true, 28);
    }

    if (this.attackCooldown <= 0) {
      this.bossPattern = (this.bossPattern + 1) % 3;
      const baseA = Math.atan2(dy, dx);
      if (this.bossPattern === 0) {
        // Triple lava/firebolt volley
        const n = this.bossPhase === 3 ? 5 : 3;
        for (let k = 0; k < n; k++) {
          const a = baseA + (k - (n - 1) * 0.5) * 0.22;
          projectiles.fireDirect(this.bossPhase >= 2 ? 'lava_drop' : 'firebolt', this.x, this.y, a, false, this);
        }
        this.attackCooldown = this.bossPhase === 3 ? 1.55 : 2.1;
      } else if (this.bossPattern === 1) {
        // Bomb drop carving arena pillars into rigid bodies!
        projectiles.fireDirect('bomb', this.x, this.y + 8, baseA, false, this);
        if (this.bossPhase >= 2) {
          projectiles.fireDirect('oil_flask', this.x, this.y, baseA - 0.25, false, this);
        }
        this.attackCooldown = this.bossPhase === 3 ? 1.9 : 2.4;
      } else {
        // Phase 2/3 radial spark burst
        const cnt = this.bossPhase === 3 ? 7 : 4;
        for (let k = 0; k < cnt; k++) {
          const a = baseA + (k - (cnt - 1) * 0.5) * 0.35;
          projectiles.fireDirect('spark', this.x, this.y, a, false, this);
        }
        this.attackCooldown = this.bossPhase === 3 ? 1.45 : 2.0;
      }
    }
    this.moveWithTerrain(world, null, dt);
  }
}

export function spawnEnemyDeathBurst(enemy, world) {
  const mat = enemy.kind === 'beetle' ? MAT.FIRE : enemy.bleedMat;
  if (enemy.kind === 'beetle') {
    world.queueExplosion(enemy.x, enemy.y, 24, 5);
  }
  const n = enemy.kind === 'boss' ? 80 : 18;
  for (let i = 0; i < n; i++) {
    const px = (enemy.x + (Math.random() - 0.5) * enemy.w) | 0;
    const py = (enemy.y + (Math.random() - 0.5) * enemy.h) | 0;
    if (world.isEmpty(px, py)) world.set(px, py, mat, true);
  }
  if (enemy.goldValue > 0) {
    const goldCount = Math.min(28, Math.ceil(enemy.goldValue * 0.45));
    for (let i = 0; i < goldCount; i++) {
      const px = (enemy.x + (Math.random() - 0.5) * 14) | 0;
      const py = (enemy.y + (Math.random() - 0.5) * 10) | 0;
      if (world.isEmpty(px, py)) world.set(px, py, MAT.GOLD, true);
    }
  }
}

// Rendering helpers for player, all 7 enemies, and the multi-layered Boss!
export function renderEntity(ctx, ent, camX, camY) {
  if (!ent.alive) return;
  const sx = ent.x - camX;
  const sy = ent.y - camY;
  ctx.save();

  if (ent.isPlayer) {
    // Scarf / cloak behind player
    if (ent.scarf) {
      ctx.strokeStyle = ent.onFire > 5 ? '#ff9d2e' : ent.oiled > 10 ? '#3a2a42' : '#d64550';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ent.scarf[0].x - camX, ent.scarf[0].y - camY);
      for (let i = 1; i < ent.scarf.length; i++) {
        ctx.lineTo(ent.scarf[i].x - camX, ent.scarf[i].y - camY);
      }
      ctx.stroke();
    }

    // Legs walk animation
    const walk = Math.abs(ent.vx) > 8 && ent.onGround ? Math.sin(ent.animTime * 16) * 2.5 : 0;
    ctx.fillStyle = '#252236';
    ctx.fillRect(sx - 3 + walk * 0.5, sy + 4, 2.5, 5);
    ctx.fillRect(sx + 0.5 - walk * 0.5, sy + 4, 2.5, 5);

    // Cloak robe body
    ctx.fillStyle = ent.hurtFlash > 0 ? '#ffffff' : (ent.oiled > 12 ? '#292030' : '#4a3578');
    ctx.fillRect(sx - 4, sy - 4, 8, 9);
    // Gold trim
    ctx.fillStyle = '#e5b84b';
    ctx.fillRect(sx - 4, sy + 3, 8, 1.5);
    // Hooded head
    ctx.fillStyle = ent.hurtFlash > 0 ? '#ffffff' : '#6548a3';
    ctx.fillRect(sx - 4, sy - 9, 8, 6);
    ctx.fillStyle = '#181422';
    ctx.fillRect(sx + (ent.facing > 0 ? -1 : -3), sy - 7, 4, 3);
    // Glowing alchemist eyes
    ctx.fillStyle = '#92f8ff';
    ctx.fillRect(sx + (ent.facing > 0 ? 1 : -2), sy - 6, 1.5, 1.5);

    // Held wand rotating smoothly toward mouse
    const a = Math.atan2(ent.aimY - (ent.y - 2), ent.aimX - ent.x);
    ctx.save();
    ctx.translate(sx, sy - 2);
    ctx.rotate(a);
    ctx.fillStyle = '#9c6e44';
    ctx.fillRect(2, -1, 7, 2);
    ctx.fillStyle = '#7ef3ff';
    ctx.fillRect(8, -1.5, 2.5, 3);
    ctx.restore();
  } else if (ent.kind === 'boss') {
    const pulse = Math.sin(ent.animTime * 6) * 2;
    // Orbiting alchemical rings
    ctx.strokeStyle = ent.bossPhase === 3 ? '#ff4f42' : '#ffbf47';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 22 + pulse * 0.4, 8, ent.animTime * 0.9, 0, Math.PI * 2);
    ctx.stroke();

    // Main obsidian armored mantle
    ctx.fillStyle = ent.hurtFlash > 0 ? '#ffffff' : '#2d2138';
    ctx.fillRect(sx - 14, sy - 16, 28, 30);
    // Glowing furnace ribcage core
    ctx.fillStyle = ent.wet > 12 ? '#6ec4ff' : ent.bossPhase === 3 ? '#ff3a28' : '#ff9824';
    ctx.fillRect(sx - 7, sy - 6, 14, 12);
    ctx.fillStyle = '#fff0a6';
    ctx.fillRect(sx - 3, sy - 3, 6, 6);
    // Horned alchemist crown
    ctx.fillStyle = '#e0aa3a';
    ctx.fillRect(sx - 12, sy - 21, 24, 5);
    ctx.fillRect(sx - 14, sy - 26, 4, 8);
    ctx.fillRect(sx + 10, sy - 26, 4, 8);
    ctx.fillRect(sx - 2, sy - 28, 4, 8);
    // Eyes
    ctx.fillStyle = ent.acidic > 10 ? '#80ff62' : '#ffef85';
    ctx.fillRect(sx - 8, sy - 14, 5, 3);
    ctx.fillRect(sx + 3, sy - 14, 5, 3);
  } else {
    const sp = ent.spec;
    const baseCol = ent.hurtFlash > 0 ? '#ffffff' : sp.color;
    ctx.fillStyle = baseCol;
    if (ent.kind === 'slime') {
      const sq = Math.sin(ent.animTime * 9) * 1.2;
      ctx.beginPath();
      ctx.ellipse(sx, sy + 1, 6 + sq, 5 - sq * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#183818';
      ctx.fillRect(sx + ent.facing * 2 - 2, sy - 2, 2, 2);
    } else if (ent.kind === 'goblin') {
      ctx.fillRect(sx - 4, sy - 7, 8, 12);
      ctx.fillStyle = '#ffcb47';
      ctx.fillRect(sx + ent.facing * 1, sy - 5, 2, 2);
      ctx.fillStyle = '#6b2f1c';
      ctx.fillRect(sx - 5, sy - 9, 10, 3);
    } else if (ent.kind === 'imp') {
      const flap = Math.sin(ent.animTime * 20) * 4;
      ctx.fillRect(sx - 8, sy - 3 + flap, 5, 4);
      ctx.fillRect(sx + 3, sy - 3 + flap, 5, 4);
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff394';
      ctx.fillRect(sx - 2, sy - 2, 1.5, 1.5);
      ctx.fillRect(sx + 1, sy - 2, 1.5, 1.5);
    } else if (ent.kind === 'automaton') {
      ctx.fillRect(sx - 6, sy - 9, 12, 18);
      ctx.fillStyle = '#485263';
      ctx.fillRect(sx - 5, sy - 2, 10, 8);
      ctx.fillStyle = ent.acidic > 10 ? '#84ff66' : '#ff4d42';
      ctx.fillRect(sx + ent.facing * 1 - 2, sy - 7, 5, 2);
    } else if (ent.kind === 'beetle') {
      const pulse = Math.sin(ent.animTime * 18) * 1;
      ctx.fillStyle = ent.hurtFlash > 0 ? '#ffffff' : '#2a242c';
      ctx.fillRect(sx - 5, sy - 4, 10, 8);
      ctx.fillStyle = pulse > 0 ? '#ff6942' : '#ff2f1f';
      ctx.beginPath();
      ctx.arc(sx - ent.facing * 2, sy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (ent.kind === 'wraith') {
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 8);
      ctx.lineTo(sx + 6, sy + 2);
      ctx.lineTo(sx, sy + 8);
      ctx.lineTo(sx - 6, sy + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#18385c';
      ctx.fillRect(sx - 2, sy - 2, 1.5, 2);
      ctx.fillRect(sx + 1, sy - 2, 1.5, 2);
    } else if (ent.kind === 'hound') {
      ctx.fillRect(sx - 7, sy - 3, 14, 7);
      ctx.fillRect(sx + ent.facing * 4 - 2, sy - 6, 5, 5);
      ctx.fillStyle = '#ffe17a';
      ctx.fillRect(sx - 5, sy - 4, 9, 2);
    }

    // Mini HP bar for injured enemies
    if (ent.hp < ent.maxHp) {
      const bw = ent.w + 4;
      const ratio = Math.max(0, ent.hp / ent.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(sx - bw * 0.5, sy - ent.h * 0.5 - 6, bw, 3);
      ctx.fillStyle = '#ff5757';
      ctx.fillRect(sx - bw * 0.5, sy - ent.h * 0.5 - 6, bw * ratio, 3);
    }
  }

  // Unified visual status coating overlays!
  if (ent.wet > 15) {
    ctx.strokeStyle = 'rgba(84,186,255,0.65)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sx - ent.w * 0.5, sy - ent.h * 0.5, ent.w, ent.h);
  }
  if (ent.oiled > 15) {
    ctx.fillStyle = 'rgba(28,16,38,0.45)';
    ctx.fillRect(sx - ent.w * 0.5, sy - ent.h * 0.5, ent.w, ent.h);
  }
  if (ent.onFire > 5) {
    ctx.fillStyle = Math.random() < 0.5 ? '#ffaa28' : '#ff5518';
    for (let k = 0; k < 3; k++) {
      ctx.fillRect(
        sx + (Math.random() - 0.5) * ent.w,
        sy - ent.h * 0.5 - Math.random() * 5,
        2, 3
      );
    }
  }
  if (ent.poisoned > 10 || ent.acidic > 10) {
    ctx.fillStyle = 'rgba(130,255,80,0.55)';
    ctx.fillRect(sx - 3 + Math.sin(ent.animTime * 11) * 3, sy - ent.h * 0.5 - 3, 2, 2);
  }
  if (ent.frozen > 20) {
    ctx.fillStyle = 'rgba(170,235,255,0.4)';
    ctx.fillRect(sx - ent.w * 0.5, sy - ent.h * 0.5, ent.w, ent.h);
  }

  ctx.restore();
}

// Smart autonomous Bot AI for `?demo=1` after the 5 chain reactions finish!
export function computeBotInput(player, enemies, world, dt) {
  const input = { moveX: 0, jump: false, jumpPressed: false, fire: false };
  if (!player.alive) return input;

  // Find closest visible enemy
  let target = null;
  let bestD = 260;
  for (const e of enemies) {
    if (!e.alive) continue;
    const d = Math.hypot(e.x - player.x, e.y - player.y);
    if (d < bestD) { bestD = d; target = e; }
  }

  // Danger probe right beneath & ahead
  const aheadX = (player.x + 18) | 0;
  const footY = (player.y + player.h * 0.5 + 4) | 0;
  const belowAhead = world.get(aheadX, footY);
  const wallAhead = world.isSolid((player.x + 12) | 0, (player.y - 2) | 0);
  const dangerBelow = belowAhead === MAT.LAVA || belowAhead === MAT.ACID || belowAhead === MAT.POISON;

  // Move right through dungeon to progress across biomes!
  if (target && bestD < 150) {
    // Keep tactical distance while firing
    input.moveX = target.x > player.x ? (bestD < 70 ? -0.7 : 0.35) : 0.6;
    player.aimX = target.x;
    player.aimY = target.y;
    input.fire = true;
    // Pick wand smartly
    if (target.kind === 'automaton') player.activeWand = 2; // acid wand!
    else if (bestD > 110) player.activeWand = 0; // oil+fire trigger combo!
    else player.activeWand = Math.floor(player.animTime * 0.35) % 2;
  } else {
    input.moveX = 1;
    player.aimX = player.x + 80;
    player.aimY = player.y - 8 + Math.sin(player.animTime * 2) * 18;
    // Dig forward if blocked by terrain
    if (wallAhead && world.isSolid((player.x + 14) | 0, (player.y - 14) | 0)) {
      player.activeWand = 1; // bomb wand to blast a path!
      player.aimX = player.x + 32;
      player.aimY = player.y;
      input.fire = true;
    }
  }

  if (dangerBelow || (wallAhead && !input.fire) || player.submergedRatio > 0.3) {
    input.jump = true;
    input.jumpPressed = true;
  }
  if (player.y > 760) {
    input.jump = true;
  }
  return input;
}
