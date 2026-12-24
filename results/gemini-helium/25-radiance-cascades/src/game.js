// Dungeon game simulation (5 rooms) + autonomous bot (?demo=1).
// All light rules (doors, shadow enemies, player illumination) read strictly
// from the GPU's async sensor readback buffer so gameplay === visible pixels.

// Matches visible screen brightness across Red, Green, Blue, and White light identically
// (tonemapped max channel >= 0.38 corresponds to linear ~0.095 -> clearly lit floor in all hues!).
const ENEMY_DARK_DISPLAY_THRESH = 0.38;

function linearToDisplayMax(rgb, exposure = 1.35) {
  let mx = 0;
  for (let i = 0; i < 3; i++) {
    let c = Math.max(rgb[i] * exposure, 0);
    c = c / (1 + c * 0.65);
    const s = Math.pow(Math.min(1, Math.max(0, c)), 1 / 2.2);
    if (s > mx) mx = s;
  }
  return mx;
}

class DungeonGame {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.roomIndex = 0;
    this.room = null;
    this.player = null;
    this.lanterns = [];
    this.doors = [];
    this.enemies = [];
    this.particles = [];
    this.heldLanternId = null;
    this.keys = {};
    this.aimAngle = 0;
    this.elapsed = 0;
    this.roomElapsed = 0;
    this.stepTimer = 0;
    this.won = false;
    this.hits = 0;
    this.botActive = false;
    this.botStep = 0;
    this.botWaitTimer = 0;
    this.botHistory = [];
    this.sensorList = [];
    this.playerLight = [0, 0, 0, 0];
    this.roomBannerTimer = 0;

