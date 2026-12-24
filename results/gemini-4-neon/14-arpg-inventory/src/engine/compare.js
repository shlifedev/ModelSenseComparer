// 2-Second Conclusion-First Equipment Comparison Engine
// Accurately handles:
// - 2H Weapon vs 1H Weapon + Off-Hand (Shield / Focus)
// - 1H Weapon or Off-Hand vs Currently Equipped 2H Weapon
// - Set Bonus Breaks AND Set Bonus Completions
// - Elemental Resistance Cap Breaches (75% / 80%) AND Cap Reaches
// - Dual Ring Slots (auto-selects smart recommendation + allows instant Ring1/Ring2 switching)
// - Socketed Gem awareness

import { EQUIP_SLOT_MAP, SETS } from '../data/world.js';
import { computeCharacterStats } from './stats.js';

export function getCandidateTargetSlots(item) {
  if (!item || item.kind !== 'equipment') return [];
  if (item.slotType === 'ring') return ['ring1', 'ring2'];
  if (item.slotType === 'weapon1h' || item.slotType === 'weapon2h') return ['mainHand'];
  return [item.slotType];
}

function simulateSingleSlot(equipped, candidate, targetSlot) {
  const before = computeCharacterStats(equipped);
  const next = { ...equipped };
  const replacedItems = [];
  const contextNotes = [];

  if (targetSlot === 'mainHand') {
    if (candidate.handed === '2h') {
      if (next.mainHand) replacedItems.push({ slot: 'mainHand', item: next.mainHand });
      if (next.offHand) {
        replacedItems.push({ slot: 'offHand', item: next.offHand });
        contextNotes.push(`양손 무기 장착으로 보조장비 [${next.offHand.name}]가 함께 해제돼요.`);
      }
      next.mainHand = candidate;
      next.offHand = null;
    } else {
      if (next.mainHand) {
        replacedItems.push({ slot: 'mainHand', item: next.mainHand });
        if (next.mainHand.handed === '2h') {
          contextNotes.push('현재 양손 무기가 해제되어 보조장비 칸이 비게 돼요.');
        }
      }
      next.mainHand = candidate;
    }
  } else if (targetSlot === 'offHand') {
    if (next.offHand) replacedItems.push({ slot: 'offHand', item: next.offHand });
    if (next.mainHand && next.mainHand.handed === '2h') {
      replacedItems.push({ slot: 'mainHand', item: next.mainHand });
      contextNotes.push(`장착 중인 양손 무기 [${next.mainHand.name}]가 함께 해제돼요.`);
      next.mainHand = null;
    }
    next.offHand = candidate;
  } else {
    if (next[targetSlot]) replacedItems.push({ slot: targetSlot, item: next[targetSlot] });
    next[targetSlot] = candidate;
  }

  const after = computeCharacterStats(next);

  // Deltas
  const dpsDelta = after.dps - before.dps;
  const dpsPct = before.dps > 0 ? Number(((dpsDelta / before.dps) * 100).toFixed(1)) : 0;
  const ehpDelta = after.ehp - before.ehp;
  const ehpPct = before.ehp > 0 ? Number(((ehpDelta / before.ehp) * 100).toFixed(1)) : 0;

  // Resist Cap Breaches & Reaches
  const resistAlerts = [];
  for (const rKey of ['fire', 'cold', 'light']) {
    const bR = before.resists[rKey];
    const aR = after.resists[rKey];
    const diffEff = aR.effective - bR.effective;
    if (bR.capped && !aR.capped) {
      resistAlerts.push({
        type: 'cap-breach',
        key: rKey,
        name: aR.name,
        before: bR.effective,
        after: aR.effective,
        cap: aR.cap,
        severity: 'high',
        phrase: `${aR.name}이 상한(${aR.cap}%) 아래인 ${aR.effective}%로 떨어져요`,
      });
    } else if (!bR.capped && aR.capped) {
      resistAlerts.push({
        type: 'cap-reach',
        key: rKey,
        name: aR.name,
        before: bR.effective,
        after: aR.effective,
        cap: aR.cap,
        severity: 'good',
        phrase: `${aR.name}이 상한(${aR.cap}%)에 도달해요`,
      });
    } else if (diffEff <= -10) {
      resistAlerts.push({
        type: 'res-drop',
        key: rKey,
        name: aR.name,
        before: bR.effective,
        after: aR.effective,
        cap: aR.cap,
        severity: 'medium',
        phrase: `${aR.name}이 ${aR.effective}%로 ${Math.abs(diffEff)}%p 줄어요`,
      });
    } else if (diffEff >= 10) {
      resistAlerts.push({
        type: 'res-gain',
        key: rKey,
        name: aR.name,
        before: bR.effective,
        after: aR.effective,
        cap: aR.cap,
        severity: 'good',
        phrase: `${aR.name} +${diffEff}%p`,
      });
    }
  }

  // Set Bonus Changes
  const setChanges = [];
  const allSetIds = new Set([...Object.keys(before.activeSets), ...Object.keys(after.activeSets)]);
  for (const sid of allSetIds) {
    const setDef = SETS[sid];
    const bTiers = before.activeSets[sid]?.activeTierCounts || [];
    const aTiers = after.activeSets[sid]?.activeTierCounts || [];
    for (const tier of bTiers) {
      if (!aTiers.includes(tier)) {
        const bonusDef = setDef.bonuses.find(b => b.count === tier);
        setChanges.push({
          type: 'broken',
          setId: sid,
          setName: setDef.short,
          fullName: setDef.name,
          tier,
          detail: bonusDef?.label || '',
          phrase: `[${setDef.short} ${tier}세트] 효과가 깨져요`,
        });
      }
    }
    for (const tier of aTiers) {
      if (!bTiers.includes(tier)) {
        const bonusDef = setDef.bonuses.find(b => b.count === tier);
        setChanges.push({
          type: 'activated',
          setId: sid,
          setName: setDef.short,
          fullName: setDef.name,
          tier,
          detail: bonusDef?.label || '',
          phrase: `[${setDef.short} ${tier}세트] 효과가 켜져요`,
        });
      }
    }
  }

  // Gem Socket Context
  const replacedGemsCount = replacedItems.reduce((sum, r) => sum + (r.item.gems?.length || 0), 0);
  const candidateOpenSockets = Math.max(0, (candidate.sockets || 0) - (candidate.gems?.length || 0));
  const gemNotes = [];
  if (replacedGemsCount > 0) {
    gemNotes.push(`현재 장착 중인 보석 ${replacedGemsCount}개 효과를 포함한 비교예요.`);
  }
  if (candidateOpenSockets > 0) {
    gemNotes.push(`빈 소켓 ${candidateOpenSockets}개가 있어 보석을 박으면 더 강해져요.`);
  }

  // Composite utility score (used for Verdict badge AND smart Ring1 vs Ring2 selection)
  const capBreaches = resistAlerts.filter(a => a.type === 'cap-breach');
  const capReaches = resistAlerts.filter(a => a.type === 'cap-reach');
  const brokenSets = setChanges.filter(s => s.type === 'broken');
  const gainedSets = setChanges.filter(s => s.type === 'activated');

  let score = dpsPct * 1.35 + ehpPct * 0.9;
  score -= capBreaches.length * 16;
  score += capReaches.length * 10;
  score -= brokenSets.length * 18;
  score += gainedSets.length * 18;
  score += candidateOpenSockets * 2.5;

  // Determine Verdict Category
  let verdict = 'tradeoff';
  let verdictLabel = '상황별 선택';
  let verdictSymbol = '◆';

  const strongOffenseGain = dpsPct >= 3;
  const strongDefenseGain = ehpPct >= 4;
  const hasSeriousDownside = capBreaches.length > 0 || brokenSets.length > 0 || ehpPct <= -10 || dpsPct <= -8;

  if (gainedSets.length > 0 && !hasSeriousDownside && score >= 4) {
    verdict = 'set-upgrade';
    verdictLabel = '세트 완성 추천';
    verdictSymbol = '◎';
  } else if (score >= 5 && !hasSeriousDownside) {
    verdict = 'upgrade';
    verdictLabel = '추천 교체';
    verdictSymbol = '▲';
  } else if (score <= -6 && !strongOffenseGain && !strongDefenseGain && gainedSets.length === 0) {
    verdict = 'downgrade';
    verdictLabel = '교체 비추천';
    verdictSymbol = '▼';
  } else {
    verdict = 'tradeoff';
    verdictLabel = '장단점 있음';
    verdictSymbol = '◆';
  }

  // Build 2-Second Conclusion-First Natural Korean Sentence!
  const headline = buildNaturalHeadline({
    targetSlot,
    isRing: candidate.slotType === 'ring',
    candidate,
    replacedItems,
    dpsPct,
    ehpPct,
    capBreaches,
    capReaches,
    brokenSets,
    gainedSets,
    verdict,
    resistAlerts,
  });

  // Compact stat delta rows (only meaningful changes, max 6)
  const statDiffs = [];
  const pushDiff = (label, beforeVal, afterVal, unit = '', suffix = '') => {
    const diff = Number((afterVal - beforeVal).toFixed(1));
    if (Math.abs(diff) < 0.05) return;
    statDiffs.push({ label, before: beforeVal, after: afterVal, diff, unit, suffix });
  };
  pushDiff('초당 피해', before.dps, after.dps, '');
  pushDiff('유효 생존력', before.ehp, after.ehp, '');
  pushDiff('최대 생명력', before.maxHp, after.maxHp, '');
  pushDiff('방어도', before.armor, after.armor, '');
  pushDiff('막기 확률', before.blockChance, after.blockChance, '%');
  pushDiff('치명타 확률', before.critChance, after.critChance, '%');
  pushDiff('공격 속도', before.aps, after.aps, '/s');
  pushDiff('화염 저항', before.resists.fire.effective, after.resists.fire.effective, '%', after.resists.fire.capped ? ' (상한)' : '');
  pushDiff('냉기 저항', before.resists.cold.effective, after.resists.cold.effective, '%', after.resists.cold.capped ? ' (상한)' : '');
  pushDiff('번개 저항', before.resists.light.effective, after.resists.light.effective, '%', after.resists.light.capped ? ' (상한)' : '');
  pushDiff('이동 속도', before.moveSpeed, after.moveSpeed, '%');

  return {
    targetSlot,
    targetSlotName: EQUIP_SLOT_MAP[targetSlot]?.name || targetSlot,
    replacedItems,
    before,
    after,
    dpsDelta,
    dpsPct,
    ehpDelta,
    ehpPct,
    resistAlerts,
    setChanges,
    contextNotes,
    gemNotes,
    score,
    verdict,
    verdictLabel,
    verdictSymbol,
    headline,
    statDiffs: statDiffs.slice(0, 7),
  };
}

