/* 능력치 계산과 비교 결론 */
const BASE_CHAR = { life: 820, crit: 5, critD: 50, res: 14 };

function addTo(t, m) { for (const k in m) { if (k === 'rAll') RESISTS.forEach((r) => { t[r] = (t[r] || 0) + m[k]; }); else t[k] = (t[k] || 0) + m[k]; } return t; }
function itemMods(S, id) {
  const it = ITEMS[id], t = {};
  addTo(t, it.imp); addTo(t, it.aff);
  (S.sock[id] || []).forEach((g) => { if (g) addTo(t, it.kind === 'weapon' ? ITEMS[g].inWeapon : ITEMS[g].inArmor); });
  return t;
}
function setCounts(eq) { const n = {}; for (const s in eq) { const k = ITEMS[eq[s]].set; if (k) n[k] = (n[k] || 0) + 1; } return n; }

function calc(S, eq) {
  const t = { life: BASE_CHAR.life, crit: BASE_CHAR.crit, critD: BASE_CHAR.critD, dmgInc: 0, ias: 0, armor: 0, block: 0, ms: 0, mf: 0, fireD: 0, coldD: 0, ltnD: 0, poiD: 0, rF: BASE_CHAR.res, rC: BASE_CHAR.res, rL: BASE_CHAR.res, rP: BASE_CHAR.res };
  for (const s in eq) addTo(t, itemMods(S, eq[s]));
  const counts = setCounts(eq);
  for (const k in counts) for (const n in SETS[k].tiers) if (counts[k] >= +n) addTo(t, SETS[k].tiers[n]);
  const w = eq.main ? ITEMS[eq.main] : null;
  const hit = (w ? (w.dmg[0] + w.dmg[1]) / 2 : 8) + t.fireD + t.coldD + t.ltnD + t.poiD;
  const aps = (w ? w.aps : 1) * (1 + t.ias / 100);
  t.dps = hit * aps * (1 + t.dmgInc / 100) * (1 + Math.min(100, t.crit) / 100 * t.critD / 100);
  const phys = (1 - t.armor / (t.armor + 1600)) * (1 - Math.min(60, t.block) / 100 * 0.6);
  const elem = 1 - sum(RESISTS.map((r) => Math.min(RES_CAP, t[r]))) / 400;
  t.ehp = t.life / (0.5 * phys + 0.5 * elem);
  t.sets = counts;
  return t;
}
function weaponDps(S, id) {
  const it = ITEMS[id], m = itemMods(S, id);
  return ((it.dmg[0] + it.dmg[1]) / 2 + (m.fireD || 0) + (m.coldD || 0) + (m.ltnD || 0) + (m.poiD || 0)) * it.aps * (1 + (m.ias || 0) / 100) * (1 + (m.dmgInc || 0) / 100);
}
function modText(k, v) { return `${STATS[k].name} ${v > 0 ? '+' : MINUS}${Math.abs(v)}${STATS[k].unit}`; }
const modsText = (m) => Object.keys(m).map((k) => modText(k, m[k])).join(', ');

