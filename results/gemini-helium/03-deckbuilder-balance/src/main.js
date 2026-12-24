// Browser UI controller for 공명첨탑 (Resonance Spire).
// Shares exact engine, data, bot, and verification modules with sim.mjs.

import { SeededRNG } from './rng.js';
import { STATUS_MAP, STATUS_ORDER } from './data/statuses.js';
import { CARD_MAP, getEffectiveCard } from './data/cards.js';
import { RELIC_MAP } from './data/relics.js';
import { ENEMY_MAP } from './data/enemies.js';
import { EVENT_MAP } from './data/events.js';
import { TOTAL_FLOORS, NODE_LABELS, getAvailableNodes } from './map.js';
import {
  BASE_SHATTER_RECOIL,
  getStatus,
  getCardDef,
  createRun,
  enterMapNode,
  canPlayCard,
  playCard,
  endPlayerTurn,
  pickRewardCard,
  takeRewardRelic,
  leaveSubScreen,
  buyShopCard,
  buyShopRelic,
  buyShopRemove,
  buyShopTonic,
  getRestHealAmount,
  restHeal,
  restUpgrade,
  restTuneMaxHp,
  chooseEventOption,
  computeCardOpValues,
  previewCardPhase,
  previewChordValues,
  previewShatterValues,
  previewEnemyIntent,
  serializeState,
  deserializeState,
  drainCombatEvents,
} from './engine.js';
import { chooseCombatAction, stepRun } from './bot.js';
import { runVerificationSuite } from './verify.js';
import { getIconSvg, getPlayerSvg, getEnemySvg, renderPendulumDialSvg } from './art.js';
import { SoundEngine } from './audio.js';
import { VfxCanvas } from './vfx.js';

const SAVE_KEY = 'resonance_spire_save_v1';

const appEl = document.getElementById('app');
const tooltipEl = document.getElementById('tooltip');
const floatLayer = document.getElementById('float-layer');
const targetSvg = document.getElementById('target-svg');
const vfx = new VfxCanvas(document.getElementById('vfx-canvas'));
const sound = new SoundEngine();

const params = new URLSearchParams(window.location.search);
const isVerifyMode = params.get('verify') === '1';
const isDemoParam = params.get('demo') === '1';
const seedParam = params.get('seed');

let state = null;
let mode = 'title'; // title | game | demo | verify
let hoveredCardUid = null;
let dragging = null; // { cardUid, def, startX, startY, curX, curY, targetUid }
let modalState = null; // { kind: 'deck'|'draw'|'discard'|'exhaust'|'remove'|'upgrade', title }
let recentChips = [];
let seenHandUids = new Set();
let demoTimer = null;
let demoPaused = false;
let demoSpeed = 2;
let demoRng = new SeededRNG(99);
let demoHighlightUid = null;
let verifyProgress = { done: 0, total: 1000 };
let verifyResult = null;

// === Safe localStorage helpers ===

function loadSavedRun() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = deserializeState(raw);
    if (!parsed || !parsed.player || !parsed.map) return null;
    if (parsed.screen === 'victory' || parsed.screen === 'defeat') return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveRun() {
  if (!state || mode === 'demo' || mode === 'verify') return;
  try {
    if (state.screen === 'victory' || state.screen === 'defeat') {
      localStorage.removeItem(SAVE_KEY);
    } else {
      localStorage.setItem(SAVE_KEY, serializeState(state));
    }
  } catch {
    // ignore quota / restricted storage
  }
}

function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}

// === Tooltip Engine ===

let activeTipTarget = null;
document.addEventListener('pointermove', (e) => {
  if (dragging) {
    updateDrag(e);
    return;
  }
  const t = e.target.closest?.('[data-tip]');
  if (t && t.dataset.tip) {
    activeTipTarget = t;
    tooltipEl.textContent = t.dataset.tip;
    tooltipEl.classList.add('show');
    positionTooltip(e.clientX, e.clientY);
  } else {
    activeTipTarget = null;
    tooltipEl.classList.remove('show');
  }
});
document.addEventListener('pointerleave', () => {
  tooltipEl.classList.remove('show');
});

function positionTooltip(x, y) {
  const pad = 16;
  const w = tooltipEl.offsetWidth || 240;
  const h = tooltipEl.offsetHeight || 60;
  let left = x + pad;
  let top = y - h - 18;
  if (top < 12) top = y + pad;
  if (left + w > window.innerWidth - 10) left = window.innerWidth - w - 10;
  tooltipEl.style.left = `${Math.max(8, left)}px`;
  tooltipEl.style.top = `${Math.max(8, Math.min(window.innerHeight - h - 10, top))}px`;
}

// Unlock audio on first gesture
document.addEventListener('pointerdown', () => sound.unlock(), { once: true });

// === Dynamic Card Formatting & Transparency ===

function formatCardDescHtml(cardDef, liveState = null) {
  let text = cardDef.desc || '';
  const dmgOps = cardDef.effects.filter((e) => e.op === 'damage');
  const blkOps = cardDef.effects.filter((e) => e.op === 'block');
  const statusOps = cardDef.effects.filter((e) => e.op === 'addStatus');
  const drawOps = cardDef.effects.filter((e) => e.op === 'draw');

  dmgOps.forEach((op, i) => {
    const calc = liveState?.combat ? computeCardOpValues(liveState, op, null) : null;
    const val = calc ? calc.final : op.amount;
    const cls = calc && val > op.amount ? 'val-up' : calc && val < op.amount ? 'val-down' : '';
    text = text.replace(`{dmg${i}}`, `<span class="${cls}">${val}</span>`);
    if (op.bonusIfAbsPhaseAtLeast) text = text.replace(`{b${i}}`, `${op.bonusIfAbsPhaseAtLeast.bonus}`);
    if (op.scaleByAbsPhase) text = text.replace('{perPhase}', `${op.scaleByAbsPhase}`);
    if (op.scaleByChords) text = text.replace('{perChord}', `${op.scaleByChords}`);
  });
  blkOps.forEach((op, i) => {
    const calc = liveState?.combat ? computeCardOpValues(liveState, op, null) : null;
    const val = calc ? calc.final : op.amount;
    const cls = calc && val > op.amount ? 'val-up' : calc && val < op.amount ? 'val-down' : '';
    text = text.replace(`{blk${i}}`, `<span class="${cls}">${val}</span>`);
    if (op.bonusIfPhaseAtMost) text = text.replace(`{bb${i}}`, `${op.bonusIfPhaseAtMost.bonus}`);
    if (op.bonusIfPhaseEquals) text = text.replace(`{bb${i}}`, `${op.bonusIfPhaseEquals.bonus}`);
    if (op.bonusIfAbsPhaseAtLeast) text = text.replace(`{bb${i}}`, `${op.bonusIfAbsPhaseAtLeast.bonus}`);
    if (op.scaleByAbsPhase) text = text.replace('{perPhase}', `${op.scaleByAbsPhase}`);
  });
  statusOps.forEach((op, i) => {
    text = text.replace(`{s${i}}`, `${op.amount}`);
  });
  drawOps.forEach((op, i) => {
    text = text.replace(`{d${i}}`, `${op.amount}`);
  });
  return text;
}

