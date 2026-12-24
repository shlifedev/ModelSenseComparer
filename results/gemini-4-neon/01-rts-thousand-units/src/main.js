// Main Application Bootstrap: Fixed 20Hz Sim Loop + Render Interpolation + URL Mode Router.

import { Simulation } from './sim/sim.js';
import { FairAI } from './sim/ai.js';
import { ReplayRecorder, ReplayPlayer } from './sim/replay.js';
import { MAP_W, MAP_H, TICK_MS } from './sim/constants.js';
import { TILE_PX } from './sim/fixed.js';
import { createSpriteAtlas } from './render/atlas.js';
import { createTerrainTextures } from './render/terrain.js';
import { WebGLRenderer } from './render/webgl.js';
import { Canvas2DRenderer } from './render/canvas2d.js';
import { TacticalOverlay } from './render/overlay.js';
import { ProceduralAudio } from './audio/sfx.js';
import { InputController } from './ui/input.js';
import { AutoBattleCamera } from './ui/autocam.js';
import { HUDController } from './ui/hud.js';
import { runVerifyMode } from './modes/verify.js';

export class RTSApp {
  constructor() {
    this.gameCanvas = document.getElementById('game-canvas');
    this.overlayCanvas = document.getElementById('overlay-canvas');
    this.minimapCanvas = document.getElementById('minimap-canvas');
    this.verifyContainer = document.getElementById('verify-container');

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cam = { x: 18 * TILE_PX, y: 18 * TILE_PX, zoom: 0.92 };

    this.mode = 'skirmish'; // 'skirmish' | 'demo' | 'stress' | 'bridge' | 'replay' | 'verify'
    this.viewTeam = 0;      // -1 = full vision, 0 = blue fog, 1 = red fog
    this.gameSpeed = 1;
    this.paused = false;
    this.autoCamEnabled = false;

    this.sim = null;
    this.ais = [null, null];
    this.recorder = null;
    this.replayPlayer = null;
    this.pendingPlayerCmds = [];

    this.atlas = createSpriteAtlas();
    this.terrainTexBundle = null;
    this.renderer = null;
    this.overlay = null;
    this.audio = new ProceduralAudio();
    this.autoCam = new AutoBattleCamera();
    this.input = new InputController(this);
    this.hud = new HUDController(this);

    // Performance metrics (rolling EMA for ?stress=1)
    this.accumulator = 0;
    this.lastFrameTime = performance.now();
    this.emaSimMs = 0;
    this.emaRenderMs = 0;
    this.emaFrameMs = 16.67;
    this.stressFrames = 0;
    this.stressTicks = 0;
    this.lastStressHudMs = 0;

    this._resize();
    window.addEventListener('resize', () => this._resize());

    // Route URL query parameters (?verify=1, ?stress=1, ?demo=1, ?bridge=1)
    const params = new URLSearchParams(window.location.search);
    if (params.get('verify') === '1') {
      this.startVerify();
    } else if (params.get('stress') === '1') {
      this.startStress();
    } else if (params.get('demo') === '1') {
      const s = parseInt(params.get('seed') || '2026', 10) || 2026;
      this.startDemo(s);
    } else if (params.get('bridge') === '1') {
      this.startBridgeSandbox();
    } else {
      const s = parseInt(params.get('seed') || '1337', 10) || 1337;
      this.startSkirmish(s);
    }

    // Expose safe debugging handle
    window.__rts = this;
    requestAnimationFrame((t) => this._loop(t));
  }

