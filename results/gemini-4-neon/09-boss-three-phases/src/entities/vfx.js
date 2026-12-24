// Visual Effects, Hitstop, Slow-Motion, Shake, Flash, Impact Frame, Afterimages & Callouts
// Respects accessibility comfort settings (shakeScale, flashScale).

const { clamp } = require('../math');

const MAX_PARTICLES = 360;

class VFXSystem {
  constructor() {
    this.reset();
  }

  reset() {
    this.hitstop = 0;
    this.slowScale = 1.0;
    this.slowTimer = 0;
    this.shakeMag = 0;
    this.shakeDirX = 0;
    this.shakeDirY = 0;
    this.shakeOffX = 0;
    this.shakeOffY = 0;

    this.flashAlpha = 0;
    this.flashColor = '#ffffff';
    this.impactFrameTimer = 0; // High-contrast obsidian/gold final-blow freeze frame!
    this.chromaticTimer = 0;

    this.particles = [];
    this.rings = [];
    this.slashes = [];
    this.afterimages = [];
    this.callouts = [];
    this.rifts = []; // Diagonal astral screen-cleaving rifts (Special & Final Blow)
    this.time = 0;
  }

  triggerIntensity(preset, dirX = 0, dirY = 0, flashColor = '#ffffff') {
    if (preset.hitstop > this.hitstop) {
      this.hitstop = preset.hitstop;
    }
    if (preset.slowDur > 0 && preset.slowScale < this.slowScale) {
      this.slowScale = preset.slowScale;
      this.slowTimer = Math.max(this.slowTimer, preset.slowDur);
    }
    if (preset.shake > 0) {
      this.addShake(preset.shake, dirX, dirY);
    }
    if (preset.flash > 0) {
      this.addFlash(preset.flash, flashColor);
    }
  }

  addShake(mag, dirX = 0, dirY = 0) {
    if (mag >= this.shakeMag * 0.7) {
      this.shakeMag = Math.max(this.shakeMag, mag);
      this.shakeDirX = dirX;
      this.shakeDirY = dirY;
    }
  }

  addFlash(alpha, color = '#ffffff') {
    if (alpha > this.flashAlpha) {
      this.flashAlpha = clamp(alpha, 0, 0.92);
      this.flashColor = color;
    }
  }

  triggerImpactFrame(duration = 0.25) {
    this.impactFrameTimer = Math.max(this.impactFrameTimer, duration);
  }

  triggerChromatic(duration = 0.14) {
    this.chromaticTimer = Math.max(this.chromaticTimer, duration);
  }

  addRing(x, y, r0, r1, color, duration = 0.32, lineWidth = 3) {
    this.rings.push({ x, y, r0, r1, color, t: 0, dur: duration, lw: lineWidth });
  }

  addSlash(x, y, radius, startAngle, endAngle, color, coreColor, duration = 0.2, width = 22) {
    this.slashes.push({ x, y, radius, startAngle, endAngle, color, coreColor, t: 0, dur: duration, width });
  }

  addRift(x1, y1, x2, y2, color, duration = 1.4, width = 24) {
    this.rifts.push({ x1, y1, x2, y2, color, t: 0, dur: duration, width });
  }

  addAfterimage(x, y, angle, facing, color, kind = 'player', scale = 1) {
    this.afterimages.push({ x, y, angle, facing, color, kind, scale, t: 0, dur: 0.24 });
  }

  addCallout(x, y, text, color = '#ffe38a', scale = 1.0) {
    this.callouts.push({ x, y, text, color, scale, t: 0, dur: 0.95 });
  }