function buildCardTooltip(cardInstance, liveState = null) {
  const def = getCardDef(cardInstance);
  if (!def) return '';
  const lines = [`${def.name} (비용 ${def.cost} · ${typeLabel(def.type)} · ${rarityLabel(def.rarity)})`];
  if (liveState?.combat) {
    for (const op of def.effects) {
      if (op.op === 'damage') {
        const calc = computeCardOpValues(liveState, op, null);
        lines.push(`피해 계산: ${calc.text}${calc.hits > 1 ? ` (×${calc.hits}회)` : ''}`);
      } else if (op.op === 'block') {
        const calc = computeCardOpValues(liveState, op, null);
        lines.push(`방어 계산: ${calc.text}`);
      }
    }
    const ph = previewCardPhase(liveState, cardInstance);
    if (ph.locked && def.phaseShift !== 0) {
      lines.push(`위상 고정 중: 이동하지 않음`);
    } else if (ph.kind === 'chord') {
      const ch = previewChordValues(liveState);
      lines.push(`위상 예측: ${fmtSigned(ph.from)} → ${fmtSigned(ph.to)} [화음 발동! 방어 ${ch.block.final} · 전체피해 ${ch.dmg.final}]`);
    } else if (ph.kind === 'shatter') {
      const sh = previewShatterValues(liveState);
      lines.push(`위상 예측: ${fmtSigned(ph.from)} → 0 [파열! 전체피해 ${sh.dmg.final} · 반동 ${sh.recoil}${sh.guardActive ? '(방진 차단)' : ''}]`);
    } else if (ph.kind === 'shift') {
      lines.push(`위상 예측: ${fmtSigned(ph.from)} → ${fmtSigned(ph.to)}`);
    }
  } else {
    lines.push(def.desc.replace(/\{[^}]+\}/g, '수치'));
  }
  if (def.exhaust) lines.push('소멸: 사용 후 이번 전투에서 제외됩니다.');
  return lines.join('\n');
}

function typeLabel(t) {
  return t === 'attack' ? '공격' : t === 'skill' ? '스킬' : '파워';
}
function rarityLabel(r) {
  return r === 'starter' ? '시작' : r === 'common' ? '일반' : r === 'uncommon' ? '고급' : '희귀';
}
function fmtSigned(n) {
  return n > 0 ? `+${n}` : `${n}`;
}

function buildEnemyIntentTooltip(enemy, intent) {
  const lines = [`${ENEMY_MAP[enemy.defId].name} — 예고: ${intent.name}`];
  if (intent.hits.length > 0) {
    lines.push(`피해 계산: ${intent.hits[0].text}${intent.hits.length > 1 ? ` (×${intent.hits.length}회 = 총 ${intent.totalDamage})` : ''}`);
  }
  if (intent.totalBlock > 0) lines.push(`방어 획득: +${intent.totalBlock}`);
  if (intent.phaseShift !== 0) lines.push(`위상 강제 이동: ${fmtSigned(intent.phaseShift)}`);
  if (intent.extras.length > 0) lines.push(`부가 효과: ${intent.extras.join(', ')}`);
  lines.push('적 예고 피해는 방어 적용 전 기준이며 실제 피해와 항상 동일합니다.');
  return lines.join('\n');
}

function buildStatusTooltip(statusId, stacks) {
  const def = STATUS_MAP[statusId];
  if (!def) return `${statusId} ${stacks}`;
  return `${def.name} (${stacks})\n${def.desc(stacks)}`;
}

// === Combat Event Playback (VFX, SFX, Floating Damage, Math Ticker) ===

