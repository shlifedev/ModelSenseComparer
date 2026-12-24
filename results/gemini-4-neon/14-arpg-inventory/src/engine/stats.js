// Character Stat & Derived Combat Metric Simulator
// Accurately simulates DPS, Effective HP (EHP), Elemental Resistances with Cap (75% / 80%),
// Socketed Gem contributions, and Active Set Bonuses (including Brass-Surveyor 3pc +35% gem power).

import { WORLD, SETS, GEM_FAMILIES } from '../data/world.js';

export function getGemSlotCategory(item) {
  if (!item) return 'armor';
  if (item.category === 'weapon') return 'weapon';
  if (item.category === 'jewelry') return 'jewelry';
  return 'armor';
}

export function getGemBonusForItem(gem, hostItem, gemPowerMultiplier = 1) {
  const fam = GEM_FAMILIES[gem.gemFamily];
  if (!fam) return null;
  const cat = getGemSlotCategory(hostItem);
  const spec = fam.effects[cat];
  const rawVal = spec.values[gem.gemTier || 0];
  const scaled = Number((rawVal * gemPowerMultiplier).toFixed(1));
  return {
    stat: spec.stat,
    value: scaled,
    label: spec.label,
    family: fam,
  };
}

// Quick weapon-only DPS estimate (for tooltips and natural-language search like "초당 피해 120 이상")
export function computeItemStandaloneDps(item) {
  if (!item || item.category !== 'weapon') return 0;
  const baseAvg = ((item.baseMinDmg || 0) + (item.baseMaxDmg || 0)) / 2;
  const flatBonus =
    (item.affixes?.flatPhysDmg || 0) +
    (item.affixes?.flatFireDmg || 0) +
    (item.affixes?.flatColdDmg || 0) +
    (item.affixes?.flatLightDmg || 0);
  let gemFlat = 0;
  let gemAs = 0;
  for (const gem of item.gems || []) {
    const b = getGemBonusForItem(gem, item, 1);
    if (!b) continue;
    if (b.stat.startsWith('flat')) gemFlat += b.value;
    if (b.stat === 'attackSpeed') gemAs += b.value;
  }
  const dmgPct = (item.affixes?.dmgPct || 0) + (item.affixes?.fireDmgPct || 0) * 0.45;
  const aps = (item.baseAps || 1.2) * (1 + ((item.affixes?.attackSpeed || 0) + gemAs) / 100);
  return Math.round((baseAvg + flatBonus + gemFlat) * (1 + dmgPct / 100) * aps);
}

// Total effective stat value of a single item (including its base stats & socketed gems)
export function getItemEffectiveStat(item, statKey) {
  if (!item) return 0;
  if (statKey === 'dps') return computeItemStandaloneDps(item);
  let total = item.affixes?.[statKey] || 0;
  if (statKey === 'armor' && item.baseArmor) total += item.baseArmor;
  if (statKey === 'blockChance' && item.baseBlock) total += item.baseBlock;
  // AllRes contributes to individual resists for search matching too
  if ((statKey === 'fireRes' || statKey === 'coldRes' || statKey === 'lightRes') && item.affixes?.allRes) {
    total += item.affixes.allRes;
  }
  for (const gem of item.gems || []) {
    const b = getGemBonusForItem(gem, item, 1);
    if (!b) continue;
    if (b.stat === statKey) total += b.value;
    if ((statKey === 'fireRes' || statKey === 'coldRes' || statKey === 'lightRes') && b.stat === 'allRes') {
      total += b.value;
    }
  }
  return Number(total.toFixed(1));
}

