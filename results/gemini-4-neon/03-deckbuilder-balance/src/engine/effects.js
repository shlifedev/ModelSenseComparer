// Data-driven calculation engine with complete human-readable formula explanations.
// ZERO card, relic, enemy, or power IDs appear in this file.

export const CRESCENDO_BEAT = 4;
export const CRESCENDO_MULTIPLIER = 1.5;

export function getStatusValue(entity, statusId) {
  return (entity && entity.statuses && entity.statuses[statusId]) || 0;
}

export function getScaleValue(combat, actor, card, scaleBy) {
  if (!scaleBy) return 0;
  const mult = scaleBy.mult ?? 1;
  switch (scaleBy.stat) {
    case 'block':
      return (actor.block || 0) * mult;
    case 'beat':
      return (combat.beat || 1) * mult;
    case 'crescendo_count':
      return (combat.stats.crescendos || 0) * mult;
    case 'cards_played_turn':
      return (combat.turnStats.cardsPlayed || 0) * mult;
    case 'exhaust_count':
      return (combat.exhaustPile ? combat.exhaustPile.length : 0) * mult;
    case 'status':
      return getStatusValue(actor, scaleBy.status) * mult;
    default:
      return 0;
  }
}

export function getScaleLabel(scaleBy) {
  if (!scaleBy) return '';
  switch (scaleBy.stat) {
    case 'block': return '현재 방어';
    case 'beat': return '현재 박자';
    case 'crescendo_count': return '절정 횟수';
    case 'cards_played_turn': return '이번 턴 사용 카드';
    case 'exhaust_count': return '소멸 카드 수';
    case 'status': return scaleBy.label || scaleBy.status;
    default: return scaleBy.stat;
  }
}

function collectStatusModifiers(entity, registry, prop) {
  const out = [];
  if (!entity || !entity.statuses) return out;
  const statusIds = Object.keys(entity.statuses);
  for (let i = 0; i < statusIds.length; i++) {
    const id = statusIds[i];
    const stacks = entity.statuses[id];
    if (!stacks) continue;
    const def = registry.powers[id];
    if (!def || def[prop] === undefined) continue;
    out.push({ id, name: def.name, stacks, val: def[prop], def });
  }
  return out;
}

function collectRelicModifiers(combat, registry, prop) {
  const out = [];
  if (!combat || !combat.relics) return out;
  for (let i = 0; i < combat.relics.length; i++) {
    const relicId = combat.relics[i];
    const def = registry.relics[relicId];
    if (!def || !def.modifiers || def.modifiers[prop] === undefined) continue;
    out.push({ id: relicId, name: def.name, val: def.modifiers[prop] });
  }
  return out;
}

export function getCardSpec(cardInstance, registry) {
  const def = registry.cards[cardInstance.cardId];
  if (!def) return null;
  if (cardInstance.upgraded && def.upgraded) {
    return {
      ...def,
      ...def.upgraded,
      name: def.name + '+',
      effects: def.upgraded.effects || def.effects,
      cost: def.upgraded.cost !== undefined ? def.upgraded.cost : def.cost,
      beatStep: def.upgraded.beatStep !== undefined ? def.upgraded.beatStep : def.beatStep,
      desc: def.upgraded.desc || def.desc,
    };
  }
  return def;
}

export function getCardCostInfo(combat, cardInstance, registry) {
  const spec = getCardSpec(cardInstance, registry);
  const base = spec ? spec.cost : 0;
  if (base < 0) {
    return { cost: -1, base, steps: [{ text: '사용 불가' }], formula: '사용 불가' };
  }
  let cur = base;
  const steps = [{ text: `기본 비용 ${base}` }];
  if (cardInstance.costDeltaCombat) {
    cur += cardInstance.costDeltaCombat;
    const sign = cardInstance.costDeltaCombat >= 0 ? '+' : '';
    steps.push({ text: `전투 조정 ${sign}${cardInstance.costDeltaCombat} = ${cur}` });
  }
  if (cardInstance.costDeltaTurn) {
    cur += cardInstance.costDeltaTurn;
    const sign = cardInstance.costDeltaTurn >= 0 ? '+' : '';
    steps.push({ text: `이번 턴 조정 ${sign}${cardInstance.costDeltaTurn} = ${cur}` });
  }
  if (cardInstance.costOverrideTurn !== undefined && cardInstance.costOverrideTurn !== null) {
    cur = cardInstance.costOverrideTurn;
    steps.push({ text: `이번 턴 고정 = ${cur}` });
  }
  const finalCost = Math.max(0, cur);
  if (finalCost !== cur) {
    steps.push({ text: `최소 0 보정 = ${finalCost}` });
  }
  return {
    cost: finalCost,
    base,
    steps,
    formula: steps.map((s) => s.text).join(', '),
  };
}

