// Main Interactive Browser UI for Chrono Spire.
// Features: Fanned hand, smooth drag-to-target with Bezier arrow, hitstop/shake/particles,
// 4-Beat Chrono Metronome UI, universal number breakdown tooltips, mid-combat localStorage auto-save.

import {
  CRESCENDO_BEAT,
  computeEnemyIntentPreview,
  explainCard,
  getCardSpec,
} from '../engine/effects.js';
import { canPlayCard, cardNeedsTarget, getLivingEnemies } from '../engine/combat.js';
import {
  createRun,
  getAccessibleNodes,
  selectMapNode,
  handleCombatAction,
  pickRewardCard,
  pickRewardRelic,
  finishReward,
  shopBuyCard,
  shopBuyRelic,
  shopRemoveCard,
  leaveShop,
  restHeal,
  restUpgradeCard,
  chooseEventOption,
  leaveEvent,
  serializeRun,
  deserializeRun,
} from '../engine/run.js';
import {
  renderCardArtSvg,
  renderRelicIconSvg,
  renderPlayerSvg,
  renderEnemySvg,
  renderNodeIconSvg,
} from './art.js';
import { sound } from './audio.js';
import { bindGlobalTooltips, escapeHtml, hideTooltip } from './tooltip.js';
import { DemoController } from './demo.js';

const SAVE_KEY = 'chrono_spire_save_v1';

const NODE_LABELS = {
  combat: '전투',
  elite: '엘리트',
  boss: '보스',
  shop: '상점',
  rest: '휴식',
  event: '이벤트',
};

const TYPE_LABELS = {
  attack: '공격',
  skill: '스킬',
  power: '파워',
  status: '상태이상',
};

const RARITY_LABELS = {
  starter: '기본',
  common: '일반',
  uncommon: '고급',
  rare: '희귀',
  boss: '보스',
  status: '상태',
};

const BEAT_NAMES = {
  1: '1박 · 기',
  2: '2박 · 승',
  3: '3박 · 전',
  4: '4박 · 절정',
};

export class ChronoSpireApp {
  constructor(rootEl, registry, opts = {}) {
    this.root = rootEl;
    this.registry = registry;
    this.isDemo = !!opts.isDemo;
    this.initialSeed = opts.seed || null;
    this.run = null;
    this.demo = null;

    // Interaction state
    this.selectedHandIndex = null;
    this.dragState = null;
    this.hoveredEnemyUid = null;
    this.modal = null; // null | { kind: 'pile' | 'upgrade' | 'remove' | 'rules', title, cards }
    this.knownHandUids = new Set();
    this.demoHighlightIdx = -1;

    bindGlobalTooltips();
    this.initRun();
    this.setupGlobalDragHandlers();
  }

  initRun() {
    if (this.isDemo) {
      const seed = this.initialSeed || '11';
      this.run = createRun(seed, this.registry);
      this.demo = new DemoController(this, this.registry);
      this.render();
      this.demo.start();
      return;
    }

    // Attempt auto-resume from localStorage unless explicit seed requested via URL
    if (!this.initialSeed) {
      try {
        const saved = localStorage.getItem(SAVE_KEY);
        if (saved) {
          const parsed = deserializeRun(saved);
          if (parsed && parsed.version === 1 && parsed.map && parsed.phase) {
            this.run = parsed;
            if (this.run.combat) {
              this.knownHandUids = new Set(this.run.combat.hand.map((c) => c.uid));
            }
            this.render();
            return;
          }
        }
      } catch {
        // Ignore corrupted storage and start fresh
      }
    }

    const seed = this.initialSeed || String(Math.floor(Math.random() * 899999 + 100000));
    this.startNewRun(seed);
  }

  startNewRun(seed) {
    if (this.demo) this.demo.stop();
    const cleanSeed = String(seed || Math.floor(Math.random() * 899999 + 100000)).trim();
    this.run = createRun(cleanSeed, this.registry);
    this.selectedHandIndex = null;
    this.dragState = null;
    this.modal = null;
    this.knownHandUids.clear();
    this.saveRun();
    if (this.isDemo) {
      this.demo = new DemoController(this, this.registry);
      this.render();
      this.demo.start();
    } else {
      this.render();
    }
  }

  saveRun() {
    if (this.isDemo || !this.run) return;
    try {
      localStorage.setItem(SAVE_KEY, serializeRun(this.run));
    } catch {
      // Ignore storage quota errors
    }
  }

  clearSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // Ignore
    }
  }

  // ======================== RENDERING ========================

  render() {
    const run = this.run;
    if (!run) return;

    this.root.innerHTML = `
      <div class="app-shell" id="app-shell">
        ${this.renderHeader()}
        ${this.isDemo ? this.renderDemoBannerHtml() : ''}
        <main class="stage" id="stage">
          ${this.renderStage()}
        </main>
        <div id="fx-layer" class="fx-layer" aria-hidden="true"></div>
        <svg id="target-arrow-svg" class="target-arrow-svg hidden" aria-hidden="true">
          <defs>
            <marker id="arrow-head" markerWidth="10" markerHeight="10" refX="7" refY="5" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#ffd166"/>
            </marker>
          </defs>
          <path id="target-arrow-path" d="" fill="none" stroke="#ffd166" stroke-width="4" stroke-dasharray="10 6" stroke-linecap="round" marker-end="url(#arrow-head)"/>
        </svg>
        ${this.modal ? this.renderModal() : ''}
      </div>
    `;

    this.bindEvents();

    // Auto-scroll map to active floor
    if (run.phase === 'map') {
      const mapScroll = this.root.querySelector('.map-scroll');
      const activeRow = this.root.querySelector('.map-row-focus');
      if (mapScroll && activeRow) {
        activeRow.scrollIntoView({ block: 'center', behavior: 'instant' });
      }
    }
  }

  renderHeader() {
    const run = this.run;
    const hpPct = Math.round((run.hp / Math.max(1, run.maxHp)) * 100);
    const floorText = run.floor === 0 ? '입구' : `${run.floor} / 14층`;
    const actText = `${run.act}막`;

    const relicsHtml = run.relics
      .map((rId) => {
        const def = this.registry.relics[rId];
        if (!def) return '';
        return `<div class="relic-chip relic-${def.rarity}" data-explain-title="${escapeHtml(def.name)} (${RARITY_LABELS[def.rarity] || def.rarity})" data-explain="${escapeHtml(def.desc)}">
          ${renderRelicIconSvg(def)}
        </div>`;
      })
      .join('');

    return `
      <header class="hud-bar">
        <div class="hud-left">
          <div class="brand" data-explain-title="태엽 첨탑 (Chrono Spire)" data-explain="4박자 태엽 공명 덱빌딩 로그라이크. 매 4번째 카드(절정)의 공격과 방어가 ×1.5 증폭됩니다.">
            <span class="brand-mark">⚙</span>
            <span class="brand-name">CHRONO SPIRE</span>
          </div>
          <div class="hud-stat stat-hp" data-explain-title="체력 (HP)" data-explain="현재 체력 ${run.hp} / 최대 체력 ${run.maxHp} (${hpPct}%). 0이 되면 패배합니다.">
            <span class="stat-icon">♥</span>
            <span class="stat-val">${run.hp}/${run.maxHp}</span>
          </div>
          <div class="hud-stat stat-gold" data-explain-title="골드" data-explain="보유 골드 ${run.gold}G. 상점에서 카드·유물 구매 및 카드 제거에 사용합니다.">
            <span class="stat-icon">◈</span>
            <span class="stat-val">${run.gold}G</span>
          </div>
          <div class="hud-stat stat-floor" data-explain-title="진행 위치" data-explain="${actText} · ${floorText}. 7층은 1막 보스(철갑 성좌), 14층은 최종 보스(시간의 군주)입니다.">
            <span class="stat-val">${actText} · ${floorText}</span>
          </div>
          <button class="hud-btn" id="btn-view-deck" data-explain-title="전체 덱 보기" data-explain="현재 덱에 포함된 카드 ${run.deck.length}장을 확인합니다.">
            덱 <strong class="num-pill">${run.deck.length}</strong>
          </button>
        </div>

        <div class="hud-right">
          <div class="seed-box" data-explain-title="결정론적 시드" data-explain="시드(${escapeHtml(run.seed)})가 같으면 맵, 적, 상점, 이벤트, 카드 뽑기 순서가 모두 동일하게 재현됩니다.">
            <span class="seed-label">SEED</span>
            <input id="seed-input" class="seed-input" value="${escapeHtml(run.seed)}" aria-label="시드 입력" />
            <button class="hud-btn hud-btn-accent" id="btn-new-run" title="이 시드로 새 판 시작">새 판</button>
          </div>
          <button class="hud-btn" id="btn-rules" title="게임 규칙 및 연쇄 처리 순서">규칙</button>
          <button class="hud-btn" id="btn-mute" title="효과음 켜기/끄기">${sound.muted ? '🔇' : '🔊'}</button>
          <a class="hud-link" href="./index.html?demo=1" title="수 읽기 봇 자동 플레이">데모</a>
          <a class="hud-link" href="./index.html?verify=1" title="1,000판 검증 모드">검증</a>
        </div>
      </header>
      <div class="relic-strip">
        <span class="relic-strip-label" data-explain-title="유물 (${run.relics.length}개)" data-explain="유물은 획득 순서대로 이벤트 연쇄 우선순위 1순위로 발동합니다.">유물 ${run.relics.length}</span>
        <div class="relic-list">${relicsHtml}</div>
        ${!this.isDemo ? `<span class="save-badge" data-explain-title="자동 저장 활성" data-explain="매 행동마다 브라우저 localStorage에 전투 상태와 PRNG 시드 상태가 그대로 저장되어 창을 닫아도 이어집니다.">● 자동저장</span>` : ''}
      </div>
    `;
  }

  renderDemoBannerHtml() {
    const d = this.demo;
    const speeds = [0.5, 1, 2, 4, 8];
    return `
      <div class="demo-banner" id="demo-banner">
        <div class="demo-info">
          <span class="demo-pill">DEMO BOT (?demo=1)</span>
          <span class="demo-step">행동 #${d ? d.steps : 0}: <strong>${escapeHtml(d ? d.lastActionLabel : '')}</strong></span>
        </div>
        <div class="demo-controls">
          ${speeds
            .map(
              (s) =>
                `<button class="demo-spd-btn ${d && d.speed === s ? 'active' : ''}" data-speed="${s}">${s}x</button>`
            )
            .join('')}
          <button class="demo-spd-btn" id="btn-demo-pause">${d && d.paused ? '▶ 재개' : '⏸ 일시정지'}</button>
          <button class="demo-spd-btn" id="btn-demo-restart">↻ 새 시드</button>
          <a class="demo-spd-btn" href="./index.html">직접 플레이</a>
        </div>
      </div>
    `;
  }

  renderDemoBanner() {
    const el = document.getElementById('demo-banner');
    if (el) {
      el.outerHTML = this.renderDemoBannerHtml();
      this.bindDemoEvents();
    }
  }

  renderStage() {
    switch (this.run.phase) {
      case 'map': return this.renderMap();
      case 'combat': return this.renderCombat();
      case 'reward': return this.renderReward();
      case 'shop': return this.renderShop();
      case 'rest': return this.renderRest();
      case 'event': return this.renderEvent();
      case 'victory': return this.renderEndScreen(true);
      case 'defeat': return this.renderEndScreen(false);
      default: return '';
    }
  }

  // ======================== MAP SCREEN ========================

  renderMap() {
    const run = this.run;
    const accessible = new Set(getAccessibleNodes(run).map((n) => n.id));
    const floors = run.map.floors;
    const width = 620;
    const rowH = 74;
    const padTop = 44;
    const totalH = padTop * 2 + (floors.length - 1) * rowH;

    const posOf = (node) => {
      const x = 110 + (node.lane / 3) * (width - 220);
      const y = totalH - padTop - (node.floor - 1) * rowH;
      return { x, y };
    };

    const edgeLines = [];
    for (let f = 0; f < floors.length; f++) {
      for (let i = 0; i < floors[f].length; i++) {
        const a = floors[f][i];
        const pa = posOf(a);
        for (let k = 0; k < a.next.length; k++) {
          const b = run.map.nodeById[a.next[k]];
          if (!b) continue;
          const pb = posOf(b);
          const isHot =
            (a.id === run.currentNodeId && accessible.has(b.id)) ||
            (a.visited && b.visited);
          edgeLines.push(
            `<line x1="${pa.x}" y1="${pa.y}" x2="${pb.x}" y2="${pb.y}" class="map-edge ${isHot ? 'map-edge-hot' : ''}" />`
          );
        }
      }
    }

    const nextFloor = run.floor + 1;
    const nodesHtml = [];
    for (let f = 0; f < floors.length; f++) {
      const floorNum = f + 1;
      const y = totalH - padTop - f * rowH;
      const focusClass = floorNum === nextFloor ? 'map-row-focus' : '';
      nodesHtml.push(
        `<div class="map-floor-label ${focusClass}" style="top:${y - 11}px">F${floorNum}${floorNum === 7 ? ' · 1막 보스' : floorNum === 14 ? ' · 최종 보스' : ''}</div>`
      );
      for (let i = 0; i < floors[f].length; i++) {
        const n = floors[f][i];
        const p = posOf(n);
        const isAcc = accessible.has(n.id);
        const isCur = n.id === run.currentNodeId;
        const cls = [
          'map-node',
          `node-${n.type}`,
          isAcc ? 'node-accessible' : '',
          n.visited ? 'node-visited' : '',
          isCur ? 'node-current' : '',
        ].join(' ');
        const explain = `${n.floor}층 · ${NODE_LABELS[n.type]} (${n.act}막). ${
          isAcc ? '클릭하여 진입할 수 있습니다.' : n.visited ? '이미 통과한 지점입니다.' : '연결된 경로를 따라 이동해야 합니다.'
        }`;
        nodesHtml.push(`
          <button class="${cls}" style="left:${p.x - 24}px;top:${p.y - 24}px" data-node-id="${n.id}" ${isAcc && !this.isDemo ? '' : 'disabled'}
            data-explain-title="${n.floor}층 · ${NODE_LABELS[n.type]}" data-explain="${escapeHtml(explain)}">
            ${renderNodeIconSvg(n.type)}
            <span class="node-tag">${NODE_LABELS[n.type]}</span>
          </button>
        `);
      }
    }

    return `
      <div class="map-container">
        <div class="map-header">
          <h2>첨탑 경로 선택</h2>
          <p>갈림길을 선택해 14층 <strong>시간의 군주</strong>까지 도달하세요. 빛나는 노드가 다음 이동 가능 지점입니다.</p>
        </div>
        <div class="map-scroll">
          <div class="map-canvas" style="width:${width}px;height:${totalH}px">
            <svg class="map-edges-svg" viewBox="0 0 ${width} ${totalH}" width="${width}" height="${totalH}">
              ${edgeLines.join('')}
            </svg>
            ${nodesHtml.join('')}
          </div>
        </div>
      </div>
    `;
  }

  // ======================== COMBAT SCREEN ========================

  renderCombat() {
    const combat = this.run.combat;
    const isCresc = combat.beat === CRESCENDO_BEAT;
    const beatNodes = [1, 2, 3, 4]
      .map((b) => {
        const active = combat.beat === b;
        const hazard = combat.beatHazards[b];
        const explain =
          b === 4
            ? `4박자(절정): 이 박자에 내는 카드의 기본 공격 피해와 방어가 ×1.5 증폭되고 [절정] 보너스가 발동합니다.${
                hazard ? ` ⚠ 함정 활성: 이 박자에 카드를 내면 즉시 피해 ${hazard.damage}!` : ''
              }`
            : `${BEAT_NAMES[b]}: 카드를 낼 때마다 박자가 +1(도약 +2, 정박 0, 역행 -1) 이동합니다.${
                hazard ? ` ⚠ 함정 활성(${hazard.sourceName}): 이 박자에 카드를 내면 즉시 피해 ${hazard.damage} (${hazard.duration}턴 남음)!` : ''
              }`;
        return `
          <div class="beat-node ${active ? 'beat-active' : ''} ${b === 4 ? 'beat-crescendo' : ''} ${hazard ? 'beat-trapped' : ''}"
            data-explain-title="${BEAT_NAMES[b]}${active ? ' (현재 박자)' : ''}"
            data-explain="${escapeHtml(explain)}">
            <div class="beat-num">${b === 4 ? 'IV ★' : b === 1 ? 'I' : b === 2 ? 'II' : 'III'}</div>
            <div class="beat-sub">${b === 4 ? '절정 ×1.5' : BEAT_NAMES[b].split('·')[1].trim()}</div>
            ${hazard ? `<div class="beat-hazard-badge">⚠ -${hazard.damage}</div>` : ''}
          </div>
        `;
      })
      .join('<div class="beat-connector">›</div>');

    const playerStatuses = this.renderStatusPills(combat.player);
    const playerHpPct = Math.round((combat.player.hp / Math.max(1, combat.player.maxHp)) * 100);
    const retainsBlock = Object.keys(combat.player.statuses).some(
      (id) => combat.player.statuses[id] > 0 && this.registry.powers[id]?.retainBlock
    );

    const enemiesHtml = combat.enemies
      .map((enemy) => this.renderEnemyUnit(combat, enemy))
      .join('');

    const handHtml = this.renderFannedHand(combat);

    const recentLogs = combat.log
      .slice(-8)
      .reverse()
      .map(
        (entry) =>
          `<div class="log-line log-${entry.kind}" ${
            entry.formula
              ? `data-explain-title="계산 과정 (턴 ${entry.turn})" data-explain="${escapeHtml(entry.formula)}"`
              : ''
          }>${escapeHtml(entry.text)}</div>`
      )
      .join('');

    return `
      <div class="combat-layout" id="combat-layout">
        <div class="metronome-bar ${isCresc ? 'metronome-crescendo' : ''}">
          <div class="metronome-title" data-explain-title="4박자 태엽 공명" data-explain="현재 턴 ${combat.turn} · 이번 전투 절정 발동 ${combat.stats.crescendos}회. 박자는 턴이 바뀌어도 유지됩니다.">
            <span>⏱ 4박자 메트로놈</span>
            <small>턴 ${combat.turn} · 절정 ${combat.stats.crescendos}회</small>
          </div>
          <div class="beat-track">${beatNodes}</div>
        </div>

        <div class="arena" id="arena">
          <div class="drop-zone hidden" id="drop-zone">여기에 놓아 카드 발동</div>

          <div class="actor-column player-column">
            <div class="actor-card player-actor" id="actor-player" data-actor-uid="player">
              <div class="actor-sprite-wrap">${renderPlayerSvg()}</div>
              <div class="actor-name">시간공</div>
              <div class="hp-bar-wrap" data-explain-title="플레이어 체력" data-explain="현재 체력 ${combat.player.hp} / 최대 체력 ${combat.player.maxHp} (${playerHpPct}%).">
                <div class="hp-bar-fill hp-player" style="width:${playerHpPct}%"></div>
                <span class="hp-text">${combat.player.hp} / ${combat.player.maxHp}</span>
              </div>
              <div class="block-row">
                <span class="block-badge ${combat.player.block > 0 ? 'has-block' : ''}"
                  data-explain-title="플레이어 방어"
                  data-explain="현재 방어 ${combat.player.block}. 들어오는 피해를 체력 대신 흡수합니다. ${
                    retainsBlock ? '영구 방벽 효과로 다음 턴에도 유지됩니다.' : '다음 턴 시작 시 0으로 초기화됩니다.'
                  }">
                  🛡 ${combat.player.block}
                </span>
              </div>
              <div class="status-row">${playerStatuses}</div>
            </div>
          </div>

          <div class="enemies-column">${enemiesHtml}</div>
        </div>

        <div class="combat-bottom">
          <div class="pile-cluster left-cluster">
            <div class="energy-orb"
              data-explain-title="에너지"
              data-explain="현재 에너지 ${combat.energy} / 매 턴 기본 에너지 ${combat.baseEnergy}. 카드를 내는 데 사용합니다.">
              <span class="energy-cur">${combat.energy}</span>
              <span class="energy-sep">/</span>
              <span class="energy-max">${combat.baseEnergy}</span>
            </div>
            <button class="pile-btn" id="btn-draw-pile"
              data-explain-title="뽑을 카드 더미"
              data-explain="남은 카드 ${combat.drawPile.length}장. 비면 버림 더미를 섞어 보충합니다. 클릭하여 목록 보기.">
              <span class="pile-num">${combat.drawPile.length}</span>
              <span class="pile-lbl">뽑기</span>
            </button>
          </div>

          <div class="hand-tray" id="hand-tray">${handHtml}</div>

          <div class="pile-cluster right-cluster">
            <button class="btn-end-turn" id="btn-end-turn" ${this.isDemo ? 'disabled' : ''}
              data-explain-title="턴 종료"
              data-explain="남은 손패를 버리고 적의 예고된 행동을 실행합니다. 현재 박자(${combat.beat}박)는 다음 턴으로 유지됩니다.">
              턴 종료
            </button>
            <div class="small-piles">
              <button class="pile-btn pile-sm" id="btn-discard-pile"
                data-explain-title="버린 카드 더미"
                data-explain="버린 카드 ${combat.discardPile.length}장. 클릭하여 확인.">
                <span class="pile-num">${combat.discardPile.length}</span>
                <span class="pile-lbl">버림</span>
              </button>
              <button class="pile-btn pile-sm" id="btn-exhaust-pile"
                data-explain-title="소멸 더미"
                data-explain="이번 전투에서 소멸한 카드 ${combat.exhaustPile.length}장. 클릭하여 확인.">
                <span class="pile-num">${combat.exhaustPile.length}</span>
                <span class="pile-lbl">소멸</span>
              </button>
            </div>
          </div>
        </div>

        <aside class="combat-log-box">
          <div class="log-head">전투 기록 (숫자에 마우스를 올리면 계산식 표시)</div>
          <div class="log-body">${recentLogs || '<div class="log-line">전투 시작!</div>'}</div>
        </aside>
      </div>
    `;
  }

  renderStatusPills(entity) {
    const order = entity.statusOrder || Object.keys(entity.statuses || {});
    return order
      .map((sId) => {
        const val = entity.statuses[sId];
        if (!val) return '';
        const def = this.registry.powers[sId];
        if (!def) return '';
        return `<span class="status-pill ${def.isDebuff ? 'status-debuff' : 'status-buff'}" style="--st-color:${def.color}"
          data-explain-title="${escapeHtml(def.name)} (${val})"
          data-explain="${escapeHtml(def.desc)}">
          ${escapeHtml(def.short || def.name)} <strong>${val}</strong>
        </span>`;
      })
      .join('');
  }

  renderEnemyUnit(combat, enemy) {
    const dead = enemy.hp <= 0;
    const hpPct = Math.round((enemy.hp / Math.max(1, enemy.maxHp)) * 100);
    const preview = !dead ? computeEnemyIntentPreview(combat, enemy, this.registry) : null;

    let intentHtml = '';
    if (preview) {
      const parts = [];
      let explainParts = [];
      if (preview.hits > 0) {
        const dmgText =
          preview.hits > 1 ? `${preview.damagePerHit}×${preview.hits}` : `${preview.damagePerHit}`;
        parts.push(`<span class="intent-dmg">⚔ ${dmgText}</span>`);
        explainParts.push(`공격 피해 계산: ${preview.damageFormula}`);
      }
      if (preview.block > 0) {
        parts.push(`<span class="intent-blk">🛡 ${preview.block}</span>`);
        explainParts.push(`방어: ${preview.blockFormula}`);
      }
      if (preview.extras.length > 0) {
        parts.push(`<span class="intent-extra">✦ ${escapeHtml(preview.extras.join(', '))}</span>`);
        explainParts.push(`추가 효과: ${preview.extras.join(', ')}`);
      }
      intentHtml = `
        <div class="intent-badge intent-${preview.type}"
          data-explain-title="${escapeHtml(enemy.name)} 예고 행동 · ${escapeHtml(preview.label)}"
          data-explain="${escapeHtml(explainParts.join(' | '))}"
          data-explain-extra="예고된 공격 피해는 실제 들어오는 피해와 항상 일치합니다.">
          ${parts.join(' ')}
        </div>
      `;
    }

    const isTargeted =
      !dead &&
      (this.hoveredEnemyUid === enemy.uid ||
        (this.selectedHandIndex !== null && !this.hoveredEnemyUid));

    return `
      <div class="actor-card enemy-actor ${dead ? 'actor-dead' : ''} ${enemy.tier === 'boss' ? 'actor-boss' : ''} ${isTargeted ? 'target-highlight' : ''}"
        id="actor-${enemy.uid}" data-enemy-uid="${enemy.uid}">
        ${intentHtml}
        <div class="actor-sprite-wrap">${renderEnemySvg(enemy)}</div>
        <div class="actor-name">${escapeHtml(enemy.name)}</div>
        <div class="hp-bar-wrap" data-explain-title="${escapeHtml(enemy.name)} 체력" data-explain="현재 체력 ${enemy.hp} / 최대 체력 ${enemy.maxHp} (${hpPct}%).">
          <div class="hp-bar-fill hp-enemy" style="width:${hpPct}%"></div>
          <span class="hp-text">${enemy.hp} / ${enemy.maxHp}</span>
        </div>
        <div class="block-row">
          ${
            enemy.block > 0
              ? `<span class="block-badge has-block" data-explain-title="${escapeHtml(enemy.name)} 방어" data-explain="방어 ${enemy.block}: 피해를 체력 대신 흡수합니다.">🛡 ${enemy.block}</span>`
              : ''
          }
        </div>
        <div class="status-row">${this.renderStatusPills(enemy)}</div>
      </div>
    `;
  }

  renderFannedHand(combat) {
    const hand = combat.hand;
    const count = hand.length;
    const targetEnemy =
      (this.hoveredEnemyUid && combat.enemies.find((e) => e.uid === this.hoveredEnemyUid && e.hp > 0)) ||
      null;

    const cardsHtml = hand
      .map((card, idx) => {
        const playable = canPlayCard(combat, card, this.registry);
        const isNew = !this.knownHandUids.has(card.uid);
        const mid = (count - 1) / 2;
        const offset = idx - mid;
        const angle = offset * Math.min(5.2, 26 / Math.max(1, count));
        const archY = Math.abs(offset) * Math.abs(offset) * 3.8;
        const shiftX = offset * Math.min(118, 660 / Math.max(4, count));
        const selected = this.selectedHandIndex === idx;
        const demoHi = this.demoHighlightIdx === idx;

        return this.renderCardEl(card, {
          combat,
          targetEnemy,
          playable,
          selected,
          demoHi,
          handIndex: idx,
          style: `--fan-x:${shiftX.toFixed(1)}px;--fan-y:${archY.toFixed(1)}px;--fan-rot:${angle.toFixed(2)}deg;--draw-delay:${idx * 45}ms;z-index:${10 + idx}`,
          extraClass: `hand-card ${isNew ? 'card-draw-in' : ''}`,
        });
      })
      .join('');

    this.knownHandUids = new Set(hand.map((c) => c.uid));
    return cardsHtml;
  }

  renderCardEl(cardInstance, opts = {}) {
    const {
      combat = null,
      targetEnemy = null,
      playable = true,
      selected = false,
      demoHi = false,
      handIndex = null,
      style = '',
      extraClass = '',
      attrs = '',
    } = opts;

    const spec = getCardSpec(cardInstance, this.registry);
    if (!spec) return '';

    const info = combat ? explainCard(combat, cardInstance, this.registry, targetEnemy) : null;
    const costDisplay = spec.cost < 0 ? '×' : info ? info.costInfo.cost : spec.cost;
    const costExplain = info ? info.costInfo.formula : `기본 비용 ${spec.cost}`;

    // Build dynamic value pills + complete calculation explanation
    const badges = [];
    const explainLines = [];
    let crescendoLit = false;

    if (info) {
      for (let i = 0; i < info.effects.length; i++) {
        const ef = info.effects[i];
        if (ef.when && ef.when.crescendo && info.isCrescendo) crescendoLit = true;
        if (ef.op === 'damage') {
          if (ef.when && !ef.active) continue;
          const label = ef.times > 1 ? `⚔ ${ef.value}×${ef.times}` : `⚔ ${ef.value}`;
          if (info.isCrescendo) crescendoLit = true;
          badges.push(
            `<span class="card-val-badge val-dmg ${info.isCrescendo ? 'val-cresc' : ''}" data-explain-title="${escapeHtml(spec.name)} 피해 계산" data-explain="${escapeHtml(ef.formula)}">${label}</span>`
          );
          explainLines.push(`피해: ${ef.formula}`);
        } else if (ef.op === 'block') {
          if (ef.when && !ef.active) continue;
          if (info.isCrescendo) crescendoLit = true;
          badges.push(
            `<span class="card-val-badge val-blk ${info.isCrescendo ? 'val-cresc' : ''}" data-explain-title="${escapeHtml(spec.name)} 방어 계산" data-explain="${escapeHtml(ef.formula)}">🛡 ${ef.value}</span>`
          );
          explainLines.push(`방어: ${ef.formula}`);
        }
      }
    }

    const step = spec.beatStep !== undefined ? spec.beatStep : 1;
    const beatBadge =
      step === 0
        ? '<span class="beat-tag tag-hold">정박 0</span>'
        : step === 2
        ? '<span class="beat-tag tag-leap">도약 +2</span>'
        : step === -1
        ? '<span class="beat-tag tag-rewind">역행 -1</span>'
        : '';

    const fullExplain =
      explainLines.length > 0
        ? explainLines.join(' | ')
        : `${spec.desc} (박자 이동: ${step >= 0 ? '+' : ''}${step})`;

    const cls = [
      'game-card',
      `card-type-${spec.type}`,
      `card-rarity-${spec.rarity}`,
      playable ? 'is-playable' : 'is-unplayable',
      crescendoLit && playable ? 'is-crescendo-lit' : '',
      selected ? 'is-selected' : '',
      demoHi ? 'is-demo-highlight' : '',
      extraClass,
    ].join(' ');

    return `
      <div class="${cls}" ${handIndex !== null ? `data-hand-index="${handIndex}"` : ''} data-card-uid="${cardInstance.uid || ''}" style="${style}" ${attrs}
        data-explain-title="${escapeHtml(spec.name)} · ${TYPE_LABELS[spec.type] || spec.type} (${RARITY_LABELS[spec.rarity] || spec.rarity})"
        data-explain="${escapeHtml(fullExplain)}"
        data-explain-extra="${escapeHtml(spec.desc)}">
        <div class="card-top">
          <span class="card-cost ${info && info.costInfo.cost < spec.cost ? 'cost-reduced' : ''}"
            data-explain-title="카드 비용" data-explain="${escapeHtml(costExplain)}">${costDisplay}</span>
          <span class="card-title">${escapeHtml(spec.name)}</span>
        </div>
        <div class="card-art">${renderCardArtSvg(spec)}</div>
        <div class="card-meta">
          <span class="card-type-pill">${TYPE_LABELS[spec.type] || spec.type}</span>
          ${beatBadge}
          ${spec.exhaust ? '<span class="beat-tag tag-exhaust">소멸</span>' : ''}
        </div>
        ${badges.length > 0 ? `<div class="card-values">${badges.join('')}</div>` : ''}
        <div class="card-desc">${escapeHtml(spec.desc)}</div>
      </div>
    `;
  }

  // ======================== REWARD / SHOP / REST / EVENT / END ========================

  renderReward() {
    const r = this.run.reward;
    const goldExplain = `기본 보상 ${r.baseGold}G${r.bonusGold > 0 ? ` + 유물 보너스 ${r.bonusGold}G` : ''} = 총 ${r.goldGain}G`;

    const relicHtml =
      !r.relicResolved && r.relicChoices.length > 0
        ? `
        <div class="reward-section">
          <h3>유물 보상 (1개 선택)</h3>
          <div class="relic-choices">
            ${r.relicChoices
              .map((rId) => {
                const def = this.registry.relics[rId];
                return `<button class="relic-offer-btn" data-pick-relic="${rId}">
                  ${renderRelicIconSvg(def)}
                  <div>
                    <div class="offer-name">${escapeHtml(def.name)} <small>(${RARITY_LABELS[def.rarity]})</small></div>
                    <div class="offer-desc">${escapeHtml(def.desc)}</div>
                  </div>
                </button>`;
              })
              .join('')}
          </div>
        </div>`
        : '';

    const cardsHtml = !r.cardResolved
      ? `
      <div class="reward-section">
        <h3>카드 보상 (1장 선택 또는 건너뛰기)</h3>
        <div class="card-choices-row">
          ${r.cardChoices
            .map((ch, idx) =>
              `<div class="choice-card-slot" data-pick-card="${idx}">
                ${this.renderCardEl({ cardId: ch.cardId, upgraded: ch.upgraded }, { extraClass: 'offer-card' })}
              </div>`
            )
            .join('')}
        </div>
        <button class="btn btn-secondary" id="btn-skip-card">카드 건너뛰기</button>
      </div>`
      : '<p class="reward-done-note">카드 보상을 처리했습니다.</p>';

    return `
      <div class="panel-screen">
        <h2>전투 승리!</h2>
        <div class="reward-gold-pill" data-explain-title="획득 골드" data-explain="${escapeHtml(goldExplain)}">
          ◈ +${r.goldGain}G 획득
        </div>
        ${r.bossHeal > 0 ? `<div class="reward-heal-pill">♥ 1막 보스 처치 보너스: 체력 +${r.bossHeal} 회복!</div>` : ''}
        ${relicHtml}
        ${cardsHtml}
        <div class="panel-footer">
          <button class="btn btn-primary" id="btn-finish-reward">첨탑 지도로 이동 →</button>
        </div>
      </div>
    `;
  }

  renderShop() {
    const s = this.run.shop;
    const gold = this.run.gold;

    const cardsHtml = s.cards
      .map((item, idx) => {
        const affordable = !item.sold && gold >= item.price;
        return `
          <div class="shop-item ${item.sold ? 'sold' : ''}">
            ${item.onSale ? '<span class="sale-badge">50% 특가</span>' : ''}
            ${this.renderCardEl({ cardId: item.cardId, upgraded: item.upgraded }, { extraClass: 'shop-card', playable: affordable })}
            <button class="btn btn-shop" data-shop-card="${idx}" ${affordable ? '' : 'disabled'}
              data-explain-title="카드 가격 계산" data-explain="${escapeHtml(item.priceFormula)}">
              ${item.sold ? '판매 완료' : `◈ ${item.price}G 구매`}
            </button>
          </div>
        `;
      })
      .join('');

    const relicsHtml = s.relics
      .map((item, idx) => {
        const def = this.registry.relics[item.relicId];
        const affordable = !item.sold && gold >= item.price;
        return `
          <button class="relic-offer-btn ${item.sold ? 'sold' : ''}" data-shop-relic="${idx}" ${affordable ? '' : 'disabled'}
            data-explain-title="${escapeHtml(def.name)} 가격" data-explain="${escapeHtml(item.priceFormula)}">
            ${renderRelicIconSvg(def)}
            <div>
              <div class="offer-name">${escapeHtml(def.name)} · <strong>${item.sold ? '품절' : item.price + 'G'}</strong></div>
              <div class="offer-desc">${escapeHtml(def.desc)}</div>
            </div>
          </button>
        `;
      })
      .join('');

    const canRemove = !s.removedUsed && gold >= s.removePrice && this.run.deck.length > 5;

    return `
      <div class="panel-screen shop-screen">
        <div class="shop-head">
          <h2>태엽 상점</h2>
          <span class="shop-gold">보유 골드: <strong>${gold}G</strong></span>
        </div>
        <h3>판매 카드</h3>
        <div class="shop-cards-grid">${cardsHtml}</div>
        <h3>판매 유물 & 카드 제거</h3>
        <div class="shop-bottom-row">
          <div class="relic-choices">${relicsHtml}</div>
          <button class="btn btn-warn" id="btn-shop-remove" ${canRemove ? '' : 'disabled'}
            data-explain-title="카드 제거 비용" data-explain="${escapeHtml(s.removeFormula)}">
            ${s.removedUsed ? '제거 완료' : `덱 카드 1장 제거 (${s.removePrice}G)`}
          </button>
        </div>
        <div class="panel-footer">
          <button class="btn btn-primary" id="btn-leave-shop">상점 나가기 →</button>
        </div>
      </div>
    `;
  }

  renderRest() {
    const rest = this.run.rest;
    const upgradable = this.run.deck.filter((c) => !c.upgraded).length;
    return `
      <div class="panel-screen rest-screen">
        <h2>모닥불 휴식처</h2>
        <p>잠시 숨을 고르며 체력을 회복하거나, 모루에서 카드 1장을 정밀 강화할 수 있습니다.</p>
        <div class="rest-choices">
          <button class="rest-card-btn" id="btn-rest-heal"
            data-explain-title="휴식 회복량 계산" data-explain="${escapeHtml(rest.healFormula)}">
            <span class="rest-icon">🔥</span>
            <strong>휴식하기</strong>
            <span>체력 +${rest.healAmount} 회복 (${this.run.hp} → ${Math.min(this.run.maxHp, this.run.hp + rest.healAmount)})</span>
          </button>
          <button class="rest-card-btn" id="btn-rest-smith" ${upgradable > 0 ? '' : 'disabled'}
            data-explain-title="카드 강화" data-explain="강화 가능한 카드 ${upgradable}장 중 1장을 선택해 강화(+)합니다.">
            <span class="rest-icon">⚒</span>
            <strong>제련하기 (강화)</strong>
            <span>덱의 카드 1장을 강화(+) 합니다</span>
          </button>
        </div>
      </div>
    `;
  }

  renderEvent() {
    const ev = this.run.event;
    const def = this.registry.events[ev.eventId];
    return `
      <div class="panel-screen event-screen">
        <div class="event-badge">미지의 사건</div>
        <h2>${escapeHtml(def.name)}</h2>
        <p class="event-desc">${escapeHtml(def.desc)}</p>
        ${
          ev.resolved
            ? `<div class="event-outcome">${escapeHtml(ev.outcomeText)}</div>
               <div class="panel-footer"><button class="btn btn-primary" id="btn-leave-event">계속 나아가기 →</button></div>`
            : `<div class="event-options">
                ${def.options
                  .map((opt, idx) => {
                    const disabled =
                      (opt.requireGold && this.run.gold < opt.requireGold) ||
                      (opt.requireHp && this.run.hp <= opt.requireHp);
                    return `<button class="event-opt-btn" data-event-opt="${idx}" ${disabled ? 'disabled' : ''}>
                      ${escapeHtml(opt.label)}
                    </button>`;
                  })
                  .join('')}
              </div>`
        }
      </div>
    `;
  }

  renderEndScreen(victory) {
    const run = this.run;
    return `
      <div class="panel-screen end-screen ${victory ? 'end-victory' : 'end-defeat'}">
        <h1>${victory ? '★ 태엽 첨탑 정복 완료! ★' : '태엽이 멈추었습니다'}</h1>
        <p>${victory ? '시간의 군주를 쓰러뜨리고 첨탑의 정점에 도달했습니다.' : `${run.floor}층에서 쓰러졌습니다. 다른 전략이나 같은 시드로 다시 도전해 보세요.`}</p>
        <div class="end-stats-grid">
          <div class="end-stat"><span>시드</span><strong>${escapeHtml(run.seed)}</strong></div>
          <div class="end-stat"><span>도달 층</span><strong>${run.floor} / 14층</strong></div>
          <div class="end-stat"><span>전투 승리</span><strong>${run.stats.combatsWon}회 (엘리트 ${run.stats.elitesWon}, 보스 ${run.stats.bossesWon})</strong></div>
          <div class="end-stat"><span>총 절정 발동</span><strong>${run.stats.crescendosTotal}회</strong></div>
          <div class="end-stat"><span>최종 덱 / 유물</span><strong>${run.deck.length}장 / ${run.relics.length}개</strong></div>
        </div>
        <div class="panel-footer">
          <button class="btn btn-primary" id="btn-play-again">새 시드로 다시 도전</button>
          <button class="btn btn-secondary" id="btn-retry-seed">같은 시드(${escapeHtml(run.seed)}) 재도전</button>
        </div>
      </div>
    `;
  }

  renderModal() {
    const m = this.modal;
    if (m.kind === 'rules') {
      return `
        <div class="modal-backdrop" id="modal-backdrop">
          <div class="modal-box">
            <div class="modal-head">
              <h3>게임 메커닉 & 연쇄 처리 규칙</h3>
              <button class="hud-btn" id="btn-close-modal">닫기</button>
            </div>
            <div class="rules-content">
              <h4>1. 고유 메커닉: 4박자 태엽 공명 (Chrono Metronome)</h4>
              <p>카드를 낼 때마다 박자가 <strong>1 → 2 → 3 → 4 → 1</strong>로 진행하며, 박자는 턴이 넘어가도 유지됩니다.</p>
              <ul>
                <li><strong>4박자 (절정 · Crescendo)</strong>: 이 박자에 낸 카드의 기본 공격 피해와 방어가 <strong>×1.5</strong> 증폭되고, 공명(Resonance) 보너스와 카드의 <code>[절정]</code> 효과가 추가 발동합니다.</li>
                <li><strong>정박(0) / 도약(+2) / 역행(-1)</strong>: 박자를 유지하거나 뛰어넘어 적의 <strong>불협화음 함정</strong>을 피하고 핵심 카드를 4박자에 맞출 수 있습니다.</li>
              </ul>
              <h4>2. 연쇄 효과 처리 순서 & 무한 루프 방지</h4>
              <ol>
                <li><strong>FIFO 이벤트 큐</strong>: 피해/방어/절정 등 발생한 이벤트는 선입선출(FIFO) 순서로 처리됩니다.</li>
                <li><strong>리스너 우선순위</strong>: 동일 이벤트 내에서는 <code>priority 오름차순 → 유물(획득순) → 플레이어 파워(적용순) → 적 파워(좌→우)</code> 순으로 결정론적으로 실행됩니다.</li>
                <li><strong>무한 루프 차단</strong>: 단일 연쇄에서 총 이벤트 64회 또는 동일 트리거 6회 초과 시 즉시 루프를 감지하여 안전하게 중단하고 전투 기록에 남깁니다.</li>
              </ol>
              <h4>3. 숫자 투명성 & 예고 일치</h4>
              <p>화면의 모든 피해·방어·비용·상점 가격·적 예고 숫자에 마우스를 올리면 정확한 계산 과정이 표시되며, 적의 예고 피해와 실제 들어오는 피해는 항상 일치합니다.</p>
            </div>
          </div>
        </div>
      `;
    }

    const cardsHtml = (m.cards || [])
      .map((c) => {
        const clickable = m.kind === 'upgrade' || m.kind === 'remove';
        return `<div class="modal-card-slot ${clickable ? 'clickable' : ''}" data-modal-card-uid="${c.uid}">
          ${this.renderCardEl(c, { extraClass: 'modal-card' })}
        </div>`;
      })
      .join('');

    return `
      <div class="modal-backdrop" id="modal-backdrop">
        <div class="modal-box modal-wide">
          <div class="modal-head">
            <h3>${escapeHtml(m.title)} (${(m.cards || []).length}장)</h3>
            <button class="hud-btn" id="btn-close-modal">닫기</button>
          </div>
          <div class="modal-cards-grid">${cardsHtml || '<p>카드가 없습니다.</p>'}</div>
        </div>
      </div>
    `;
  }

  // ======================== EVENT BINDING & DRAG-TO-TARGET ========================

  bindEvents() {
    const q = (sel) => this.root.querySelector(sel);
    const qa = (sel) => Array.from(this.root.querySelectorAll(sel));

    // Header actions
    q('#btn-new-run')?.addEventListener('click', () => {
      const inp = q('#seed-input');
      this.startNewRun(inp ? inp.value : '');
    });
    q('#btn-mute')?.addEventListener('click', () => {
      sound.toggleMute();
      this.render();
    });
    q('#btn-rules')?.addEventListener('click', () => {
      this.modal = { kind: 'rules' };
      this.render();
    });
    q('#btn-view-deck')?.addEventListener('click', () => {
      this.modal = { kind: 'pile', title: '전체 덱', cards: this.run.deck };
      this.render();
    });

    if (this.isDemo) this.bindDemoEvents();

    // Modal
    q('#btn-close-modal')?.addEventListener('click', () => {
      this.modal = null;
      this.render();
    });
    q('#modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'modal-backdrop') {
        this.modal = null;
        this.render();
      }
    });
    if (this.modal && (this.modal.kind === 'upgrade' || this.modal.kind === 'remove')) {
      qa('[data-modal-card-uid]').forEach((el) => {
        el.addEventListener('click', () => {
          const uid = el.getAttribute('data-modal-card-uid');
          if (this.modal.kind === 'upgrade') {
            restUpgradeCard(this.run, uid);
            sound.buff();
          } else if (this.modal.kind === 'remove') {
            shopRemoveCard(this.run, uid);
            sound.gold();
          }
          this.modal = null;
          this.saveRun();
          this.render();
        });
      });
    }

    // Map
    qa('[data-node-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-node-id');
        const res = selectMapNode(this.run, id, this.registry);
        if (res.ok) {
          this.knownHandUids.clear();
          sound.beatTick(this.run.combat ? this.run.combat.beat : 1);
          this.saveRun();
          this.render();
        }
      });
    });

    // Combat
    if (this.run.phase === 'combat' && this.run.combat) {
      const combat = this.run.combat;

      q('#btn-end-turn')?.addEventListener('click', () => {
        if (this.isDemo) return;
        this.selectedHandIndex = null;
        handleCombatAction(this.run, { type: 'end_turn' }, this.registry);
        const vis = this.run.combat ? this.run.combat.visualEvents : [];
        this.saveRun();
        this.render();
        this.playVisualFeedback(vis, 1);
      });

      q('#btn-draw-pile')?.addEventListener('click', () => {
        this.modal = { kind: 'pile', title: '뽑을 카드 더미', cards: combat.drawPile };
        this.render();
      });
      q('#btn-discard-pile')?.addEventListener('click', () => {
        this.modal = { kind: 'pile', title: '버린 카드 더미', cards: combat.discardPile };
        this.render();
      });
      q('#btn-exhaust-pile')?.addEventListener('click', () => {
        this.modal = { kind: 'pile', title: '소멸 더미', cards: combat.exhaustPile };
        this.render();
      });

      // Hand cards: pointerdown for smooth drag OR click
      qa('.hand-card').forEach((el) => {
        const idx = parseInt(el.getAttribute('data-hand-index'), 10);
        el.addEventListener('pointerenter', () => {
          if (!this.dragState) sound.cardHover();
        });
        el.addEventListener('pointerdown', (e) => {
          if (this.isDemo || e.button !== 0) return;
          const card = combat.hand[idx];
          if (!card || !canPlayCard(combat, card, this.registry)) return;
          e.preventDefault();
          hideTooltip();
          const rect = el.getBoundingClientRect();
          this.dragState = {
            handIndex: idx,
            cardEl: el,
            needsTarget: cardNeedsTarget(card, this.registry),
            startX: e.clientX,
            startY: e.clientY,
            originX: rect.left + rect.width / 2,
            originY: rect.top + rect.height / 2,
            dragging: false,
          };
        });
      });

      // Click enemy when a targeted card is selected
      qa('.enemy-actor').forEach((el) => {
        const uid = el.getAttribute('data-enemy-uid');
        el.addEventListener('click', () => {
          if (this.isDemo || this.selectedHandIndex === null) return;
          this.executePlayCard(this.selectedHandIndex, uid);
        });
      });
    }

    // Reward
    qa('[data-pick-relic]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pickRewardRelic(this.run, btn.getAttribute('data-pick-relic'), this.registry);
        sound.buff();
        this.saveRun();
        this.render();
      });
    });
    qa('[data-pick-card]').forEach((slot) => {
      slot.addEventListener('click', () => {
        pickRewardCard(this.run, parseInt(slot.getAttribute('data-pick-card'), 10), this.registry);
        sound.cardDraw();
        this.saveRun();
        this.render();
      });
    });
    q('#btn-skip-card')?.addEventListener('click', () => {
      pickRewardCard(this.run, -1, this.registry);
      this.saveRun();
      this.render();
    });
    q('#btn-finish-reward')?.addEventListener('click', () => {
      finishReward(this.run);
      this.saveRun();
      this.render();
    });

    // Shop
    qa('[data-shop-card]').forEach((btn) => {
      btn.addEventListener('click', () => {
        shopBuyCard(this.run, parseInt(btn.getAttribute('data-shop-card'), 10));
        sound.gold();
        this.saveRun();
        this.render();
      });
    });
    qa('[data-shop-relic]').forEach((btn) => {
      btn.addEventListener('click', () => {
        shopBuyRelic(this.run, parseInt(btn.getAttribute('data-shop-relic'), 10), this.registry);
        sound.gold();
        this.saveRun();
        this.render();
      });
    });
    q('#btn-shop-remove')?.addEventListener('click', () => {
      this.modal = { kind: 'remove', title: '제거할 카드 선택', cards: this.run.deck };
      this.render();
    });
    q('#btn-leave-shop')?.addEventListener('click', () => {
      leaveShop(this.run);
      this.saveRun();
      this.render();
    });

    // Rest
    q('#btn-rest-heal')?.addEventListener('click', () => {
      restHeal(this.run);
      sound.buff();
      this.saveRun();
      this.render();
    });
    q('#btn-rest-smith')?.addEventListener('click', () => {
      const upgradable = this.run.deck.filter((c) => !c.upgraded);
      this.modal = { kind: 'upgrade', title: '강화할 카드 선택', cards: upgradable };
      this.render();
    });

    // Event
    qa('[data-event-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        chooseEventOption(this.run, parseInt(btn.getAttribute('data-event-opt'), 10), this.registry);
        sound.buff();
        this.saveRun();
        this.render();
      });
    });
    q('#btn-leave-event')?.addEventListener('click', () => {
      leaveEvent(this.run);
      this.saveRun();
      this.render();
    });

    // End screen
    q('#btn-play-again')?.addEventListener('click', () => {
      this.clearSave();
      this.startNewRun(String(Math.floor(Math.random() * 899999 + 100000)));
    });
    q('#btn-retry-seed')?.addEventListener('click', () => {
      this.startNewRun(this.run.seed);
    });
  }

  bindDemoEvents() {
    const q = (sel) => this.root.querySelector(sel);
    this.root.querySelectorAll('.demo-spd-btn[data-speed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.demo.setSpeed(parseFloat(btn.getAttribute('data-speed')));
      });
    });
    q('#btn-demo-pause')?.addEventListener('click', () => this.demo.togglePause());
    q('#btn-demo-restart')?.addEventListener('click', () => {
      this.startNewRun(String(Math.floor(Math.random() * 899999 + 100000)));
    });
  }

  setupGlobalDragHandlers() {
    window.addEventListener('pointermove', (e) => {
      const d = this.dragState;
      if (!d || this.run?.phase !== 'combat') return;

      const dist = Math.hypot(e.clientX - d.startX, e.clientY - d.startY);
      if (!d.dragging && dist > 10) {
        d.dragging = true;
        d.cardEl.classList.add('is-dragging');
        const dropZone = document.getElementById('drop-zone');
        if (!d.needsTarget && dropZone) dropZone.classList.remove('hidden');
      }
      if (!d.dragging) return;

      if (d.needsTarget) {
        this.drawTargetArrow(d.originX, d.originY - 30, e.clientX, e.clientY);
        const enemyEl = document.elementFromPoint(e.clientX, e.clientY)?.closest('.enemy-actor:not(.actor-dead)');
        const nextUid = enemyEl ? enemyEl.getAttribute('data-enemy-uid') : null;
        if (nextUid !== this.hoveredEnemyUid) {
          this.hoveredEnemyUid = nextUid;
          this.updateTargetReticle(nextUid);
        }
      } else {
        const dx = e.clientX - d.startX;
        const dy = e.clientY - d.startY;
        d.cardEl.style.transform = `translate(calc(-50% + var(--fan-x) + ${dx}px), calc(var(--fan-y) + ${dy}px)) scale(1.08)`;
        const dropZone = document.getElementById('drop-zone');
        if (dropZone) {
          dropZone.classList.toggle('drop-zone-hot', e.clientY < window.innerHeight - 255);
        }
      }
    });

    window.addEventListener('pointerup', (e) => {
      const d = this.dragState;
      if (!d) return;
      this.dragState = null;
      this.hideTargetArrow();
      const dropZone = document.getElementById('drop-zone');
      if (dropZone) {
        dropZone.classList.add('hidden');
        dropZone.classList.remove('drop-zone-hot');
      }

      if (!d.dragging) {
        // Click behavior
        if (d.needsTarget) {
          const alive = getLivingEnemies(this.run.combat);
          if (alive.length === 1) {
            this.executePlayCard(d.handIndex, alive[0].uid);
          } else {
            this.selectedHandIndex = this.selectedHandIndex === d.handIndex ? null : d.handIndex;
            this.render();
          }
        } else {
          this.executePlayCard(d.handIndex, null);
        }
        return;
      }

      // Drag release behavior
      if (d.needsTarget) {
        const enemyEl = document.elementFromPoint(e.clientX, e.clientY)?.closest('.enemy-actor:not(.actor-dead)');
        const targetUid = enemyEl ? enemyEl.getAttribute('data-enemy-uid') : null;
        this.hoveredEnemyUid = null;
        this.updateTargetReticle(null);
        if (targetUid) {
          this.executePlayCard(d.handIndex, targetUid);
        } else {
          this.render();
        }
      } else {
        if (e.clientY < window.innerHeight - 255) {
          this.executePlayCard(d.handIndex, null);
        } else {
          this.render();
        }
      }
    });

    window.addEventListener('contextmenu', (e) => {
      if (this.dragState || this.selectedHandIndex !== null) {
        e.preventDefault();
        this.dragState = null;
        this.selectedHandIndex = null;
        this.hoveredEnemyUid = null;
        this.hideTargetArrow();
        this.render();
      }
    });
  }

  drawTargetArrow(x1, y1, x2, y2) {
    const svg = document.getElementById('target-arrow-svg');
    const path = document.getElementById('target-arrow-path');
    if (!svg || !path) return;
    svg.classList.remove('hidden');
    const cx = (x1 + x2) / 2;
    const cy = Math.min(y1, y2) - Math.max(70, Math.abs(x2 - x1) * 0.25);
    path.setAttribute('d', `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`);
  }

  hideTargetArrow() {
    const svg = document.getElementById('target-arrow-svg');
    if (svg) svg.classList.add('hidden');
  }

  updateTargetReticle(uid) {
    this.root.querySelectorAll('.enemy-actor').forEach((el) => {
      el.classList.toggle('target-highlight', el.getAttribute('data-enemy-uid') === uid);
    });
    // Live-update dragged card damage badge against the hovered enemy (e.g. Vulnerable x1.5)
    if (this.dragState && this.run?.combat) {
      const card = this.run.combat.hand[this.dragState.handIndex];
      const targetEnemy = uid
        ? this.run.combat.enemies.find((e) => e.uid === uid && e.hp > 0) || null
        : null;
      if (card) {
        const info = explainCard(this.run.combat, card, this.registry, targetEnemy);
        const dmgEffs = info ? info.effects.filter((ef) => ef.op === 'damage' && (!ef.when || ef.active)) : [];
        const badges = this.dragState.cardEl.querySelectorAll('.card-val-badge.val-dmg');
        for (let i = 0; i < badges.length && i < dmgEffs.length; i++) {
          const ef = dmgEffs[i];
          badges[i].textContent = ef.times > 1 ? `⚔ ${ef.value}×${ef.times}` : `⚔ ${ef.value}`;
          badges[i].setAttribute('data-explain', ef.formula);
        }
      }
    }
  }

  executePlayCard(handIndex, targetUid) {
    if (this.run.phase !== 'combat' || !this.run.combat) return;
    this.selectedHandIndex = null;
    this.hoveredEnemyUid = null;

    const combatRef = this.run.combat;
    const res = handleCombatAction(
      this.run,
      { type: 'play_card', handIndex, targetUid },
      this.registry
    );
    if (!res.ok) {
      this.render();
      return;
    }

    const vis = combatRef.visualEvents ? combatRef.visualEvents.slice() : [];
    this.saveRun();
    this.render();
    this.playVisualFeedback(vis, 1);

    if (this.run.phase === 'victory') sound.victory();
    else if (this.run.phase === 'defeat') sound.defeat();
  }

  highlightDemoCard(handIndex, targetUid) {
    this.demoHighlightIdx = handIndex;
    const el = this.root.querySelector(`.hand-card[data-hand-index="${handIndex}"]`);
    if (el) el.classList.add('is-demo-highlight');
    if (targetUid) this.updateTargetReticle(targetUid);
  }

  // ======================== HIT JUICE & FEEDBACK ========================

  playVisualFeedback(events, speed = 1) {
    if (!events || events.length === 0) return;
    const fxLayer = document.getElementById('fx-layer');
    const shell = document.getElementById('app-shell');

    let playedHitSound = false;
    let playedBlockSound = false;

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (ev.type === 'crescendo') {
        sound.beatTick(4);
        this.spawnBannerText(fxLayer, '★ 4박자 절정 ×1.5! ★', 'fx-crescendo');
      } else if (ev.type === 'beat_shift' && speed <= 4) {
        sound.beatTick(ev.to);
      } else if (ev.type === 'damage') {
        const heavy = ev.incoming >= 12;
        if (!playedHitSound) {
          sound.hit(heavy);
          playedHitSound = true;
        }
        const targetEl = document.getElementById(`actor-${ev.targetUid}`);
        if (targetEl) {
          targetEl.classList.remove('fx-shake', 'fx-hit-flash');
          void targetEl.offsetWidth;
          targetEl.classList.add('fx-shake', 'fx-hit-flash');
          const r = targetEl.getBoundingClientRect();
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height * 0.38;
          this.spawnFloatText(
            fxLayer,
            cx,
            cy,
            ev.hpLoss > 0 ? `-${ev.hpLoss}` : `막힘 (${ev.incoming})`,
            ev.hpLoss > 0 ? (heavy ? 'fx-dmg-heavy' : 'fx-dmg') : 'fx-blocked'
          );
          if (speed <= 4) this.spawnSparks(fxLayer, cx, cy, ev.hpLoss > 0 ? '#ff6b6b' : '#5dd9ff');
        }
        if (heavy && shell && speed <= 2) {
          shell.classList.remove('screen-shake');
          void shell.offsetWidth;
          shell.classList.add('screen-shake');
        }
      } else if (ev.type === 'block') {
        if (!playedBlockSound) {
          sound.block();
          playedBlockSound = true;
        }
        const targetEl = document.getElementById(`actor-${ev.targetUid}`);
        if (targetEl) {
          const r = targetEl.getBoundingClientRect();
          this.spawnFloatText(fxLayer, r.left + r.width / 2, r.top + 28, `+${ev.amount} 🛡`, 'fx-block');
        }
      } else if (ev.type === 'heal') {
        const targetEl = document.getElementById(`actor-${ev.targetUid}`);
        if (targetEl) {
          const r = targetEl.getBoundingClientRect();
          this.spawnFloatText(fxLayer, r.left + r.width / 2, r.top + 22, `+${ev.amount} ♥`, 'fx-heal');
        }
      } else if (ev.type === 'draw' && speed <= 2) {
        sound.cardDraw();
      } else if (ev.type === 'loop_broken') {
        this.spawnBannerText(fxLayer, '⚠ 무한 루프 안전 차단됨', 'fx-loop');
      }
    }
  }

  spawnFloatText(container, x, y, text, cls) {
    if (!container) return;
    const el = document.createElement('div');
    el.className = `fx-float ${cls}`;
    el.textContent = text;
    el.style.left = `${x + (Math.random() * 24 - 12)}px`;
    el.style.top = `${y}px`;
    container.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }

  spawnBannerText(container, text, cls) {
    if (!container) return;
    const el = document.createElement('div');
    el.className = `fx-banner ${cls}`;
    el.textContent = text;
    container.appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }

  spawnSparks(container, x, y, color) {
    if (!container) return;
    for (let i = 0; i < 8; i++) {
      const sp = document.createElement('div');
      sp.className = 'fx-spark';
      const a = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
      const dist = 26 + Math.random() * 34;
      sp.style.left = `${x}px`;
      sp.style.top = `${y}px`;
      sp.style.background = color;
      sp.style.setProperty('--dx', `${Math.cos(a) * dist}px`);
      sp.style.setProperty('--dy', `${Math.sin(a) * dist}px`);
      container.appendChild(sp);
      setTimeout(() => sp.remove(), 460);
    }
  }
}
