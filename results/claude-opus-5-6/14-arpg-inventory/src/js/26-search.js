/* 말하듯 찾기: "화염 저항 20 이상 반지", "지금보다 센 양손 무기", "번개 붙은 장갑 말고 신발" */
const LEX = [];
(() => {
  const add = (t, v, ...words) => words.forEach((w) => LEX.push({ t, v, w: w.replace(/\s/g, '') }));
  const S_ = {
    dmgInc: ['피해 증가', '공격력', '피해량', '피해'], ias: ['공격 속도', '공속', '공격속'], crit: ['치명 확률', '치명타 확률', '치확', '크리', '치명타', '치명'], critD: ['치명 피해', '치명타 피해', '치피'],
    fireD: ['화염 피해', '불 피해'], coldD: ['냉기 피해', '얼음 피해'], ltnD: ['번개 피해', '전기 피해'], poiD: ['독 피해'],
    life: ['생명력', '체력', '생명', '피통'], armor: ['방어도', '방어력'], block: ['막기 확률', '막기'],
    rF: ['화염 저항', '화저', '불 저항', '화염저'], rC: ['냉기 저항', '냉저', '얼음 저항'], rL: ['번개 저항', '번저', '전기 저항'], rP: ['독 저항', '독저'],
    rAny: ['저항력', '저항'], rAll: ['모든 저항', '모저', '올레지'], ms: ['이동 속도', '이속', '이동속'], mf: ['실마리 찾기', '실마리', '매찬', '아이템 찾기'], dpsW: ['초당 피해', '디피에스', 'dps', '무기 피해'],
  };
  for (const k in S_) add('stat', k, ...S_[k]);
  add('elem', ['fireD', 'rF'], '화염', '불'); add('elem', ['coldD', 'rC'], '냉기', '얼음', '서리'); add('elem', ['ltnD', 'rL'], '번개', '전기'); add('elem', ['poiD', 'rP'], '독');
  for (const b in BASES) { if (b === 'gem') continue; add('type', { base: b, label: BASES[b].type }, BASES[b].type, ...BASES[b].names); }
  const ty = (label, f, ...w) => add('type', { f, label }, ...w);
  ty('무기', (i) => i.kind === 'weapon', '무기'); ty('검', (i) => ['sword', 'greatsword'].includes(i.base), '검', '칼'); ty('도끼', (i) => ['axe', 'greataxe'].includes(i.base), '도끼');
  ty('철퇴', (i) => i.base === 'mace', '둔기', '방망이', '망치'); ty('가위', (i) => i.base === 'shears', '가위'); ty('갑옷', (i) => i.base === 'chest', '상의', '몸통', '저고리'); ty('투구', (i) => i.base === 'helm', '모자', '머리');
  ty('바지', (i) => i.base === 'pants', '하의'); ty('신발', (i) => i.base === 'boots', '부츠'); ty('목걸이', (i) => i.base === 'amulet', '아뮬렛', '부적'); ty('허리띠', (i) => i.base === 'belt', '벨트'); ty('어깨받이', (i) => i.base === 'shoulder', '어깨');
  ty('방어구', (i) => ['head', 'chest', 'shoulder', 'hands', 'legs', 'feet', 'belt'].includes(i.kind) || i.base === 'shield', '방어구', '옷'); ty('장신구', (i) => ['ring', 'neck'].includes(i.kind), '장신구', '패물', '악세사리', '액세서리');
  ty('보조손', (i) => i.kind === 'off', '보조손', '보조 무기'); ty('보석', (i) => i.kind === 'gem', '보석', '단추', '젬');
  for (const g in GEMS) ty(GEMS[g].name, (i) => i.gem === g, GEMS[g].name);
  add('hand', 2, '양손', '두손'); add('hand', 1, '한손');
  for (const r in RARITY) add('rar', r, RARITY[r].name + ' 등급', RARITY[r].name, RARITY[r].alias); add('rar', 'suit', '셋트'); add('rar', 'silk', '레어'); add('rar', 'brocade', '유니크', '레전더리');
  for (const s in SETS) add('set', s, SETS[s].name, ...(s === 'peddler' ? ['보부상'] : []));
  add('better', 1, '지금보다 좋은', '지금보다 나은', '지금보다 센', '지금보다 강한', '지금 것보다 좋은', '내 것보다 좋은', '더 좋은', '더 나은', '더 센', '좋아지는', '업그레이드', '갈아낄 만한', '지금보다 좋아지는');
  add('sock', 'free', '빈 구멍', '빈 소켓'); add('sock', 'any', '구멍', '소켓', '홈');
  add('cmp', '>=', '이상', '넘는', '넘게', '초과', '보다 큰', '보다 높은', '보다 많은', '최소'); add('cmp', '<=', '이하', '미만', '보다 작은', '보다 낮은', '보다 적은', '안 넘는', '최대'); add('cmp', '~', '정도', '쯤', '근처', '안팎');
  add('top', 1, '제일 높은', '가장 높은', '제일 많은', '가장 많은', '제일 큰', '가장 큰', '제일 센', '가장 센', '제일 좋은', '가장 좋은', '최고', '가장 강한', '제일 강한'); add('top', 4, '높은', '많은', '센', '강한');
  add('where', 'bag', '보따리', '가방', '인벤토리', '인벤'); add('where', 'stash', '창고'); add('where', 'eq', '입은', '낀', '장착한', '착용한'); STASH_TABS.forEach((t) => add('where', t.id, t.name));
  add('neg', 1, '말고', '빼고', '아닌', '제외한', '제외'); add('none', 1, '없는', '안 붙은'); add('or', 1, '또는', '혹은', '아니면');
  add('skip', 0, '붙은', '달린', '있는', '박힌', '뚫린', '짜리', '들어간', '가진', '되는', '나오는', '아이템', '물건', '장비', '것들', '것', '거', '찾아줘', '찾아', '보여줘', '보여', '알려줘', '좀', '전부', '모두', '다', '그리고', '하고', '이랑', '랑', '인', '은', '는', '이', '가', '을', '를', '의', '에', '도', '만', '로', '으로', '나', '이나', '과', '와', '짜리의', '%', '퍼센트', '개', '벌', '에서', '중에', '중', '등급', '사이', '붙어 있는', '보다', '주세요', '줘');
  LEX.sort((a, b) => b.w.length - a.w.length);
})();

