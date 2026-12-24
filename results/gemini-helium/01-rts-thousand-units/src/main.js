// Bootstrapping, 20Hz fixed-timestep accumulator loop, 60fps interpolated render, URL mode routing.
import { FP } from './sim/fp.js';
import { TICK_MS } from './sim/defs.js';
import { Simulation } from './sim/sim.js';
import { createAiState, stepAI } from './sim/ai.js';
import { ReplayRecorder, ReplayPlayer } from './sim/replay.js';
import { SoundEngine } from './audio.js';
import { Renderer } from './renderer.js';
import { InputController } from './input.js';
import { DemoCamera, runBrowserVerification } from './modes.js';
import { UIController } from './ui.js';
import { TILE_PX } from './sprites.js';

class GameApp {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.miniCanvas = document.getElementById('minimap-canvas');
    this.audio = new SoundEngine();
    this.renderer = new Renderer(this.canvas, this.miniCanvas);
    this.demoCam = new DemoCamera();

    this.mode = 'title'; // title | play | demo | stress | replay | verify
    this.sim = null;
    this.recorder = null;
    this.lastReplay = null;
    this.replayPlayer = null;
    this.paused = false;
    this.speed = 1;
    this.accumulator = 0;
    this.lastFrameMs = performance.now();
    this.timeSec = 0;
    this.victoryShown = false;

    // Telemetry for ?stress=1
    this.fpsSamples = [];
    this.simSamples = [];
    this.renSamples = [];
    this.lastTelemetryUpdate = 0;

    this.input = new InputController(this.canvas, this.miniCanvas, this.renderer, () => ({
      sim: this.sim,
      mode: this.mode,
      audio: this.audio,
      issuePlayerCmd: cmd => this.issueCommand(0, cmd),
      onStateChange: () => this.ui.updateSelectionAndCard(this.sim, this.input, this.mode),
      onTogglePause: () => this.togglePause(),
      onCameraManual: () => { if (this.mode === 'demo') this.demoCam.enabled = false; },
    }));

    this.ui = new UIController({
      startPlay: (seed, diff) => this.startPlay(seed, diff),
      startDemo: seed => this.startDemo(seed),
      startStress: () => this.startStress(),
      startVerify: () => this.startVerify(),
      goTitle: () => this.goTitle(),
      exportReplay: () => this.exportReplay(),
      importReplay: txt => this.importReplay(txt),
      watchLastReplay: () => this.watchLastReplay(),
      toggleMute: () => {
        this.audio.unlock();
        this.audio.setMuted(!this.audio.muted);
      },
      togglePause: () => this.togglePause(),
      setSpeed: s => { this.speed = s; if (this.replayPlayer) this.replayPlayer.speed = s; },
      cycleFog: () => {
        if (!this.sim) return;
        this.sim.fogOverride = this.sim.fogOverride === -1 ? 0 : (this.sim.fogOverride === 0 ? 1 : -1);
      },
      toggleAutoCam: () => { this.demoCam.enabled = !this.demoCam.enabled; },
      seekReplay: t => this.seekReplay(t),
      issuePlayerCmd: cmd => this.issueCommand(0, cmd),
    });

    window.addEventListener('resize', () => this._handleResize());
    this._handleResize();

    // Check URL query flags
    const params = new URLSearchParams(window.location.search);
    if (params.get('verify') === '1') {
      this.startVerify();
    } else if (params.get('stress') === '1') {
      this.startStress();
    } else if (params.get('demo') === '1') {
      this.startDemo(parseInt(params.get('seed'), 10) || 20261224);
    } else {
      this.goTitle();
    }