export function matchesCondition(combat, when) {
  if (!when) return true;
  if (when.beat !== undefined && combat.beat !== when.beat) return false;
  if (when.beatIn && !when.beatIn.includes(combat.beat)) return false;
  if (when.crescendo && combat.beat !== CRESCENDO_BEAT) return false;
  if (when.playerBlockZero && (combat.player.block || 0) !== 0) return false;
  if (when.minBlock !== undefined && (combat.player.block || 0) < when.minBlock) return false;
  return true;
}

/**
 * Compute and explain Attack or Direct damage from `attacker` to `defender`.
 * Used identically by card previews, enemy intent previews, AND actual combat execution.
 */
export function computeDamage(combat, registry, opts) {
  const {
    baseAmount = 0,
    scaleBy = null,
    attacker,
    defender = null,
    isAttack = true,
    isCard = false,
    allowCrescendo = false,
    extraFlat = 0,
    extraLabel = null,
    skipFormula = false,
  } = opts;

  let val = baseAmount;
  const parts = skipFormula ? null : [`기본 ${baseAmount}`];

  if (scaleBy) {
    const scaled = getScaleValue(combat, attacker, null, scaleBy);
    if (scaled !== 0) {
      val += scaled;
      if (parts) {
        const sign = scaled >= 0 ? '+' : '';
        parts.push(`${getScaleLabel(scaleBy)} ${sign}${scaled} = ${val}`);
      }
    }
  }

  if (extraFlat) {
    val += extraFlat;
    if (parts) {
      const sign = extraFlat >= 0 ? '+' : '';
      parts.push(`${extraLabel || '보너스'} ${sign}${extraFlat} = ${val}`);
    }
  }

  // Crescendo bonus applies to player cards played on Beat 4 (before multiplicative debuffs)
  const isCrescendo = allowCrescendo && isCard && combat.beat === CRESCENDO_BEAT;
  if (isAttack && attacker) {
    // Additive outgoing attack bonuses (e.g. Strength)
    const adds = collectStatusModifiers(attacker, registry, 'outgoingAttackAdd');
    for (let i = 0; i < adds.length; i++) {
      const m = adds[i];
      const delta = m.stacks * (typeof m.val === 'number' ? m.val : 1);
      if (delta !== 0) {
        val += delta;
        if (parts) {
          const sign = delta >= 0 ? '+' : '';
          parts.push(`${m.name} ${sign}${delta} = ${val}`);
        }
      }
    }

    // Player relic flat attack bonuses
    if (attacker === combat.player) {
      const rAdds = collectRelicModifiers(combat, registry, 'outgoingAttackAdd');
      for (let i = 0; i < rAdds.length; i++) {
        val += rAdds[i].val;
        if (parts) parts.push(`${rAdds[i].name} +${rAdds[i].val} = ${val}`);
      }
    }
  }

  if (isCrescendo) {
    const nextVal = Math.floor(val * CRESCENDO_MULTIPLIER);
    if (parts) parts.push(`4박자 절정 ×${CRESCENDO_MULTIPLIER} = ${nextVal}`);
    val = nextVal;

    // Additive Resonance bonus on Crescendo
    const resAdds = collectStatusModifiers(attacker, registry, 'crescendoBonusAdd');
    for (let i = 0; i < resAdds.length; i++) {
      const m = resAdds[i];
      const delta = m.stacks * (typeof m.val === 'number' ? m.val : 1);
      if (delta !== 0) {
        val += delta;
        if (parts) parts.push(`${m.name} +${delta} = ${val}`);
      }
    }
  }

  if (isAttack && attacker) {
    // Multiplicative outgoing attack modifiers (e.g. Weak ×0.75)
    const mults = collectStatusModifiers(attacker, registry, 'outgoingAttackMult');
    for (let i = 0; i < mults.length; i++) {
      const m = mults[i];
      const nextVal = Math.floor(val * m.val);
      if (parts) parts.push(`${m.name} ×${m.val} = ${nextVal}`);
      val = nextVal;
    }
  }

  if (isAttack && defender) {
    // Multiplicative incoming attack modifiers (e.g. Vulnerable ×1.5)
    const inMults = collectStatusModifiers(defender, registry, 'incomingAttackMult');
    for (let i = 0; i < inMults.length; i++) {
      const m = inMults[i];
      const nextVal = Math.floor(val * m.val);
      if (parts) parts.push(`${m.name} ×${m.val} = ${nextVal}`);
      val = nextVal;
    }
  }

  if (val < 0) {
    val = 0;
    if (parts) parts.push('최소 0 보정 = 0');
  }

  return {
    value: val,
    base: baseAmount,
    isCrescendo,
    formula: parts ? parts.join(', ') : '',
  };
}

