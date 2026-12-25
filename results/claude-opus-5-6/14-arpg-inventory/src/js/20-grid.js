/* 격자 계산. 화면도 입력 장치도 모른다. 모든 입력이 같은 계획(plan)을 쓴다. */
const dims = (id, r = 0) => { const it = ITEMS[id]; return r % 2 ? [it.h, it.w] : [it.w, it.h]; };

function occOf(S, c, except) {
  const z = gridSize(c), g = Array.from({ length: z.rows }, () => Array(z.cols).fill(null));
  for (const id in S.loc) {
    const l = S.loc[id];
    if (l.c !== c || (except && except.has(id))) continue;
    const [w, h] = dims(id, l.r);
    fill(g, l.x, l.y, w, h, id);
  }
  return g;
}
function fill(g, x, y, w, h, v) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) g[j][i] = v; }
function isFree(g, x, y, w, h) {
  if (x < 0 || y < 0 || y + h > g.length || x + w > g[0].length) return false;
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (g[j][i]) return false;
  return true;
}
/* 바라는 자리에서 가장 가까운 빈자리. 지금 방향을 먼저, 안 되면 돌려서. */
function nearestFree(g, id, r, near) {
  let best = null;
  for (const rr of [r, r ^ 1]) {
    const [w, h] = dims(id, rr);
    if (rr !== r && w === h) continue;
    for (let y = 0; y + h <= g.length; y++) for (let x = 0; x + w <= g[0].length; x++) {
      if (!isFree(g, x, y, w, h)) continue;
      const d = near ? Math.hypot(x - near[0], y - near[1]) + (rr !== r ? 0.6 : 0) : y * 100 + x + (rr !== r ? 1000 : 0);
      if (!best || d < best.d) best = { x, y, r: rr, d };
    }
  }
  return best;
}

const eqOf = (S) => { const e = {}; for (const id in S.loc) if (S.loc[id].c === 'eq') e[S.loc[id].slot] = id; return e; };
const slotsFor = (id) => SLOT_IDS.filter((s) => SLOTS[s].kinds.includes(ITEMS[id].kind));
const idsIn = (S, c) => Object.keys(S.loc).filter((id) => S.loc[id].c === c);

/* 양손 무기를 들면 보조손이 비고, 보조손을 들면 양손 무기가 빠진다 */
function simulateEquip(eq, id, slot) {
  const next = { ...eq }, removed = [];
  for (const s in next) if (next[s] === id) delete next[s];
  if (next[slot]) removed.push(next[slot]);
  next[slot] = id;
  if (slot === 'main' && ITEMS[id].hand === 2 && next.off) { removed.push(next.off); delete next.off; }
  if (slot === 'off' && next.main && ITEMS[next.main].hand === 2) { removed.push(next.main); delete next.main; }
  return { eq: next, removed };
}

/* 여러 개를 집었을 때의 모양. 같은 통에서 집었으면 놓인 모양 그대로 든다. */
function makeHeld(S, ids, primary) {
  const from = {}; ids.forEach((id) => { from[id] = { ...S.loc[id] }; });
  const cs = new Set(ids.map((id) => from[id].c));
  let parts;
  if (ids.length === 1) {
    const r = from[ids[0]].r || 0, [w, h] = dims(ids[0], r);
    parts = [{ id: ids[0], dx: 0, dy: 0, w, h, r }];
  } else if (cs.size === 1 && !cs.has('eq')) {
    const x0 = Math.min(...ids.map((i) => from[i].x)), y0 = Math.min(...ids.map((i) => from[i].y));
    parts = ids.map((id) => { const [w, h] = dims(id, from[id].r); return { id, dx: from[id].x - x0, dy: from[id].y - y0, w, h, r: from[id].r }; });
  } else {
    const area = sum(ids.map((i) => ITEMS[i].w * ITEMS[i].h));
    const cols = Math.max(4, Math.ceil(Math.sqrt(area))), res = packItems(ids, cols, 40, 12);
    parts = res.map((p) => ({ id: p.id, dx: p.x, dy: p.y, w: p.w, h: p.h, r: p.r }));
  }
  const held = { ids, parts, primary: primary || ids[0], from };
  sizeHeld(held);
  return held;
}
function sizeHeld(h) { h.W = Math.max(...h.parts.map((p) => p.dx + p.w)); h.H = Math.max(...h.parts.map((p) => p.dy + p.h)); }
function rotateHeld(h) {
  const H = h.H;
  h.parts.forEach((p) => { const { dx, dy, w, h: ph } = p; p.dx = H - dy - ph; p.dy = dx; p.w = ph; p.h = w; p.r ^= 1; });
  sizeHeld(h);
}

