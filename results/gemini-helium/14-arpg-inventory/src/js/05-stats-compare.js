(function (global) {
  'use strict';

  const KILN = (global.KILN = global.KILN || {});
  const { EQUIP_SLOTS, RES_CAP, STAT_META } = KILN.const;
  const { ITEM_SETS } = KILN.data;

  const RES_KEYS = ['fireRes', 'coldRes', 'lightRes', 'ashRes'];

  function getSocketKind(item) {
    if (!item) return 'armor';
    if (item.slotType === 'weapon1h' || item.slotType === 'weapon2h') return 'weapon';
    if (item.slotType === 'ring' || item.slotType === 'amulet') return 'jewelry';
    return 'armor';
  }

  function addStats(target, src) {
    if (!src) return;
    for (const [k, v] of Object.entries(src)) {
      if (typeof v === 'number' && !Number.isNaN(v)) {
        target[k] = (target[k] || 0) + v;
      }
    }
  }

  function getEffectiveItemStats(item) {
    const out = {};
    if (!item) return out;
    addStats(out, item.stats);
    const kind = getSocketKind(item);
    for (const gem of item.sockets || []) {
      if (gem && gem.gemEffects && gem.gemEffects[kind]) {
        addStats(out, gem.gemEffects[kind]);
      }
    }
    return out;
  }

  function computeLoadoutStats(items, equippedMap) {
    const totals = {
      dmgMin: 0,
      dmgMax: 0,
      flatDmg: 0,
      attackSpeed: 0,
      critChance: 5,
      critDmg: 50,
      elemDmg: 0,
      armor: 0,
      blockChance: 0,
      hp: 420,
      str: 40,
      dex: 40,
      int: 40,
      vit: 40,
      fireRes: 0,
      coldRes: 0,
      lightRes: 0,
      ashRes: 0,
      moveSpeed: 0,
      cooldown: 0,
      lifeOnHit: 0,
    };

    const setCounts = {};
    const mh = equippedMap.mainhand ? items[equippedMap.mainhand] : null;
    const baseAps = mh && mh.aps ? mh.aps : 1.1;

    for (const slot of EQUIP_SLOTS) {
      const id = equippedMap[slot.id];
      if (!id) continue;
      const item = items[id];
      if (!item) continue;
      addStats(totals, getEffectiveItemStats(item));
      if (item.setId && ITEM_SETS[item.setId]) {
        setCounts[item.setId] = (setCounts[item.setId] || 0) + 1;
      }
    }

    const activeSetBonuses = [];
    for (const [setId, count] of Object.entries(setCounts)) {
      const def = ITEM_SETS[setId];
      if (!def) continue;
      for (const b of def.bonuses) {
        if (count >= b.count) {
          addStats(totals, b.stats);
          activeSetBonuses.push({ setId, name: def.name, required: b.count, label: b.label, count });
        }
      }
    }

    const weaponAvg = totals.dmgMax > 0 ? (totals.dmgMin + totals.dmgMax) / 2 : 14;
    const primaryBonus = 1 + (Math.max(totals.str, totals.dex, totals.int) * 0.65) / 100;
    const elemMult = 1 + totals.elemDmg / 100;
    const effAps = baseAps * (1 + totals.attackSpeed / 100);
    const critC = Math.min(85, Math.max(0, totals.critChance)) / 100;
    const critMult = 1 + critC * (totals.critDmg / 100);
    const dps = (weaponAvg + totals.flatDmg) * primaryBonus * elemMult * effAps * critMult;

    const maxHp = totals.hp + totals.vit * 14;
    const armorDR = totals.armor / (totals.armor + 1400);
    const blockC = Math.min(75, Math.max(0, totals.blockChance));
    const blockDR = (blockC / 100) * 0.45;

    const res = {};
    let cappedSum = 0;
    for (const k of RES_KEYS) {
      const uncapped = Math.round(totals[k] || 0);
      const capped = Math.min(RES_CAP, Math.max(-50, uncapped));
      res[k] = {
        uncapped,
        capped,
        overcap: Math.max(0, uncapped - RES_CAP),
        belowCap: capped < RES_CAP,
      };
      cappedSum += capped;
    }
    const avgResDR = Math.max(0, cappedSum / RES_KEYS.length) / 100;
    const ehp = maxHp / ((1 - armorDR) * (1 - avgResDR * 0.45) * (1 - blockDR));

    return {
      totals,
      setCounts,
      activeSetBonuses,
      dps: Math.round(dps),
      aps: Math.round(effAps * 100) / 100,
      maxHp: Math.round(maxHp),
      armor: Math.round(totals.armor),
      blockChance: Math.round(blockC),
      ehp: Math.round(ehp),
      res,
    };
  }

  function simulateSwap(items, equippedMap, candidate, targetSlot) {
    const before = computeLoadoutStats(items, equippedMap);
    const afterMap = { ...equippedMap };
    const removedSlots = [];
    const freedSlots = [];
    let note2hMode = null;

    const currentMh = equippedMap.mainhand ? items[equippedMap.mainhand] : null;
    const currentOh = equippedMap.offhand ? items[equippedMap.offhand] : null;

    if (candidate.slotType === 'weapon2h') {
      if (currentMh) {
        removedSlots.push({ slot: 'mainhand', item: currentMh });
      }
      if (currentOh) {
        removedSlots.push({ slot: 'offhand', item: currentOh });
      }
      afterMap.mainhand = candidate.id;
      delete afterMap.offhand;
      note2hMode = '2h_replaces_both';
    } else if (candidate.slotType === 'weapon1h') {
      if (currentMh) {
        removedSlots.push({ slot: 'mainhand', item: currentMh });
        if (currentMh.slotType === 'weapon2h') {
          freedSlots.push('offhand');
          note2hMode = '1h_frees_offhand';
        }
      }
      afterMap.mainhand = candidate.id;
    } else if (candidate.slotType === 'offhand') {
      if (currentOh) removedSlots.push({ slot: 'offhand', item: currentOh });
      if (currentMh && currentMh.slotType === 'weapon2h') {
        removedSlots.push({ slot: 'mainhand', item: currentMh });
        delete afterMap.mainhand;
        freedSlots.push('mainhand');
        note2hMode = 'oh_removes_2h';
      }
      afterMap.offhand = candidate.id;
    } else {
      const prev = equippedMap[targetSlot] ? items[equippedMap[targetSlot]] : null;
      if (prev) removedSlots.push({ slot: targetSlot, item: prev });
      afterMap[targetSlot] = candidate.id;
    }

    const after = computeLoadoutStats(items, afterMap);

    const dpsDelta = after.dps - before.dps;
    const dpsPct = before.dps > 0 ? Math.round((dpsDelta / before.dps) * 100) : 0;
    const ehpDelta = after.ehp - before.ehp;
    const ehpPct = before.ehp > 0 ? Math.round((ehpDelta / before.ehp) * 100) : 0;

    // Resistance cap transition analysis
    const resEvents = [];
    for (const k of RES_KEYS) {
      const b = before.res[k];
      const a = after.res[k];
      if (a.uncapped === b.uncapped) continue;
      const label = STAT_META[k].label;
      if (b.uncapped >= RES_CAP && a.uncapped < RES_CAP) {
        resEvents.push({ key: k, label, type: 'dropped_below_cap', before: b.uncapped, after: a.uncapped, diff: a.uncapped - b.uncapped });
      } else if (b.uncapped < RES_CAP && a.uncapped >= RES_CAP) {
        resEvents.push({ key: k, label, type: 'reached_cap', before: b.uncapped, after: a.uncapped, diff: a.uncapped - b.uncapped });
      } else if (b.uncapped >= RES_CAP && a.uncapped >= RES_CAP) {
        resEvents.push({ key: k, label, type: 'overcap_shift', before: b.uncapped, after: a.uncapped, diff: a.uncapped - b.uncapped });
      } else {
        resEvents.push({ key: k, label, type: 'uncapped_shift', before: b.uncapped, after: a.uncapped, diff: a.uncapped - b.uncapped });
      }
    }

    // Set bonus break / gain analysis
    const setChanges = [];
    const allSetIds = new Set([...Object.keys(before.setCounts), ...Object.keys(after.setCounts)]);
    for (const setId of allSetIds) {
      const def = ITEM_SETS[setId];
      if (!def) continue;
      const bc = before.setCounts[setId] || 0;
      const ac = after.setCounts[setId] || 0;
      if (bc === ac) continue;
      const lost = def.bonuses.filter((b) => bc >= b.count && ac < b.count);
      const gained = def.bonuses.filter((b) => bc < b.count && ac >= b.count);
      setChanges.push({
        setId,
        name: def.name,
        beforeCount: bc,
        afterCount: ac,
        totalPieces: def.pieces.length,
        lost,
        gained,
      });
    }

    // Stat delta breakdown (effective total deltas including gems & set bonuses)
    const statKeys = ['armor', 'blockChance', 'maxHp', 'attackSpeed', 'critChance', 'critDmg', 'elemDmg', 'str', 'dex', 'int', 'vit', 'moveSpeed', 'cooldown', 'lifeOnHit'];
    const statDiffs = [];
    for (const k of statKeys) {
      const bv = k === 'maxHp' ? before.maxHp : Math.round(before.totals[k] || 0);
      const av = k === 'maxHp' ? after.maxHp : Math.round(after.totals[k] || 0);
      if (bv !== av) {
        statDiffs.push({
          key: k,
          label: k === 'maxHp' ? '최대 생명력' : STAT_META[k].label,
          unit: k === 'maxHp' ? '' : STAT_META[k].unit,
          before: bv,
          after: av,
          diff: av - bv,
        });
      }
    }
    for (const k of RES_KEYS) {
      const bv = before.res[k].uncapped;
      const av = after.res[k].uncapped;
      if (bv !== av) {
        statDiffs.push({
          key: k,
          label: STAT_META[k].label,
          unit: '%',
          before: bv,
          after: av,
          diff: av - bv,
          isRes: true,
          capDropped: bv >= RES_CAP && av < RES_CAP,
          capReached: bv < RES_CAP && av >= RES_CAP,
        });
      }
    }

    // Composite recommendation score
    const capDrops = resEvents.filter((e) => e.type === 'dropped_below_cap');
    const capGains = resEvents.filter((e) => e.type === 'reached_cap');
    const brokenSets = setChanges.filter((s) => s.lost.length > 0);
    const gainedSets = setChanges.filter((s) => s.gained.length > 0);

    let score = dpsPct * 1.4 + ehpPct * 0.9;
    score -= capDrops.length * 16;
    score += capGains.length * 12;
    score -= brokenSets.reduce((acc, s) => acc + s.lost.length * 14, 0);
    score += gainedSets.reduce((acc, s) => acc + s.gained.length * 18, 0);

    // Build punchy 2-second Korean verdict headline!
    const positives = [];
    const negatives = [];

    if (Math.abs(dpsPct) >= 1) {
      const txt = `초당 피해 ${dpsPct > 0 ? '+' : ''}${dpsPct}%`;
      if (dpsPct > 0) positives.push(txt);
      else negatives.push(txt);
    }
    if (Math.abs(ehpPct) >= 3) {
      const txt = `생존력 ${ehpPct > 0 ? '+' : ''}${ehpPct}%`;
      if (ehpPct > 0) positives.push(txt);
      else negatives.push(txt);
    }

    for (const s of gainedSets) {
      const req = s.gained[s.gained.length - 1].count;
      positives.unshift(`[${s.name}] ${req}효과 활성`);
    }
    for (const r of capGains) {
      positives.push(`${r.label} 상한(${RES_CAP}%) 도달`);
    }
    if (capDrops.length > 0) {
      const firstDrop = capDrops[0];
      negatives.unshift(
        capDrops.length > 1
          ? `${firstDrop.label} 등 ${capDrops.length}종 저항이 상한 아래(${firstDrop.after}%)로 떨어져요`
          : `${firstDrop.label}이 상한 아래(${firstDrop.after}%)로 떨어져요`
      );
    }
    for (const s of brokenSets) {
      const req = s.lost[0].count;
      negatives.push(`[${s.name}] ${req}효과가 깨져요`);
    }
    if (note2hMode === 'oh_removes_2h') {
      negatives.unshift('양손 무기가 함께 해제돼요');
    } else if (note2hMode === '1h_frees_offhand') {
      positives.push('보조무기 칸이 열려요');
    }

    let headline = '';
    let polarity = 'neutral';

    if (score >= 8 && negatives.length === 0) polarity = 'upgrade';
    else if (score <= -8 && positives.length === 0) polarity = 'downgrade';
    else if (positives.length > 0 && negatives.length > 0) polarity = 'tradeoff';
    else if (score >= 4) polarity = 'upgrade';
    else if (score <= -4) polarity = 'downgrade';

    const prefix =
      note2hMode === '2h_replaces_both' && currentOh
        ? '양손 교체 · '
        : note2hMode === '1h_frees_offhand'
          ? '한손 전환 · '
          : '';

    if (positives.length && negatives.length) {
      headline = `${prefix}끼면 ${positives[0]}, 대신 ${negatives[0]}`;
    } else if (positives.length) {
      headline = `${prefix}끼면 ${positives.slice(0, 2).join(', ')}`;
    } else if (negatives.length) {
      headline = `${prefix}끼면 ${negatives.slice(0, 2).join(', ')}`;
    } else {
      headline = '지금 낀 장비와 체감 차이가 거의 없어요.';
    }

    // Secondary bullet summary for quick glance
    const notes = [];
    if (note2hMode === '2h_replaces_both' && currentOh) {
      notes.push(`보조무기 [${currentOh.name}]가 함께 해제됩니다 (막기 ${before.blockChance}% → ${after.blockChance}%).`);
    }
    if (note2hMode === '1h_frees_offhand') {
      notes.push('빈 보조무기 칸에 방패나 촉매를 함께 낄 수 있습니다.');
    }
    if (note2hMode === 'oh_removes_2h' && currentMh) {
      notes.push(`주무기 [${currentMh.name}]가 양손이라 함께 벗겨집니다. 한손 무기와 짝지어야 해요.`);
    }
    for (const r of resEvents) {
      if (r.type === 'overcap_shift' && r.diff < 0) {
        notes.push(`${r.label} ${r.before}% → ${r.after}% (상한 이상 여유분만 감소, 실효 유지)`);
      }
    }

    return {
      targetSlot,
      before,
      after,
      removedSlots,
      freedSlots,
      note2hMode,
      dpsDelta,
      dpsPct,
      ehpDelta,
      ehpPct,
      resEvents,
      setChanges,
      statDiffs,
      capDrops,
      capGains,
      brokenSets,
      gainedSets,
      score,
      polarity,
      headline,
      notes,
    };
  }

  function findBestOffhandInBag(state) {
    let best = null;
    for (const p of state.bag.placements) {
      const it = state.items[p.itemId];
      if (!it || it.slotType !== 'offhand') continue;
      if (!best || (it.stats.armor || 0) + (it.stats.blockChance || 0) * 8 > (best.stats.armor || 0) + (best.stats.blockChance || 0) * 8) {
        best = it;
      }
    }
    return best;
  }

  function compareCandidate(state, candidate, preferredRingSlot) {
    if (!candidate || candidate.isGem) {
      return { isGem: true, candidate };
    }
    const items = state.items;
    const eq = state.equipped;

    // Check if candidate itself is already equipped
    for (const slot of EQUIP_SLOTS) {
      if (eq[slot.id] === candidate.id) {
        return {
          alreadyEquipped: true,
          equippedSlot: slot.id,
          candidate,
          loadout: computeLoadoutStats(items, eq),
        };
      }
    }

    if (candidate.slotType === 'ring') {
      const s1 = simulateSwap(items, eq, candidate, 'ring1');
      const s2 = simulateSwap(items, eq, candidate, 'ring2');
      const recommended = s1.score >= s2.score ? 'ring1' : 'ring2';
      const chosenSlot = preferredRingSlot === 'ring1' || preferredRingSlot === 'ring2' ? preferredRingSlot : recommended;
      const active = chosenSlot === 'ring1' ? s1 : s2;
      return {
        isRing: true,
        candidate,
        recommendedSlot: recommended,
        chosenSlot,
        ring1: s1,
        ring2: s2,
        active,
        bestOffhandHint: null,
      };
    }

    const slotDef = EQUIP_SLOTS.find((s) => s.accept.includes(candidate.slotType));
    const targetSlot = slotDef ? slotDef.id : 'mainhand';
    const active = simulateSwap(items, eq, candidate, targetSlot);
    const bestOffhandHint = active.note2hMode === '1h_frees_offhand' ? findBestOffhandInBag(state) : null;

    return {
      isRing: false,
      candidate,
      chosenSlot: targetSlot,
      active,
      bestOffhandHint,
    };
  }

  KILN.stats = {
    RES_KEYS,
    getSocketKind,
    getEffectiveItemStats,
    computeLoadoutStats,
    simulateSwap,
    compareCandidate,
  };
})(window);