function centerOf(selector) {
  const el = document.querySelector(selector);
  if (!el) return { x: window.innerWidth / 2, y: window.innerHeight * 0.42 };
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

function spawnFloat(x, y, text, cls, tipText) {
  const el = document.createElement('div');
  el.className = `float-num ${cls}`;
  el.style.left = `${x + (Math.random() - 0.5) * 28}px`;
  el.style.top = `${y - 24 + (Math.random() - 0.5) * 14}px`;
  el.textContent = text;
  if (tipText) el.dataset.tip = tipText;
  floatLayer.appendChild(el);
  setTimeout(() => el.remove(), 1400);
}

function showBanner(text, cls = '') {
  const el = document.createElement('div');
  el.className = `banner-flash ${cls}`;
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

function triggerShake(heavy = false) {
  appEl.classList.remove('shake-light', 'shake-heavy');
  void appEl.offsetWidth;
  appEl.classList.add(heavy ? 'shake-heavy' : 'shake-light');
  setTimeout(() => appEl.classList.remove('shake-light', 'shake-heavy'), 360);
}

function addTickerChip(text, cls, tip) {
  recentChips.unshift({ text, cls, tip });
  if (recentChips.length > 5) recentChips.length = 5;
}

function playEventsVisuals(events) {
  if (!events || !events.length) return;
  let heavyHit = false;
  for (const ev of events) {
    if (ev.type === 'card_play') {
      const def = CARD_MAP[ev.defId];
      sound.cardPlay(def?.type || 'attack');
      if (def?.type === 'attack') {
        const p = document.querySelector('.actor-card.player');
        if (p) { p.classList.remove('lunge-right'); void p.offsetWidth; p.classList.add('lunge-right'); }
      }
    } else if (ev.type === 'damage') {
      const sel = ev.target === 'player' ? '.actor-card.player' : `.actor-card.enemy[data-uid="${ev.target}"]`;
      const pos = centerOf(sel);
      const actorEl = document.querySelector(sel);
      if (actorEl) { actorEl.classList.remove('hit-flash'); void actorEl.offsetWidth; actorEl.classList.add('hit-flash'); }
      if (ev.isAttack) vfx.slash(pos.x, pos.y, ev.target === 'player' ? '#ff7c70' : '#f5d68a');
      vfx.burst(pos.x, pos.y, ev.hpLoss > 0 ? '#ff8b75' : '#80dcf7', Math.min(26, 8 + ev.amount), 190 + ev.amount * 6);
      sound.hit(ev.amount);
      const tip = `${ev.reason || '피해'}: ${ev.formula || ev.amount}\n방어 흡수 ${ev.blocked} / 체력 손실 ${ev.hpLoss}`;
      spawnFloat(pos.x, pos.y, ev.hpLoss > 0 ? `-${ev.hpLoss}` : `막음 ${ev.blocked}`, ev.hpLoss > 0 ? 'dmg' : 'blk', tip);
      addTickerChip(`${ev.reason || '피해'} ${ev.amount}`, 'dmg', tip);
      if (ev.amount >= 14) heavyHit = true;
    } else if (ev.type === 'block') {
      const sel = ev.target === 'player' ? '.actor-card.player' : `.actor-card.enemy[data-uid="${ev.target}"]`;
      const pos = centerOf(sel);
      vfx.ring(pos.x, pos.y, '#4ab6d6', 78, 0.38, 3);
      sound.block();
      const tip = `${ev.reason || '방어'}: ${ev.formula || ev.amount}`;
      spawnFloat(pos.x, pos.y, `+${ev.amount}`, 'blk', tip);
      addTickerChip(`방어 +${ev.amount}`, 'blk', tip);
    } else if (ev.type === 'phase') {
      sound.phaseShift(ev.to);
    } else if (ev.type === 'chord') {
      const pos = centerOf('.dial-frame');
      vfx.ring(pos.x, pos.y, '#52d1a0', 140, 0.55, 4);
      vfx.ring(pos.x, pos.y, '#f5d68a', 95, 0.42, 2.5);
      vfx.burst(pos.x, pos.y, '#52d1a0', 22, 240);
      sound.chord();
      showBanner('화음! CHORD', 'chord');
      addTickerChip(`화음 🛡${ev.block} ⚔${ev.damage}`, 'chord', `0 교차 발동!\n방어도 +${ev.block}, 적 전체 ${ev.damage} 피해`);
    } else if (ev.type === 'shatter') {
      const pos = centerOf('.dial-frame');
      vfx.ring(pos.x, pos.y, '#ff5f6d', 180, 0.55, 5);
      vfx.burst(pos.x, pos.y, '#ff786e', 32, 310);
      sound.shatter();
      showBanner('파열! SHATTER', 'shatter');
      triggerShake(true);
      addTickerChip(`파열 ⚔${ev.damage} 💔${ev.recoil}`, 'shatter', `위상 ±3 초과!\n적 전체 ${ev.damage} 피해, 자신 반동 ${ev.recoil}`);
    } else if (ev.type === 'heal' || ev.type === 'revive') {
      const pos = centerOf(ev.target && ev.target !== 'player' ? `.actor-card.enemy[data-uid="${ev.target}"]` : '.actor-card.player');
      sound.heal();
      spawnFloat(pos.x, pos.y, `+${ev.amount}`, 'heal', `체력 회복 +${ev.amount}`);
      if (ev.type === 'revive') showBanner('불사조 부활!', 'chord');
    } else if (ev.type === 'enemy_action') {
      const el = document.querySelector(`.actor-card.enemy[data-uid="${ev.uid}"]`);
      if (el) { el.classList.remove('lunge-left'); void el.offsetWidth; el.classList.add('lunge-left'); }
    } else if (ev.type === 'loop_broken') {
      showBanner('무한 연쇄 안전 차단!', 'shatter');
      addTickerChip('루프 차단', 'shatter', `${ev.source} (${ev.event}) 단계 ${ev.steps}에서 안전 차단됨`);
    } else if (ev.type === 'card_draw') {
      sound.cardDraw();
    }
  }
  if (heavyHit) triggerShake(false);
}

// === Render Helpers ===

function renderTopBar() {
  if (!state) return '';
  const relicHtml = state.relics
    .map((r) => {
      const def = RELIC_MAP[r.id];
      const tip = `${def.name} (${rarityLabel(def.rarity)})\n${def.desc}`;
      const badge = r.counter > 0 ? `<span class="relic-counter tabular">${r.counter}</span>` : '';
      return `<div class="relic-chip ${def.rarity}" data-tip="${escAttr(tip)}">${getIconSvg(def.icon)}${badge}</div>`;
    })
    .join('');

  return `
  <header class="topbar">
    <div class="topbar-left">
      <div class="stat-pill hp tabular" data-tip="체력: ${state.player.hp} / ${state.player.maxHp}\n0이 되면 여정이 종료됩니다.">♥ ${state.player.hp}/${state.player.maxHp}</div>
      <div class="stat-pill gold tabular" data-tip="골드: ${state.gold}\n상점에서 카드·유물·제거·물약 구매에 사용합니다.">✦ ${state.gold}</div>
      <div class="stat-pill floor tabular" data-tip="현재 위치: ${state.act}막 ${state.floor}/${TOTAL_FLOORS}층\n7층과 14층에 보스가 기다립니다.">▲ ${state.act}막 ${state.floor}/${TOTAL_FLOORS}</div>
      <button class="stat-pill seed" data-action="copy-seed" data-tip="같은 시드를 입력하면 동일한 맵·적·보상이 생성됩니다. 클릭해 복사">#${state.seed}</button>
    </div>
    <div class="topbar-relics">${relicHtml}</div>
    <div class="topbar-right">
      <button class="icon-btn" data-action="open-deck" data-tip="보유한 전체 덱 카드를 확인합니다.">덱 ${state.deck.length}</button>
      <button class="icon-btn" data-action="toggle-mute">${sound.muted ? '🔇 음소거' : '🔊 소리'}</button>
      <button class="icon-btn" data-action="go-title">처음으로</button>
    </div>
  </header>`;
}

function renderStatusRow(actor) {
  const chips = [];
  for (const id of STATUS_ORDER) {
    const v = getStatus(actor, id);
    if (!v) continue;
    const def = STATUS_MAP[id];
    const tip = buildStatusTooltip(id, v);
    chips.push(`
      <span class="status-chip" style="border-color:${def.color};color:${def.color}" data-tip="${escAttr(tip)}">
        <span class="st-icon">${getIconSvg(def.icon, def.color)}</span>
        <span class="tabular">${v}</span>
      </span>`);
  }
  return chips.length ? `<div class="status-row">${chips.join('')}</div>` : '';
}

function renderCardHtml(cardInstance, { liveState = null, index = 0, total = 1, fan = false, price = null, affordable = true, action = null, isNew = false, demoFocus = false } = {}) {
  const def = getCardDef(cardInstance);
  if (!def) return '';
  const playable = liveState?.combat ? canPlayCard(liveState, cardInstance.uid) : true;
  const phasePreview = liveState?.combat ? previewCardPhase(liveState, cardInstance) : null;
  const phaseClass =
    phasePreview?.kind === 'chord'
      ? 'preview-chord'
      : phasePreview?.kind === 'shatter'
        ? 'preview-shatter'
        : '';

  const tip = buildCardTooltip(cardInstance, liveState);
  let phasePill = '';
  if (def.phaseMode === 'mirror') phasePill = `<span class="card-phase-pill chord">반전</span>`;
  else if (def.phaseMode === 'set') phasePill = `<span class="card-phase-pill chord">0맞춤</span>`;
  else if (def.phaseMode === 'towardZero') phasePill = `<span class="card-phase-pill chord">0←${def.phaseShift}</span>`;
  else if (def.phaseShift > 0) phasePill = `<span class="card-phase-pill pos">위상 +${def.phaseShift}</span>`;
  else if (def.phaseShift < 0) phasePill = `<span class="card-phase-pill neg">위상 ${def.phaseShift}</span>`;

  let outcomeTag = '';
  if (phasePreview?.kind === 'chord') outcomeTag = `<span class="card-outcome-tag chord">화음!</span>`;
  else if (phasePreview?.kind === 'shatter') outcomeTag = `<span class="card-outcome-tag shatter">파열!</span>`;

  let styleAttr = '';
  if (fan) {
    const mid = (total - 1) / 2;
    const off = index - mid;
    const spread = Math.min(118, Math.max(66, 760 / Math.max(3, total)));
    const x = off * spread;
    const rot = off * Math.min(4.2, 24 / Math.max(4, total));
    const y = Math.abs(off) * Math.abs(off) * 3.8;
    styleAttr = `style="--card-x:${x.toFixed(1)}px; transform: translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${rot.toFixed(1)}deg); z-index:${10 + index}; animation-delay:${(index * 45)}ms;"`;
  }

  return `
  <div class="game-card type-${def.type} rarity-${def.rarity} ${!playable ? 'unplayable' : ''} ${phaseClass} ${isNew ? 'draw-enter' : ''} ${demoFocus ? 'demo-focus' : ''}"
       ${styleAttr}
       data-uid="${cardInstance.uid ?? ''}"
       data-def="${def.id}"
       ${action ? `data-action="${action}"` : ''}
       data-tip="${escAttr(tip)}">
    <div class="card-cost tabular">${def.cost}</div>
    ${phasePill}
    <div class="card-name ${cardInstance.upgraded ? 'upgraded' : ''}">${def.name}</div>
    <div class="card-art">${getIconSvg(def.icon)}</div>
    <div class="card-desc"><span>${formatCardDescHtml(def, liveState)}</span></div>
    <div class="card-type-row">
      <span>${typeLabel(def.type)} · ${rarityLabel(def.rarity)}</span>
      ${outcomeTag}
    </div>
    ${price !== null ? `<div class="price-tag tabular ${affordable ? '' : 'cant'}" style="position:absolute;bottom:-14px;left:50%;transform:translateX(-50%);">${price}G</div>` : ''}
  </div>`;
}

// === Screen Renderers ===

function renderTitleScreen() {
  const saved = loadSavedRun();
  const savedSeed = saved ? saved.seed : Math.floor(Math.random() * 90000) + 1000;
  return `
  <main class="title-screen">
    <div class="title-pendulum">${renderPendulumDialSvg(0)}</div>
    <h1 class="title-logo">공명첨탑</h1>
    <div class="title-sub">Resonance Spire</div>
    <p class="title-desc">
      진자의 위상(<code>-3 ~ +3</code>)을 흔들어 <strong>0을 교차하는 화음</strong>으로 방어와 연쇄 피해를 터뜨리고,
      한계를 넘어 <strong>파열</strong>을 감수하는 황동 천문대의 덱빌딩 로그라이크.
    </p>
    <div class="seed-box">
      <span>시드</span>
      <input id="seed-input" type="number" min="1" value="${seedParam ? parseInt(seedParam, 10) || 1 : savedSeed}" />
      <button class="icon-btn" data-action="rand-seed">무작위</button>
    </div>
    <div class="title-actions">
      <button class="btn-primary" data-action="new-run">새 여정 시작</button>
      ${saved ? `<button class="btn-secondary" data-action="continue-run">이어하기 (${saved.act}막 ${saved.floor}층 · ♥${saved.player.hp})</button>` : ''}
      <button class="btn-secondary" data-action="start-demo">봇 자동 관전</button>
      <button class="btn-secondary" data-action="start-verify">1,000판 검증</button>
    </div>
    <div class="title-footer">카드 60장 · 유물 25개 · 일반 적 12종 · 정예 3종 · 보스 2종 · 완전 오프라인 결정론 엔진</div>
  </main>`;
}

function renderMapScreen() {
  const avail = new Set(getAvailableNodes(state));
  const visited = new Set(state.visitedNodeIds);
  const rows = state.map.rows;
  const h = 1180;
  const topPad = 60;
  const botPad = 56;
  const yForFloor = (f) => {
    const base = h - botPad - ((f - 1) / (TOTAL_FLOORS - 1)) * (h - topPad - botPad);
    // Add extra visual breathing room between Act 1 Boss (7) and Act 2 start (8)
    return f >= 8 ? base - 26 : base + 14;
  };

  const edges = [];
  for (const row of rows) {
    for (const n of row) {
      const x1 = n.x * 100;
      const y1 = (yForFloor(n.floor) / h) * 100;
      for (const nid of n.next) {
        const tgt = state.map.nodes[nid];
        if (!tgt) continue;
        const x2 = tgt.x * 100;
        const y2 = (yForFloor(tgt.floor) / h) * 100;
        const active = n.id === state.currentNodeId && avail.has(nid);
        const done = visited.has(n.id) && visited.has(nid);
        edges.push(`<line x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%" stroke="${active ? '#f5d68a' : done ? '#d8b46a' : 'rgba(154,166,188,0.28)'}" stroke-width="${active ? 3.2 : done ? 2.4 : 1.5}" ${active ? 'stroke-dasharray="6 4"' : ''}/>`);
      }
    }
  }

  const floorTags = [];
  for (let f = 1; f <= TOTAL_FLOORS; f++) {
    floorTags.push(`<div class="floor-tag" style="top:${yForFloor(f)}px">${f}층</div>`);
  }

  const nodeIcons = { combat: '⚔', elite: '☠', shop: '⚖', rest: '🔥', event: '?', boss: '♛' };
  const nodeHtml = [];
  for (const row of rows) {
    for (const n of row) {
      const isAvail = avail.has(n.id);
      const isCur = n.id === state.currentNodeId;
      const isVis = visited.has(n.id);
      const cls = ['map-node', n.type, isAvail ? 'available' : '', isCur ? 'current' : '', isVis ? 'visited' : ''].join(' ');
      const desc =
        n.type === 'boss' ? (n.act === 1 ? '1막 보스: 대종루 수호자' : '최종 보스: 영원의 대진자')
          : n.type === 'elite' ? '강력한 정예 적과 유물 보상'
            : n.type === 'shop' ? '카드·유물 구매 및 덱 제거'
              : n.type === 'rest' ? '체력 회복, 카드 강화 또는 조율'
                : n.type === 'event' ? '선택형 조우 이벤트'
                  : '일반 전투 및 카드/골드 보상';
      const tip = `${n.act}막 ${n.floor}층 · ${NODE_LABELS[n.type]}\n${desc}`;
      nodeHtml.push(`
        <button class="${cls}" style="left:${n.x * 100}%; top:${yForFloor(n.floor)}px;"
                ${isAvail ? `data-action="enter-node" data-node="${n.id}"` : 'disabled'}
                data-tip="${escAttr(tip)}">
          <span class="node-icon">${nodeIcons[n.type]}</span>
          <span class="node-label">${NODE_LABELS[n.type]}</span>
        </button>`);
    }
  }

  const divY = (yForFloor(7) + yForFloor(8)) / 2;

  return `
  ${renderTopBar()}
  <main class="map-screen">
    <div class="map-header">
      <h2>${state.act}막 · 공명첨탑 지도</h2>
      <p>빛나는 다음 층의 노드를 선택해 올라가세요. 7층과 14층에는 보스가 있습니다.</p>
    </div>
    <div class="map-canvas">
      <svg class="map-edges" preserveAspectRatio="none">${edges.join('')}</svg>
      <div class="act-divider" style="top:${divY}px"><span>▲ 2막 — 고층 종루 ▲</span></div>
      ${floorTags.join('')}
      ${nodeHtml.join('')}
    </div>
  </main>`;
}

function renderCombatScreen() {
  const combat = state.combat;
  const hoverCard = hoveredCardUid ? combat.hand.find((c) => c.uid === hoveredCardUid) : null;
  const activeCard = dragging ? combat.hand.find((c) => c.uid === dragging.cardUid) : hoverCard;
  const preview = activeCard ? previewCardPhase(state, activeCard) : null;
  const chordVals = previewChordValues(state);
  const shatterVals = previewShatterValues(state);

  const phaseStateLabel =
    preview?.kind === 'chord' ? '화음 예고!'
      : preview?.kind === 'shatter' ? '파열 예고!'
        : Math.abs(combat.phase) >= 2 ? (combat.phase < 0 ? '저음 공명' : '고음 공명')
          : combat.phase === 0 ? '정적' : '미동';
  const phaseStateCls =
    preview?.kind === 'chord' ? 'chord'
      : preview?.kind === 'shatter' ? 'shatter'
        : combat.phase <= -2 ? 'bass' : combat.phase >= 2 ? 'treble' : '';

  const dialTip = [
    `현재 위상: ${fmtSigned(combat.phase)} (${Math.abs(combat.phase) >= 2 ? '공명 활성' : '기본'})`,
    `화음(0 교차·안착): 방어 +${chordVals.block.final} (${chordVals.block.text}), 적 전체 ${chordVals.dmg.final} (${chordVals.dmg.text})`,
    `파열(±3 초과): 적 전체 ${shatterVals.dmg.final} (${shatterVals.dmg.text}), 자신 반동 ${shatterVals.recoil}${shatterVals.guardActive ? '(방진 차단)' : ''}`,
    `이번 전투 화음 ${combat.chordsThisCombat}회 · 파열 ${combat.shattersThisCombat}회`,
  ].join('\n');

  const pHpPct = Math.max(0, (state.player.hp / state.player.maxHp) * 100);
  const playerHtml = `
    <div class="actor-card player">
      ${getPlayerSvg()}
      <div class="actor-name">조율자</div>
      <div class="hp-wrap" data-tip="플레이어 체력 ${state.player.hp} / ${state.player.maxHp}\n현재 방어도 ${state.player.block}">
        <div class="hp-fill player" style="width:${pHpPct}%"></div>
        <div class="hp-text tabular">${state.player.hp} / ${state.player.maxHp}</div>
        ${state.player.block > 0 ? `<div class="block-badge tabular">${state.player.block}</div>` : ''}
      </div>
      ${renderStatusRow(state.player)}
    </div>`;

  const enemiesHtml = combat.enemies
    .filter((e) => e.alive)
    .map((e) => {
      const def = ENEMY_MAP[e.defId];
      const intent = previewEnemyIntent(state, e);
      const intentCls = intent.totalDamage > 0 ? 'attack' : intent.totalBlock > 0 ? 'block' : 'buff';
      const intentLabel =
        intent.totalDamage > 0
          ? `⚔ ${intent.hitDamage}${intent.hitCount > 1 ? `×${intent.hitCount}` : ''}${intent.totalBlock > 0 ? ` 🛡${intent.totalBlock}` : ''}`
          : intent.totalBlock > 0
            ? `🛡 ${intent.totalBlock}`
            : `✦ ${intent.name}`;
      const hpPct = Math.max(0, (e.hp / e.maxHp) * 100);
      return `
      <div class="actor-card enemy ${dragging?.targetUid === e.uid ? 'target-hover' : ''}" data-uid="${e.uid}">
        <div class="intent-badge ${intentCls}" data-tip="${escAttr(buildEnemyIntentTooltip(e, intent))}">
          <span class="tabular">${intentLabel}</span>
          ${intent.phaseShift !== 0 ? `<span style="color:${intent.phaseShift > 0 ? '#ffb591' : '#85dcf2'};font-size:11px;">(${fmtSigned(intent.phaseShift)})</span>` : ''}
        </div>
        ${getEnemySvg(def.art, def.palette)}
        <div class="actor-name">${def.name}</div>
        <div class="hp-wrap" data-tip="${escAttr(`${def.name} 체력 ${e.hp}/${e.maxHp}\n현재 방어도 ${e.block}`)}">
          <div class="hp-fill" style="width:${hpPct}%"></div>
          <div class="hp-text tabular">${e.hp} / ${e.maxHp}</div>
          ${e.block > 0 ? `<div class="block-badge tabular">${e.block}</div>` : ''}
        </div>
        ${renderStatusRow(e)}
      </div>`;
    })
    .join('');

  const handHtml = combat.hand
    .map((card, i) =>
      renderCardHtml(card, {
        liveState: state,
        index: i,
        total: combat.hand.length,
        fan: true,
        isNew: !seenHandUids.has(card.uid),
        demoFocus: demoHighlightUid === card.uid,
      })
    )
    .join('');
  seenHandUids = new Set(combat.hand.map((c) => c.uid));

  const anyPlayable = combat.hand.some((c) => canPlayCard(state, c.uid));
  const tickerHtml = recentChips
    .map((c) => `<div class="math-chip ${c.cls}" data-tip="${escAttr(c.tip)}">${c.text}</div>`)
    .join('');

  return `
  ${renderTopBar()}
  <main class="combat-screen">
    <section class="arena" id="combat-arena">
      <div class="actor-col">${playerHtml}</div>
      <div class="dial-col">
        <div class="dial-frame" data-tip="${escAttr(dialTip)}">
          <div class="dial-title">
            <span>위상 진자</span>
            <span class="dial-state-badge ${phaseStateCls}">${fmtSigned(combat.phase)} · ${phaseStateLabel}</span>
          </div>
          ${renderPendulumDialSvg(combat.phase, preview)}
          <div class="dial-rules">
            <span class="rule-pill chord" data-tip="${escAttr(`화음(0 교차·안착): 방어 +${chordVals.block.final} (${chordVals.block.text}) / 적 전체 ${chordVals.dmg.final} (${chordVals.dmg.text})`)}">화음 🛡${chordVals.block.final} ⚔${chordVals.dmg.final}</span>
            <span class="rule-pill shatter" data-tip="${escAttr(`파열(±3 초과): 적 전체 ${shatterVals.dmg.final} (${shatterVals.dmg.text}) / 자신 반동 ${shatterVals.recoil}${shatterVals.guardActive ? '(방진 차단)' : ''}`)}">파열 ⚔${shatterVals.dmg.final} 💔${shatterVals.recoil}</span>
          </div>
        </div>
      </div>
      <div class="enemies-col">${enemiesHtml}</div>
      <div class="math-ticker">${tickerHtml}</div>
    </section>
    <section class="hand-zone">
      <div class="dock-left">
        <div class="energy-orb" data-tip="남은 에너지 ${combat.energy} / ${combat.maxEnergy}\n매 턴 시작 시 ${combat.maxEnergy}으로 회복됩니다.">
          <div class="energy-val tabular">${combat.energy}/${combat.maxEnergy}</div>
          <div class="energy-lbl">ENERGY</div>
        </div>
        <button class="pile-btn tabular" data-action="open-draw" data-tip="뽑을 더미에 남은 카드 보기">뽑기 ${combat.drawPile.length}</button>
      </div>
      <div class="hand-arc" id="hand-arc">${handHtml}</div>
      <div class="dock-right">
        <button class="end-turn-btn ${!anyPlayable && combat.isPlayerTurn ? 'ready' : ''}"
                data-action="end-turn"
                ${!combat.isPlayerTurn || mode === 'demo' ? 'disabled' : ''}>
          턴 종료
        </button>
        <button class="pile-btn tabular" data-action="open-discard" data-tip="버린 더미 카드 보기">버림 ${combat.discardPile.length}</button>
        ${combat.exhaustPile.length > 0 ? `<button class="pile-btn tabular" data-action="open-exhaust" data-tip="소멸/사용된 파워 보기">소멸 ${combat.exhaustPile.length}</button>` : ''}
      </div>
    </section>
  </main>`;
}

function renderRewardScreen() {
  const rw = state.reward;
  const relicDef = rw.relicId ? RELIC_MAP[rw.relicId] : null;
  const cardOffers = !rw.cardPicked
    ? rw.cards
        .map((defId, i) => `
          <div class="card-offer">
            ${renderCardHtml({ uid: -1 - i, defId, upgraded: false }, { action: 'pick-reward-card' })}
            <button class="icon-btn" data-action="pick-reward-card" data-idx="${i}">선택</button>
          </div>`)
        .join('')
    : '<p class="panel-sub">카드를 덱에 추가했습니다.</p>';

  return `
  ${renderTopBar()}
  <main class="panel-screen">
    <div class="panel-card">
      <h2>전투 승리 보상</h2>
      <p class="panel-sub">골드 <strong>+${rw.gold}</strong> 획득${rw.actHeal > 0 ? ` · 1막 돌파 회복 <strong>+${rw.actHeal} HP</strong>` : ''}</p>
      ${relicDef && !rw.relicTaken ? `
        <div class="relic-offer-row">
          <button class="relic-offer-btn" data-action="take-reward-relic">
            <span class="relic-offer-icon">${getIconSvg(relicDef.icon)}</span>
            <span><strong>유물 획득: ${relicDef.name}</strong><br/><span style="font-size:12px;color:#cdd6e5;">${relicDef.desc}</span></span>
          </button>
        </div>` : ''}
      <div class="card-row">${cardOffers}</div>
      <div style="display:flex;justify-content:center;gap:12px;">
        ${!rw.cardPicked ? '<button class="btn-secondary" data-action="skip-reward-card">카드 건너뛰기</button>' : ''}
        <button class="btn-primary" data-action="leave-sub">지도로 이동</button>
      </div>
    </div>
  </main>`;
}

function renderShopScreen() {
  const sh = state.shop;
  const cards = sh.cards
    .map((item, i) => {
      if (item.sold) return `<div class="card-offer" style="width:142px;opacity:0.35;justify-content:center;height:196px;">판매 완료</div>`;
      const ok = state.gold >= item.price;
      return `
      <div class="card-offer" ${ok ? `data-action="buy-shop-card" data-idx="${i}"` : ''}>
        ${renderCardHtml({ uid: -100 - i, defId: item.defId, upgraded: false }, { price: item.price, affordable: ok })}
        <button class="icon-btn" ${ok ? `data-action="buy-shop-card" data-idx="${i}"` : 'disabled'}>구매 (${item.price}G)</button>
      </div>`;
    })
    .join('');

  const relics = sh.relics
    .map((item, i) => {
      if (item.sold) return `<div class="relic-offer-btn" style="opacity:0.35;">판매 완료</div>`;
      const def = RELIC_MAP[item.id];
      const ok = state.gold >= item.price;
      return `
      <button class="relic-offer-btn" ${ok ? `data-action="buy-shop-relic" data-idx="${i}"` : 'disabled'}>
        <span class="relic-offer-icon">${getIconSvg(def.icon)}</span>
        <span><strong>${def.name}</strong> · <span style="color:var(--brass-bright)">${item.price}G</span><br/><span style="font-size:11.5px;color:#cdd6e5;">${def.desc}</span></span>
      </button>`;
    })
    .join('');

  return `
  ${renderTopBar()}
  <main class="panel-screen">
    <div class="panel-card">
      <h2>황동 상점</h2>
      <p class="panel-sub">보유 골드 <strong>${state.gold}G</strong></p>
      <div class="card-row">${cards}</div>
      <div class="relic-offer-row">${relics}</div>
      <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:12px;">
        <button class="btn-secondary" data-action="open-remove-modal" ${sh.removed || state.gold < sh.removePrice || state.deck.length <= 5 ? 'disabled' : ''}>
          ${sh.removed ? '카드 제거 완료' : `카드 1장 제거 (${sh.removePrice}G)`}
        </button>
        <button class="btn-secondary" data-action="buy-shop-tonic" ${sh.tonicBought || state.gold < sh.tonicPrice || state.player.hp >= state.player.maxHp ? 'disabled' : ''}>
          ${sh.tonicBought ? '물약 구매 완료' : `회복 물약 +35% HP (${sh.tonicPrice}G)`}
        </button>
        <button class="btn-primary" data-action="leave-sub">지도로 이동</button>
      </div>
    </div>
  </main>`;
}

function renderRestScreen() {
  const rs = state.rest;
  const healAmt = getRestHealAmount(state);
  const canUp = state.deck.some((c) => !c.upgraded);
  return `
  ${renderTopBar()}
  <main class="panel-screen">
    <div class="panel-card">
      <h2>휴식처</h2>
      <p class="panel-sub">${rs.used ? rs.result : '따뜻한 황동 화로 앞에서 다음 전투를 준비하세요.'}</p>
      ${!rs.used ? `
        <div class="choice-list">
          <button class="choice-btn" data-action="rest-heal">휴식 — 체력을 <strong>+${healAmt}</strong> 회복합니다 (${state.player.hp}/${state.player.maxHp})</button>
          <button class="choice-btn" data-action="open-upgrade-modal" ${canUp ? '' : 'disabled'}>강화 — 덱의 카드 1장을 <strong>+</strong> 버전으로 강화합니다</button>
          <button class="choice-btn" data-action="rest-tune">조율 — 최대 체력을 <strong>+5</strong> 영구 증가시킵니다</button>
        </div>` : `
        <div style="display:flex;justify-content:center;">
          <button class="btn-primary" data-action="leave-sub">지도로 이동</button>
        </div>`}
    </div>
  </main>`;
}

function renderEventScreen() {
  const ev = state.event;
  const def = EVENT_MAP[ev.id];
  return `
  ${renderTopBar()}
  <main class="panel-screen">
    <div class="panel-card">
      <h2>${def.title}</h2>
      <p class="panel-sub">${ev.resolved ? ev.outcomeText : def.text}</p>
      ${!ev.resolved ? `
        <div class="choice-list">
          ${def.choices
            .map((ch, i) => {
              const disabled = ch.requiresGold && state.gold < ch.requiresGold;
              return `<button class="choice-btn" data-action="event-choice" data-idx="${i}" ${disabled ? 'disabled' : ''}>${ch.label}${disabled ? ' (골드 부족)' : ''}</button>`;
            })
            .join('')}
        </div>` : `
        <div style="display:flex;justify-content:center;">
          <button class="btn-primary" data-action="leave-sub">지도로 이동</button>
        </div>`}
    </div>
  </main>`;
}

function renderEndScreen() {
  const won = state.screen === 'victory';
  const m = state.metrics;
  return `
  ${renderTopBar()}
  <main class="panel-screen">
    <div class="panel-card">
      <h2>${won ? '공명첨탑 제패!' : '여정 종료'}</h2>
      <p class="panel-sub">${won ? '영원의 대진자가 멈추고 첨탑에 고요한 화음이 울려 퍼집니다.' : `${state.floor}층에서 쓰러졌습니다.`}</p>
      <div class="summary-grid">
        <div class="summary-tile"><div class="k">도달 층</div><div class="v tabular">${state.floor}/${TOTAL_FLOORS}</div></div>
        <div class="summary-tile"><div class="k">승리 전투</div><div class="v tabular">${m.combatsWon}</div></div>
        <div class="summary-tile"><div class="k">총 화음</div><div class="v tabular">${m.chords}</div></div>
        <div class="summary-tile"><div class="k">총 파열</div><div class="v tabular">${m.shatters}</div></div>
        <div class="summary-tile"><div class="k">가한 피해</div><div class="v tabular">${m.damageDealt}</div></div>
        <div class="summary-tile"><div class="k">시드</div><div class="v tabular">#${state.seed}</div></div>
      </div>
      <div style="display:flex;justify-content:center;gap:12px;">
        <button class="btn-secondary" data-action="retry-seed">같은 시드 재도전</button>
        <button class="btn-primary" data-action="new-run">새 여정 시작</button>
        <button class="btn-secondary" data-action="go-title">타이틀로</button>
      </div>
    </div>
  </main>`;
}

function renderVerifyScreen() {
  const pct = Math.round((verifyProgress.done / Math.max(1, verifyProgress.total)) * 100);
  const rows = verifyResult
    ? verifyResult.checks
        .map(
          (c) => `
          <tr>
            <td>${c.name}</td>
            <td class="${c.pass ? 'badge-pass' : 'badge-fail'}">${c.pass ? 'PASS' : 'FAIL'}</td>
            <td class="tabular">${c.measured}</td>
            <td class="tabular">${c.expected}</td>
          </tr>`
        )
        .join('')
    : '';

  return `
  <main class="panel-screen">
    <div class="panel-card">
      <h2>엔진 무결성 검증 (?verify=1)</h2>
      ${!verifyResult ? `
        <p class="panel-sub">무작위 전투 1,000판 검증 진행 중… <strong class="tabular">${verifyProgress.done} / ${verifyProgress.total}</strong></p>
        <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
      ` : `
        <p class="panel-sub">결과: <strong class="${verifyResult.allPass ? 'badge-pass' : 'badge-fail'}">${verifyResult.allPass ? '모든 검사 통과' : '일부 실패'}</strong></p>
        <table class="verify-table">
          <thead><tr><th>검사 항목</th><th>판정</th><th>측정값</th><th>기준값</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div style="display:flex;justify-content:center;gap:12px;">
          <button class="btn-secondary" data-action="rerun-verify">다시 검증</button>
          <button class="btn-primary" data-action="go-title">타이틀로</button>
        </div>
      `}
    </div>
  </main>`;
}

function renderModal() {
  if (!modalState || !state) return '';
  let cards = [];
  if (modalState.kind === 'deck') cards = state.deck;
  else if (modalState.kind === 'draw') cards = state.combat?.drawPile || [];
  else if (modalState.kind === 'discard') cards = state.combat?.discardPile || [];
  else if (modalState.kind === 'exhaust') cards = state.combat?.exhaustPile || [];
  else if (modalState.kind === 'remove') cards = state.deck;
  else if (modalState.kind === 'upgrade') cards = state.deck.filter((c) => !c.upgraded);

  const action = modalState.kind === 'remove' ? 'confirm-remove' : modalState.kind === 'upgrade' ? 'confirm-upgrade' : null;
  const listHtml = cards.length
    ? cards.map((c) => renderCardHtml(c, { action })).join('')
    : '<p class="panel-sub">카드가 없습니다.</p>';

  return `
  <div class="modal-backdrop" data-action="close-modal">
    <div class="modal-body" data-stop="1">
      <div class="modal-head">
        <h3>${modalState.title} (${cards.length}장)</h3>
        <button class="icon-btn" data-action="close-modal">닫기</button>
      </div>
      <div class="card-row">${listHtml}</div>
    </div>
  </div>`;
}

function renderDemoBar() {
  if (mode !== 'demo') return '';
  const speeds = [1, 2, 4, 8, 16];
  return `
  <div class="demo-bar">
    <strong style="color:#7ef2c4;margin-right:4px;">DEMO</strong>
    <button data-action="demo-pause">${demoPaused ? '▶ 재개' : '⏸ 일시정지'}</button>
    ${speeds.map((sp) => `<button data-action="demo-speed" data-speed="${sp}" class="${demoSpeed === sp ? 'active' : ''}">${sp}×</button>`).join('')}
    <button data-action="demo-restart">새 판</button>
    <button data-action="go-title">나가기</button>
  </div>`;
}

function render() {
  let html = '';
  if (mode === 'title') html = renderTitleScreen();
  else if (mode === 'verify') html = renderVerifyScreen();
  else if (state.screen === 'map') html = renderMapScreen();
  else if (state.screen === 'combat') html = renderCombatScreen();
  else if (state.screen === 'reward') html = renderRewardScreen();
  else if (state.screen === 'shop') html = renderShopScreen();
  else if (state.screen === 'rest') html = renderRestScreen();
  else if (state.screen === 'event') html = renderEventScreen();
  else html = renderEndScreen();

  appEl.innerHTML = html + renderModal() + renderDemoBar();
  attachHandDragListeners();

  // Auto scroll map so current/next floor is centered nicely
  if (mode !== 'title' && mode !== 'verify' && state?.screen === 'map') {
    const ms = document.querySelector('.map-screen');
    if (ms) {
      const targetRatio = 1 - Math.max(0, state.floor - 1) / TOTAL_FLOORS;
      ms.scrollTop = Math.max(0, targetRatio * ms.scrollHeight - ms.clientHeight * 0.55);
    }
  }
}

// === Drag-to-Target Card Mechanics ===

function attachHandDragListeners() {
  if (mode === 'demo' || !state?.combat) return;
  const cards = document.querySelectorAll('.hand-arc .game-card');
  cards.forEach((el) => {
    const uid = Number(el.dataset.uid);
    el.addEventListener('pointerenter', () => {
      if (dragging) return;
      hoveredCardUid = uid;
      sound.cardHover();
      refreshPendulumPreview(uid);
    });
    el.addEventListener('pointerleave', () => {
      if (dragging) return;
      if (hoveredCardUid === uid) hoveredCardUid = null;
      refreshPendulumPreview(null);
    });
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (!canPlayCard(state, uid)) return;
      const card = state.combat.hand.find((c) => c.uid === uid);
      if (!card) return;
      const def = getCardDef(card);
      const rect = el.getBoundingClientRect();
      dragging = {
        cardUid: uid,
        def,
        startX: rect.left + rect.width / 2,
        startY: rect.top + rect.height / 2,
        curX: e.clientX,
        curY: e.clientY,
        moved: false,
        targetUid: null,
        ghostEl: null,
      };
      el.classList.add('selected-drag', 'dragging');
      tooltipEl.classList.remove('show');
      if (def.target !== 'enemy') {
        const g = document.createElement('div');
        g.className = 'drag-ghost-card';
        g.innerHTML = renderCardHtml(card, { liveState: state });
        document.body.appendChild(g);
        dragging.ghostEl = g;
      }
      updateDrag(e);
    });
  });
}

