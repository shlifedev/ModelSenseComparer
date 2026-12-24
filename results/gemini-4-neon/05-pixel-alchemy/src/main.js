// Main Application Entrypoint & Game Loop
// Routes URL query parameters cleanly:
//   default    -> Full 2048x1024 Pixel Alchemy Action Roguelite Dungeon
//   ?sandbox=1 -> Interactive Pixel Alchemy Playground
//   ?demo=1    -> 5 Chain-Reaction Showcases followed by Autonomous Dungeon Bot
//   ?verify=1  -> Automated Verification Suite + HTML Report Table + window.__verify

import { MAT } from './materials.js';
import { PixelWorld, WORLD_W, WORLD_H } from './world.js';
import { RigidBodyManager } from './rigidbody.js';
import { ProjectileManager } from './spells.js';
import { generateDungeon } from './dungeon.js';
import { Player, Enemy, ENEMY_DEFS, stepActorPhysicsAndAlchemy, stepEnemies } from './entities.js';
import { LightingEngine } from './lighting.js';
import { SoundEngine } from './audio.js';
import { Renderer, VIEW_W, VIEW_H } from './renderer.js';
import { UIManager } from './ui.js';
import { setupSandboxPreset, DemoController, runVerifySuite } from './modes.js';

class PixelAlchemyGame {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.world = new PixelWorld(WORLD_W, WORLD_H);
    this.rigidBodies = new RigidBodyManager(this.world);
    this.audio = new SoundEngine();
    this.projectiles = new ProjectileManager(this.world, this.rigidBodies, this.audio);
    this.lighting = new LightingEngine(VIEW_W, VIEW_H);
    this.renderer = new Renderer(this.canvas);

    this.player = new Player(140, 185);
    this.enemies = [];
    this.pickups = [];
    this.camX = 0;
    this.camY = 0;
    this.shake = 0;
    this.paused = false;

