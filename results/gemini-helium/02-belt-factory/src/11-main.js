/* 11-main.js — Application bootstrap, fixed 60Hz tick loop, URL mode dispatch (?demo=1 / ?verify=1) */
'use strict';

class BeltFactoryApp {
  constructor() {
    this.params = new URLSearchParams(window.location.search);
    this.isVerify = this.params.get('verify') === '1';
    this.isDemo = this.params.get('demo') === '1';

    if (this.isVerify) {
      document.getElementById('game-root').classList.add('hidden');
      const vRoot = document.getElementById('verify-root');
      vRoot.classList.remove('hidden');
      runVerificationSuite(vRoot);
      return;
    }

    this.atlas = buildSpriteAtlas();
    this.canvas = document.getElementById('game-canvas');
    this.renderer = new FactoryRenderer(this.canvas, this.atlas);

    this.world = this.isDemo ? buildDemoWorld() : buildStarterWorld();
    this.cam = this.isDemo
      ? { x: 108, y: 98, zoom: 13 }
      : { x: GRID_W * 0.5 - 14, y: GRID_H * 0.5 + 4, zoom: 23 };

    this.uiState = {
      tool: ENT_NONE,
      dir: 1, // East
      toolRecipeId: 'gear',
      hoverTile: null,
      selectedEntityId: -1,
      bottleneckOverlay: false,
      showPowerOverlay: false,
      showAltInfo: true,
      copyRect: null,
      blueprint: null,
      pasteMode: false,
    };

    this.paused = false;
    this.simSpeed = 1;
    this.fps = 60;
    this._frameCount = 0;
    this._fpsTimer = performance.now();
    this._lastTime = performance.now();
    this._acc = 0;
    this._smokeAcc = 0;

    this.ui = new GameUI(this);
    this.input = new InputController(this, this.canvas);

    window.addEventListener('resize', () => this.renderer.resize());
    this.renderer.resize();

    // Expose safe read-only inspection handle for verification & telemetry
    window.__game = this;

    this.ui.update(true);
    if (this.isDemo) {
      this.ui.showToast('데모 대형 공장 로드 완료 — 스크롤/드래그/병목(F)으로 둘러보세요!', 3000);
    }

    requestAnimationFrame((t) => this._loop(t));
  }

  clampCam() {
    this.cam.x = Math.max(4, Math.min(GRID_W - 4, this.cam.x));
    this.cam.y = Math.max(4, Math.min(GRID_H - 4, this.cam.y));
  }

  setTool(kind) {
    this.uiState.tool = kind;
    this.uiState.pasteMode = false;
    if (kind !== 'copy') this.uiState.copyRect = null;
    this.ui.update(true);
  }

  rotateAction(delta = 1) {
    const us = this.uiState;
    if (us.pasteMode && us.blueprint) {
      us.blueprint = rotateBlueprint(us.blueprint, delta);
      SFX.playRotate();
      return;
    }
    // Rotate existing entity under cursor directly if empty-handed or hovering matching entity!
    if (us.hoverTile && inBounds(us.hoverTile.x, us.hoverTile.y)) {
      const idx = tileIdx(us.hoverTile.x, us.hoverTile.y);
      const eid = this.world.entityGrid[idx];
      if (eid !== -1 && (us.tool === ENT_NONE || isPlainBeltKind(this.world.tileKind[idx]) || isInserterKind(this.world.tileKind[idx]) || this.world.tileKind[idx] === ENT_DRILL)) {
        const e = this.world.entities[eid];
        if (e && !isSplitterKind(e.kind) && e.kind !== ENT_FURNACE && e.kind !== ENT_ASSEMBLER && e.kind !== ENT_CHEST && e.kind !== ENT_POLE && e.kind !== ENT_LAB && e.kind !== ENT_SILO && e.kind !== ENT_GENERATOR) {
          const before = { x: e.x, y: e.y, dir: e.dir, recipeId: e.recipeId, splitPriority: e.splitPriority };
          e.dir = (e.dir + delta + 4) & 3;
          this.world.tileDir[tileIdx(e.x, e.y)] = e.dir;
          if (isBeltKind(e.kind)) this.world.beltDirty = true;
          const after = { x: e.x, y: e.y, dir: e.dir, recipeId: e.recipeId, splitPriority: e.splitPriority };
          pushUndo(this.world, { ops: [{ type: 'mutate', invType: 'mutate', before, after }] });
          SFX.playRotate();
          return;
        }
      }
    }
    us.dir = (us.dir + delta + 4) & 3;
    SFX.playRotate();
  }