/**
 * Compute and explain Block gained by `actor`.
 */
export function computeBlock(combat, registry, opts) {
  const {
    baseAmount = 0,
    scaleBy = null,
    actor,
    isCard = false,
    allowCrescendo = false,
    skipFormula = false,
  } = opts;

  let val = baseAmount;
  const parts = skipFormula ? null : [`기본 ${baseAmount}`];

  if (scaleBy) {
    const scaled = getScaleValue(combat, actor, null, scaleBy);
    if (scaled !== 0) {
      val += scaled;
      if (parts) parts.push(`${getScaleLabel(scaleBy)} +${scaled} = ${val}`);
    }
  }

  if (isCard && actor) {
    const adds = collectStatusModifiers(actor, registry, 'blockAdd');
    for (let i = 0; i < adds.length; i++) {
      const m = adds[i];
      const delta = m.stacks * (typeof m.val === 'number' ? m.val : 1);
      if (delta !== 0) {
        val += delta;
        if (parts) {
          const sign = delta >= 0 ? '+' : '';
          parts.push(`${m.name} ${sign}${delta} = ${val}`);
        }
      }
    }
  }

  const isCrescendo = allowCrescendo && isCard && combat.beat === CRESCENDO_BEAT;
  if (isCrescendo) {
    const nextVal = Math.floor(val * CRESCENDO_MULTIPLIER);
    if (parts) parts.push(`4박자 절정 ×${CRESCENDO_MULTIPLIER} = ${nextVal}`);
    val = nextVal;

    const resAdds = collectStatusModifiers(actor, registry, 'crescendoBonusAdd');
    for (let i = 0; i < resAdds.length; i++) {
      const m = resAdds[i];
      const delta = m.stacks * (typeof m.val === 'number' ? m.val : 1);
      if (delta !== 0) {
        val += delta;
        if (parts) parts.push(`${m.name} +${delta} = ${val}`);
      }
    }
  }

  if (isCard && actor) {
    const mults = collectStatusModifiers(actor, registry, 'blockMult');
    for (let i = 0; i < mults.length; i++) {
      const m = mults[i];
      const nextVal = Math.floor(val * m.val);
      if (parts) parts.push(`${m.name} ×${m.val} = ${nextVal}`);
      val = nextVal;
    }
  }

  if (val < 0) {
    val = 0;
    if (parts) parts.push('최소 0 보정 = 0');
  }

  return {
    value: val,
    base: baseAmount,
    isCrescendo,
    formula: parts ? parts.join(', ') : '',
  };
}

/**
 * Single source of truth for previewing AND resolving an enemy's attack intent.
 */
