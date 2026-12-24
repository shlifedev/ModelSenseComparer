(function (HFL) {
  'use strict';

  /**
   * Main application controller:
   *  - Fixed 60 Hz deterministic accumulator
   *  - Single mode, 80-enemy brawl mode, and A/B split-screen synchronized compare
   *  - Frame-by-frame pause/step/scrubbing over recorded snapshot ring buffer
   *  - ?demo=1 Jury Demo Director (identical combo across 4 presets -> 80 brawl -> A/B split)
   */
  const COMBO_SCRIPT = [
    // Exact frame-indexed scripted input sequence applied identically across presets & A/B split
    { from: 0, to: 18, right: true },
    { at: 20, pressedCombo: true },     // 1타
    { at: 36, pressedCombo: true },     // 2타 (exercises inputBuffer vs dropped input!)
    { at: 58, pressedCombo: true },     // 3타
    { at: 96, pressedDash: true },      // 대시
    { from: 96, to: 108, right: true },
    { at: 112, pressedHeavy: true },    // 강공격 (breaks shield!)
    { at: 162, pressedFinisher: true }  // 마무리 일격 (slowmo + shockwave!)
  ];

  const BRAWL_BOT_LOOP = [
    { at: 10, pressedCombo: true },
    { at: 28, pressedCombo: true },
    { at: 46, pressedCombo: true },
    { at: 84, pressedHeavy: true },
    { at: 126, pressedDash: true },
    { at: 146, pressedFinisher: true },
    { at: 206, pressedCombo: true },
    { at: 224, pressedCombo: true },
    { at: 242, pressedHeavy: true }
  ];

  const DEMO_STAGES = [
    { id: 'flat', title: '1/6 · 밋밋함 (기준선 0%)', mode: 'single', scenario: 'comboShowcase', presetA: 'flat', duration: 255 },
    { id: 'heavy', title: '2/6 · 묵직함 (긴 뜸 + 저역 펀치)', mode: 'single', scenario: 'comboShowcase', presetA: 'heavy', duration: 290 },
    { id: 'crisp', title: '3/6 · 경쾌함 (짧은 뜸 + 고역 크랙)', mode: 'single', scenario: 'comboShowcase', presetA: 'crisp', duration: 260 },
    { id: 'overkill', title: '4/6 · 과함 (전부 최대로 민 반례)', mode: 'single', scenario: 'comboShowcase', presetA: 'overkill', duration: 315 },
    { id: 'brawl80', title: '5/6 · 80마리 난전 (이펙트 버짓 우선순위)', mode: 'brawl80', scenario: 'brawl80', presetA: 'heavy', duration: 300 },
    { id: 'split', title: '6/6 · 반반 비교 (A: 밋밋함 vs B: 묵직함)', mode: 'split', scenario: 'comboShowcase', presetA: 'flat', presetB: 'heavy', duration: 300 }
  ];

  class HitFeelApp {
    constructor() {
      this.canvas = document.getElementById('stage-canvas');
      this.stageWrap = document.getElementById('stage-wrap');
      this.timelineCanvas = document.getElementById('timeline-canvas');

      this.audio = new HFL.HitAudio();
      this.renderer = new HFL.Renderer(this.canvas);
      this.timeline = new HFL.TimelineView(this.timelineCanvas, (idx) => this.scrubTo(idx));

      this.mode = 'single'; // 'single' | 'brawl80' | 'split'
      this.splitRatio = 0.5;
      this.splitAudioTarget = 'A';
      this.presetAId = 'heavy';
      this.presetBId = 'crisp';
      this.paramsA = HFL.cloneParams(HFL.PRESETS.heavy.params);
      this.paramsB = HFL.cloneParams(HFL.PRESETS.crisp.params);

      this.paused = false;
      this.playbackSpeed = 1.0;
      this.selectedSnapIdx = -1; // -1 means follow live head
      this.accumulator = 0;
      this.lastRafTs = 0;
      this.fpsCounter = { frames: 0, lastTs: performance.now(), fps: 60 };
      this.draggingSplit = false;

      // Input state
      this.heldKeys = new Set();
      this.pendingPress = {
        pressedCombo: false,
        pressedHeavy: false,
        pressedDash: false,
        pressedFinisher: false
      };

      // Demo mode state
      this.demoActive = false;
      this.demoStageIdx = 0;
      this.demoStageTick = 0;

      // Simulations
      this.simA = new HFL.Simulation({
        name: 'A',
        seed: 20261224,
        params: this.paramsA,
        scenario: 'standard',
        onAudioHit: (p, o) => {
          if (this.mode !== 'split' || this.splitAudioTarget === 'A') return this.audio.playHit(p, o);
          return this.audio.describeHit(p, o);
        },
        onAudioWhoosh: (p, o) => {
          if (this.mode !== 'split' || this.splitAudioTarget === 'A') this.audio.playWhoosh(p, o);
        }
      });

      this.simB = new HFL.Simulation({
        name: 'B',
        seed: 20261224,
        params: this.paramsB,
        scenario: 'standard',
        onAudioHit: (p, o) => {
          if (this.mode === 'split' && this.splitAudioTarget === 'B') return this.audio.playHit(p, o);
          return this.audio.describeHit(p, o);
        },
        onAudioWhoosh: (p, o) => {
          if (this.mode === 'split' && this.splitAudioTarget === 'B') this.audio.playWhoosh(p, o);
        }
      });

      this.ui = new HFL.UIController({
        onParamChange: (id, enabled, value, target) => this.updateParam(id, enabled, value, target),
        onEditTargetChange: (target) => {
          this.splitAudioTarget = target;
          this.ui.syncParams(target === 'B' ? this.paramsB : this.paramsA);
          this._syncSplitSelectors();
        }
      });

      this._bindTopbar();
      this._bindTimelineControls();
      this._bindInputs();
      this._bindResize();

      this.ui.syncParams(this.paramsA);
      this._syncToolbarUI();
      this._resizeAll();

      // Check URL ?demo=1
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('demo') === '1') {
        this.startDemo();
      }

      // Expose read-only debug/verification handle
      window.HFL_DEBUG = {
        getState: () => this.getDebugState(),
        setDemoStage: (idx) => this.goDemoStage(idx),
        setPreset: (id) => this.applyPreset(id, 'A'),
        setMode: (m) => this.setMode(m),
        stepOnce: () => this.stepFrames(1),
        exportJSON: () => HFL.exportParamsJSON(this.paramsA, this._labelForParams(this.paramsA, this.presetAId)),
        describeAudioForPreset: (id, opts) => this.audio.describeHit(HFL.PRESETS[id].params, opts || { weight: 1.5, comboStep: 2, rand: 0 })
      };

      this.lastRafTs = performance.now();
      requestAnimationFrame((t) => this._loop(t));
    }

    _labelForParams(params, baseId) {
      const match = HFL.detectMatchingPreset(params);
      if (match !== 'custom') return HFL.PRESETS[match].label;
      return `${HFL.PRESETS[baseId] ? HFL.PRESETS[baseId].label : '기본'} (커스텀)`;
    }

    _bindTopbar() {
      // Preset buttons
      document.querySelectorAll('[data-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.audio.unlock();
          this._updateSoundButton();
          const pid = btn.dataset.preset;
          if (this.demoActive) this.stopDemo();
          const target = this.mode === 'split' ? this.ui.editTarget : 'A';
          this.applyPreset(pid, target);
        });
      });

      // Mode buttons
      document.querySelectorAll('[data-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.audio.unlock();
          this._updateSoundButton();
          if (this.demoActive) this.stopDemo();
          this.setMode(btn.dataset.mode);
        });
      });

      // Split preset dropdowns
      const selA = document.getElementById('split-preset-a');
      const selB = document.getElementById('split-preset-b');
      if (selA) {
        selA.addEventListener('change', () => {
          this.applyPreset(selA.value, 'A');
          this.resetArena();
        });
      }
      if (selB) {
        selB.addEventListener('change', () => {
          this.applyPreset(selB.value, 'B');
          this.resetArena();
        });
      }

      const audioToggleA = document.getElementById('split-audio-a');
      const audioToggleB = document.getElementById('split-audio-b');
      if (audioToggleA) {
        audioToggleA.addEventListener('click', () => {
          this.audio.unlock();
          this.splitAudioTarget = 'A';
          this.ui.setEditTarget('A');
          this.ui.syncParams(this.paramsA);
          this._syncSplitSelectors();
        });
      }
      if (audioToggleB) {
        audioToggleB.addEventListener('click', () => {
          this.audio.unlock();
          this.splitAudioTarget = 'B';
          this.ui.setEditTarget('B');
          this.ui.syncParams(this.paramsB);
          this._syncSplitSelectors();
        });
      }

      // Action buttons
      document.getElementById('btn-reset').addEventListener('click', () => {
        this.audio.unlock();
        this.resetArena();
        this.ui.showToast('전투 초기화 완료');
      });

      document.getElementById('btn-sound').addEventListener('click', () => {
        if (!this.audio.ctx || this.audio.ctx.state !== 'running') {
          this.audio.unlock();
          this.audio.setMuted(false);
        } else {
          this.audio.setMuted(!this.audio.muted);
        }
        this._updateSoundButton();
      });

      document.getElementById('btn-json-export').addEventListener('click', () => {
        const targetParams = this.mode === 'split' && this.ui.editTarget === 'B' ? this.paramsB : this.paramsA;
        const baseId = this.mode === 'split' && this.ui.editTarget === 'B' ? this.presetBId : this.presetAId;
        const label = this._labelForParams(targetParams, baseId);
        const json = HFL.exportParamsJSON(targetParams, label);
        this.ui.openJsonModal(json, label);
      });

      document.getElementById('btn-demo-toggle').addEventListener('click', () => {
        this.audio.unlock();
        this._updateSoundButton();
        if (this.demoActive) this.stopDemo();
        else this.startDemo();
      });

      document.getElementById('btn-panel-toggle').addEventListener('click', () => {
        const app = document.getElementById('app');
        app.classList.toggle('panel-collapsed');
        setTimeout(() => this._resizeAll(), 20);
      });

      // Demo banner exit & stage jump
      document.getElementById('btn-demo-exit').addEventListener('click', () => this.stopDemo());
      const stagesWrap = document.getElementById('demo-stage-chips');
      stagesWrap.innerHTML = '';
      DEMO_STAGES.forEach((st, idx) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'demo-chip';
        chip.textContent = st.id === 'flat' ? '밋밋' : st.id === 'heavy' ? '묵직' : st.id === 'crisp' ? '경쾌' : st.id === 'overkill' ? '과함' : st.id === 'brawl80' ? '80난전' : 'A/B';
        chip.title = st.title;
        chip.addEventListener('click', () => this.goDemoStage(idx));
        stagesWrap.appendChild(chip);
      });
    }

    _bindTimelineControls() {
      document.getElementById('btn-tl-play').addEventListener('click', () => this.togglePause());
      document.getElementById('btn-tl-prev').addEventListener('click', () => this.stepFrames(-1));
      document.getElementById('btn-tl-next').addEventListener('click', () => this.stepFrames(1));
      document.getElementById('btn-tl-hit').addEventListener('click', () => this.jumpToLastHit());
      document.getElementById('btn-tl-live').addEventListener('click', () => this.goLive());
      document.getElementById('btn-tl-expand').addEventListener('click', (ev) => {
        const next = !this.timeline.expanded;
        this.timeline.setExpanded(next);
        ev.currentTarget.textContent = next ? '접기' : '22트랙';
        setTimeout(() => this._resizeAll(), 20);
      });

      document.querySelectorAll('[data-speed]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.playbackSpeed = Number(btn.dataset.speed);
          document.querySelectorAll('[data-speed]').forEach((b) => b.classList.toggle('active', b === btn));
        });
      });

      // On-screen action buttons for mouse/touch convenience
      document.querySelectorAll('[data-act]').forEach((btn) => {
        btn.addEventListener('pointerdown', (ev) => {
          ev.preventDefault();
          this.audio.unlock();
          this._updateSoundButton();
          if (this.demoActive) this.stopDemo();
          const act = btn.dataset.act;
          if (act === 'combo') this.pendingPress.pressedCombo = true;
          if (act === 'heavy') this.pendingPress.pressedHeavy = true;
          if (act === 'dash') this.pendingPress.pressedDash = true;
          if (act === 'finisher') this.pendingPress.pressedFinisher = true;
        });
      });
    }

    _bindInputs() {
      window.addEventListener('keydown', (ev) => {
        if (ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA' || ev.target.tagName === 'SELECT')) return;
        const code = ev.code;
        if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(code)) {
          ev.preventDefault();
        }
        this.audio.unlock();
        this._updateSoundButton();

        if (!ev.repeat) {
          if (code === 'Space') {
            this.togglePause();
            return;
          }
          if (code === 'BracketLeft' || code === 'Comma') {
            this.stepFrames(-1);
            return;
          }
          if (code === 'BracketRight' || code === 'Period') {
            this.stepFrames(1);
            return;
          }
          if (code === 'KeyR') {
            this.resetArena();
            return;
          }
          if (['KeyJ', 'KeyZ'].includes(code)) {
            if (this.demoActive) this.stopDemo();
            this.pendingPress.pressedCombo = true;
          } else if (['KeyK', 'KeyX'].includes(code)) {
            if (this.demoActive) this.stopDemo();
            this.pendingPress.pressedHeavy = true;
          } else if (['KeyL', 'ShiftLeft', 'ShiftRight'].includes(code)) {
            if (this.demoActive) this.stopDemo();
            this.pendingPress.pressedDash = true;
          } else if (['KeyU', 'KeyC', 'KeyE'].includes(code)) {
            if (this.demoActive) this.stopDemo();
            this.pendingPress.pressedFinisher = true;
          }
        }
        this.heldKeys.add(code);
      });

      window.addEventListener('keyup', (ev) => {
        this.heldKeys.delete(ev.code);
      });

      window.addEventListener('blur', () => this.heldKeys.clear());

      // Canvas click combat + split divider drag
      this.canvas.addEventListener('pointerdown', (ev) => {
        this.audio.unlock();
        this._updateSoundButton();
        const rect = this.canvas.getBoundingClientRect();
        const lx = ev.clientX - rect.left;
        if (this.mode === 'split') {
          const splitX = rect.width * this.splitRatio;
          if (Math.abs(lx - splitX) < 18) {
            this.draggingSplit = true;
            this.canvas.setPointerCapture(ev.pointerId);
            return;
          }
          // Clicking either side picks it as active audio & inspector target
          const side = lx < splitX ? 'A' : 'B';
          this.splitAudioTarget = side;
          this.ui.setEditTarget(side);
          this.ui.syncParams(side === 'B' ? this.paramsB : this.paramsA);
          this._syncSplitSelectors();
        }
        if (this.demoActive) return;
        if (ev.button === 2) {
          this.pendingPress.pressedHeavy = true;
        } else {
          this.pendingPress.pressedCombo = true;
        }
      });

      this.canvas.addEventListener('pointermove', (ev) => {
        if (!this.draggingSplit) return;
        const rect = this.canvas.getBoundingClientRect();
        this.splitRatio = Math.max(0.22, Math.min(0.78, (ev.clientX - rect.left) / rect.width));
      });
      this.canvas.addEventListener('pointerup', () => {
        this.draggingSplit = false;
      });
      this.canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
    }

    _bindResize() {
      window.addEventListener('resize', () => this._resizeAll());
      if (window.ResizeObserver) {
        this._ro = new ResizeObserver(() => this._resizeAll());
        this._ro.observe(this.stageWrap);
      }
    }

    _resizeAll() {
      const rect = this.stageWrap.getBoundingClientRect();
      this.renderer.resize(rect.width, rect.height);
      this.timeline.resize();
    }

    applyPreset(presetId, target) {
      const preset = HFL.PRESETS[presetId];
      if (!preset) return;
      if (target === 'B') {
        this.presetBId = presetId;
        this.paramsB = HFL.cloneParams(preset.params);
        this.simB.setParams(this.paramsB);
      } else {
        this.presetAId = presetId;
        this.paramsA = HFL.cloneParams(preset.params);
        this.simA.setParams(this.paramsA);
      }
      if ((this.mode !== 'split' && target !== 'B') || this.ui.editTarget === (target || 'A')) {
        this.ui.syncParams(target === 'B' ? this.paramsB : this.paramsA);
      }
      this._syncToolbarUI();
      this._syncSplitSelectors();
    }

    updateParam(id, enabled, value, target) {
      if (this.demoActive) this.stopDemo();
      const map = target === 'B' ? this.paramsB : this.paramsA;
      map[id] = { enabled: !!enabled, value: Number(value) };
      if (target === 'B') {
        this.simB.setParams(this.paramsB);
      } else {
        this.simA.setParams(this.paramsA);
      }
      this.ui.syncParams(map);
      this._syncToolbarUI();
    }

    setMode(mode) {
      this.mode = mode;
      this.selectedSnapIdx = -1;
      this.paused = false;
      this.ui.setSplitModeUI(mode === 'split');
      this.resetArena();
      this._syncToolbarUI();
      this._syncSplitSelectors();
    }

    resetArena() {
      const scenario = this.mode === 'brawl80' ? 'brawl80' : this.demoActive ? 'comboShowcase' : 'standard';
      const seed = 20261224;
      this.simA.setParams(this.paramsA);
      this.simB.setParams(this.paramsB);
      this.simA.reset(scenario, seed);
      this.simB.reset(scenario, seed);
      this.selectedSnapIdx = -1;
    }

    startDemo() {
      this.demoActive = true;
      this.paused = false;
      this.selectedSnapIdx = -1;
      document.getElementById('demo-banner').classList.remove('hidden');
      document.getElementById('btn-demo-toggle').classList.add('active');
      this.goDemoStage(0);
    }

    stopDemo() {
      this.demoActive = false;
      document.getElementById('demo-banner').classList.add('hidden');
      document.getElementById('btn-demo-toggle').classList.remove('active');
    }

    goDemoStage(idx) {
      this.demoStageIdx = (idx + DEMO_STAGES.length) % DEMO_STAGES.length;
      this.demoStageTick = 0;
      const st = DEMO_STAGES[this.demoStageIdx];
      this.mode = st.mode;
      this.paused = false;
      this.selectedSnapIdx = -1;
      this.ui.setSplitModeUI(st.mode === 'split');
      this.applyPreset(st.presetA, 'A');
      if (st.presetB) this.applyPreset(st.presetB, 'B');
      this.simA.reset(st.scenario, 20261224);
      this.simB.reset(st.scenario, 20261224);
      this.splitRatio = 0.5;
      this._syncToolbarUI();
      this._syncSplitSelectors();

      document.getElementById('demo-stage-title').textContent = `심사 데모 ${st.title}`;
      const chips = document.getElementById('demo-stage-chips').children;
      for (let i = 0; i < chips.length; i++) {
        chips[i].classList.toggle('active', i === this.demoStageIdx);
      }
    }

    _syncToolbarUI() {
      const activeParams = this.mode === 'split' && this.ui.editTarget === 'B' ? this.paramsB : this.paramsA;
      const match = HFL.detectMatchingPreset(activeParams);
      document.querySelectorAll('[data-preset]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.preset === match);
      });
      document.querySelectorAll('[data-mode]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.mode === this.mode);
      });
      document.getElementById('split-bar').classList.toggle('hidden', this.mode !== 'split');
      document.getElementById('btn-tl-play').textContent = this.paused ? '▶ 재생' : '⏸ 정지';
      this._updateSoundButton();
    }

    _syncSplitSelectors() {
      const selA = document.getElementById('split-preset-a');
      const selB = document.getElementById('split-preset-b');
      if (selA) selA.value = this.presetAId;
      if (selB) selB.value = this.presetBId;
      const btnA = document.getElementById('split-audio-a');
      const btnB = document.getElementById('split-audio-b');
      if (btnA) btnA.classList.toggle('active', this.splitAudioTarget === 'A');
      if (btnB) btnB.classList.toggle('active', this.splitAudioTarget === 'B');
    }

    _updateSoundButton() {
      const btn = document.getElementById('btn-sound');
      if (!btn) return;
      const isPlaying = this.audio.ctx && this.audio.ctx.state === 'running' && !this.audio.muted;
      btn.textContent = isPlaying ? '🔊 사운드 ON' : this.audio.muted ? '🔇 음소거' : '🔈 소리 켜기';
      btn.classList.toggle('active', isPlaying);
    }

    togglePause() {
      this.paused = !this.paused;
      if (this.paused && this.selectedSnapIdx === -1) {
        this.selectedSnapIdx = this.simA.snapshots.length - 1;
      } else if (!this.paused) {
        this.selectedSnapIdx = -1;
      }
      this._syncToolbarUI();
    }

    stepFrames(delta) {
      this.paused = true;
      const len = this.simA.snapshots.length;
      if (this.selectedSnapIdx === -1) this.selectedSnapIdx = len - 1;
      if (delta < 0) {
        this.selectedSnapIdx = Math.max(0, this.selectedSnapIdx + delta);
      } else {
        if (this.selectedSnapIdx < len - 1) {
          this.selectedSnapIdx = Math.min(len - 1, this.selectedSnapIdx + delta);
        } else {
          // Advance live simulation by 1 exact deterministic tick!
          const inp = this._gatherPlayerInput();
          this.simA.step(inp);
          if (this.mode === 'split') this.simB.step(inp);
          this.selectedSnapIdx = this.simA.snapshots.length - 1;
        }
      }
      this._syncToolbarUI();
    }

    scrubTo(idx) {
      this.paused = true;
      this.selectedSnapIdx = Math.max(0, Math.min(this.simA.snapshots.length - 1, idx));
      this._syncToolbarUI();
    }

    jumpToLastHit() {
      const snaps = this.simA.snapshots;
      for (let i = snaps.length - 1; i >= 0; i--) {
        if (snaps[i].events && (snaps[i].events.hitstop > 0 || snaps[i].events.hitFlash > 0 || snaps[i].events.impactRing > 0)) {
          this.paused = true;
          this.selectedSnapIdx = i;
          this._syncToolbarUI();
          return;
        }
      }
      this.ui.showToast('버퍼 내 타격 프레임이 없습니다');
    }

    goLive() {
      this.paused = false;
      this.selectedSnapIdx = -1;
      this._syncToolbarUI();
    }

    _scriptInput(script, tick) {
      const inp = {
        left: false, right: false, up: false, down: false,
        pressedCombo: false, pressedHeavy: false, pressedDash: false, pressedFinisher: false
      };
      for (const s of script) {
        if (s.at === tick) {
          if (s.pressedCombo) inp.pressedCombo = true;
          if (s.pressedHeavy) inp.pressedHeavy = true;
          if (s.pressedDash) inp.pressedDash = true;
          if (s.pressedFinisher) inp.pressedFinisher = true;
        }
        if (s.from !== undefined && tick >= s.from && tick <= s.to) {
          if (s.right) inp.right = true;
          if (s.left) inp.left = true;
        }
      }
      return inp;
    }

    _gatherPlayerInput() {
      if (this.demoActive) {
        const st = DEMO_STAGES[this.demoStageIdx];
        if (st.id === 'brawl80') {
          return this._scriptInput(BRAWL_BOT_LOOP, this.demoStageTick % 260);
        }
        return this._scriptInput(COMBO_SCRIPT, this.demoStageTick);
      }

      const inp = {
        left: this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft'),
        right: this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight'),
        up: this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp'),
        down: this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown'),
        pressedCombo: this.pendingPress.pressedCombo,
        pressedHeavy: this.pendingPress.pressedHeavy,
        pressedDash: this.pendingPress.pressedDash,
        pressedFinisher: this.pendingPress.pressedFinisher
      };
      this.pendingPress.pressedCombo = false;
      this.pendingPress.pressedHeavy = false;
      this.pendingPress.pressedDash = false;
      this.pendingPress.pressedFinisher = false;
      return inp;
    }

    _loop(now) {
      const rawDt = Math.min(0.05, Math.max(0, (now - this.lastRafTs) / 1000));
      this.lastRafTs = now;

      // FPS tracker
      this.fpsCounter.frames++;
      if (now - this.fpsCounter.lastTs >= 450) {
        this.fpsCounter.fps = Math.round((this.fpsCounter.frames * 1000) / (now - this.fpsCounter.lastTs));
        this.fpsCounter.frames = 0;
        this.fpsCounter.lastTs = now;
        const fpsEl = document.getElementById('hud-fps');
        if (fpsEl) fpsEl.textContent = `${this.fpsCounter.fps} FPS`;
      }

      // Advance fixed 60 Hz simulation when playing
      if (!this.paused) {
        this.accumulator += rawDt * this.playbackSpeed;
        let safety = 0;
        while (this.accumulator >= HFL.FIXED_DT && safety < 4) {
          this.accumulator -= HFL.FIXED_DT;
          safety++;
          const inp = this._gatherPlayerInput();
          this.simA.step(inp);
          if (this.mode === 'split') {
            this.simB.step(inp);
          }
          if (this.demoActive) {
            this.demoStageTick++;
            const st = DEMO_STAGES[this.demoStageIdx];
            const bar = document.getElementById('demo-progress-bar');
            if (bar) bar.style.width = `${Math.min(100, (this.demoStageTick / st.duration) * 100)}%`;
            if (this.demoStageTick >= st.duration) {
              this.goDemoStage(this.demoStageIdx + 1);
            }
          }
        }
      }

      // Select snapshot to render (supports exact deterministic scrubbing!)
      const activeIdx = this.selectedSnapIdx === -1 ? this.simA.snapshots.length - 1 : this.selectedSnapIdx;
      const snapA = this.simA.getSnapshotAt(activeIdx);

      if (this.mode === 'split') {
        const idxB = this.selectedSnapIdx === -1 ? this.simB.snapshots.length - 1 : Math.min(this.simB.snapshots.length - 1, this.selectedSnapIdx);
        const snapB = this.simB.getSnapshotAt(idxB);
        const pA = HFL.PRESETS[HFL.detectMatchingPreset(this.paramsA)];
        const pB = HFL.PRESETS[HFL.detectMatchingPreset(this.paramsB)];
        this.renderer.renderSplit(
          snapA,
          snapB,
          {
            presetLabel: pA ? pA.label : '커스텀',
            accent: pA ? pA.accent : '#94a3b8',
            params: this.paramsA,
            isAudioTarget: this.splitAudioTarget === 'A',
            hideHint: this.demoActive
          },
          {
            presetLabel: pB ? pB.label : '커스텀',
            accent: pB ? pB.accent : '#38bdf8',
            params: this.paramsB,
            isAudioTarget: this.splitAudioTarget === 'B',
            hideHint: this.demoActive
          },
          this.splitRatio
        );
      } else {
        this.renderer.renderSingle(snapA, { hideHint: this.demoActive });
      }

      // Render timeline scrubber (in split mode, follow whichever side is targeted in the inspector)
      const tlSim = this.mode === 'split' && this.ui.editTarget === 'B' ? this.simB : this.simA;
      const tlIdx = this.selectedSnapIdx === -1 ? tlSim.snapshots.length - 1 : Math.min(tlSim.snapshots.length - 1, this.selectedSnapIdx);
      this.timeline.render(tlSim.snapshots, tlIdx);

      // Update live pulse dots & frame readout
      const pulseSnap = tlSim.getSnapshotAt(tlIdx);
      this.ui.updateActivePulses(pulseSnap ? pulseSnap.events : null);

      const frameEl = document.getElementById('tl-frame-info');
      if (frameEl && pulseSnap) {
        const modeTxt = this.selectedSnapIdx === -1 ? 'LIVE' : 'SCRUB';
        const sideTag = this.mode === 'split' ? `${this.ui.editTarget} ` : '';
        frameEl.textContent = `${sideTag}${modeTxt} f${pulseSnap.tick} · ${pulseSnap.timeScale.toFixed(2)}× · HS ${pulseSnap.hitstopRemaining}f`;
      }

      requestAnimationFrame((t) => this._loop(t));
    }

    getDebugState() {
      const sA = this.simA.latestSnapshot;
      const sB = this.simB.latestSnapshot;
      return {
        mode: this.mode,
        demoActive: this.demoActive,
        demoStageIdx: this.demoStageIdx,
        demoStageId: this.demoActive ? DEMO_STAGES[this.demoStageIdx].id : null,
        fps: this.fpsCounter.fps,
        presetA: HFL.detectMatchingPreset(this.paramsA),
        presetB: HFL.detectMatchingPreset(this.paramsB),
        tickA: sA ? sA.tick : 0,
        tickB: sB ? sB.tick : 0,
        enemiesA: sA ? sA.budget.enemiesAlive : 0,
        budgetA: sA ? sA.budget : null,
        statsA: sA ? sA.stats : null,
        statsB: sB ? sB.stats : null,
        snapshotsLen: this.simA.snapshots.length,
        paused: this.paused,
        paramCount: HFL.PARAM_DEFS.length
      };
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.HFL_APP = new HitFeelApp();
  });
})((window.HFL = window.HFL || {}));