  pipetteAt(x, y) {
    if (!inBounds(x, y)) { this.setTool(ENT_NONE); return; }
    const eid = this.world.entityGrid[tileIdx(x, y)];
    if (eid === -1) { this.setTool(ENT_NONE); return; }
    const e = this.world.entities[eid];
    if (!e || e.kind === ENT_SRC || e.kind === ENT_SINK) { this.setTool(ENT_NONE); return; }
    this.uiState.tool = isUgOutKind(e.kind) ? ugPairInKind(e.kind) : e.kind;
    this.uiState.dir = e.dir;
    if (e.recipeId) this.uiState.toolRecipeId = e.recipeId;
    this.uiState.pasteMode = false;
    SFX.playPipette();
    this.ui.showToast(`스포이드: ${ENTITY_SPECS[this.uiState.tool].name}`, 900);
    this.ui.update(true);
  }

  startCopyMode() {
    this.uiState.pasteMode = false;
    this.uiState.tool = 'copy';
    this.uiState.copyRect = null;
    SFX.playClick();
    this.ui.showToast('복사할 영역을 드래그하세요');
    this.ui.update(true);
  }

  startPasteMode() {
    if (!this.uiState.blueprint) {
      SFX.playError();
      this.ui.showToast('먼저 C로 영역을 복사하세요');
      return;
    }
    this.uiState.tool = ENT_NONE;
    this.uiState.pasteMode = true;
    SFX.playClick();
    this.ui.update(true);
  }

  stampBlueprintAt(tx, ty) {
    const bp = this.uiState.blueprint;
    if (!bp) return;
    const ops = [];
    let count = 0;
    for (const it of bp.entities) {
      const px = tx + it.rx, py = ty + it.ry;
      if (!canPlaceEntity(this.world, it.kind, px, py, it.dir, false)) continue;
      if (!this.world.sandboxMode && !this.canAffordAndConsume(it.kind)) break;
      const e = addEntity(this.world, it.kind, px, py, it.dir, { recipeId: it.recipeId, splitPriority: it.splitPriority });
      if (e) {
        const snap = { kind: it.kind, x: px, y: py, dir: it.dir, recipeId: it.recipeId, splitPriority: it.splitPriority };
        ops.push({ type: 'add', invType: 'remove', before: snap, after: snap });
        count++;
      }
    }
    if (ops.length > 0) {
      pushUndo(this.world, { ops });
      SFX.playStamp();
      this.ui.showToast(`블루프린트 배치 완료 (${count}개)`, 1200);
    } else {
      SFX.playError();
    }
  }

  canAffordAndConsume(kind) {
    const cost = ENTITY_SPECS[kind].cost;
    if (!cost) return true;
    const inv = this.world.playerInv;
    for (const k in cost) {
      const iid = ITEM_ID[k];
      if ((inv[iid] || 0) < cost[k]) return false;
    }
    for (const k in cost) {
      const iid = ITEM_ID[k];
      inv[iid] -= cost[k];
    }
    return true;
  }

  removeEntityWithUndo(id) {
    const e = this.world.entities[id];
    if (!e) return;
    const snap = { kind: e.kind, x: e.x, y: e.y, dir: e.dir, recipeId: e.recipeId, splitPriority: e.splitPriority };
    removeEntity(this.world, id, true);
    pushUndo(this.world, { ops: [{ type: 'remove', invType: 'add', before: snap, after: snap }] });
    SFX.playRemove();
  }

