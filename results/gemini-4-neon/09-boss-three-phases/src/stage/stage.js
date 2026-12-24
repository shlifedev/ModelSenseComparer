// Three-Phase Stage State & Mechanics
// Phase 1: Sanctum Bridge (cracking gothic stone hall)
// Phase 2: Shattered Freefall (plummeting debris platforms + bottom updraft vortex)
// Phase 3: Tilted Orrery (enclosed rotating-gravity astrolabe chamber + falling star-monoliths)

const {
  VIEW_W, VIEW_H,
  P1_FLOOR_Y, P1_LEFT_X, P1_RIGHT_X,
  P2_LEFT_X, P2_RIGHT_X, P2_UPDRAFT_Y,
  P3_BOUNDS, GRAVITY_MODES,
} = require('../constants');
const { clamp, lerp, damp, createRNG } = require('../math');

class Stage {
  constructor(seed = 1337) {
    this.rng = createRNG(seed);
    this.reset(1);
  }

  reset(startPhase = 1) {
    this.phase = startPhase;
    this.time = 0;

    // Continuous visual morph weights (enables zero-cut seamless transitions)
    this.p1Blend = startPhase === 1 ? 1 : 0;
    this.p2Blend = startPhase === 2 ? 1 : 0;
    this.p3Blend = startPhase === 3 ? 1 : 0;

    // Phase 1 Bridge slabs (8 interlocking carved stone slabs that physically fracture in T1->2!)
    this.bridgeSlabs = [];
    const slabCount = 8;
    const totalW = P1_RIGHT_X - P1_LEFT_X;
    const slabW = totalW / slabCount;
    for (let i = 0; i < slabCount; i++) {
      this.bridgeSlabs.push({
        x: P1_LEFT_X + i * slabW,
        y: P1_FLOOR_Y,
        w: slabW,
        h: 48,
        vy: 0,
        vx: 0,
        rot: 0,
        vrot: 0,
        cracked: 0,
        broken: false,
      });
    }
    this.crackIntensity = 0; // 0..1 ramps up as Boss HP approaches 2000

    // Phase 2 Freefall velocity & vertical parallax scroll
    this.fallSpeed = startPhase === 2 ? 920 : 0;
    this.fallScroll = 0;
    this.platforms = [];
    this._initPhase2Platforms();

    // Background falling debris / tower rings
    this.bgRings = [];
    for (let i = 0; i < 9; i++) {
      this.bgRings.push({
        y: i * 115 - 80,
        depth: 0.45 + (i % 3) * 0.22,
        broken: (i % 2) === 0,
      });
    }
    this.ambientMotes = [];
    for (let i = 0; i < 64; i++) {
      this.ambientMotes.push({
        x: this.rng() * VIEW_W,
        y: this.rng() * VIEW_H,
        size: 1.4 + this.rng() * 2.6,
        speed: 16 + this.rng() * 44,
        phase: this.rng() * Math.PI * 2,
      });
    }

    // Phase 3 Tilted Orrery state
    this.gravityIndex = 0; // 0: FLOOR, 1: RIGHT_WALL, 2: LEFT_WALL, 3: CEILING
    this.nextGravityIndex = 1;
    this.gx = 0;
    this.gy = 1;
    this.visualTiltDeg = 0;
    this.gravityTelegraph = 0; // > 0 during pre-shift warning (0.95s)
    this.gravityTelegraphMax = 0.95;
    this.gravityPulse = 0; // Expanding brass ripple when shift triggers
    this.gravityCooldown = 3.2; // First shift happens quickly in Phase 3!
    this.gravityShiftCount = 0;
    this.chamberAlpha = startPhase === 3 ? 1 : 0;
    this.armillaryRot = [0.2, 1.1, 2.4];

    // Phase 3 falling star-monoliths triggered by gravity shifts
    this.monoliths = [];
    this.monolithIdSeq = 5000;

    // Zero-G mode for Final Blow climax
    this.zeroG = false;
  }

  _initPhase2Platforms() {
    // 5 wide, readable carved stone platforms staggered across the shaft
    const layout = [
      { x: 250, y: 500, w: 196, vy: -26 },
      { x: 640, y: 420, w: 210, vy: 22 },
      { x: 1020, y: 490, w: 196, vy: -30 },
      { x: 430, y: 280, w: 185, vy: 28 },
      { x: 850, y: 265, w: 185, vy: -24 },
    ];
    this.platforms = layout.map((p, idx) => ({
      id: idx,
      x: p.x,
      y: p.y,
      w: p.w,
      h: 22,
      vy: p.vy,
      baseX: p.x,
      swayPhase: idx * 1.4,
      crackGlow: 0,
      alpha: this.phase === 2 ? 1 : 0,
    }));
  }