    // Input state
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, worldX: 0, worldY: 0, left: false, right: false, prevWX: 0, prevWY: 0 };

    // Sandbox tool state
    this.sandbox = {
      tool: 'brush',
      material: MAT.SAND,
      brushRadius: 7,
      enemyCycle: 0,
    };

    // FPS tracking
    this.fps = 60;
    this._fpsFrames = 0;
    this._fpsTime = performance.now();

    // Wire world side-effect callbacks
    this.world.onTerrainRemoved = (x0, y0, x1, y1) => {
      this.rigidBodies.checkDetachment(x0, y0, x1, y1);
    };
    this.world.onExplosion = (cx, cy, r, power) => {
      this._handleWorldExplosion(cx, cy, r, power);
    };
    this.world.onSound = (name, x, y) => {
      this.audio.play(name, x, y);
    };

    // UI callbacks
    this.ui = new UIManager({
      getPlayer: () => this.player,
      getSandboxState: () => this.sandbox,
      onSelectWand: (idx) => {
        if (idx >= 0 && idx < this.player.wands.length) {
          this.player.activeWand = idx;
          this.audio.play('click');
        }
      },
      onToggleMute: () => this.audio.toggleMute(),
      onClickSound: () => this.audio.play('click'),
      onWandEditorToggled: (open) => {
        this.paused = open && this.mode === 'dungeon';
      },
      onApplyWandPreset: (presetIdx) => this._applyWandOrderPreset(presetIdx),
      onSandboxPreset: (id) => {
        const cam = setupSandboxPreset(id, this.world, this.rigidBodies, this.enemies, this.projectiles);
        this.camX = cam.camX;
        this.camY = cam.camY;
        this.audio.play('click');
      },
      onRestart: () => {
        this.ui._victoryShown = false;
        this.startDungeonRun(Date.now() & 0xffffff);
      },
      onDemoNext: () => { if (this.demo) this.demo.nextStage(); },
      onDemoPause: () => {
        if (!this.demo) return;
        const p = this.demo.togglePause();
        const btn = document.getElementById('btnDemoPause');
        if (btn) btn.textContent = p ? '▶ 재개' : '⏸ 일시정지';
      },
      onDemoTakeControl: () => {
        this.mode = 'dungeon';
        this.demo = null;
        this.ui.configureMode('dungeon');
        this.ui.showToast('직접 조종 모드로 전환했습니다! (WASD 이동·부양 · 마우스 발사 · Tab 마법봉)', 3200);
      },
    });

    // Determine initial mode from query string
    const params = new URLSearchParams(window.location.search);
    if (params.get('verify') === '1') this.mode = 'verify';
    else if (params.get('sandbox') === '1') this.mode = 'sandbox';
    else if (params.get('demo') === '1') this.mode = 'demo';
    else this.mode = 'dungeon';

    this.demo = null;
    this._bindInputs();
    this._initMode();
  }

  _initMode() {
    this.ui.configureMode(this.mode);

    if (this.mode === 'verify') {
      runVerifySuite(this.world, this.rigidBodies, this.ui);
      return;
    }

    if (this.mode === 'sandbox') {
      const cam = setupSandboxPreset('eco', this.world, this.rigidBodies, this.enemies, this.projectiles);
      this.camX = cam.camX;
      this.camY = cam.camY;
      this.player.alive = false;
    } else if (this.mode === 'demo') {
      this.demo = new DemoController(this);
      this.demo.start();
    } else {
      this.startDungeonRun(20261224);
      this.ui.showToast('WASD 이동/부양 · 마우스 클릭 마법 발사 · Tab 마법봉 조립 · 1~3 봉 교체', 4200);
    }

    this._lastTime = performance.now();
    this._accum = 0;
    requestAnimationFrame((t) => this._loop(t));
  }

  startDungeonRun(seed = 20261224) {
    const info = generateDungeon(this.world, this.rigidBodies, seed);
    this.projectiles.clear();
    this.player = new Player(info.spawn.x, info.spawn.y);
    this.pickups = info.pickups;
    this.enemies = info.enemySpawns.map((sp) => new Enemy(ENEMY_DEFS[sp.type], sp.x, sp.y));
    this.camX = Math.max(0, Math.min(this.world.width - VIEW_W, this.player.x - VIEW_W * 0.5));
    this.camY = Math.max(0, Math.min(this.world.height - VIEW_H, this.player.y - VIEW_H * 0.5));
    this.paused = false;
    if (this.ui.el.endOverlay) this.ui.el.endOverlay.style.display = 'none';
    this.ui._lastHotbarSig = '';
  }

  _applyWandOrderPreset(presetIdx) {
    const wand = this.player.wand;
    if (!wand) return;
    if (presetIdx === 0) {
      wand.slots = ['SPARK_TRIGGER', 'MOD_SPLIT', 'MOD_OIL_TRAIL', 'FIREBOLT', null, null].slice(0, wand.capacity);
      this.ui.showToast('조합 A: 명중 지점에서 3갈래 기름 화염구 폭발!');
    } else if (presetIdx === 1) {
      wand.slots = ['MOD_SPLIT', 'SPARK_TRIGGER', 'MOD_OIL_TRAIL', 'FIREBOLT', null, null].slice(0, wand.capacity);
      this.ui.showToast('조합 B: 3갈래 트리거가 각 명중점에서 기름 화염구 발동!');
    } else {
      wand.slots = ['MOD_BOUNCE', 'MOD_HOMING', 'MOD_GUNPOWDER_TRAIL', 'TIMER_BOLT', 'DOUBLE_CAST', 'LIGHTNING_ARC', 'FIREBOLT'].slice(0, wand.capacity);
      this.ui.showToast('조합 C: 유도·도탄 화약 시한 → 번개 + 화염구 이중 폭발!');
    }
    wand.deckIndex = 0;
    this.ui._lastHotbarSig = '';
    this.ui.renderWandEditor();
  }

  _handleWorldExplosion(cx, cy, r, power) {
    const distToCam = Math.hypot(cx - (this.camX + VIEW_W * 0.5), cy - (this.camY + VIEW_H * 0.5));
    if (distToCam < 320) {
      this.shake = Math.min(7, this.shake + Math.max(1.5, r * 0.16));
    }
    this.projectiles.addFlash(cx, cy, 255, 168, 56, 2.3, 12);
    this.rigidBodies.damageInRadius(cx, cy, r + 4, power, true, 3.6);

    // Blast damage & knockback on nearby actors
    const blastActor = (a) => {
      if (!a || !a.alive) return;
      const dx = a.x - cx;
      const dy = (a.y - a.h * 0.5) - cy;
      const d = Math.hypot(dx, dy);
      if (d > r + 14) return;
      const falloff = 1 - d / (r + 14);
      const dmg = (a.isPlayer ? 18 : 34) * falloff * power;
      const nx = d > 0.1 ? dx / d : 0;
      const ny = d > 0.1 ? dy / d : -1;
      a.takeDamage(dmg, 'explosion', nx * 3.5 * falloff, ny * 3.0 * falloff - 1.2);
      a.ignite(50 * falloff);
    };
    if (this.mode !== 'sandbox') blastActor(this.player);
    for (let i = 0; i < this.enemies.length; i++) blastActor(this.enemies[i]);
  }

  _bindInputs() {
    window.addEventListener('keydown', (e) => {
      this.audio.unlock();
      const k = e.key.toLowerCase();
      if (k === 'tab' || k === 'e') {
        if (this.mode === 'dungeon' || this.mode === 'sandbox') {
          e.preventDefault();
          this.ui.toggleWandEditor();
        }
        return;
      }
      if (k === 'escape' && this.ui.wandEditorOpen) {
        this.ui.toggleWandEditor(false);
        return;
      }
      if (k === 'm') {
        this.audio.toggleMute();
        return;
      }
      if (k === 'f3') {
        e.preventDefault();
        this.renderer.showChunks = !this.renderer.showChunks;
        this.ui.showToast(this.renderer.showChunks ? '활성 청크 오버레이 ON' : '활성 청크 오버레이 OFF', 1500);
        return;
      }
      if (k === '1' || k === '2' || k === '3') {
        this.player.activeWand = Number(k) - 1;
        this.audio.play('click');
        if (this.ui.wandEditorOpen) this.ui.renderWandEditor();
      }
      if (k === ' ' || k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright') {
        if (this.mode !== 'verify') e.preventDefault();
      }
      this.keys.add(k);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener('pointerdown', (e) => {
      this.audio.unlock();
      const wpt = this.renderer.screenToWorld(e.clientX, e.clientY);
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      this.mouse.worldX = wpt.x;
      this.mouse.worldY = wpt.y;
      this.mouse.prevWX = wpt.x;
      this.mouse.prevWY = wpt.y;
      if (e.button === 0) this.mouse.left = true;
      if (e.button === 2) this.mouse.right = true;

      if (this.mode === 'sandbox' && e.button === 0) {
        this._handleSandboxClick(wpt.x, wpt.y);
      }
    });

    window.addEventListener('pointermove', (e) => {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      const wpt = this.renderer.screenToWorld(e.clientX, e.clientY);
      this.mouse.worldX = wpt.x;
      this.mouse.worldY = wpt.y;
    });

    window.addEventListener('pointerup', (e) => {
      if (e.button === 0) this.mouse.left = false;
      if (e.button === 2) this.mouse.right = false;
    });

    this.canvas.addEventListener('wheel', (e) => {
      if (this.mode === 'sandbox') {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 2 : -2;
        this.sandbox.brushRadius = Math.max(1, Math.min(36, this.sandbox.brushRadius + delta));
        this.ui.syncSandboxBrushUI(this.sandbox.brushRadius);
      } else if (this.mode === 'dungeon') {
        const dir = e.deltaY > 0 ? 1 : -1;
        this.player.activeWand = (this.player.activeWand + dir + this.player.wands.length) % this.player.wands.length;
      }
    }, { passive: false });
  }

  _handleSandboxClick(wx, wy) {
    const sb = this.sandbox;
    if (sb.tool === 'rigid') {
      const m = (sb.material === MAT.WOOD || sb.material === MAT.STONE || sb.material === MAT.ICE || sb.material === MAT.METAL)
        ? sb.material : MAT.WOOD;
      const shapes = ['boulder', 'hollowCrate', 'plank', 'L'];
      const shape = shapes[Math.floor(Math.random() * shapes.length)];
      this.rigidBodies.spawnPreset(shape, m, wx, wy, Math.max(10, Math.min(22, sb.brushRadius * 2)));
      this.audio.play('click');
    } else if (sb.tool === 'explode') {
      this.world.explode(Math.round(wx), Math.round(wy), Math.max(12, sb.brushRadius * 2.5), 1.15);
    } else if (sb.tool === 'enemy') {
      const types = ['CAVE_IMP', 'OIL_SLIME', 'IRON_GOLEM', 'ACID_CRAWLER', 'EMBER_BAT', 'TOXIC_SPORE', 'PYRO_ACOLYTE'];
      const t = types[sb.enemyCycle++ % types.length];
      this.enemies.push(new Enemy(ENEMY_DEFS[t], wx, wy));
      this.audio.play('pickup');
    } else if (sb.tool === 'wand') {
      const originX = this.camX + 40;
      const originY = this.camY + VIEW_H * 0.5;
      const ang = Math.atan2(wy - originY, wx - originX);
      this.player.wand.mana = this.player.wand.maxMana;
      this.player.wand.cooldown = 0;
      this.projectiles.fireWand(this.player.wand, originX, originY, ang, 'player');
    }
  }

  _stepTick() {
    if (this.paused) return;

    // 1. Recharge wands
    for (let i = 0; i < this.player.wands.length; i++) {
      const w = this.player.wands[i];
      if (w.cooldown > 0) w.cooldown--;
      w.mana = Math.min(w.maxMana, w.mana + w.manaRegen / 60);
    }

    // 2. Mode-specific input & controls
    if (this.mode === 'sandbox') {
      // WASD pans camera smoothly across the 2048x1024 sandbox!
      const panSpd = 4.5;
      if (this.keys.has('a') || this.keys.has('arrowleft')) this.camX -= panSpd;
      if (this.keys.has('d') || this.keys.has('arrowright')) this.camX += panSpd;
      if (this.keys.has('w') || this.keys.has('arrowup')) this.camY -= panSpd;
      if (this.keys.has('s') || this.keys.has('arrowdown')) this.camY += panSpd;
      this.camX = Math.max(0, Math.min(this.world.width - VIEW_W, this.camX));
      this.camY = Math.max(0, Math.min(this.world.height - VIEW_H, this.camY));

      if (this.mouse.left && this.sandbox.tool === 'brush') {
        this.world.paintLine(
          this.mouse.prevWX, this.mouse.prevWY,
          this.mouse.worldX, this.mouse.worldY,
          this.sandbox.brushRadius,
          this.sandbox.material,
          { triggerDetach: this.sandbox.material === MAT.EMPTY }
        );
      } else if (this.mouse.right) {
        this.world.paintLine(
          this.mouse.prevWX, this.mouse.prevWY,
          this.mouse.worldX, this.mouse.worldY,
          this.sandbox.brushRadius,
          MAT.EMPTY,
          { triggerDetach: true }
        );
      }
      this.mouse.prevWX = this.mouse.worldX;
      this.mouse.prevWY = this.mouse.worldY;
    } else if (this.mode === 'demo' && this.demo) {
      const botInput = this.demo.step();
      if (this.demo.paused) return;
      if (botInput && this.player.alive) {
        this.player.aimAngle = botInput.aimAngle;
        stepActorPhysicsAndAlchemy(this.player, this.world, this.rigidBodies, this.projectiles, this.audio, {
          moveX: botInput.moveX,
          moveY: botInput.moveY,
          levitate: botInput.levitate,
        });
        if (botInput.fire) {
          this.projectiles.fireWand(
            this.player.wand,
            this.player.x + Math.cos(botInput.aimAngle) * 7,
            this.player.y - 7 + Math.sin(botInput.aimAngle) * 7,
            botInput.aimAngle,
            'player'
          );
        }
        this._checkPickups();
      }
    } else if (this.mode === 'dungeon' && this.player.alive) {
      let moveX = 0;
      let moveY = 0;
      if (this.keys.has('a') || this.keys.has('arrowleft')) moveX -= 1;
      if (this.keys.has('d') || this.keys.has('arrowright')) moveX += 1;
      if (this.keys.has('s') || this.keys.has('arrowdown')) moveY += 1;
      const levitate = this.keys.has('w') || this.keys.has(' ') || this.keys.has('arrowup');

      const wpt = this.renderer.screenToWorld(this.mouse.x, this.mouse.y);
      this.player.aimAngle = Math.atan2(wpt.y - (this.player.y - 7), wpt.x - this.player.x);
      if (Math.abs(Math.cos(this.player.aimAngle)) > 0.15) {
        this.player.facing = Math.cos(this.player.aimAngle) >= 0 ? 1 : -1;
      }

      stepActorPhysicsAndAlchemy(this.player, this.world, this.rigidBodies, this.projectiles, this.audio, {
        moveX,
        moveY,
        levitate,
      });

      if (this.mouse.left) {
        this.projectiles.fireWand(
          this.player.wand,
          this.player.x + Math.cos(this.player.aimAngle) * 7,
          this.player.y - 7 + Math.sin(this.player.aimAngle) * 7,
          this.player.aimAngle,
          'player'
        );
      }
      this._checkPickups();
    }

    // 3. Step Core Simulations: CA World -> Pixel Rigid Bodies -> Projectiles -> Enemies!
    this.world.step();
    this.rigidBodies.step();
    this.projectiles.step(this.enemies, this.player);
    stepEnemies(this.enemies, this.player, this.world, this.rigidBodies, this.projectiles, this.audio);

    // 4. Smooth Camera Follow + Screen Shake decay
    if (this.player.alive && (this.mode === 'dungeon' || (this.mode === 'demo' && this.demo && this.demo.inBotPhase))) {
      const targetX = Math.max(0, Math.min(this.world.width - VIEW_W, this.player.x - VIEW_W * 0.5));
      const targetY = Math.max(0, Math.min(this.world.height - VIEW_H, this.player.y - VIEW_H * 0.52));
      this.camX += (targetX - this.camX) * 0.14;
      this.camY += (targetY - this.camY) * 0.14;
    }
    this.audio.setListener(this.camX + VIEW_W * 0.5, this.camY + VIEW_H * 0.5);
    this.shake *= 0.84;
    if (this.shake < 0.15) this.shake = 0;
  }

  _checkPickups() {
    const p = this.player;
    for (let i = 0; i < this.pickups.length; i++) {
      const pk = this.pickups[i];
      if (pk.taken) continue;
      if (Math.hypot(pk.x - p.x, pk.y - (p.y - 6)) < 15) {
        pk.taken = true;
        this.audio.play('pickup', pk.x, pk.y);
        if (pk.kind === 'heal') {
          p.hp = Math.min(p.maxHp, p.hp + pk.amount);
          this.ui.showToast(`💚 치유 수정 획득! HP +${pk.amount}`);
        } else if (pk.kind === 'spell') {
          p.spellInventory.push(pk.spellId);
          this.ui.showToast(`✨ 새 주문 획득! Tab을 눌러 마법봉에 장착해 보세요.`);
        }
      }
    }
  }

  _loop(now) {
    const dt = Math.min(50, Math.max(0, now - this._lastTime));
    this._lastTime = now;
    this._accum += dt;

    const STEP_MS = 1000 / 60;
    let steps = 0;
    while (this._accum >= STEP_MS && steps < 2) {
      this._stepTick();
      this._accum -= STEP_MS;
      steps++;
    }
    if (steps === 2 && this._accum > STEP_MS) this._accum = 0;

    // FPS counter
    this._fpsFrames++;
    if (now - this._fpsTime >= 500) {
      this.fps = Math.round((this._fpsFrames * 1000) / (now - this._fpsTime));
      this._fpsFrames = 0;
      this._fpsTime = now;
    }

    const shakeX = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 2 : 0;
    const shakeY = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 2 : 0;

    const ambientOverride =
      (this.mode === 'demo' && this.demo && !this.demo.inBotPhase)
        ? (this.demo.stageIndex === 3 ? [28, 32, 46] : [118, 126, 142])
        : null;

    this.renderer.render({
      world: this.world,
      rigidBodies: this.rigidBodies,
      player: this.player,
      enemies: this.enemies,
      projectiles: this.projectiles,
      pickups: this.pickups,
      lighting: this.lighting,
      camX: this.camX,
      camY: this.camY,
      shakeX,
      shakeY,
      mode: this.mode,
      ambientOverride,
      brushPreview: this.mode === 'sandbox' ? { x: this.mouse.worldX, y: this.mouse.worldY, radius: this.sandbox.brushRadius } : null,
      showMinimap: this.mode === 'dungeon' || (this.mode === 'demo' && this.demo && this.demo.inBotPhase),
    });

    this.ui.updateHUD({
      player: this.player,
      enemies: this.enemies,
      world: this.world,
      rigidBodies: this.rigidBodies,
      fps: this.fps,
      mode: this.mode,
    });

    requestAnimationFrame((t) => this._loop(t));
  }
}

// Expose game instance for diagnostics & start immediately on DOM ready
if (typeof window !== 'undefined') {
  const boot = () => {
    window.__game = new PixelAlchemyGame();
  };
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
}