export function computeEnemyIntentPreview(combat, enemy, registry, skipFormula = false) {
  const intent = enemy.intent;
  if (!intent) return null;
  const preview = {
    type: intent.type,
    label: intent.label || intent.type,
    damagePerHit: 0,
    hits: 0,
    totalDamage: 0,
    damageFormula: '',
    block: 0,
    blockFormula: '',
    extras: [],
  };

  const effects = intent.effects || [];
  for (let i = 0; i < effects.length; i++) {
    const eff = effects[i];
    if (eff.op === 'damage' && eff.kind !== 'direct') {
      const hits = eff.times || 1;
      const calc = computeDamage(combat, registry, {
        baseAmount: eff.amount,
        attacker: enemy,
        defender: combat.player,
        isAttack: true,
        isCard: false,
        allowCrescendo: false,
        skipFormula,
      });
      preview.damagePerHit = calc.value;
      preview.hits = hits;
      preview.totalDamage = calc.value * hits;
      if (!skipFormula) {
        preview.damageFormula = hits > 1
          ? `${calc.formula} (×${hits}타 = 총 ${preview.totalDamage})`
          : calc.formula;
      }
    } else if (eff.op === 'block') {
      const bCalc = computeBlock(combat, registry, {
        baseAmount: eff.amount,
        actor: enemy,
        isCard: false,
        allowCrescendo: false,
        skipFormula,
      });
      preview.block += bCalc.value;
      if (!skipFormula) preview.blockFormula = bCalc.formula;
    } else if (eff.op === 'status') {
      const pDef = registry.powers[eff.status];
      const name = pDef ? pDef.name : eff.status;
      preview.extras.push(`${name} ${eff.amount}`);
    } else if (eff.op === 'set_beat_hazard') {
      preview.extras.push(`${eff.beat}박자 함정(${eff.damage})`);
    } else if (eff.op === 'add_card') {
      const cDef = registry.cards[eff.cardId] || registry.statusCards[eff.cardId];
      preview.extras.push(`${cDef ? cDef.name : eff.cardId} ×${eff.count || 1}`);
    }
  }
  return preview;
}

/**
 * Preview all dynamic numbers on a player card against an optional target enemy.
 */
export function explainCard(combat, cardInstance, registry, targetEnemy = null) {
  const spec = getCardSpec(cardInstance, registry);
  if (!spec) return null;
  const costInfo = getCardCostInfo(combat, cardInstance, registry);
  const effects = [];
  const isCrescendo = combat.beat === CRESCENDO_BEAT;

  for (let i = 0; i < spec.effects.length; i++) {
    const eff = spec.effects[i];
    const active = matchesCondition(combat, eff.when);
    if (eff.op === 'damage') {
      const isAttack = eff.kind !== 'direct';
      let times = eff.times || 1;
      if (eff.timesScale) {
        times = Math.min(
          eff.timesMax || 99,
          (eff.timesBase || 0) + getScaleValue(combat, combat.player, cardInstance, eff.timesScale)
        );
      }
      const calc = computeDamage(combat, registry, {
        baseAmount: eff.amount,
        scaleBy: eff.scaleBy,
        attacker: combat.player,
        defender: targetEnemy,
        isAttack,
        isCard: true,
        allowCrescendo: !eff.noCrescendo,
      });
      effects.push({
        op: 'damage',
        active,
        value: calc.value,
        times,
        total: calc.value * times,
        formula: times > 1 ? `${calc.formula} (×${times}타 = ${calc.value * times})` : calc.formula,
        when: eff.when || null,
        target: eff.target,
      });
    } else if (eff.op === 'block') {
      const calc = computeBlock(combat, registry, {
        baseAmount: eff.amount,
        scaleBy: eff.scaleBy,
        actor: combat.player,
        isCard: true,
        allowCrescendo: !eff.noCrescendo,
      });
      effects.push({
        op: 'block',
        active,
        value: calc.value,
        formula: calc.formula,
        when: eff.when || null,
      });
    } else {
      effects.push({
        op: eff.op,
        active,
        amount: eff.amount,
        status: eff.status,
        when: eff.when || null,
      });
    }
  }

  return {
    spec,
    costInfo,
    isCrescendo,
    effects,
  };
}