/* 놓으면 무슨 일이 일어날지 미리 계산한다. 미리보기와 실제 실행이 같은 결과를 쓴다. */
function planDrop(S, held, t) {
  const bad = (reason) => ({ ok: false, kind: 'bad', reason, moves: [], target: t });
  if (!t) return bad('놓을 자리를 가리켜 주세요');
  const ex = new Set(held.ids), one = held.ids.length === 1 ? held.ids[0] : null;

  if (t.type === 'basket') return { ok: true, kind: 'discard', moves: held.ids.map((id) => ({ id, to: { c: 'trash' } })), displaced: [], target: t };
  if (t.type === 'slot') {
    if (!one) return bad('입는 건 한 번에 하나씩이에요');
    const it = ITEMS[one];
    if (it.kind === 'gem') {
      const host = eqOf(S)[t.slot];
      return host ? socketPlan(S, one, host, t) || bad('빈 구멍이 없어요') : bad('보석은 장비 구멍에 박아요');
    }
    if (!SLOTS[t.slot].kinds.includes(it.kind)) return bad(`${josa(it.kind === 'weapon' ? '무기' : BASES[it.base].type, '은/는')} ${SLOTS[slotsFor(one)[0]].name} 자리에 맞아요`);
    if (S.loc[one].c === 'eq' && S.loc[one].slot === t.slot) return { ok: true, kind: 'back', moves: [], displaced: [], target: t };
    return planEquip(S, one, t.slot, t);
  }
  if (t.type === 'tab') {
    const p = planSend(S, held.ids, 's' + t.i);
    return p.ok ? { ...p, target: t } : bad(`${STASH_TABS[t.i].name}에 자리가 없어요`);
  }

  /* 격자 */
  const c = t.c, z = gridSize(c);
  if (held.W > z.cols || held.H > z.rows) return bad('묶음이 너무 커요');
  const X = clamp(t.x, 0, z.cols - held.W), Y = clamp(t.y, 0, z.rows - held.H);
  const g = occOf(S, c, ex);
  const spots = held.parts.map((p) => ({ id: p.id, to: { c, x: X + p.dx, y: Y + p.dy, r: p.r }, w: p.w, h: p.h }));
  const hit = [];
  for (const s of spots) for (let j = s.to.y; j < s.to.y + s.h; j++) for (let i = s.to.x; i < s.to.x + s.w; i++) { const o = g[j][i]; if (o && !hit.includes(o)) hit.push(o); }
  const base = { target: t, at: { c, x: X, y: Y }, moves: spots.map(({ id, to }) => ({ id, to })) };
  if (!hit.length) {
    const same = spots.every((s) => { const l = S.loc[s.id]; return l.c === c && l.x === s.to.x && l.y === s.to.y && l.r === s.to.r; });
    return { ...base, ok: true, kind: same ? 'back' : 'place', displaced: [] };
  }
  if (one && ITEMS[one].kind === 'gem' && hit.length === 1) { const p = socketPlan(S, one, hit[0], t); if (p) return p; }

  /* 묶음이 다른 물건과 겹치면, 남을 밀어내기 전에 가까운 빈틈부터 찾는다 */
  if (!one) {
    const g3 = occOf(S, c, ex), mv = [];
    for (const s of spots.slice().sort((a, b) => b.w * b.h - a.w * a.h)) {
      const p = nearestFree(g3, s.id, s.to.r, [s.to.x, s.to.y]);
      if (!p) break;
      const [w, h] = dims(s.id, p.r); fill(g3, p.x, p.y, w, h, s.id);
      mv.push({ id: s.id, to: { c, x: p.x, y: p.y, r: p.r } });
    }
    if (mv.length === spots.length) return { ...base, ok: true, kind: 'scatter', displaced: [], moves: mv };
  }
  /* 겹친 것은 내가 떠난 자리로 보낸다 */
  const g2 = g.map((r) => r.map((v) => hit.includes(v) ? null : v));
  spots.forEach((s) => fill(g2, s.to.x, s.to.y, s.w, s.h, s.id));
  const o0 = held.from[held.primary], out = [];
  const originGrid = o0.c === c ? g2 : GRID_IDS.includes(o0.c) ? occOf(S, o0.c, ex) : null;
  let fine = true;
  const area = (id) => ITEMS[id].w * ITEMS[id].h;
  const list = hit.slice().sort((a, b) => area(b) - area(a));
  const ox = Math.min(...held.ids.map((i) => held.from[i].x ?? 0)), oy = Math.min(...held.ids.map((i) => held.from[i].y ?? 0));
  for (const id of list) {
    const r = S.loc[id].r;
    if (o0.c === 'eq' && list.length === 1 && SLOTS[o0.slot].kinds.includes(ITEMS[id].kind)) {
      const eq = eqOf(S); delete eq[o0.slot];
      if (!simulateEquip(eq, id, o0.slot).removed.length) { out.push({ id, to: { c: 'eq', slot: o0.slot } }); continue; }
    }
    let p = originGrid && nearestFree(originGrid, id, r, [ox, oy]), into = o0.c, gg = originGrid;
    if (!p && g2 !== originGrid) { p = nearestFree(g2, id, r, [X, Y]); into = c; gg = g2; }
    if (!p) { fine = false; break; }
    const [w, h] = dims(id, p.r); fill(gg, p.x, p.y, w, h, id);
    out.push({ id, to: { c: into, x: p.x, y: p.y, r: p.r } });
  }
  if (fine) return { ...base, ok: true, kind: 'swap', displaced: hit, moves: base.moves.concat(out) };

  return bad(one ? '바꿔 줄 자리가 없어요' : '다 들어갈 자리가 없어요');
}
function socketPlan(S, gem, host, target) {
  const s = S.sock[host]; if (!s) return null;
  const i = s.indexOf(null); if (i < 0) return null;
  return { ok: true, kind: 'socket', host, moves: [{ id: gem, to: { c: 'sock', host, i } }], displaced: [], target };
}
function planEquip(S, id, slot, target) {
  const { removed } = simulateEquip(eqOf(S), id, slot);
  const l = S.loc[id], ex = new Set([id]), moves = [{ id, to: { c: 'eq', slot } }], grids = {};
  const gridFor = (c) => grids[c] || (grids[c] = occOf(S, c, ex));
  for (const r of removed) {
    if (l.c === 'eq' && SLOTS[l.slot].kinds.includes(ITEMS[r].kind)) { moves.push({ id: r, to: { c: 'eq', slot: l.slot } }); continue; }
    const homes = [...new Set([GRID_IDS.includes(l.c) ? l.c : 'bag', 'bag', 's' + S.tab, ...GRID_IDS])];
    let done = false;
    for (const c of homes) {
      const p = nearestFree(gridFor(c), r, 0, c === l.c ? [l.x, l.y] : null);
      if (!p) continue;
      const [w, h] = dims(r, p.r); fill(gridFor(c), p.x, p.y, w, h, r);
      moves.push({ id: r, to: { c, x: p.x, y: p.y, r: p.r } }); done = true; break;
    }
    if (!done) return { ok: false, kind: 'bad', reason: '벗은 물건을 둘 자리가 없어요', moves: [], target };
  }
  return { ok: true, kind: 'equip', slot, displaced: removed, moves, target };
}
function planSend(S, ids, c) {
  const g = occOf(S, c, new Set(ids)), moves = [];
  for (const id of ids.slice().sort((a, b) => ITEMS[b].w * ITEMS[b].h - ITEMS[a].w * ITEMS[a].h)) {
    const p = nearestFree(g, id, 0, null);
    if (!p) return { ok: false, kind: 'bad', reason: `${gridName(c)}에 자리가 없어요`, moves: [] };
    const [w, h] = dims(id, p.r); fill(g, p.x, p.y, w, h, id);
    moves.push({ id, to: { c, x: p.x, y: p.y, r: p.r } });
  }
  return { ok: true, kind: 'send', moves, displaced: [], into: c };
}
function planTurn(S, id) {
  const l = S.loc[id]; if (!GRID_IDS.includes(l.c)) return { ok: false, reason: '입은 채로는 돌릴 수 없어요', moves: [] };
  if (ITEMS[id].w === ITEMS[id].h) return { ok: false, reason: '돌려도 모양이 같아요', moves: [] };
  const [w, h] = dims(id, l.r ^ 1), g = occOf(S, l.c, new Set([id]));
  let best = null;
  for (let y = l.y - 3; y <= l.y + 3; y++) for (let x = l.x - 3; x <= l.x + 3; x++) if (isFree(g, x, y, w, h)) {
    const d = Math.hypot(x - l.x, y - l.y); if (!best || d < best.d) best = { x, y, d };
  }
  return best ? { ok: true, kind: 'turn', moves: [{ id, to: { c: l.c, x: best.x, y: best.y, r: l.r ^ 1 } }], displaced: [] } : { ok: false, reason: '돌릴 틈이 없어요', moves: [] };
}

