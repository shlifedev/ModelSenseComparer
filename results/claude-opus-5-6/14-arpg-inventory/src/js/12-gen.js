/* 아이템 생성. 같은 시드면 언제나 같은 물건이 나온다. */
const ITEMS = {}; // id → 변하지 않는 정보. 위치·소켓은 S에 있다.

function genItem(rng, baseKey, rarity, over = {}) {
  const b = BASES[baseKey];
  const it = { id: over.id, base: baseKey, kind: b.kind, hand: b.hand || 0, w: b.w, h: b.h, rarity, variant: rng.int(0, b.names.length - 1), seed: rng.int(1, 1e9), imp: {}, aff: {}, sockets: 0 };
  const q = { cotton: 0.15, ramie: 0.45, silk: 0.65, brocade: 0.95, suit: 0.7 }[rarity];
  const near = (a, z) => Math.round(lerp(a, z, clamp(q + (rng() - 0.5) * 0.5, 0, 1)));
  if (b.dmg) {
    const m = 0.86 + q * 0.26 + (rng() - 0.5) * 0.12;
    it.dmg = [Math.round(b.dmg[0] * m), Math.round(b.dmg[1] * m)];
    it.aps = b.aps;
  }
  for (const k in b.imp || {}) it.imp[k] = near(...b.imp[k]);
  if (over.aff) it.aff = { ...over.aff };
  else {
    const n = { cotton: 0, ramie: rng.int(1, 2), silk: rng.int(3, 4), brocade: 4, suit: 3 }[rarity];
    let pool = AFFIXES.filter((a) => a.where.includes(b.kind));
    for (let i = 0; i < n && pool.length; i++) {
      const a = rng.weighted(pool.map((p) => [p, p.wt]));
      pool = pool.filter((p) => p !== a);
      it.aff[a.k] = near(a.roll[0], a.roll[1]);
    }
  }
  for (const k in it.aff) if (!it.aff[k]) delete it.aff[k];
  const canSock = ['weapon', 'off', 'head', 'chest', 'legs', 'hands'].includes(b.kind);
  it.sockets = over.sockets != null ? over.sockets : canSock ? Math.min(rng.weighted([[0, 5], [1, 4], [2, 2.4], [3, 0.8]]), b.w * b.h >= 6 ? 3 : 2) : 0;
  const bn = b.names[it.variant];
  if (over.name) it.name = over.name;
  else if (rarity === 'cotton') it.name = `${rng.pick(PLAIN)} ${bn}`;
  else if (rarity === 'ramie') {
    const top = AFFIXES.find((a) => a.k === Object.keys(it.aff)[0]);
    it.name = `${top.adj} ${bn}`;
  } else it.name = `${rng.pick(POEMS)} ${bn}`;
  if (over.set) it.set = over.set;
  if (over.note) it.note = over.note;
  return it;
}
function genGem(rng, key, grade) {
  const g = GEMS[key], t = GEM_GRADES[grade][1];
  return {
    id: '', base: 'gem', kind: 'gem', w: 1, h: 1, hand: 0, rarity: ['cotton', 'ramie', 'silk'][grade], gem: key, grade, seed: rng.int(1, 1e9), variant: 0, imp: {}, aff: {}, sockets: 0,
    name: `${GEM_GRADES[grade][0]} ${g.name} 단추`,
    inWeapon: { [g.weapon[0]]: Math.round(lerp(g.weapon[1], g.weapon[2], t)) },
    inArmor: { [g.armor[0]]: Math.round(lerp(g.armor[1], g.armor[2], t)) },
  };
}

