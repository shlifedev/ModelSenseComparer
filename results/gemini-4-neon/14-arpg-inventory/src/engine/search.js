// Natural-Language Korean ARPG Inventory Search Parser
// Examples:
// - "화염 저항 20 이상 반지"
// - "소켓 2개 이상 양손"
// - "치확 5% 이상 유물"
// - "업그레이드" / "더 좋은 방어구"
// - "염전 파수꾼 세트"
// - "1x1 보석"

import { RARITIES, SETS, TEMPLATE_MAP, GEM_FAMILIES } from '../data/world.js';
import { getItemEffectiveStat } from './stats.js';
import { compareItem } from './compare.js';

const STAT_ALIASES = [
  { key: 'fireRes',     label: '화염 저항',       unit: '%', patterns: ['화염\\s*저항', '화저', '불\\s*저항'] },
  { key: 'coldRes',     label: '냉기 저항',       unit: '%', patterns: ['냉기\\s*저항', '냉저', '얼음\\s*저항'] },
  { key: 'lightRes',    label: '번개 저항',       unit: '%', patterns: ['번개\\s*저항', '번저', '전기\\s*저항'] },
  { key: 'allRes',      label: '모든 저항',       unit: '%', patterns: ['모든\\s*저항', '모저', '전체\\s*저항'] },
  { key: 'dps',         label: '초당 피해',       unit: '',  patterns: ['초당\\s*피해', '초피', 'dps', '공격력'] },
  { key: 'dmgPct',      label: '모든 피해',       unit: '%', patterns: ['모든\\s*피해', '피해\\s*증폭', '피해\\s*증가'] },
  { key: 'fireDmgPct',  label: '화염 피해 증폭',   unit: '%', patterns: ['화염\\s*피해'] },
  { key: 'critChance',  label: '치명타 확률',     unit: '%', patterns: ['치명타\\s*확률', '치확', '크리\\s*확률', '치명타'] },
  { key: 'critDmg',     label: '치명타 피해',     unit: '%', patterns: ['치명타\\s*피해', '치피', '크리\\s*피해'] },
  { key: 'attackSpeed', label: '공격 속도',       unit: '%', patterns: ['공격\\s*속도', '공속'] },
  { key: 'armor',       label: '방어도',          unit: '',  patterns: ['방어도', '방어력'] },
  { key: 'blockChance', label: '막기 확률',       unit: '%', patterns: ['막기\\s*확률', '막기', '블럭'] },
  { key: 'maxHp',       label: '최대 생명력',     unit: '',  patterns: ['최대\\s*생명력', '생명력', '체력', '피통', 'hp'] },
  { key: 'moveSpeed',   label: '이동 속도',       unit: '%', patterns: ['이동\\s*속도', '이속'] },
  { key: 'cdr',         label: '재사용 대기시간', unit: '%', patterns: ['재사용\\s*대기시간', '쿨감', '쿨다운'] },
  { key: 'lifeOnHit',   label: '적중 시 생명력',  unit: '',  patterns: ['적중\\s*시\\s*생명력', '적생', '흡혈'] },
];

const TYPE_ALIASES = [
  { label: '반지',     match: it => it.templateKey === 'ring',       words: ['반지', '가락지', '링'] },
  { label: '목걸이',   match: it => it.templateKey === 'amulet',     words: ['목걸이', '아뮬렛', '부적'] },
  { label: '투구',     match: it => it.templateKey === 'helm',       words: ['투구', '모자', '머리'] },
  { label: '어깨',     match: it => it.templateKey === 'shoulders',  words: ['어깨보호구', '어깨', '견갑'] },
  { label: '갑옷',     match: it => it.templateKey === 'chest',      words: ['갑옷', '흉갑', '상의'] },
  { label: '망토',     match: it => it.templateKey === 'cloak',      words: ['망토'] },
  { label: '장갑',     match: it => it.templateKey === 'gloves',     words: ['장갑', '건틀릿'] },
  { label: '허리띠',   match: it => it.templateKey === 'belt',       words: ['허리띠', '벨트'] },
  { label: '장화',     match: it => it.templateKey === 'boots',      words: ['장화', '신발', '부츠'] },
  { label: '방패',     match: it => it.templateKey === 'shield',     words: ['방패'] },
  { label: '등불',     match: it => it.templateKey === 'focus',      words: ['등불', '향로', '촉매'] },
  { label: '보조장비', match: it => it.slotType === 'offHand',       words: ['보조장비', '보조'] },
  { label: '양손 무기', match: it => it.handed === '2h',             words: ['양손무기', '양손 무기', '양손'] },
  { label: '한손 무기', match: it => it.handed === '1h',             words: ['한손무기', '한손 무기', '한손'] },
  { label: '대검',     match: it => it.templateKey === 'greatsword', words: ['대검'] },
  { label: '한손검',   match: it => it.templateKey === 'sword1h',    words: ['한손검', '직검'] },
  { label: '검',       match: it => ['sword1h', 'greatsword', 'dagger'].includes(it.templateKey), words: ['검'] },
  { label: '도끼',     match: it => ['axe1h', 'greataxe'].includes(it.templateKey), words: ['도끼'] },
  { label: '단검',     match: it => it.templateKey === 'dagger',     words: ['단검', '비수'] },
  { label: '철퇴',     match: it => it.templateKey === 'mace',       words: ['철퇴', '둔기'] },
  { label: '창',       match: it => it.templateKey === 'spear',      words: ['미늘창', '장창', '창'] },
  { label: '활',       match: it => it.templateKey === 'bow',        words: ['장궁', '활'] },
  { label: '지팡이',   match: it => it.templateKey === 'staff',      words: ['지팡이', '스태프'] },
  { label: '마법봉',   match: it => it.templateKey === 'wand',       words: ['마법봉', '완드'] },
  { label: '무기',     match: it => it.category === 'weapon',        words: ['무기'] },
  { label: '방어구',   match: it => it.category === 'armor',         words: ['방어구'] },
  { label: '장신구',   match: it => it.category === 'jewelry',       words: ['장신구'] },
  { label: '보석',     match: it => it.kind === 'gem',               words: ['보석', '유약석', '보옥'] },
];

