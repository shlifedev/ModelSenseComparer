(function (global) {
  'use strict';

  const KILN = (global.KILN = global.KILN || {});
  const { RARITIES, STAT_META } = KILN.const;
  const { ITEM_SETS } = KILN.data;
  const { getEffectiveItemStats } = KILN.stats;

  const STAT_ALIASES = [
    { key: 'fireRes', re: /(화염\s*저항|화저|불\s*저항|화염저항)/ },
    { key: 'coldRes', re: /(냉기\s*저항|냉저|얼음\s*저항|냉기저항)/ },
    { key: 'lightRes', re: /(번개\s*저항|번저|뇌저|번개저항)/ },
    { key: 'ashRes', re: /(잿독\s*저항|독\s*저항|재저|독저|잿독저항)/ },
    { key: 'attackSpeed', re: /(공격\s*속도|공속)/ },
    { key: 'critChance', re: /(치명타\s*확률|치명\s*확률|치확|치명타율)/ },
    { key: 'critDmg', re: /(치명타\s*피해|치피|치명피해)/ },
    { key: 'moveSpeed', re: /(이동\s*속도|이속)/ },
    { key: 'cooldown', re: /(재사용\s*단축|쿨감|단축)/ },
    { key: 'lifeOnHit', re: /(적중\s*생명|적중\s*회복|적회)/ },
    { key: 'blockChance', re: /(막기\s*확률|막기|방어\s*확률)/ },
    { key: 'elemDmg', re: /(원소\s*피해|원소\s*증폭|원소)/ },
    { key: 'flatDmg', re: /(추가\s*피해|추가\s*무기)/ },
    { key: 'armor', re: /(방어도|방어력|방어)/ },
    { key: 'hp', re: /(생명력|체력|피통|hp)/i },
    { key: 'str', re: /(근력|힘)/ },
    { key: 'dex', re: /(기교|민첩)/ },
    { key: 'int', re: /(조율|지능)/ },
    { key: 'vit', re: /(기백|활력)/ },
    { key: 'sockets', re: /(빈\s*소켓|소켓|구멍|홈)/ },
  ];

  const TYPE_TERMS = [
    { label: '반지', test: (it) => it.slotType === 'ring' },
    { label: '가락지', test: (it) => it.slotType === 'ring' },
    { label: '목걸이', test: (it) => it.slotType === 'amulet' },
    { label: '장신구', test: (it) => it.category === 'jewelry' },
    { label: '보석', test: (it) => Boolean(it.isGem) },
    { label: '유약옥', test: (it) => Boolean(it.isGem) },
    { label: '투구', test: (it) => it.slotType === 'helm' },
    { label: '어깨', test: (it) => it.slotType === 'shoulders' },
    { label: '견갑', test: (it) => it.slotType === 'shoulders' },
    { label: '갑옷', test: (it) => it.slotType === 'chest' },
    { label: '흉갑', test: (it) => it.slotType === 'chest' },
    { label: '장갑', test: (it) => it.slotType === 'gloves' },
    { label: '허리띠', test: (it) => it.slotType === 'belt' },
    { label: '바지', test: (it) => it.slotType === 'legs' },
    { label: '각반', test: (it) => it.slotType === 'legs' },
    { label: '장화', test: (it) => it.slotType === 'boots' },
    { label: '신발', test: (it) => it.slotType === 'boots' },
    { label: '방패', test: (it) => it.icon && it.icon.startsWith('shield_') },
    { label: '보조무기', test: (it) => it.slotType === 'offhand' },
    { label: '보조', test: (it) => it.slotType === 'offhand' },
    { label: '등불', test: (it) => it.icon === 'lantern' },
    { label: '향로', test: (it) => it.icon === 'catalyst' },
    { label: '양손', test: (it) => it.slotType === 'weapon2h' },
    { label: '한손', test: (it) => it.slotType === 'weapon1h' },
    { label: '미늘창', test: (it) => it.icon === 'halberd' },
    { label: '대검', test: (it) => it.icon === 'greatsword' },
    { label: '단검', test: (it) => it.icon === 'dagger' },
    { label: '지팡이', test: (it) => it.icon === 'staff' || it.icon === 'wand' },
    { label: '마법봉', test: (it) => it.icon === 'wand' },
    { label: '도끼', test: (it) => it.icon === 'axe' || it.icon === 'greataxe' },
    { label: '둔기', test: (it) => it.icon === 'mace' || it.icon === 'warhammer' },
    { label: '망치', test: (it) => it.icon === 'warhammer' },
    { label: '창', test: (it) => it.icon === 'spear' || it.icon === 'halberd' },
    { label: '활', test: (it) => it.icon === 'bow' },
    { label: '쇠뇌', test: (it) => it.icon === 'crossbow' },
    { label: '검', test: (it) => it.icon === 'sword' || it.icon === 'saber' || it.icon === 'greatsword' },
    { label: '무기', test: (it) => it.category === 'weapon' },
    { label: '방어구', test: (it) => it.category === 'armor' },
  ];

  const RARITY_TERMS = [
    { label: '세트', match: 'set', re: /(세트|도조)/ },
    { label: '유물', match: 'relic', re: /(유물|전설)/ },
    { label: '명품', match: 'rare', re: /(명품|희귀|각인)/ },
    { label: '개량', match: 'magic', re: /(개량|마법|유약)/ },
    { label: '일반', match: 'common', re: /(일반|소성)/ },
  ];

  function parseQuery(raw) {
    const original = (raw || '').trim();
    if (!original) {
      return { raw: '', active: false, chips: [], statFilters: [], typeFilters: [], rarityFilters: [], special: [], textTerms: [] };
    }

    let rest = original;
    const statFilters = [];
    const typeFilters = [];
    const rarityFilters = [];
    const special = [];
    const chips = [];

    // 1. Extract special phrases
    if (/(빈\s*소켓|소켓\s*빈|비어있는\s*소켓)/.test(rest)) {
      special.push('empty_socket');
      chips.push({ kind: 'special', label: '빈 소켓 있음', token: '빈 소켓' });
      rest = rest.replace(/(빈\s*소켓|소켓\s*빈|비어있는\s*소켓)/g, ' ');
    }
    if (/(업그레이드|추천|좋은|더\s*센)/.test(rest)) {
      special.push('upgrade');
      chips.push({ kind: 'special', label: '착용 추천', token: '추천' });
      rest = rest.replace(/(업그레이드|추천|좋은|더\s*센)/g, ' ');
    }
    if (/(화염|냉기|번개|잿독)/.test(rest) && /(저항|화저|냉저|번저|재저)/.test(rest) === false) {
      // Single elemental hint stays either as stat presence or text
    }

    // 2. Extract numeric stat constraints: "화염 저항 20 이상", "화저 >= 20", "소켓 2개 이상", "공속 10%↑"
    for (const st of STAT_ALIASES) {
      const pattern = new RegExp(
        `${st.re.source}\\s*(>=|<=|>|<|=)?\\s*(\\d+(?:\\.\\d+)?)\\s*(?:%|개|칸|점)?\\s*(이상|초과|이하|미만|↑|↓|넘는|보다\\s*큰)?`,
        'i'
      );
      const m = rest.match(pattern);
      if (m) {
        const preOp = m[2] || '';
        const val = parseFloat(m[3]);
        const postOp = (m[4] || '').trim();
        let op = '>=';
        if (preOp === '>' || postOp === '초과' || postOp === '넘는' || postOp === '보다 큰') op = '>';
        else if (preOp === '<=' || postOp === '이하' || postOp === '↓') op = '<=';
        else if (preOp === '<' || postOp === '미만') op = '<';
        else if (preOp === '=') op = '=';
        else if (preOp === '>=' || postOp === '이상' || postOp === '↑') op = '>=';

        const labelBase = st.key === 'sockets' ? '소켓' : STAT_META[st.key]?.label || st.key;
        const unit = st.key === 'sockets' ? '개' : STAT_META[st.key]?.unit || '';
        const opGlyph = { '>=': '≥', '>': '>', '<=': '≤', '<': '<', '=': '=' }[op];
        statFilters.push({ key: st.key, op, val });
        chips.push({ kind: 'stat', label: `${labelBase} ${opGlyph} ${val}${unit}`, token: m[0].trim() });
        rest = rest.replace(m[0], ' ');
      } else {
        // Presence only (e.g., "화염 저항 반지" without a number)
        const mHas = rest.match(st.re);
        if (mHas) {
          const labelBase = st.key === 'sockets' ? '소켓 있음' : `${STAT_META[st.key]?.label || st.key} 보유`;
          statFilters.push({ key: st.key, op: 'has', val: 0 });
          chips.push({ kind: 'stat', label: labelBase, token: mHas[0].trim() });
          rest = rest.replace(mHas[0], ' ');
        }
      }
    }

    // 3. Extract rarity terms
    for (const rt of RARITY_TERMS) {
      const m = rest.match(rt.re);
      if (m) {
        rarityFilters.push(rt.match);
        chips.push({ kind: 'rarity', label: `등급: ${RARITIES[rt.match].label}`, token: m[0].trim() });
        rest = rest.replace(rt.re, ' ');
      }
    }

    // 4. Extract item type terms (longer terms matched first!)
    for (const tt of TYPE_TERMS) {
      if (rest.includes(tt.label)) {
        typeFilters.push(tt);
        chips.push({ kind: 'type', label: `종류: ${tt.label}`, token: tt.label });
        rest = rest.replace(tt.label, ' ');
      }
    }

    // 5. Remaining free-text tokens (ignore filler Korean particles)
    const textTerms = rest
      .split(/\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !/^(이상|이하|초과|미만|개|의|인|있는|가진|것|찾아줘|보여줘)$/.test(s));

    for (const t of textTerms) {
      chips.push({ kind: 'text', label: `"${t}"`, token: t });
    }

    return {
      raw: original,
      active: true,
      chips,
      statFilters,
      typeFilters,
      rarityFilters,
      special,
      textTerms,
    };
  }

  function compareVal(actual, op, target) {
    if (op === 'has') return actual > 0;
    if (op === '>=') return actual >= target;
    if (op === '>') return actual > target;
    if (op === '<=') return actual <= target;
    if (op === '<') return actual < target;
    if (op === '=') return actual === target;
    return true;
  }

  function matchesItem(item, parsed, state) {
    if (!parsed || !parsed.active) return true;
    if (!item) return false;

    if (parsed.rarityFilters.length > 0 && !parsed.rarityFilters.includes(item.rarity)) {
      return false;
    }

    if (parsed.typeFilters.length > 0 && !parsed.typeFilters.some((tf) => tf.test(item))) {
      return false;
    }

    const effStats = getEffectiveItemStats(item);
    for (const sf of parsed.statFilters) {
      if (sf.key === 'sockets') {
        const sCount = item.maxSockets || 0;
        if (!compareVal(sCount, sf.op, sf.val)) return false;
      } else {
        const actual = effStats[sf.key] || 0;
        if (!compareVal(actual, sf.op, sf.val)) return false;
      }
    }

    if (parsed.special.includes('empty_socket')) {
      if ((item.maxSockets || 0) - (item.sockets || []).length <= 0) return false;
    }

    if (parsed.special.includes('upgrade') && state && KILN.stats) {
      if (item.isGem) return false;
      const cmp = KILN.stats.compareCandidate(state, item);
      if (cmp.alreadyEquipped || !cmp.active || cmp.active.score <= 2) return false;
    }

    if (parsed.textTerms.length > 0) {
      const setName = item.setId && ITEM_SETS[item.setId] ? ITEM_SETS[item.setId].name : '';
      const haystack = `${item.name} ${item.baseName || ''} ${setName} ${(item.tags || []).join(' ')} ${item.flavor || ''}`.toLowerCase();
      for (const t of parsed.textTerms) {
        if (!haystack.includes(t.toLowerCase())) return false;
      }
    }

    return true;
  }

  KILN.search = {
    parseQuery,
    matchesItem,
  };
})(window);