export function computeCharacterStats(equipped) {
  // Base expeditioner stats (level 55 character)
  const totals = {
    flatPhysDmg: 14,
    flatFireDmg: 0,
    flatColdDmg: 0,
    flatLightDmg: 0,
    dmgPct: 0,
    fireDmgPct: 0,
    attackSpeed: 0,
    critChance: 10,   // base 10%
    critDmg: 150,     // base 150%
    armor: 220,
    blockChance: 0,
    maxHp: 900,
    lifeOnHit: 0,
    fireRes: 0,
    coldRes: 0,
    lightRes: 0,
    allRes: 0,
    moveSpeed: 100,
    cdr: 0,
    fireResCapBonus: 0,
    gemPowerPct: 0,
  };

  // 1. Count Set Pieces first so Brass-Surveyor 3pc (+35% gem power) applies accurately
  const setCounts = {};
  const equippedItems = Object.values(equipped).filter(Boolean);
  for (const item of equippedItems) {
    if (item.setId && SETS[item.setId]) {
      setCounts[item.setId] = (setCounts[item.setId] || 0) + 1;
    }
  }

  const activeSets = {};
  for (const [setId, count] of Object.entries(setCounts)) {
    const setDef = SETS[setId];
    const activeBonuses = setDef.bonuses.filter(b => count >= b.count);
    activeSets[setId] = {
      set: setDef,
      count,
      activeBonuses,
      activeTierCounts: activeBonuses.map(b => b.count),
    };
    for (const bonus of activeBonuses) {
      for (const [k, v] of Object.entries(bonus.stats)) {
        totals[k] = (totals[k] || 0) + v;
      }
    }
  }

  const gemMult = 1 + (totals.gemPowerPct || 0) / 100;

  // 2. Sum Weapon Base + Item Base + Affixes + Socketed Gems
  const mainWeapon = equipped.mainHand;
  let weaponBaseAvg = 22; // unarmed fallback
  let weaponBaseAps = 1.2;
  if (mainWeapon) {
    weaponBaseAvg = ((mainWeapon.baseMinDmg || 20) + (mainWeapon.baseMaxDmg || 30)) / 2;
    weaponBaseAps = mainWeapon.baseAps || 1.25;
  }

  let equippedGemCount = 0;
  for (const item of equippedItems) {
    if (item.baseArmor) totals.armor += item.baseArmor;
    if (item.baseBlock) totals.blockChance += item.baseBlock;
    if (item.baseSpellBonus) totals.flatFireDmg += item.baseSpellBonus;

    for (const [k, v] of Object.entries(item.affixes || {})) {
      totals[k] = (totals[k] || 0) + v;
    }

    for (const gem of item.gems || []) {
      equippedGemCount++;
      const bonus = getGemBonusForItem(gem, item, gemMult);
      if (bonus) {
        totals[bonus.stat] = (totals[bonus.stat] || 0) + bonus.value;
      }
    }
  }

  // 3. Derived Combat Metrics
  const physHit = weaponBaseAvg + totals.flatPhysDmg;
  const fireHit = totals.flatFireDmg * (1 + totals.fireDmgPct / 100);
  const elemHit = fireHit + totals.flatColdDmg + totals.flatLightDmg;
  const totalHit = (physHit + elemHit) * (1 + totals.dmgPct / 100);

  const aps = Number((weaponBaseAps * (1 + totals.attackSpeed / 100)).toFixed(2));
  const critChance = Math.min(95, Number(totals.critChance.toFixed(1)));
  const critMult = totals.critDmg / 100;
  const critFactor = 1 + (critChance / 100) * (critMult - 1);
  const dps = Math.round(totalHit * aps * critFactor);

  // Elemental Resists with Cap (75%, or 80% with Kiln-Master 4pc for Fire)
  const fireCap = WORLD.baseResistCap + (totals.fireResCapBonus || 0);
  const coldCap = WORLD.baseResistCap;
  const lightCap = WORLD.baseResistCap;

  const fireRaw = Math.round(totals.fireRes + totals.allRes);
  const coldRaw = Math.round(totals.coldRes + totals.allRes);
  const lightRaw = Math.round(totals.lightRes + totals.allRes);

  const resists = {
    fire:  { key: 'fire',  name: '화염 저항', raw: fireRaw,  effective: Math.min(fireCap, Math.max(-50, fireRaw)),  cap: fireCap,  capped: fireRaw >= fireCap },
    cold:  { key: 'cold',  name: '냉기 저항', raw: coldRaw,  effective: Math.min(coldCap, Math.max(-50, coldRaw)),  cap: coldCap,  capped: coldRaw >= coldCap },
    light: { key: 'light', name: '번개 저항', raw: lightRaw, effective: Math.min(lightCap, Math.max(-50, lightRaw)), cap: lightCap, capped: lightRaw >= lightCap },
  };

  // Effective HP (EHP): combines Max HP, Armor mitigation, Block chance, and Average Elemental Resist
  const armorDr = totals.armor / (totals.armor + 1250);
  const blockEff = Math.min(60, totals.blockChance) / 100;
  const avgResEff = (resists.fire.effective + resists.cold.effective + resists.light.effective) / 300;
  const physMit = (1 - armorDr) * (1 - blockEff * 0.45);
  const elemMit = Math.max(0.15, 1 - avgResEff);
  const blendedMit = physMit * 0.55 + elemMit * 0.45;
  const ehp = Math.round(totals.maxHp / Math.max(0.18, blendedMit));

  return {
    dps,
    ehp,
    aps,
    critChance,
    critDmg: Math.round(totals.critDmg),
    maxHp: Math.round(totals.maxHp),
    armor: Math.round(totals.armor),
    armorDrPct: Math.round(armorDr * 100),
    blockChance: Math.round(Math.min(60, totals.blockChance)),
    lifeOnHit: Math.round(totals.lifeOnHit),
    moveSpeed: Math.round(totals.moveSpeed),
    cdr: Math.min(50, Math.round(totals.cdr)),
    resists,
    activeSets,
    equippedGemCount,
    gemPowerPct: Math.round(totals.gemPowerPct),
  };
}