/* 처음 상태. 비교하기 까다로운 경우를 일부러 심어 둔다. */
function buildWorld(seed = 20261) {
  for (const k in ITEMS) delete ITEMS[k];
  const rng = rngFrom(seed);
  const loc = {}, sock = {};
  let n = 0;
  const used = new Set();
  const add = (it, id) => {
    let guard = 0;
    while (used.has(it.name) && guard++ < 40) {
      const bn = BASES[it.base].names[it.variant];
      if (it.rarity === 'silk') it.name = `${rng.pick(POEMS)} ${bn}`;
      else if (it.rarity === 'cotton') it.name = `${rng.pick(PLAIN)} ${bn}`;
      else if (it.rarity === 'ramie') { it.variant = (it.variant + 1) % BASES[it.base].names.length; it.name = it.name.replace(bn, BASES[it.base].names[it.variant]); if (guard > 4) it.name = `${rng.pick(POEMS)} ${BASES[it.base].names[it.variant]}`; }
      else break;
    }
    used.add(it.name);
    it.id = id || 'i' + (++n);
    ITEMS[it.id] = it;
    if (it.sockets) sock[it.id] = Array(it.sockets).fill(null);
    return it.id;
  };
  const mk = (id, base, rarity, over) => add(genItem(rng, base, rarity, over), id);
  const setPiece = (set, base, id) => {
    const [name, aff] = SETS[set].pieces[base];
    return mk(id || `set_${set}_${base}`, base, 'suit', { name, aff, set });
  };

  /* 입고 시작하는 것 */
  const eq = {
    main: mk('e_main', 'sword', 'silk', { name: '여우비 환도', aff: { fireD: 14, dmgInc: 12, ias: 6 }, sockets: 2 }),
    off: mk('e_off', 'shield', 'silk', { name: '빈 나루 방패', aff: { rF: 16, life: 60, armor: 40 }, sockets: 1 }),
    head: setPiece('dew', 'helm'), chest: setPiece('dew', 'chest'), hands: setPiece('dew', 'gloves'),
    shoulder: mk('e_shoulder', 'shoulder', 'ramie', { name: '잿물 먹인 어깨받이', aff: { rF: 14, life: 40 } }),
    legs: mk('e_legs', 'pants', 'silk', { name: '산그늘 누비바지', aff: { rP: 18, rL: 12, life: 55 }, sockets: 1 }),
    feet: mk('e_feet', 'boots', 'ramie', { name: '바람 든 가죽신', aff: { ms: 7, rP: 11 } }),
    belt: mk('e_belt', 'belt', 'ramie', { name: '속 든든한 허리띠', aff: { life: 60, rL: 10 } }),
    neck: mk('e_neck', 'amulet', 'silk', { name: '우물가 노리개', aff: { crit: 4, rL: 12, life: 45 } }),
    ringL: mk('e_ringL', 'ring', 'silk', { name: '은하수 가락지', aff: { dmgInc: 14, crit: 4, rC: 12 } }),
    ringR: mk('e_ringR', 'ring', 'ramie', { name: '잿물 먹인 반지', aff: { rF: 16, life: 35 } }),
  };
  for (const s in eq) loc[eq[s]] = { c: 'eq', slot: s };

  /* 보따리: 판단할 거리가 있는 물건들 */
  const bag = [
    mk('b_ring', 'ring', 'silk', { name: '마른번개 반지', aff: { dmgInc: 18, critD: 26, ltnD: 14 } }),
    mk('b_great', 'greatsword', 'silk', { name: '해넘이 참마도', aff: { dmgInc: 18, critD: 24, fireD: 18 }, sockets: 2 }),
    setPiece('dew', 'boots'),
    mk('b_gloves', 'gloves', 'silk', { name: '늑대 물린 장갑', aff: { dmgInc: 9, critD: 18, life: 60 }, sockets: 1 }),
    mk('b_sword', 'sword', 'ramie', { name: '벼린 직도', aff: { dmgInc: 22 }, sockets: 1 }),
    mk('b_shield', 'shield', 'suit', { name: SETS.ember.pieces.shield[0], aff: SETS.ember.pieces.shield[1], set: 'ember', sockets: 1 }),
    mk('b_ringF', 'ring', 'silk', { name: '도깨비불 옥지환', aff: { rF: 27, fireD: 12, life: 50 } }),
    mk('b_axe', 'axe', 'cotton'), mk('b_bow', 'bow', 'ramie'), mk('b_belt', 'belt', 'silk'),
    mk('b_dagger', 'dagger', 'silk'), mk('b_fan', 'fan', 'ramie'), mk('b_helm', 'helm', 'cotton'), mk('b_amulet', 'amulet', 'ramie'),
    add(genGem(rng, 'ruby', 2), 'g_ruby'), add(genGem(rng, 'pearl', 1), 'g_pearl'), add(genGem(rng, 'jade', 1), 'g_jade'), add(genGem(rng, 'topaz', 0), 'g_topaz'),
  ];

  /* 창고 */
  const stash = [];
  UNIQUES.forEach((u, i) => stash.push(mk('u' + i, u.base, 'brocade', { name: u.name, note: u.note, aff: u.aff, sockets: u.sock })));
  for (const s in SETS) for (const p in SETS[s].pieces) if (!ITEMS[`set_${s}_${p}`] && !(s === 'ember' && p === 'shield')) stash.push(setPiece(s, p));
  const plan = { sword: 4, dagger: 4, axe: 3, mace: 4, greatsword: 1, greataxe: 1, spear: 3, staff: 3, bow: 1, shears: 1, shield: 1, fan: 2, helm: 3, shoulder: 3, chest: 1, gloves: 2, belt: 4, pants: 2, boots: 2, ring: 8, amulet: 6 };
  stash.push(mk(null, 'ring', 'ramie', { name: '잿물 먹인 가락지', aff: { rF: 24 } }), mk(null, 'ring', 'silk', { name: '첫닭 옥지환', aff: { rF: 31, crit: 5, mf: 12 } }));
  for (const b in plan) for (let i = 0; i < plan[b]; i++) stash.push(mk(null, b, rng.weighted([['cotton', 2], ['ramie', 4], ['silk', 4]])));
  for (const g in GEMS) for (let k = 0; k < 2; k++) stash.push(add(genGem(rng, g, rng.int(0, 2))));

  /* 일부러 흩뜨려 넣는다: 정렬할 맛이 나게 */
  const occ = {}; GRID_IDS.forEach((c) => { const z = gridSize(c); occ[c] = Array.from({ length: z.rows }, () => Array(z.cols).fill(null)); });
  const fits = (c, x, y, w, h) => { const z = gridSize(c); if (x < 0 || y < 0 || x + w > z.cols || y + h > z.rows) return false; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (occ[c][j][i]) return false; return true; };
  const put = (id, c, scatter) => {
    const it = ITEMS[id], z = gridSize(c), cells = [];
    for (let y = 0; y < z.rows; y++) for (let x = 0; x < z.cols; x++) if (fits(c, x, y, it.w, it.h)) cells.push([x, y]);
    if (!cells.length) return false;
    const [x, y] = scatter ? cells[Math.min(cells.length - 1, Math.floor(rng() * rng() * cells.length))] : cells[0];
    for (let j = y; j < y + it.h; j++) for (let i = x; i < x + it.w; i++) occ[c][j][i] = id;
    loc[id] = { c, x, y, r: 0 };
    return true;
  };
  const big = (a, b) => ITEMS[b].w * ITEMS[b].h - ITEMS[a].w * ITEMS[a].h;
  rng.shuffle(bag).sort(big).forEach((id) => put(id, 'bag', true) || put(id, 's3', false));
  const load = { s0: 0, s1: 0, s2: 0, s3: 0 };
  stash.sort(big);
  for (const id of stash) {
    const it = ITEMS[id], home = STASH_TABS.find((t) => t.kinds.includes(it.kind)) || STASH_TABS[3];
    const area = it.w * it.h;
    const order = [home.id, ...['s3', 's2', 's1', 's0'].filter((c) => c !== home.id)];
    const c = order.find((o) => load[o] + area <= (o === 's3' ? 112 : 100) && put(id, o, area <= 2)) || order.find((o) => put(id, o, false));
    if (!c) throw new Error('창고가 모자라요: ' + id);
    load[c] += area;
  }
  /* 입은 것에 보석 하나는 미리 박아 둔다 */
  const g = add(genGem(rng, 'amethyst', 1), 'g_worn');
  sock.e_main[0] = g; loc[g] = { c: 'sock', host: 'e_main' };
  return { loc, sock, thread: 24, tab: 0 };
}
