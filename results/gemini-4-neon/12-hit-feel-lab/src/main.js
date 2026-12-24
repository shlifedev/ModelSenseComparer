(function (App) {
  'use strict';

  const { createConfigFromPreset, PRESET_DEFS, detectMatchingPreset } = App.Config;
  const { CombatWorld, FIXED_DT } = App.Sim;

  class HitFeelLabApp {
    constructor() {
      this.canvas = document.getElementById('combatCanvas');
      this.ctx = this.canvas.getContext('2d');
      this.timelineCanvas = document.getElementById('timelineCanvas');

      this.audio = new App.AudioEngine();
      this.viewMode = 'single'; // 'single' | 'split'
      this.splitAudioMode = 'stereo'; // 'stereo' | 'A' | 'B'
      this.enemyCount = 6;
      this.budgetEnabled = true;
      this.showDebug = false;
      this.paused = false;
      this.playbackSpeed = 1.0;
      this.scrubIndex = null;
      this.syncSeed = 20261224;

      this.worldA = new CombatWorld({
        id: 'A',
        config: createConfigFromPreset('heavy'),
        audio: this.audio,
        audioPan: 0,
        audioEnabled: true,
        budgetEnabled: true,
        enemyCount: this.enemyCount,
        seed: this.syncSeed,
      });

      this.worldB = new CombatWorld({
        id: 'B',
        config: createConfigFromPreset('flat'),
        audio: this.audio,
        audioPan: 0.75,
        audioEnabled: false,
        budgetEnabled: true,
        enemyCount: this.enemyCount,
        seed: this.syncSeed,
      });

      // Live input state
      this.keys = new Set();
      this.queuedInput = {
        attackPressed: false,
        heavyPressed: false,
        dashPressed: false,
        finisherPressed: false,
      };

      // Demo controller
      this.demo = new App.Demo.DemoController({
        onStageChange: (stage) => this.applyDemoStage(stage),
        onStop: () => {
          this.worldA.autoRespawn = true;
          this.worldB.autoRespawn = true;
          this.ui.syncAll();
        },
      });

      // Timeline scrubber
      this.timeline = new App.Timeline.TimelineView(this.timelineCanvas, (idx) => {
        this.paused = true;
        this.scrubIndex = idx;
        this.ui.syncTimelineControls();
      });

      this.ui = new App.LabUI(this);
      this.bindInputs();

      // Timing & FPS tracker
      this.lastTime = performance.now();
      this.accumulator = 0;
      this.fpsFrames = 0;
      this.fpsTimer = performance.now();
      this.currentFps = 60;

      // Check ?demo=1 or #demo=1
      const params = new URLSearchParams(window.location.search);
      if (params.get('demo') === '1' || window.location.hash.includes('demo=1')) {
        this.demo.start(0);
      }

      window.__LAB__ = this;
      this.loop(performance.now());
    }

    applyDemoStage(stage) {
      this.paused = false;
      this.scrubIndex = null;
      this.viewMode = stage.mode;
      this.enemyCount = stage.enemyCount;
      this.budgetEnabled = true;
      this.audio.budgetEnabled = true;

      this.worldA.config = createConfigFromPreset(stage.presetA);
      if (stage.mode === 'split') {
        this.worldB.config = createConfigFromPreset(stage.presetB || 'heavy');
      }
      this.worldA.budgetEnabled = true;
      this.worldB.budgetEnabled = true;
      this.applyAudioRouting();

      this.syncSeed = App.Demo.DEMO_SEED;
      this.worldA.reset(this.syncSeed, stage.enemyCount, stage.autoRespawn);
      this.worldB.reset(this.syncSeed, stage.enemyCount, stage.autoRespawn);

      this.ui.syncAll();
    }

    applyAudioRouting() {
      if (this.viewMode === 'single') {
        this.worldA.audioEnabled = true;
        this.worldA.audioPan = 0;
        this.worldB.audioEnabled = false;
      } else {
        if (this.splitAudioMode === 'A') {
          this.worldA.audioEnabled = true;
          this.worldA.audioPan = 0;
          this.worldB.audioEnabled = false;
        } else if (this.splitAudioMode === 'B') {
          this.worldA.audioEnabled = false;
          this.worldB.audioEnabled = true;
          this.worldB.audioPan = 0;
        } else {
          this.worldA.audioEnabled = true;
          this.worldA.audioPan = -0.75;
          this.worldB.audioEnabled = true;
          this.worldB.audioPan = 0.75;
        }
      }
    }

    setSplitAudioMode(mode) {
      this.splitAudioMode = mode;
      this.applyAudioRouting();
      this.ui.syncSplitControls();
    }

    applyPreset(target, presetId) {
      const cfg = createConfigFromPreset(presetId);
      if (target === 'B') {
        this.worldB.config = cfg;
      } else {
        this.worldA.config = cfg;
      }
      this.ui.syncAll();
    }

    setViewMode(mode) {
      if (this.viewMode === mode) return;
      this.viewMode = mode;
      if (mode === 'split') {
        // Ensure A and B start visually distinct if both had the same preset
        const pA = detectMatchingPreset(this.worldA.config);
        const pB = detectMatchingPreset(this.worldB.config);
        if (pA === pB) {
          this.worldA.config = createConfigFromPreset('flat');
          this.worldB.config = createConfigFromPreset('heavy');
        }
        this.syncReset();
      }
      this.applyAudioRouting();
      this.ui.syncAll();
    }

    setEnemyCount(count) {
      this.enemyCount = count;
      this.syncReset();
      this.ui.syncAll();
    }

    setBudgetEnabled(enabled) {
      this.budgetEnabled = Boolean(enabled);
      this.worldA.budgetEnabled = this.budgetEnabled;
      this.worldB.budgetEnabled = this.budgetEnabled;
      this.audio.budgetEnabled = this.budgetEnabled;
    }

    syncReset() {
      this.scrubIndex = null;
      this.worldA.reset(this.syncSeed, this.enemyCount, !this.demo.active || this.enemyCount >= 20);
      this.worldB.reset(this.syncSeed, this.enemyCount, !this.demo.active || this.enemyCount >= 20);
      this.ui.syncTimelineControls();
    }

    togglePause() {
      this.paused = !this.paused;
      if (!this.paused) {
        this.scrubIndex = null;
      }
      this.ui.syncTimelineControls();
    }

    returnToLive() {
      this.scrubIndex = null;
      this.paused = false;
      this.ui.syncTimelineControls();
    }

    stepHistory(delta) {
      const world = this.getInspectWorld();
      const maxIdx = Math.max(0, world.history.length - 1);
      this.paused = true;
      if (this.scrubIndex === null) {
        this.scrubIndex = Math.max(0, maxIdx + delta);
      } else {
        this.scrubIndex = Math.max(0, Math.min(maxIdx, this.scrubIndex + delta));
      }
      this.ui.syncTimelineControls();
    }

    stepForward(frames) {
      this.paused = true;
      const world = this.getInspectWorld();
      for (let i = 0; i < frames; i++) {
        if (this.scrubIndex !== null && this.scrubIndex < world.history.length - 1) {
          this.scrubIndex++;
        } else {
          this.scrubIndex = null;
          this.stepSimulationOnce();
        }
      }
      this.ui.syncTimelineControls();
    }

    triggerManualAction(action) {
      if (action === 'attack') this.queuedInput.attackPressed = true;
      else if (action === 'heavy') this.queuedInput.heavyPressed = true;
      else if (action === 'dash') this.queuedInput.dashPressed = true;
      else if (action === 'finisher') this.queuedInput.finisherPressed = true;
    }

    getInspectWorld() {
      if (this.viewMode === 'split' && this.ui && this.ui.editTarget === 'B') {
        return this.worldB;
      }
      return this.worldA;
    }

    bindInputs() {
      const isTypingTarget = (el) =>
        el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' || el.tagName === 'SELECT');

      window.addEventListener('keydown', (e) => {
        if (isTypingTarget(e.target)) {
          if (e.key === 'Escape') this.ui.closeJsonModal();
          return;
        }

        const code = e.code;
        this.audio.unlock();

        // Prevent scroll / button activation on game keys
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) {
          e.preventDefault();
        }

        // System / Lab shortcuts
        if (code === 'KeyP') {
          this.togglePause();
          return;
        }
        if (code === 'Comma' || code === 'BracketLeft') {
          this.stepHistory(-1);
          return;
        }
        if (code === 'Period' || code === 'BracketRight') {
          this.stepForward(1);
          return;
        }
        if (code === 'KeyR') {
          this.syncReset();
          this.ui.showToast('동일 시드로 전투를 리셋했습니다');
          return;
        }
        if (code === 'Tab') {
          if (this.demo.active) this.demo.stop();
          this.setViewMode(this.viewMode === 'single' ? 'split' : 'single');
          return;
        }
        if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3' || code === 'Digit4') {
          if (this.demo.active) this.demo.stop();
          const map = { Digit1: 'flat', Digit2: 'heavy', Digit3: 'snappy', Digit4: 'overcooked' };
          const pid = map[code];
          this.applyPreset(this.viewMode === 'split' ? this.ui.editTarget : 'A', pid);
          this.ui.showToast(`프리셋 적용: ${PRESET_DEFS[pid].name}`);
          return;
        }

        // Combat movement & action keys
        const combatKeys = new Set([
          'KeyW', 'KeyA', 'KeyS', 'KeyD',
          'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
          'KeyJ', 'KeyZ', 'KeyK', 'KeyX',
          'ShiftLeft', 'ShiftRight', 'Space', 'KeyL',
          'KeyE', 'KeyU', 'KeyC',
        ]);

        if (combatKeys.has(code)) {
          if (this.demo.active) {
            this.demo.stop();
            this.ui.showToast('수동 조작으로 전환했습니다');
          }
          if (this.scrubIndex !== null) {
            this.returnToLive();
          }
          if (!e.repeat) {
            if (code === 'KeyJ' || code === 'KeyZ') this.queuedInput.attackPressed = true;
            if (code === 'KeyK' || code === 'KeyX') this.queuedInput.heavyPressed = true;
            if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Space' || code === 'KeyL') {
              this.queuedInput.dashPressed = true;
            }
            if (code === 'KeyE' || code === 'KeyU' || code === 'KeyC') {
              this.queuedInput.finisherPressed = true;
            }
          }
          this.keys.add(code);
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys.delete(e.code);
      });

      window.addEventListener('blur', () => {
        this.keys.clear();
      });

      // Canvas click combat controls + split-side selection
      this.canvas.addEventListener('mousedown', (e) => {
        this.audio.unlock();
        if (this.demo.active) {
          this.demo.stop();
          this.ui.showToast('수동 조작으로 전환했습니다');
        }
        if (this.scrubIndex !== null) this.returnToLive();
        if (e.button === 0) this.queuedInput.attackPressed = true;
        else if (e.button === 2) this.queuedInput.heavyPressed = true;
      });
      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    collectInput() {
      if (this.demo.active) {
        return this.demo.stepAndGetInput(this.worldA);
      }

      let mx = 0;
      let my = 0;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;

      const inp = {
        moveX: mx,
        moveY: my,
        attackPressed: this.queuedInput.attackPressed,
        heavyPressed: this.queuedInput.heavyPressed,
        dashPressed: this.queuedInput.dashPressed,
        finisherPressed: this.queuedInput.finisherPressed,
      };
      this.queuedInput.attackPressed = false;
      this.queuedInput.heavyPressed = false;
      this.queuedInput.dashPressed = false;
      this.queuedInput.finisherPressed = false;
      return inp;
    }

    stepSimulationOnce() {
      const inp = this.collectInput();
      this.worldA.step(inp);
      if (this.viewMode === 'split') {
        // Exact same input stream fed into World B!
        this.worldB.step(inp);
      }
    }

    getSnapshotForWorld(world) {
      if (this.scrubIndex === null) return world.getLiveSnapshot();
      const idx = Math.max(0, Math.min(world.history.length - 1, this.scrubIndex));
      return world.history[idx];
    }

    render() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = this.canvas.getBoundingClientRect();
      const w = Math.max(300, Math.floor(rect.width));
      const h = Math.max(200, Math.floor(rect.height));

      if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
        this.canvas.width = Math.floor(w * dpr);
        this.canvas.height = Math.floor(h * dpr);
      }

      const ctx = this.ctx;
      ctx.save();
      ctx.scale(dpr, dpr);

      if (this.viewMode === 'single') {
        const snapA = this.getSnapshotForWorld(this.worldA);
        const presetId = detectMatchingPreset(this.worldA.config);
        const presetMeta = PRESET_DEFS[presetId];
        App.Render.renderWorldViewport(
          ctx,
          snapA,
          { x: 0, y: 0, w, h },
          {
            showDebug: this.showDebug,
            badgeLabel: presetMeta ? presetMeta.name : '커스텀 설정',
            badgeColor: presetMeta ? presetMeta.color : '#38bdf8',
            isSelected: false,
          }
        );
      } else {
        const half = Math.floor(w * 0.5);
        const snapA = this.getSnapshotForWorld(this.worldA);
        const snapB = this.getSnapshotForWorld(this.worldB);
        const pA = PRESET_DEFS[detectMatchingPreset(this.worldA.config)];
        const pB = PRESET_DEFS[detectMatchingPreset(this.worldB.config)];

        App.Render.renderWorldViewport(
          ctx,
          snapA,
          { x: 0, y: 0, w: half - 1, h },
          {
            showDebug: this.showDebug,
            badgeLabel: `A · ${pA ? pA.name : '커스텀'}`,
            badgeColor: '#38bdf8',
            isSelected: this.ui.editTarget === 'A',
          }
        );
        App.Render.renderWorldViewport(
          ctx,
          snapB,
          { x: half + 1, y: 0, w: w - half - 1, h },
          {
            showDebug: this.showDebug,
            badgeLabel: `B · ${pB ? pB.name : '커스텀'}`,
            badgeColor: '#ff6b3d',
            isSelected: this.ui.editTarget === 'B',
          }
        );

        // Crisp center split divider
        ctx.fillStyle = '#334155';
        ctx.fillRect(half - 1, 0, 2, h);
      }

      ctx.restore();

      // Render Timeline for currently inspected world
      const inspectWorld = this.getInspectWorld();
      const selIdx = this.scrubIndex !== null ? this.scrubIndex : inspectWorld.history.length - 1;
      this.timeline.render(inspectWorld.history, selIdx);
      this.ui.updateFrameReadout(
        inspectWorld.history[Math.max(0, Math.min(inspectWorld.history.length - 1, selIdx))],
        this.viewMode === 'split' ? `${this.ui.editTarget} 타임라인` : null
      );
    }

    loop(now) {
      const rawDt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
      this.lastTime = now;

      this.fpsFrames++;
      if (now - this.fpsTimer >= 450) {
        this.currentFps = (this.fpsFrames * 1000) / (now - this.fpsTimer);
        this.fpsFrames = 0;
        this.fpsTimer = now;
      }

      if (!this.paused && this.scrubIndex === null) {
        this.accumulator += rawDt * this.playbackSpeed;
        let steps = 0;
        while (this.accumulator >= FIXED_DT && steps < 4) {
          this.stepSimulationOnce();
          this.accumulator -= FIXED_DT;
          steps++;
        }
      }

      this.render();
      this.ui.updateLiveTelemetry(this.getInspectWorld(), this.currentFps);

      requestAnimationFrame((t) => this.loop(t));
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    new HitFeelLabApp();
  });
})(window.HitFeelLab = window.HitFeelLab || {});
