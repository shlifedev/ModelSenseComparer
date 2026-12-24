// Crisp Pixel-Art Viewport Renderer (480x270 internal world pixels)
// - Direct Uint32Array terrain & rotated RigidBody rasterization
// - Zone-tinted cave stone parallax backdrop
// - Procedural pixel-art sprites for Player, 7 Enemy species, Boss Colossus & Pickups
// - Real-time multiplied Lighting + additive glow bloom + Minimap

import {
  MAT,
  MAT_PALETTE,
  MAT_SOLID,
  MAT_LIQUID,
  MAT_GAS,
  packABGR,
} from './materials.js';
import { getZoneAt, ZONES } from './dungeon.js';

export const VIEW_W = 480;
export const VIEW_H = 270;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.ctx.imageSmoothingEnabled = false;

    // Offscreen 480x270 world pixel canvas
    this.bufCanvas = document.createElement('canvas');
    this.bufCanvas.width = VIEW_W;
    this.bufCanvas.height = VIEW_H;
    this.bufCtx = this.bufCanvas.getContext('2d', { alpha: false });
    this.bufCtx.imageSmoothingEnabled = false;
    this.imgData = this.bufCtx.createImageData(VIEW_W, VIEW_H);
    this.pixels32 = new Uint32Array(this.imgData.data.buffer);

    // Minimap offscreen canvas (128x64 representing 2048x1024 at 16:1)
    this.miniCanvas = document.createElement('canvas');
    this.miniCanvas.width = 128;
    this.miniCanvas.height = 64;
    this.miniCtx = this.miniCanvas.getContext('2d');
    this.miniImg = this.miniCtx.createImageData(128, 64);
    this.mini32 = new Uint32Array(this.miniImg.data.buffer);
    this.miniDirtyTick = -999;

    this.showChunks = false;
    this.lastRenderMs = 0;
  }

  resizeDisplay() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(200, window.innerHeight);
    if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
    }
  }

  // Blend ABGR fg onto bg with integer alpha (0..255)
  _blend(bg, fg, alpha) {
    const inv = 255 - alpha;
    const r = (((bg & 255) * inv) + ((fg & 255) * alpha)) >> 8;
    const g = ((((bg >>> 8) & 255) * inv) + (((fg >>> 8) & 255) * alpha)) >> 8;
    const b = ((((bg >>> 16) & 255) * inv) + (((fg >>> 16) & 255) * alpha)) >> 8;
    return (255 << 24) | (b << 16) | (g << 8) | r;
  }

  _updateMinimap(world) {
    const W = world.width;
    const mat = world.mat;
    const dst = this.mini32;
    for (let my = 0; my < 64; my++) {
      const wy = my * 16 + 8;
      const row = wy * W;
      const mRow = my * 128;
      for (let mx = 0; mx < 128; mx++) {
        const wx = mx * 16 + 8;
        const m = mat[row + wx];
        if (m === 0) {
          const z = (wy < 512) ? (wx < 1024 ? 0 : 1) : (wx < 1024 ? 2 : 3);
          const bg = ZONES[z].bgTint;
          dst[mRow + mx] = packABGR(bg[0], bg[1], bg[2], 235);
        } else {
          dst[mRow + mx] = MAT_PALETTE[(m << 5) | 16];
        }
      }
    }
    this.miniCtx.putImageData(this.miniImg, 0, 0);
  }

  render(state) {
    const t0 = performance.now();
    const {
      world,
      rigidBodies,
      player,
      enemies,
      projectiles,
      pickups,
      lighting,
      camX,
      camY,
      shakeX = 0,
      shakeY = 0,
      mode = 'dungeon',
      brushPreview = null,
      showMinimap = true,
    } = state;

    const cx = Math.max(0, Math.min(world.width - VIEW_W, Math.round(camX + shakeX)));
    const cy = Math.max(0, Math.min(world.height - VIEW_H, Math.round(camY + shakeY)));

    const W = world.width;
    const H = world.height;
    const mat = world.mat;
    const cv = world.colorVar;
    const tick = world.tick;
    const dst = this.pixels32;

    const uniformBackdrop = (mode === 'sandbox') || (mode === 'demo' && !showMinimap);

    // 1. Rasterize visible 480x270 slice of world pixels + zone cave parallax backdrop
    for (let sy = 0; sy < VIEW_H; sy++) {
      const wy = cy + sy;
      const wRow = wy * W;
      const dRow = sy * VIEW_W;
      const zY = wy < 512 ? 0 : 2;
      // Subtle parallax stone-brick cavern background pattern
      const by = (wy >> 1) & 15;
      const rowShift = ((wy >> 5) & 1) ? 8 : 0;

      for (let sx = 0; sx < VIEW_W; sx++) {
        const wx = cx + sx;
        const idx = wRow + wx;
        const m = mat[idx];

        // Compute zone-tinted cavern brick backdrop for empty/translucent cells
        const zone = uniformBackdrop ? ZONES[0] : ZONES[zY + (wx < 1024 ? 0 : 1)];
        const bx = ((wx >> 1) + rowShift) & 15;
        const mortar = (by === 0 || bx === 0);
        const bt = mortar ? zone.bgTint : zone.bgBrick;
        const grain = ((wx * 17 ^ wy * 31) & 7) - 3;
        const bgCol = packABGR(
          Math.max(4, bt[0] + grain),
          Math.max(4, bt[1] + grain),
          Math.max(6, bt[2] + grain),
          255
        );

        if (m === 0) {
          dst[dRow + sx] = bgCol;
          continue;
        }

        let v = cv[idx];
        // Animated material shimmer (lava convection, fire flicker, water ripples, acid bubbles, gold glint)
        if (m === MAT.LAVA) {
          v = (v + ((tick >> 2) + ((wx + wy) >> 2))) & 31;
        } else if (m === MAT.FIRE) {
          v = (v + (tick * 3 + wx * 5 + wy * 7)) & 31;
        } else if (m === MAT.EMBER) {
          v = (v + ((tick >> 1) + wx)) & 31;
        } else if (m === MAT.WATER) {
          v = (v + (((tick >> 3) + (wx >> 2)) & 7)) & 31;
        } else if (m === MAT.ACID || m === MAT.POISON) {
          v = (v + (((tick >> 2) + (wx ^ wy)) & 7)) & 31;
        } else if (m === MAT.GOLD) {
          const glint = ((tick + wx * 3 + wy * 5) & 63) < 4 ? 31 : v;
          v = glint;
        }

        let col = MAT_PALETTE[(m << 5) | v];

        // Translucent blending for liquids, gases, and ice!
        if (m === MAT.WATER) {
          col = this._blend(bgCol, col, 185);
        } else if (m === MAT.ICE) {
          col = this._blend(bgCol, col, 210);
        } else if (m === MAT.ACID) {
          col = this._blend(bgCol, col, 215);
        } else if (m === MAT.POISON || m === MAT.SLIME) {
          col = this._blend(bgCol, col, 200);
        } else if (m === MAT.STEAM) {
          col = this._blend(bgCol, col, 135);
        } else if (m === MAT.SMOKE) {
          col = this._blend(bgCol, col, 150);
        } else if (m === MAT.TOXIC_GAS) {
          col = this._blend(bgCol, col, 140);
        } else if (MAT_SOLID[m] && wy > 0 && mat[idx - W] === 0) {
          // Subtle top-edge highlight bevel on exposed rock/wood/metal surfaces!
          const r = Math.min(255, (col & 255) + 22);
          const g = Math.min(255, ((col >>> 8) & 255) + 22);
          const b = Math.min(255, ((col >>> 16) & 255) + 22);
          col = (255 << 24) | (b << 16) | (g << 8) | r;
        }

        dst[dRow + sx] = col;
      }
    }

    // 2. Rasterize Rigid Bodies pixel-for-pixel directly into pixel buffer (zero rotation holes!)
    if (rigidBodies && rigidBodies.bodies.length > 0) {
      const bodies = rigidBodies.bodies;
      for (let bi = 0; bi < bodies.length; bi++) {
        const rb = bodies[bi];
        if (!rb.alive) continue;
        const sx0 = Math.max(0, Math.floor(rb.x - rb.radius - cx));
        const sx1 = Math.min(VIEW_W - 1, Math.ceil(rb.x + rb.radius - cx));
        const sy0 = Math.max(0, Math.floor(rb.y - rb.radius - cy));
        const sy1 = Math.min(VIEW_H - 1, Math.ceil(rb.y + rb.radius - cy));
        if (sx0 > sx1 || sy0 > sy1) continue;

        const c = Math.cos(rb.angle);
        const s = Math.sin(rb.angle);
        const rw = rb.w;
        const rh = rb.h;
        const cells = rb.cells;
        const rcv = rb.colorVar;

        for (let sy = sy0; sy <= sy1; sy++) {
          const dy = (sy + cy + 0.5) - rb.y;
          const dRow = sy * VIEW_W;
          for (let sx = sx0; sx <= sx1; sx++) {
            const dx = (sx + cx + 0.5) - rb.x;
            const lx = Math.floor(dx * c + dy * s + rb.comX);
            const ly = Math.floor(-dx * s + dy * c + rb.comY);
            if (lx < 0 || lx >= rw || ly < 0 || ly >= rh) continue;
            const rIdx = ly * rw + lx;
            const m = cells[rIdx];
            if (m === 0) continue;

            let v = rcv[rIdx];
            if (m === MAT.EMBER) v = (v + (tick * 2)) & 31;
            let col = MAT_PALETTE[(m << 5) | v];

            // Highlight rim on rigid bodies so detached pixel chunks pop crisply against cave walls!
            const isRim = lx === 0 || lx === rw - 1 || ly === 0 || ly === rh - 1 ||
              cells[rIdx - 1] === 0 || cells[rIdx + 1] === 0 ||
              cells[rIdx - rw] === 0 || cells[rIdx + rw] === 0;
            if (isRim) {
              const boost = m === MAT.EMBER ? 38 : 26;
              const r = Math.min(255, (col & 255) + boost);
              const g = Math.min(255, ((col >>> 8) & 255) + boost);
              const b = Math.min(255, ((col >>> 16) & 255) + boost);
              col = (255 << 24) | (b << 16) | (g << 8) | r;
            }
            dst[dRow + sx] = col;
          }
        }
      }
    }

    // Commit terrain + rigid bodies to offscreen pixel canvas
    this.bufCtx.putImageData(this.imgData, 0, 0);
    const bctx = this.bufCtx;

    // 3. Draw Pickups / Spell Pedestals / Healing Crystals
    if (pickups) {
      for (let i = 0; i < pickups.length; i++) {
        const pk = pickups[i];
        if (pk.taken) continue;
        const px = Math.round(pk.x - cx);
        const py = Math.round(pk.y - cy + Math.sin(tick * 0.08 + i) * 2);
        if (px < -12 || px > VIEW_W + 12 || py < -12 || py > VIEW_H + 12) continue;
        if (pk.kind === 'heal') {
          bctx.fillStyle = '#38ff8c';
          bctx.fillRect(px - 2, py - 6, 5, 7);
          bctx.fillStyle = '#d4ffe8';
          bctx.fillRect(px - 1, py - 4, 3, 3);
        } else {
          // Floating glowing spell scroll/orb
          bctx.fillStyle = '#5e88ff';
          bctx.fillRect(px - 3, py - 6, 7, 7);
          bctx.fillStyle = '#e0eeff';
          bctx.fillRect(px - 1, py - 4, 3, 3);
        }
      }
    }

    // 4. Draw Enemies & Boss (Procedural Pixel-Art Sprites + Stain Effects + HP bars)
    if (enemies) {
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e.alive) continue;
        const ex = Math.round(e.x - cx);
        const ey = Math.round(e.y - cy);
        if (ex < -32 || ex > VIEW_W + 32 || ey < -40 || ey > VIEW_H + 20) continue;
        this._drawEnemy(bctx, e, ex, ey, tick);
      }
    }

    // 5. Draw Player Wizard (unless sandbox-only without player)
    if (player && player.alive && mode !== 'sandbox') {
      const px = Math.round(player.x - cx);
      const py = Math.round(player.y - cy);
      this._drawPlayer(bctx, player, px, py, tick);
    }

    // 6. Draw Projectiles & Particles
    if (projectiles) {
      for (let i = 0; i < projectiles.particles.length; i++) {
        const pt = projectiles.particles[i];
        const px = Math.round(pt.x - cx);
        const py = Math.round(pt.y - cy);
        if (px < 0 || px >= VIEW_W || py < 0 || py >= VIEW_H) continue;
        bctx.fillStyle = pt.color;
        bctx.fillRect(px, py, pt.size, pt.size);
      }
      for (let i = 0; i < projectiles.projectiles.length; i++) {
        const p = projectiles.projectiles[i];
        const px = Math.round(p.x - cx);
        const py = Math.round(p.y - cy);
        if (px < -10 || px > VIEW_W + 10 || py < -10 || py > VIEW_H + 10) continue;
        const r = Math.max(1, p.spell.radius | 0);
        bctx.fillStyle = p.spell.color;
        bctx.fillRect(px - r, py - r, r * 2 + 1, r * 2 + 1);
        bctx.fillStyle = '#ffffff';
        bctx.fillRect(px - Math.max(0, r - 1), py - Math.max(0, r - 1), Math.max(1, r * 2 - 1), Math.max(1, r * 2 - 1));

        // Draw Orbit Fire satellites if active
        if (p.mods.orbitFire > 0) {
          bctx.fillStyle = '#ffaa30';
          for (let o = 0; o < p.mods.orbitFire; o++) {
            const oa = p.orbitAngle + (o * Math.PI * 2) / p.mods.orbitFire;
            const ox = Math.round(px + Math.cos(oa) * 8);
            const oy = Math.round(py + Math.sin(oa) * 8);
            bctx.fillRect(ox - 1, oy - 1, 3, 3);
          }
        }
      }
    }

    // 7. Composite Real Dynamic Lighting with Terrain Shadow Occlusion!
    if (lighting && lighting.canvas) {
      // Collect dynamic point lights for this frame
      const pointLights = [];
      if (player && player.alive && mode !== 'sandbox') {
        // Player arcane lantern (warm subtle glow, keeps caves moody while letting shadows read clearly)
        pointLights.push({
          x: player.x,
          y: player.y - player.h * 0.65,
          r: 205, g: 222, b: 255,
          radius: 122,
          intensity: 1.24,
        });
        if (player.stains.burning > 5) {
          pointLights.push({ x: player.x, y: player.y - 8, r: 255, g: 145, b: 40, radius: 75, intensity: 1.35 });
        }
      }

      if (pickups) {
        for (let i = 0; i < pickups.length; i++) {
          const pk = pickups[i];
          if (pk.taken) continue;
          if (pk.x < cx - 60 || pk.x > cx + VIEW_W + 60 || pk.y < cy - 60 || pk.y > cy + VIEW_H + 60) continue;
          pointLights.push(pk.kind === 'heal'
            ? { x: pk.x, y: pk.y - 4, r: 70, g: 255, b: 140, radius: 52, intensity: 0.9 }
            : { x: pk.x, y: pk.y - 4, r: 100, g: 165, b: 255, radius: 56, intensity: 1.0 });
        }
      }

      if (enemies) {
        for (let i = 0; i < enemies.length; i++) {
          const e = enemies[i];
          if (!e.alive) continue;
          if (e.x < cx - 70 || e.x > cx + VIEW_W + 70 || e.y < cy - 70 || e.y > cy + VIEW_H + 70) continue;
          if (e.isBoss) {
            pointLights.push({ x: e.x, y: e.y - 16, r: 255, g: 130, b: 70, radius: 115, intensity: 1.35 });
          } else if (e.stains.burning > 5) {
            pointLights.push({ x: e.x, y: e.y - 6, r: 255, g: 140, b: 36, radius: 64, intensity: 1.2 });
          } else if (e.type === 'EMBER_BAT' || e.type === 'PYRO_ACOLYTE') {
            pointLights.push({ x: e.x, y: e.y - 6, r: 255, g: 120, b: 32, radius: 44, intensity: 0.8 });
          }
        }
      }

      if (projectiles) {
        for (let i = 0; i < projectiles.projectiles.length && pointLights.length < 30; i++) {
          const p = projectiles.projectiles[i];
          if (!p.spell.light) continue;
          pointLights.push({
            x: p.x,
            y: p.y,
            r: p.spell.light[0],
            g: p.spell.light[1],
            b: p.spell.light[2],
            radius: 72,
            intensity: p.spell.light[3],
          });
        }
        for (let i = 0; i < projectiles.flashes.length; i++) {
          const f = projectiles.flashes[i];
          const t = f.life / f.maxLife;
          pointLights.push({
            x: f.x,
            y: f.y,
            r: f.r,
            g: f.g,
            b: f.b,
            radius: 110 + (1 - t) * 40,
            intensity: f.intensity * t,
          });
        }
      }

      const centerZone = getZoneAt(cx + VIEW_W * 0.5, cy + VIEW_H * 0.5);
      const ambient = state.ambientOverride || centerZone.ambient;
      lighting.update(world, rigidBodies, cx, cy, pointLights, ambient, mode === 'sandbox');

      // Multiply smooth bilinear lightmap over the crisp pixel world!
      bctx.save();
      bctx.imageSmoothingEnabled = true;
      bctx.globalCompositeOperation = 'multiply';
      bctx.drawImage(lighting.canvas, 0, 0, VIEW_W, VIEW_H);

      // Subtle additive bloom for intense spells & explosions
      if (projectiles) {
        bctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < projectiles.projectiles.length; i++) {
          const p = projectiles.projectiles[i];
          if (!p.spell.light) continue;
          const px = p.x - cx, py = p.y - cy;
          if (px < -20 || px > VIEW_W + 20 || py < -20 || py > VIEW_H + 20) continue;
          const [lr, lg, lb] = p.spell.light;
          const grad = bctx.createRadialGradient(px, py, 1, px, py, 14);
          grad.addColorStop(0, `rgba(${lr},${lg},${lb},0.55)`);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          bctx.fillStyle = grad;
          bctx.fillRect(px - 14, py - 14, 28, 28);
        }
        for (let i = 0; i < projectiles.flashes.length; i++) {
          const f = projectiles.flashes[i];
          const px = f.x - cx, py = f.y - cy;
          const t = f.life / f.maxLife;
          const rad = 28 * t + 10;
          const grad = bctx.createRadialGradient(px, py, 2, px, py, rad);
          grad.addColorStop(0, `rgba(${f.r},${f.g},${f.b},${0.6 * t})`);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          bctx.fillStyle = grad;
          bctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
        }
      }
      bctx.restore();
    }

    // 8. Optional active-chunk debug overlay (toggle with F3)
    if (this.showChunks) {
      bctx.save();
      bctx.strokeStyle = 'rgba(80, 255, 160, 0.45)';
      bctx.lineWidth = 1;
      const cx0 = cx >> 5, cx1 = (cx + VIEW_W) >> 5;
      const cy0 = cy >> 5, cy1 = (cy + VIEW_H) >> 5;
      for (let gy = cy0; gy <= cy1 && gy < world.chunksY; gy++) {
        for (let gx = cx0; gx <= cx1 && gx < world.chunksX; gx++) {
          if (world.dirtyCurr[gy * world.chunksX + gx]) {
            bctx.strokeRect((gx << 5) - cx + 0.5, (gy << 5) - cy + 0.5, 31, 31);
          }
        }
      }
      bctx.restore();
    }

    // 9. Sandbox brush cursor ring
    if (brushPreview) {
      const bx = Math.round(brushPreview.x - cx);
      const by = Math.round(brushPreview.y - cy);
      bctx.save();
      bctx.strokeStyle = 'rgba(255,255,255,0.85)';
      bctx.lineWidth = 1;
      bctx.beginPath();
      bctx.arc(bx, by, Math.max(1, brushPreview.radius), 0, Math.PI * 2);
      bctx.stroke();
      bctx.restore();
    }

    // 10. Upscale 480x270 buffer cleanly to display canvas (preserving crisp aspect ratio, letterbox-free cover/fit)
    this.resizeDisplay();
    const dw = this.canvas.width;
    const dh = this.canvas.height;
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#090a10';
    ctx.fillRect(0, 0, dw, dh);

    const scale = Math.min(dw / VIEW_W, dh / VIEW_H);
    const rw = Math.floor(VIEW_W * scale);
    const rh = Math.floor(VIEW_H * scale);
    const ox = Math.floor((dw - rw) * 0.5);
    const oy = Math.floor((dh - rh) * 0.5);
    this.viewportRect = { ox, oy, rw, rh, scale, camX: cx, camY: cy };

    ctx.drawImage(this.bufCanvas, 0, 0, VIEW_W, VIEW_H, ox, oy, rw, rh);

    // 11. Draw crisp corner Minimap (for Dungeon & Demo Bot modes)
    if (showMinimap && mode !== 'sandbox') {
      if (tick - this.miniDirtyTick >= 15) {
        this._updateMinimap(world);
        this.miniDirtyTick = tick;
      }
      const mw = Math.round(140 * Math.max(1, scale * 0.45));
      const mh = Math.round(mw * 0.5);
      const mx = ox + rw - mw - 14;
      const my = oy + 52;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 10, 18, 0.82)';
      ctx.fillRect(mx - 3, my - 3, mw + 6, mh + 6);
      ctx.strokeStyle = 'rgba(145, 160, 210, 0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(mx - 2.5, my - 2.5, mw + 5, mh + 5);
      ctx.drawImage(this.miniCanvas, mx, my, mw, mh);

      // Zone divider crosshairs
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.moveTo(mx + mw * 0.5, my); ctx.lineTo(mx + mw * 0.5, my + mh);
      ctx.moveTo(mx, my + mh * 0.5); ctx.lineTo(mx + mw, my + mh * 0.5);
      ctx.stroke();

      // Viewport rectangle
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.strokeRect(
        mx + (cx / world.width) * mw,
        my + (cy / world.height) * mh,
        (VIEW_W / world.width) * mw,
        (VIEW_H / world.height) * mh
      );

      // Boss dot
      if (enemies) {
        for (let i = 0; i < enemies.length; i++) {
          const e = enemies[i];
          if (!e.alive) continue;
          ctx.fillStyle = e.isBoss ? '#ff3a3a' : 'rgba(255, 150, 80, 0.75)';
          const s = e.isBoss ? 5 : 2;
          ctx.fillRect(mx + (e.x / world.width) * mw - s * 0.5, my + (e.y / world.height) * mh - s * 0.5, s, s);
        }
      }
      // Player dot
      if (player && player.alive) {
        ctx.fillStyle = '#5effd8';
        ctx.fillRect(mx + (player.x / world.width) * mw - 2, my + (player.y / world.height) * mh - 2, 4, 4);
      }
      ctx.restore();
    }

    this.lastRenderMs = performance.now() - t0;
  }

  _drawPlayer(ctx, p, x, y, tick) {
    const f = p.facing;
    const walkBob = Math.abs(p.vx) > 0.25 && p.onGround ? ((tick >> 2) & 1) : 0;
    const flash = p.hurtFlash > 0 && (tick & 1);

    // Cloak & wizard tunic
    ctx.fillStyle = flash ? '#ffffff' : '#53358a';
    ctx.fillRect(x - 3, y - 9 - walkBob, 6, 7);
    ctx.fillStyle = flash ? '#ffffff' : '#3a2264';
    ctx.fillRect(x - 4, y - 4 - walkBob, 8, 3);
    // Boots
    ctx.fillStyle = '#2a2236';
    ctx.fillRect(x - 3 + walkBob, y - 2, 2, 2);
    ctx.fillRect(x + 1 - walkBob, y - 2, 2, 2);
    // Head / face
    ctx.fillStyle = flash ? '#ffffff' : '#f4d4b0';
    ctx.fillRect(x - 2, y - 12 - walkBob, 4, 3);
    // Glowing eye
    ctx.fillStyle = '#7cf6ff';
    ctx.fillRect(f > 0 ? x + 1 : x - 2, y - 11 - walkBob, 1, 1);
    // Pointed alchemy wizard hat!
    ctx.fillStyle = flash ? '#ffffff' : '#6f42b8';
    ctx.fillRect(x - 4, y - 13 - walkBob, 8, 1);
    ctx.fillRect(x - 3, y - 15 - walkBob, 6, 2);
    ctx.fillRect(x - 2 - (f > 0 ? 1 : 0), y - 17 - walkBob, 4, 2);
    ctx.fillStyle = '#f2c44e';
    ctx.fillRect(x - 3, y - 13 - walkBob, 6, 1);

    // Stain overlays on player sprite!
    this._drawStainOverlay(ctx, p, x, y, tick);

    // Aimed Wand held in hand
    const handX = x;
    const handY = y - 7 - walkBob;
    const wx = handX + Math.cos(p.aimAngle) * 7;
    const wy = handY + Math.sin(p.aimAngle) * 7;
    ctx.strokeStyle = '#d4a65a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(wx, wy);
    ctx.stroke();
    // Glowing wand tip
    ctx.fillStyle = p.activeWand === 0 ? '#ff9644' : p.activeWand === 1 ? '#ff5599' : '#64f0ff';
    ctx.fillRect(Math.round(wx) - 1, Math.round(wy) - 1, 2, 2);
  }

  _drawEnemy(ctx, e, x, y, tick) {
    const col = e.def.colors;
    const flash = e.hurtFlash > 0 && (tick & 1);
    const bob = ((tick >> 3) + (e.homeX & 3)) & 1;

    if (e.isBoss) {
      // Towering Runic Alchemical Colossus Boss (24x30)
      const hover = Math.round(Math.sin(tick * 0.08) * 2);
      const by = y + hover;
      // Floating runic aura ring
      ctx.strokeStyle = e.stains.burning > 5 ? '#ff7722' : '#c084ff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, by - 16, 16 + Math.sin(tick * 0.1) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      // Main armored torso
      ctx.fillStyle = flash ? '#ffffff' : col.body;
      ctx.fillRect(x - 10, by - 24, 20, 18);
      ctx.fillStyle = flash ? '#ffffff' : col.hood;
      ctx.fillRect(x - 12, by - 22, 4, 10);
      ctx.fillRect(x + 8, by - 22, 4, 10);
      // Golden rune chest core
      ctx.fillStyle = col.accent;
      ctx.fillRect(x - 4, by - 19, 8, 8);
      ctx.fillStyle = col.eye;
      ctx.fillRect(x - 2, by - 17, 4, 4);
      // Crowned head & glowing eyes
      ctx.fillStyle = flash ? '#ffffff' : col.hood;
      ctx.fillRect(x - 7, by - 31, 14, 7);
      ctx.fillStyle = col.accent;
      ctx.fillRect(x - 7, by - 33, 3, 2);
      ctx.fillRect(x - 1, by - 34, 3, 3);
      ctx.fillRect(x + 4, by - 33, 3, 2);
      ctx.fillStyle = '#fff088';
      ctx.fillRect(x - 4, by - 28, 3, 2);
      ctx.fillRect(x + 1, by - 28, 3, 2);
      // Floating lower stone segments
      ctx.fillStyle = col.body;
      ctx.fillRect(x - 7, by - 5, 5, 5);
      ctx.fillRect(x + 2, by - 5, 5, 5);
    } else if (e.type === 'EMBER_BAT') {
      const wing = ((tick >> 2) & 1) ? -2 : 2;
      ctx.fillStyle = flash ? '#ffffff' : col.body;
      ctx.fillRect(x - 3, y - 6, 6, 5);
      ctx.fillStyle = flash ? '#ffffff' : col.hood;
      ctx.fillRect(x - 7, y - 6 + wing, 4, 3);
      ctx.fillRect(x + 3, y - 6 + wing, 4, 3);
      ctx.fillStyle = col.eye;
      ctx.fillRect(x - 2, y - 5, 1, 1);
      ctx.fillRect(x + 1, y - 5, 1, 1);
    } else if (e.type === 'OIL_SLIME') {
      const sq = bob ? 1 : 0;
      ctx.fillStyle = flash ? '#ffffff' : col.body;
      ctx.fillRect(x - 5 - sq, y - 7 + sq, 10 + sq * 2, 7 - sq);
      ctx.fillStyle = col.hood;
      ctx.fillRect(x - 4, y - 8 + sq, 8, 2);
      ctx.fillStyle = col.eye;
      ctx.fillRect(x - 2, y - 5 + sq, 2, 2);
      ctx.fillRect(x + 1, y - 5 + sq, 2, 2);
    } else if (e.type === 'ACID_CRAWLER') {
      ctx.fillStyle = flash ? '#ffffff' : col.body;
      ctx.fillRect(x - 5, y - 7, 10, 5);
      ctx.fillStyle = col.hood;
      ctx.fillRect(x - 3, y - 9, 6, 3);
      // Spider legs
      ctx.fillStyle = col.accent;
      ctx.fillRect(x - 6, y - 3 - bob, 2, 3);
      ctx.fillRect(x - 2, y - 2 + bob, 2, 2);
      ctx.fillRect(x + 1, y - 2 - bob, 2, 2);
      ctx.fillRect(x + 4, y - 3 + bob, 2, 3);
      ctx.fillStyle = col.eye;
      ctx.fillRect(x - 2, y - 6, 1, 1);
      ctx.fillRect(x + 1, y - 6, 1, 1);
    } else if (e.type === 'TOXIC_SPORE') {
      ctx.fillStyle = flash ? '#ffffff' : col.hood;
      ctx.fillRect(x - 5, y - 11, 10, 5);
      ctx.fillRect(x - 4, y - 12, 8, 2);
      ctx.fillStyle = col.body;
      ctx.fillRect(x - 2, y - 6, 4, 6);
      ctx.fillStyle = col.eye;
      ctx.fillRect(x - 3, y - 9, 2, 2);
      ctx.fillRect(x + 2, y - 10, 2, 2);
    } else if (e.type === 'IRON_GOLEM') {
      ctx.fillStyle = flash ? '#ffffff' : col.body;
      ctx.fillRect(x - 6, y - 14, 12, 10);
      ctx.fillStyle = col.hood;
      ctx.fillRect(x - 4, y - 17, 8, 4);
      ctx.fillStyle = col.accent;
      ctx.fillRect(x - 5, y - 4, 4, 4);
      ctx.fillRect(x + 1, y - 4, 4, 4);
      ctx.fillStyle = col.eye;
      ctx.fillRect(e.facing > 0 ? x : x - 3, y - 15, 3, 2);
    } else {
      // CAVE_IMP & PYRO_ACOLYTE humanoid casters
      ctx.fillStyle = flash ? '#ffffff' : col.body;
      ctx.fillRect(x - 3, y - e.h + 4, 6, e.h - 6);
      ctx.fillStyle = flash ? '#ffffff' : col.hood;
      ctx.fillRect(x - 4, y - e.h, 8, 5);
      ctx.fillStyle = col.accent;
      ctx.fillRect(x - 2, y - 2, 2, 2);
      ctx.fillRect(x + 1, y - 2, 2, 2);
      ctx.fillStyle = col.eye;
      ctx.fillRect(e.facing > 0 ? x + 1 : x - 2, y - e.h + 2, 2, 1);
    }

    // Shared Stain Visual Feedback on Enemies & Boss!
    this._drawStainOverlay(ctx, e, x, y, tick);

    // Compact HP bar above damaged non-boss enemies
    if (!e.isBoss && e.hp < e.maxHp) {
      const bw = Math.max(10, e.w + 2);
      const bx = x - (bw >> 1);
      const by = y - e.h - 5;
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 4);
      ctx.fillStyle = '#ff4a4a';
      ctx.fillRect(bx, by, Math.max(1, Math.round((e.hp / e.maxHp) * bw)), 2);
    }
  }

  _drawStainOverlay(ctx, a, x, y, tick) {
    const st = a.stains;
    if (st.oiled > 12) {
      ctx.fillStyle = 'rgba(42, 30, 22, 0.72)';
      ctx.fillRect(x - (a.w >> 1), y - a.h + 2, a.w, 3);
    }
    if (st.wet > 15) {
      ctx.fillStyle = '#62c4ff';
      ctx.fillRect(x - (a.w >> 1) + ((tick >> 2) % Math.max(2, a.w)), y - a.h + 1, 1, 2);
    }
    if (st.poisoned > 12) {
      ctx.fillStyle = '#d45eff';
      ctx.fillRect(x - 2 + ((tick >> 2) & 3), y - a.h - 2, 2, 2);
    }
    if (st.burning > 5) {
      const f1 = (tick & 3);
      ctx.fillStyle = '#ff6a18';
      ctx.fillRect(x - (a.w >> 1), y - a.h - 2 - (f1 & 1), a.w, 3);
      ctx.fillStyle = '#ffee66';
      ctx.fillRect(x - 2 + (f1 & 1), y - a.h - 4, 3, 3);
    }
  }

  screenToWorld(clientX, clientY) {
    if (!this.viewportRect) return { x: 0, y: 0 };
    const rect = this.canvas.getBoundingClientRect();
    const dpr = this.canvas.width / Math.max(1, rect.width);
    const cx = (clientX - rect.left) * dpr;
    const cy = (clientY - rect.top) * dpr;
    const v = this.viewportRect;
    return {
      x: v.camX + (cx - v.ox) / v.scale,
      y: v.camY + (cy - v.oy) / v.scale,
    };
  }
}
