// Reactive Factory HUD, Objective Strip, Build Toolbar, Machine Inspector & Recipe Picker,
// Bottleneck Diagnosis Panel, Tech Tree Modal, Save/Load, and Rocket Launch Victory Overlay.

import {
  BUILDINGS, TOOLBAR_ORDER, ITEMS, ITEM_COUNT, RECIPES, TECHS, TECH_BY_ID,
  STATUS_INFO, STATUS_WORKING, DIR_NAMES, WORK_SCALE, ROCKET_PARTS_REQUIRED,
  ITEM_IRON_PLATE, ITEM_COPPER_PLATE, ITEM_RED_SCIENCE,
  ENT_BELT, ENT_UG_IN, ENT_UG_OUT, ENT_FAST_UG_IN, ENT_FAST_UG_OUT,
  ENT_SPLITTER, ENT_FAST_SPLITTER, ENT_FAST_BELT, ENT_INSERTER, ENT_FAST_INSERTER,
  ENT_MINER, ENT_FURNACE, ENT_ASSEMBLER, ENT_GENERATOR, ENT_POLE, ENT_LAB, ENT_SILO,
  ENT_CHEST, ENT_LANDING_POD,
} from './constants.js';
import { getBottleneckReport, serializeWorld, deserializeWorld } from './simulation.js';

const SAVE_STORAGE_KEY = 'belt_factory_save_v1';

function buildingIconKey(type) {
  const def = BUILDINGS[type];
  if (!def) return 'white';
  if (def.isSplitter) return def.speed > 8 ? 'belt2_splitter' : 'belt1_splitter';
  if (def.isUG) return `${def.speed > 8 ? 'belt2' : 'belt1'}_ug_${def.ugDir}`;
  if (def.isBelt) return `${def.speed > 8 ? 'belt2' : 'belt1'}_straight_0`;
  if (def.isInserter) return `${type === ENT_FAST_INSERTER ? 'ins2' : 'ins1'}_base`;
  return type;
}

export class FactoryUI {
  constructor(world, renderer, editor, sound, atlas, hooks) {
    this.world = world;
    this.renderer = renderer;
    this.editor = editor;
    this.sound = sound;
    this.atlas = atlas;
    this.hooks = hooks; // { onLoadWorld, onTogglePause, onSetSpeed, onResetGame, isDemo }

    this.selectedEnt = null;
    this.techModalOpen = false;
    this.showPerf = !!hooks.isDemo;
    this.victoryShown = false;
    this.toastTimer = null;

    this._buildDOM();
    this._renderToolbar();
    this.refreshFast(60, 0.2);
  }

  setWorld(newWorld) {
    this.world = newWorld;
    this.selectedEnt = null;
    this.victoryShown = false;
    this._renderToolbar();
    this._renderInspector();
    this._renderTechModal();
  }