/* 빈칸 상태: 가장 큰 네모 빈자리와, 거기 끼지 못한 자투리 칸 수 */
function freeStats(g) {
  const R = g.length, C = g[0].length, h = Array(C).fill(0); let free = 0, big = 0;
  for (let y = 0; y < R; y++) {
    for (let x = 0; x < C; x++) { if (g[y][x]) h[x] = 0; else { h[x]++; free++; } }
    for (let x = 0; x < C; x++) { let m = Infinity; for (let k = x; k >= 0 && h[k]; k--) { m = Math.min(m, h[k]); big = Math.max(big, m * (x - k + 1)); } }
  }
  return { free, big, scraps: free - big };
}
/* 여러 번 다르게 담아 보고 가장 큰 빈자리가 남는 배치를 고른다 */
function packItems(ids, cols, rows, tries = 160, seed = 7) {
  const rng = rngFrom(seed), typeRank = Object.keys(BASES);
  const info = ids.map((id) => { const it = ITEMS[id]; return { id, w: it.w, h: it.h, a: it.w * it.h, t: typeRank.indexOf(it.base), rk: RARITY[it.rarity].rank }; });
  const keys = [
    (o) => o.h * 100 + o.w * 10, (o) => o.a * 10 + o.h, (o) => Math.max(o.w, o.h) * 100 + o.a, (o) => o.w * 100 + o.h * 10,
  ];
  let best = null;
  for (let n = 0; n < tries; n++) {
    const key = keys[n % keys.length], noise = n < 8 ? 0 : n % 3 === 0 ? 60 : 14, flip = n % 2;
    const order = info.map((o) => [o, key(o) + (rng() - 0.5) * noise]).sort((a, b) => b[1] - a[1] || a[0].t - b[0].t || b[0].rk - a[0].rk).map((o) => o[0]);
    const g = Array.from({ length: rows }, () => Array(cols).fill(null)), out = []; let ok = true, bottom = 0, turned = 0;
    for (const o of order) {
      let c = null;
      for (const r of o.w === o.h ? [0] : [0, 1]) {
        const w = r ? o.h : o.w, h = r ? o.w : o.h;
        for (let y = 0; y + h <= rows; y++) {
          if (c && Math.max(bottom, y + h) * 30 + y * 6 - 40 > c.s) break;
          for (let x = 0; x + w <= cols; x++) {
            if (g[y][x] || !isFree(g, x, y, w, h)) continue;
            let touch = 0;
            for (let i = x; i < x + w; i++) { if (y === 0 || g[y - 1][i]) touch++; if (y + h < rows && g[y + h][i]) touch++; }
            for (let j = y; j < y + h; j++) { if (x === 0 || g[j][x - 1]) touch++; if (x + w === cols || g[j][x + w]) touch++; }
            const s = Math.max(bottom, y + h) * 30 + y * 6 - (touch / (w + h)) * 20 + x * 0.05 + (r ? (flip ? 2 : 9) : 0);
            if (!c || s < c.s) c = { x, y, w, h, r, s };
          }
        }
      }
      if (!c) { ok = false; break; }
      fill(g, c.x, c.y, c.w, c.h, o.id); bottom = Math.max(bottom, c.y + c.h); turned += c.r;
      out.push({ id: o.id, x: c.x, y: c.y, w: c.w, h: c.h, r: c.r });
    }
    if (!ok) continue;
    const f = freeStats(g), score = f.scraps * 100 + turned;
    if (!best || score < best.score) best = { score, out };
    if (f.scraps === 0 && n > 24) break;
  }
  return best && best.out;
}
function planSort(S, c) {
  const ids = idsIn(S, c), z = gridSize(c), before = freeStats(occOf(S, c));
  const out = packItems(ids, z.cols, z.rows);
  if (!out) return { ok: false, reason: '더 줄일 틈이 없어요', moves: [] };
  const g = Array.from({ length: z.rows }, () => Array(z.cols).fill(null)); out.forEach((p) => fill(g, p.x, p.y, p.w, p.h, p.id));
  const after = freeStats(g);
  if (after.big < before.big) return { ok: false, reason: '지금이 가장 가지런해요', moves: [] };
  const moves = out.filter((p) => { const l = S.loc[p.id]; return l.x !== p.x || l.y !== p.y || l.r !== p.r; }).map((p) => ({ id: p.id, to: { c, x: p.x, y: p.y, r: p.r } }));
  if (!moves.length) return { ok: false, reason: '이미 가지런해요', moves: [] };
  return { ok: true, kind: 'sort', c, moves, before, after, displaced: [] };
}