function fmtSignedPct(v) {
  const r = Number(v.toFixed(1));
  return `${r >= 0 ? '+' : ''}${r}%`;
}

function buildNaturalHeadline({
  targetSlot, isRing, candidate, replacedItems,
  dpsPct, ehpPct, capBreaches, capReaches, brokenSets, gainedSets, verdict, resistAlerts,
}) {
  const slotLead = isRing ? `${EQUIP_SLOT_MAP[targetSlot].name} 대신 끼면 ` : '끼면 ';

  const gains = [];
  const losses = [];

  if (gainedSets.length > 0) {
    gains.push(`[${gainedSets[0].setName} ${gainedSets[0].tier}세트]가 켜지고`);
  }
  if (dpsPct >= 1.5) {
    gains.push(`초당 피해 ${fmtSignedPct(dpsPct)}`);
  }
  if (ehpPct >= 2.5) {
    gains.push(`생존력 ${fmtSignedPct(ehpPct)}`);
  }
  if (capReaches.length > 0) {
    gains.push(`${capReaches[0].name} 상한(${capReaches[0].cap}%) 도달`);
  }

  // Losses ordered by urgency (Resist Cap Breach & Broken Set FIRST!)
  const unequippedOffhand = candidate.handed === '2h' && replacedItems.some(r => r.slot === 'offHand');
  if (brokenSets.length > 0) {
    losses.push(`[${brokenSets[0].setName} ${brokenSets[0].tier}세트]가 깨지고`);
  }
  if (capBreaches.length > 0) {
    const b = capBreaches[0];
    losses.push(`${b.name}이 상한(${b.cap}%) 아래인 ${b.after}%로 떨어져요`);
  } else if (unequippedOffhand && ehpPct <= -6) {
    losses.push(`보조장비가 해제돼 생존력이 ${Math.abs(Math.round(ehpPct))}% 줄어요`);
  } else if (ehpPct <= -5) {
    losses.push(`생존력이 ${Math.abs(Math.round(ehpPct))}% 줄어요`);
  } else if (dpsPct <= -2) {
    losses.push(`초당 피해가 ${Math.abs(Number(dpsPct.toFixed(1)))}% 줄어요`);
  } else {
    const resDrop = resistAlerts.find(a => a.type === 'res-drop');
    if (resDrop) losses.push(resDrop.phrase);
  }

  // Stitch into crisp, human Korean 1-sentence conclusion
  const cleanJoin = (parts) => {
    if (parts.length === 0) return '';
    if (parts.length === 1) return parts[0];
    if (parts[0].endsWith('고')) return `${parts[0]} ${parts[1]}`;
    return `${parts[0]}·${parts[1]}`;
  };

  if (gains.length > 0 && losses.length > 0) {
    const gainText = cleanJoin(gains.slice(0, 2));
    const lossText = cleanJoin(losses.slice(0, 2));
    const ending = lossText.endsWith('요') ? '' : ' 손해예요';
    const extraOffhand = unequippedOffhand && !lossText.includes('보조장비') ? '보조장비 해제로 ' : '';
    return `${slotLead}${gainText}, 대신 ${extraOffhand}${lossText}${ending}.`;
  }

  if (gains.length > 0) {
    const gainText = cleanJoin(gains.slice(0, 2));
    if (gainText.endsWith('도달')) return `${slotLead}${gainText}하며 뚜렷하게 강해져요.`;
    return `${slotLead}${gainText} 올라 바로 교체할 만해요.`;
  }

  if (losses.length > 0) {
    const lossText = cleanJoin(losses.slice(0, 2));
    const ending = lossText.endsWith('요') ? '' : ' 떨어져요';
    return `${slotLead}이득 없이 ${lossText}${ending}.`;
  }

  if (verdict === 'upgrade') return `${slotLead}전반적 전투력이 소폭 올라요.`;
  if (verdict === 'downgrade') return `${slotLead}지금 낀 장비보다 전반적으로 약해져요.`;
  return `${slotLead}전투력 차이는 크지 않아요 (세부 옵션 취향 선택).`;
}

