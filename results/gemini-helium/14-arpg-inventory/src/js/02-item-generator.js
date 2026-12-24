(function (global) {
  'use strict';

  const KILN = (global.KILN = global.KILN || {});
  const { createRng, randInt, pick } = KILN.rng;
  const { GRID_CONFIG, MAX_SOCKETS_BY_SLOT, RARITIES } = KILN.const;
  const { ITEM_BASES, ITEM_SETS, GEM_TYPES, GEM_TIERS, PREFIXES, SUFFIXES, RELIC_NAMES, FLAVOR_LINES } = KILN.data;

  let _uid = 1;
  function nextId(prefix) {
    return `${prefix}_${_uid++}`;
  }

  function makeGem(rng, gemTypeId, tierIdx) {
    const type = GEM_TYPES.find((g) => g.id === gemTypeId) || pick(rng, GEM_TYPES);
    const tier = typeof tierIdx === 'number' ? tierIdx : randInt(rng, 0, 2);
    const tierName = GEM_TIERS[tier];
    const mult = type.tierBonus[tier];
    const scaleStats = (obj) => {
      const out = {};
      for (const [k, v] of Object.entries(obj)) out[k] = Math.round(v * mult);
      return out;
    };
    return {
      id: nextId('gem'),
      isGem: true,
      gemTypeId: type.id,
      cut: type.cut,
      color: type.color,
      accent: type.accent,
      tier,
      name: `${tierName} ${type.krName}`,
      baseName: type.name,
      icon: `gem_${type.cut}`,
      category: 'gem',
      slotType: 'gem',
      rarity: tier === 2 ? 'rare' : tier === 1 ? 'magic' : 'common',
      level: 10 + tier * 20,
      w: 1,
      h: 1,
      rotated: false,
      stats: {},
      gemEffects: {
        weapon: scaleStats(type.effects.weapon),
        armor: scaleStats(type.effects.armor),
        jewelry: scaleStats(type.effects.jewelry),
      },
      sockets: [],
      maxSockets: 0,
      tags: ['보석', '유약옥', type.label, type.name],
      flavor: `${type.label}의 기운을 머금은 ${tierName} 등급의 유약 옥석.`,
    };
  }

  function pickBaseByFilter(rng, fn) {
    const pool = ITEM_BASES.filter(fn);
    return pick(rng, pool.length ? pool : ITEM_BASES);
  }

  function rollStatMap(rng, base, rarity, level, forcedStats, exactStats = false) {
    const rarityMult = { common: 0.85, magic: 1.0, rare: 1.18, relic: 1.38, set: 1.28 }[rarity] || 1;
    const lvlMult = 0.72 + (level / 60) * 0.7;
    const stats = {};

    if (!exactStats && base.dmg) {
      stats.dmgMin = Math.round(randInt(rng, base.dmg[0], base.dmg[0] + 10) * rarityMult * lvlMult);
      stats.dmgMax = Math.round(randInt(rng, base.dmg[1] - 4, base.dmg[1] + 16) * rarityMult * lvlMult);
      if (stats.dmgMax <= stats.dmgMin) stats.dmgMax = stats.dmgMin + 6;
    }
    if (!exactStats && base.armor) {
      stats.armor = Math.round(randInt(rng, base.armor[0], base.armor[1]) * rarityMult * lvlMult);
    }
    if (!exactStats && base.block && base.block[1] > 0) {
      stats.blockChance = randInt(rng, base.block[0], base.block[1]);
    }

    const affixCount = exactStats ? 0 : ({ common: 0, magic: 2, rare: 4, relic: 5, set: 3 }[rarity] ?? 2);
    const used = new Set();
    const candidates = [
      ...PREFIXES.filter((p) => !p.slots || p.slots.includes(base.category) || p.slots.includes(base.slotType)),
      ...SUFFIXES,
    ];

    let pickedPrefix = null;
    let pickedSuffix = null;

    for (let i = 0; i < affixCount && i < 6; i++) {
      let tries = 0;
      while (tries++ < 24) {
        const aff = pick(rng, candidates);
        if (used.has(aff.stat)) continue;
        if ((aff.stat === 'flatDmg' || aff.stat === 'attackSpeed') && base.category === 'armor' && base.slotType !== 'gloves') {
          if (rng() < 0.75) continue;
        }
        used.add(aff.stat);
        const val = Math.round(randInt(rng, aff.range[0], aff.range[1]) * (rarity === 'relic' ? 1.18 : rarity === 'set' ? 1.08 : 1));
        stats[aff.stat] = (stats[aff.stat] || 0) + val;
        if (!pickedPrefix && PREFIXES.includes(aff)) pickedPrefix = aff;
        else if (!pickedSuffix && SUFFIXES.includes(aff)) pickedSuffix = aff;
        break;
      }
    }

    if (forcedStats) {
      Object.assign(stats, forcedStats);
    }

    return { stats, pickedPrefix, pickedSuffix };
  }

  function makeItem(rng, opts = {}) {
    const base = opts.base || pick(rng, ITEM_BASES);
    const rarity = opts.rarity || pick(rng, ['common', 'magic', 'magic', 'rare', 'rare', 'relic']);
    const level = opts.level || randInt(rng, 28, 60);
    const { stats, pickedPrefix, pickedSuffix } = rollStatMap(rng, base, rarity, level, opts.stats, Boolean(opts.exactStats));

    let name = opts.name;
    if (!name) {
      if (rarity === 'relic') {
        name = pick(rng, RELIC_NAMES);
      } else if (rarity === 'set' && opts.setId) {
        name = `${ITEM_SETS[opts.setId].name}의 ${base.name}`;
      } else if (rarity === 'rare') {
        name = `${pickedPrefix ? pickedPrefix.name : '명장'} ${base.name} · ${pickedSuffix ? pickedSuffix.name : '인장'}`;
      } else if (rarity === 'magic') {
        name = `${pickedPrefix ? pickedPrefix.name : '유약'} ${base.name}`;
      } else {
        name = `소박한 ${base.name}`;
      }
    }

    const slotCap = MAX_SOCKETS_BY_SLOT[base.slotType === 'weapon1h' || base.slotType === 'weapon2h' ? 'mainhand' : base.slotType] || 0;
    let maxSockets = 0;
    if (typeof opts.maxSockets === 'number') {
      maxSockets = opts.maxSockets;
    } else if (slotCap > 0) {
      const roll = rng();
      if (rarity === 'relic' || rarity === 'set') {
        maxSockets = roll < 0.72 ? Math.min(slotCap, Math.max(1, randInt(rng, 1, slotCap))) : 0;
      } else if (rarity === 'rare') {
        maxSockets = roll < 0.45 ? randInt(rng, 1, slotCap) : 0;
      } else if (rarity === 'magic') {
        maxSockets = roll < 0.25 ? 1 : 0;
      }
    }

    const sockets = [];
    if (opts.socketedGems) {
      for (const gSpec of opts.socketedGems) {
        if (sockets.length < maxSockets) {
          sockets.push(typeof gSpec === 'string' ? makeGem(rng, gSpec, 1) : makeGem(rng, gSpec.id, gSpec.tier));
        }
      }
    }

    const item = {
      id: opts.id || nextId('itm'),
      name,
      baseId: base.id,
      baseName: base.name,
      icon: base.icon,
      category: base.category,
      slotType: base.slotType,
      hands: base.hands || 0,
      aps: base.aps || 0,
      rarity,
      level,
      w: base.w,
      h: base.h,
      rotated: Boolean(opts.rotated),
      stats,
      maxSockets,
      sockets,
      setId: opts.setId || null,
      setPieceKey: opts.setPieceKey || null,
      tags: [...base.tags, RARITIES[rarity].label],
      flavor: opts.flavor || pick(rng, FLAVOR_LINES),
    };
    if (item.setId && ITEM_SETS[item.setId]) {
      item.tags.push('세트', ITEM_SETS[item.setId].name);
    }
    return item;
  }

  function findFirstFit(grid, cols, rows, item) {
    const orientList = [
      { w: item.w, h: item.h, rotated: false },
      ...(item.w !== item.h ? [{ w: item.h, h: item.w, rotated: true }] : []),
    ];
    for (const o of orientList) {
      for (let y = 0; y <= rows - o.h; y++) {
        for (let x = 0; x <= cols - o.w; x++) {
          let free = true;
          for (let dy = 0; dy < o.h && free; dy++) {
            for (let dx = 0; dx < o.w; dx++) {
              if (grid[y + dy][x + dx]) {
                free = false;
                break;
              }
            }
          }
          if (free) {
            for (let dy = 0; dy < o.h; dy++) {
              for (let dx = 0; dx < o.w; dx++) {
                grid[y + dy][x + dx] = item.id;
              }
            }
            return { x, y, rotated: o.rotated };
          }
        }
      }
    }
    return null;
  }

  function placeExplicit(grid, cols, rows, item, x, y, rotated) {
    const w = rotated ? item.h : item.w;
    const h = rotated ? item.w : item.h;
    if (x < 0 || y < 0 || x + w > cols || y + h > rows) return false;
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        if (grid[y + dy][x + dx]) return false;
      }
    }
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        grid[y + dy][x + dx] = item.id;
      }
    }
    item.rotated = Boolean(rotated);
    return true;
  }

  function emptyMatrix(cols, rows) {
    return Array.from({ length: rows }, () => Array(cols).fill(null));
  }

  function byId(id) {
    return ITEM_BASES.find((b) => b.id === id);
  }

  function generateInitialState(seed = 20261224) {
    _uid = 1;
    const rng = createRng(seed);
    const items = {};
    const equipped = {};
    const bagCols = GRID_CONFIG.bag.cols;
    const bagRows = GRID_CONFIG.bag.rows;
    const stashCols = GRID_CONFIG.stash.cols;
    const stashRows = GRID_CONFIG.stash.rows;

    const bagPlacements = [];
    const bagMatrix = emptyMatrix(bagCols, bagRows);

    const stash = [0, 1, 2, 3].map(() => ({
      placements: [],
      matrix: emptyMatrix(stashCols, stashRows),
    }));

    const register = (item) => {
      items[item.id] = item;
      return item;
    };

    // 1. EQUIPPED (12 slots) — exactStats: true keeps resistances crisp around the 75% cap!
    // Fire: shoulders(12)+offhand(16)+boots(10)+ring2(14)+chestGem(14)+set2(14)+offhandGem(9) = 89 -> wait bone prism on armor gives armor:65!
    //   So Fire = 12 + 16 + 10 + 14 + 14 + 14 = 80%! (Swapping off shield or set2 drops BELOW 75%!)
    // Cold: helm(16)+mainhand(12)+gloves(14)+legs(16)+ring1(12)+set3(12) = 82%!
    // Light: shoulders(14)+amulet(20)+offhand(14)+belt(14)+boots(16) = 78%!
    // Ash: chest(18)+belt(18)+legs(14)+legsGem(23)+ring1(12) = 85%!
    const eqDefs = [
      {
        slot: 'helm',
        item: makeItem(rng, {
          base: byId('helm_crown'),
          rarity: 'set',
          setId: 'celadon_warden',
          setPieceKey: 'cw_helm',
          name: '청자 파수병의 관모',
          level: 52,
          maxSockets: 2,
          exactStats: true,
          socketedGems: [{ id: 'gem_celadon', tier: 1 }],
          stats: { armor: 132, hp: 118, coldRes: 16, vit: 28 },
          flavor: '청자 파수병 4점 중 하나. 관자놀이 안쪽에 붉은 칠이 남았다.',
        }),
      },
      {
        slot: 'shoulders',
        item: makeItem(rng, {
          base: byId('shoulders_plate'),
          rarity: 'rare',
          name: '그을린 기왓장 견갑 · 불씨',
          level: 50,
          maxSockets: 1,
          exactStats: true,
          stats: { armor: 124, str: 26, hp: 82, fireRes: 12, lightRes: 14 },
        }),
      },
      {
        slot: 'amulet',
        item: makeItem(rng, {
          base: byId('amulet_seal'),
          rarity: 'relic',
          name: '붉은 인주의 계시',
          level: 54,
          maxSockets: 1,
          exactStats: true,
          socketedGems: [{ id: 'gem_indigo', tier: 1 }],
          stats: { critChance: 8, critDmg: 28, elemDmg: 10, lightRes: 20, hp: 65 },
        }),
      },
      {
        slot: 'mainhand',
        item: makeItem(rng, {
          base: byId('sword_kiln'),
          rarity: 'rare',
          name: '가마불의 연철 직도 · 정밀',
          level: 52,
          maxSockets: 2,
          exactStats: true,
          socketedGems: [{ id: 'gem_cinnabar', tier: 1 }],
          stats: { dmgMin: 46, dmgMax: 84, attackSpeed: 10, critChance: 6, str: 30, coldRes: 12 },
        }),
      },
      {
        slot: 'chest',
        item: makeItem(rng, {
          base: byId('chest_cuirass'),
          rarity: 'set',
          setId: 'celadon_warden',
          setPieceKey: 'cw_chest',
          name: '청자 파수병의 흉갑',
          level: 54,
          maxSockets: 3,
          exactStats: true,
          socketedGems: [{ id: 'gem_cinnabar', tier: 0 }, { id: 'gem_celadon', tier: 0 }],
          stats: { armor: 305, hp: 165, ashRes: 18, str: 24, vit: 32 },
        }),
      },
      {
        slot: 'offhand',
        item: makeItem(rng, {
          base: byId('shield_kite'),
          rarity: 'set',
          setId: 'celadon_warden',
          setPieceKey: 'cw_offhand',
          name: '청자 파수병의 도자기 방패',
          level: 53,
          maxSockets: 2,
          exactStats: true,
          socketedGems: [{ id: 'gem_bone', tier: 1 }],
          stats: { armor: 215, blockChance: 26, hp: 112, fireRes: 16, lightRes: 14 },
        }),
      },
      {
        slot: 'gloves',
        item: makeItem(rng, {
          base: byId('gloves_heavy'),
          rarity: 'rare',
          name: '날랜 가마꾼 장갑 · 파쇄',
          level: 51,
          maxSockets: 1,
          exactStats: true,
          stats: { armor: 96, attackSpeed: 9, critDmg: 24, dex: 24, coldRes: 14 },
        }),
      },
      {
        slot: 'belt',
        item: makeItem(rng, {
          base: byId('belt_sash'),
          rarity: 'magic',
          name: '버팀 매듭 허리띠',
          level: 48,
          maxSockets: 1,
          exactStats: true,
          stats: { armor: 76, hp: 96, ashRes: 18, lightRes: 14 },
        }),
      },
      {
        slot: 'legs',
        item: makeItem(rng, {
          base: byId('legs_greaves'),
          rarity: 'rare',
          name: '단단한 도자 각반바지 · 빗물',
          level: 51,
          maxSockets: 2,
          exactStats: true,
          socketedGems: [{ id: 'gem_plum', tier: 1 }],
          stats: { armor: 182, hp: 138, vit: 28, coldRes: 16, ashRes: 14 },
        }),
      },
      {
        slot: 'boots',
        item: makeItem(rng, {
          base: byId('boots_iron'),
          rarity: 'rare',
          name: '가벼운 징박이 장화 · 불씨',
          level: 49,
          maxSockets: 1,
          exactStats: true,
          stats: { armor: 108, moveSpeed: 12, dex: 20, fireRes: 10, lightRes: 16 },
        }),
      },
      {
        slot: 'ring1',
        item: makeItem(rng, {
          base: byId('ring_jade'),
          rarity: 'magic',
          name: '단단한 옥가락지',
          level: 47,
          maxSockets: 0,
          exactStats: true,
          stats: { hp: 110, vit: 22, ashRes: 12, coldRes: 12 },
          flavor: '오래 껴서 안쪽이 거울처럼 매끈해진 왼손 가락지.',
        }),
      },
      {
        slot: 'ring2',
        item: makeItem(rng, {
          base: byId('ring_signet'),
          rarity: 'rare',
          name: '날카로운 인장 반지 · 불씨',
          level: 52,
          maxSockets: 1,
          exactStats: true,
          stats: { critChance: 6, critDmg: 22, fireRes: 14, attackSpeed: 6, str: 18 },
          flavor: '공방주 인장이 새겨진 오른손 반지.',
        }),
      },
    ];
    for (const entry of eqDefs) {
      register(entry.item);
      equipped[entry.slot] = entry.item.id;
    }

    // 2. CURATED BAG ITEMS (scattered intentionally so Auto-Sort visibly compacts!)
    const putBagAt = (item, x, y, rotated = false) => {
      register(item);
      if (placeExplicit(bagMatrix, bagCols, bagRows, item, x, y, rotated)) {
        bagPlacements.push({ itemId: item.id, x, y });
        return item;
      }
      const fit = findFirstFit(bagMatrix, bagCols, bagRows, item);
      if (fit) {
        item.rotated = fit.rotated;
        bagPlacements.push({ itemId: item.id, x: fit.x, y: fit.y });
        return item;
      }
      return item;
    };

    // Showcase 1: 2H Halberd (2x4) -> HUGE DPS UP, BUT drops Shield -> breaks 청자 파수병 (3→2) AND drops Fire Res below 75%!
    putBagAt(
      makeItem(rng, {
        base: byId('halberd'),
        rarity: 'relic',
        name: '천삼백도 가마의 청동 미늘창',
        level: 56,
        maxSockets: 3,
        exactStats: true,
        socketedGems: [{ id: 'gem_ochre', tier: 2 }],
        stats: { dmgMin: 112, dmgMax: 186, critChance: 10, critDmg: 42, elemDmg: 16, str: 48, coldRes: 10 },
        flavor: '가마가 무너질 때 쇠문마저 갈랐다는 거대한 미늘창.',
      }),
      0, 0, false
    );

    // Showcase 2: 4th piece of 청자 파수병 (gloves) -> Activates 4-piece bonus!
    putBagAt(
      makeItem(rng, {
        base: byId('gloves_heavy'),
        rarity: 'set',
        setId: 'celadon_warden',
        setPieceKey: 'cw_gloves',
        name: '청자 파수병의 장갑',
        level: 53,
        maxSockets: 1,
        exactStats: true,
        stats: { armor: 112, attackSpeed: 8, critChance: 5, hp: 90, fireRes: 14 },
        flavor: '마침내 네 번째 조각. 끼는 순간 청자 파수병의 가호가 완성된다.',
      }),
      3, 1, false
    );

    // Showcase 3: Fire-res 26% Ring (matches "화염 저항 20 이상 반지"!)
    putBagAt(
      makeItem(rng, {
        base: byId('ring_signet'),
        rarity: 'rare',
        name: '그을린 인장 반지 · 화염의 맥',
        level: 53,
        maxSockets: 1,
        exactStats: true,
        stats: { fireRes: 26, critChance: 5, hp: 54, str: 20, attackSpeed: 5 },
      }),
      2, 0, false
    );

    // Showcase 4: Fire-res 12% Ring (does NOT match >= 20!)
    putBagAt(
      makeItem(rng, {
        base: byId('ring_band'),
        rarity: 'magic',
        name: '잔불 연철 띠반지',
        level: 44,
        maxSockets: 0,
        exactStats: true,
        stats: { fireRes: 12, dex: 18, hp: 42 },
      }),
      6, 0, false
    );

    // Showcase 5: 1H Relic Dagger (1x2)
    putBagAt(
      makeItem(rng, {
        base: byId('dagger_bone'),
        rarity: 'relic',
        name: '연기 먹는 짐승의 뼈칼',
        level: 54,
        maxSockets: 2,
        stats: { dmgMin: 38, dmgMax: 66, attackSpeed: 18, critChance: 11, critDmg: 38, fireRes: 15 },
      }),
      8, 0, false
    );

    // Showcase 6: 2H Bow (2x3)
    putBagAt(
      makeItem(rng, {
        base: byId('bow_horn'),
        rarity: 'rare',
        name: '날랜 각궁 장궁 · 파쇄',
        level: 50,
        maxSockets: 2,
        stats: { dmgMin: 82, dmgMax: 138, attackSpeed: 14, critDmg: 30, dex: 36, lightRes: 12 },
      }),
      5, 2, false
    );

    // Loose socketable Gems (1x1)
    putBagAt(makeGem(rng, 'gem_cinnabar', 2), 9, 0, false);
    putBagAt(makeGem(rng, 'gem_celadon', 1), 9, 2, false);
    putBagAt(makeGem(rng, 'gem_ochre', 1), 7, 5, false);
    putBagAt(makeGem(rng, 'gem_indigo', 2), 4, 4, false);

    // Kiln Smith set weapon & belt
    putBagAt(
      makeItem(rng, {
        base: byId('mace_pestle'),
        rarity: 'set',
        setId: 'kiln_smith',
        setPieceKey: 'ks_mainhand',
        name: '화염 가마장인의 절구공이',
        level: 55,
        maxSockets: 2,
        stats: { dmgMin: 52, dmgMax: 92, flatDmg: 16, str: 36, fireRes: 16 },
      }),
      2, 3, false
    );
    putBagAt(
      makeItem(rng, {
        base: byId('belt_sash'),
        rarity: 'set',
        setId: 'kiln_smith',
        setPieceKey: 'ks_belt',
        name: '화염 가마장인의 허리띠',
        level: 53,
        maxSockets: 1,
        stats: { armor: 88, hp: 108, fireRes: 20, str: 22 },
      }),
      8, 4, false
    );

    // Offhand lantern (1x2)
    putBagAt(
      makeItem(rng, {
        base: byId('lantern'),
        rarity: 'rare',
        name: '성난 잉걸불 등불 · 정밀',
        level: 52,
        maxSockets: 1,
        stats: { armor: 72, elemDmg: 18, critChance: 7, fireRes: 16, hp: 58 },
      }),
      7, 1, false
    );

    // Horizontally rotated curved sword (3x1)
    putBagAt(
      makeItem(rng, {
        base: byId('sword_curved'),
        rarity: 'magic',
        name: '서리맞은 반월 환도',
        level: 48,
        maxSockets: 1,
        stats: { dmgMin: 40, dmgMax: 72, coldRes: 18, attackSpeed: 8 },
      }),
      3, 5, true
    );

    // Common Helm (2x2)
    putBagAt(
      makeItem(rng, {
        base: byId('helm_kettle'),
        rarity: 'common',
        name: '소박한 삿갓 철투구',
        level: 42,
        maxSockets: 1,
        stats: { armor: 92 },
      }),
      8, 2, false
    );

    // Amulet (1x1)
    putBagAt(
      makeItem(rng, {
        base: byId('amulet_bead'),
        rarity: 'rare',
        name: '깊은유약 구운구슬 목걸이 · 활력',
        level: 51,
        maxSockets: 1,
        stats: { hp: 124, int: 28, cooldown: 8, fireRes: 14, coldRes: 16 },
      }),
      6, 5, false
    );

    // Second fire-res 22% Ring
    putBagAt(
      makeItem(rng, {
        base: byId('ring_jade'),
        rarity: 'rare',
        name: '붉은유약 옥가락지 · 불씨',
        level: 50,
        maxSockets: 0,
        stats: { fireRes: 22, hp: 78, coldRes: 14, armor: 46 },
      }),
      0, 5, false
    );

    // 3. FOUR STASH TABS (10x7 = 70 cells each) — Total 148+ live items!
    const putStash = (tabIdx, item) => {
      register(item);
      const tab = stash[tabIdx];
      const fit = findFirstFit(tab.matrix, stashCols, stashRows, item);
      if (fit) {
        item.rotated = fit.rotated;
        tab.placements.push({ itemId: item.id, x: fit.x, y: fit.y });
        return true;
      }
      delete items[item.id];
      return false;
    };

    // Tab 0: 무구고
    putStash(
      0,
      makeItem(rng, {
        base: byId('staff_kiln'),
        rarity: 'set',
        setId: 'ink_scholar',
        setPieceKey: 'is_staff',
        name: '먹빛 기록관의 긴 지팡이',
        level: 54,
        maxSockets: 2,
        stats: { dmgMin: 74, dmgMax: 122, int: 46, elemDmg: 18, cooldown: 9, lightRes: 15 },
      })
    );
    for (let i = 0; i < 3; i++) {
      putStash(0, makeItem(rng, { base: pickBaseByFilter(rng, (b) => b.slotType === 'weapon2h'), rarity: pick(rng, ['magic', 'rare', 'rare', 'relic']) }));
    }
    for (let i = 0; i < 12; i++) {
      putStash(0, makeItem(rng, { base: pickBaseByFilter(rng, (b) => b.slotType === 'weapon1h'), rarity: pick(rng, ['common', 'magic', 'rare', 'rare', 'relic']) }));
    }
    for (let i = 0; i < 7; i++) {
      putStash(0, makeItem(rng, { base: pickBaseByFilter(rng, (b) => b.slotType === 'offhand'), rarity: pick(rng, ['common', 'magic', 'rare', 'relic']) }));
    }
    for (let i = 0; i < 6; i++) {
      putStash(0, makeItem(rng, { base: pickBaseByFilter(rng, (b) => b.w === 1 && b.h <= 2), rarity: pick(rng, ['magic', 'rare']) }));
    }

    // Tab 1: 갑주고
    const forcedSetArmor = [
      { base: 'shoulders_plate', setId: 'kiln_smith', key: 'ks_shoulders', name: '화염 가마장인의 견갑' },
      { base: 'boots_iron', setId: 'kiln_smith', key: 'ks_boots', name: '화염 가마장인의 장화' },
      { base: 'legs_greaves', setId: 'ink_scholar', key: 'is_legs', name: '먹빛 기록관의 각반' },
      { base: 'helm_kettle', setId: 'iron_bone', key: 'ib_helm', name: '무쇠 뼈대의 철투구' },
      { base: 'chest_brig', setId: 'iron_bone', key: 'ib_chest', name: '무쇠 뼈대의 도포갑' },
      { base: 'boots_iron', setId: 'iron_bone', key: 'ib_boots', name: '무쇠 뼈대의 장화' },
      { base: 'gloves_heavy', setId: 'iron_bone', key: 'ib_gloves', name: '무쇠 뼈대의 장갑' },
    ];
    for (const sp of forcedSetArmor) {
      putStash(
        1,
        makeItem(rng, {
          base: byId(sp.base),
          rarity: 'set',
          setId: sp.setId,
          setPieceKey: sp.key,
          name: sp.name,
          level: randInt(rng, 50, 58),
        })
      );
    }
    for (let i = 0; i < 12; i++) {
      putStash(1, makeItem(rng, { base: pickBaseByFilter(rng, (b) => b.category === 'armor'), rarity: pick(rng, ['common', 'magic', 'rare', 'rare', 'relic']) }));
    }

    // Tab 2: 옥패고
    putStash(
      2,
      makeItem(rng, {
        base: byId('ring_signet'),
        rarity: 'relic',
        name: '가마불 인장의 서약',
        level: 56,
        maxSockets: 1,
        stats: { fireRes: 31, critChance: 7, critDmg: 26, elemDmg: 12, hp: 72 },
      })
    );
    putStash(
      2,
      makeItem(rng, {
        base: byId('ring_band'),
        rarity: 'rare',
        name: '그을린 연철 띠반지 · 가속',
        level: 52,
        maxSockets: 1,
        stats: { fireRes: 24, attackSpeed: 8, dex: 24, coldRes: 10 },
      })
    );
    putStash(
      2,
      makeItem(rng, {
        base: byId('amulet_seal'),
        rarity: 'set',
        setId: 'ink_scholar',
        setPieceKey: 'is_amulet',
        name: '먹빛 기록관의 낙관 목걸이',
        level: 54,
        maxSockets: 1,
        stats: { int: 38, cooldown: 9, fireRes: 18, lightRes: 16 },
      })
    );
    putStash(
      2,
      makeItem(rng, {
        base: byId('ring_jade'),
        rarity: 'set',
        setId: 'ink_scholar',
        setPieceKey: 'is_ring',
        name: '먹빛 기록관의 옥가락지',
        level: 53,
        maxSockets: 1,
        stats: { int: 28, critChance: 6, coldRes: 18, ashRes: 12 },
      })
    );
    for (let i = 0; i < 20; i++) {
      putStash(2, makeItem(rng, { base: pickBaseByFilter(rng, (b) => b.category === 'jewelry'), rarity: pick(rng, ['common', 'magic', 'magic', 'rare', 'rare', 'relic']) }));
    }
    for (let i = 0; i < 30; i++) {
      const gType = GEM_TYPES[i % GEM_TYPES.length];
      putStash(2, makeGem(rng, gType.id, randInt(rng, 0, 2)));
    }

    // Tab 3: 잔재고
    for (let i = 0; i < 14; i++) {
      putStash(3, makeItem(rng, { base: pick(rng, ITEM_BASES), rarity: pick(rng, ['common', 'common', 'magic', 'magic', 'rare', 'relic']) }));
    }
    for (let i = 0; i < 12; i++) {
      putStash(3, makeItem(rng, { base: pickBaseByFilter(rng, (b) => b.w * b.h <= 2), rarity: pick(rng, ['common', 'magic', 'rare']) }));
    }
    for (let i = 0; i < 6; i++) {
      putStash(3, makeGem(rng, pick(rng, GEM_TYPES).id, randInt(rng, 0, 2)));
    }

    let safety = 0;
    while (Object.keys(items).length < 146 && safety++ < 40) {
      const tabIdx = safety % 4;
      putStash(tabIdx, makeGem(rng, pick(rng, GEM_TYPES).id, randInt(rng, 0, 2)));
    }

    return {
      seed,
      items,
      equipped,
      bag: {
        cols: bagCols,
        rows: bagRows,
        placements: bagPlacements,
      },
      stash: stash.map((t, idx) => ({
        id: idx,
        cols: stashCols,
        rows: stashRows,
        placements: t.placements,
      })),
    };
  }

  function createLootItem(seedOffset = 1) {
    const rng = createRng(Date.now() + seedOffset * 977);
    if (rng() < 0.14) return makeGem(rng, pick(rng, GEM_TYPES).id, randInt(rng, 0, 2));
    return makeItem(rng, { base: pick(rng, ITEM_BASES), rarity: pick(rng, ['magic', 'rare', 'rare', 'relic']) });
  }

  KILN.generator = {
    generateInitialState,
    makeGem,
    makeItem,
    createLootItem,
  };
})(window);