  // Ensures a platform smoothly sits right under the player as T1->2 completes
  anchorPlatformUnderPlayer(px, py) {
    const p = this.platforms[1];
    p.x = clamp(px, P2_LEFT_X + 115, P2_RIGHT_X - 115);
    p.baseX = p.x;
    p.y = clamp(py + 30, 320, 560);
    p.vy = 10;
    p.alpha = 1;
  }

  shatterBridge(impactX) {
    for (const s of this.bridgeSlabs) {
      const cx = s.x + s.w * 0.5;
      const distX = cx - impactX;
      s.broken = true;
      s.cracked = 1;
      s.vx = clamp(distX * 0.45, -180, 180);
      s.vy = 85 + Math.abs(distX) * 0.12 + this.rng() * 70;
      s.vrot = (distX >= 0 ? 1 : -1) * (0.4 + this.rng() * 0.9);
    }
  }

  getGravityMode() {
    return GRAVITY_MODES[this.gravityIndex];
  }

  getNextGravityMode() {
    return GRAVITY_MODES[this.nextGravityIndex];
  }

  // Request a Phase 3 gravity shift (with 0.95s clear telegraph before lock-in)
  beginGravityShift(targetIndex, audio, vfx) {
    const idx = targetIndex !== undefined
      ? targetIndex % GRAVITY_MODES.length
      : this._pickNextGravityIndex();
    this.nextGravityIndex = idx;
    this.gravityTelegraph = this.gravityTelegraphMax;
    if (audio) audio.playGravityShift();
    const targetMode = GRAVITY_MODES[idx];
    if (vfx) {
      vfx.addCallout(640, 175, `GRAVITY → ${targetMode.label}`, '#ffe38a', 1.15);
      vfx.addRing(640, 360, 40, 480, '#ffe38a', 0.65, 3);
    }
  }

  _pickNextGravityIndex() {
    // Showcase distinct dramatic wall tilts: FLOOR -> RIGHT_WALL -> LEFT_WALL -> CEILING -> FLOOR
    const order = [1, 2, 3, 0];
    const next = order[this.gravityShiftCount % order.length];
    return next === this.gravityIndex ? (next + 1) % 4 : next;
  }

  _commitGravityShift(vfx) {
    this.gravityIndex = this.nextGravityIndex;
    this.gravityShiftCount++;
    this.gravityPulse = 1.0;
    this.gravityCooldown = 11.5;

    // Spawn 2 readable Star-Monoliths plummeting along the NEW gravity vector!
    const mode = GRAVITY_MODES[this.gravityIndex];
    const lanes = mode.gx !== 0 ? [210, 360, 510] : [310, 640, 970];
    // Pick 2 of 3 lanes so there is ALWAYS a huge safe pocket!
    const skip = this.gravityShiftCount % 3;
    for (let i = 0; i < 3; i++) {
      if (i === skip) continue;
      const lane = lanes[i];
      let x, y;
      if (mode.id === 'FLOOR') {
        x = lane; y = P3_BOUNDS.top + 34;
      } else if (mode.id === 'CEILING') {
        x = lane; y = P3_BOUNDS.bottom - 34;
      } else if (mode.id === 'RIGHT_WALL') {
        x = P3_BOUNDS.left + 34; y = lane;
      } else {
        x = P3_BOUNDS.right - 34; y = lane;
      }
      this.monoliths.push({
        id: ++this.monolithIdSeq,
        x,
        y,
        w: 58,
        h: 58,
        gx: mode.gx,
        gy: mode.gy,
        speed: 0,
        windup: 0.72, // Crisp crimson lane telegraph before falling
        active: false,
        dead: false,
      });
    }

    if (vfx) {
      vfx.addShake(6.5, mode.gx, mode.gy);
      vfx.addRing(640, 360, 60, 620, '#ffd470', 0.55, 4);
    }
  }

  update(dt, mode, vfx, audio) {
    this.time += dt;

    // Update armillary rotations
    const armSpeed = this.zeroG ? 0.12 : this.phase === 3 ? 1.0 : 0.35;
    this.armillaryRot[0] += dt * 0.42 * armSpeed;
    this.armillaryRot[1] -= dt * 0.65 * armSpeed;
    this.armillaryRot[2] += dt * 0.28 * armSpeed;

    // Update broken bridge slabs
    for (const s of this.bridgeSlabs) {
      if (s.broken) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 420 * dt;
        s.rot += s.vrot * dt;
      }
    }