const RARITY_ALIASES = [
  { key: 'common', label: '일반', words: ['일반', '소성토'] },
  { key: 'magic',  label: '세공', words: ['세공', '청화', '마법'] },
  { key: 'rare',   label: '명품', words: ['명품', '희귀', '레어'] },
  { key: 'unique', label: '유물', words: ['유물', '전설', '유니크', '고유'] },
  { key: 'set',    label: '세트', words: ['세트'] },
];

export function parseSearchQuery(rawQuery) {
  const trimmed = (rawQuery || '').trim();
  if (!trimmed) return { empty: true, raw: '', chips: [], predicates: [] };

  let remaining = trimmed;
  const chips = [];
  const predicates = [];

  // 1. Socket queries: "소켓 2개 이상", "2소켓", "빈 소켓", "소켓 있는", "보석 박힌"
  const socketNumRe = /(?:소켓\s*(\d+)\s*(?:개|칸)?\s*(이상|초과|이하|미만|\+|>=|>|<=|<)?)|(?:(\d+)\s*소켓)/i;
  const sockMatch = remaining.match(socketNumRe);
  if (sockMatch) {
    const num = Number(sockMatch[1] || sockMatch[3]);
    const opWord = sockMatch[2] || '이상';
    const op = opWord === '초과' || opWord === '>' ? '>'
      : opWord === '이하' || opWord === '<=' ? '<='
      : opWord === '미만' || opWord === '<' ? '<'
      : '>=';
    chips.push(`소켓 ${op} ${num}`);
    predicates.push(item => {
      const s = item.sockets || 0;
      if (op === '>') return s > num;
      if (op === '<=') return s <= num;
      if (op === '<') return s < num;
      return s >= num;
    });
    remaining = remaining.replace(sockMatch[0], ' ');
  } else if (/빈\s*소켓/.test(remaining)) {
    chips.push('빈 소켓 있음');
    predicates.push(item => (item.sockets || 0) > (item.gems?.length || 0));
    remaining = remaining.replace(/빈\s*소켓/, ' ');
  } else if (/소켓\s*(?:있는|있음|달린)/.test(remaining)) {
    chips.push('소켓 ≥ 1');
    predicates.push(item => (item.sockets || 0) >= 1);
    remaining = remaining.replace(/소켓\s*(?:있는|있음|달린)/, ' ');
  } else if (/보석\s*(?:박힌|장착)/.test(remaining)) {
    chips.push('보석 장착됨');
    predicates.push(item => (item.gems?.length || 0) > 0);
    remaining = remaining.replace(/보석\s*(?:박힌|장착)/, ' ');
  }

  // 2. Stat + Numeric comparator queries: "화염 저항 20 이상", "치확 5%+", "방어도 200 넘는"
  for (const stat of STAT_ALIASES) {
    const nameGroup = stat.patterns.join('|');
    const re = new RegExp(
      `(?:${nameGroup})\\s*(?:(>=|>|<=|<)?\\s*(\\d+(?:\\.\\d+)?)\\s*%?\\s*(이상|초과|넘는|보다\\s*큰|이하|미만|\\+)?)`,
      'i'
    );
    const m = remaining.match(re);
    if (m) {
      const preOp = m[1];
      const val = Number(m[2]);
      const postOp = (m[3] || '').replace(/\s+/g, '');
      if (!Number.isNaN(val)) {
        let op = '>=';
        if (preOp === '>' || postOp === '초과' || postOp === '넘는' || postOp === '보다큰') op = '>';
        else if (preOp === '<=' || postOp === '이하') op = '<=';
        else if (preOp === '<' || postOp === '미만') op = '<';

        const opSymbol = op === '>=' ? '≥' : op === '<=' ? '≤' : op;
        chips.push(`${stat.label} ${opSymbol} ${val}${stat.unit}`);
        predicates.push(item => {
          const v = getItemEffectiveStat(item, stat.key);
          if (op === '>') return v > val;
          if (op === '<=') return v <= val && v > 0;
          if (op === '<') return v < val && v > 0;
          return v >= val;
        });
        remaining = remaining.replace(m[0], ' ');
      } else {
        // Mentioned stat without a number -> "has this stat"
        chips.push(`${stat.label} 보유`);
        predicates.push(item => getItemEffectiveStat(item, stat.key) > 0);
        remaining = remaining.replace(m[0], ' ');
      }
    }
  }

  // 3. Upgrade / Better than equipped queries
  const upgradeRe = /(?:업그레이드|더\s*좋은|추천\s*장비|추천|강해지는|오르는)/i;
  if (upgradeRe.test(remaining)) {
    chips.push('장착 대비 추천');
    predicates.push((item, ctx) => {
      if (!ctx?.equipped || item.kind !== 'equipment') return false;
      const cmp = compareItem(ctx.equipped, item);
      return cmp && (cmp.verdict === 'upgrade' || cmp.verdict === 'set-upgrade');
    });
    remaining = remaining.replace(upgradeRe, ' ');
  }

  // 4. Size queries: "1x1", "2×4", "작은"
  const sizeMatch = remaining.match(/(\d)\s*[x×]\s*(\d)/i);
  if (sizeMatch) {
    const sw = Number(sizeMatch[1]);
    const sh = Number(sizeMatch[2]);
    chips.push(`크기 ${sw}×${sh}`);
    predicates.push(item => (item.w === sw && item.h === sh) || (item.w === sh && item.h === sw));
    remaining = remaining.replace(sizeMatch[0], ' ');
  }

  // 5. Set name queries
  for (const setDef of Object.values(SETS)) {
    const tokens = [setDef.name, setDef.short, ...setDef.short.split(' ')].filter(t => t.length >= 2);
    const matched = tokens.find(t => remaining.includes(t));
    if (matched) {
      chips.push(`세트: ${setDef.short}`);
      predicates.push(item => item.setId === setDef.id);
      remaining = remaining.replace(matched, ' ');
      break;
    }
  }

  // 6. Rarity queries
  for (const rar of RARITY_ALIASES) {
    const found = rar.words.find(w => remaining.includes(w));
    if (found) {
      chips.push(`등급: ${rar.label}`);
      predicates.push(item => item.rarity === rar.key);
      remaining = remaining.replace(found, ' ');
      break;
    }
  }

  // 7. Type / Slot queries (longest aliases checked first)
  for (const typeDef of TYPE_ALIASES) {
    const found = typeDef.words.find(w => remaining.includes(w));
    if (found) {
      chips.push(`분류: ${typeDef.label}`);
      predicates.push(typeDef.match);
      remaining = remaining.replace(found, ' ');
      break;
    }
  }

  // 8. Remaining free-text keywords (match name, subtype, flavor, gem family, or template keywords)
  const leftoverTokens = remaining
    .replace(/[,·/()]/g, ' ')
    .split(/\s+/)
    .map(t => t.trim())
    .filter(t => t.length > 0 && !['인', '있는', '찾아줘', '보여줘', '장비', '아이템'].includes(t));

  for (const token of leftoverTokens) {
    const lower = token.toLowerCase();
    chips.push(`검색어: "${token}"`);
    predicates.push(item => {
      const hay = [
        item.name,
        item.subtypeLabel,
        item.flavor,
        item.uniqueNote,
        RARITIES[item.rarity]?.name,
        item.setId ? SETS[item.setId]?.name : '',
        item.gemFamily ? GEM_FAMILIES[item.gemFamily]?.name + ' ' + GEM_FAMILIES[item.gemFamily]?.element : '',
        ...(TEMPLATE_MAP[item.templateKey]?.keywords || []),
      ].join(' ').toLowerCase();
      return hay.includes(lower);
    });
  }

  return {
    empty: predicates.length === 0,
    raw: trimmed,
    chips,
    predicates,
  };
}

export function matchesParsedQuery(item, parsed, ctx = {}) {
  if (!parsed || parsed.empty) return true;
  return parsed.predicates.every(fn => fn(item, ctx));
}

export const SEARCH_PRESETS = [
  '화염 저항 20 이상 반지',
  '소켓 2개 이상 양손',
  '업그레이드',
  '염전 파수꾼',
  '보석',
];