    this.loadRoom(0, false);
  }

  loadRoom(idx, keepTimer = true) {
    const def = Levels.ROOMS[idx];
    this.roomIndex = idx;
    this.room = def;
    if (!keepTimer) {
      this.elapsed = 0;
      this.hits = 0;
      this.won = false;
    }
    this.roomElapsed = 0;
    this.heldLanternId = null;
    this.player = {
      x: def.spawn.x,
      y: def.spawn.y,
      r: 12,
      speed: 205,
      faceX: 1,
      faceY: 0,
      invuln: 0.7,
      torchPhase: 0,
    };
    this.lanterns = def.lanterns.map((l) => ({ ...l, bob: Math.random() * 6.28 }));
    this.doors = def.doors.map((d) => ({
      ...d,
      charge: 0,
      open: false,
      openAnim: 0,
      sensorRGB: [0, 0, 0],
      sensorLum: 0,
    }));
    this.enemies = def.enemies.map((e) => ({
      ...e,
      homeX: e.x,
      homeY: e.y,
      frozen: false,
      wasFrozen: false,
      lightLum: 0,
      lightRGB: [0, 0, 0],
      pulse: Math.random() * 6.28,
    }));
    this.particles = [];
    this.botStep = 0;
    this.botWaitTimer = 0;
    this.roomBannerTimer = 2.4;

    if (this.cb.onRoomChange) {
      this.cb.onRoomChange(def, idx, Levels.ROOMS.length);
    }
  }

  setBotActive(active) {
    this.botActive = active;
    if (active) {
      this.botStep = 0;
      this.botWaitTimer = 0;
    }
  }

  // Returns list of wall boxes (including closed/sliding doors) in world top-down coords.
  getWalls() {
    const walls = this.room.walls.slice();
    for (const d of this.doors) {
      if (d.openAnim < 0.98) {
        const closedH = d.h * (1 - d.openAnim);
        if (closedH > 3) {
          walls.push({
            type: 'box',
            cx: d.x,
            cy: d.y - d.h * 0.5 + closedH * 0.5,
            hw: d.w * 0.5,
            hh: closedH * 0.5,
            color: d.wallColor,
          });
        }
      }
    }
    return walls;
  }

  // Returns list of emissive disks in world top-down coords.
  getLights(time) {
    const lights = [];
    const flicker = 1.0 + Math.sin(time * 9.3) * 0.05 + Math.sin(time * 15.7) * 0.03;

    // Static dungeon braziers/beacons
    for (const l of this.room.staticLights) {
      lights.push({
        type: 'disk',
        x: l.x,
        y: l.y,
        r: l.r * (0.96 + 0.04 * flicker),
        color: [l.color[0] * flicker, l.color[1] * flicker, l.color[2] * flicker],
        soft: 0.3,
      });
    }

    // Player's warm golden torch (offset slightly toward facing direction)
    const tx = this.player.x + this.player.faceX * 15;
    const ty = this.player.y + this.player.faceY * 15;
    const clampedTorch = this._clampOutOfWalls(tx, ty, 6);
    lights.push({
      type: 'disk',
      x: clampedTorch.x,
      y: clampedTorch.y,
      r: 8.5,
      // Warm torch balanced so room feels atmospheric without trivially unlocking pure R/G/B/White doors alone
      color: [2.75 * flicker, 1.75 * flicker, 0.72 * flicker],
      soft: 0.35,
    });

    // Colored lanterns (carried or placed on floor)
    for (const l of this.lanterns) {
      const pulse = 1.0 + Math.sin(time * 3.8 + l.bob) * 0.04;
      lights.push({
        type: 'disk',
        x: l.x,
        y: l.y,
        r: l.r,
        color: [l.color[0] * pulse, l.color[1] * pulse, l.color[2] * pulse],
        soft: 0.25,
      });
    }

    // Subtle open-door glowing runes (tiny, doesn't pollute receptor readings when closed)
    for (const d of this.doors) {
      if (d.open) {
        lights.push({
          type: 'disk',
          x: d.sensorX,
          y: d.sensorY,
          r: 6,
          color: [d.wallColor[0] * 1.4, d.wallColor[1] * 1.4, d.wallColor[2] * 1.4],
          soft: 0.2,
        });
      }
    }

    return lights;
  }

  // Sensor descriptor list passed verbatim to GPU async PBO readback shader.
  getSensors() {
    const s = [];
    // 0: Player illumination
    s.push({ kind: 'player', x: this.player.x, y: this.player.y, r: 8 });
    // Door crystal receptors
    for (const d of this.doors) {
      s.push({ kind: 'door', id: d.id, x: d.sensorX, y: d.sensorY, r: 10 });
    }
    // Shadow enemies
    for (const e of this.enemies) {
      s.push({ kind: 'enemy', id: e.id, x: e.x, y: e.y, r: e.r * 0.85 });
    }
    this.sensorList = s;
    return s;
  }

  _meetsDoorReq(rgb, req) {
    const [r, g, b] = rgb;
    if (req.mode === 'red') return r >= req.r && r > b * 1.25;
    if (req.mode === 'blue') return b >= req.b && b > r * 1.25;
    if (req.mode === 'green') return g >= req.g && g > r * 1.25 && g > b * 1.15;
    if (req.mode === 'magenta') return r >= req.r && b >= req.b && g <= Math.max(r, b) * 0.92;
    if (req.mode === 'cyan') return g >= req.g && b >= req.b && r <= Math.max(g, b) * 0.92;
    if (req.mode === 'white') return r >= req.r && g >= req.g && b >= req.b;
    return r >= req.r && g >= req.g && b >= req.b;
  }

  // Apply async GPU sensor values directly to gameplay state.
  applySensorValues(sensorData, valid) {
    if (!valid || !this.sensorList.length) return;
    let idx = 0;
    this.playerLight = [
      sensorData[idx * 4 + 0],
      sensorData[idx * 4 + 1],
      sensorData[idx * 4 + 2],
      sensorData[idx * 4 + 3],
    ];
    idx++;

    for (const d of this.doors) {
      d.sensorRGB = [
        sensorData[idx * 4 + 0],
        sensorData[idx * 4 + 1],
        sensorData[idx * 4 + 2],
      ];
      d.sensorLum = sensorData[idx * 4 + 3];
      idx++;
    }

    for (const e of this.enemies) {
      e.lightRGB = [
        sensorData[idx * 4 + 0],
        sensorData[idx * 4 + 1],
        sensorData[idx * 4 + 2],
      ];
      e.lightLum = sensorData[idx * 4 + 3];
      idx++;
    }
  }

  _pointHitsWalls(x, y, radius, walls) {
    for (const w of walls) {
      const dx = Math.max(0, Math.abs(x - w.cx) - w.hw);
      const dy = Math.max(0, Math.abs(y - w.cy) - w.hh);
      if (dx * dx + dy * dy < radius * radius) return true;
    }
    return false;
  }

  _clampOutOfWalls(x, y, radius) {
    const walls = this.getWalls();
    let nx = Math.max(radius + 2, Math.min(WORLD_W - radius - 2, x));
    let ny = Math.max(radius + 2, Math.min(WORLD_H - radius - 2, y));
    for (let iter = 0; iter < 3; iter++) {
      for (const w of walls) {
        const cx = Math.max(w.cx - w.hw, Math.min(nx, w.cx + w.hw));
        const cy = Math.max(w.cy - w.hh, Math.min(ny, w.cy + w.hh));
        const dx = nx - cx;
        const dy = ny - cy;
        const distSq = dx * dx + dy * dy;
        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.001) {
            const push = radius - dist;
            nx += (dx / dist) * push;
            ny += (dy / dist) * push;
          } else {
            // Inside box: push along shallowest axis
            const ox = w.hw + radius - Math.abs(nx - w.cx);
            const oy = w.hh + radius - Math.abs(ny - w.cy);
            if (ox < oy) nx += nx < w.cx ? -ox : ox;
            else ny += ny < w.cy ? -oy : oy;
          }
        }
      }
    }
    return { x: nx, y: ny };
  }

  toggleInteract() {
    if (this.won) return false;
    if (this.heldLanternId) {
      const l = this.lanterns.find((it) => it.id === this.heldLanternId);
      if (l) {
        const dropPos = this._clampOutOfWalls(
          this.player.x + this.player.faceX * 22,
          this.player.y + this.player.faceY * 22,
          l.r + 3
        );
        l.x = dropPos.x;
        l.y = dropPos.y;
      }
      this.heldLanternId = null;
      AudioFX.playDrop();
      return true;
    }

    // Pick up nearest lantern within 52px
    let best = null;
    let bestD = 52;
    for (const l of this.lanterns) {
      const d = Math.hypot(l.x - this.player.x, l.y - this.player.y);
      if (d < bestD) {
        bestD = d;
        best = l;
      }
    }
    if (best) {
      this.heldLanternId = best.id;
      AudioFX.playPickup();
      return true;
    }
    return false;
  }

  _getBotMove() {
    const plan = this.room.botPlan || [];
    if (this.botStep >= plan.length) return { mx: 0, my: 0 };
    const step = plan[this.botStep];

    if (step.action === 'goto') {
      const dx = step.x - this.player.x;
      const dy = step.y - this.player.y;
      const d = Math.hypot(dx, dy);
      if (d < 10) {
        this.botStep++;
        return { mx: 0, my: 0 };
      }
      return { mx: dx / d, my: dy / d };
    }

    if (step.action === 'pickup') {
      const l = this.lanterns.find((it) => it.id === step.id);
      if (!l) {
        this.botStep++;
        return { mx: 0, my: 0 };
      }
      const d = Math.hypot(l.x - this.player.x, l.y - this.player.y);
      if (this.heldLanternId === step.id) {
        this.botStep++;
        return { mx: 0, my: 0 };
      }
      if (d < 46) {
        this.heldLanternId = step.id;
        AudioFX.playPickup();
        this.botStep++;
        return { mx: 0, my: 0 };
      }
      return { mx: (l.x - this.player.x) / d, my: (l.y - this.player.y) / d };
    }

    if (step.action === 'drop') {
      if (this.heldLanternId) {
        const l = this.lanterns.find((it) => it.id === this.heldLanternId);
        if (l) {
          // Place directly near current bot target spot toward sensor (clamped out of walls)
          const door = this.doors.find((dd) => !dd.open) || this.doors[0];
          const tx = door ? this.player.x + Math.sign(door.sensorX - this.player.x) * 14 : this.player.x;
          const pos = this._clampOutOfWalls(tx, this.player.y, l.r + 3);
          l.x = pos.x;
          l.y = pos.y;
        }
        this.heldLanternId = null;
        AudioFX.playDrop();
      }
      this.botStep++;
      return { mx: 0, my: 0 };
    }

    if (step.action === 'waitDoor') {
      const door = this.doors.find((dd) => dd.id === step.id);
      if (!door || door.openAnim > 0.92) {
        this.botStep++;
        this.botWaitTimer = 0;
        return { mx: 0, my: 0 };
      }
      // Face the door so player's warm torch stays helpful too
      this.player.faceX = 1;
      this.player.faceY = 0;
      this.botWaitTimer += 1 / 60;
      return { mx: 0, my: 0 };
    }

    return { mx: 0, my: 0 };
  }

  update(dt, sensorData, sensorValid) {
    if (this.won) return;
    dt = Math.min(dt, 0.05);
    this.elapsed += dt;
    this.roomElapsed += dt;
    if (this.roomBannerTimer > 0) this.roomBannerTimer -= dt;
    if (this.player.invuln > 0) this.player.invuln -= dt;

    this.applySensorValues(sensorData, sensorValid);

    // 1. Player movement (human or ?demo=1 bot)
    let mx = 0;
    let my = 0;
    if (this.botActive) {
      const bm = this._getBotMove();
      mx = bm.mx;
      my = bm.my;
    } else {
      if (this.keys.KeyW || this.keys.ArrowUp) my -= 1;
      if (this.keys.KeyS || this.keys.ArrowDown) my += 1;
      if (this.keys.KeyA || this.keys.ArrowLeft) mx -= 1;
      if (this.keys.KeyD || this.keys.ArrowRight) mx += 1;
      const len = Math.hypot(mx, my);
      if (len > 0) {
        mx /= len;
        my /= len;
      }
    }

    const speed = this.heldLanternId ? this.player.speed * 0.86 : this.player.speed;
    if (mx !== 0 || my !== 0) {
      this.player.faceX = mx;
      this.player.faceY = my;
      const nx = this.player.x + mx * speed * dt;
      const ny = this.player.y + my * speed * dt;
      const moved = this._clampOutOfWalls(nx, ny, this.player.r);
      this.player.x = moved.x;
      this.player.y = moved.y;
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = 0.28;
        AudioFX.playStep();
      }
    }

    // Carry held lantern cleanly ahead of player
    if (this.heldLanternId) {
      const l = this.lanterns.find((it) => it.id === this.heldLanternId);
      if (l) {
        const target = this._clampOutOfWalls(
          this.player.x + this.player.faceX * 24,
          this.player.y + this.player.faceY * 24,
          l.r + 3
        );
        l.x += (target.x - l.x) * Math.min(1, dt * 16);
        l.y += (target.y - l.y) * Math.min(1, dt * 16);
      }
    }

    // 2. Doors: powered strictly by GPU irradiance at sensor position!
    let maxCharge = 0;
    for (const d of this.doors) {
      if (d.open) {
        d.openAnim = Math.min(1, d.openAnim + dt * 1.9);
        continue;
      }
      const litOk = this._meetsDoorReq(d.sensorRGB, d.req);
      if (litOk) {
        d.charge = Math.min(1, d.charge + dt * 1.25);
        if (d.charge >= 1) {
          d.open = true;
          AudioFX.playDoorOpen();
          for (let i = 0; i < 18; i++) {
            const a = (i / 18) * Math.PI * 2;
            this.particles.push({
              x: d.sensorX,
              y: d.sensorY,
              vx: Math.cos(a) * (45 + Math.random() * 65),
              vy: Math.sin(a) * (45 + Math.random() * 65),
              life: 0.7 + Math.random() * 0.4,
              maxLife: 1.0,
              color: d.req.color,
            });
          }
        }
      } else {
        d.charge = Math.max(0, d.charge - dt * 0.55);
      }
      if (d.charge > maxCharge) maxCharge = d.charge;
    }
    AudioFX.setChargeLevel(maxCharge);

    // 3. Shadow Stalkers: move ONLY when visible GPU light brightness on their body is below threshold!
    for (const e of this.enemies) {
      e.pulse += dt * 4.0;
      const dispBright = linearToDisplayMax(e.lightRGB);
      const inLight = dispBright >= ENEMY_DARK_DISPLAY_THRESH;
      e.wasFrozen = e.frozen;
      e.frozen = inLight;
      if (e.frozen && !e.wasFrozen) {
        AudioFX.playFreeze();
      }
      if (!e.frozen) {
        // Creep smoothly toward player when shrouded in shadow
        const dx = this.player.x - e.x;
        const dy = this.player.y - e.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 4) {
          const stepX = (dx / dist) * e.speed * dt;
          const stepY = (dy / dist) * e.speed * dt;
          const next = this._clampOutOfWalls(e.x + stepX, e.y + stepY, e.r);
          e.x = next.x;
          e.y = next.y;
        }
        // Check contact damage with player (ignore during brief invuln)
        if (dist < e.r + this.player.r - 2 && this.player.invuln <= 0 && !this.botActive) {
          this.hits++;
          AudioFX.playHit();
          this.loadRoom(this.roomIndex, true);
          return;
        }
      }
    }

    // 4. Particles (embers / door unlock sparks)
    if (Math.random() < 0.35) {
      this.particles.push({
        x: this.player.x + this.player.faceX * 15 + (Math.random() - 0.5) * 6,
        y: this.player.y + this.player.faceY * 15 - 4,
        vx: (Math.random() - 0.5) * 18,
        vy: -18 - Math.random() * 24,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        color: '#ffb454',
      });
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    // 5. Check room exit trigger
    const ex = this.room.exit;
    if (Math.hypot(this.player.x - ex.x, this.player.y - ex.y) < ex.r) {
      if (this.roomIndex < Levels.ROOMS.length - 1) {
        this.botHistory.push({ room: this.roomIndex + 1, time: this.roomElapsed });
        AudioFX.playDoorOpen();
        this.loadRoom(this.roomIndex + 1, true);
      } else {
        this.botHistory.push({ room: this.roomIndex + 1, time: this.roomElapsed });
        this.won = true;
        AudioFX.playVictory();
        if (this.cb.onVictory) this.cb.onVictory(this.elapsed, this.hits);
      }
    }
  }

  // Draw crisp 1920x1080 diegetic overlay (player, lantern halos, stalker silhouettes, crystal receptors)
  drawOverlay(ctx, canvasW, canvasH, time) {
    const sx = canvasW / WORLD_W;
    const sy = canvasH / WORLD_H;
    ctx.clearRect(0, 0, canvasW, canvasH);
    ctx.save();
    ctx.scale(sx, sy);

    // 1. Exit portal rune on right side
    const ex = this.room.exit;
    ctx.save();
    ctx.translate(ex.x, ex.y);
    ctx.strokeStyle = 'rgba(255, 232, 175, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, ex.r * 0.85, time * 0.7, time * 0.7 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#fff6dc';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.lineWidth = 3;
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.strokeText('EXIT', 0, 4);
    ctx.fillText('EXIT', 0, 4);
    ctx.restore();

    // 2. Doors & crystal receptors (show live GPU RGB & charge ring!)
    for (const d of this.doors) {
      // Faint dashed gate line when open
      if (d.openAnim < 0.99) {
        const closedH = d.h * (1 - d.openAnim);
        ctx.strokeStyle = d.req.color;
        ctx.globalAlpha = 0.75 * (1 - d.openAnim);
        ctx.lineWidth = 2;
        ctx.strokeRect(d.x - d.w * 0.5 + 1, d.y - d.h * 0.5 + 1, d.w - 2, Math.max(0, closedH - 2));
        ctx.globalAlpha = 1;
      }

      // Crystal sensor pedestal
      ctx.save();
      ctx.translate(d.sensorX, d.sensorY);
      // Required color dashed ring
      ctx.strokeStyle = d.req.color;
      ctx.globalAlpha = d.open ? 0.35 : 0.75;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, d.sensorR + 5, 0, Math.PI * 2);
      ctx.stroke();

      // Charge progress arc
      if (d.charge > 0.01 && !d.open) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, d.sensorR + 9, -Math.PI * 0.5, -Math.PI * 0.5 + d.charge * Math.PI * 2);
        ctx.stroke();
      }

      // Crystal diamond body tinted by ACTUAL live GPU sensor RGB!
      const [sr, sg, sb] = d.sensorRGB.map((v) => Math.min(255, Math.round(Math.pow(Math.min(1, v * 1.4), 1 / 2.2) * 255)));
      ctx.globalAlpha = 1;
      ctx.fillStyle = d.open ? d.req.color : `rgb(${Math.max(18, sr)},${Math.max(18, sg)},${Math.max(18, sb)})`;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(10, 0);
      ctx.lineTo(0, 11);
      ctx.lineTo(-10, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Required channel label with crisp dark halo for readability over bright lights
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
      ctx.lineWidth = 3;
      const lbl = d.open ? 'OPEN' : d.req.label;
      ctx.strokeText(lbl, 0, -21);
      ctx.fillStyle = d.open ? 'rgba(255,255,255,0.65)' : '#fff';
      ctx.fillText(lbl, 0, -21);
      ctx.restore();
    }

    // 3. Colored lanterns (crisp wrought-iron rim + pickup ring)
    for (const l of this.lanterns) {
      const distPlayer = Math.hypot(l.x - this.player.x, l.y - this.player.y);
      const isHeld = l.id === this.heldLanternId;
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.strokeStyle = isHeld ? '#fff' : 'rgba(20, 16, 14, 0.85)';
      ctx.lineWidth = isHeld ? 2.5 : 2;
      ctx.beginPath();
      ctx.arc(0, 0, l.r + 1.5, 0, Math.PI * 2);
      ctx.stroke();

      if (!isHeld && distPlayer < 52 && !this.heldLanternId) {
        ctx.strokeStyle = '#ffe1a8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, l.r + 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffe1a8';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('E', 0, -l.r - 12);
      }
      ctx.restore();
    }

    // 4. Shadow Stalkers (appearance strictly driven by GPU e.frozen state!)
    for (const e of this.enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);
      if (e.frozen) {
        // Petrified in light: crystalline pale rim, locked eyes
        ctx.fillStyle = 'rgba(210, 224, 240, 0.82)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, e.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Shut/frozen line eyes
        ctx.strokeStyle = '#2c3a4c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-6, -2); ctx.lineTo(-2, -2);
        ctx.moveTo(2, -2);  ctx.lineTo(6, -2);
        ctx.stroke();
      } else {
        // Active in darkness: smoky shadow silhouette + glowing crimson eyes!
        const wob = Math.sin(e.pulse) * 2.2;
        ctx.fillStyle = 'rgba(10, 6, 18, 0.9)';
        ctx.strokeStyle = 'rgba(180, 60, 120, 0.65)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + e.pulse * 0.4;
          const rr = e.r + (i % 2 === 0 ? wob : -wob * 0.5);
          if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
          else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Piercing red eyes visible in darkness
        ctx.fillStyle = '#ff3864';
        ctx.beginPath();
        ctx.arc(-4.5, -2, 2.4, 0, Math.PI * 2);
        ctx.arc(4.5, -2, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 5. Player explorer + torch handle
    ctx.save();
    ctx.translate(this.player.x, this.player.y);
    const angle = Math.atan2(this.player.faceY, this.player.faceX);
    ctx.rotate(angle);
    // Torch stick
    ctx.strokeStyle = '#5a3a1e';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(4, 5);
    ctx.lineTo(15, 0);
    ctx.stroke();
    // Cloak & hood
    ctx.fillStyle = '#263044';
    ctx.strokeStyle = '#f4b566';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, this.player.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Visor / eyes toward facing direction
    ctx.fillStyle = '#fff0cc';
    ctx.beginPath();
    ctx.arc(5, -3.5, 1.8, 0, Math.PI * 2);
    ctx.arc(5, 3.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 6. Embers & unlock sparks
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
}
