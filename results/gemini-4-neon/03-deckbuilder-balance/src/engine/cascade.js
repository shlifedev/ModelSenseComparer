// Deterministic FIFO Event Cascade Engine with Priority Ordering & Infinite Loop Guard.
//
// Processing Order Rules:
//   1. FIFO Event Queue: Events emitted by an action or trigger are queued at the tail
//      and processed strictly in arrival order.
//   2. Deterministic Listener Priority within an Event:
//        (a) Explicit trigger.priority ascending (default 50)
//        (b) Source layer: relic (acquisition order) -> player_power -> enemy_power (left-to-right) -> beat_hazard
//        (c) Trigger declaration index on that source
//   3. Infinite Loop Protection:
//        - Hard cap on total cascade events per root action (MAX_CASCADE_EVENTS = 64)
//        - Per-listener repeat cap within one root cascade (MAX_LISTENER_FIRES = 6)
//        - When either limit trips, the cascade halts immediately, flags loopDetected=true,
//          records the exact cycle trace in combat.loopReports and combat.log, and leaves
//          combat state clean and playable.
//
// ZERO card, relic, enemy, or power IDs appear in this file.

export const MAX_CASCADE_EVENTS = 64;
export const MAX_LISTENER_FIRES = 6;

export function createCascadeContext() {
  return {
    queue: [],
    processedCount: 0,
    listenerFireCounts: Object.create(null),
    trace: [],
    loopDetected: false,
    loopReason: null,
  };
}

export function enqueueEvent(ctx, event) {
  if (ctx.loopDetected) return;
  ctx.queue.push(event);
}

function collectListeners(combat, registry, event) {
  const listeners = [];

  // Layer 1: Relics (acquisition order)
  const relics = combat.relics || [];
  for (let i = 0; i < relics.length; i++) {
    const rId = relics[i];
    const def = registry.relics[rId];
    if (!def || !def.triggers) continue;
    for (let t = 0; t < def.triggers.length; t++) {
      const trig = def.triggers[t];
      if (trig.on !== event.type) continue;
      listeners.push({
        priority: trig.priority ?? 50,
        layer: 1,
        sourceOrder: i,
        trigIndex: t,
        key: `relic:${i}:${t}:${event.type}`,
        sourceName: def.name,
        sourceType: 'relic',
        owner: combat.player,
        trigger: trig,
        stacks: 1,
      });
    }
  }

  // Layer 2: Player Powers / Statuses (application order)
  const pOrder = combat.player.statusOrder || Object.keys(combat.player.statuses || {});
  for (let i = 0; i < pOrder.length; i++) {
    const sId = pOrder[i];
    const stacks = combat.player.statuses[sId] || 0;
    if (stacks <= 0) continue;
    const def = registry.powers[sId];
    if (!def || !def.triggers) continue;
    for (let t = 0; t < def.triggers.length; t++) {
      const trig = def.triggers[t];
      if (trig.on !== event.type) continue;
      listeners.push({
        priority: trig.priority ?? 50,
        layer: 2,
        sourceOrder: i,
        trigIndex: t,
        key: `player_power:${sId}:${t}:${event.type}`,
        sourceName: def.name,
        sourceType: 'player_power',
        owner: combat.player,
        trigger: trig,
        stacks,
      });
    }
  }

  // Layer 3: Enemy Powers / Statuses (left-to-right enemy index)
  for (let eIdx = 0; eIdx < combat.enemies.length; eIdx++) {
    const enemy = combat.enemies[eIdx];
    if (enemy.hp <= 0) continue;
    const eOrder = enemy.statusOrder || Object.keys(enemy.statuses || {});
    for (let i = 0; i < eOrder.length; i++) {
      const sId = eOrder[i];
      const stacks = enemy.statuses[sId] || 0;
      if (stacks <= 0) continue;
      const def = registry.powers[sId];
      if (!def || !def.triggers) continue;
      for (let t = 0; t < def.triggers.length; t++) {
        const trig = def.triggers[t];
        if (trig.on !== event.type) continue;
        listeners.push({
          priority: trig.priority ?? 50,
          layer: 3,
          sourceOrder: eIdx * 100 + i,
          trigIndex: t,
          key: `enemy_power:${enemy.uid}:${sId}:${t}:${event.type}`,
          sourceName: `${enemy.name}·${def.name}`,
          sourceType: 'enemy_power',
          owner: enemy,
          trigger: trig,
          stacks,
        });
      }
    }
  }

  // Layer 4: Ad-hoc custom triggers registered on combat (e.g. Beat Hazards or test hooks)
  const custom = combat.customTriggers || [];
  for (let i = 0; i < custom.length; i++) {
    const ct = custom[i];
    if (ct.on !== event.type) continue;
    listeners.push({
      priority: ct.priority ?? 60,
      layer: 4,
      sourceOrder: i,
      trigIndex: 0,
      key: `custom:${ct.uid || i}:${event.type}`,
      sourceName: ct.sourceName || '커스텀 트리거',
      sourceType: 'custom',
      owner: ct.owner === 'player' ? combat.player : combat.player,
      trigger: ct,
      stacks: ct.stacks || 1,
    });
  }

  listeners.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (a.layer !== b.layer) return a.layer - b.layer;
    if (a.sourceOrder !== b.sourceOrder) return a.sourceOrder - b.sourceOrder;
    return a.trigIndex - b.trigIndex;
  });

  return listeners;
}