function refreshPendulumPreview(cardUid) {
  const dialFrame = document.querySelector('.dial-frame');
  if (!dialFrame || !state?.combat) return;
  const card = cardUid ? state.combat.hand.find((c) => c.uid === cardUid) : null;
  const preview = card ? previewCardPhase(state, card) : null;
  const svgWrap = dialFrame.querySelector('.pendulum-svg');
  if (svgWrap) {
    svgWrap.outerHTML = renderPendulumDialSvg(state.combat.phase, preview);
  }
  const badge = dialFrame.querySelector('.dial-state-badge');
  if (badge) {
    const lbl =
      preview?.kind === 'chord' ? '화음 예고!'
        : preview?.kind === 'shatter' ? '파열 예고!'
          : Math.abs(state.combat.phase) >= 2 ? (state.combat.phase < 0 ? '저음 공명' : '고음 공명')
            : state.combat.phase === 0 ? '정적' : '미동';
    badge.textContent = `${fmtSigned(state.combat.phase)} · ${lbl}`;
    badge.className = `dial-state-badge ${
      preview?.kind === 'chord' ? 'chord'
        : preview?.kind === 'shatter' ? 'shatter'
          : state.combat.phase <= -2 ? 'bass' : state.combat.phase >= 2 ? 'treble' : ''
    }`;
  }
}

