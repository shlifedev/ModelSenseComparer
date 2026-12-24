// Main entry point: bootstraps city, physics, procedural renderer, camera, audio,
// Time Attack courses, autonomous ?demo=1 bot, F3 telemetry, and ?verify=1 suite.

import { CITY_CFG, STATES } from './config.js';
import { City } from './city.js';
import { PlayerPhysics } from './physics.js';
import { ChaseCamera } from './camera.js';
import { WorldRenderer } from './renderer.js';
import { ProceduralAudio } from './audio.js';
import { TimeAttackManager } from './courses.js';
import { InputManager } from './input.js';
import { DemoBot } from './demoBot.js';
import { GameUI } from './ui.js';
import { runVerificationSuite } from './verify.js';

const DISTRICT_SPAWNS = {
  financial: { x: 25, z: 35, minY: 64, yaw: 0 },
  redev: { x: 640, z: -120, minY: 48, yaw: -0.6 },
  harbor: { x: 60, z: 640, minY: 22, yaw: Math.PI },
  midtown: { x: -640, z: -40, minY: 48, yaw: 1.2 },
};

function findSpawnRoof(city, hint) {
  const cands = city.queryXZ(hint.x - 140, hint.x + 140, hint.z - 140, hint.z + 140);
  let best = null;
  let bestDist = Infinity;
  for (const b of cands) {
    if (b.w < 12 || b.d < 12 || b.maxY < hint.minY) continue;
    // Must be the TRUE top sky-facing roof (no setback crown or mechanical box above its center!)
    if (city.getSupportHeightAt(b.cx, b.cz) > b.maxY + 0.2) continue;
    if (city.getBuildingPenetration(b.cx, b.maxY + 2.5, b.cz, -3.5).depth > 0) continue;
    const d = Math.hypot(b.cx - hint.x, b.cz - hint.z);
    if (d < bestDist) {
      bestDist = d;
      best = b;
    }
  }
  if (best) {
    // Orient toward the most open skyscraper canyon direction from this rooftop!
    let bestYaw = hint.yaw;
    let bestOpenDist = -1;
    const dirs = [hint.yaw, 0, Math.PI * 0.5, -Math.PI * 0.5, Math.PI];
    for (const yw of dirs) {
      const hit = city.raycast(best.cx, best.maxY + 4, best.cz, -Math.sin(yw), 0, -Math.cos(yw), 180, best.id, 1);
      const clearD = hit ? hit.dist : 180;
      if (clearD > bestOpenDist) {
        bestOpenDist = clearD;
        bestYaw = yw;
      }
    }
    return { x: best.cx, y: best.maxY + 1.1, z: best.cz, yaw: bestYaw };
  }
  const topY = city.getSupportHeightAt(hint.x, hint.z);
  return { x: hint.x, y: Math.max(hint.minY, topY + 2.0), z: hint.z, yaw: hint.yaw };
}

