// Main UI & Interaction Controller for AETHER CIRCUIT.
// Connects pure rules engine -> DAG ChainPlayer -> FxCanvas + AetherSynth + DOM.
// Never implements game rules; purely invokes the engine and plays back ChainRecords.

import { bnRatioLog, bnLog10 } from '../engine/bignum.js';
import {
  CELL_COUNT,
  MAX_ROUNDS,
  TURNS_PER_ROUND,
  MAX_MODULES,
  MAX_NODE_LEVEL,
  DIRS,
  NODE_DEFS,
  MODULE_DEFS,
  ROUND_TARGETS,
  cellToRC,
} from '../engine/catalog.js';
import {
  createInitialState,
  createDemoState,
  resolveIgnition,
  swapCells,
  rotateCell,
  upgradeCell,
  getUpgradeCost,
  pickBlueprint,
  buyShopOffer,
  rerollForge,
  startNextRound,
  getValidIgnitionCells,
} from '../engine/rules.js';
import { formatScore, formatCompactChannel } from '../format/numbers.js';
import { createChainRecord, ChainPlayer } from '../player/chain-player.js';
import { AetherSynth } from '../audio/synth.js';
import { CATEGORY_COLORS, renderEffectIcon } from './icons.js';
import { FxCanvas } from './fx-canvas.js';

export class AetherApp {
  constructor(rootEl, { mode = 'run', headless = false } = {}) {
    this.root = rootEl;
    this.headless = headless;
    this.state = mode === 'demo' ? createDemoState() : createInitialState();
    this.lastRecord = null;
    this.editMode = 'ignite'; // 'ignite' | 'arrange'
    this.swapSourceCell = null;
    this.selectedCell = this.state.demoTriggerCell !== null ? this.state.demoTriggerCell : 6;
    this.pendingPlaceOffer = null; // { kind: 'blueprint' | 'shop', index: number, nodeId: string }
    this.activeWaveCells = new Set();
    this.activeModuleSlots = new Set();
    this.hoverPreviewCache = new Map();
    this.previewVersion = 0;
    this.rafId = null;
    this.lastFrameTime = 0;

    this.lastRenderedWave = -2;
    this.synth = new AetherSynth();
    this.player = new ChainPlayer({
      onWave: (wave, snap, opts) => this._handleWave(wave, snap, opts),
      onUpdate: (snap) => {
        // Avoid redundant 60fps DOM rebuilds when no wave changed (fxCanvas handles smooth 60fps motion)
        if (!snap || !snap.display) return;
        if (this.headless) return;
        if (snap.display.activeWaveIndex !== this.lastRenderedWave) {
          this.lastRenderedWave = snap.display.activeWaveIndex;
          this._renderPlaybackState(snap);
        }
      },
      onComplete: (record, meta) => this._handlePlaybackComplete(record, meta),
      onQueueChange: () => {
        if (!this.headless) {
          this._renderQueueCard();
          this._renderBoardCells();
        }
      },
    });

    this._buildShell();
    this.fx = new FxCanvas(this.els.fxCanvas, this.els.boardGrid);
    this._bindEvents();
    this.syncFromState(this.state);

    if (!this.headless) {
      this._startLoop();
    }
  }

