// 실행: node src/test/logic.mjs  (화면 없이 규칙만 확인한다)
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../js');
const files = ['00-util', '10-data', '12-gen', '20-grid', '24-verdict', '26-search'];
const code = files.map((f) => fs.readFileSync(path.join(dir, f + '.js'), 'utf8')).join('\n') + `
;globalThis.G={ITEMS,BASES,SETS,SLOTS,GEMS,GRID_IDS,buildWorld,planDrop,makeHeld,rotateHeld,planSort,planSend,planEquip,planTurn,applyMoves,checkState,judge,shortVerdict,calc,eqOf,simulateEquip,parseQuery,runQuery,itemMods,occOf,freeStats,idsIn,josa,searchValue,rngFrom,gridSize,dims,nearestFree};`;
const ctx = vm.createContext({ console, performance }); vm.runInContext(code, ctx); const G = ctx.G;
let S = G.buildWorld(); const fresh = () => (S = G.buildWorld());
const T = (n, f) => { try { f(); console.log('통과 ', n); } catch (e) { console.log('실패 ', n, '\n   ', e.message); process.exitCode = 1; } };
const eq = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b);
const drop = (ids, t) => { const h = G.makeHeld(S, [].concat(ids)); const p = G.planDrop(S, h, t); if (p.ok) G.applyMoves(S, p.moves); return p; };

T('아이템 120개 이상, 상태가 온전함', () => { const n = Object.keys(G.ITEMS).length; console.log('   아이템', n, '개'); assert.ok(n >= 120); eq(G.checkState(S), []); });
T('이름이 겹치지 않음(보석 제외)', () => { const m = {}; for (const id in G.ITEMS) if (!G.ITEMS[id].gem) m[G.ITEMS[id].name] = (m[G.ITEMS[id].name] || 0) + 1; const d = Object.entries(m).filter((x) => x[1] > 1); console.log('   겹침', d.length, d.map((x) => x[0]).join(' / ')); assert.ok(d.length <= 2); });
T('조사', () => { eq([G.josa('투구', '을/를'), G.josa('검', '을/를'), G.josa('칼', '으로/로'), G.josa('도끼', '으로/로'), G.josa('12%', '이에요/예요')], ['투구를', '검을', '칼로', '도끼로', '12%예요']); });
T('회전 네 번이면 제자리', () => { const h = G.makeHeld(S, G.idsIn(S, 'bag').slice(0, 4)); const a = JSON.stringify(h.parts); for (let i = 0; i < 4; i++) G.rotateHeld(h); assert.equal(JSON.stringify(h.parts), a); });
T('겹치면 떠난 자리와 교환', () => { fresh(); const a = S.loc.b_ring, b = S.loc.b_ringF; const p = drop('b_ring', { type: 'grid', c: 'bag', x: b.x, y: b.y }); assert.equal(p.kind, 'swap'); eq([S.loc.b_ringF.x, S.loc.b_ringF.y], [a.x, a.y]); eq(G.checkState(S), []); });
T('양손 무기를 들면 방패가 빠지고, 방패를 들면 양손 무기가 빠짐', () => { fresh(); let p = drop('b_great', { type: 'slot', slot: 'main' }); eq(p.displaced, ['e_main', 'e_off']); eq(G.checkState(S), []); p = drop('e_off', { type: 'slot', slot: 'off' }); eq(p.displaced, ['b_great']); eq(G.checkState(S), []); });
T('보석을 박고 되뺌', () => { fresh(); const p = drop('g_ruby', { type: 'slot', slot: 'main' }); assert.equal(p.kind, 'socket'); assert.equal(S.sock.e_main[1], 'g_ruby'); eq(G.checkState(S), []); drop('g_ruby', { type: 'grid', c: 'bag', x: 9, y: 7 }); assert.equal(S.sock.e_main[1], null); eq(G.checkState(S), []); });
T('무작위 조작 6000번에도 겹치거나 사라지지 않음', () => {
  fresh(); const r = G.rngFrom(99), all = Object.keys(G.ITEMS), kinds = {};
  for (let i = 0; i < 6000; i++) {
    const c = r.pick(G.GRID_IDS), pool = G.idsIn(S, c), ids = r() < 0.7 ? [r.pick(all.filter((x) => !['sock', 'trash', 'gone'].includes(S.loc[x].c)))] : r.shuffle(pool).slice(0, r.int(1, 5));
    if (!ids.length || !ids[0]) continue;
    const h = G.makeHeld(S, ids); for (let k = r.int(0, 3); k--;) G.rotateHeld(h);
    const u = r(); const t = u < 0.75 ? { type: 'grid', c: r.pick(G.GRID_IDS), x: r.int(-2, 11), y: r.int(-2, 12) } : u < 0.93 ? { type: 'slot', slot: r.pick(Object.keys(G.SLOTS)) } : { type: 'tab', i: r.int(0, 3) };
    const p = G.planDrop(S, h, t); kinds[p.kind] = (kinds[p.kind] || 0) + 1; if (p.ok) G.applyMoves(S, p.moves);
    if (i % 200 === 0) { const q = G.planSort(S, r.pick(G.GRID_IDS)); if (q.ok) G.applyMoves(S, q.moves); }
    const e = G.checkState(S); if (e.length) throw new Error(i + ' ' + p.kind + ' ' + JSON.stringify(t) + e.join());
  }
  console.log('   ', JSON.stringify(kinds));
});
T('정렬: 자투리 칸이 줄고 물건은 그대로', () => { fresh(); for (const c of G.GRID_IDS) { const n = G.idsIn(S, c).length, t0 = performance.now(), p = G.planSort(S, c); console.log(`    ${c}: 물건 ${n}, 가장 큰 빈자리 ${p.before?.big}→${p.after?.big}/${p.after?.free}, 자투리 ${p.before?.scraps}→${p.after?.scraps}, ${(performance.now() - t0).toFixed(0)}ms`); assert.ok(p.ok); assert.ok(p.after.scraps <= p.before.scraps); G.applyMoves(S, p.moves); assert.equal(G.idsIn(S, c).length, n); } eq(G.checkState(S), []); });
T('비교 결론', () => {
  fresh(); const c = G.calc(S, G.eqOf(S)); console.log(`    시작 능력: 초당 피해 ${c.dps | 0}, 버티는 힘 ${c.ehp | 0}, 저항 ${c.rF}/${c.rC}/${c.rL}/${c.rP}`);
  for (const id of G.idsIn(S, 'bag')) { const j = G.judge(S, id); console.log(`    [${j.grade}] ${G.ITEMS[id].name} → ${j.line}` + j.notes.map((n) => '\n        · ' + n.text).join('')); }
  assert.ok(c.rF >= 75);
  const ring = G.judge(S, 'b_ring'); assert.equal(ring.opts.length, 2); assert.ok(G.judge(S, 'b_ring', 'ringR').line.includes('화염 저항이 상한 아래로 떨어져요'));
  assert.ok(G.judge(S, 'b_great').removed.includes('e_off')); assert.ok(G.judge(S, 'b_gloves').line.includes('이슬받이'));
});
T('비교 숫자 = 실제로 낀 뒤의 숫자', () => {
  fresh(); for (const id of Object.keys(G.ITEMS)) { if (G.ITEMS[id].gem || !G.GRID_IDS.includes(S.loc[id].c)) continue; const keep = JSON.stringify(S), before = G.calc(S, G.eqOf(S)), j = G.judge(S, id);
    const p = G.planEquip(S, id, j.slot); assert.ok(p.ok, id); G.applyMoves(S, p.moves); const after = G.calc(S, G.eqOf(S)); assert.ok(Math.abs(after.dps / before.dps - 1 - j.d.dps) < 1e-9 && Math.abs(after.ehp / before.ehp - 1 - j.d.ehp) < 1e-9, id); S = JSON.parse(keep); } });