/* 계획을 상태에 적용한다 */
function applyMoves(S, moves) {
  for (const { id, to } of moves) {
    const old = S.loc[id];
    if (old && old.c === 'sock') { const s = S.sock[old.host]; const i = s.indexOf(id); if (i >= 0) s[i] = null; }
  }
  for (const { id, to } of moves) {
    if (to.c === 'sock') { S.sock[to.host][to.i] = id; S.loc[id] = { c: 'sock', host: to.host }; }
    else S.loc[id] = { ...to };
  }
}
/* 테스트와 자기 점검용: 겹침, 범위 이탈, 잃어버린 물건이 없는지 */
function checkState(S) {
  const err = [];
  for (const id in ITEMS) if (!S.loc[id]) err.push('사라짐 ' + id);
  for (const c of GRID_IDS) {
    const z = gridSize(c), g = Array.from({ length: z.rows }, () => Array(z.cols).fill(null));
    for (const id of idsIn(S, c)) { const l = S.loc[id], [w, h] = dims(id, l.r); if (!isFree(g, l.x, l.y, w, h)) err.push(`겹침 ${c} ${id}`); else fill(g, l.x, l.y, w, h, id); }
  }
  const seen = {};
  for (const id of idsIn(S, 'eq')) { const s = S.loc[id].slot; if (seen[s]) err.push('칸 중복 ' + s); seen[s] = id; if (!SLOTS[s].kinds.includes(ITEMS[id].kind)) err.push('잘못 입음 ' + id); }
  if (seen.main && ITEMS[seen.main].hand === 2 && seen.off) err.push('양손 무기와 보조손을 같이 듦');
  for (const h in S.sock) S.sock[h].forEach((g) => { if (g && (S.loc[g].c !== 'sock' || S.loc[g].host !== h)) err.push('소켓 어긋남 ' + h); });
  return err;
}
