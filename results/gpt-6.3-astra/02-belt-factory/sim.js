'use strict';
// One tile is two half-tile pitches. Each transport pulse takes twelve fixed ticks.
const DX = [1, 0, -1, 0],
  DY = [0, 1, 0, -1],
  key = (x, y) => 65536 * y + x,
  TICKS = 30,
  PULSE = 12;
const ITEMS = ['', '철광석', '구리 광석', '철판', '구리판', '기어', '전자 회로', '엔진', '로켓 부품'];
const bins = () => Array(ITEMS.length).fill(0);
const REC = {
  3: { cost: { 1: 1 }, time: 30 },
  4: { cost: { 2: 1 }, time: 30 },
  5: { cost: { 3: 2 }, time: 48 },
  6: { cost: { 3: 1, 4: 2 }, time: 60 },
  7: { cost: { 5: 2, 6: 1 }, time: 114 },
  8: { cost: { 7: 2, 6: 2 }, time: 270 },
};
const TOOLS = {
  belt: ['벨트', 1, 0, '드래그로 경로를 그려요. 옆에서 연결하면 가까운 레인으로 합류해요.'],
  arm: ['집게 팔', 1, 6, '뒤에서 집어 화살표 방향으로 옮겨요. 건물과 벨트 사이에 놓으세요.'],
  miner: ['채굴기', 2, 36, '철광석이나 구리 광맥 위에 놓으세요. 출구 앞에 벨트를 놓으면 광석이 나와요.'],
  furnace: ['제련로', 2, 48, '철광석과 구리 광석을 자동으로 구분해 판재로 제련해요.'],
  assembler: ['조립기', 2, 42, '설치 후 클릭해 레시피를 고르세요. 필요한 재료만 받아요.'],
  split: ['분배기', 1, 0, '직진과 옆 출구로 번갈아 보내요. 한쪽이 막히면 반대쪽으로 보내요.'],
  tunnel: ['지하 벨트', 1, 0, '같은 방향으로 2~9칸 떨어진 두 곳에 설치하세요. 사이의 시설을 건너뛰어요.'],
  box: ['상자', 1, 0, '벨트 끝에 연결하면 보관해요. 집게 팔로 꺼내거나 시설에서 보충에 써요.'],
  gen: ['발전기', 2, 0, '전력 300 kW를 공급해요. 주변 6칸의 기계와 전봇대에 연결돼요.'],
  pole: ['전봇대', 1, 0, '12칸 안의 전력망을 이어 주변 6칸에 전력을 공급해요.'],
  lab: ['연구소', 2, 54, '전자 회로로 엔진을, 엔진으로 발사대를 연구해요.'],
  rocket: ['발사대', 3, 96, '엔진과 전자 회로로 로켓 부품 60개를 완성한 뒤 발사하세요.'],
};
const tracks = (t) => t === 'belt' || t === 'split' || t === 'tunnel';
const size = (b) => TOOLS[b.t][1],
  cx = (b) => b.x + size(b) / 2,
  cy = (b) => b.y + size(b) / 2;