function updateDrag(e) {
  if (!dragging) return;
  dragging.curX = e.clientX;
  dragging.curY = e.clientY;
  const dist = Math.hypot(e.clientX - dragging.startX, e.clientY - dragging.startY);
  if (dist > 14) dragging.moved = true;

  if (dragging.ghostEl) {
    dragging.ghostEl.style.left = `${e.clientX}px`;
    dragging.ghostEl.style.top = `${e.clientY}px`;
  }

  const arena = document.getElementById('combat-arena');
  const overArena = e.clientY < window.innerHeight - 210;

  if (dragging.def.target === 'enemy') {
    let hitEnemy = null;
    document.querySelectorAll('.actor-card.enemy').forEach((el) => {
      const r = el.getBoundingClientRect();
      const inside = e.clientX >= r.left - 18 && e.clientX <= r.right + 18 && e.clientY >= r.top - 18 && e.clientY <= r.bottom + 18;
      el.classList.toggle('target-hover', inside);
      if (inside) hitEnemy = Number(el.dataset.uid);
    });
    dragging.targetUid = hitEnemy;
    drawTargetArrow(dragging.startX, dragging.startY, e.clientX, e.clientY, hitEnemy !== null);
  } else {
    if (arena) arena.classList.toggle('play-drop-active', overArena);
    targetSvg.innerHTML = '';
  }
}

