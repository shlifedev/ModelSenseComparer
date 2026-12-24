// Simulation coordinates, damage, timers and resource counts are integers.
// The only source of entropy is the seed supplied at match creation.
'use strict';
const RTS = (() => {
  const W = 128,
    H = 80,
    N = W * H,
    T = 20,
    STEP = 4,
    MAX = 1000;
  const X = (p) => p % W,
    Y = (p) => p >> 7,
    pos = (x, y) => y * W + x,
    abs = Math.abs,
    min = Math.min,
    max = Math.max;
  const dist = (a, b) => max(abs(X(a) - X(b)), abs(Y(a) - Y(b)));
  const sq = (a, b) => {
    const x = X(a) - X(b),
      y = Y(a) - Y(b);
    return x * x + y * y;
  };
  const D = [1, W, -1, -W, W + 1, W - 1, -W - 1, 1 - W];
  const U = [
    // name, cost, hp, sight, range, power, cooldown, armor class, damage per class (%), build ticks
    ['채굴기', 50, 0, 72, 9, 2, 5, 22, 0, [100, 65, 80, 60], 80],
    ['돌격병', 60, 0, 94, 10, 5, 11, 13, 0, [100, 40, 190, 55], 88],
    ['화염병', 60, 20, 136, 9, 3, 18, 15, 1, [210, 75, 60, 65], 104],
    ['정찰차', 80, 0, 108, 15, 4, 10, 10, 0, [100, 60, 165, 55], 90],
    ['공성 전차', 140, 50, 248, 11, 7, 37, 32, 1, [160, 90, 55, 230], 166],
    ['레일건병', 60, 20, 78, 10, 6, 17, 19, 2, [45, 255, 80, 90], 105],
    ['사령부', 350, 75, 1750, 18, 0, 0, 0, 3, [], 340],
    ['병영', 150, 0, 780, 11, 0, 0, 0, 3, [], 175],
    ['군수공장', 200, 60, 940, 12, 0, 0, 0, 3, [], 220],
    ['보급소', 90, 0, 520, 10, 0, 0, 0, 3, [], 115],
    ['방어 포탑', 110, 35, 680, 13, 8, 18, 14, 3, [120, 85, 100, 80], 134],
  ].map(([name, m, g, hp, vision, range, power, cd, armor, mult, time], k) => ({
    name,
    m,
    g,
    hp,
    vision,
    range,
    power,
    cd,
    armor,
    mult,
    time,
    r: k === 6 ? 2 : k >= 7 ? 1 : 0,
    train: k === 6 ? [0] : k === 7 ? [1, 2, 5] : k === 8 ? [3, 4] : [],
  }));
  const mirror = (p) => pos(W - 1 - X(p), Y(p)),
    home = (s) => pos(s ? 99 : 28, 40),
    side = (s, x, y) => pos(s ? 127 - x : x, y);
  const ring = [0];
  for (let d = 1; d <= 24; d++) {
    const layer = [];
    for (let i = -d; i <= d; i++) for (let j = -d; j <= d; j++) if (max(abs(i), abs(j)) === d) layer.push(i * W + j);
    layer.sort((a, b) => sq(5000 + a, 5000) - sq(5000 + b, 5000));
    ring.push(...layer);
  }
  const size = (d) => (2 * d + 1) * (2 * d + 1);
  const inMap = (p) => p >= 0 && p < N;
  function landscape(flat, arena) {
    const land = new Uint8Array(N),
      high = new Uint8Array(N),
      ore = [];
    // 0 ground, 1 water, 2 bridge, 3 trees, 4 rock, 5 crystal, 6 fuel
    for (let i = 0; i < N; i++) {
      const x = X(i),
        y = Y(i),
        a = min(x, 127 - x);
      if (!flat) {
        const bend = abs(y - 40);
        if (a >= 60 - min(3, (bend / 10) | 0)) land[i] = y >= 37 && y <= 42 ? 2 : 1;
        if (
          (a - 46) ** 2 + (y - 18) ** 2 < 102 ||
          (a - 43) ** 2 + (y - 62) ** 2 < 107 ||
          (a - 12) ** 2 + (y - 39) ** 2 < 42
        )
          high[i] = 1;
      }
      if (a < 2 || y < 2 || y >= H - 2) land[i] = 3;
      if (arena && (a < 40 || y < 23 || y > 56)) land[i] = 7;
    }
    if (!flat) {
      for (const [x, y, rx, ry, t] of [
        [13, 31, 6, 4, 3],
        [14, 49, 5, 5, 3],
        [22, 27, 6, 4, 3],
        [35, 24, 6, 4, 3],
        [30, 54, 7, 3, 3],
        [48, 30, 5, 3, 3],
        [51, 50, 5, 4, 3],
        [54, 27, 2, 2, 4],
        [42, 49, 3, 2, 4],
        [17, 40, 2, 2, 4],
        [10, 15, 6, 7, 3],
        [24, 11, 5, 4, 4],
        [25, 69, 6, 4, 3],
        [13, 60, 4, 3, 4],
        [53, 7, 3, 4, 3],
        [54, 69, 3, 5, 3],
        [33, 66, 2, 3, 4],
        [37, 10, 2, 3, 3],
        [6, 38, 3, 7, 3],
        [43, 26, 2, 2, 4],
      ]) {
        for (let a = -rx; a <= rx; a++)
          for (let b = -ry; b <= ry; b++)
            if (a * a * ry * ry + b * b * rx * rx <= rx * rx * ry * ry) {
              let p = pos(x + a, y + b);
              land[p] = land[mirror(p)] = t;
            }
      }
      for (const [x, y, t] of [
        [21, 36, 0],
        [23, 46, 1],
        [41, 14, 0],
        [50, 17, 1],
        [38, 61, 0],
        [48, 65, 1],
        [14, 19, 1],
        [19, 58, 0],
      ]) {
        for (let s = 0; s < 2; s++) {
          let p = side(s, x, y);
          ore.push({ p, t, left: t ? 9000 : 21000 });
          for (let j = 0; j < 9; j++) land[p + ring[j]] = 5 + t;
        }
      }
    }
    // Seal isolated pockets between cliffs before using any ground as a spawn.
    const reachable = new Uint8Array(N),
      queue = [arena ? pos(64, 40) : home(0)];
    reachable[queue[0]] = 1;
    for (let i = 0; i < queue.length; i++)
      for (let j = 0; j < 4; j++) {
        const z = queue[i] + D[j];
        if (!reachable[z] && (land[z] === 0 || land[z] === 2)) {
          reachable[z] = 1;
          queue.push(z);
        }
      }
    for (let i = 0; i < N; i++) if (!reachable[i] && !land[i]) land[i] = 4;
    return { land, high, ore };
  }
  function newTeam() {
    return {
      m: 490,
      g: 160,
      cap: 0,
      n: 0,
      reserved: 0,
      kills: 0,
      visible: new Uint8Array(N),
      seen: new Uint8Array(N),
      memory: [0, 0, 0],
      phase: 0,
      goal: 0,
      next: 0,
      report: 0,
      retreats: 0,
      expanded: 0,
      scout: 0,
    };
  }
  function create(seed = 1827, mode = 'play') {
    const flat = mode === 'stress' || mode === 'duel';
    const a = {
      seed: seed >>> 0,
      mode,
      t: 0,
      rng: seed >>> 0 || 9,
      win: -1,
      ...landscape(flat, mode === 'stress'),
      teams: [newTeam(), newTeam()],
      units: [],
      byId: [null],
      occ: new Int32Array(N),
      block: new Uint8Array(N),
      fields: new Map(),
      events: [],
      lastHit: [0, 0],
      revision: 0,
    };
    for (let i = 0; i < N; i++) a.block[i] = +(a.land[i] !== 0 && a.land[i] !== 2);
    if (mode === 'bridge') {
      for (let i = 0, n = 0; n < 500; i++) {
        const p = pos(29 + (i % 24), 28 + ((i / 24) | 0));
        if (!a.block[p]) {
          add(a, 0, 1, p);
          n++;
        }
      }
    } else if (mode === 'stress') {
      for (let s = 0; s < 2; s++)
        for (let i = 0; i < 500; i++) {
          const x = i % 20,
            y = (i / 20) | 0,
            k = [1, 2, 1, 3, 5, 4, 1, 2, 4, 5][(x * 7 + y * 3) % 10];
          const u = add(a, s, k, side(s, 62 - x, 27 + y));
          u.cmd = order('attack', side(s, 85, 39));
        }
    } else if (mode !== 'duel') {
      for (let s = 0; s < 2; s++) {
        const spawn = (k, x, y) => add(a, s, k, side(s, x, y));
        spawn(6, 28, 40);
        spawn(7, 35, 34);
        spawn(8, 34, 46);
        spawn(9, 26, 33);
        spawn(10, 40, 40);
        for (let i = 0; i < 9; i++) {
          const u = spawn(
            0,
            ...[
              [24, 35],
              [25, 36],
              [26, 37],
              [23, 37],
              [24, 38],
              [25, 39],
              [24, 43],
              [25, 44],
              [26, 44],
            ][i]
          );
          u.cmd = order('mine', a.ore[i < 6 ? s : 2 + s].p);
        }
        for (let i = 0; i < 12; i++)
          spawn([1, 1, 2, 5, 1, 1, 1, 5, 1, 1, 2, 5][i], 43 + (i % 4) * 2, 38 + ((i / 4) | 0) * 2);
        spawn(4, 41, 36);
        spawn(4, 41, 44);
        spawn(3, 54, 39);
        spawn(3, 53, 41);
        a.teams[s].goal = home(1 - s);
      }
    }
    visibility(a);
    return a;
  }
  function roll(a) {
    let z = a.rng;
    z ^= z << 13;
    z ^= z >>> 17;
    z ^= z << 5;
    a.rng = z >>> 0;
    return a.rng;
  }
  function tile(a, u, set) {
    const r = U[u.k].r;
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++) {
        const p = u.p + y * W + x;
        a.occ[p] = set ? u.id : 0;
        if (r) a.block[p] = +set;
      }
    if (r) {
      a.fields.clear();
      a.revision++;
    }
  }
  function add(a, s, k, p, work = 0) {
    const b = U[k],
      f = a.teams[s],
      u = {
        id: a.byId.length,
        s,
        k,
        p,
        from: p,
        hp: work ? 40 : b.hp,
        work,
        cmd: null,
        q: [],
        cd: 0,
        target: 0,
        wait: 0,
        cargo: 0,
        slow: 0,
        rally: k === 6 ? 0 : p + (s ? -6 : 6),
        prod: [],
        remain: 0,
        flash: 0,
      };
    a.byId.push(u);
    a.units.push(u);
    tile(a, u, true);
    if (k < 6) f.n++;
    else if (!work) f.cap += k === 6 ? 55 : k === 9 ? 30 : 0;
    return u;
  }
  function remove(a, u) {
    tile(a, u, false);
    a.byId[u.id] = null;
    const f = a.teams[u.s];
    if (u.k < 6) f.n--;
    else if (!u.work) f.cap -= u.k === 6 ? 55 : u.k === 9 ? 30 : 0;
    f.reserved -= u.prod.length;
  }
  function order(type, p = 0, id = 0, k = 0) {
    return { type, p, id, k, origin: 0, leg: 0 };
  }
  function assign(u, c, queue = false) {
    if (queue && u.cmd) {
      if (u.q.length < 32) u.q.push(c);
      return;
    }
    if (!queue) u.q.length = 0;
    u.cmd = c;
    u.target = 0;
    u.wait = 0;
    if (c) c.origin = u.p;
  }
  function finish(u) {
    u.cmd = null;
    assign(u, u.q.shift() || null, true);
  }
  function visibility(a) {
    for (const f of a.teams) f.visible.fill(0);
    // Fill integer scan lines. A low observer only sees up a cliff at close range.
    for (const u of a.units) {
      const f = a.teams[u.s],
        x = X(u.p),
        y = Y(u.p),
        h = a.high[u.p],
        r = u.work ? 4 : U[u.k].vision + 4 * h;
      const v = f.visible;
      for (let j = -r; j <= r; j++) {
        if (y + j < 0 || y + j >= H) continue;
        const w = widths[r][j + r],
          l = pos(max(0, x - w), y + j),
          end = pos(min(W - 1, x + w), y + j);
        if (h) v.fill(2, l, end + 1);
        else for (let p = l; p <= end; p++) if (!a.high[p] || (abs(j) <= 3 && abs(X(p) - x) <= 3)) v[p] = 1;
      }
    }
    for (const f of a.teams) for (let i = 0; i < N; i++) if (f.visible[i]) f.seen[i] = 1;
  }
  const widths = Array.from({ length: 25 }, (_, r) =>
    Array.from({ length: 2 * r + 1 }, (_, i) => {
      let w = 0;
      while ((w + 1) ** 2 + (i - r) ** 2 <= r * r) w++;
      return w;
    })
  );
  function canBuild(a, s, k, p, builder = 0) {
    if (k < 6 || k > 10 || !inMap(p)) return false;
    const r = U[k].r;
    if (X(p) < r + 3 || X(p) >= W - 3 - r || Y(p) < r + 3 || Y(p) >= H - 3 - r) return false;
    for (let j = 0; j < size(r + 1); j++) {
      let z = p + ring[j];
      if (!a.teams[s].visible[z] || a.land[z] === 2 || (a.block[z] && a.occ[z])) return false;
      if (j < size(r) && (a.block[z] || (a.occ[z] && a.occ[z] !== builder))) return false;
    }
    return true;
  }
  function affordable(f, b) {
    return f.m >= b.m && f.g >= b.g;
  }
  function apply(a, c) {
    const { s, type, p, id, k } = c,
      f = a.teams[s];
    let ok = false;
    for (const n of c.ids) {
      const u = a.byId[n];
      if (!u || u.s !== s || u.work) continue;
      if (type === 'train') {
        const b = U[k];
        if (
          !U[u.k].train.includes(k) ||
          !affordable(f, b) ||
          u.prod.length >= 8 ||
          f.n + f.reserved >= min(f.cap, MAX)
        )
          continue;
        f.m -= b.m;
        f.g -= b.g;
        f.reserved++;
        if (!u.prod.length) u.remain = b.time;
        u.prod.push(k);
        return true;
      }
      if (type === 'cancel') {
        if (k >= 0 && k < u.prod.length) {
          const b = U[u.prod.splice(k, 1)[0]];
          f.m += b.m;
          f.g += b.g;
          f.reserved--;
          if (!k) u.remain = u.prod.length ? U[u.prod[0]].time : 0;
          return true;
        }
        continue;
      }
      if (type === 'rally' && U[u.k].train.length && inMap(p)) {
        u.rally = p;
        ok = true;
        continue;
      }
      if (u.k >= 6) continue;
      if (type === 'stop') {
        assign(u, null);
        ok = true;
        continue;
      }
      if (type === 'hold') {
        assign(u, order('hold', u.p), c.shift);
        ok = true;
        continue;
      }
      if (!inMap(p)) continue;
      if (type === 'build') {
        if (u.k || !canBuild(a, s, k, p, u.id) || !affordable(f, U[k])) continue;
        assign(u, order(type, p, 0, k), c.shift);
        return true;
      }
      if (type === 'mine' && (u.k || !a.ore.some((o) => o.p === p))) continue;
      if (type === 'focus' && (!a.byId[id] || a.byId[id].s === s || !f.visible[a.byId[id].p])) continue;
      if (['move', 'attack', 'patrol', 'focus', 'mine'].includes(type)) {
        const next = order(type, p, id || 0);
        if (c.ids.length >= 45 && (type === 'move' || type === 'patrol' || type === 'attack')) {
          next.mass = true;
          // Leave room for the whole formation beyond the exit, even on short moves.
          if (a.land[pos(63, 20)] === 1 && type === 'move') {
            let radius = 1;
            while (size(radius) < c.ids.length) radius++;
            const margin = radius + 6;
            if (X(u.p) < 60 && X(p) >= 68) next.p = pos(max(X(p), 68 + margin), Y(p));
            if (X(u.p) >= 68 && X(p) < 60) next.p = pos(min(X(p), 59 - margin), Y(p));
          }
        }
        assign(u, next, c.shift);
        ok = true;
      }
    }
    return ok;
  }
  function open(a, p) {
    return !a.block[p] && !a.occ[p];
  }
  function nearestFree(a, p, rad = 12) {
    for (let j = 0; j < size(rad); j++) {
      const z = p + ring[j];
      if (inMap(z) && dist(z, p) <= rad && open(a, z)) return z;
    }
    return -1;
  }
  function production(a, u) {
    const b = U[u.k],
      f = a.teams[u.s];
    if (u.work) {
      u.hp +=
        ((((b.hp - 40) * (b.time - u.work + 1)) / b.time) | 0) - ((((b.hp - 40) * (b.time - u.work)) / b.time) | 0);
      if (!--u.work) {
        f.cap += u.k === 6 ? 55 : u.k === 9 ? 30 : 0;
        a.events.push([3, u.p, u.p, u.s, u.k]);
      }
      return;
    }
    if (!u.prod.length || --u.remain > 0) return;
    const p = nearestFree(a, u.p);
    if (p < 0) {
      u.remain = 1;
      return;
    }
    const k = u.prod.shift(),
      v = add(a, u.s, k, p);
    f.reserved--;
    u.remain = u.prod.length ? U[u.prod[0]].time : 0;
    let r = u.rally;
    if (!k && !r) {
      let best = 999;
      for (const o of a.ore)
        if (o.left && f.visible[o.p] && dist(o.p, p) < best) {
          best = dist(o.p, p);
          r = o.p;
        }
    }
    if (r) assign(v, order(!k && a.ore.some((o) => o.p === r) ? 'mine' : 'move', r));
    a.events.push([4, p, p, u.s, k]);
  }

  // A wave is shared by all movers with the same goal. Buildings invalidate the cache.
  function field(a, goal, cache = a.fields, b = a.block) {
    let d = cache.get(goal);
    if (d) return d;
    d = new Uint16Array(N);
    d.fill(65535);
    const q = new Uint16Array(N);
    let l = 0,
      h = 0;
    for (let r = 0; r <= 24; r++) {
      for (let j = r ? size(r - 1) : 0; j < size(r); j++) {
        const z = goal + ring[j];
        if (inMap(z) && dist(z, goal) === r && !b[z] && d[z] === 65535) {
          q[h++] = z;
          d[z] = 0;
        }
      }
      if (!h) continue;
      while (l < h) {
        const p = q[l++],
          n = d[p] + 1;
        for (let j = 0; j < 8; j++) {
          const z = p + D[j];
          if (b[z] || d[z] !== 65535) continue;
          if (j >= 4 && (b[p + (X(z) - X(p))] || b[p + (Y(z) - Y(p)) * W])) continue;
          d[z] = n;
          q[h++] = z;
        }
      }
      if (b === a.block) break;
    }
    if (cache.size >= 80) cache.delete(cache.keys().next().value);
    cache.set(goal, d);
    return d;
  }
  function closestHQ(a, u) {
    let best = 999,
      p = 0;
    for (const v of a.units)
      if (v.s === u.s && v.k === 6 && !v.work && dist(v.p, u.p) < best) {
        best = dist(v.p, u.p);
        p = v.p;
      }
    return p;
  }
  function labor(a, u, c) {
    const f = a.teams[u.s];
    if (c.type === 'build') {
      if (dist(u.p, c.p) > U[c.k].r + 1) return c.p;
      const b = U[c.k];
      if (affordable(f, b) && canBuild(a, u.s, c.k, c.p, u.id)) {
        if (dist(u.p, c.p) <= b.r) {
          let z = -1;
          for (let j = size(b.r); j < size(b.r + 1); j++)
            if (open(a, c.p + ring[j])) {
              z = c.p + ring[j];
              break;
            }
          if (z < 0) return 0;
          a.occ[u.p] = 0;
          u.from = u.p = z;
          a.occ[z] = u.id;
        }
        f.m -= b.m;
        f.g -= b.g;
        add(a, u.s, c.k, c.p, b.time);
      }
      finish(u);
      return 0;
    }
    if (u.cargo) {
      const h = closestHQ(a, u);
      if (!h) return 0;
      if (dist(u.p, h) > 3) return h;
      if (u.cargo === 1) f.m += 8;
      else f.g += 5;
      u.cargo = 0;
      u.wait = 0;
      if (u.q.length) finish(u);
      return 0;
    }
    const o = a.ore.find((v) => v.p === c.p);
    if (!o || !o.left) {
      finish(u);
      return 0;
    }
    if (dist(u.p, c.p) > 2) return c.p;
    if (++u.wait >= 8) {
      u.wait = 0;
      u.cargo = 1 + o.t;
      o.left -= min(o.left, o.t ? 5 : 8);
    }
    return 0;
  }
  function enemy(a, u, rad) {
    const f = a.teams[u.s],
      p = u.p,
      lim = size(rad);
    for (let j = 1; j < lim; j++) {
      const z = p + ring[j],
        id = a.occ[z];
      if (!id) continue;
      const v = a.byId[id];
      if (v.s !== u.s && f.visible[v.p] && dist(p, v.p) <= rad + U[v.k].r) return v;
    }
    return null;
  }
  function hit(a, u, v) {
    const b = U[u.k],
      boost = a.high[u.p] && !a.high[v.p] ? 115 : 100;
    const dmg = ((b.power * b.mult[U[v.k].armor] * boost) / 10000) | 0;
    u.cd = b.cd;
    u.flash = 3;
    a.events.push([1, u.p, v.p, u.s, u.k]);
    a.lastHit[u.s] = v.p;
    v.hp -= dmg;
    if (v.hp <= 0) {
      a.events.push([2, v.p, v.p, v.s, v.k]);
      a.teams[u.s].kills++;
      remove(a, v);
      u.target = 0;
    }
  }
  function intent(a, u) {
    const c = u.cmd,
      b = U[u.k],
      f = a.teams[u.s];
    if (c && (c.type === 'build' || c.type === 'mine')) return labor(a, u, c);
    if (!c || c.type !== 'move') {
      const focus = c && c.type === 'focus',
        hold = u.k >= 6 || !u.k || (c && c.type === 'hold');
      let v = a.byId[focus ? c.id : u.target];
      if (v && (!f.visible[v.p] || (!focus && dist(u.p, v.p) > b.range + 5 + U[v.k].r))) v = null;
      if (focus && !v) {
        finish(u);
        return 0;
      }
      if (!v || (!focus && dist(u.p, v.p) > b.range + U[v.k].r)) v = enemy(a, u, b.range + (hold ? 0 : 3));
      u.target = v ? v.id : 0;
      if (v) {
        if (dist(u.p, v.p) <= b.range + U[v.k].r) {
          if (!u.cd) hit(a, u, v);
          return 0;
        }
        if (!hold) return v.p;
      }
    }
    if (!c || c.type === 'hold') return 0;
    const z = c.leg ? c.origin : c.p;
    if (z === u.p || (a.block[z] && dist(z, u.p) <= 1)) {
      if (c.type === 'patrol' && !u.q.length) c.leg ^= 1;
      else finish(u);
      return 0;
    }
    return z;
  }
  function movement(a) {
    const moves = [],
      waves = new Map();
    let obstacles;
    for (const u of a.units) {
      u.from = u.p;
      if (u.hp <= 0 || u.work || (u.k >= 6 && u.k !== 10)) continue;
      const g = intent(a, u);
      if (!g || u.k >= 6) continue;
      if ((u.k === 4 || u.k === 2) && !u.wait && (u.slow = (u.slow + 1) % 4) === 0) continue;
      // Only long routes need a global wave. A moving enemy is a local goal.
      let d;
      if (u.cmd?.mass && !u.target) {
        if (!obstacles) {
          obstacles = a.block.slice();
          for (const v of a.units) if (!v.cmd || v.cmd.type === 'hold') obstacles[v.p] = 1;
        }
        d = field(a, g, waves, obstacles);
      } else d = u.target && dist(u.p, g) <= 12 && !a.block[g] ? null : field(a, g);
      moves.push({ u, g, d, rank: d ? d[u.p] : dist(u.p, g) });
    }
    moves.sort((x, y) => x.rank - y.rank || y.u.wait - x.u.wait || x.u.id - y.u.id);
    const diagonal = new Uint8Array(N),
      before = new Int32Array(a.occ);
    for (const { u, g, d, rank } of moves) {
      if (u.hp <= 0) continue;
      const p = u.p,
        c = u.cmd;
      let best = 0,
        score = 1e9;
      const across = ((X(p) < 68 && X(g) > 71) || (X(p) > 59 && X(g) < 56)) && a.land[pos(63, 20)] === 1;
      const gy = across ? max(37, min(42, Y(p))) : Y(g);
      for (let j = 0; j < 8; j++) {
        const z = p + D[j];
        if (!open(a, z)) continue;
        const dx = X(z) - X(p),
          dy = Y(z) - Y(p);
        if (j >= 4 && (a.block[p + dx] || a.block[p + dy * W] || diagonal[min(p, z) - (dx * dy < 0 ? 1 : 0)]))
          continue;
        const v = a.byId[before[z]];
        if (v && v.p === p) continue;
        const h = d ? d[z] : dist(z, g);
        if (h === 65535 || h > rank + (u.wait >= 3 ? 1 : 0)) continue;
        const lateral = abs(Y(z) - gy),
          along = abs(X(z) - X(g));
        let cost = h * 1024 + (lateral + along) * 8 + (j >= 4 ? 3 : 0);
        if (across) cost += lateral * 16;
        if (h >= rank && u.wait < 1) continue;
        if (cost < score) {
          score = cost;
          best = z;
        }
      }
      const generic = c && ['move', 'attack', 'patrol'].includes(c.type) && !u.target;
      if (
        generic &&
        (!rank ||
          ((!c.mass || dist(p, g) <= 14) && rank <= 16 && (!best || d[best] >= rank) && u.wait >= 2 && !across))
      ) {
        if (c.type === 'patrol' && !u.q.length) {
          c.leg ^= 1;
          u.wait = 0;
        } else finish(u);
        continue;
      }
      if (best) {
        if (abs(best - p) > 1 && abs(best - p) !== W)
          diagonal[min(p, best) - ((X(best) - X(p)) * (Y(best) - Y(p)) < 0 ? 1 : 0)] = 1;
        a.occ[p] = 0;
        a.occ[best] = u.id;
        u.p = best;
        u.wait = (d ? d[best] : dist(best, g)) < rank ? 0 : min(100, u.wait + 1);
      } else u.wait = min(100, u.wait + 1);
    }
    // In the load test, replace casualties at the rear for the first minute.
    if (a.mode === 'stress' && a.t < 1200) {
      const end = a.units.length;
      for (let i = 0; i < end; i++) {
        const u = a.units[i];
        if (u.hp > 0) continue;
        const p = nearestFree(a, side(u.s, 41, Y(u.p)), 24);
        if (p >= 0) add(a, u.s, u.k, p).cmd = order('attack', side(u.s, 85, 39));
      }
    }
    a.units = a.units.filter((u) => u.hp > 0);
  }
  function think(a, s, send) {
    const f = a.teams[s],
      own = [],
      army = [],
      bases = [],
      workers = [],
      seen = [],
      counts = [0, 0, 0];
    const at = (x, y) => side(s, x, y),
      t = a.t,
      sec = (t / T) | 0;
    for (const u of a.units) {
      if (u.s === s) {
        own.push(u);
        if (!u.k) workers.push(u);
        else if (u.k < 6) army.push(u);
        else if (u.k === 6 && !u.work) bases.push(u);
      } else if (f.visible[u.p]) {
        seen.push(u);
        if (u.k && u.k < 6) counts[U[u.k].armor]++;
        if (u.k === 6 && (u.p === home(1 - s) || !f.visible[home(1 - s)])) f.goal = u.p;
      }
    }
    if (counts[0] + counts[1] + counts[2]) {
      for (let j = 0; j < 3; j++) f.memory[j] = ((f.memory[j] * 3 + counts[j] * 5) / 4) | 0;
      f.report = t;
    }
    const cmd = (type, list, p = 0, k = 0, shift = false) =>
      list.length && send({ s, type, ids: list.map((v) => v.id), p, k, shift });
    const has = (k) => own.filter((u) => u.k === k);
    const dispatch = (type, list, p) => cmd(type, list, p);
    // The two starting sites and ore locations are public map information.
    const exp = at(s ? 43 : 45, s ? 62 : 15),
      center = home(s),
      guard = at(45, 40);
    const builder = workers.find((w) => w.id === f.expanded);
    if (sec >= 32 && bases.length === 1 && bases[0].p === center && !own.some((u) => u.k === 6 && u.work)) {
      if (!builder) {
        const w = workers.find((v) => v.cmd && v.cmd.type === 'mine');
        if (w) {
          f.expanded = w.id;
          dispatch('move', [w], exp);
        }
      } else if (dist(builder.p, exp) > 3) dispatch('move', [builder], exp);
      else if (f.m >= 350 && f.g >= 75 && builder.cmd?.type !== 'build') cmd('build', [builder], exp, 6);
    }
    const saving = sec >= 27 && sec < 90 && bases.length === 1 && !own.some((u) => u.k === 6 && u.work);
    let j = 0;
    for (const w of workers) {
      if (w.id === f.expanded && bases.length === 1 && bases[0].p === center) continue;
      if (!w.cmd) {
        const h = closestHQ(a, w);
        if (!h) continue;
        const candidates = a.ore.filter((o) => f.visible[o.p] && o.left).sort((l, r) => dist(l.p, h) - dist(r.p, h));
        const o = candidates.find((o) => o.t === +(j++ % 4 === 3)) || candidates[0];
        if (o) dispatch('mine', [w], o.p);
      }
    }
    if (!saving) {
      for (const h of bases) {
        if (!h.prod.length && workers.length < 8 * bases.length + 2) cmd('train', [h], 0, 0);
      }
      const build = (k, sites) => {
        if (own.some((u) => u.cmd?.type === 'build') || !affordable(f, U[k])) return;
        for (const p of sites) {
          const w = workers.find((v) => v.cmd?.type === 'mine' && dist(v.p, center) <= 12);
          if (w && canBuild(a, s, k, p, w.id)) {
            cmd('build', [w], p, k);
            break;
          }
        }
      };
      if (f.n + f.reserved >= f.cap - 9)
        build(9, [at(31, 32), at(36, 52), at(20, 42), at(28, 47), at(34, 29), at(40, 33), at(19, 32)]);
      else if (sec > 64 && has(7).length < 2) build(7, [at(36, 40), at(30, 48)]);
      else if (sec > 95 && has(8).length < 2) build(8, [at(30, 48), at(35, 29)]);
      else if (sec > 40 && !has(10).length) build(10, [at(40, 40), at(38, 36)]);
      const [light, armor, special] = f.memory;
      for (const u of own) {
        if (u.work || u.prod.length || (u.k !== 7 && u.k !== 8)) continue;
        let k;
        if (u.k === 8) k = has(3).length < 2 || special > armor + light ? 3 : 4;
        else {
          const pick = roll(a) % 10;
          if (armor > max(light, special)) k = pick < 7 ? 5 : 1;
          else if (light > max(armor, special)) k = pick < 6 ? 2 : pick < 8 ? 5 : 1;
          else if (special > 0) k = pick < 7 ? 1 : 5;
          else k = [1, 1, 5, 2, 1, 2, 5, 1, 1, 2][pick];
        }
        if (!cmd('train', [u], 0, k) && u.k === 7) cmd('train', [u], 0, 1);
      }
    }
    const leader = a.seed & 1;
    if (sec >= 6 && sec >= f.scout && f.phase !== 2) {
      let scout = army.find((v) => v.k === 3 && !v.target);
      if (scout) {
        dispatch('move', [scout], at(86, 40));
        cmd('move', [scout], guard, 0, true);
        f.scout = sec + 35;
      }
    }
    if (f.visible[f.goal] && !a.occ[f.goal]) {
      const target = seen.find((u) => u.k === 6);
      if (target) f.goal = target.p;
      else {
        const other = at(82, s ? 15 : 62);
        f.goal = !f.visible[other] ? other : at(82, s ? 62 : 15);
      }
    }
    const threatened = seen.find((v) => bases.some((h) => dist(v.p, h.p) < 14));
    const engaged = army.filter((u) => u.target || seen.some((v) => dist(u.p, v.p) < 10));
    const strength = (list) => list.reduce((n, v) => n + (v.k === 10 ? 400 : v.k < 6 ? v.hp : 0), 0);
    const final = sec >= (a.mode === 'verify' ? 575 : 263) + (s === leader ? 0 : 38);
    if (threatened && !final) {
      if (f.phase === 2) f.retreats++;
      f.phase = 1;
      f.next = sec + 12;
      dispatch('attack', army, threatened.p);
    } else if (f.phase === 2 && engaged.length && !final && strength(engaged) * 10 < strength(seen) * 6) {
      f.phase = 1;
      f.next = sec + 23;
      f.retreats++;
      dispatch('move', army, at(39, 40));
    } else if (final || (sec >= (s === leader ? 50 : 74) && sec >= f.next && army.length >= 22)) {
      if (f.phase !== 2 || sec >= f.next || (final && sec % 5 === 0)) {
        f.phase = 2;
        f.next = sec + 24;
        dispatch(
          'attack',
          final
            ? army
            : army.slice(0, a.mode === 'verify' ? min(24, army.length >> 1) : max(12, ((army.length * 3) / 5) | 0)),
          f.goal
        );
      }
    } else if (f.phase === 2) {
      if (final)
        dispatch(
          'attack',
          army.filter((v) => !v.cmd && !v.target),
          f.goal
        );
    } else {
      dispatch(
        'move',
        army.filter((v) => !v.cmd && !v.target && dist(v.p, guard) > 9),
        guard
      );
    }
  }
  // AI clients produce ordinary orders. Recorded games never run the planners again.
  function step(a, commands = [], record = null, ai = false) {
    a.events.length = 0;
    const issue = (c) => {
      if (!apply(a, c)) return false;
      if (record) record.push({ ...c, t: a.t });
      return true;
    };
    for (const c of commands) issue(c);
    if (ai && a.t % 20 === 0) {
      if (a.mode === 'demo' || a.mode === 'verify') think(a, 0, issue);
      if (a.mode === 'demo' || a.mode === 'verify' || a.mode === 'play') think(a, 1, issue);
    }
    const n = a.units.length;
    for (let i = 0; i < n; i++) {
      const u = a.units[i];
      if (u.flash) u.flash--;
      if (u.cd) u.cd--;
      if (u.k >= 6) production(a, u);
    }
    if (a.t % STEP === 0) {
      movement(a);
      visibility(a);
      if (a.win < 0 && a.mode !== 'bridge' && a.mode !== 'duel') {
        let live = 0;
        if (a.mode === 'stress') live = +!!a.teams[0].n + 2 * !!a.teams[1].n;
        else for (const u of a.units) if (u.k === 6) live |= 1 << u.s;
        if (live !== 3) a.win = live === 1 ? 0 : 1;
      }
    }
    a.t++;
  }
  // The hash covers all authoritative gameplay state, including fog, commands and pending jobs.
  const codes = { move: 1, attack: 2, patrol: 3, hold: 4, mine: 5, build: 6, focus: 7 };
  function hash(a) {
    let h = 2166136261;
    const mix = (x) => {
      h = Math.imul(h ^ x, 16777619);
    };
    const command = (c) => {
      if (c) {
        mix(codes[c.type]);
        mix(c.p);
        mix(c.id);
        mix(c.k);
        mix(c.origin);
        mix(c.leg);
        mix(+!!c.mass);
      } else mix(0);
    };
    mix(a.seed);
    mix(a.t);
    mix(a.win);
    mix(a.byId.length);
    mix(a.lastHit[0]);
    mix(a.lastHit[1]);
    for (const f of a.teams) {
      mix(f.m);
      mix(f.g);
      mix(f.n);
      mix(f.cap);
      mix(f.kills);
      mix(f.reserved);
      for (const mask of [f.seen, f.visible]) {
        const words = new Uint32Array(mask.buffer);
        for (let i = 0; i < words.length; i++) mix(words[i]);
      }
    }
    for (const o of a.ore) mix(o.left);
    for (const u of a.units) {
      mix(u.id);
      mix(u.s);
      mix(u.k);
      mix(u.p);
      mix(u.from);
      mix(u.hp);
      mix(u.work);
      mix(u.cd);
      mix(u.flash);
      mix(u.target);
      mix(u.wait);
      mix(u.cargo);
      mix(u.slow);
      mix(u.rally);
      mix(u.remain);
      command(u.cmd);
      mix(u.q.length);
      for (const c of u.q) command(c);
      mix(u.prod.length);
      for (const k of u.prod) mix(k);
    }
    return h >>> 0;
  }
  function save(a, index) {
    const { fields, byId, events, occ, block, land, high, ...rest } = a;
    return { index, length: byId.length, data: structuredClone(rest) };
  }
  function restore(snap, base) {
    const a = {
      ...structuredClone(snap.data),
      byId: Array(snap.length).fill(null),
      fields: new Map(),
      events: [],
      occ: new Int32Array(N),
      block: new Uint8Array(N),
      land: base.land,
      high: base.high,
    };
    for (let i = 0; i < N; i++) a.block[i] = +(a.land[i] !== 0 && a.land[i] !== 2);
    for (const u of a.units) {
      a.byId[u.id] = u;
      tile(a, u, true);
    }
    return a;
  }
  function advance(a, log, i, to) {
    while (a.t < to) {
      while (i < log.length && log[i].t === a.t) apply(a, log[i++]);
      step(a);
    }
    return i;
  }
  function seek(base, log, snaps, to) {
    let i = snaps.length - 1;
    while (i > 0 && snaps[i].data.t > to) i--;
    const snap = snaps[i],
      a = restore(snap, base);
    const index = advance(a, log, snap.index, to);
    return { a, index };
  }
  return {
    create,
    add,
    step,
    hash,
    field,
    dist,
    save,
    restore,
    seek,
    advance,
    canBuild,
    apply,
    home,
    order,
    U,
    W,
    H,
    N,
    T,
    STEP,
    X,
    Y,
    pos,
    side,
    MAX,
  };
})();
if (typeof module !== 'undefined') module.exports = RTS;