/* 두 장비 상태를 비교해 얻는 것(pros)과 잃는 것(cons)을 중요한 순서로 만든다 */
function diffStates(S, eqA, eqB) {
  const a = calc(S, eqA), b = calc(S, eqB), pros = [], cons = [];
  const push = (good, w, o) => (good ? pros : cons).push({ w, ...o });
  const dps = b.dps / a.dps - 1, ehp = b.ehp / a.ehp - 1;
  const P = (r) => Math.round(r * 100);
  if (P(dps)) push(dps > 0, 60 + Math.abs(P(dps)) * 3, { id: 'dps', num: `초당 피해 ${pctText(dps)}` });
  if (P(ehp)) push(ehp > 0, 40 + Math.abs(P(ehp)) * 3, { id: 'ehp', num: `버티는 힘 ${pctText(ehp)}` });
  for (const r of RESISTS) {
    const x = a[r], y = b[r], nm = STATS[r].name;
    if (x === y) continue;
    if (x >= RES_CAP && y < RES_CAP) push(false, 125, { id: r, say: `${josa(nm, '이/가')} 상한 아래로 떨어져요`, and: `${josa(nm, '이/가')} 상한 아래로 떨어지고`, tag: `${nm} 상한 미달`, from: x, to: y });
    else if (x < RES_CAP && y >= RES_CAP) push(true, 72, { id: r, say: `${josa(nm, '이/가')} 상한에 닿아요`, and: `${josa(nm, '이/가')} 상한에 닿고`, tag: `${nm} 상한 도달`, from: x, to: y });
    else if (x < RES_CAP && Math.abs(y - x) >= 8) push(y > x, 34 + Math.abs(y - x) * 0.6, { id: r, num: `${nm} ${signed(y - x, '%')}`, from: x, to: y });
  }
  for (const k of new Set([...Object.keys(a.sets), ...Object.keys(b.sets)])) {
    const x = a.sets[k] || 0, y = b.sets[k] || 0, nm = `‘${SETS[k].name}’`;
    const lost = Object.keys(SETS[k].tiers).filter((n) => +n <= x && +n > y), got = Object.keys(SETS[k].tiers).filter((n) => +n <= y && +n > x);
    if (lost.length) { const n = Math.max(...lost); push(false, 130, { id: 'set', set: k, say: `${nm} ${n}벌 효과가 풀려요`, and: `${nm} ${n}벌 효과가 풀리고`, tag: `${SETS[k].name} ${n}벌 효과 풀림`, more: lost.map((q) => modsText(SETS[k].tiers[q])).join(', ') }); }
    if (got.length) { const n = Math.max(...got); push(true, 90, { id: 'set', set: k, say: `${nm} ${n}벌 효과가 켜져요`, and: `${nm} ${n}벌 효과가 켜지고`, tag: `${SETS[k].name} ${n}벌 효과 켜짐`, more: got.map((q) => modsText(SETS[k].tiers[q])).join(', ') }); }
  }
  if (b.ms !== a.ms) push(b.ms > a.ms, 30 + Math.abs(b.ms - a.ms), { id: 'ms', num: `이동 속도 ${signed(b.ms - a.ms, '%')}` });
  if (Math.abs(b.mf - a.mf) >= 8) push(b.mf > a.mf, 12, { id: 'mf', num: `실마리 찾기 ${signed(b.mf - a.mf, '%')}` });
  pros.sort((x, y) => y.w - x.w); cons.sort((x, y) => y.w - x.w);
  const score = Math.log(b.dps / a.dps) + 0.9 * Math.log(b.ehp / a.ehp) + (b.ms - a.ms) * 0.004 + (b.mf - a.mf) * 0.0008
    - (cons.some((c) => c.w === 125) ? 0.03 : 0);
  return { a, b, dps, ehp, pros, cons, score };
}
/* 따로 말할 만큼 큰 변화인가: 3% 넘는 피해·버티기, 저항 8 이상, 한벌·상한 */
const worth = (o) => o.id === 'dps' ? o.w >= 69 : o.id === 'ehp' ? o.w >= 49 : o.w >= 34;
/* 결론 등급 */
function gradeOf(d) {
  const big = (l) => l.filter((x) => worth(x) && x.w >= 43);
  if (!d.pros.length && !d.cons.length) return 'same';
  if (Math.abs(d.score) < 0.012 && !big(d.pros).length && !big(d.cons).length) return 'same';
  if (!big(d.cons).length && d.score > 0) return 'up';
  if (!big(d.pros).length && d.score < 0) return 'down';
  return d.score > 0.06 ? 'leanup' : d.score < -0.06 ? 'leandown' : 'trade';
}
const GRADE = {
  up: { mark: '▲', word: '더 좋아요', tone: 'good' },
  leanup: { mark: '▲', word: '대체로 이득이에요', tone: 'good' },
  trade: { mark: '◆', word: '맞바꿈이에요', tone: 'mid' },
  same: { mark: '＝', word: '거의 같아요', tone: 'mid' },
  leandown: { mark: '▼', word: '대체로 손해예요', tone: 'bad' },
  down: { mark: '▼', word: '더 나빠요', tone: 'bad' },
};
/* "끼면 초당 피해 +12%, 대신 화염 저항이 상한 아래로 떨어져요" */
const endNum = (s) => s.endsWith('%') ? s + '\u2060예요' : josa(s, '이에요/예요');
function sayVerdict(wear, d, grade) {
  if (grade === 'same') return `${wear} 달라지는 게 거의 없어요`;
  const adnom = (t) => t.replace(/(떨어지|풀리|켜지)고$/, '$1는').replace(/닿고$/, '닿는');
  const bad = GRADE[grade].tone === 'bad';
  const [mine, other] = bad ? [d.cons, d.pros] : [d.pros, d.cons];
  const x = mine[0] || other[0], list = mine[0] ? mine : other;
  /* 반대편에 말할 만한 게 있으면 "대신"으로 잇고, 없으면 같은 편 두 가지를 말한다 */
  const y = mine[0] && other[0] && worth(other[0]) ? other[0] : null;
  if (y) return `${wear} ${x.num ? x.num + ', 대신 ' : adnom(x.and) + ' 대신 '}${y.num ? endNum(y.num) : y.say}`;
  const z = list[1];
  if (!z) return `${wear} ${x.num ? endNum(x.num) : x.say}`;
  return `${wear} ${x.num ? x.num + ', ' : x.and + ' '}${z.num ? endNum(z.num) : z.say}`;
}