function matchesTriggerFilter(combat, listener, event) {
  const trig = listener.trigger;
  const f = trig.filter;
  if (!f) return true;

  if (f.ownerIsTarget && event.target !== listener.owner) return false;
  if (f.ownerIsSource && event.source !== listener.owner) return false;
  if (f.targetIsPlayer && event.target !== combat.player) return false;
  if (f.sourceIsPlayer && event.source !== combat.player) return false;
  if (f.targetIsEnemy && event.target === combat.player) return false;
  if (f.attackOnly && !event.isAttack) return false;
  if (f.hpLossOnly && !(event.hpLoss > 0)) return false;
  if (f.incomingPositive && !(event.incoming > 0)) return false;
  if (f.minAmount !== undefined && (event.amount || 0) < f.minAmount) return false;
  if (f.cardType && (!event.cardSpec || event.cardSpec.type !== f.cardType)) return false;
  if (f.beat !== undefined && combat.beat !== f.beat) return false;
  if (f.playerBlockZero && (combat.player.block || 0) !== 0) return false;
  if (f.turn !== undefined && combat.turn !== f.turn) return false;

  // Counter-based triggers (e.g. everyNth: 4, or firstTimeCombat: true)
  if (f.firstTimeCombat) {
    const usedKey = `once_combat:${listener.key}`;
    if (combat.triggerCounters[usedKey]) return false;
  }
  if (f.maxPerTurn !== undefined) {
    const turnKey = `turn:${combat.turn}:${listener.key}`;
    if ((combat.triggerCounters[turnKey] || 0) >= f.maxPerTurn) return false;
  }
  if (f.maxPerCombat !== undefined) {
    const cKey = `combat:${listener.key}`;
    if ((combat.triggerCounters[cKey] || 0) >= f.maxPerCombat) return false;
  }
  if (f.everyN !== undefined) {
    const nKey = `everyN:${listener.key}`;
    const nextCount = (combat.triggerCounters[nKey] || 0) + 1;
    combat.triggerCounters[nKey] = nextCount;
    if (nextCount % f.everyN !== 0) return false;
  }

  return true;
}

export function drainCascade(combat, registry, ctx, executeEffectFn) {
  while (ctx.queue.length > 0 && !combat.result) {
    if (ctx.processedCount >= MAX_CASCADE_EVENTS) {
      ctx.loopDetected = true;
      ctx.loopReason = `이벤트 연쇄 한도(${MAX_CASCADE_EVENTS}회) 초과로 무한 루프를 안전하게 차단했습니다.`;
      recordLoopBreak(combat, ctx);
      break;
    }

    const event = ctx.queue.shift();
    ctx.processedCount++;

    const listeners = collectListeners(combat, registry, event);
    for (let i = 0; i < listeners.length; i++) {
      if (combat.result || ctx.loopDetected) break;
      const listener = listeners[i];

      // Check owner alive
      if (listener.owner && listener.owner.hp <= 0) continue;

      if (!matchesTriggerFilter(combat, listener, event)) continue;

      // Loop guard: check how many times this exact listener fired in this single root cascade
      const fireCount = (ctx.listenerFireCounts[listener.key] || 0) + 1;
      ctx.listenerFireCounts[listener.key] = fireCount;

      if (fireCount > MAX_LISTENER_FIRES) {
        ctx.loopDetected = true;
        const recent = ctx.trace.slice(-6).join(' → ');
        ctx.loopReason = `동일 트리거(${listener.sourceName}:${event.type})가 단일 연쇄에서 ${MAX_LISTENER_FIRES}회 초과 반복되어 무한 루프를 차단했습니다. [${recent}]`;
        recordLoopBreak(combat, ctx);
        break;
      }

      // Record per-turn / per-combat counters AFTER guard check
      const f = listener.trigger.filter;
      if (f) {
        if (f.firstTimeCombat) combat.triggerCounters[`once_combat:${listener.key}`] = 1;
        if (f.maxPerTurn !== undefined) {
          const turnKey = `turn:${combat.turn}:${listener.key}`;
          combat.triggerCounters[turnKey] = (combat.triggerCounters[turnKey] || 0) + 1;
        }
        if (f.maxPerCombat !== undefined) {
          const cKey = `combat:${listener.key}`;
          combat.triggerCounters[cKey] = (combat.triggerCounters[cKey] || 0) + 1;
        }
      }

      ctx.trace.push(`${listener.sourceName}(${event.type})`);

      // Execute each declarative effect in trigger.effects
      const effects = listener.trigger.effects || [];
      for (let e = 0; e < effects.length; e++) {
        if (combat.result || ctx.loopDetected) break;
        const rawEff = effects[e];
        const eff = listener.trigger.scaleByStacks
          ? { ...rawEff, amount: (rawEff.amount ?? 1) * listener.stacks }
          : rawEff;
        executeEffectFn(combat, registry, ctx, eff, {
          actor: listener.owner,
          event,
          sourceName: listener.sourceName,
          isTriggered: true,
        });
      }
    }
  }

  return ctx;
}

function recordLoopBreak(combat, ctx) {
  const report = {
    turn: combat.turn,
    processedEvents: ctx.processedCount,
    reason: ctx.loopReason,
    trace: ctx.trace.slice(-10),
  };
  combat.loopReports.push(report);
  if (!combat.headless) {
    combat.log.push({
      kind: 'loop_broken',
      text: `⚠ ${ctx.loopReason}`,
      formula: ctx.trace.slice(-8).join(' → '),
    });
    combat.visualEvents.push({
      type: 'loop_broken',
      reason: ctx.loopReason,
    });
  }
}