    requestAnimationFrame(now => this._loop(now));
  }

  togglePause() {
    this.paused = !this.paused;
    if (this.replayPlayer) this.replayPlayer.playing = !this.paused;
  }

  _handleResize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.renderer.resize(window.innerWidth, window.innerHeight, dpr);
  }

  issueCommand(team, cmd) {
    if (!this.sim) return false;
    if (this.recorder) this.recorder.record(this.sim.tick, team, cmd);
    return this.sim.issueCommand(team, cmd);
  }

  goTitle() {
    this.mode = 'title';
    this.paused = false;
    this.speed = 1;
    this.replayPlayer = null;
    this.input.clearSelection();
    // Live gentle animated skirmish backdrop on title screen
    this.sim = new Simulation('twin_peaks', 99);
    this.sim.setupStandardMatch();
    this.sim.recordEvents = false;
    this.sim.fogOverride = -1;
    this.sim.aiStates = [createAiState(0, 'aggressive'), createAiState(1, 'normal')];
    this.renderer.camX = 64 * TILE_PX;
    this.renderer.camY = 64 * TILE_PX;
    this.renderer.zoom = 0.85;
    this.ui.setModeVisibility('title');
  }

  startPlay(seed, difficulty) {
    this.audio.unlock();
    this.mode = 'play';
    this.paused = false;
    this.speed = 1;
    this.victoryShown = false;
    this.accumulator = 0;
    this.replayPlayer = null;
    this.input.clearSelection();

    this.sim = new Simulation('twin_peaks', seed);
    this.sim.setupStandardMatch();
    this.sim.recordEvents = true;
    this.sim.fogOverride = 0; // Player Blue sees strictly own fog!
    this.sim.aiStates = [null, createAiState(1, difficulty || 'normal')];
    this.recorder = new ReplayRecorder('twin_peaks', seed, 'pvai');
    this.lastReplay = this.recorder;

    // Focus camera on player base
    const sp = this.sim.map.spawns[0];
    this.renderer.camX = (sp.tx + 2) * TILE_PX;
    this.renderer.camY = (sp.ty + 1) * TILE_PX;
    this.renderer.zoom = 1.05;
    this.ui.setModeVisibility('play');
  }

  startDemo(seed) {
    this.mode = 'demo';
    this.paused = false;
    this.speed = 1;
    this.victoryShown = false;
    this.accumulator = 0;
    this.replayPlayer = null;
    this.input.clearSelection();

    this.sim = new Simulation('twin_peaks', seed);
    this.sim.setupStandardMatch();
    this.sim.recordEvents = true;
    this.sim.fogOverride = -1; // Spectator sees whole map by default (toggleable!)
    this.sim.aiStates = [createAiState(0, 'aggressive'), createAiState(1, 'normal')];
    this.recorder = new ReplayRecorder('twin_peaks', seed, 'demo');
    this.lastReplay = this.recorder;

    this.demoCam.enabled = true;
    this.demoCam.targetX = 64 * TILE_PX;
    this.demoCam.targetY = 64 * TILE_PX;
    this.renderer.camX = 64 * TILE_PX;
    this.renderer.camY = 64 * TILE_PX;
    this.renderer.zoom = 0.92;
    this.ui.setModeVisibility('demo');
  }

  startStress() {
    this.mode = 'stress';
    this.paused = false;
    this.speed = 1;
    this.victoryShown = false;
    this.accumulator = 0;
    this.replayPlayer = null;
    this.recorder = null;
    this.input.clearSelection();
    this.fpsSamples.length = 0;
    this.simSamples.length = 0;
    this.renSamples.length = 0;

    this.sim = new Simulation('stress_arena', 77);
    this.sim.setupStressBattle();
    this.sim.recordEvents = true;
    this.sim.fogOverride = -1;
    this.sim.aiStates = [null, null];

    // Frame all 1,000 units dramatically on a single screen!
    this.renderer.camX = 64 * TILE_PX;
    this.renderer.camY = 64 * TILE_PX;
    this.renderer.zoom = Math.min(0.72, window.innerWidth / 1600);
    this.ui.setModeVisibility('stress');
  }

  async startVerify() {
    this.mode = 'verify';
    this.paused = true;
    this.ui.setModeVisibility('verify');
    this.ui.setVerifyProgress('검증 초기화 중...');
    const res = await runBrowserVerification(msg => this.ui.setVerifyProgress(msg));
    this.ui.renderVerifyResults(res);
  }

  exportReplay() {
    const rec = this.replayPlayer ? this.replayPlayer.data : this.lastReplay;
    if (!rec) return;
    if (this.sim && !this.replayPlayer) {
      rec.totalTicks = this.sim.tick;
      rec.winner = this.sim.winner;
    }
    const blob = new Blob([rec.toJSON()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `iron-front-replay-${rec.seed}-${rec.totalTicks}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  watchLastReplay() {
    if (!this.lastReplay) return;
    if (this.sim) {
      this.lastReplay.totalTicks = this.sim.tick;
      this.lastReplay.winner = this.sim.winner;
    }
    this._startReplayObject(ReplayRecorder.fromJSON(this.lastReplay.toJSON()));
  }

  importReplay(jsonText) {
    const parsed = ReplayRecorder.fromJSON(jsonText);
    this._startReplayObject(parsed);
  }

  _startReplayObject(replayData) {
    this.mode = 'replay';
    this.paused = false;
    this.speed = 1;
    this.victoryShown = false;
    this.accumulator = 0;
    this.input.clearSelection();
    this.recorder = null;

    this.replayPlayer = new ReplayPlayer(replayData);
    this.replayPlayer.preindex(replayData.totalTicks);
    this.replayPlayer.seekTo(0);
    this.sim = this.replayPlayer.sim;
    this.sim.recordEvents = true;
    this.sim.fogOverride = -1;
    this.renderer.camX = 64 * TILE_PX;
    this.renderer.camY = 64 * TILE_PX;
    this.renderer.zoom = 0.78;
    this.ui.setModeVisibility('replay');
    this.ui.updateReplayBar(this.replayPlayer);
  }

  seekReplay(tick) {
    if (!this.replayPlayer) return;
    this.replayPlayer.seekTo(tick);
    this.sim.recordEvents = true;
    this.ui.updateReplayBar(this.replayPlayer);
  }

  _stepLogicTick() {
    if (!this.sim) return;
    if (this.mode === 'replay' && this.replayPlayer) {
      if (this.replayPlayer.sim.tick < this.replayPlayer.totalTicks) {
        this.replayPlayer.stepOne();
      }
      return;
    }

    if (this.sim.aiStates[0] && this.sim.winner === -1) {
      stepAI(this.sim, this.sim.aiStates[0], (t, c) => this.issueCommand(t, c));
    }
    if (this.sim.aiStates[1] && this.sim.winner === -1) {
      stepAI(this.sim, this.sim.aiStates[1], (t, c) => this.issueCommand(t, c));
    }

    const t0 = performance.now();
    this.sim.step();
    const simMs = performance.now() - t0;

    if (this.mode === 'stress') {
      this.simSamples.push(simMs);
      if (this.simSamples.length > 60) this.simSamples.shift();
    }

    if (this.recorder) {
      this.recorder.totalTicks = this.sim.tick;
      this.recorder.winner = this.sim.winner;
      this.recorder.maybeCheckpoint(this.sim);
    }

    if ((this.mode === 'play' || this.mode === 'demo') && !this.victoryShown && this.sim.winner !== -1) {
      this.victoryShown = true;
      this.ui.showVictory(this.sim.winner, this.mode, this.sim);
    }
  }

  _loop(now) {
    requestAnimationFrame(n => this._loop(n));
    const rawDt = Math.min(0.08, Math.max(0.001, (now - this.lastFrameMs) / 1000));
    this.lastFrameMs = now;
    this.timeSec += rawDt;

    if (this.mode === 'verify' || !this.sim) return;

    // Camera movement
    if (this.mode === 'title') {
      this.renderer.camX = 64 * TILE_PX + Math.sin(this.timeSec * 0.14) * 380;
      this.renderer.camY = 64 * TILE_PX + Math.cos(this.timeSec * 0.11) * 260;
    } else if (this.mode === 'demo') {
      this.input.updateCamera(rawDt, false);
      this.demoCam.update(this.sim, this.renderer, rawDt, this.timeSec);
    } else {
      this.input.updateCamera(rawDt, this.mode === 'play');
    }

    // Fixed 20Hz simulation accumulator
    if (!this.paused) {
      const mul = (this.mode === 'play' || this.mode === 'demo' || this.mode === 'replay') ? this.speed : 1;
      this.accumulator += rawDt * 1000 * mul;
      let steps = 0;
      const maxSteps = Math.max(4, mul * 2);
      while (this.accumulator >= TICK_MS && steps < maxSteps) {
        this._stepLogicTick();
        this.renderer.consumeEvents(this.sim, this.mode === 'title' ? null : this.audio, this.mode === 'play' ? 0 : -1);
        this.accumulator -= TICK_MS;
        steps++;
      }
      if (steps >= maxSteps) this.accumulator = 0;
    }

    const alpha = this.paused ? 1 : Math.max(0, Math.min(1, this.accumulator / TICK_MS));
    this.renderer.updateFx(rawDt);

    const r0 = performance.now();
    this.renderer.render(this.sim, alpha, this.input.getUiState(), this.timeSec);
    const renMs = performance.now() - r0;

    // UI updates
    if (this.mode !== 'title') {
      this.ui.updateTopBar(this.sim, this.mode, this.paused, this.speed, this.audio.muted, this.demoCam.enabled);
      this.ui.updateSelectionAndCard(this.sim, this.input, this.mode);
      if (this.mode === 'play') this.ui.updateGroupBar(this.input);
      if (this.mode === 'replay' && this.replayPlayer) this.ui.updateReplayBar(this.replayPlayer);
    }

    if (this.mode === 'stress') {
      this.fpsSamples.push(1 / rawDt);
      if (this.fpsSamples.length > 60) this.fpsSamples.shift();
      this.renSamples.push(renMs);
      if (this.renSamples.length > 60) this.renSamples.shift();
      if (now - this.lastTelemetryUpdate > 160) {
        this.lastTelemetryUpdate = now;
        const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
        const mx = a => a.length ? Math.max(...a) : 0;
        this.ui.updateStressHud({
          fps: avg(this.fpsSamples),
          simAvg: avg(this.simSamples),
          simMax: mx(this.simSamples),
          renAvg: avg(this.renSamples),
          renMax: mx(this.renSamples),
          hash: this.sim.hashState(),
        }, this.sim);
      }
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__app = new GameApp();
});