function drawTargetArrow(x1, y1, x2, y2, locked) {
  const cx = (x1 + x2) / 2;
  const cy = Math.min(y1, y2) - 120;
  const col = locked ? '#ff6f5c' : '#f5d68a';
  targetSvg.innerHTML = `
    <defs>
      <marker id="arrowHead" markerUnits="userSpaceOnUse" markerWidth="22" markerHeight="22" refX="16" refY="11" orient="auto">
        <path d="M2,3 L19,11 L2,19 L7,11 Z" fill="${col}"/>
      </marker>
    </defs>
    <path d="M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}" fill="none" stroke="${col}" stroke-width="${locked ? 4.5 : 3.5}" stroke-dasharray="10 7" stroke-linecap="round" marker-end="url(#arrowHead)"/>
    <circle cx="${x2}" cy="${y2}" r="${locked ? 18 : 10}" fill="none" stroke="${col}" stroke-width="2.2"/>
  `;
}

document.addEventListener('pointerup', (e) => {
  if (!dragging) return;
  const d = dragging;
  dragging = null;
  targetSvg.innerHTML = '';
  if (d.ghostEl) d.ghostEl.remove();
  const arena = document.getElementById('combat-arena');
  if (arena) arena.classList.remove('play-drop-active');
  document.querySelectorAll('.actor-card.enemy').forEach((el) => el.classList.remove('target-hover'));

  const alive = state?.combat?.enemies.filter((x) => x.alive) || [];
  let played = false;
  if (d.def.target === 'enemy') {
    if (d.targetUid) {
      played = playPlayerCard(d.cardUid, d.targetUid);
    } else if (!d.moved && alive.length === 1) {
      played = playPlayerCard(d.cardUid, alive[0].uid);
    } else if (e.clientY < window.innerHeight - 210 && alive.length === 1) {
      played = playPlayerCard(d.cardUid, alive[0].uid);
    }
  } else {
    if (e.clientY < window.innerHeight - 200 || !d.moved) {
      played = playPlayerCard(d.cardUid, null);
    }
  }
  if (!played) render();
});