  _buildShell() {
    this.root.innerHTML = `
      <div class="app-shell">
        <header class="top-bar">
          <div class="brand-cluster">
            <div class="brand-title">
              <span class="brand-glyph">◈</span>
              <span>AETHER CIRCUIT</span>
              <span class="mode-pill" data-mode-badge>RUN</span>
            </div>
            <div class="run-meta">
              <span class="meta-chip">ROUND <strong data-round-display>1</strong> / ${MAX_ROUNDS}</span>
              <span class="meta-chip">점화 <strong data-turns-display>${TURNS_PER_ROUND}</strong> / ${TURNS_PER_ROUND}</span>
              <span class="meta-chip meta-shard">◆ <strong data-shards-display>30</strong></span>
              <span class="meta-chip meta-phase" data-phase-display>PLAY</span>
            </div>
          </div>

          <div class="reactor-banner" data-reactor-banner>
            <div class="score-row">
              <div class="score-block">
                <div class="score-label">
                  <span>ROUND SCORE</span>
                  <span class="tier-badge" data-tier-badge>UNIT</span>
                </div>
                <div class="score-value tier-0" data-score-display data-canonical="0e0">0</div>
              </div>
              <div class="score-divider">/</div>
              <div class="target-block">
                <div class="score-label">TARGET</div>
                <div class="target-value" data-target-display data-canonical="3.500000000e2">350</div>
              </div>
            </div>
            <div class="progress-track">
              <div class="progress-fill" data-progress-fill style="width: 0%"></div>
            </div>
            <div class="formula-strip">
              <span class="f-chip f-base">BASE <strong data-formula-base>25</strong></span>
              <span class="f-op">×</span>
              <span class="f-chip f-mult">MULT <strong data-formula-mult>1</strong></span>
              <span class="f-op">^</span>
              <span class="f-chip f-exp">EXP <strong data-formula-exp>1.00</strong></span>
              <span class="f-op">⇒</span>
              <span class="f-chip f-yield">YIELD <strong data-formula-yield>25</strong></span>
              <span class="oom-pill" data-oom-pill>10⁰ / 10³⁰</span>
            </div>
          </div>

          <div class="controls-cluster">
            <div class="speed-group" role="group" aria-label="재생 배속">
              <button class="spd-btn active" data-speed="1x" title="1배속 (단축키 1)">1×</button>
              <button class="spd-btn" data-speed="2x" title="2배속 (단축키 2)">2×</button>
              <button class="spd-btn" data-speed="4x" title="4배속 (단축키 3)">4×</button>
              <button class="spd-btn spd-instant" data-speed="instant" title="즉시 완료 (단축키 4/Space)">즉시</button>
            </div>
            <div class="util-group">
              <button class="util-btn" data-action="rewind" disabled title="직전 연쇄 되감기 (단축키 R)">↺ 되감기</button>
              <button class="util-btn" data-action="mute" title="음소거 전환 (M)">🔊</button>
              <button class="util-btn util-demo" data-action="load-demo" title="60+단계 데모 보드 열기">DEMO 60+</button>
              <button class="util-btn" data-action="new-run" title="1라운드부터 새 게임">새 게임</button>
            </div>
          </div>
        </header>

        <div class="demo-callout hidden" data-demo-callout>
          <div class="demo-callout-text">
            <strong>DEMO MODE · 60+단계 연쇄 &amp; 1e30 돌파 시연</strong>
            <span data-demo-preview>빛나는 중앙 스파크 코어를 클릭하거나 우측 버튼을 눌러 1입력 초거대 연쇄를 확인하세요.</span>
          </div>
          <div class="demo-callout-actions">
            <button class="primary-btn" data-action="fire-demo">⚡ 82단계 데모 연쇄 발동</button>
            <button class="util-btn" data-action="reset-demo">초기화</button>
          </div>
        </div>

        <main class="workspace">
          <!-- LEFT COLUMN: Modules + Inspector + Forge/Status -->
          <aside class="panel left-panel">
            <section class="card-section">
              <div class="section-head">
                <h2>오버클럭 모듈</h2>
                <span class="sub-count" data-mod-count>1 / ${MAX_MODULES}</span>
              </div>
              <div class="modules-rack" data-modules-rack></div>
            </section>

            <section class="card-section queue-card hidden" data-queue-card>
              <div class="section-head">
                <h2>다음 수 예약됨</h2>
                <button class="mini-btn" data-action="cancel-queue">취소</button>
              </div>
              <div class="queue-info" data-queue-info></div>
            </section>

            <section class="card-section inspector-section">
              <div class="section-head">
                <h2>노드 정보</h2>
                <div class="mode-toggle">
                  <button class="mini-btn active" data-edit-mode="ignite">⚡ 점화</button>
                  <button class="mini-btn" data-edit-mode="arrange">⇄ 재배치</button>
                </div>
              </div>
              <div class="inspector-body" data-inspector></div>
            </section>
          </aside>

          <!-- CENTER COLUMN: 5x5 Conduit Lattice + FX Canvas + Forge Drawer -->
          <section class="center-stage">
            <div class="board-toolbar">
              <div class="board-hint" data-board-hint>
                노드를 클릭해 에테르 펄스를 점화하세요 · 연출 중 클릭 시 다음 수 예약
              </div>
              <div class="solve-badge" data-solve-ms>엔진 계산: 0.00ms</div>
            </div>

            <div class="board-frame" data-board-frame>
              <div class="board-grid" data-board-grid></div>
              <canvas class="fx-canvas" data-fx-canvas></canvas>
              <div class="breath-banner hidden" data-breath-banner>에테르 수렴 · BREATH HOLD</div>
              <div class="detonate-banner hidden" data-detonate-banner></div>
            </div>

            <!-- Forge / Outcome Drawer (inline below board so player can click board directly!) -->
            <div class="forge-panel hidden" data-forge-panel></div>
          </section>

          <!-- RIGHT COLUMN: Live Chain Attribution + DAG Parallel Telemetry + Replay Scrubber -->
          <aside class="panel right-panel">
            <section class="card-section chain-header-card">
              <div class="chain-stats-row">
                <div class="stat-pill">
                  <span class="stat-k">CHAIN</span>
                  <strong class="stat-v" data-chain-step>0 / 0</strong>
                </div>
                <div class="stat-pill">
                  <span class="stat-k">DAG WAVE</span>
                  <strong class="stat-v" data-wave-info>0 / 0</strong>
                </div>
                <div class="stat-pill stat-parallel">
                  <span class="stat-k">동시 발동</span>
                  <strong class="stat-v" data-parallel-info>×1</strong>
                </div>
              </div>
              <div class="replay-bar hidden" data-replay-bar>
                <div class="replay-head">
                  <span class="replay-label" data-replay-label>직전 연쇄 타임라인</span>
                  <div class="replay-btns">
                    <button class="mini-btn" data-action="step-prev" title="이전 파동">◀</button>
                    <button class="mini-btn" data-action="rewind" title="처음부터 재생">↺</button>
                    <button class="mini-btn" data-action="step-next" title="다음 파동">▶</button>
                    <button class="mini-btn hidden" data-action="exit-replay">복귀</button>
                  </div>
                </div>
                <div class="wave-strip" data-wave-strip></div>
              </div>
            </section>

            <section class="card-section feed-section">
              <div class="section-head">
                <h2>실시간 효과 기여도</h2>
                <div class="feed-tabs">
                  <button class="mini-btn active" data-feed-tab="live">실시간</button>
                  <button class="mini-btn" data-feed-tab="summary">핵심 Top</button>
                </div>
              </div>
              <div class="feed-list" data-feed-list>
                <div class="empty-note">노드를 점화하면 각 효과가 점수를 얼마나 증폭했는지 파동(W) 단위로 표시됩니다.</div>
              </div>
            </section>
          </aside>
        </main>
      </div>
    `;

    const q = (sel) => this.root.querySelector(sel);
    this.els = {
      modeBadge: q('[data-mode-badge]'),
      roundDisplay: q('[data-round-display]'),
      turnsDisplay: q('[data-turns-display]'),
      shardsDisplay: q('[data-shards-display]'),
      phaseDisplay: q('[data-phase-display]'),
      reactorBanner: q('[data-reactor-banner]'),
      tierBadge: q('[data-tier-badge]'),
      scoreDisplay: q('[data-score-display]'),
      targetDisplay: q('[data-target-display]'),
      progressFill: q('[data-progress-fill]'),
      formulaBase: q('[data-formula-base]'),
      formulaMult: q('[data-formula-mult]'),
      formulaExp: q('[data-formula-exp]'),
      formulaYield: q('[data-formula-yield]'),
      oomPill: q('[data-oom-pill]'),
      demoCallout: q('[data-demo-callout]'),
      demoPreview: q('[data-demo-preview]'),
      modulesRack: q('[data-modules-rack]'),
      modCount: q('[data-mod-count]'),
      queueCard: q('[data-queue-card]'),
      queueInfo: q('[data-queue-info]'),
      inspector: q('[data-inspector]'),
      boardHint: q('[data-board-hint]'),
      solveMs: q('[data-solve-ms]'),
      boardFrame: q('[data-board-frame]'),
      boardGrid: q('[data-board-grid]'),
      fxCanvas: q('[data-fx-canvas]'),
      breathBanner: q('[data-breath-banner]'),
      detonateBanner: q('[data-detonate-banner]'),
      forgePanel: q('[data-forge-panel]'),
      chainStep: q('[data-chain-step]'),
      waveInfo: q('[data-wave-info]'),
      parallelInfo: q('[data-parallel-info]'),
      replayBar: q('[data-replay-bar]'),
      replayLabel: q('[data-replay-label]'),
      waveStrip: q('[data-wave-strip]'),
      feedList: q('[data-feed-list]'),
    };
    this.feedTab = 'live';
    this._createGridCells();
  }

  _createGridCells() {
    this.cellEls = [];
    this.els.boardGrid.innerHTML = '';
    for (let i = 0; i < CELL_COUNT; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lattice-cell empty';
      btn.dataset.cellIndex = String(i);
      this.els.boardGrid.appendChild(btn);
      this.cellEls.push(btn);
    }
  }