const dist = (a, b) => Math.hypot(cx(a) - cx(b), cy(a) - cy(b));
const emptySpec = (t, x, y, d = 0, r = 0) => ({ t, x, y, d, r: r || (t === 'assembler' ? 5 : 0) });
function makeBuilding(s) {
  return {
    ...emptySpec(s.t, s.x, s.y, s.d, s.r),
    inv: bins(),
    p: 0,
    hand: 0,
    turn: 0,
    alt: [0, 0],
    state: 'idle',
    on: true,
    slots: [[], []],
    pair: null,
  };
}
const field = (x, y, r, i) => ({ x, y, r, i });
const sites = [
  field(-7.3, -2.1, 2.1, 1),
  field(-7, 2.35, 2, 2),
  field(11.6, 4.5, 2.1, 1),
  field(-13, -7, 2, 2),
  field(6, -9, 2.3, 2),
  field(-3, 10, 2.7, 1),
];
function hash(x, y) {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function deposits(x, y) {
  const a = x >> 4,
    b = y >> 4;
  if (a >= -1 && a <= 0 && b >= -1 && b <= 0) return sites;
  return [
    field(
      a * 16 + 4 + hash(a, b) * 8,
      b * 16 + 4 + hash(b, a) * 8,
      2 + hash(a + 5, b) * 1.7,
      1 + (hash(a - 7, b) > 0.5),
    ),
  ];
}
function ore(x, y) {
  for (const f of deposits(x, y)) {
    const dx = x + 0.5 - f.x,
      dy = y + 0.5 - f.y;
    if (dx * dx + dy * dy * 1.5 < f.r * f.r * (0.73 + hash(x, y) * 0.68)) return f.i;
  }
  return 0;
}
function mineral(b) {
  for (let dx = 0; dx < 2; dx++)
    for (let dy = 0; dy < 2; dy++) {
      let i = ore(b.x + dx, b.y + dy);
      if (i) return i;
    }
  return 0;
}
function output(b) {
  const n = size(b),
    m = Math.floor((n - 1) / 2);
  return [
    [b.x + n, b.y + m],
    [b.x + n - 1 - m, b.y + n],
    [b.x - 1, b.y + n - 1 - m],
    [b.x + m, b.y - 1],
  ][b.d];
}
function nextTo(b, d) {
  return key(b.x + DX[d], b.y + DY[d]);
}
function spec(b) {
  return emptySpec(b.t, b.x, b.y, b.d, b.r);
}
function status(b, w) {
  if (!b.on) return 'off';
  if (b.state === 'run' && w.ratio < 1 && TOOLS[b.t][2]) return 'power';
  return b.state;
}
function request(b, w) {
  if (b.t === 'lab') return w.research < 60 ? 6 : w.research < 100 ? 7 : 0;
  if (b.t === 'rocket') return 8;
  return b.r;
}
const canStore = (b, i, w) => {
  if (!b || !i || tracks(b.t)) return false;
  if (b.t === 'box') return b.inv[i] < 99999;
  if (b.t === 'furnace') return i <= 2 && b.inv[i] < 12;
  if (b.t === 'lab') return i === request(b, w) && b.inv[i] < Math.min(10, (i === 6 ? 60 : 100) - w.research);
  if (b.t === 'rocket' && w.parts >= 60) return false;
  let r = REC[request(b, w)];
  return !!r?.cost[i] && b.inv[i] < 12;
};
const supplies = (b, i) =>
  b.t === 'box' || b.t === 'miner' || (b.t === 'furnace' && i >= 3) || (b.t === 'assembler' && i === b.r);
function addSlot(b, l, x, y, hidden = false) {
  const s = {
    b,
    l,
    x: b.x + x,
    y: b.y + y,
    hidden,
    i: 0,
    was: null,
    vacated: -100,
    n: null,
    n2: null,
    exit: null,
    exit2: null,
    wait: 0,
    id: b.slots[l].length,
  };
  b.slots[l].push(s);
  return s;
}
// Curves sample a quarter circle at equal arc intervals on each lane.
function lanes(b) {
  const d = b.d,
    h = b.bend || 0;
  for (let l = 0; l < 2; l++) {
    const off = l ? 0.25 : -0.25;
    if (h) {
      const rad = 0.5 + h * off,
        count = rad < 0.5 ? 1 : 3;
      for (let j = 0; j < count; j++) {
        let a = (((j + 0.5) / count) * Math.PI) / 2;
        let u = 0.5 - rad * Math.cos(a),
          v = -h * (0.5 - rad * Math.sin(a));
        addSlot(b, l, 0.5 + u * DX[d] - v * DY[d], 0.5 + u * DY[d] + v * DX[d]);
      }
    } else {
      const n = b.pair && b.entry ? 2 * b.span : 2;
      for (let j = 0; j < n; j++) {
        const u = (j + 0.5) / 2 - 0.5;
        addSlot(b, l, 0.5 + u * DX[d] - off * DY[d], 0.5 + u * DY[d] + off * DX[d], j > 1);
      }
    }
  }
}
function acceptsTrack(b, d) {
  return b && tracks(b.t) && (b.d + 2) % 4 !== d && !(b.t === 'tunnel' && !b.entry && b.pair);
}
function entrySlot(b, d, l) {
  if (!acceptsTrack(b, d)) return null;
  const v = (d - b.d + 4) % 4;
  if (b.bend && v !== (b.bend + 4) % 4) return null;
  if (!v || b.bend) return b.slots[l][0];
  // A perpendicular feed hits the near lane. Both source lanes have their own contact point.
  return b.slots[v === 1 ? 0 : 1][v === 1 ? 1 - l : l];
}
function isFeed(a, d) {
  return (
    a &&
    tracks(a.t) &&
    !(a.t === 'tunnel' && a.entry) &&
    (a.d === d || (a.t === 'split' && (a.d + (a.r ? 3 : 1)) % 4 === d))
  );
}
class World {
  constructor() {
    this.list = [];
    this.grid = new Map();
    this.tick = 0;
    this.phase = 0;
    this.clock = 0;
    this.made = bins();
    this.used = bins();
    this.reserve = bins();
    this.research = 0;
    this.parts = 0;
    this.launched = false;
    this.machines = [];
    this.nodes = [];
    this.belts = [];
    this.wires = [];
    this.power = [];
    this.ratio = 1;
    this.need = 0;
    this.supply = 0;
  }
  at(x, y) {
    return this.grid.get(key(x, y));
  }
  add(s) {
    const b = makeBuilding(s),
      n = size(b);
    for (let y = b.y; y < b.y + n; y++) for (let x = b.x; x < b.x + n; x++) if (this.at(x, y)) return null;
    this.list.push(b);
    for (let y = b.y; y < b.y + n; y++) for (let x = b.x; x < b.x + n; x++) this.grid.set(key(x, y), b);
    return b;
  }
  salvage(b) {
    for (let i = 1; i < ITEMS.length; i++) this.reserve[i] += b.inv[i];
    if (b.hand) this.reserve[b.hand]++;
    for (const lane of b.slots) for (const s of lane) if (s.i) this.reserve[s.i]++;
  }
  remove(b) {
    this.salvage(b);
    for (let dy = 0; dy < size(b); dy++)
      for (let dx = 0; dx < size(b); dx++) this.grid.delete(key(b.x + dx, b.y + dy));
    this.list.splice(this.list.indexOf(b), 1);
  }
  rebuild() {
    this.belts = this.list.filter((b) => tracks(b.t));
    this.machines = this.list.filter((b) => !tracks(b.t));
    this.nodes = [];
    this.consumers = [];
    const tunnels = [];
    for (let b of this.belts) {
      b.entry = false;
      b.pair = null;
      b.bend = 0;
      if (b.t === 'tunnel') tunnels.push(b);
    }
    tunnels.sort((a, b) => a.x * DX[a.d] + a.y * DY[a.d] - b.x * DX[b.d] - b.y * DY[b.d]);
    for (let b of tunnels)
      if (!b.pair) {
        for (let i = 1; i <= 9; i++) {
          let a = this.at(b.x + i * DX[b.d], b.y + i * DY[b.d]);
          if (a?.t === 'tunnel' && a.d === b.d) {
            if (i >= 2 && !a.pair) {
              a.pair = b;
              b.pair = a;
              b.entry = true;
              b.span = i;
            }
            break;
          }
        }
      }
    for (let b of this.belts) {
      if (b.t === 'belt') {
        const from = (d) => {
          const a = this.grid.get(nextTo(b, (d + 2) % 4));
          if (!a) return false;
          if (isFeed(a, d)) return true;
          if (a.d !== d || !['arm', 'miner', 'furnace', 'assembler'].includes(a.t)) return false;
          const [x, y] = output(a);
          return x === b.x && y === b.y;
        };
        if (!from(b.d)) {
          let u = from((b.d + 1) % 4),
            v = from((b.d + 3) % 4);
          if (u !== v) b.bend = u ? 1 : -1;
        }
      }
      const old = b.slots;
      b.slots = [[], []];
      lanes(b);
      for (let l = 0; l < 2; l++) {
        const lane = b.slots[l],
          prev = old[l];
        for (let k = 0; k < lane.length; k++) {
          let s = lane[k];
          this.nodes.push(s);
          if (k > 0) lane[k - 1].n = s;
          if (prev[k]) {
            s.i = prev[k].i;
            s.wait = prev[k].wait;
            s.was = prev[k].was;
            s.vacated = prev[k].vacated;
          }
        }
        for (let k = lane.length; k < prev.length; k++) if (prev[k].i) this.reserve[prev[k].i]++;
      }
    }
    for (let b of this.belts)
      for (let l = 0; l < 2; l++) {
        let tail = b.slots[l].at(-1);
        for (let p = 0; p <= (b.t === 'split' ? 1 : 0); p++) {
          const d = p ? (b.d + (b.r ? 3 : 1)) % 4 : b.d;
          const a = b.entry ? b.pair : this.grid.get(nextTo(b, d));
          if (!a || (b.t === 'tunnel' && !b.pair)) continue;
          if (tracks(a.t)) tail[p ? 'n2' : 'n'] = b.entry ? a.slots[l][0] : entrySlot(a, d, l);
          else tail[p ? 'exit2' : 'exit'] = a;
        }
      }
    for (const b of this.machines) {
      b.target = null;
      if (b.t === 'arm') {
        b.source = this.grid.get(nextTo(b, (b.d + 2) % 4));
        b.target = this.grid.get(nextTo(b, b.d));
      } else if (b.t === 'miner' || b.t === 'furnace' || b.t === 'assembler') {
        let a = this.at(...output(b));
        if (a && tracks(a.t) && acceptsTrack(a, b.d)) b.target = a;
      }
      if (TOOLS[b.t][2]) this.consumers.push(b);
    }
    this.electric();
  }
  electric() {
    this.power = this.machines.filter((b) => b.t === 'gen' || b.t === 'pole');
    this.wires = [];
    this.need = 0;
    this.supply = 0;
    let live = [];
    for (let a of this.power) {
      a.on = a.t === 'gen';
      a.state = 'run';
      if (a.on) {
        this.supply += 300;
        live.push(a);
      }
    }
    for (let i = 0; i < live.length; i++)
      for (let b of this.power)
        if (!b.on && dist(live[i], b) <= 12) {
          b.on = true;
          live.push(b);
        }
    const added = new Set();
    for (let a of live) {
      let nearest = null,
        r = 12.01;
      for (let b of added)
        if (dist(a, b) < r) {
          nearest = b;
          r = dist(a, b);
        }
      if (nearest && a.t === 'pole') this.wires.push([nearest, a]);
      added.add(a);
    }
    for (let a of this.consumers) {
      a.on = live.some((b) => dist(b, a) <= 6);
      if (a.on) this.need += TOOLS[a.t][2];
    }
    this.ratio = this.need ? Math.min(1, this.supply / this.need) : 1;
  }
  stock() {
    let a = [...this.reserve];
    for (const b of this.machines) {
      for (let i = 1; i < a.length; i++) a[i] += b.inv[i];
      if (b.hand) a[b.hand]++;
    }
    for (const s of this.nodes) if (s.i) a[s.i]++;
    return a;
  }
  produce(b, i, n = 1) {
    this.made[i] += n;
    b.inv[i] += n;
  }
  consume(b, i, n = 1) {
    this.used[i] += n;
    b.inv[i] -= n;
  }
  // A pulse uses vacancies from its start. A new arrival cannot move twice.
  pulse() {
    for (const s of this.nodes) s.was = null;
    const backwards = Math.floor(this.phase / (2 * PULSE)) % 2 === 0;
    for (let step = 0; step < this.nodes.length; step++) {
      const s = this.nodes[backwards ? this.nodes.length - 1 - step : step];
      if (!s.i || s.was) continue;
      let b = s.b;
      const split = b.t === 'split' && s.id === 1;
      for (let j = 0; j <= (split ? 1 : 0); j++) {
        const right = split && b.alt[s.l] ^ j,
          n = right ? s.n2 : s.n,
          exit = right ? s.exit2 : s.exit;
        if (n) {
          if (n.i || n.vacated === this.phase) continue;
          n.i = s.i;
          n.was = s;
          n.wait = 0;
        } else if (canStore(exit, s.i, this)) exit.inv[s.i]++;
        else continue;
        if (split) b.alt[s.l] = right ? 0 : 1;
        s.i = 0;
        s.wait = 0;
        s.vacated = this.phase;
        break;
      }
      if (s.i && s.wait < 255) s.wait++;
    }
  }
  put(b, i) {
    const a = b.target;
    if (!a) return false;
    if (!tracks(a.t)) {
      if (!canStore(a, i, this)) return false;
      a.inv[i]++;
      return true;
    }
    for (let j = 0; j < 2; j++) {
      const l = b.turn ^ j;
      let s = entrySlot(a, b.d, l);
      if (s && !s.i && !s.was && this.phase - s.vacated >= PULSE) {
        s.i = i;
        s.wait = 0;
        b.turn = 1 - l;
        return true;
      }
    }
    return false;
  }
  arm(b) {
    if (b.hand) {
      if (b.p < 13) {
        b.p++;
        return 'run';
      }
      if (!this.put(b, b.hand)) return 'jam';
      b.hand = 0;
      b.p = -5;
      return 'run';
    }
    if (b.p < 0) {
      b.p++;
      return 'run';
    }
    const a = b.source,
      t = b.target;
    if (!a) return 'lack';
    if (!t) return 'jam';
    let waiting = false;
    const valid = (i) => tracks(t.t) || canStore(t, i, this);
    if (tracks(a.t)) {
      for (let l of [b.turn, 1 - b.turn]) {
        const lane = a.slots[l];
        for (let k = Math.min(lane.length, 3) - 1; k >= 0; k--) {
          const s = lane[k];
          if (s.i && !s.hidden && (!s.was || this.phase % PULSE >= PULSE - 3)) {
            waiting = true;
            if (valid(s.i)) {
              b.hand = s.i;
              s.i = 0;
              s.was = null;
              b.turn = 1 - l;
              return 'run';
            }
          }
        }
      }
    } else {
      for (let i = 1; i < ITEMS.length; i++)
        if (a.inv[i] && supplies(a, i)) {
          waiting = true;
          if (!valid(i)) continue;
          a.inv[i]--;
          b.hand = i;
          return 'run';
        }
    }
    return waiting ? 'jam' : 'lack';
  }
  work(b) {
    const inv = b.inv,
      t = b.t;
    if (t === 'arm') return this.arm(b);
    if (t === 'lab') {
      const i = request(b, this);
      if (!i) return 'done';
      if (!inv[i]) return 'lack';
      if (++b.p >= 60) {
        this.consume(b, i);
        this.research++;
        b.p = 0;
      }
      return 'run';
    }
    if (t === 'rocket') {
      if (this.parts >= 60) return 'done';
    } else if (b.target) {
      for (let i = 1; i < ITEMS.length; i++)
        if (inv[i] && supplies(b, i) && this.put(b, i)) {
          inv[i]--;
          break;
        }
    }
    if (t === 'miner') {
      if (!b.r) return 'lack';
      if (inv[b.r] >= 10) return 'jam';
      if (++b.p >= 24) {
        this.produce(b, b.r);
        b.p = 0;
      }
      return 'run';
    }
    if (t === 'furnace') {
      if (!b.r || !inv[b.r - 2]) b.r = inv[1] ? 3 : inv[2] ? 4 : b.r;
      if (!b.r) return 'lack';
    }
    const r = request(b, this),
      recipe = REC[r];
    if (inv[r] >= 10) return 'jam';
    for (let i in recipe.cost) if (inv[i] < recipe.cost[i]) return 'lack';
    if (++b.p >= recipe.time) {
      for (let i in recipe.cost) this.consume(b, i, recipe.cost[i]);
      this.produce(b, r);
      b.p = 0;
      if (r === 8) {
        this.parts++;
        this.consume(b, r);
      }
    }
    return 'run';
  }
  step() {
    this.tick++;
    this.clock += Math.min(this.need, this.supply) || 1;
    if (this.clock < (this.need || 1)) return;
    this.clock %= this.need || 1;
    if (++this.phase % PULSE === 0) this.pulse();
    for (let b of this.consumers) if (b.on) b.state = this.work(b);
  }
  transfer(b, withdraw = false) {
    let count = 0;
    for (let i = 1; i < ITEMS.length; i++) {
      if (withdraw) {
        if (supplies(b, i)) {
          count += b.inv[i];
          this.reserve[i] += b.inv[i];
          b.inv[i] = 0;
        }
        continue;
      }
      if (!canStore(b, i, this)) continue;
      for (let a of [null, ...this.machines]) {
        if (a && (a === b || a.t !== 'box')) continue;
        const src = a ? a.inv : this.reserve;
        while (src[i] && canStore(b, i, this)) {
          src[i]--;
          b.inv[i]++;
          count++;
        }
        if (!canStore(b, i, this)) break;
      }
    }
    return count;
  }
  save() {
    const { tick, phase, clock, made, used, reserve, research, parts, launched } = this;
    const list = this.list.map((b) => {
      const { inv, p, hand, turn, alt, state } = b;
      return {
        ...spec(b),
        inv,
        p,
        hand,
        turn,
        alt,
        state,
        lanes: b.slots.map((l) =>
          l.map((s) => [s.i, s.wait, s.vacated, ...(s.was ? [s.was.x, s.was.y, +s.was.hidden] : [])]),
        ),
      };
    });
    return JSON.stringify({ v: 1, tick, phase, clock, made, used, reserve, research, parts, launched, list });
  }
  static load(raw) {
    let { v, list, ...fields } = JSON.parse(raw);
    if (v !== 1) throw Error('저장 형식 오류');
    const w = Object.assign(new World(), fields);
    for (let s of list) {
      let { inv, p, hand, turn, alt, state } = s;
      Object.assign(w.add(s), { inv, p, hand, turn, alt, state });
    }
    w.rebuild();
    for (let j = 0; j < list.length; j++)
      for (let l = 0; l < 2; l++)
        list[j].lanes[l].forEach(([i, wait, vacated, x, y, h], k) => {
          const s = w.list[j].slots[l][k];
          s.i = i;
          s.wait = wait;
          s.vacated = vacated;
          if (x !== undefined) s.was = { x, y, hidden: !!h };
        });
    return w;
  }
}