class GrappleCityGame {
  constructor() {
    const params = new URLSearchParams(window.location.search);
    this.isDemo = params.get('demo') === '1';
    this.isVerify = params.get('verify') === '1';
    this.startWithF3 = params.get('debug') === '1';
    const seedParam = parseInt(params.get('seed') || '', 10);
    this.seed = Number.isFinite(seedParam) ? seedParam : CITY_CFG.DEFAULT_SEED;

    this.stageEl = document.getElementById('stage');
    this.uiRoot = document.getElementById('ui-root');

    this.audio = new ProceduralAudio();
    this._initWorld(this.seed);

    this.ui = new GameUI(this.uiRoot, {
      onStartPlay: () => {
        this.audio.unlock();
        this.input.requestPointerLock();
        // Give an instant exhilarating forward rooftop leap along the open canyon!
        if (this.player.state === STATES.GROUND || this.player.speed < 2) {
          const yw = this.player.facingYaw;
          this.chaseCam.yaw = yw;
          this.chaseCam.pitch = -0.10;
          this.player.vy = 11.5;
          this.player.vx = -Math.sin(yw) * 17.0;
          this.player.vz = -Math.cos(yw) * 17.0;
          this.player.grounded = false;
          this.player.state = STATES.AIR;
        }
      },
      onSelectDistrict: (dist) => {
        this.audio.unlock();
        this.isDemo = false;
        this.ui.setDemoModeUI(false);
        this.courses.startFreeRoam();
        this._spawnInDistrict(dist);
        this.input.requestPointerLock();
      },
      onSelectCourse: (courseId) => {
        this.audio.unlock();
        this.isDemo = false;
        this.ui.setDemoModeUI(false);
        this.courses.startCourse(courseId, this.player, this.chaseCam);
        this.input.requestPointerLock();
      },
      onRestart: () => {
        this._handleRestart();
      },
      onChangeSeed: (newSeed) => {
        this._rebuildCity(newSeed);
      },
      onToggleMute: () => {
        const muted = this.audio.toggleMute();
        this.ui.setMuteLabel(muted);
      },
      onMenuOpened: () => {
        this.input.exitPointerLock();
        this.ui.populateCourses(
          this.courses.courses,
          (id) => this.courses.getBestTime(id),
          this.city.seed
        );
      },
      onMenuClosed: () => {
        if (!this.isDemo && !this.isVerify && this.ui.startDismissed) {
          this.input.requestPointerLock();
        }
      },
    });

    this.input = new InputManager(this.renderer.renderer.domElement, {
      onUserGesture: () => this.audio.unlock(),
      onToggleTelemetry: () => this.ui.toggleTelemetry(),
      onToggleMenu: () => {
        if (!this.isVerify) {
          this.ui.dismissStart();
          this.ui.setMenuOpen(!this.ui.menuOpen);
        }
      },
      onRestart: () => this._handleRestart(),
      onToggleMute: () => {
        const muted = this.audio.toggleMute();
        this.ui.setMuteLabel(muted);
      },
      onToggleHelp: () => this.ui.toggleHelp(),
      shouldRequestPointerLock: () => !this.ui.menuOpen && this.ui.startDismissed && !this.isDemo && !this.isVerify,
    });

    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.chaseCam.resize(w, h);
      this.renderer.resize(w, h);
    });

    if (this.startWithF3) {
      this.ui.toggleTelemetry();
    }

    // Expose safe read-only handle for diagnostics
    window.__game = this;

    // Route special judging modes
    if (this.isVerify) {
      this.ui.dismissStart();
      // Render one crisp backdrop frame behind the verification report
      this.chaseCam.update(1 / 60, this.player, true);
      this.renderer.update(1 / 60, this.player, this.chaseCam);
      this.renderer.render(this.chaseCam.camera);
      runVerificationSuite(this.city, this.uiRoot);
    } else if (this.isDemo) {
      this.ui.setDemoModeUI(true);
      this.demoBot.initPlayer(this.player, this.chaseCam);
    }

    this.lastTime = performance.now();
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  _initWorld(seed) {
    this.city = new City(seed);
    this.player = new PlayerPhysics(this.city);
    this.chaseCam = new ChaseCamera(this.city, window.innerWidth / Math.max(1, window.innerHeight));

    // Clean out previous canvas if rebuilding seed
    this.stageEl.innerHTML = '';
    this.renderer = new WorldRenderer(this.stageEl, this.city);
    this.courses = new TimeAttackManager(this.city);
    this.demoBot = new DemoBot(this.city);

    this._spawnInDistrict('financial');
  }

  _rebuildCity(newSeed) {
    this.seed = newSeed >>> 0;
    this._initWorld(this.seed);
    this.ui.populateCourses(
      this.courses.courses,
      (id) => this.courses.getBestTime(id),
      this.city.seed
    );
  }

  _spawnInDistrict(distKey) {
    const hint = DISTRICT_SPAWNS[distKey] || DISTRICT_SPAWNS.financial;
    const sp = findSpawnRoof(this.city, hint);
    this.player.reset(sp.x, sp.y, sp.z, sp.yaw);
    this.chaseCam.reset(sp.yaw, -0.14);
  }

  _handleRestart() {
    if (this.isDemo) {
      this.demoBot.initPlayer(this.player, this.chaseCam);
      return;
    }
    if (this.courses.active) {
      this.courses.restartCourse(this.player, this.chaseCam);
    } else {
      this._spawnInDistrict('financial');
    }
  }

  _loop(now) {
    requestAnimationFrame(this._loop);
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    // During menu or start screen (non-demo), gently orbit the skyline around the player
    if (this.isVerify) {
      this.renderer.update(dt, this.player, this.chaseCam);
      this.renderer.render(this.chaseCam.camera);
      return;
    }

    if (this.ui.menuOpen || (!this.ui.startDismissed && !this.isDemo)) {
      this.chaseCam.yaw += dt * 0.16;
      this.chaseCam.update(dt, this.player, false);
      this.renderer.update(dt, this.player, this.chaseCam, this.courses.getState(), null);
      this.renderer.render(this.chaseCam.camera);
      this.ui.update(dt, this.player, this.courses.getState(), null);
      return;
    }

    // Gather input from either autonomous ?demo=1 bot or live Keyboard+Mouse+Gamepad
    let physicsInput;
    if (this.isDemo) {
      physicsInput = this.demoBot.computeInput(dt, this.player, this.chaseCam);
    } else {
      const raw = this.input.poll(dt, this.player.ropeActive);
      this.chaseCam.applyLookDelta(raw.lookX, raw.lookY);
      const aim = this.chaseCam.getAimDirection();
      physicsInput = {
        moveX: raw.moveX,
        moveZ: raw.moveZ,
        aimX: aim.x,
        aimY: aim.y,
        aimZ: aim.z,
        camYaw: this.chaseCam.yaw,
        grapple: raw.grapple,
        reel: raw.reel,
        jump: raw.jump,
        dash: raw.dash,
        dive: raw.dive,
      };
    }

    // Step exact physics engine
    this.player.step(dt, physicsInput);

    // Drain physics events to procedural audio & visual FX
    for (let i = 0; i < this.player.events.length; i++) {
      const ev = this.player.events[i];
      this.audio.handleEvent(ev);
      if (ev.type === 'airDash') {
        this.renderer.triggerDashEffect(this.player);
      }
    }
    this.player.events.length = 0;

    // Update Time Attack course & Best-Time Ghost
    const ghostSample = this.courses.update(dt, this.player, this.audio);

    // Update speed-reactive anti-clipping camera
    this.chaseCam.update(dt, this.player, this.isDemo);

    // Update 3D world, procedural character IK, rope, traffic & ghost
    const courseState = this.courses.getState();
    this.renderer.update(dt, this.player, this.chaseCam, courseState, ghostSample);
    if (this.renderer.character.footstepTriggered) {
      this.audio.playFootstep(this.player.state === STATES.WALL_RUN);
    }

    // Real-time procedural wind & rope audio synthesis
    this.audio.update(this.player, this.chaseCam.roll);

    // Render frame & minimal HUD / F3 telemetry graphs
    this.renderer.render(this.chaseCam.camera);
    this.ui.update(dt, this.player, courseState, this.isDemo ? window.__demo : null);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new GrappleCityGame();
});
