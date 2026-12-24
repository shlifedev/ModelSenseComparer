// ?demo=1 Automated Smart Bot Playback Controller with Speed Controls.

import { chooseSmartAction } from '../bot/smartBot.js';
import { applyBotAction } from '../bot/randomBot.js';

export class DemoController {
  constructor(app, registry) {
    this.app = app;
    this.registry = registry;
    this.active = false;
    this.paused = false;
    this.speed = 2; // 0.5x, 1x, 2x, 4x, 8x
    this.timer = null;
    this.steps = 0;
    this.lastActionLabel = '준비 중...';
  }

  start() {
    this.active = true;
    this.paused = false;
    this.steps = 0;
    this.scheduleNext();
  }

  stop() {
    this.active = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  setSpeed(mult) {
    this.speed = mult;
    this.app.renderDemoBanner();
  }

  togglePause() {
    this.paused = !this.paused;
    this.app.renderDemoBanner();
    if (!this.paused && this.active && !this.timer) {
      this.scheduleNext();
    }
  }

  getDelayMs(phase) {
    const base =
      phase === 'combat' ? 520 : phase === 'map' ? 650 : phase === 'reward' ? 600 : 520;
    return Math.max(45, Math.round(base / this.speed));
  }

  scheduleNext() {
    if (!this.active || this.paused) return;
    const run = this.app.run;
    if (!run || run.phase === 'victory' || run.phase === 'defeat' || this.steps > 2500) {
      this.active = false;
      this.lastActionLabel =
        run && run.phase === 'victory' ? '승리! 데모 완료' : '패배 · 데모 완료';
      this.app.render();
      return;
    }

    const delay = this.getDelayMs(run.phase);
    this.timer = setTimeout(() => {
      this.timer = null;
      this.tick();
    }, delay);
  }

  tick() {
    if (!this.active || this.paused) return;
    const run = this.app.run;
    if (!run || run.phase === 'victory' || run.phase === 'defeat') {
      this.active = false;
      this.app.render();
      return;
    }

    const action = chooseSmartAction(run, this.registry);
    this.lastActionLabel = this.describeAction(run, action);
    this.steps++;

    if (!action) {
      this.active = false;
      this.app.render();
      return;
    }

    // Highlight chosen card briefly before executing in slower speeds
    if (action.kind === 'combat_play' && this.speed <= 4) {
      this.app.highlightDemoCard(action.handIndex, action.targetUid);
    }

    const prevVisualCheck = run.phase === 'combat';
    applyBotAction(run, action, this.registry);

    if (prevVisualCheck && run.combat && run.combat.visualEvents) {
      this.app.playVisualFeedback(run.combat.visualEvents, this.speed);
    }

    this.app.render();
    this.scheduleNext();
  }

  describeAction(run, action) {
    if (!action) return '대기';
    switch (action.kind) {
      case 'map': {
        const n = run.map.nodeById[action.nodeId];
        return n ? `${n.floor}층 [${n.type}] 이동` : '맵 이동';
      }
      case 'combat_play': {
        const c = run.combat && run.combat.hand[action.handIndex];
        const def = c ? this.registry.cards[c.cardId] : null;
        return def ? `[${run.combat.beat}박자] ${def.name}${c.upgraded ? '+' : ''} 사용` : '카드 사용';
      }
      case 'combat_end_turn':
        return '턴 종료 (적 행동)';
      case 'reward_relic':
        return `유물 [${this.registry.relics[action.relicId]?.name || action.relicId}] 획득`;
      case 'reward_card':
        return action.index === -1
          ? '카드 보상 건너뛰기'
          : `카드 [${this.registry.cards[run.reward.cardChoices[action.index]?.cardId]?.name || ''}] 채택`;
      case 'reward_finish':
        return '다음 층으로 이동';
      case 'shop_buy_relic':
        return '상점 유물 구매';
      case 'shop_buy_card':
        return '상점 카드 구매';
      case 'shop_remove':
        return '상점 카드 제거';
      case 'shop_leave':
        return '상점 퇴장';
      case 'rest_heal':
        return '휴식 (체력 회복)';
      case 'rest_upgrade':
        return '모루 강화';
      case 'event_choose':
        return `이벤트 선택 #${action.index + 1}`;
      case 'event_leave':
        return '이벤트 완료';
      default:
        return action.kind;
    }
  }
}