  doUndo() {
    if (undoLast(this.world)) { SFX.playClick(); this.ui.showToast('실행 취소', 800); this.ui.update(true); }
    else SFX.playError();
  }

  doRedo() {
    if (redoLast(this.world)) { SFX.playClick(); this.ui.showToast('다시 실행', 800); this.ui.update(true); }
    else SFX.playError();
  }

  togglePause() { this.paused = !this.paused; SFX.playClick(); this.ui.update(true); }
  cycleSpeed() {
    this.simSpeed = this.simSpeed === 1 ? 2 : this.simSpeed === 2 ? 4 : 1;
    SFX.playClick();
    this.ui.update(true);
  }
  toggleBottleneck() {
    this.uiState.bottleneckOverlay = !this.uiState.bottleneckOverlay;
    if (this.uiState.bottleneckOverlay) updateBottleneckSummary(this.world);
    SFX.playClick();
    this.ui.update(true);
  }
  togglePowerOverlay() { this.uiState.showPowerOverlay = !this.uiState.showPowerOverlay; SFX.playClick(); this.ui.update(true); }
  toggleAltInfo() { this.uiState.showAltInfo = !this.uiState.showAltInfo; SFX.playClick(); this.ui.update(true); }
  toggleSandbox() {
    this.world.sandboxMode = !this.world.sandboxMode;
    SFX.playClick();
    this.ui.showToast(this.world.sandboxMode ? '자유 건설 모드 켜짐 (자원 소모 없음)' : '일반 모드 켜짐');
    this.ui.update(true);
  }

  zoomOverview() {
    if (this.isDemo) {
      this.cam.x = 96; this.cam.y = 92; this.cam.zoom = 5.4;
    } else {
      this.cam.x = GRID_W * 0.5 - 10; this.cam.y = GRID_H * 0.5 + 4; this.cam.zoom = 16;
    }
    SFX.playClick();
  }

  jumpToBottleneck(cat) {
    const w = this.world;
    for (let i = 0; i < w.entities.length; i++) {
      const e = w.entities[i];
      if (!e || e.kind === ENT_POLE || e.kind === ENT_CHEST || isBeltKind(e.kind) || isSplitterKind(e.kind)) continue;
      const match = (cat === 'output' && e.status === ST_OUTPUT_FULL)
        || (cat === 'input' && (e.status === ST_NO_INPUT || e.status === ST_NO_ORE))
        || (cat === 'power' && (e.status === ST_NO_POWER || e.status === ST_LOW_POWER || e.status === ST_NO_FUEL));
      if (match) {
        this.cam.x = e.x + 1;
        this.cam.y = e.y + 1;
        if (this.cam.zoom < 18) this.cam.zoom = 24;
        this.uiState.selectedEntityId = e.id;
        this.ui.renderInspector();
        SFX.playClick();
        return;
      }
    }
    this.ui.showToast('해당 병목 기계가 없습니다', 1000);
  }

  saveToLocal() {
    try {
      const data = JSON.stringify(serializeWorld(this.world));
      localStorage.setItem('belt_factory_save_v1', data);
      SFX.playStamp();
      this.ui.showToast(`저장 완료 (${Math.round(data.length / 1024)} KB)`);
    } catch (err) {
      SFX.playError();
      this.ui.showToast('저장 실패: ' + err.message);
    }
  }

  loadFromLocal() {
    try {
      const raw = localStorage.getItem('belt_factory_save_v1');
      if (!raw) { SFX.playError(); this.ui.showToast('저장된 데이터가 없습니다'); return; }
      this.world = deserializeWorld(JSON.parse(raw));
      this.uiState.selectedEntityId = -1;
      SFX.playStamp();
      this.ui.showToast('불러오기 완료!');
      this.ui.update(true);
    } catch (err) {
      SFX.playError();
      this.ui.showToast('불러오기 실패: ' + err.message);
    }
  }