  showToast(msg) {
    this.elToast.textContent = msg;
    this.elToast.classList.add('visible');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.elToast.classList.remove('visible');
    }, 2400);
  }

  onSelectEntity(ent) {
    this.selectedEnt = ent;
    this._renderInspector();
  }

  onToolChange() {
    this._updateToolbarSelection();
  }

  onUndoRedoChange(canUndo, canRedo) {
    this.btnUndo.disabled = !canUndo;
    this.btnRedo.disabled = !canRedo;
  }

  toggleBottleneck() {
    this.renderer.bottleneckMode = !this.renderer.bottleneckMode;
    this.btnBottleneck.classList.toggle('active-alert', this.renderer.bottleneckMode);
    this.elBottleneckPanel.classList.toggle('hidden', !this.renderer.bottleneckMode);
    this.sound.playRotate();
    if (this.renderer.bottleneckMode) this._renderBottleneckPanel();
    this.showToast(this.renderer.bottleneckMode ? '병목 오버레이 켜짐 (B)' : '병목 오버레이 꺼짐');
  }

  toggleTechModal() {
    this.techModalOpen = !this.techModalOpen;
    this.elTechModal.classList.toggle('hidden', !this.techModalOpen);
    if (this.techModalOpen) this._renderTechModal();
  }

  togglePerf() {
    this.showPerf = !this.showPerf;
    this.elPerf.classList.toggle('hidden', !this.showPerf);
  }

  _buildDOM() {
    const hud = document.getElementById('hud');
    hud.innerHTML = `
      <!-- Top Bar -->
      <div class="hud-top">
        <div class="hud-top-left">
          <div class="goal-strip" id="goal-strip" title="클릭하면 추천 건물을 바로 선택해요">
            <span class="goal-badge">목표</span>
            <span class="goal-text" id="goal-text"></span>
          </div>
          <div class="perf-pill ${this.showPerf ? '' : 'hidden'}" id="perf-pill">
            <span id="perf-fps">60 fps</span>
            <span class="sep">·</span>
            <span id="perf-sim">0.2ms</span>
            <span class="sep">·</span>
            <span id="perf-items">벨트 0</span>
            <span class="sep">·</span>
            <span id="perf-machines">기계 0</span>
          </div>
        </div>

        <div class="hud-top-center">
          <div class="stat-pill" id="power-pill" title="전체 전력 공급 / 수요">
            <span class="pill-icon">⚡</span>
            <div class="pill-body">
              <div class="pill-row"><span id="power-text">240 / 0 kW</span><strong id="power-pct">100%</strong></div>
              <div class="bar-track"><div class="bar-fill" id="power-bar" style="width:100%"></div></div>
            </div>
          </div>

          <button class="stat-pill clickable" id="tech-pill" title="클릭해 연구 기술 선택 (T)">
            <span class="pill-icon">🔬</span>
            <div class="pill-body">
              <div class="pill-row"><span id="tech-name">물류 확장</span><strong id="tech-count">0/15</strong></div>
              <div class="bar-track"><div class="bar-fill tech" id="tech-bar" style="width:0%"></div></div>
            </div>
          </button>

          <div class="stat-pill hidden" id="rocket-pill" title="로켓 조립 진행도">
            <span class="pill-icon">🚀</span>
            <div class="pill-body">
              <div class="pill-row"><span id="rocket-text">로켓 부품</span><strong id="rocket-count">0/50</strong></div>
              <div class="bar-track"><div class="bar-fill rocket" id="rocket-bar" style="width:0%"></div></div>
            </div>
          </div>
        </div>

        <div class="hud-top-right">
          <button class="hud-btn" id="btn-bottleneck" title="공장 전체 병목 오버레이 켜기/끄기 (B)">🔍 병목 <kbd>B</kbd></button>
          <button class="hud-btn" id="btn-power-grid" title="전력망 공급 범위 보기 (P)">⚡ 전력망</button>
          <div class="btn-group">
            <button class="hud-btn" id="btn-copy" title="영역 복사 블루프린트 (Ctrl+C)">📋 복사</button>
            <button class="hud-btn" id="btn-paste" title="블루프린트 붙여넣기 (Ctrl+V)">📌 붙이기</button>
            <button class="hud-btn" id="btn-undo" title="실행 취소 (Ctrl+Z)" disabled>↩</button>
            <button class="hud-btn" id="btn-redo" title="다시 실행 (Ctrl+Y)" disabled>↪</button>
          </div>
          <div class="btn-group">
            <button class="hud-btn" id="btn-speed" title="시뮬레이션 속도 전환">▶ 1×</button>
            <button class="hud-btn" id="btn-save" title="공장 저장 (로컬 저장소)">💾 저장</button>
            <button class="hud-btn" id="btn-load" title="저장된 공장 불러오기">📂 불러오기</button>
            <button class="hud-btn" id="btn-mute" title="효과음 켜기/끄기">🔊</button>
          </div>
          <button class="hud-btn accent" id="btn-mode-switch" title="대형 데모 공장 또는 새 게임으로 전환">
            ${this.hooks.isDemo ? '🌱 새 공장' : '🏭 대형 데모'}
          </button>
        </div>
      </div>

      <!-- Bottleneck Summary Panel (shown when B overlay active) -->
      <div class="floating-panel left hidden" id="bottleneck-panel">
        <div class="panel-title">
          <span>🔍 공장 전체 병목 진단</span>
          <button class="icon-close" id="btn-close-bottleneck">✕</button>
        </div>
        <div class="bn-legend">
          <span class="dot red"></span>재료/연료 부족
          <span class="dot purple"></span>출력 막힘
          <span class="dot yellow"></span>전력 부족
          <span class="dot green"></span>정상 가동
        </div>
        <div class="bn-counts" id="bn-counts"></div>
        <div class="bn-list" id="bn-list"></div>
      </div>

      <!-- Right Inspector Drawer -->
      <div class="floating-panel right hidden" id="inspector-panel"></div>

      <!-- Tech Tree Modal -->
      <div class="modal-backdrop hidden" id="tech-modal">
        <div class="modal-card">
          <div class="panel-title">
            <span>🔬 기술 연구 트리 (연구소에서 과학 팩을 소비해 해금)</span>
            <button class="icon-close" id="btn-close-tech">✕</button>
          </div>
          <div class="tech-grid" id="tech-grid"></div>
        </div>
      </div>

      <!-- Rocket Launch Victory Modal -->
      <div class="modal-backdrop hidden" id="victory-modal">
        <div class="modal-card victory">
          <h2>🚀 로켓 발사 성공!</h2>
          <p id="victory-stats"></p>
          <div class="victory-actions">
            <button class="hud-btn accent" id="btn-victory-continue">계속 플레이하기</button>
            <button class="hud-btn" id="btn-victory-demo">대형 공장 데모 보기 (?demo=1)</button>
          </div>
        </div>
      </div>

      <!-- Minimap Container -->
      <div class="minimap-wrap" title="클릭하거나 드래그해 카메라 이동">
        <canvas id="minimap-canvas" width="168" height="168"></canvas>
      </div>

      <!-- Bottom Build Bar + Contextual Hint -->
      <div class="hud-bottom">
        <div class="hint-bar" id="hint-bar">
          벨트 드래그 연결 · <kbd>Shift</kbd> 직선 · <kbd>R</kbd> 회전 · <kbd>Q</kbd> 스포이드 · <kbd>Ctrl+C/V</kbd> 블루프린트 · <kbd>Ctrl+Z</kbd> 취소 · <kbd>B</kbd> 병목 · <kbd>WASD</kbd>/휠 이동
        </div>
        <div class="toolbar" id="toolbar"></div>
      </div>

      <div class="toast" id="toast"></div>
    `;

    this.elGoalStrip = document.getElementById('goal-strip');
    this.elGoalText = document.getElementById('goal-text');
    this.elPerf = document.getElementById('perf-pill');
    this.elPerfFps = document.getElementById('perf-fps');
    this.elPerfSim = document.getElementById('perf-sim');
    this.elPerfItems = document.getElementById('perf-items');
    this.elPerfMachines = document.getElementById('perf-machines');

    this.elPowerPill = document.getElementById('power-pill');
    this.elPowerText = document.getElementById('power-text');
    this.elPowerPct = document.getElementById('power-pct');
    this.elPowerBar = document.getElementById('power-bar');

    this.elTechName = document.getElementById('tech-name');
    this.elTechCount = document.getElementById('tech-count');
    this.elTechBar = document.getElementById('tech-bar');

    this.elRocketPill = document.getElementById('rocket-pill');
    this.elRocketText = document.getElementById('rocket-text');
    this.elRocketCount = document.getElementById('rocket-count');
    this.elRocketBar = document.getElementById('rocket-bar');

    this.btnBottleneck = document.getElementById('btn-bottleneck');
    this.btnPowerGrid = document.getElementById('btn-power-grid');
    this.btnUndo = document.getElementById('btn-undo');
    this.btnRedo = document.getElementById('btn-redo');
    this.btnSpeed = document.getElementById('btn-speed');
    this.btnMute = document.getElementById('btn-mute');

    this.elBottleneckPanel = document.getElementById('bottleneck-panel');
    this.elBnCounts = document.getElementById('bn-counts');
    this.elBnList = document.getElementById('bn-list');
    this.elInspector = document.getElementById('inspector-panel');
    this.elTechModal = document.getElementById('tech-modal');
    this.elTechGrid = document.getElementById('tech-grid');
    this.elVictoryModal = document.getElementById('victory-modal');
    this.elVictoryStats = document.getElementById('victory-stats');
    this.elToolbar = document.getElementById('toolbar');
    this.elHintBar = document.getElementById('hint-bar');
    this.elToast = document.getElementById('toast');

    // Bind button events
    this.btnBottleneck.onclick = () => this.toggleBottleneck();
    document.getElementById('btn-close-bottleneck').onclick = () => this.toggleBottleneck();
    this.btnPowerGrid.onclick = () => {
      this.renderer.showPowerGrid = !this.renderer.showPowerGrid;
      this.btnPowerGrid.classList.toggle('active', this.renderer.showPowerGrid);
    };
    document.getElementById('tech-pill').onclick = () => this.toggleTechModal();
    document.getElementById('btn-close-tech').onclick = () => this.toggleTechModal();
    this.elTechModal.onclick = (e) => { if (e.target === this.elTechModal) this.toggleTechModal(); };

    document.getElementById('btn-copy').onclick = () => this.editor.startCopyMode('copy');
    document.getElementById('btn-paste').onclick = () => this.editor.equipClipboard();
    this.btnUndo.onclick = () => this.editor.undo();
    this.btnRedo.onclick = () => this.editor.redo();

    let speedIdx = 0;
    const speeds = [1, 2, 4, 0];
    const speedLabels = ['▶ 1×', '⏩ 2×', '⏭ 4×', '⏸ 정지'];
    this.btnSpeed.onclick = () => {
      speedIdx = (speedIdx + 1) % speeds.length;
      this.btnSpeed.textContent = speedLabels[speedIdx];
      this.btnSpeed.classList.toggle('active', speeds[speedIdx] !== 1);
      if (this.hooks.onSetSpeed) this.hooks.onSetSpeed(speeds[speedIdx]);
    };

    document.getElementById('btn-save').onclick = () => this._saveFactory();
    document.getElementById('btn-load').onclick = () => this._loadFactory();
    this.btnMute.onclick = () => {
      const m = this.sound.toggleMute();
      this.btnMute.textContent = m ? '🔇' : '🔊';
    };
    document.getElementById('btn-mode-switch').onclick = () => {
      window.location.search = this.hooks.isDemo ? '' : '?demo=1';
    };

    document.getElementById('btn-victory-continue').onclick = () => {
      this.elVictoryModal.classList.add('hidden');
    };
    document.getElementById('btn-victory-demo').onclick = () => {
      window.location.search = '?demo=1';
    };

    this._goalActionTool = null;
    this.elGoalStrip.onclick = () => {
      if (this._goalActionTool === 'tech') {
        this.toggleTechModal();
      } else if (this._goalActionTool) {
        this.editor.selectTool(this._goalActionTool);
      }
    };

    // F3 toggles perf overlay
    window.addEventListener('keydown', (e) => {
      if (e.code === 'F3') {
        e.preventDefault();
        this.togglePerf();
      }
    });
  }

  _saveFactory() {
    try {
      const json = serializeWorld(this.world);
      localStorage.setItem(SAVE_STORAGE_KEY, json);
      this.sound.playBlueprint();
      this.showToast(`공장 저장 완료 (${Math.round(json.length / 1024)} KB, 틱 ${this.world.tick})`);
    } catch (err) {
      this.sound.playError();
      this.showToast('저장 실패: ' + err.message);
    }
  }

  _loadFactory() {
    try {
      const json = localStorage.getItem(SAVE_STORAGE_KEY);
      if (!json) {
        this.sound.playError();
        this.showToast('저장된 공장이 없습니다. 먼저 저장하세요.');
        return;
      }
      const loaded = deserializeWorld(json);
      if (this.hooks.onLoadWorld) this.hooks.onLoadWorld(loaded);
      this.sound.playTechComplete();
      this.showToast(`공장 불러오기 완료 (틱 ${loaded.tick}, 기계 ${loaded.machines.length}대)`);
    } catch (err) {
      this.sound.playError();
      this.showToast('불러오기 실패: ' + err.message);
    }
  }

  _renderToolbar() {
    this.elToolbar.innerHTML = '';
    this.toolButtons = new Map();

    for (const type of TOOLBAR_ORDER) {
      const def = BUILDINGS[type];
      const unlocked = this.world.isTechUnlocked(def.tech);
      const btn = document.createElement('button');
      btn.className = `tool-btn ${unlocked ? '' : 'locked'}`;
      btn.dataset.type = type;
      const techReq = def.tech ? TECH_BY_ID[def.tech]?.name : '';
      btn.title = unlocked
        ? `${def.name}${def.hotkey ? ` [${def.hotkey}]` : ''}\n${def.desc}`
        : `${def.name} (잠김 — '${techReq}' 연구로 해금)`;

      const iconUrl = this.atlas.getIconDataURL(buildingIconKey(type));
      btn.innerHTML = `
        ${def.hotkey ? `<span class="hotkey">${def.hotkey}</span>` : ''}
        <img src="${iconUrl}" alt="${def.short}" draggable="false" />
        <span class="tool-label">${def.short}</span>
        ${unlocked ? '' : '<span class="lock-mark">🔒</span>'}
      `;
      btn.onclick = () => {
        if (this.editor.tool === type) this.editor.clearCursor();
        else this.editor.selectTool(type);
      };
      this.elToolbar.appendChild(btn);
      this.toolButtons.set(type, btn);
    }
    this._updateToolbarSelection();
  }

  _updateToolbarSelection() {
    const cur = this.editor.tool;
    for (const [type, btn] of this.toolButtons) {
      const match = cur === type ||
        (type === ENT_UG_IN && cur === ENT_UG_OUT) ||
        (type === ENT_FAST_UG_IN && cur === ENT_FAST_UG_OUT);
      btn.classList.toggle('selected', match);
    }

    if (this.editor.blueprint) {
      this.elHintBar.innerHTML = `📌 <strong>블루프린트 배치 모드</strong> (${this.editor.blueprint.items.length}개) · 클릭 배치 · <kbd>R</kbd> 전체 회전 · <kbd>우클릭/Esc</kbd> 취소`;
    } else if (this.editor.copyMode) {
      this.elHintBar.innerHTML = `📋 <strong>영역 ${this.editor.copyMode === 'cut' ? '잘라내기' : '복사'}</strong> · 드래그해 건물 선택 · <kbd>Esc</kbd> 취소`;
    } else if (cur) {
      const def = BUILDINGS[cur];
      this.elHintBar.innerHTML = `<strong>${def.name}</strong> (${DIR_NAMES[this.editor.dir]}) — ${def.desc} · <kbd>R</kbd> 회전${def.isUG ? ' · <kbd>F</kbd> 입구/출구 전환' : ''} · <kbd>우클릭/Esc</kbd> 해제`;
    } else {
      this.elHintBar.innerHTML = `건물 클릭해 상태 확인 · 벨트 드래그 연결 · <kbd>R</kbd> 회전 · <kbd>Q</kbd> 스포이드 · <kbd>Ctrl+C/V</kbd> 블루프린트 · <kbd>Ctrl+Z</kbd> 취소 · <kbd>B</kbd> 병목`;
    }
  }

  _computeNextGoal() {
    const w = this.world;
    if (w.rocketsLaunched > 0) {
      return { text: `로켓 ${w.rocketsLaunched}회 발사 달성! 공장을 확장해 더 빠르게 발사하세요`, tool: null, highlight: null };
    }
    const hasMiner = w.machines.some(m => m.type === ENT_MINER);
    if (!hasMiner) {
      return { text: '광맥(철·석탄) 위에 채굴기 [6] 를 놓으세요 (착륙선 근처 자동 전력)', tool: ENT_MINER, highlight: ENT_MINER };
    }
    const hasBelt = w.entityList.some(e => BUILDINGS[e.type].isBelt);
    if (!hasBelt) {
      return { text: '채굴기 화살표 앞에서 벨트 [1] 를 드래그해 광석을 옮기세요', tool: ENT_BELT, highlight: ENT_BELT };
    }
    const hasFurnace = w.machines.some(m => m.type === ENT_FURNACE);
    if (!hasFurnace) {
      return { text: '제련로 [7] + 집게 팔 [4] 로 광석을 철판·구리판으로 제련하세요', tool: ENT_FURNACE, highlight: ENT_FURNACE };
    }
    if (w.produced[ITEM_IRON_PLATE] === 0 && w.produced[ITEM_COPPER_PLATE] === 0) {
      return { text: '전봇대 [0] 로 착륙선 전력을 연결하고 집게 팔 [4] 로 제련로에 광석을 넣으세요', tool: ENT_POLE, highlight: ENT_POLE };
    }
    const hasGen = w.machines.some(m => m.type === ENT_GENERATOR || m.type === 'turbine');
    const lowNet = w.powerNets.some(n => n.demandKW > 0 && n.satisfaction < 0.95);
    if (!hasGen || lowNet) {
      return { text: '석탄 발전기 [9] 를 배치하고 석탄을 공급해 전력을 늘리세요 (부족 시 공장 감속)', tool: ENT_GENERATOR, highlight: ENT_GENERATOR };
    }
    const hasAsm = w.machines.some(m => m.type === ENT_ASSEMBLER);
    if (!hasAsm) {
      return { text: '조립기 [8] 를 배치해 클릭 후 톱니바퀴·자동화 과학 팩을 생산하세요', tool: ENT_ASSEMBLER, highlight: ENT_ASSEMBLER };
    }
    const hasLab = w.machines.some(m => m.type === ENT_LAB);
    if (!hasLab) {
      return { text: '연구소를 짓고 자동화 과학 팩을 투입해 분배기·지하벨트 기술을 연구하세요', tool: ENT_LAB, highlight: ENT_LAB };
    }
    if (!w.isTechUnlocked('rocketry')) {
      const cur = w.activeTech ? TECH_BY_ID[w.activeTech] : null;
      if (cur) {
        return { text: `연구 진행 중: ${cur.name} (${w.techProgress[cur.id]}/${cur.cost}) — 병목 확인 [B]`, tool: 'tech', highlight: null };
      }
      return { text: '상단 기술 연구 [T] 를 열어 다음 기술을 선택하세요', tool: 'tech', highlight: null };
    }
    const silo = w.machines.find(m => m.type === ENT_SILO);
    if (!silo) {
      return { text: '최종 목표! 로켓 발사대를 짓고 강철·엔진·고급 회로·로켓 연료를 공급하세요', tool: ENT_SILO, highlight: ENT_SILO };
    }
    return {
      text: `로켓 조립 중 (${silo.rocketParts}/${ROCKET_PARTS_REQUIRED}) — 4종 재료를 발사대에 공급해 발사하세요!`,
      tool: null,
      highlight: null,
    };
  }

  _renderTechModal() {
    this.elTechGrid.innerHTML = '';
    for (const tech of TECHS) {
      const done = this.world.unlockedTechs.has(tech.id);
      const active = this.world.activeTech === tech.id;
      const canStart = !done && tech.prereqs.every(p => this.world.unlockedTechs.has(p));
      const prog = this.world.techProgress[tech.id] || 0;
      const pct = Math.min(100, Math.round((prog / tech.cost) * 100));

      const card = document.createElement('div');
      card.className = `tech-card ${done ? 'done' : active ? 'active' : canStart ? 'avail' : 'locked'}`;
      const packHtml = tech.packs.map(pid => {
        const url = this.atlas.getIconDataURL(`item_${pid}`);
        return `<span class="pack-chip"><img src="${url}" /> ${ITEMS[pid].name} ×${tech.cost}</span>`;
      }).join('');

      card.innerHTML = `
        <div class="tech-head">
          <strong>${tech.name}</strong>
          <span class="tech-badge">${done ? '완료' : active ? '연구 중' : canStart ? '선택 가능' : '선행 필요'}</span>
        </div>
        <p class="tech-desc">${tech.desc}</p>
        <div class="tech-packs">${packHtml}</div>
        <div class="tech-unlocks">해금: ${tech.unlocks.join(', ')}</div>
        <div class="bar-track"><div class="bar-fill tech" style="width:${pct}%"></div></div>
        <div class="tech-foot">
          <span>${prog} / ${tech.cost}</span>
          ${(!done && canStart && !active) ? '<button class="hud-btn accent btn-pick-tech">연구 시작</button>' : ''}
        </div>
      `;
      const pickBtn = card.querySelector('.btn-pick-tech');
      if (pickBtn) {
        pickBtn.onclick = () => {
          this.world.activeTech = tech.id;
          this.sound.playRotate();
          this._renderTechModal();
          this.showToast(`연구 목표 설정: ${tech.name}`);
        };
      }
      this.elTechGrid.appendChild(card);
    }
  }

  _renderBottleneckPanel() {
    const rep = getBottleneckReport(this.world);
    const c = rep.counts;
    this.elBnCounts.innerHTML = `
      <div class="bn-stat ok"><span>정상</span><strong>${c.working}</strong></div>
      <div class="bn-stat red"><span>재료/연료</span><strong>${c.noInput + c.noFuel}</strong></div>
      <div class="bn-stat purple"><span>출력 막힘</span><strong>${c.outputFull}</strong></div>
      <div class="bn-stat yellow"><span>전력 부족</span><strong>${c.noPower + c.lowPower}</strong></div>
      <div class="bn-stat orange"><span>정체 벨트</span><strong>${c.stalledBelts}</strong></div>
    `;

    this.elBnList.innerHTML = '';
    if (rep.topIssues.length === 0) {
      this.elBnList.innerHTML = '<div class="bn-empty">✅ 주요 병목이 감지되지 않았습니다!</div>';
      return;
    }
    for (const iss of rep.topIssues) {
      const row = document.createElement('div');
      row.className = `bn-issue kind-${iss.kind}`;
      row.innerHTML = `
        <span class="bn-label">${iss.label}</span>
        <button class="hud-btn small">이동</button>
      `;
      row.querySelector('button').onclick = () => {
        this.editor.jumpTo(iss.x, iss.y, Math.max(28, this.renderer.zoom));
      };
      this.elBnList.appendChild(row);
    }
  }

  _renderInspector() {
    const ent = this.selectedEnt;
    if (!ent || !this.world.entities.has(ent.id)) {
      this.elInspector.classList.add('hidden');
      return;
    }
    this.elInspector.classList.remove('hidden');

    const def = BUILDINGS[ent.type];
    const stInfo = STATUS_INFO[ent.status] || STATUS_INFO[0];
    const iconUrl = this.atlas.getIconDataURL(buildingIconKey(ent.type));

    let bodyHtml = '';

    // Status diagnosis ("왜 멈췄지?")
    if (def.isMachine || def.isInserter) {
      const net = ent.netId !== -1 ? this.world.powerNets[ent.netId] : null;
      const powerText = def.powerKW > 0
        ? (net
          ? `전력망 #${net.id + 1}: ${Math.round(net.satisfaction * 100)}% (${Math.round(net.supplyKW)} / ${Math.round(net.demandKW)} kW)`
          : '전력망 미연결 (주변에 전봇대 배치 필요)')
        : (def.isGenerator
          ? `발전 출력: ${def.genKW} kW${def.isFreeSolar ? ' (무한 태양광)' : ''}`
          : '전력 불필요');

      bodyHtml += `
        <div class="diag-banner" style="border-left: 4px solid ${stInfo.color}">
          <div class="diag-title" style="color:${stInfo.color}">${stInfo.label}</div>
          <div class="diag-detail">${ent.statusDetail || stInfo.label}</div>
        </div>
        <div class="insp-meta">${powerText}</div>
      `;
    }

    // Machine progress & buffers
    if (def.isMachine && ent.type !== ENT_LANDING_POD) {
      let progPct = 0;
      if (ent.type === ENT_MINER) progPct = Math.min(100, Math.round(ent.progress / (def.mineTicks * WORK_SCALE) * 100));
      else if (ent.type === ENT_LAB) progPct = Math.min(100, Math.round(ent.progress / (def.labTicks * WORK_SCALE) * 100));
      else if (ent.recipeId >= 0) progPct = Math.min(100, Math.round(ent.progress / (RECIPES[ent.recipeId].ticks * WORK_SCALE) * 100));

      if (!def.isGenerator) {
        bodyHtml += `
          <div class="insp-section">
            <div class="insp-row"><span>작업 진행</span><span>${progPct}%</span></div>
            <div class="bar-track"><div class="bar-fill" style="width:${progPct}%"></div></div>
          </div>
        `;
      }

      if (ent.type === ENT_SILO) {
        const rPct = Math.round((ent.rocketParts / ROCKET_PARTS_REQUIRED) * 100);
        bodyHtml += `
          <div class="insp-section">
            <div class="insp-row"><span>🚀 로켓 조립</span><strong>${ent.rocketParts} / ${ROCKET_PARTS_REQUIRED} (${rPct}%)</strong></div>
            <div class="bar-track"><div class="bar-fill rocket" style="width:${rPct}%"></div></div>
          </div>
        `;
      }

      // Input & Output Inventory Chips
      const renderBuf = (buf, label) => {
        const chips = [];
        for (let i = 1; i < ITEM_COUNT; i++) {
          if (buf[i] > 0) {
            const url = this.atlas.getIconDataURL(`item_${i}`);
            chips.push(`<span class="item-chip"><img src="${url}" /> ${ITEMS[i].name} <strong>${buf[i]}</strong></span>`);
          }
        }
        return `<div class="insp-section"><div class="insp-sub">${label}</div><div class="chip-wrap">${chips.length ? chips.join('') : '<span class="muted">비어 있음</span>'}</div></div>`;
      };
      bodyHtml += renderBuf(ent.inBuf, '입력 버퍼');
      if (!def.isGenerator && ent.type !== ENT_LAB && ent.type !== ENT_MINER && ent.type !== ENT_SILO) {
        bodyHtml += renderBuf(ent.outBuf, '출력 버퍼');
      }
    }

    // Chest contents
    if (def.isChest) {
      const chips = [];
      for (let i = 1; i < ITEM_COUNT; i++) {
        if (ent.inv[i] > 0) {
          const url = this.atlas.getIconDataURL(`item_${i}`);
          chips.push(`<span class="item-chip"><img src="${url}" /> ${ITEMS[i].name} <strong>${ent.inv[i]}</strong></span>`);
        }
      }
      bodyHtml += `
        <div class="insp-section">
          <div class="insp-row"><span>보관량</span><strong>${ent.invTotal} / ${def.capacity}</strong></div>
          <div class="chip-wrap">${chips.length ? chips.join('') : '<span class="muted">비어 있음</span>'}</div>
        </div>
      `;
    }

    // Belt Lane Diagnostics
    if (def.isBelt) {
      const tidx = this.world.idx(ent.x, ent.y);
      const l0 = this.world.tileLine0[tidx];
      const l1 = this.world.tileLine1[tidx];
      const line0 = l0 !== -1 ? this.world.lines[l0] : null;
      const line1 = l1 !== -1 ? this.world.lines[l1] : null;
      const rate = def.speed > 8 ? '30개/초' : '15개/초';
      bodyHtml += `
        <div class="insp-section">
          <div class="insp-meta">방향: ${DIR_NAMES[ent.dir]} · 최대 처리량: ${rate} (2레인)</div>
          <div class="insp-row"><span>좌측 레인 라인 #${l0}</span><span>${line0 ? `${line0.count}개 ${line0.stalled ? '🔴 정체' : '🟢 이동'}` : '-'}</span></div>
          <div class="insp-row"><span>우측 레인 라인 #${l1}</span><span>${line1 ? `${line1.count}개 ${line1.stalled ? '🔴 정체' : '🟢 이동'}` : '-'}</span></div>
        </div>
      `;
    }

    // Inserter info
    if (def.isInserter) {
      const held = ent.heldItem ? ITEMS[ent.heldItem].name : '없음';
      bodyHtml += `<div class="insp-meta">방향: ${DIR_NAMES[ent.dir]} · 집고 있는 아이템: <strong>${held}</strong></div>`;
    }

    // Assembler Recipe Picker!
    let recipePickerHtml = '';
    if (ent.type === ENT_ASSEMBLER) {
      const craftRecipes = RECIPES.filter(r => r.category === 'craft');
      const itemsHtml = craftRecipes.map(r => {
        const unlocked = this.world.isTechUnlocked(r.tech);
        const sel = ent.recipeId === r.id;
        const outUrl = this.atlas.getIconDataURL(`item_${r.outputs[0][0]}`);
        const ingText = r.inputs.map(([id, q]) => `${ITEMS[id].name}×${q}`).join(' + ');
        return `
          <button class="recipe-btn ${sel ? 'selected' : ''} ${unlocked ? '' : 'locked'}" data-rid="${r.id}" ${unlocked ? '' : 'disabled'} title="${r.name}: ${ingText} → ${(r.ticks / 60).toFixed(1)}초">
            <img src="${outUrl}" />
            <div class="recipe-info">
              <div class="recipe-name">${r.name}</div>
              <div class="recipe-ing">${ingText}</div>
            </div>
          </button>
        `;
      }).join('');
      recipePickerHtml = `<div class="insp-section"><div class="insp-sub">생산 레시피 선택</div><div class="recipe-list">${itemsHtml}</div></div>`;
    }

    this.elInspector.innerHTML = `
      <div class="panel-title">
        <span class="insp-head"><img src="${iconUrl}" class="insp-icon" /> ${def.name} <small>(${ent.x},${ent.y})</small></span>
        <button class="icon-close" id="btn-close-insp">✕</button>
      </div>
      ${bodyHtml}
      ${recipePickerHtml}
    `;

    document.getElementById('btn-close-insp').onclick = () => {
      this.selectedEnt = null;
      this.editor.selectedEntId = -1;
      this.elInspector.classList.add('hidden');
    };

    if (ent.type === ENT_ASSEMBLER) {
      this.elInspector.querySelectorAll('.recipe-btn').forEach(btn => {
        btn.onclick = () => {
          const rid = Number(btn.dataset.rid);
          this.editor.setEntityRecipe(ent, rid);
          this._renderInspector();
        };
      });
    }
  }

  // Called ~6 times/sec from main loop to keep HUD live with negligible DOM cost
  refreshFast(fps, simMs) {
    const w = this.world;

    // Drain simulation events (tech complete, rocket launch!)
    while (w.events.length > 0) {
      const ev = w.events.shift();
      if (ev.type === 'tech_complete') {
        this.sound.playTechComplete();
        this.showToast(`🎉 기술 연구 완료: ${ev.name}! 새 건물/레시피가 해금되었어요.`);
        this._renderToolbar();
        if (this.techModalOpen) this._renderTechModal();
      } else if (ev.type === 'rocket_launch') {
        this.sound.playRocketLaunch();
        this.showToast(`🚀 로켓 발사!! (누적 ${ev.count}회)`);
        // Jump camera gently to launching silo if user wasn't looking at it
        const silo = w.entities.get(ev.siloId);
        if (silo) {
          this.editor.jumpTo(silo.x + 2.5, silo.y + 2.5, Math.max(24, Math.min(48, this.renderer.zoom)));
        }
      }
    }

    // Show victory modal once rocket clears screen after first launch
    if (w.rocketsLaunched > 0 && w.launchAnimTick === 0 && !this.victoryShown && !this.hooks.isDemo) {
      this.victoryShown = true;
      const mins = Math.floor(w.victoryTimeTicks / 3600);
      const secs = Math.floor((w.victoryTimeTicks % 3600) / 60);
      let totalProd = 0;
      for (let i = 1; i < ITEM_COUNT; i++) totalProd += w.produced[i];
      this.elVictoryStats.innerHTML = `
        클리어 시간: <strong>${mins}분 ${secs}초</strong> ·
        총 생산 아이템: <strong>${totalProd.toLocaleString()}개</strong> ·
        가동 기계: <strong>${w.machines.length}대</strong>
      `;
      this.elVictoryModal.classList.remove('hidden');
    }

    // Update Perf pill
    if (this.showPerf) {
      let beltItems = 0;
      for (let i = 0; i < w.lines.length; i++) beltItems += w.lines[i].count;
      w.cachedBeltItemCount = beltItems;
      this.elPerfFps.textContent = `${Math.round(fps)} fps`;
      this.elPerfSim.textContent = `심 ${simMs.toFixed(2)}ms`;
      this.elPerfItems.textContent = `벨트 ${beltItems.toLocaleString()}개`;
      this.elPerfMachines.textContent = `기계 ${w.machines.length.toLocaleString()}대`;
    }

    // Power summary across all nets
    let totSup = 0;
    let totDem = 0;
    let minSat = 1.0;
    for (const n of w.powerNets) {
      totSup += n.supplyKW;
      totDem += n.demandKW;
      if (n.demandKW > 0 && n.satisfaction < minSat) minSat = n.satisfaction;
    }
    const fmtPower = (kw) => kw >= 1000 ? `${(kw / 1000).toFixed(1)} MW` : `${Math.round(kw)} kW`;
    const pct = Math.round(minSat * 100);
    this.elPowerText.textContent = `${fmtPower(totSup)} / ${fmtPower(totDem)}`;
    this.elPowerPct.textContent = `${pct}%`;
    this.elPowerBar.style.width = `${pct}%`;
    this.elPowerBar.style.background = pct >= 95 ? '#39d98a' : (pct >= 50 ? '#ffbe3d' : '#ff4d5a');
    this.elPowerPill.classList.toggle('warn', pct < 95 && totDem > 0);

    // Research summary
    const tech = w.activeTech ? TECH_BY_ID[w.activeTech] : null;
    if (tech) {
      const prog = w.techProgress[tech.id] || 0;
      this.elTechName.textContent = tech.name;
      this.elTechCount.textContent = `${prog}/${tech.cost}`;
      this.elTechBar.style.width = `${Math.min(100, Math.round(prog / tech.cost * 100))}%`;
    } else if (w.unlockedTechs.size === TECHS.length) {
      this.elTechName.textContent = '모든 연구 완료';
      this.elTechCount.textContent = '✓';
      this.elTechBar.style.width = '100%';
    } else {
      this.elTechName.textContent = '연구 선택 필요';
      this.elTechCount.textContent = '클릭';
      this.elTechBar.style.width = '0%';
    }

    // Rocket Silo progress pill
    const silo = w.machines.find(m => m.type === ENT_SILO);
    if (silo || w.rocketsLaunched > 0) {
      this.elRocketPill.classList.remove('hidden');
      const parts = silo ? silo.rocketParts : 0;
      this.elRocketText.textContent = w.rocketsLaunched > 0 ? `로켓 (발사 ${w.rocketsLaunched}회)` : '로켓 조립';
      this.elRocketCount.textContent = `${parts}/${ROCKET_PARTS_REQUIRED}`;
      this.elRocketBar.style.width = `${Math.round((parts / ROCKET_PARTS_REQUIRED) * 100)}%`;
    } else {
      this.elRocketPill.classList.add('hidden');
    }

    // Goal guidance strip (non-intrusive next action)
    const goal = this._computeNextGoal();
    this.elGoalText.textContent = goal.text;
    this._goalActionTool = goal.tool;
    for (const [type, btn] of this.toolButtons) {
      btn.classList.toggle('pulse-hint', goal.highlight === type && !this.hooks.isDemo);
    }

    // Refresh inspector live values if open
    if (this.selectedEnt && !this.elInspector.classList.contains('hidden')) {
      this._renderInspector();
    }

    // Refresh bottleneck summary if open
    if (this.renderer.bottleneckMode) {
      this._renderBottleneckPanel();
    }
  }
}
