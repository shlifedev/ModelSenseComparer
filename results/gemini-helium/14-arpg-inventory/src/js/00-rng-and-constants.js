(function (global) {
  'use strict';

  const KILN = (global.KILN = global.KILN || {});

  function createRng(seed) {
    let a = seed >>> 0;
    return function next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randInt(rng, min, max) {
    return min + Math.floor(rng() * (max - min + 1));
  }

  function pick(rng, list) {
    return list[Math.floor(rng() * list.length)];
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  const GRID_CONFIG = {
    bag: { cols: 10, rows: 6, label: '휴대 가방' },
    stash: { cols: 10, rows: 7 },
  };

  const RES_CAP = 75;
  const MAX_SOCKETS_BY_SLOT = {
    mainhand: 3,
    chest: 3,
    legs: 2,
    helm: 2,
    offhand: 2,
    gloves: 1,
    boots: 1,
    shoulders: 1,
    belt: 1,
    amulet: 1,
    ring: 1,
  };

  // 12 equipment slots in visual paper-doll coordinates (3-col x 4-row grid)
  const EQUIP_SLOTS = [
    { id: 'shoulders', label: '어깨', short: '어깨', accept: ['shoulders'], area: 'shoulders' },
    { id: 'helm', label: '투구', short: '투구', accept: ['helm'], area: 'helm' },
    { id: 'amulet', label: '목걸이', short: '목걸이', accept: ['amulet'], area: 'amulet' },
    { id: 'mainhand', label: '주무기', short: '주무기', accept: ['weapon1h', 'weapon2h'], area: 'mainhand' },
    { id: 'chest', label: '갑옷', short: '갑옷', accept: ['chest'], area: 'chest' },
    { id: 'offhand', label: '보조무기', short: '보조', accept: ['offhand'], area: 'offhand' },
    { id: 'gloves', label: '장갑', short: '장갑', accept: ['gloves'], area: 'gloves' },
    { id: 'belt', label: '허리띠', short: '허리띠', accept: ['belt'], area: 'belt' },
    { id: 'ring1', label: '왼손 반지', short: '반지 I', accept: ['ring'], area: 'ring1' },
    { id: 'boots', label: '장화', short: '장화', accept: ['boots'], area: 'boots' },
    { id: 'legs', label: '바지', short: '바지', accept: ['legs'], area: 'legs' },
    { id: 'ring2', label: '오른손 반지', short: '반지 II', accept: ['ring'], area: 'ring2' },
  ];

  // Colorblind-safe rarity system: distinct shape glyph + code + border style + pigment
  const RARITIES = {
    common: {
      id: 'common',
      label: '소성',
      krTitle: '일반 (소성)',
      short: '일',
      glyph: '●',
      rank: 0,
      color: '#5f5b53',
      bg: '#ece8de',
      border: '#989286',
      borderStyle: 'solid',
      pattern: 'none',
    },
    magic: {
      id: 'magic',
      label: '유약',
      krTitle: '개량 (유약)',
      short: '개',
      glyph: '◆',
      rank: 1,
      color: '#224a82',
      bg: '#e1e8f2',
      border: '#3f6aa2',
      borderStyle: 'solid',
      pattern: 'diag',
    },
    rare: {
      id: 'rare',
      label: '각인',
      krTitle: '명품 (각인)',
      short: '명',
      glyph: '⬡',
      rank: 2,
      color: '#8f5508',
      bg: '#f5ebd6',
      border: '#b5741a',
      borderStyle: 'double',
      pattern: 'crosshatch',
    },
    relic: {
      id: 'relic',
      label: '유물',
      krTitle: '전설 (유물)',
      short: '유',
      glyph: '✦',
      rank: 3,
      color: '#a32f22',
      bg: '#f6e2dc',
      border: '#b83c2c',
      borderStyle: 'notched',
      pattern: 'seal',
    },
    set: {
      id: 'set',
      label: '도조',
      krTitle: '세트 (도조)',
      short: '세',
      glyph: '❖',
      rank: 4,
      color: '#155c4f',
      bg: '#d9ebe6',
      border: '#1c7262',
      borderStyle: 'woven',
      pattern: 'lattice',
    },
  };

  const STAT_META = {
    dmgMin: { label: '최소 피해', short: '피해', unit: '', group: 'offense' },
    dmgMax: { label: '최대 피해', short: '피해', unit: '', group: 'offense' },
    attackSpeed: { label: '공격 속도', short: '공속', unit: '%', group: 'offense', pct: true },
    critChance: { label: '치명타 확률', short: '치명', unit: '%', group: 'offense', pct: true },
    critDmg: { label: '치명타 피해', short: '치피', unit: '%', group: 'offense', pct: true },
    flatDmg: { label: '추가 무기 피해', short: '추가피해', unit: '', group: 'offense' },
    elemDmg: { label: '원소 피해 증폭', short: '원소증폭', unit: '%', group: 'offense', pct: true },
    armor: { label: '방어도', short: '방어', unit: '', group: 'defense' },
    blockChance: { label: '막기 확률', short: '막기', unit: '%', group: 'defense', pct: true },
    hp: { label: '생명력', short: '생명', unit: '', group: 'defense' },
    str: { label: '근력', short: '근력', unit: '', group: 'core' },
    dex: { label: '기교', short: '기교', unit: '', group: 'core' },
    int: { label: '조율', short: '조율', unit: '', group: 'core' },
    vit: { label: '기백', short: '기백', unit: '', group: 'core' },
    fireRes: { label: '화염 저항', short: '화저', unit: '%', group: 'resist', res: true },
    coldRes: { label: '냉기 저항', short: '냉저', unit: '%', group: 'resist', res: true },
    lightRes: { label: '번개 저항', short: '번저', unit: '%', group: 'resist', res: true },
    ashRes: { label: '잿독 저항', short: '재저', unit: '%', group: 'resist', res: true },
    moveSpeed: { label: '이동 속도', short: '이속', unit: '%', group: 'utility', pct: true },
    cooldown: { label: '재사용 단축', short: '단축', unit: '%', group: 'utility', pct: true },
    lifeOnHit: { label: '적중 생명 회복', short: '적회', unit: '', group: 'utility' },
  };

  function formatStatValue(key, val) {
    const meta = STAT_META[key];
    if (!meta) return String(val);
    const sign = val > 0 ? '+' : '';
    const rounded = Number.isInteger(val) ? val : Math.round(val * 10) / 10;
    return `${sign}${rounded}${meta.unit}`;
  }

  function formatNumber(n) {
    return Math.round(n).toLocaleString('ko-KR');
  }

  function getItemSize(item) {
    if (!item) return { w: 1, h: 1 };
    return item.rotated ? { w: item.h, h: item.w } : { w: item.w, h: item.h };
  }

  function isSlotCompatible(slotId, item) {
    const def = EQUIP_SLOTS.find((s) => s.id === slotId);
    if (!def || !item) return false;
    return def.accept.includes(item.slotType);
  }

  function canEquipInSlot(item) {
    return EQUIP_SLOTS.filter((s) => s.accept.includes(item.slotType)).map((s) => s.id);
  }

  KILN.rng = { createRng, randInt, pick, clamp };
  KILN.const = {
    GRID_CONFIG,
    RES_CAP,
    MAX_SOCKETS_BY_SLOT,
    EQUIP_SLOTS,
    RARITIES,
    STAT_META,
    formatStatValue,
    formatNumber,
    getItemSize,
    isSlotCompatible,
    canEquipInSlot,
  };
})(window);