  _resize() {
    const vp = document.getElementById('viewport');
    const w = Math.max(320, vp.clientWidth);
    const h = Math.max(240, vp.clientHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.gameCanvas.width = Math.round(w * this.dpr);
    this.gameCanvas.height = Math.round(h * this.dpr);
    this.overlayCanvas.width = Math.round(w * this.dpr);
    this.overlayCanvas.height = Math.round(h * this.dpr);
    this.clampCamera();
  }

  clampCamera() {
    const worldW = MAP_W * TILE_PX;
    const worldH = MAP_H * TILE_PX;
    this.cam.x = Math.max(0, Math.min(worldW, this.cam.x));
    this.cam.y = Math.max(0, Math.min(worldH, this.cam.y));
  }

  _initRenderForSim(sim) {
    this.terrainTexBundle = createTerrainTextures(sim.map);
    if (!this.renderer) {
      try {
        this.renderer = new WebGLRenderer(this.gameCanvas, this.atlas, this.terrainTexBundle.terrainCanvas);
      } catch (_) {
        this.renderer = new Canvas2DRenderer(this.gameCanvas, this.atlas, this.terrainTexBundle.terrainCanvas);
      }
    } else {
      this.renderer.updateTerrainTexture(this.terrainTexBundle.terrainCanvas);
    }
    if (!this.overlay) {
      this.overlay = new TacticalOverlay(this.overlayCanvas, this.minimapCanvas, this.terrainTexBundle.minimapCanvas);
    } else {
      this.overlay.setMinimapTerrain(this.terrainTexBundle.minimapCanvas);
    }
  }

  canControlPlayer() {
    return this.mode === 'skirmish' || this.mode === 'bridge' || this.mode === 'stress';
  }

  issuePlayerCommand(cmd) {
    this.pendingPlayerCmds.push(cmd);
  }

  startSkirmish(seed = 1337) {
    this.verifyContainer.style.display = 'none';
    this.mode = 'skirmish';
    this.viewTeam = 0;
    this.gameSpeed = 1;
    this.paused = false;
    this.autoCamEnabled = false;
    this.replayPlayer = null;
    this.pendingPlayerCmds.length = 0;
    this.input.selection.units.clear();
    this.input.selection.buildings.clear();
    this.input.setMode('normal');

    this.sim = new Simulation(seed, 'skirmish', { collectEvents: true });
    this.sim.setupSkirmish();
    this.ais = [null, new FairAI(1, seed)];
    this.recorder = new ReplayRecorder(seed, 'skirmish', 'skirmish');
    this._initRenderForSim(this.sim);

    this.cam.x = 18 * TILE_PX;
    this.cam.y = 18 * TILE_PX;
    this.cam.zoom = 0.92;
    this.clampCamera();
    this.hud.onModeChanged();
  }

  startDemo(seed = 2026) {
    this.verifyContainer.style.display = 'none';
    this.mode = 'demo';
    this.viewTeam = -1; // Spectator sees full battle (both AIs strictly obey their own fog!)
    this.gameSpeed = 1;
    this.paused = false;
    this.autoCamEnabled = true;
    this.replayPlayer = null;
    this.pendingPlayerCmds.length = 0;
    this.input.selection.units.clear();
    this.input.selection.buildings.clear();
    this.input.setMode('normal');

    this.sim = new Simulation(seed, 'skirmish', { collectEvents: true });
    this.sim.setupSkirmish();
    this.ais = [new FairAI(0, seed), new FairAI(1, seed)];
    this.recorder = new ReplayRecorder(seed, 'skirmish', 'skirmish');
    this.autoCam = new AutoBattleCamera();
    this._initRenderForSim(this.sim);

    this.cam.x = 64 * TILE_PX;
    this.cam.y = 64 * TILE_PX;
    this.cam.zoom = 0.65;
    this.clampCamera();
    this.hud.onModeChanged();
  }

  startStress() {
    this.verifyContainer.style.display = 'none';
    this.mode = 'stress';
    this.viewTeam = -1;
    this.gameSpeed = 1;
    this.paused = false;
    this.autoCamEnabled = false;
    this.replayPlayer = null;
    this.pendingPlayerCmds.length = 0;
    this.input.selection.units.clear();
    this.input.selection.buildings.clear();
    this.input.setMode('normal');

    this.sim = new Simulation(999, 'stress_arena', { collectEvents: true, ignoreSupplyCap: true, enableFog: false });
    this.sim.setupStressBattle();
    this.ais = [null, null];
    this.recorder = new ReplayRecorder(999, 'stress_arena', 'stress');
    this._initRenderForSim(this.sim);

    // Frame camera so ALL 1,000 units (x = 32..96 tiles, y = 46..82 tiles) fit on one screen!
    this.cam.x = 64 * TILE_PX;
    this.cam.y = 64 * TILE_PX;
    const fitW = this.gameCanvas.width / (72 * TILE_PX);
    const fitH = this.gameCanvas.height / (44 * TILE_PX);
    this.cam.zoom = Math.max(0.38, Math.min(0.85, Math.min(fitW, fitH)));
    this.clampCamera();

    this.emaSimMs = 0;
    this.emaRenderMs = 0;
    this.emaFrameMs = 16.67;
    this.stressFrames = 0;
    this.stressTicks = 0;
    this.hud.onModeChanged();
  }

  startBridgeSandbox() {
    this.verifyContainer.style.display = 'none';
    this.mode = 'bridge';
    this.viewTeam = -1;
    this.gameSpeed = 1;
    this.paused = false;
    this.autoCamEnabled = false;
    this.replayPlayer = null;
    this.pendingPlayerCmds.length = 0;
    this.input.selection.units.clear();
    this.input.selection.buildings.clear();
    this.input.setMode('normal');

    this.sim = new Simulation(777, 'bridge_test', { collectEvents: true, ignoreSupplyCap: true, enableFog: false });
    const ids = this.sim.setupBridgeTest(500);
    for (let i = 0; i < ids.length; i++) this.input.selection.units.add(ids[i]);
    this.ais = [null, null];
    this.recorder = new ReplayRecorder(777, 'bridge_test', 'bridge_test');
    this._initRenderForSim(this.sim);

    this.cam.x = 64 * TILE_PX;
    this.cam.y = 64 * TILE_PX;
    this.cam.zoom = 0.52;
    this.clampCamera();
    this.hud.onModeChanged();
  }

  startVerify() {
    this.mode = 'verify';
    this.paused = true;
    if (!this.sim) {
      this.sim = new Simulation(1337, 'skirmish', { collectEvents: false });
      this.sim.setupSkirmish();
      this._initRenderForSim(this.sim);
    }
    this.hud.onModeChanged();
    runVerifyMode(this.verifyContainer);
  }

  exportReplayFile() {
    if (!this.recorder) return;
    this.recorder.setTotalTicks(this.sim.tick);
    const json = this.recorder.toJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rts-replay-seed${this.recorder.seed}-t${this.recorder.totalTicks}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  enterCurrentReplay() {
    if (!this.recorder) return;
    this.recorder.setTotalTicks(this.sim.tick);
    this.loadReplayJSON(this.recorder.toJSON());
  }

  loadReplayJSON(jsonStr) {
    const rec = ReplayRecorder.fromJSON(jsonStr);
    const data = rec.toData();
    this.verifyContainer.style.display = 'none';
    this.mode = 'replay';
    this.viewTeam = -1;
    this.gameSpeed = 1;
    this.paused = false;
    this.autoCamEnabled = true;
    this.ais = [null, null];
    this.pendingPlayerCmds.length = 0;
    this.input.selection.units.clear();
    this.input.selection.buildings.clear();
    this.input.setMode('normal');

    this.replayPlayer = new ReplayPlayer(data, { collectEvents: true });
    this.sim = this.replayPlayer.sim;
    this.recorder = rec;
    this.autoCam = new AutoBattleCamera();
    this._initRenderForSim(this.sim);

    this.cam.x = 64 * TILE_PX;
    this.cam.y = 64 * TILE_PX;
    this.cam.zoom = 0.65;
    this.clampCamera();
    this.hud.onModeChanged();
  }

  seekReplay(targetTick) {
    if (!this.replayPlayer) return 0;
    const t0 = performance.now();
    this.sim = this.replayPlayer.seekTo(targetTick);
    const dt = performance.now() - t0;
    this.input.pruneDeadSelection();
    return dt;
  }

  _stepSimulationTick() {
    const t0 = performance.now();

    if (this.mode === 'replay' && this.replayPlayer) {
      if (this.sim.tick < this.replayPlayer.totalTicks) {
        this.replayPlayer.stepOne();
        this.sim = this.replayPlayer.sim;
      } else {
        this.paused = true;
      }
    } else {
      // Collect player commands for this tick
      if (this.pendingPlayerCmds.length > 0) {
        for (let i = 0; i < this.pendingPlayerCmds.length; i++) {
          const c = this.pendingPlayerCmds[i];
          if (this.recorder) this.recorder.record(this.sim.tick, c);
          this.sim.applyCommand(c);
        }
        this.pendingPlayerCmds.length = 0;
      }

      // Collect AI commands (fair fog-respecting AI!)
      for (let t = 0; t < 2; t++) {
        if (!this.ais[t]) continue;
        const cmds = this.ais[t].think(this.sim);
        for (let i = 0; i < cmds.length; i++) {
          if (this.recorder) this.recorder.record(this.sim.tick, cmds[i]);
          this.sim.applyCommand(cmds[i]);
        }
      }

      this.sim.step();
      if (this.recorder) this.recorder.setTotalTicks(this.sim.tick);
    }

    const simMs = performance.now() - t0;
    this.emaSimMs = this.stressTicks === 0 ? simMs : this.emaSimMs * 0.9 + simMs * 0.1;
    this.stressTicks++;

    if (this.sim.events.length > 0) {
      this.renderer.ingestSimEvents(this.sim.events);
      this.audio.ingestSimEvents(this.sim.events, this.cam, this.gameCanvas.width, this.gameCanvas.height);
      if (this.autoCamEnabled) this.autoCam.ingestEvents(this.sim.events);
    }
    this.input.pruneDeadSelection();
  }

  _loop(now) {
    const rawDtMs = now - this.lastFrameTime;
    this.lastFrameTime = now;
    const clampedDtMs = Math.min(100, Math.max(0, rawDtMs));
    const dtSec = clampedDtMs * 0.001;

    if (this.mode !== 'verify' && this.sim) {
      // Fixed 20Hz simulation accumulator
      if (!this.paused) {
        this.accumulator += clampedDtMs * this.gameSpeed;
        let maxSteps = this.gameSpeed >= 4 ? 8 : 4;
        while (this.accumulator >= TICK_MS && maxSteps > 0) {
          this._stepSimulationTick();
          this.accumulator -= TICK_MS;
          maxSteps--;
        }
        if (this.accumulator > TICK_MS * 2) this.accumulator = 0;
      }

      const alpha = this.paused ? 1 : Math.max(0, Math.min(1, this.accumulator / TICK_MS));

      // Camera & cosmetic updates
      this.input.stepCamera(dtSec);
      if (this.autoCamEnabled && !this.paused) {
        this.autoCam.update(this.sim, this.cam, dtSec);
        this.clampCamera();
      }
      this.renderer.stepParticles(dtSec);
      this.overlay.step(dtSec);

      // Render frame & measure render ms
      const rt0 = performance.now();
      this.renderer.render(this.sim, this.cam, alpha, this.input.selection, this.viewTeam);
      this.overlay.renderOverlay(this.sim, this.cam, this.input.stateForOverlay, this.input.selection, this.viewTeam);
      this.overlay.renderMinimap(this.sim, this.cam, this.gameCanvas.width, this.gameCanvas.height, this.viewTeam);
      const renderMs = performance.now() - rt0;

      this.emaRenderMs = this.stressFrames === 0 ? renderMs : this.emaRenderMs * 0.9 + renderMs * 0.1;
      if (rawDtMs > 0 && rawDtMs < 200) {
        this.emaFrameMs = this.stressFrames === 0 ? rawDtMs : this.emaFrameMs * 0.9 + rawDtMs * 0.1;
      }
      this.stressFrames++;

      if (this.mode === 'stress') {
        let blue = 0, red = 0;
        for (let u = 0; u < this.sim.unitHighWater; u++) {
          if (!this.sim.uAlive[u]) continue;
          if (this.sim.uTeam[u] === 0) blue++; else red++;
        }
        const metrics = {
          fps: this.emaFrameMs > 0 ? 1000 / this.emaFrameMs : 60,
          simMs: this.emaSimMs,
          renderMs: this.emaRenderMs,
          unitCount: blue + red,
          blueCount: blue,
          redCount: red,
          backend: this.renderer.backend,
          ticks: this.stressTicks,
          frames: this.stressFrames,
        };
        window.__stressMetrics = metrics;
        if (now - this.lastStressHudMs > 120) {
          this.lastStressHudMs = now;
          this.hud.updateStressMetrics(metrics);
        }
      }

      this.hud.update(now);
    }

    requestAnimationFrame((t) => this._loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new RTSApp();
});