function tokenize(q) {
  const s = q.toLowerCase(), out = [];
  let i = 0, word = '';
  const flush = () => { if (word) out.push({ t: 'word', v: word, src: word }); word = ''; };
  while (i < s.length) {
    if (/[\s,.!?~“”"'‘’()]/.test(s[i])) { if (s[i] === '~') { flush(); out.push({ t: 'range' }); } else flush(); i++; continue; }
    const m = /^[+]?(\d+(?:\.\d+)?)/.exec(s.slice(i));
    if (m) { flush(); out.push({ t: 'num', v: +m[1], src: m[0] }); i += m[0].length; continue; }
    if (/^[><]=?/.test(s.slice(i))) { flush(); const c = /^[><]=?/.exec(s.slice(i))[0]; out.push({ t: 'cmp', v: c[0] === '>' ? '>=' : '<=', src: c }); i += c.length; continue; }
    let hit = null;
    /* 조사 같은 짧은 말은 낱말 한가운데서 잡지 않는다 */
    for (const L of LEX) {
      if (word && (L.t === 'skip' || L.w.length < 2)) continue;
      let a = i, b = 0;
      while (a < s.length && b < L.w.length) { if (s[a] === ' ' && b > 0) { a++; continue; } if (s[a] !== L.w[b]) break; a++; b++; }
      if (b < L.w.length) continue;
      if (L.t === 'skip' || (L.w.length === 1 && L.t !== 'cmp')) { const nx = s[a]; const prev = i > 0 && s[i - 1] !== ' ';
        if (L.t === 'skip' && !prev && L.w.length === 1 && nx && nx !== ' ') continue;
        if (L.t !== 'skip' && nx && !/[\s\d,]/.test(nx) && !/^(인|은|는|이|가|을|를|의|에|도|만|이나|나|과|와|랑|말고|빼고|중)/.test(s.slice(a))) continue;
      }
      hit = { L, a }; break;
    }
    if (hit) { flush(); if (hit.L.t !== 'skip') out.push({ t: hit.L.t, v: hit.L.v, src: s.slice(i, hit.a).trim() }); else if (hit.L.w === '에서') out.push({ t: 'range', soft: true }); i = hit.a; continue; }
    word += s[i++];
  }
  flush();
  return out;
}

/* 검색어 → 조건. chips는 어떻게 알아들었는지 화면에 보여 주는 말이다. */
function parseQuery(q) {
  const T = tokenize(q), conds = [], types = [], notTypes = [], rars = [], notRars = [], sets = [], wheres = [], words = []; let top = null, better = false, hand = 0;
  const sName = (k) => k === 'rAny' ? '아무 저항' : k === 'dpsW' ? '초당 피해' : STATS[k].name;
  const uName = (k) => k === 'dpsW' ? '' : k === 'rAny' ? '%' : STATS[k].unit;
  for (let i = 0; i < T.length; i++) {
    const t = T[i], n = T[i + 1];
    if (t.t === 'stat' || t.t === 'elem') {
      let keys = t.t === 'elem' ? t.v : [t.v], label = t.t === 'elem' ? t.src : sName(t.v);
      const c = { keys, label, unit: t.t === 'elem' ? '' : uName(t.v), op: 'has', v: 0 };
      let j = i + 1;
      if (T[j] && T[j].t === 'cmp' && T[j + 1] && T[j + 1].t === 'num') { c.op = T[j].v; c.v = T[j + 1].v; j += 2; }
      else if (T[j] && T[j].t === 'num') {
        c.v = T[j].v; c.op = '>='; j++;
        if (T[j] && T[j].t === 'range' && T[j + 1] && T[j + 1].t === 'num') { c.op = 'in'; c.v2 = T[j + 1].v; j += 2; }
        else if (T[j] && T[j].t === 'cmp') { c.op = T[j].v; j++; }
      } else if (T[j] && T[j].t === 'none') { c.op = 'none'; j++; }
      else if (T[j] && T[j].t === 'neg') { c.op = 'none'; j++; }
      else if (T[j] && T[j].t === 'top') { top = { keys, n: T[j].v, label }; j++; }
      conds.push(c); i = j - 1; continue;
    }
    if (t.t === 'num') {
      /* "20 이상 화염 저항", "2개 이상 구멍"처럼 숫자가 먼저 오는 말 */
      let j = i + 1, op = '>='; if (T[j] && T[j].t === 'cmp') { op = T[j].v; j++; }
      if (T[j] && (T[j].t === 'stat' || T[j].t === 'elem')) { conds.push({ keys: T[j].t === 'elem' ? T[j].v : [T[j].v], label: T[j].t === 'elem' ? T[j].src : sName(T[j].v), unit: T[j].t === 'elem' ? '' : uName(T[j].v), op, v: t.v }); i = j; }
      else if (T[j] && T[j].t === 'sock') { conds.push({ sock: T[j].v, label: T[j].v === 'free' ? '빈 구멍' : '구멍', unit: '개', op, v: t.v }); i = j; }
      continue;
    }
    if (t.t === 'sock') {
      const c = { sock: t.v, label: t.v === 'free' ? '빈 구멍' : '구멍', unit: '개', op: '>=', v: 1 }; let j = i + 1;
      if (T[j] && T[j].t === 'num') { c.v = T[j].v; j++; if (T[j] && T[j].t === 'cmp') { c.op = T[j].v; j++; } } else if (T[j] && T[j].t === 'none') { c.op = '<='; c.v = 0; j++; }
      conds.push(c); i = j - 1; continue;
    }
    if (t.t === 'type') { (n && n.t === 'neg' ? notTypes : types).push(t.v); if (n && n.t === 'neg') i++; continue; }
    if (t.t === 'rar') { (n && n.t === 'neg' ? notRars : rars).push(t.v); if (n && n.t === 'neg') i++; continue; }
    if (t.t === 'set') sets.push(t.v);
    if (t.t === 'hand') hand = t.v;
    if (t.t === 'where') wheres.push(t.v);
    if (t.t === 'better') better = true;
    if (t.t === 'top') top = { better: true, n: t.v, label: '지금보다 좋은 순' };
    if (t.t === 'word') words.push(t.v);
  }
  const chips = [], opT = { '>=': '이상', '<=': '이하', '~': '안팎' };
  if (wheres.length) chips.push(wheres.map((w) => w === 'bag' ? '보따리' : w === 'stash' ? '창고' : w === 'eq' ? '입은 것' : gridName(w)).join(' 또는 '));
  if (better) chips.push('지금보다 좋음');
  conds.forEach((c) => c.op === 'has' && top && top.keys === c.keys || chips.push(c.op === 'has' ? `${c.label} 있음` : c.op === 'none' ? `${c.label} 없음` : c.op === 'in' ? `${c.label} ${c.v}~${c.v2}${c.unit}` : `${c.label} ${c.v}${c.unit} ${opT[c.op]}`));
  if (top) chips.push(top.better ? top.n === 1 ? '지금보다 가장 좋은 것' : `지금보다 좋은 ${top.n}개` : top.n === 1 ? `${josa(top.label, '이/가')} 가장 높은 것` : `${top.label} 높은 ${top.n}개`);
  if (rars.length) chips.push([...new Set(rars)].map((r) => RARITY[r].name).join(' 또는 '));
  notRars.forEach((r) => chips.push(RARITY[r].name + ' 빼고'));
  if (sets.length) chips.push(sets.map((s) => SETS[s].name).join(' 또는 '));
  if (hand) chips.push(hand === 2 ? '양손' : '한손');
  if (types.length) chips.push([...new Set(types.map((x) => x.label))].join(' 또는 '));
  notTypes.forEach((x) => chips.push(x.label + ' 빼고'));
  if (words.length) chips.push(`이름에 “${words.join(' ')}”`);
  return { conds, types, notTypes, rars, notRars, sets, wheres, words, top, better, hand, chips, empty: !T.length };
}
function searchValue(S, id, k) {
  const it = ITEMS[id];
  if (k === 'dpsW') return it.kind === 'weapon' ? weaponDps(S, id) : 0;
  const m = it.kind === 'gem' ? addTo(addTo({}, it.inWeapon), it.inArmor) : itemMods(S, id);
  if (k === 'rAny') return Math.max(...RESISTS.map((r) => m[r] || 0));
  if (k === 'rAll') return it.aff.rAll || 0;
  return m[k] || 0;
}
function runQuery(S, Q) {
  if (Q.empty) return null;
  const isT = (it, t) => t.base ? it.base === t.base : t.f(it);
  const pass = (id) => {
    const it = ITEMS[id], l = S.loc[id];
    if (l.c === 'trash' || l.c === 'gone' || l.c === 'sock') return false;
    if (Q.wheres.length && !Q.wheres.some((w) => w === 'stash' ? l.c[0] === 's' : l.c === w)) return false;
    if (Q.types.length && !Q.types.some((t) => isT(it, t))) return false;
    if (Q.notTypes.some((t) => isT(it, t))) return false;
    if (Q.rars.length && !Q.rars.includes(it.rarity)) return false;
    if (Q.notRars.includes(it.rarity)) return false;
    if (Q.sets.length && !Q.sets.includes(it.set)) return false;
    if (Q.hand && it.hand !== Q.hand) return false;
    for (const w of Q.words) if (!it.name.replace(/\s/g, '').includes(w) && !(it.note || '').includes(w)) return false;
    for (const c of Q.conds) {
      const v = c.sock ? (S.sock[id] || []).filter((g) => c.sock === 'any' || !g).length : Math.max(...c.keys.map((k) => searchValue(S, id, k)));
      if (c.op === 'has' ? v <= 0 : c.op === 'none' ? v > 0 : c.op === '>=' ? v < c.v : c.op === '<=' ? v > c.v || (!c.sock && v <= 0) : c.op === 'in' ? v < c.v || v > c.v2 : Math.abs(v - c.v) > Math.max(2, c.v * 0.15)) return false;
    }
    if (Q.better && (it.kind === 'gem' || l.c === 'eq' || !['up', 'leanup'].includes(judge(S, id).grade))) return false;
    return true;
  };
  let ids = Object.keys(ITEMS).filter(pass);
  if (Q.top) {
    const val = (id) => Q.top.better ? (ITEMS[id].kind === 'gem' || S.loc[id].c === 'eq' ? -9 : judge(S, id).d.score) : Math.max(...Q.top.keys.map((k) => searchValue(S, id, k)));
    ids = ids.map((id) => [id, val(id)]).sort((a, b) => b[1] - a[1]).slice(0, Q.top.n).map((x) => x[0]);
  }
  return new Set(ids);
}
/* 말 조립판: 글자를 칠 수 없는 패드와 터치도 같은 검색을 쓴다 */
const PHRASES = {
  '무엇을': ['무기', '양손 무기', '방패', '방어구', '반지', '목걸이', '신발', '보석'],
  '어떤 솜씨': ['화염 저항', '냉기 저항', '번개 저항', '독 저항', '피해', '치명 확률', '생명력', '이동 속도'],
  '얼마나': ['10 이상', '20 이상', '30 이상', '제일 높은'],
  '그 밖에': ['지금보다 좋은', '빈 구멍 있는', '세트', '전설', '보따리', '창고'],
};