    // Phase 2 freefall parallax & moving platforms
    if (this.fallSpeed > 1) {
      this.fallScroll += this.fallSpeed * dt;
      for (const r of this.bgRings) {
        r.y -= this.fallSpeed * r.depth * dt;
        if (r.y < -140) r.y += 9 * 115;
      }
    }

    if (this.phase === 2 || this.p2Blend > 0.05) {
      for (const p of this.platforms) {
        p.alpha = damp(p.alpha, this.phase === 2 ? 1 : 0, 5, dt);
        p.swayPhase += dt * 0.85;
        p.x = p.baseX + Math.sin(p.swayPhase) * 26;
        if (mode === 'PLAYING' && this.phase === 2) {
          p.y += p.vy * dt;
          if (p.y < 185) {
            p.y = 185;
            p.vy = Math.abs(p.vy);
          } else if (p.y > 575) {
            p.y = 575;
            p.vy = -Math.abs(p.vy);
          }
        }
        p.crackGlow = Math.max(0, p.crackGlow - dt * 2.5);
      }
    }

    // Phase 3 gravity & monoliths
    if (this.phase === 3) {
      const target = GRAVITY_MODES[this.gravityIndex];
      const gSpeed = this.zeroG ? 1.5 : 8.5;
      this.gx = damp(this.gx, this.zeroG ? 0 : target.gx, gSpeed, dt);
      this.gy = damp(this.gy, this.zeroG ? 0 : target.gy, gSpeed, dt);
      this.visualTiltDeg = damp(this.visualTiltDeg, this.zeroG ? 0 : target.tiltDeg, 5.5, dt);
      this.gravityPulse = Math.max(0, this.gravityPulse - dt * 1.4);

      if (mode === 'PLAYING' && !this.zeroG) {
        if (this.gravityTelegraph > 0) {
          this.gravityTelegraph -= dt;
          if (this.gravityTelegraph <= 0) {
            this.gravityTelegraph = 0;
            this._commitGravityShift(vfx);
          }
        } else {
          this.gravityCooldown -= dt;
          if (this.gravityCooldown <= 0) {
            this.beginGravityShift(undefined, audio, vfx);
          }
        }
      }

      // Update falling monoliths
      for (let i = this.monoliths.length - 1; i >= 0; i--) {
        const m = this.monoliths[i];
        if (m.windup > 0) {
          m.windup -= dt;
          if (m.windup <= 0) {
            m.active = true;
            m.speed = 260;
          }
        } else {
          m.speed = Math.min(920, m.speed + 1450 * dt);
          m.x += m.gx * m.speed * dt;
          m.y += m.gy * m.speed * dt;

          const hitWall =
            (m.gx > 0 && m.x >= P3_BOUNDS.right - 26) ||
            (m.gx < 0 && m.x <= P3_BOUNDS.left + 26) ||
            (m.gy > 0 && m.y >= P3_BOUNDS.bottom - 26) ||
            (m.gy < 0 && m.y <= P3_BOUNDS.top + 26);

          if (hitWall) {
            if (vfx) {
              vfx.spawnBurst(m.x, m.y, 16, '#ffb86c', 90, 320, 0.38, 3.2);
              vfx.addShake(3.2, m.gx, m.gy);
            }
            this.monoliths.splice(i, 1);
          }
        }
      }
    } else {
      this.gx = damp(this.gx, 0, 8, dt);
      this.gy = damp(this.gy, 1, 8, dt);
      this.visualTiltDeg = damp(this.visualTiltDeg, 0, 6, dt);
      this.monoliths.length = 0;
    }

    // Ambient motes follow stage physics (drifting upward in P2 freefall, streaming along gravity in P3!)
    for (const m of this.ambientMotes) {
      if (this.zeroG) {
        m.x += Math.cos(m.phase + this.time * 0.4) * 16 * dt;
        m.y -= 14 * dt;
      } else if (this.fallSpeed > 80) {
        m.y -= (this.fallSpeed * 0.55 + m.speed * 4) * dt;
      } else if (this.phase === 3) {
        const flow = 160 + m.speed * 2.4;
        m.x += this.gx * flow * dt + Math.sin(this.time + m.phase) * 14 * dt;
        m.y += this.gy * flow * dt + Math.cos(this.time + m.phase) * 14 * dt;
      } else {
        m.y -= m.speed * 0.45 * dt;
        m.x += Math.sin(this.time * 0.8 + m.phase) * 12 * dt;
      }
      if (m.y < -12) m.y = VIEW_H + 12;
      if (m.y > VIEW_H + 12) m.y = -12;
      if (m.x < -12) m.x = VIEW_W + 12;
      if (m.x > VIEW_W + 12) m.x = -12;
    }
  }
}

module.exports = { Stage };