  _bindEvents() {
    this.root.addEventListener('click', (e) => {
      const spdBtn = e.target.closest('[data-speed]');
      if (spdBtn) {
        this.setSpeed(spdBtn.dataset.speed);
        return;
      }

      const editBtn = e.target.closest('[data-edit-mode]');
      if (editBtn) {
        this.editMode = editBtn.dataset.editMode;
        this.swapSourceCell = null;
        this._updateEditButtons();
        this._renderBoardCells();
        return;
      }

      const tabBtn = e.target.closest('[data-feed-tab]');
      if (tabBtn) {
        this.feedTab = tabBtn.dataset.feedTab;
        this.root.querySelectorAll('[data-feed-tab]').forEach((b) =>
          b.classList.toggle('active', b.dataset.feedTab === this.feedTab)
        );
        this._renderFeed(this.player.display);
        return;
      }

      const waveBtn = e.target.closest('[data-wave-jump]');
      if (waveBtn && this.lastRecord) {
        const wIdx = Number(waveBtn.dataset.waveJump);
        this.inspectWave(wIdx);
        return;
      }

      const actionEl = e.target.closest('[data-action]');
      if (actionEl) {
        this._handleAction(actionEl.dataset.action, actionEl);
        return;
      }

      const cellEl = e.target.closest('[data-cell-index]');
      if (cellEl) {
        const idx = Number(cellEl.dataset.cellIndex);
        this._handleCellClick(idx);
      }
    });

    this.root.addEventListener('contextmenu', (e) => {
      const cellEl = e.target.closest('[data-cell-index]');
      if (!cellEl) return;
      e.preventDefault();
      if (this.player.isPlaying) return;
      const idx = Number(cellEl.dataset.cellIndex);
      if (this.state.board[idx] && NODE_DEFS[this.state.board[idx].type].rotatable) {
        this.state = rotateCell(this.state, idx);
        this.synth.playUiTick(640);
        this.syncFromState(this.state);
      }
    });

    this.els.boardGrid.addEventListener('mouseover', (e) => {
      const cellEl = e.target.closest('[data-cell-index]');
      if (!cellEl) return;
      const idx = Number(cellEl.dataset.cellIndex);
      if (this.state.board[idx]) {
        this.selectedCell = idx;
        this._renderInspector();
      }
    });

    if (!this.headless && typeof window !== 'undefined') {
      window.addEventListener('resize', () => this.fx.resize());
      window.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
        if (e.key === '1') this.setSpeed('1x');
        else if (e.key === '2') this.setSpeed('2x');
        else if (e.key === '3') this.setSpeed('4x');
        else if (e.key === '4' || e.key === ' ') {
          if (this.player.isPlaying) {
            e.preventDefault();
            this.setSpeed('instant');
          }
        } else if (e.key === 'r' || e.key === 'R') {
          if (this.lastRecord) this.startRewindReplay();
        } else if (e.key === 'm' || e.key === 'M') {
          this._toggleMute();
        }
      });
    }
  }

  _handleAction(action, el) {
    switch (action) {
      case 'rewind':
        this.startRewindReplay();
        break;
      case 'exit-replay':
        this.player.stopReplayAndRestore();
        break;
      case 'step-prev':
        if (this.lastRecord) {
          const cur = this.player.display ? this.player.display.activeWaveIndex : this.lastRecord.schedule.waveCount - 1;
          this.inspectWave(Math.max(0, cur - 1));
        }
        break;
      case 'step-next':
        if (this.lastRecord) {
          const cur = this.player.display ? this.player.display.activeWaveIndex : -1;
          this.inspectWave(Math.min(this.lastRecord.schedule.waveCount - 1, cur + 1));
        }
        break;
      case 'mute':
        this._toggleMute();
        break;
      case 'cancel-queue':
        this.player.clearQueue();
        this._renderQueueCard();
        break;
      case 'load-demo':
      case 'reset-demo':
        this._resetToState(createDemoState());
        break;
      case 'new-run':
        this._resetToState(createInitialState(Math.floor(Date.now() % 1000000) || 20261224));
        break;
      case 'fire-demo':
        if (this.state.mode === 'demo' && this.state.phase === 'play' && this.state.demoTriggerCell !== null) {
          this.triggerIgnition(this.state.demoTriggerCell);
        }
        break;
      case 'rotate-selected':
        if (!this.player.isPlaying && this.selectedCell !== null) {
          this.state = rotateCell(this.state, this.selectedCell);
          this.synth.playUiTick(660);
          this.syncFromState(this.state);
        }
        break;
      case 'upgrade-selected':
        if (!this.player.isPlaying && this.state.phase === 'forge' && this.selectedCell !== null) {
          const next = upgradeCell(this.state, this.selectedCell);
          if (next !== this.state) {
            this.state = next;
            this.synth.playUiTick(780);
            this.syncFromState(this.state);
          }
        }
        break;
      case 'pick-blueprint': {
        const idx = Number(el.dataset.index);
        const bp = this.state.forge && this.state.forge.blueprints[idx];
        if (!bp) return;
        if (bp.kind === 'module') {
          this.state = pickBlueprint(this.state, idx);
          this.pendingPlaceOffer = null;
          this.synth.playUiTick(760);
          this.syncFromState(this.state);
        } else {
          // Allow clicking a board cell to place, or auto-place if clicking again
          if (this.pendingPlaceOffer && this.pendingPlaceOffer.kind === 'blueprint' && this.pendingPlaceOffer.index === idx) {
            this.state = pickBlueprint(this.state, idx, -1);
            this.pendingPlaceOffer = null;
            this.synth.playUiTick(720);
            this.syncFromState(this.state);
          } else {
            this.pendingPlaceOffer = { kind: 'blueprint', index: idx, nodeId: bp.id };
            this._renderForge();
            this._renderBoardCells();
          }
        }
        break;
      }
      case 'buy-offer': {
        const idx = Number(el.dataset.index);
        const offer = this.state.forge && this.state.forge.shopOffers[idx];
        if (!offer || offer.bought || this.state.shards < offer.cost) return;
        if (offer.kind === 'module') {
          this.state = buyShopOffer(this.state, idx);
          this.pendingPlaceOffer = null;
          this.synth.playUiTick(760);
          this.syncFromState(this.state);
        } else {
          if (this.pendingPlaceOffer && this.pendingPlaceOffer.kind === 'shop' && this.pendingPlaceOffer.index === idx) {
            this.state = buyShopOffer(this.state, idx, -1);
            this.pendingPlaceOffer = null;
            this.synth.playUiTick(720);
            this.syncFromState(this.state);
          } else {
            this.pendingPlaceOffer = { kind: 'shop', index: idx, nodeId: offer.id };
            this._renderForge();
            this._renderBoardCells();
          }
        }
        break;
      }
      case 'cancel-place':
        this.pendingPlaceOffer = null;
        this._renderForge();
        this._renderBoardCells();
        break;
      case 'reroll-forge':
        this.state = rerollForge(this.state);
        this.pendingPlaceOffer = null;
        this.synth.playUiTick(520);
        this.syncFromState(this.state);
        break;
      case 'next-round':
        this.pendingPlaceOffer = null;
        this.editMode = 'ignite';
        this.swapSourceCell = null;
        this.state = startNextRound(this.state);
        this.lastRecord = null;
        this.fx.clearAll();
        this.synth.playUiTick(680);
        this.syncFromState(this.state);
        break;
      default:
        break;
    }
  }

  _resetToState(newState) {
    this.player.isPlaying = false;
    this.player.isReplay = false;
    this.player.isPaused = false;
    this.player.queuedCell = null;
    this.player.record = null;
    this.player.display = null;
    this.state = newState;
    this.lastRecord = null;
    this.editMode = 'ignite';
    this.swapSourceCell = null;
    this.pendingPlaceOffer = null;
    this.selectedCell = newState.demoTriggerCell !== null ? newState.demoTriggerCell : (getValidIgnitionCells(newState)[0] ?? null);
    this.activeWaveCells.clear();
    this.activeModuleSlots.clear();
    this.fx.clearAll();
    this.syncFromState(this.state);
  }

  _toggleMute() {
    const muted = this.synth.toggleMute();
    const btn = this.root.querySelector('[data-action="mute"]');
    if (btn) btn.textContent = muted ? '🔇' : '🔊';
  }

  setSpeed(mode) {
    this.player.setSpeed(mode);
    this.root.querySelectorAll('[data-speed]').forEach((b) =>
      b.classList.toggle('active', b.dataset.speed === mode)
    );
  }

  _handleCellClick(cellIdx) {
    // 1. If actively playing a real chain -> QUEUE NEXT MOVE!
    if (this.player.isPlaying) {
      if (this.player.isReplay) {
        this.player.stopReplayAndRestore();
        return;
      }
      if (this.state.board[cellIdx]) {
        this.player.queueMove(cellIdx);
        this.synth.playUiTick(620);
        this._renderQueueCard();
        this._renderBoardCells();
      }
      return;
    }

    // 2. If Forge placement pending -> place node on clicked cell!
    if (this.state.phase === 'forge' && this.pendingPlaceOffer) {
      const p = this.pendingPlaceOffer;
      this.state = p.kind === 'blueprint'
        ? pickBlueprint(this.state, p.index, cellIdx)
        : buyShopOffer(this.state, p.index, cellIdx);
      this.pendingPlaceOffer = null;
      this.selectedCell = cellIdx;
      this.synth.playUiTick(740);
      this.syncFromState(this.state);
      return;
    }

    // 3. Arrange / Swap mode (available in play or forge!)
    if (this.editMode === 'arrange' || this.state.phase === 'forge') {
      if (this.swapSourceCell === null) {
        if (this.state.board[cellIdx]) {
          this.swapSourceCell = cellIdx;
          this.selectedCell = cellIdx;
          this.synth.playUiTick(520);
          this._renderBoardCells();
          this._renderInspector();
        }
      } else if (this.swapSourceCell === cellIdx) {
        this.swapSourceCell = null;
        this._renderBoardCells();
      } else {
        this.state = swapCells(this.state, this.swapSourceCell, cellIdx);
        this.selectedCell = cellIdx;
        this.swapSourceCell = null;
        this.synth.playUiTick(660);
        this.syncFromState(this.state);
      }
      return;
    }

    // 4. Default Play Mode -> IGNITE!
    if (this.state.phase === 'play' && this.state.board[cellIdx] && this.state.turnsLeft > 0) {
      this.selectedCell = cellIdx;
      this.triggerIgnition(cellIdx);
    }
  }

  // Executes pure synchronous engine resolution (~0.5ms) and launches playback
  triggerIgnition(cellIdx) {
    if (this.player.isPlaying) return false;
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    const resolution = resolveIgnition(this.state, cellIdx);
    const solveMs = typeof performance !== 'undefined' ? performance.now() - t0 : 0;
    if (!resolution.valid) return false;

    const record = createChainRecord(resolution, solveMs);
    this.lastRecord = record;
    // Commit real engine nextState immediately in memory; display plays out prevState -> nextState
    this.state = resolution.nextState;
    this.previewVersion += 1;
    this.hoverPreviewCache.clear();
    this.activeWaveCells.clear();
    this.activeModuleSlots.clear();
    this.fx.clearAll();
    this.els.solveMs.textContent = `엔진 계산: ${solveMs.toFixed(2)}ms · ${record.events.length}단계`;

    this.els.breathBanner.classList.add('hidden');
    this.els.detonateBanner.classList.add('hidden');
    this.els.forgePanel.classList.add('hidden');
    this.els.demoCallout.classList.add('hidden');
    this.lastRenderedWave = -2;

    this.player.start(record, { isReplay: false });
    if (!this.headless) {
      this._renderWaveStrip(record, -1);
    }
    return true;
  }

  startRewindReplay() {
    if (!this.lastRecord) return;
    if (this.player.isPlaying && !this.player.isReplay) return;
    this.fx.clearAll();
    this.activeWaveCells.clear();
    this.activeModuleSlots.clear();
    this.els.breathBanner.classList.add('hidden');
    this.els.detonateBanner.classList.add('hidden');
    this.els.forgePanel.classList.add('hidden');

    // If user currently sits on Instant, drop to 1x when explicitly hitting Rewind so they actually watch it!
    if (this.player.speedMode === 'instant') {
      this.setSpeed('1x');
    }
    this.player.start(this.lastRecord, { isReplay: true });
    this._renderWaveStrip(this.lastRecord, 0);
  }

  inspectWave(waveIdx) {
    if (!this.lastRecord) return;
    if (this.player.isPlaying && !this.player.isReplay) return;
    const snap = this.player.seekToWave(this.lastRecord, waveIdx);
    if (!snap) return;
    const wave = this.lastRecord.schedule.waves[waveIdx];
    this.activeWaveCells = new Set(wave.events.map((e) => e.cell).filter((c) => c !== null && c !== undefined));
    this.activeModuleSlots = new Set(wave.events.map((e) => e.moduleSlot).filter((m) => m !== null && m !== undefined));
    this.fx.drawStaticInspectWave(wave);
    this._renderPlaybackState(snap);
  }

  _handleWave(wave, snap, { isInstantFlush }) {
    if (this.headless) return;
    this.activeWaveCells = new Set(
      wave.events.map((e) => e.cell).filter((c) => c !== null && c !== undefined)
    );
    this.activeModuleSlots = new Set(
      wave.events.map((e) => e.moduleSlot).filter((m) => m !== null && m !== undefined)
    );

    const scoreFmt = formatScore(snap.display.projectedTurnScore);

    if (isInstantFlush) {
      if (wave.phase === 'detonate') {
        this.synth.playInstantSnap(scoreFmt.tier);
        this.fx.triggerDetonationBurst();
      }
    } else {
      this.synth.playWave(wave, this.player.getSpeedMultiplier(), scoreFmt.tier);
      this.fx.spawnWaveFx(wave, this.player.getSpeedMultiplier(), snap.display.cellHeat);
    }

    // Breath & Detonate Banners
    if (wave.phase === 'breath' && !isInstantFlush) {
      this.els.breathBanner.classList.remove('hidden');
      this.els.detonateBanner.classList.add('hidden');
      this.els.boardFrame.classList.add('is-breathing');
    } else if (wave.phase === 'detonate') {
      this.els.breathBanner.classList.add('hidden');
      this.els.boardFrame.classList.remove('is-breathing');
      if (!isInstantFlush) {
        const yFmt = formatScore(snap.record.summary.turnYield);
        this.els.detonateBanner.innerHTML = `<span class="det-tag">CORE DETONATION</span><span class="det-val">+${yFmt.text}</span>`;
        this.els.detonateBanner.classList.remove('hidden');
      }
    } else if (wave.phase === 'epilogue') {
      this.els.breathBanner.classList.add('hidden');
      this.els.detonateBanner.classList.add('hidden');
      this.els.boardFrame.classList.remove('is-breathing');
    }

    this.lastRenderedWave = wave.waveIndex;
    this._renderPlaybackState(snap);
  }

  _handlePlaybackComplete(record, { isReplay, queuedCell }) {
    this.els.breathBanner.classList.add('hidden');
    this.els.detonateBanner.classList.add('hidden');
    this.els.boardFrame.classList.remove('is-breathing');
    this.activeWaveCells.clear();
    this.activeModuleSlots.clear();

    // Always restore exact real engine state to DOM after playback or replay ends
    this.syncFromState(this.state, { keepFeed: true });

    // Auto-execute queued move if valid in the post-chain state!
    if (!isReplay && queuedCell !== null && queuedCell !== undefined) {
      if (this.state.phase === 'play' && this.state.turnsLeft > 0 && this.state.board[queuedCell]) {
        this.triggerIgnition(queuedCell);
      }
    }
  }

  _startLoop() {
    this.lastFrameTime = performance.now();
    const step = (now) => {
      const dt = Math.min(80, Math.max(0, now - this.lastFrameTime));
      this.lastFrameTime = now;
      if (this.player.isPlaying) {
        this.player.tick(dt);
      }
      this.fx.render(dt);
      this.rafId = requestAnimationFrame(step);
    };
    this.rafId = requestAnimationFrame(step);
  }

  destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  // === RENDER HELPERS (Purely reflects engine state OR playback display snapshot) ===

  _getDryRunPreview(cellIdx) {
    if (this.state.phase !== 'play' || !this.state.board[cellIdx]) return null;
    const key = `${this.previewVersion}_${cellIdx}`;
    if (this.hoverPreviewCache.has(key)) return this.hoverPreviewCache.get(key);
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    const res = resolveIgnition(this.state, cellIdx);
    const ms = typeof performance !== 'undefined' ? performance.now() - t0 : 0;
    const info = res.valid ? { steps: res.events.length, ms, yield: res.summary.turnYield } : null;
    this.hoverPreviewCache.set(key, info);
    return info;
  }

  _renderScoreDisplay(roundScore, targetScore, base, mult, exp, projected) {
    const sFmt = formatScore(roundScore);
    const tFmt = formatScore(targetScore);

    this.els.scoreDisplay.innerHTML = sFmt.html;
    this.els.scoreDisplay.dataset.canonical = sFmt.canonical;
    this.els.scoreDisplay.dataset.plainText = sFmt.text;
    this.els.scoreDisplay.className = `score-value ${sFmt.tierInfo.id}`;

    this.els.tierBadge.textContent = sFmt.tierInfo.badge;
    this.els.tierBadge.className = `tier-badge ${sFmt.tierInfo.id}`;

    this.els.targetDisplay.innerHTML = tFmt.html;
    this.els.targetDisplay.dataset.canonical = tFmt.canonical;
    this.els.targetDisplay.dataset.plainText = tFmt.text;

    const pct = Math.round(bnRatioLog(roundScore, targetScore) * 1000) / 10;
    this.els.progressFill.style.width = `${Math.min(100, pct)}%`;
    this.els.reactorBanner.classList.toggle('tier-singularity', sFmt.tier >= 5 || formatScore(projected).tier >= 5);

    this.els.formulaBase.textContent = formatCompactChannel(base);
    this.els.formulaMult.textContent = formatCompactChannel(mult);
    this.els.formulaExp.textContent = Number(exp).toFixed(2);
    const pFmt = formatScore(projected, { compact: true });
    this.els.formulaYield.innerHTML = pFmt.html;
    this.els.formulaYield.className = `yield-val ${pFmt.tierInfo.id}`;

    const curOom = Math.max(sFmt.oom, pFmt.oom);
    const tgtOom = Math.max(2, Math.floor(bnLog10(targetScore)));
    this.els.oomPill.textContent = `10^${curOom} / 10^${tgtOom}`;
  }

  _renderPlaybackState(snap) {
    if (!snap || !snap.display) return;
    const d = snap.display;
    const rec = snap.record;

    this.els.roundDisplay.textContent = String(d.round);
    this.els.turnsDisplay.textContent = String(d.turnsLeft);
    this.els.shardsDisplay.textContent = String(d.shards);
    this.els.phaseDisplay.textContent = snap.isReplay ? 'REPLAY' : d.phase.toUpperCase();

    this._renderScoreDisplay(d.roundScore, d.targetScore, d.base, d.mult, d.exp, d.projectedTurnScore);

    this.els.chainStep.textContent = `${d.firedEvents} / ${d.totalEvents}`;
    const wDisplay = Math.max(0, d.activeWaveIndex + 1);
    this.els.waveInfo.textContent = `${wDisplay} / ${rec.schedule.waveCount}`;
    const parCount = d.activeWaveEvents ? d.activeWaveEvents.length : 1;
    this.els.parallelInfo.textContent = `×${Math.max(1, parCount)}`;
    this.els.parallelInfo.parentElement.classList.toggle('is-burst', parCount >= 2);

    this._renderModulesRack();
    this._renderBoardCells(d);
    this._renderQueueCard();
    this._renderReplayBar(rec, d.activeWaveIndex, snap.isReplay);
    this._renderFeed(d);
  }

  syncFromState(state, { keepFeed = false } = {}) {
    this.state = state;
    this.previewVersion += 1;
    this.hoverPreviewCache.clear();

    this.els.modeBadge.textContent = state.mode === 'demo' ? 'DEMO 60+' : 'RUN';
    this.els.modeBadge.classList.toggle('is-demo', state.mode === 'demo');

    this.els.roundDisplay.textContent = String(state.round);
    this.els.turnsDisplay.textContent = String(state.turnsLeft);
    this.els.shardsDisplay.textContent = String(state.shards);
    this.els.phaseDisplay.textContent = state.phase.toUpperCase();

    const baseVal = this.lastRecord ? this.lastRecord.summary.base : { m: (20 + state.round * 5) / 10, e: 1 };
    const multVal = this.lastRecord ? this.lastRecord.summary.mult : { m: 1, e: 0 };
    const expVal = this.lastRecord ? this.lastRecord.summary.exp : 1.0;
    const yieldVal = this.lastRecord ? this.lastRecord.summary.turnYield : baseVal;

    this._renderScoreDisplay(state.roundScore, state.targetScore, baseVal, multVal, expVal, yieldVal);

    this.els.boardFrame.classList.toggle('is-compact', state.phase === 'forge');
    if (this.headless) {
      // Minimal fast DOM sync for verification readout checks (updates exact displayed numbers without SVG churn)
      return;
    }

    // Demo callout banner
    const showDemo = state.mode === 'demo' && state.phase === 'play';
    this.els.demoCallout.classList.toggle('hidden', !showDemo);
    if (showDemo && state.demoTriggerCell !== null) {
      const prev = this._getDryRunPreview(state.demoTriggerCell);
      if (prev) {
        const yText = formatScore(prev.yield).text;
        this.els.demoPreview.textContent = `엔진 즉시 예측: ${prev.steps}단계 연쇄 · 예상 점수 ${yText} (로직 계산 ${prev.ms.toFixed(2)}ms)`;
        const fireBtn = this.root.querySelector('[data-action="fire-demo"]');
        if (fireBtn) fireBtn.textContent = `⚡ ${prev.steps}단계 데모 연쇄 발동`;
      }
    }

    // Rewind button enablement
    const rwBtn = this.root.querySelector('[data-action="rewind"]');
    if (rwBtn) rwBtn.disabled = !this.lastRecord;

    if (this.lastRecord) {
      this.els.chainStep.textContent = `${this.lastRecord.events.length} / ${this.lastRecord.events.length}`;
      this.els.waveInfo.textContent = `${this.lastRecord.schedule.waveCount} / ${this.lastRecord.schedule.waveCount}`;
      this.els.parallelInfo.textContent = `최대 ×${this.lastRecord.schedule.maxConcurrency}`;
      this._renderReplayBar(this.lastRecord, this.lastRecord.schedule.waveCount - 1, false);
    } else {
      this.els.chainStep.textContent = '0 / 0';
      this.els.waveInfo.textContent = '0 / 0';
      this.els.parallelInfo.textContent = '×1';
      this.els.replayBar.classList.add('hidden');
    }

    this._updateEditButtons();
    this._renderModulesRack();
    this._renderBoardCells(null);
    this._renderInspector();
    this._renderQueueCard();
    this._renderForge();

    if (!keepFeed && !this.lastRecord) {
      this.els.feedList.innerHTML =
        '<div class="empty-note">노드를 점화하면 각 효과가 점수를 얼마나 증폭했는지 파동(W) 단위로 표시됩니다.</div>';
    } else if (this.lastRecord && this.player.display) {
      this._renderFeed(this.player.display);
    }

    if (!this.headless) {
      this.fx.resize();
    }
  }

  _updateEditButtons() {
    this.root.querySelectorAll('[data-edit-mode]').forEach((b) =>
      b.classList.toggle('active', b.dataset.editMode === this.editMode)
    );
    if (this.state.phase === 'forge') {
      this.els.boardHint.textContent = this.pendingPlaceOffer
        ? `배치할 보드 칸을 클릭하세요 (${NODE_DEFS[this.pendingPlaceOffer.nodeId].name})`
        : '정비 단계: 보드 두 칸을 클릭해 위치 교체 · 우클릭으로 회전 · 클릭 후 업그레이드 가능';
    } else if (this.editMode === 'arrange') {
      this.els.boardHint.textContent = '재배치 모드: 두 칸을 차례로 클릭해 위치 교체 · 우클릭으로 방향 회전';
    } else {
      this.els.boardHint.textContent = '점화 모드: 노드를 클릭해 연쇄 시작 · 연출 중 다른 노드 클릭 시 다음 수 예약';
    }
  }

  _renderModulesRack() {
    const mods = this.state.modules;
    this.els.modCount.textContent = `${mods.length} / ${MAX_MODULES}`;
    let html = '';
    for (let i = 0; i < MAX_MODULES; i++) {
      const modId = mods[i];
      if (modId) {
        const def = MODULE_DEFS[modId];
        const active = this.activeModuleSlots.has(i) ? 'is-firing' : '';
        html += `
          <div class="module-slot filled ${active}" title="${def.name}: ${def.desc}">
            <div class="mod-icon">${renderEffectIcon(modId, 18)}</div>
            <div class="mod-text">
              <div class="mod-name">${def.shortName}</div>
              <div class="mod-desc">${def.desc}</div>
            </div>
          </div>`;
      } else {
        html += `<div class="module-slot empty"><span>빈 모듈 슬롯</span></div>`;
      }
    }
    this.els.modulesRack.innerHTML = html;
  }

  _renderBoardCells(playDisplay = null) {
    const board = this.player.isPlaying && this.player.record ? this.player.record.prevState.board : this.state.board;
    const queued = this.player.queuedCell;

    for (let i = 0; i < CELL_COUNT; i++) {
      const el = this.cellEls[i];
      const node = board[i];
      const isActive = this.activeWaveCells.has(i);
      const isQueued = queued === i;
      const isSelected = this.selectedCell === i;
      const isSwapSrc = this.swapSourceCell === i;
      const isDemoOrigin =
        this.state.mode === 'demo' &&
        this.state.phase === 'play' &&
        !this.player.isPlaying &&
        this.state.demoTriggerCell === i;
      const isPlaceTarget = Boolean(this.pendingPlaceOffer);

      if (!node) {
        el.className = `lattice-cell empty${isPlaceTarget ? ' place-target' : ''}${isSwapSrc ? ' swap-src' : ''}`;
        el.innerHTML = isPlaceTarget ? '<span class="place-plus">+</span>' : '<span class="cell-dot"></span>';
        continue;
      }

      const def = NODE_DEFS[node.type];
      const heat = playDisplay ? playDisplay.cellHeat[i] : 0;
      const ch = playDisplay ? playDisplay.cellCharges[i] : 0;
      const chMax = playDisplay ? playDisplay.cellChargeMax[i] : 0;
      const arrow = def.rotatable ? DIRS[node.dir].arrow : '✦';

      el.className = [
        'lattice-cell',
        `cat-${def.category}`,
        isActive ? 'is-firing' : '',
        isQueued ? 'is-queued' : '',
        isSelected ? 'is-selected' : '',
        isSwapSrc ? 'swap-src' : '',
        isDemoOrigin ? 'demo-origin' : '',
        isPlaceTarget ? 'place-target' : '',
        heat > 0 ? 'has-heat' : '',
      ]
        .filter(Boolean)
        .join(' ');

      const dirClass = def.rotatable ? `dir-pip dir-${node.dir}` : 'dir-pip dir-omni';

      el.innerHTML = `
        <span class="${dirClass}">${arrow}</span>
        <span class="cell-lvl">Lv${node.level}</span>
        ${heat > 0 ? `<span class="cell-heat">🔥${heat}</span>` : ''}
        ${node.overclock > 0 ? `<span class="cell-oc">+${node.overclock}</span>` : ''}
        ${chMax > 0 && ch > 0 ? `<span class="cell-charge">${ch}/${chMax}</span>` : ''}
        ${isQueued ? '<span class="queued-tag">NEXT</span>' : ''}
        <div class="cell-icon">${renderEffectIcon(node.type, 24)}</div>
        <div class="cell-name">${def.shortName}</div>
      `;
    }
  }

  _renderQueueCard() {
    const q = this.player.queuedCell;
    if (q === null || q === undefined || !this.state.board[q]) {
      this.els.queueCard.classList.add('hidden');
      return;
    }
    const def = NODE_DEFS[this.state.board[q].type];
    const { r, c } = cellToRC(q);
    this.els.queueCard.classList.remove('hidden');
    this.els.queueInfo.innerHTML = `
      <span class="q-badge">NEXT</span>
      <strong>${def.name}</strong>
      <span class="q-pos">(${r + 1}, ${c + 1})</span>
    `;
  }

  _renderInspector() {
    const cell = this.selectedCell;
    const node = cell !== null && cell !== undefined ? this.state.board[cell] : null;
    if (!node) {
      this.els.inspector.innerHTML = '<div class="empty-note">보드 위 노드에 마우스를 올리면 상세 효과와 시너지를 볼 수 있습니다.</div>';
      return;
    }
    const def = NODE_DEFS[node.type];
    const col = CATEGORY_COLORS[def.category];
    const { r, c } = cellToRC(cell);
    const prev = !this.player.isPlaying && this.state.phase === 'play' ? this._getDryRunPreview(cell) : null;
    const upgCost = getUpgradeCost(node);
    const canUpg = this.state.phase === 'forge' && node.level < MAX_NODE_LEVEL && this.state.shards >= upgCost;

    this.els.inspector.innerHTML = `
      <div class="insp-head">
        <div class="insp-icon" style="color:${col.main};background:${col.bg}">${renderEffectIcon(node.type, 24)}</div>
        <div>
          <div class="insp-name">${def.name} <span class="insp-lvl">Lv.${node.level}</span></div>
          <div class="insp-meta">${col.label} · (${r + 1},${c + 1}) · 방향 ${def.rotatable ? DIRS[node.dir].arrow : '전방위'}${node.overclock ? ` · 촉매 +${node.overclock}` : ''}</div>
        </div>
      </div>
      <p class="insp-desc">${def.desc}</p>
      <div class="insp-syn">시너지: <span>${def.synergy}</span></div>
      ${
        prev
          ? `<div class="insp-preview">⚡ 점화 시 예상: <strong>${prev.steps}단계 연쇄</strong> · ${formatScore(prev.yield, { compact: true }).text} <em>(${prev.ms.toFixed(2)}ms)</em></div>`
          : ''
      }
      <div class="insp-actions">
        ${def.rotatable ? '<button class="mini-btn" data-action="rotate-selected">↻ 회전 (우클릭)</button>' : ''}
        ${
          this.state.phase === 'forge' && node.level < MAX_NODE_LEVEL
            ? `<button class="mini-btn ${canUpg ? 'btn-accent' : ''}" data-action="upgrade-selected" ${canUpg ? '' : 'disabled'}>▲ 강화 (◆${upgCost})</button>`
            : ''
        }
      </div>
    `;
  }

  _renderReplayBar(record, activeWaveIdx, isReplay) {
    this.els.replayBar.classList.remove('hidden');
    const exitBtn = this.root.querySelector('[data-action="exit-replay"]');
    if (exitBtn) exitBtn.classList.toggle('hidden', !isReplay);
    this.els.replayLabel.textContent = isReplay
      ? `되감기 재생 중 · W${Math.max(1, activeWaveIdx + 1)}/${record.schedule.waveCount}`
      : `직전 연쇄 타임라인 (${record.schedule.parallelWaveCount}개 병렬 파동)`;
    this._renderWaveStrip(record, activeWaveIdx);
  }

  _renderWaveStrip(record, activeWaveIdx) {
    const waves = record.schedule.waves;
    const maxC = Math.max(1, record.schedule.maxConcurrency);
    let html = '';
    for (let i = 0; i < waves.length; i++) {
      const w = waves[i];
      const hPct = w.phase === 'breath' ? 28 : w.phase === 'detonate' ? 100 : Math.max(24, Math.round((w.events.length / maxC) * 100));
      const cls = [
        'wave-bar',
        `phase-${w.phase}`,
        w.isParallel ? 'is-par' : '',
        i === activeWaveIdx ? 'is-cur' : i < activeWaveIdx ? 'is-done' : '',
      ]
        .filter(Boolean)
        .join(' ');
      html += `<button type="button" class="${cls}" data-wave-jump="${i}" style="height:${hPct}%" title="Wave ${i + 1}: ${w.events.length}개 사건 (${w.phase})"></button>`;
    }
    this.els.waveStrip.innerHTML = html;
  }

  _renderFeed(display) {
    if (!display) return;
    if (this.feedTab === 'summary') {
      const rows = Array.from(display.contribByEffect.values()).sort((a, b) => {
        const scoreA = a.expAdded * 100 + (a.expMultiplied - 1) * 300 + Math.log10(Math.max(1, a.multProduct)) * 20 + Math.log10(Math.max(1, a.finalMult)) * 25 + a.count;
        const scoreB = b.expAdded * 100 + (b.expMultiplied - 1) * 300 + Math.log10(Math.max(1, b.multProduct)) * 20 + Math.log10(Math.max(1, b.finalMult)) * 25 + b.count;
        return scoreB - scoreA;
      });

      if (rows.length === 0) {
        this.els.feedList.innerHTML = '<div class="empty-note">아직 집계된 효과 기여가 없습니다.</div>';
        return;
      }

      this.els.feedList.innerHTML = rows
        .slice(0, 14)
        .map((r) => {
          const col = (CATEGORY_COLORS[r.category] || CATEGORY_COLORS.chain).main;
          const chips = [];
          if (r.expMultiplied > 1.001) chips.push(`×${r.expMultiplied.toFixed(2)} EXP`);
          if (r.expAdded > 0.001) chips.push(`+${r.expAdded.toFixed(2)} EXP`);
          if (r.multProduct > 1.001) {
            chips.push(r.multProduct >= 1000 ? `×${r.multProduct.toExponential(1)} MULT` : `×${r.multProduct.toFixed(1)} MULT`);
          }
          if (r.finalMult > 1.001) chips.push(`×${r.finalMult >= 1000 ? r.finalMult.toExponential(1) : r.finalMult.toFixed(1)} 최종`);
          if (r.baseAdded && r.baseAdded.m > 0) chips.push(`+${formatCompactChannel(r.baseAdded)} BASE`);
          return `
            <div class="feed-item" style="border-left-color:${col}">
              <div class="feed-top">
                <span class="feed-name">${r.effectName}</span>
                <span class="feed-cnt">×${r.count}회</span>
              </div>
              <div class="feed-delta" style="color:${col}">${chips.join(' · ') || '연쇄 중계'}</div>
            </div>`;
        })
        .join('');
      return;
    }

    // Live Attribution Feed (most recent at top so fast cascades stay easy to read!)
    const feed = display.feed;
    const timing = this.player.record ? this.player.record.schedule.eventTiming : null;
    if (!feed || feed.length === 0) return;

    const latest = feed.slice(-20).reverse();
    this.els.feedList.innerHTML = latest
      .map((ev) => {
        const col = (CATEGORY_COLORS[ev.category] || CATEGORY_COLORS.chain).main;
        const tInfo = timing ? timing.get(ev.id) : null;
        const wTag = tInfo ? `W${tInfo.waveIndex + 1}` : '';
        const isDepMerge = ev.deps && ev.deps.length >= 2 && (ev.kind === 'FUSION' || ev.kind === 'SUPERNOVA');
        return `
          <div class="feed-item ${isDepMerge ? 'feed-merge' : ''}" style="border-left-color:${col}">
            <div class="feed-top">
              <span class="feed-w">${wTag}</span>
              <span class="feed-name">${ev.effectName}</span>
              ${isDepMerge ? '<span class="merge-tag">합류</span>' : ''}
            </div>
            <div class="feed-delta" style="color:${col}">${ev.delta.label || ev.kind}</div>
          </div>`;
      })
      .join('');
  }

  _renderForge() {
    const phase = this.state.phase;
    if (phase === 'play') {
      this.els.forgePanel.classList.add('hidden');
      return;
    }

    this.els.forgePanel.classList.remove('hidden');

    if (phase === 'victory') {
      const peakFmt = formatScore(this.state.peakScore);
      const roundFmt = formatScore(this.state.roundScore);
      this.els.forgePanel.innerHTML = `
        <div class="outcome-card outcome-victory">
          <div class="outcome-badge">SINGULARITY ACHIEVED</div>
          <h2>${this.state.mode === 'demo' ? '60+ 연쇄 & 1e30 특이점 돌파 완료!' : '10라운드 완전 정복 · 특이점 돌파!'}</h2>
          <p>최종 점수 <strong>${roundFmt.text}</strong> · 최고 연쇄 <strong>${this.state.bestChain}단계</strong> · 최대 단일 출력 <strong>${peakFmt.text}</strong></p>
          <div class="outcome-actions">
            <button class="primary-btn" data-action="rewind">↺ 직전 연쇄 다시 보기</button>
            ${this.state.mode === 'demo' ? '<button class="util-btn" data-action="reset-demo">데모 보드 리셋</button>' : ''}
            <button class="util-btn" data-action="new-run">1라운드부터 새 게임</button>
          </div>
        </div>`;
      return;
    }

    if (phase === 'gameover') {
      const roundFmt = formatScore(this.state.roundScore);
      const tgtFmt = formatScore(this.state.targetScore);
      this.els.forgePanel.innerHTML = `
        <div class="outcome-card outcome-over">
          <div class="outcome-badge">CIRCUIT EXHAUSTED</div>
          <h2>라운드 ${this.state.round} 목표 미달 (${roundFmt.text} / ${tgtFmt.text})</h2>
          <p>최고 연쇄 <strong>${this.state.bestChain}단계</strong> · 방향 회전과 분광·첨탑 조합으로 다시 도전하세요.</p>
          <div class="outcome-actions">
            <button class="primary-btn" data-action="new-run">새 게임 시작</button>
            <button class="util-btn" data-action="rewind">↺ 직전 연쇄 되감기</button>
          </div>
        </div>`;
      return;
    }

    // Forge Phase (between rounds 1..9)
    const forge = this.state.forge;
    const nextRound = Math.min(MAX_ROUNDS, this.state.round + 1);
    const nextTargetFmt = formatScore(ROUND_TARGETS[nextRound - 1]);

    const renderOfferCard = (item, idx, kind) => {
      const isMod = item.kind === 'module';
      const def = isMod ? MODULE_DEFS[item.id] : NODE_DEFS[item.id];
      const col = CATEGORY_COLORS[def.category];
      const isSelectedPlace =
        this.pendingPlaceOffer && this.pendingPlaceOffer.kind === kind && this.pendingPlaceOffer.index === idx;
      const disabled =
        (kind === 'blueprint' && forge.blueprintPicked) ||
        (kind === 'shop' && (item.bought || this.state.shards < item.cost)) ||
        (isMod && (this.state.modules.length >= MAX_MODULES || this.state.modules.includes(item.id)));

      const act = kind === 'blueprint' ? 'pick-blueprint' : 'buy-offer';
      const priceLabel = kind === 'blueprint' ? '무료' : item.bought ? '구매됨' : `◆ ${item.cost}`;

      return `
        <button type="button" class="offer-card ${isSelectedPlace ? 'is-pending' : ''}" data-action="${act}" data-index="${idx}" ${disabled ? 'disabled' : ''}>
          <div class="offer-top">
            <span class="offer-icon" style="color:${col.main}">${renderEffectIcon(item.id, 18)}</span>
            <span class="offer-name">${def.name}</span>
            <span class="offer-price">${priceLabel}</span>
          </div>
          <div class="offer-desc">${def.desc}</div>
          ${isSelectedPlace ? '<div class="offer-hint">보드 칸 클릭 배치 (다시 클릭 시 자동 배치)</div>' : ''}
        </button>`;
    };

    this.els.forgePanel.innerHTML = `
      <div class="forge-header">
        <div>
          <span class="forge-tag">ROUND ${this.state.round} CLEARED</span>
          <h3>에테르 공방 · 회로 확장 (보유 샤드 ◆${this.state.shards})</h3>
        </div>
        <div class="forge-head-actions">
          ${this.pendingPlaceOffer ? '<button class="mini-btn" data-action="cancel-place">배치 취소</button>' : ''}
          <button class="util-btn" data-action="reroll-forge" ${this.state.shards < forge.rerollCost ? 'disabled' : ''}>↻ 상점 갱신 (◆${forge.rerollCost})</button>
          <button class="primary-btn" data-action="next-round">라운드 ${nextRound} 시작 (목표 ${nextTargetFmt.text}) →</button>
        </div>
      </div>

      <div class="forge-body">
        <div class="forge-group">
          <div class="forge-subhead">1. 무료 설계도 1종 선택 ${forge.blueprintPicked ? '<em>(선택 완료)</em>' : ''}</div>
          <div class="offers-grid">
            ${forge.blueprints.map((b, i) => renderOfferCard(b, i, 'blueprint')).join('')}
          </div>
        </div>
        <div class="forge-group">
          <div class="forge-subhead">2. 에테르 상점 (노드 구매 · 보드 클릭 시 위치 교체/강화)</div>
          <div class="offers-grid offers-grid-4">
            ${forge.shopOffers.map((o, i) => renderOfferCard(o, i, 'shop')).join('')}
          </div>
        </div>
      </div>
    `;
  }
}