// === Actions ===

function playPlayerCard(cardUid, targetUid) {
  if (!state?.combat) return false;
  const ok = playCard(state, cardUid, targetUid, { recordEvents: true });
  if (!ok) return false;
  hoveredCardUid = null;
  const evs = drainCombatEvents(state);
  saveRun();
  render();
  playEventsVisuals(evs);
  if (state.screen === 'victory') sound.victory();
  if (state.screen === 'defeat') sound.defeat();
  return true;
}

function handleEndTurn() {
  if (!state?.combat || !state.combat.isPlayerTurn) return;
  endPlayerTurn(state, { recordEvents: true });
  const evs = drainCombatEvents(state);
  saveRun();
  render();
  playEventsVisuals(evs);
  if (state.screen === 'victory') sound.victory();
  if (state.screen === 'defeat') sound.defeat();
}

function startNewRun(seed) {
  stopDemo();
  mode = 'game';
  recentChips = [];
  seenHandUids = new Set();
  modalState = null;
  state = createRun({ seed: seed || Math.floor(Math.random() * 90000) + 1, recordEvents: true });
  saveRun();
  render();
}

function startDemo() {
  stopDemo();
  mode = 'demo';
  demoPaused = false;
  const seed = seedParam ? parseInt(seedParam, 10) || 42 : Math.floor(Math.random() * 90000) + 1;
  demoRng = new SeededRNG((seed * 7919) >>> 0);
  recentChips = [];
  seenHandUids = new Set();
  modalState = null;
  state = createRun({ seed, recordEvents: true });
  render();
  scheduleDemoStep();
}