export function compareItem(equipped, item, preferredRingSlot = null) {
  if (!item) return null;

  // Check if item is currently equipped
  const equippedEntry = Object.entries(equipped).find(([, eq]) => eq && eq.id === item.id);
  if (equippedEntry) {
    const [slotId] = equippedEntry;
    const stats = computeCharacterStats(equipped);
    return {
      mode: 'equipped',
      item,
      targetSlot: slotId,
      targetSlotName: EQUIP_SLOT_MAP[slotId]?.name || slotId,
      verdict: 'equipped',
      verdictLabel: '장착 중',
      verdictSymbol: '＝',
      headline: `현재 [${EQUIP_SLOT_MAP[slotId]?.name}] 칸에 장착 중인 장비예요.`,
      stats,
      activeSets: stats.activeSets,
    };
  }

  if (item.kind === 'gem') {
    return {
      mode: 'gem',
      item,
      verdict: 'gem',
      verdictLabel: '소켓 보석',
      verdictSymbol: '◇',
      headline: '빈 소켓이 있는 장비에 끌어다 놓거나 [보석 장착]으로 박을 수 있어요.',
    };
  }

  const candidateSlots = getCandidateTargetSlots(item);

  // Dual Ring handling: simulate BOTH ring1 and ring2, pick recommended, expose toggle!
  if (candidateSlots.length === 2) {
    const sim1 = simulateSingleSlot(equipped, item, 'ring1');
    const sim2 = simulateSingleSlot(equipped, item, 'ring2');

    // Recommend whichever slot yields higher net score (empty slot always preferred)
    let recommendedSlot = 'ring1';
    if (!equipped.ring1 && equipped.ring2) recommendedSlot = 'ring1';
    else if (equipped.ring1 && !equipped.ring2) recommendedSlot = 'ring2';
    else recommendedSlot = sim1.score >= sim2.score ? 'ring1' : 'ring2';

    const activeSlot = preferredRingSlot && (preferredRingSlot === 'ring1' || preferredRingSlot === 'ring2')
      ? preferredRingSlot
      : recommendedSlot;
    const activeSim = activeSlot === 'ring1' ? sim1 : sim2;
    const otherSim = activeSlot === 'ring1' ? sim2 : sim1;

    return {
      mode: 'compare',
      item,
      isRingPair: true,
      recommendedSlot,
      activeSlot,
      activeSim,
      otherSim,
      ringSims: { ring1: sim1, ring2: sim2 },
      ...activeSim,
    };
  }

  const targetSlot = candidateSlots[0];
  const sim = simulateSingleSlot(equipped, item, targetSlot);
  return {
    mode: 'compare',
    item,
    isRingPair: false,
    ...sim,
  };
}