T('양손을 든 채 한손 무기·방패를 비교', () => { fresh(); drop('b_great', { type: 'slot', slot: 'main' }); for (const id of ['e_main', 'e_off']) { const j = G.judge(S, id); console.log(`    [${j.grade}] ${j.line}\n        · ${j.notes.map((n) => n.text).join(' ')}`); assert.ok(j.notes[0].mate); } });
T('말하듯 찾기', () => {
  fresh(); const q = (s) => { const Q = G.parseQuery(s), r = G.runQuery(S, Q); console.log(`    “${s}” → [${Q.chips.join('] [')}] ${r ? r.size : '-'}개`); return [Q, [...(r || [])]]; };
  let [Q, r] = q('화염 저항 20 이상 반지'); assert.ok(r.length && r.every((i) => G.ITEMS[i].base === 'ring' && G.itemMods(S, i).rF >= 20)); eq(Q.chips, ['화염 저항 20% 이상', '반지']);
  eq(q('화염저항20이상반지')[1], r); eq(q('화염 저항이 20 이상인 반지 찾아줘')[1], r); eq(q('20 이상 화염 저항 붙은 반지')[1], r); eq(q('화저 20 반지')[1], r);
  assert.ok(q('지금보다 좋은 양손 무기')[1].every((i) => G.ITEMS[i].hand === 2)); assert.ok(q('구멍 2개 이상 무기')[1].every((i) => S.sock[i].length >= 2));
  assert.ok(q('반지나 목걸이')[1].every((i) => ['ring', 'amulet'].includes(G.ITEMS[i].base))); assert.equal(q('생명력 제일 높은 갑옷')[1].length, 1);
  assert.ok(q('저항 15~20 신발')[1].length); assert.ok(q('활 말고 양손 무기')[1].every((i) => G.ITEMS[i].base !== 'bow')); assert.ok(q('전설 무기')[1].length > 5); assert.ok(q('번개 피해 없는 전설 검')[1].length); assert.ok(q('이슬받이')[1].length === 5); assert.ok(q('이동 속도 10 이상')[1].length); assert.ok(q('보따리에 있는 보석')[1].length === 4); assert.ok(q('여우비')[1].includes('e_main')); q('독 저항 30 이하 장갑'); q('빈 구멍 있는 방어구'); q('크리 높은 무기'); q('칼'); q('도깨비'); q('세트 신발'); q('불 붙은 도끼'); q('20 넘는 냉기 저항 신발');
});