function stopDemo() {
  if (demoTimer) clearTimeout(demoTimer);
  demoTimer = null;
  demoHighlightUid = null;
}

function scheduleDemoStep() {
  if (mode !== 'demo' || demoPaused || !state) return;
  if (state.screen === 'victory' || state.screen === 'defeat') return;
  const delay = Math.max(45, Math.round(900 / demoSpeed));
  demoTimer = setTimeout(() => {
    if (mode !== 'demo' || demoPaused) return;
    if (state.screen === 'combat' && state.combat.isPlayerTurn) {
      const act = chooseCombatAction(state, 'smart', demoRng);
      if (act.kind === 'play') {
        demoHighlightUid = act.cardUid;
        render();
        setTimeout(() => {
          if (mode !== 'demo' || demoPaused) return;
          demoHighlightUid = null;
          playCard(state, act.cardUid, act.targetUid, { recordEvents: true });
          const evs = drainCombatEvents(state);
          render();
          playEventsVisuals(evs);
          scheduleDemoStep();
        }, Math.max(25, Math.round(320 / demoSpeed)));
        return;
      }
      if (act.kind === 'endTurn') {
        endPlayerTurn(state, { recordEvents: true });
        const evs = drainCombatEvents(state);
        render();
        playEventsVisuals(evs);
        scheduleDemoStep();
        return;
      }
    }
    stepRun(state, 'smart', demoRng, { recordEvents: true });
    const evs = drainCombatEvents(state);
    render();
    playEventsVisuals(evs);
    scheduleDemoStep();
  }, delay);
}

async function startVerify() {
  stopDemo();
  mode = 'verify';
  verifyResult = null;
  verifyProgress = { done: 0, total: 1000 };
  window.__verify = { done: false, checks: [] };
  render();

  const res = await runVerificationSuite({
    battles: 1000,
    seed: 2026,
    chunkSize: 40,
    onProgress: (done, total) => {
      verifyProgress = { done, total };
      render();
    },
  });
  verifyResult = res;
  window.__verify = res;
  render();
}

// === Global Click & Keyboard Handlers ===

appEl.addEventListener('click', (e) => {
  if (e.target.closest?.('[data-stop]') && !e.target.closest?.('[data-action]')) return;
  const btn = e.target.closest?.('[data-action]');
  if (!btn) return;
  const act = btn.dataset.action;
  sound.click();

  if (act === 'rand-seed') {
    const inp = document.getElementById('seed-input');
    if (inp) inp.value = String(Math.floor(Math.random() * 99999) + 1);
  } else if (act === 'new-run') {
    const inp = document.getElementById('seed-input');
    const seed = inp ? parseInt(inp.value, 10) || 1 : Math.floor(Math.random() * 99999) + 1;
    startNewRun(seed);
  } else if (act === 'retry-seed') {
    startNewRun(state.seed);
  } else if (act === 'continue-run') {
    const saved = loadSavedRun();
    if (saved) {
      mode = 'game';
      state = saved;
      seenHandUids = new Set(state.combat?.hand.map((c) => c.uid) || []);
      render();
    }
  } else if (act === 'start-demo' || act === 'demo-restart') {
    startDemo();
  } else if (act === 'start-verify' || act === 'rerun-verify') {
    startVerify();
  } else if (act === 'go-title') {
    stopDemo();
    mode = 'title';
    modalState = null;
    render();
  } else if (act === 'copy-seed') {
    try { navigator.clipboard?.writeText(String(state.seed)); } catch {}
    showBanner(`시드 #${state.seed} 복사됨`);
  } else if (act === 'toggle-mute') {
    sound.toggleMute();
    render();
  } else if (act === 'enter-node') {
    recentChips = [];
    seenHandUids = new Set();
    enterMapNode(state, btn.dataset.node, { recordEvents: true });
    const evs = drainCombatEvents(state);
    saveRun();
    render();
    playEventsVisuals(evs);
  } else if (act === 'end-turn') {
    handleEndTurn();
  } else if (act === 'pick-reward-card') {
    const idx = btn.dataset.idx !== undefined ? Number(btn.dataset.idx) : Math.abs(Number(btn.dataset.uid)) - 1;
    if (pickRewardCard(state, idx)) { saveRun(); render(); }
  } else if (act === 'skip-reward-card') {
    state.reward.cardPicked = true;
    saveRun();
    render();
  } else if (act === 'take-reward-relic') {
    if (takeRewardRelic(state)) { sound.gold(); saveRun(); render(); }
  } else if (act === 'leave-sub') {
    leaveSubScreen(state);
    saveRun();
    render();
  } else if (act === 'buy-shop-card') {
    if (buyShopCard(state, Number(btn.dataset.idx))) { sound.gold(); saveRun(); render(); }
  } else if (act === 'buy-shop-relic') {
    if (buyShopRelic(state, Number(btn.dataset.idx))) { sound.gold(); saveRun(); render(); }
  } else if (act === 'buy-shop-tonic') {
    if (buyShopTonic(state)) { sound.heal(); saveRun(); render(); }
  } else if (act === 'rest-heal') {
    if (restHeal(state)) { sound.heal(); saveRun(); render(); }
  } else if (act === 'rest-tune') {
    if (restTuneMaxHp(state)) { sound.chord(); saveRun(); render(); }
  } else if (act === 'event-choice') {
    if (chooseEventOption(state, Number(btn.dataset.idx))) { saveRun(); render(); }
  } else if (act === 'open-deck') {
    modalState = { kind: 'deck', title: '보유 덱' };
    render();
  } else if (act === 'open-draw') {
    modalState = { kind: 'draw', title: '뽑을 더미' };
    render();
  } else if (act === 'open-discard') {
    modalState = { kind: 'discard', title: '버린 더미' };
    render();
  } else if (act === 'open-exhaust') {
    modalState = { kind: 'exhaust', title: '소멸 / 파워' };
    render();
  } else if (act === 'open-remove-modal') {
    modalState = { kind: 'remove', title: '제거할 카드 선택' };
    render();
  } else if (act === 'open-upgrade-modal') {
    modalState = { kind: 'upgrade', title: '강화할 카드 선택' };
    render();
  } else if (act === 'confirm-remove') {
    if (buyShopRemove(state, Number(btn.dataset.uid))) {
      modalState = null;
      saveRun();
      render();
    }
  } else if (act === 'confirm-upgrade') {
    if (restUpgrade(state, Number(btn.dataset.uid))) {
      sound.chord();
      modalState = null;
      saveRun();
      render();
    }
  } else if (act === 'close-modal') {
    modalState = null;
    render();
  } else if (act === 'demo-pause') {
    demoPaused = !demoPaused;
    render();
    if (!demoPaused) scheduleDemoStep();
  } else if (act === 'demo-speed') {
    demoSpeed = Number(btn.dataset.speed) || 2;
    render();
  }
});

document.addEventListener('keydown', (e) => {
  if (mode === 'game' && state?.screen === 'combat' && state.combat?.isPlayerTurn) {
    if (e.key >= '1' && e.key <= '9') {
      const idx = Number(e.key) - 1;
      const card = state.combat.hand[idx];
      if (card && canPlayCard(state, card.uid)) {
        const alive = state.combat.enemies.filter((x) => x.alive);
        playPlayerCard(card.uid, alive[0]?.uid ?? null);
      }
    } else if (e.key === 'e' || e.key === 'E' || e.key === ' ') {
      if (!modalState) { e.preventDefault(); handleEndTurn(); }
    } else if (e.key === 'Escape' && modalState) {
      modalState = null;
      render();
    }
  } else if (e.key === 'Escape' && modalState) {
    modalState = null;
    render();
  }
});

function escAttr(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// === Boot ===
if (isVerifyMode) {
  startVerify();
} else if (isDemoParam) {
  startDemo();
} else {
  render();
}