/* 물건 하나에 대한 최종 결론. 반지는 두 칸을 다 따져 나은 쪽을 고른다. */
function judge(S, id, wantSlot) {
  const it = ITEMS[id], eq = eqOf(S), l = S.loc[id];
  if (it.kind === 'gem') return judgeGem(S, id, eq);
  const wear = BASES[it.base].wear;
  if (l.c === 'eq') {
    const off = { ...eq }; delete off[l.slot];
    const d = diffStates(S, eq, off);
    return { kind: 'worn', id, slot: l.slot, d, line: sayVerdict('벗으면', d, d.score < 0 ? 'down' : 'trade'), notes: [], removed: [] };
  }
  const opts = slotsFor(id).map((slot) => {
    const sim = simulateEquip(eq, id, slot), d = diffStates(S, eq, sim.eq), grade = gradeOf(d);
    return { slot, d, grade, removed: sim.removed, eq: sim.eq, line: sayVerdict(wear, d, grade) };
  });
  const best = opts.slice().sort((x, y) => y.d.score - x.d.score || (eq[x.slot] ? 1 : 0) - (eq[y.slot] ? 1 : 0))[0];
  const pick = (wantSlot && opts.find((o) => o.slot === wantSlot)) || best;
  const out = { kind: 'cmp', id, wear, opts, best: best.slot, ...pick, notes: [] };

  /* 손이 얽히는 경우: 짝까지 넣어서 따로 계산해 준다 */
  const cur = eq.main && ITEMS[eq.main];
  if (it.kind === 'weapon' && it.hand === 2 && eq.off) out.notes.push({ t: 'hand', text: `양손으로 들어서 ‘${ITEMS[eq.off].name}’도 내려놔요. 그 손해까지 넣은 결과예요.` });
  if (it.kind === 'weapon' && it.hand === 1 && cur && cur.hand === 2) {
    const mate = bestMate(S, eq, id, 'off', (o) => o.kind === 'off');
    if (mate) out.notes.push({ t: 'hand', mate: mate.id, text: `빈손이 생겨요. ${where(S, mate.id)} ‘${ITEMS[mate.id].name}’까지 들면 초당 피해 ${pctText(mate.d.dps)}, 버티는 힘 ${endNum(pctText(mate.d.ehp))}.` });
    else out.notes.push({ t: 'hand', text: '빈손이 생기지만 같이 들 방패나 부채가 없어요.' });
  }
  if (it.kind === 'off' && cur && cur.hand === 2) {
    const mate = bestMate(S, eq, id, 'main', (o) => o.kind === 'weapon' && o.hand === 1);
    out.notes.push({ t: 'hand', mate: mate && mate.id, text: `양손 무기 ‘${cur.name}’ 자리와 겹쳐서 맨손이 돼요.` + (mate ? ` ${where(S, mate.id)} ‘${ITEMS[mate.id].name}’까지 들면 초당 피해 ${pctText(mate.d.dps)}, 버티는 힘 ${endNum(pctText(mate.d.ehp))}.` : '') });
  }
  if (it.kind === 'ring' && eq.ringL && eq.ringR) {
    const o = opts.find((x) => x.slot !== pick.slot), here = SLOTS[pick.slot].name, there = SLOTS[o.slot].name;
    out.ring = { here, there, other: o };
    out.notes.push({ t: 'ring', text: pick.slot === best.slot ? `${here} 쪽이 나아요. ${there}면 초당 피해 ${pctText(o.d.dps)}, 버티는 힘 ${endNum(pctText(o.d.ehp))}.` : `${there} 쪽과 바꾸는 게 더 나아요.` });
  }
  return out;
}
const where = (S, id) => S.loc[id].c === 'eq' ? '입은' : `${gridName(S.loc[id].c)}의`;
function bestMate(S, eq, id, slot, ok) {
  const first = simulateEquip(eq, id, slot === 'off' ? 'main' : 'off').eq;
  let best = null;
  for (const o of idsIn(S, 'bag').concat(...STASH_TABS.map((t) => idsIn(S, t.id)))) {
    if (o === id || !ok(ITEMS[o])) continue;
    const d = diffStates(S, eq, simulateEquip(first, o, slot).eq), s = d.score + (S.loc[o].c === 'bag' ? 0.02 : 0);
    if (!best || s > best.s) best = { id: o, d, s };
  }
  return best;
}
function judgeGem(S, id, eq) {
  const g = ITEMS[id], spots = [];
  if (S.loc[id].c !== 'sock') for (const slot in eq) {
    const h = eq[slot], i = (S.sock[h] || []).indexOf(null);
    if (i < 0) continue;
    const s2 = { loc: S.loc, sock: { ...S.sock, [h]: S.sock[h].map((v, k) => k === i ? id : v) } };
    const a = calc(S, eq), b = calc(s2, eq);
    spots.push({ slot, host: h, dps: b.dps / a.dps - 1, ehp: b.ehp / a.ehp - 1, mod: ITEMS[h].kind === 'weapon' ? g.inWeapon : g.inArmor });
  }
  spots.sort((x, y) => (y.dps + y.ehp) - (x.dps + x.ehp));
  const top = spots[0];
  const line = top ? `‘${ITEMS[top.host].name}’에 박으면 ${modsText(top.mod)}, ${endNum(top.dps >= top.ehp ? `초당 피해 ${pctText(top.dps)}` : `버티는 힘 ${pctText(top.ehp)}`)}` : '입은 장비에 빈 구멍이 없어요';
  return { kind: 'gem', id, spots, line, grade: top ? 'up' : 'same', notes: [], removed: [] };
}
/* 물건 옆 꼬리표에 쓰는 한마디 */
function shortVerdict(j) {
  if (j.kind === 'worn') return { mark: '●', tone: 'mid', text: `${WORN[BASES[ITEMS[j.id].base].wear]} 있어요` };
  if (j.kind === 'gem') return { mark: j.spots.length ? '▲' : '＝', tone: j.spots.length ? 'good' : 'mid', text: j.spots.length ? `빈 구멍 ${j.spots.length}곳` : '박을 구멍 없음' };
  const g = GRADE[j.grade], top = g.tone === 'bad' ? j.d.cons[0] : j.d.pros[0], but = g.tone === 'bad' ? j.d.pros[0] : j.d.cons[0];
  const txt = (o) => o.num || o.tag;
  if (j.grade === 'same' || !top) return { mark: g.mark, tone: g.tone, text: '거의 같아요' };
  return { mark: g.mark, tone: g.tone, text: txt(top), but: but && worth(but) ? { mark: g.tone === 'bad' ? '▲' : '▼', text: txt(but) } : null };
}