  spawnPop(x, y, r, g, b) {
    if (this.world.particles.length > 260) return;
    for (let i = 0; i < 4; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 0.02 + Math.random() * 0.04;
      this.world.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        size: 0.25 + Math.random() * 0.22,
        life: 0.28, maxLife: 0.28, alpha: 0.85,
        r, g, b, glow: true,
      });
    }
  }

  _spawnAmbientParticles() {
    const w = this.world;
    if (w.particles.length > 220) return;
    // Generator & furnace smoke (sample up to 4 per burst for zero overhead)
    const sample = (ids, r, g, b) => {
      if (ids.length === 0) return;
      const e = w.entities[ids[(w.tick * 7) % ids.length]];
      if (e && (e.status === ST_WORKING || e.fuelTicksLeft > 0)) {
        w.particles.push({
          x: e.x + 1.2 + (Math.random() - 0.5) * 0.4,
          y: e.y + 0.5,
          vx: 0.01 + Math.random() * 0.008,
          vy: -0.022 - Math.random() * 0.01,
          size: 0.45,
          life: 1.4, maxLife: 1.4, alpha: 0.36,
          r, g, b, glow: false,
        });
      }
    };
    sample(w.generatorIds, 220, 225, 232);
    sample(w.furnaceIds, 180, 175, 170);
    // Rocket launch exhaust plume clouds
    if (w.launchAnimTick > 0 && w.siloIds.length > 0) {
      const s = w.entities[w.siloIds[0]];
      if (s) {
        for (let i = 0; i < 4; i++) {
          w.particles.push({
            x: s.x + 1.5 + (Math.random() - 0.5) * 2.2,
            y: s.y + 1.8 + (Math.random() - 0.5) * 1.0,
            vx: (Math.random() - 0.5) * 0.08,
            vy: 0.03 + Math.random() * 0.05,
            size: 1.6 + Math.random() * 1.4,
            life: 1.6, maxLife: 1.6, alpha: 0.72,
            r: 255, g: 220, b: 170, glow: false,
          });
        }
      }
    }
  }

  getTelemetry() {
    const c = computeConservation(this.world);
    return {
      fps: Number(this.fps.toFixed(1)),
      tick: this.world.tick,
      itemsOnBelts: c.onBelts,
      machines: this.world.totalMachines,
      lines: this.world.lines.length,
      entities: this.world.entities.length,
      conservation: c,
      bottlenecks: { ...this.world.bottlenecks },
      rocketLaunches: this.world.rocketLaunches,
    };
  }

  _loop(now) {
    const dt = Math.min(0.1, (now - this._lastTime) / 1000);
    this._lastTime = now;

    // Smooth keyboard pan
    this.input.updateCamera(dt);

    // Fixed 60Hz deterministic simulation accumulator
    if (!this.paused) {
      this._acc += dt * TICK_HZ * this.simSpeed;
      const maxTicksPerFrame = 8;
      let ran = 0;
      while (this._acc >= 1 && ran < maxTicksPerFrame) {
        tickWorld(this.world);
        this._acc -= 1;
        ran++;
      }
      if (ran >= maxTicksPerFrame) this._acc = 0;
    }

    this._smokeAcc += dt;
    if (this._smokeAcc >= 0.08) {
      this._smokeAcc = 0;
      this._spawnAmbientParticles();
    }

    // Ensure topology is fresh before rendering after player edits
    if (this.world.entityListDirty) rebuildEntityLists(this.world);
    if (this.world.beltDirty) rebuildBeltNetwork(this.world);
    if (this.world.powerDirty) rebuildPowerNetworks(this.world);

    this.renderer.render(this.world, this.cam, this.uiState);
    this.ui.update(false);

    // FPS counter
    this._frameCount++;
    if (now - this._fpsTimer >= 500) {
      this.fps = (this._frameCount * 1000) / (now - this._fpsTimer);
      this._frameCount = 0;
      this._fpsTimer = now;
    }

    requestAnimationFrame((t) => this._loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new BeltFactoryApp();
});