  spawnBurst(x, y, count, color, minSpeed, maxSpeed, life = 0.45, size = 3, spread = null) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) {
        this.particles.shift();
      }
      let ang;
      if (spread) {
        ang = spread.angle + (Math.random() - 0.5) * spread.arc;
      } else {
        ang = Math.random() * Math.PI * 2;
      }
      const spd = minSpeed + Math.random() * (maxSpeed - minSpeed);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color,
        life,
        maxLife: life * (0.7 + Math.random() * 0.5),
        t: 0,
        size: size * (0.65 + Math.random() * 0.7),
        drag: 0.94,
        gravity: 220,
        shape: 'spark',
      });
    }
  }

  spawnParryFireworks(x, y, chainCount = 1) {
    // Unmistakable golden star burst + dual concentric rings + high-velocity sparks
    const big = chainCount >= 3;
    this.addRing(x, y, 12, big ? 230 : 165, '#ffe38a', big ? 0.42 : 0.32, big ? 5.5 : 4.0);
    this.addRing(x, y, 4, big ? 130 : 90, '#ffffff', 0.22, 2.6);
    this.spawnBurst(x, y, big ? 38 : 26, '#ffe38a', 180, 680, 0.46, 3.6);
    this.spawnBurst(x, y, 12, '#ffffff', 240, 520, 0.26, 2.4);
    this.triggerChromatic(big ? 0.18 : 0.11);
  }

  spawnFinalShatter(x, y) {
    // Floating zero-G golden crown fragments & radiant starlight shards
    for (let i = 0; i < 64; i++) {
      if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
      const ang = (i / 64) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      const spd = 70 + Math.random() * 440;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 40,
        y: y + (Math.random() - 0.5) * 60,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#ffe38a' : '#7ae8ff',
        maxLife: 2.2 + Math.random() * 1.4,
        t: 0,
        size: 3 + Math.random() * 5.5,
        drag: 0.982,
        gravity: -18, // Gently ascends in Zero-G!
        shape: 'shard',
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 5,
      });
    }
  }

  // Advance timers with real unscaled dt; returns effective simulation dt (0 during hitstop!)
  stepTimers(realDt, settings, zeroG = false) {
    this.time += realDt;

    // Decay flash, impact frame, chromatic, shake in REAL time so hitstop feels snappy and alive
    this.flashAlpha = Math.max(0, this.flashAlpha - realDt * 3.4);
    this.impactFrameTimer = Math.max(0, this.impactFrameTimer - realDt);
    this.chromaticTimer = Math.max(0, this.chromaticTimer - realDt);

    const shakeScale = settings ? settings.shakeScale : 1.0;
    if (this.shakeMag > 0.1) {
      const s = this.shakeMag * shakeScale;
      const jitterX = (Math.random() * 2 - 1) * s;
      const jitterY = (Math.random() * 2 - 1) * s;
      this.shakeOffX = jitterX + this.shakeDirX * s * 0.45;
      this.shakeOffY = jitterY + this.shakeDirY * s * 0.45;
      this.shakeMag *= Math.pow(0.0012, realDt);
      if (this.shakeMag < 0.15) {
        this.shakeMag = 0;
        this.shakeOffX = 0;
        this.shakeOffY = 0;
      }
    } else {
      this.shakeOffX = 0;
      this.shakeOffY = 0;
    }

    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - realDt);
      // Even during hitstop, callouts stay crisp; simulation pauses completely
      return 0;
    }

    let scale = 1.0;
    if (this.slowTimer > 0) {
      this.slowTimer = Math.max(0, this.slowTimer - realDt);
      scale = this.slowScale;
      if (this.slowTimer <= 0) {
        this.slowScale = 1.0;
      }
    }

    const simDt = realDt * scale;
    this._updateEffects(simDt, realDt, zeroG);
    return simDt;
  }

  _updateEffects(simDt, realDt, zeroG) {
    // Particles move at simDt so slow-mo makes shattering shards float cinematically!
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.t += simDt;
      if (p.t >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      const d = Math.pow(p.drag, simDt * 60);
      p.vx *= d;
      p.vy *= d;
      if (!zeroG) {
        p.vy += p.gravity * simDt;
      } else {
        p.vy -= 14 * simDt;
      }
      p.x += p.vx * simDt;
      p.y += p.vy * simDt;
      if (p.rot !== undefined) p.rot += p.vrot * simDt;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.t += realDt;
      if (r.t >= r.dur) this.rings.splice(i, 1);
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.t += realDt;
      if (s.t >= s.dur) this.slashes.splice(i, 1);
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const a = this.afterimages[i];
      a.t += realDt;
      if (a.t >= a.dur) this.afterimages.splice(i, 1);
    }

    for (let i = this.rifts.length - 1; i >= 0; i--) {
      const r = this.rifts[i];
      r.t += realDt;
      if (r.t >= r.dur) this.rifts.splice(i, 1);
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.t += realDt;
      c.y -= 28 * realDt;
      if (c.t >= c.dur) this.callouts.splice(i, 1);
    }
  }
}

module.exports = { VFXSystem };
