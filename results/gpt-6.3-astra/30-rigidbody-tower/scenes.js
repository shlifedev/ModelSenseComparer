'use strict';
const gold = 0xffb62b,
  amber = 0xf49022,
  blue = 0x285ce1,
  navy = 0x203960,
  ice = 0xc9def1,
  coral = 0xff633b,
  mint = 0x20b7ae,
  white = 0xf2f6fd;
function rng(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function prism(w, p, r, h, n, o) {
  let vs = [],
    fs = [];
  for (let i = 0; i < n; i++) {
    let a = (2 * PI * i) / n;
    for (let y of [-h / 2, h / 2]) vs.push([r * cos(a), y, r * sin(a)]);
    let j = 2 * ((i + 1) % n);
    fs.push([2 * i, 2 * i + 1, j + 1, j]);
  }
  for (let i of [0, 1]) fs.push(Array.from({ length: n }, (_, k) => 2 * k + i));
  return w.hull(p, vs, fs, 0, o);
}
function floor(w, y = 0) {
  return w.box(V(0, y - 0.5), [160, 1, 160], 0, { tag: 'floor', mu: 0.72, e: 0.12 });
}
function deck(w, r) {
  floor(w, -0.28);
  prism(w, V(0, -0.14), r, 0.28, 40, { tag: 'deck', color: white, mu: 0.73 });
}
function tower() {
  let w = new World(1 / 120, 55);
  w.wakeIsland = true;
  deck(w, 3.7);
  w.stack = [];
  for (let i = 0; i < 20; i++) {
    const color =
      i === 19
        ? coral
        : i % 5 === 0
          ? blue
          : i % 5 === 1
            ? 0xffa91c
            : i % 5 === 2
              ? gold
              : i % 5 === 3
                ? 0xffc346
                : 0xffcf56;
    w.stack.push(
      w.box([0, (i + 0.5) * 0.54, 0], [2.05, 0.54, 2.05], 1.2, {
        color,
        tag: 'module',
        meta: i + 1,
        mu: 0.78,
        e: 0.04,
      }),
    );
  }
  w.top = w.stack[19];
  w.aim = V(0, 3.5);
  return w;
}
function jenga() {
  let w = new World(1 / 120, 50);
  w.wakeIsland = true;
  deck(w, 3.45);
  w.stack = [];
  for (let i = 0; i < 16; i++)
    for (let j = -1; j <= 1; j++) {
      let o = i % 2,
        y = (i + 0.5) * 0.43,
        pt = o ? [j * 0.87, y, 0] : [0, y, j * 0.87];
      w.stack.push(
        w.box(pt, [2.59, 0.43, 0.844], 1, {
          color: [0xffd079, 0xf5a740, 0xffbe5b, 0xffd894][(i + 2 * j + 4) % 4],
          q: axisQ(Y, (o * PI) / 2),
          mu: 0.53,
          tag: 'wood',
          meta: i,
        }),
      );
    }
  w.order = [12, 8, 10, 5, 2, 14, 7, 4, 1, 9, 3, 11, 6, 13, 0, 15].map((i) => w.stack[3 * i + 1]);
  w.remove = () => {
    let b = w.order.shift();
    if (!b) return;
    w.wakeAll();
    if (w.drag?.b === b) w.drag = null;
    impulse(b, b.p, mul(b.A[0], b.meta % 2 ? -11.5 : 11.5));
  };
  return w;
}
function domino() {
  const w = new World(1 / 120, 13);
  floor(w, -0.14);
  w.tiles = [];
  let y = 0,
    step = 0.36,
    N = 28,
    R = (14 * step) / PI,
    L = N * step;
  for (let rowIndex = 0; rowIndex < 5; rowIndex++) {
    let dir = rowIndex % 2 ? -1 : 1,
      z = (rowIndex - 2) * 2 * R;
    for (let i = 0; i < N + 14; i++) {
      if (w.tiles.length >= 200) break;
      let x = dir * (i * step - L / 2),
        zz = z,
        angle = dir > 0 ? 0 : PI;
      if (i >= N) {
        const t = ((i - N) * PI) / 14;
        x = dir * (L / 2 + R * sin(t));
        zz = z + R * (1 - cos(t));
        angle = dir > 0 ? -t : PI + t;
      }
      let k = w.tiles.length;
      if (((k >= 48 && k < 66) || (k >= 132 && k < 150)) && k % 2 === 0) y -= 0.065;
      w.tiles.push(
        w.box([x, y + 0.405, zz], [0.108, 0.81, 0.43], 0.28, {
          q: axisQ(Y, angle),
          tag: 'tile',
          color: [blue, coral, gold, mint, blue][rowIndex],
          mu: 0.58,
          meta: k,
        }),
      );
    }
  }
  const drop = -y;
  w.fixed[0].p[1] -= drop;
  extent(w.fixed[0]);
  for (let b of w.tiles) {
    let k = b.meta;
    if (((k >= 48 && k < 66) || (k >= 132 && k < 150)) && k % 2 === 1) continue;
    let stair = (k >= 48 && k < 66) || (k >= 132 && k < 150),
      direction = b.A[0],
      p = mad(b.p, direction, stair ? 0.18 : 0);
    const top = b.p[1] - 0.405,
      h = top + drop + 0.14;
    p[1] = top - h / 2;
    w.box(p, [stair ? 0.72 : 0.36, h, 0.95], 0, { q: b.q, color: ice, tag: 'track' });
  }
  w.start = () => {
    let b = w.tiles.find((b) => b.A[1][1] > 0.93);
    if (!b) return;
    impulse(b, mad(b.p, Y, 0.37), mul(b.A[0], 0.32));
  };
  w.before = () => {
    if (w.tick === 90) w.start();
  };
  return w;
}
function bridge() {
  const w = new World(1 / 240, 42);
  floor(w, -3.4);
  const n = 16,
    l = 0.71,
    angles = Array.from({ length: n }, (_, i) => (i - 7.5) * 0.057),
    span = angles.reduce((s, t) => s + l * cos(t), 0),
    h = 2.6;
  let p = V(-span / 2, h),
    prev = w.box(add(p, V(-0.51, -0.17)), [1.02, 0.34, 2.65], 0, { tag: 'pier', color: navy });
  w.planks = [];
  for (let i = 0; i < n; i++) {
    let t = angles[i],
      d = [l * cos(t), l * sin(t), 0],
      b = w.box(mad(p, d, 0.5), [l - 0.025, 0.18, 2.3], 1, {
        q: axisQ(Z, t),
        mu: 0.91,
        color: i % 2 ? 0xffc052 : 0xffab2e,
        tag: 'plank',
      });
    w.joint('hinge', prev, b, p, { min: -0.8, max: 0.8 });
    w.planks.push(b);
    p = add(p, d);
    prev = b;
  }
  const end = w.box(add(p, V(0.51, -0.17)), [1.02, 0.34, 2.65], 0, { tag: 'pier', color: navy });
  w.joint('hinge', prev, end, p, { min: -0.8, max: 0.8 });
  w.load = () => {
    let height = 3.25;
    for (let b of w.moving)
      if (b.tag === 'cargo' && Math.abs(b.p[0]) < 1.7) height = Math.max(height, b.p[1] + 1.75);
    return w.box(V(0.16, height), [1.42, 1.42, 1.42], 9, { tag: 'cargo', color: blue, mu: 0.83 });
  };
  w.weight = w.load();
  return w;
}
function ragdoll() {
  const w = new World(1 / 240, 32);
  floor(w, -0.1);
  for (let i = 0; i < 11; i++) {
    let h = (11 - i) * 0.42 + 0.1;
    w.box([i * 0.79 - 3.8, h * 0.5 - 0.1, 0], [0.79, h, 3.5], 0, {
      color: i % 2 ? ice : 0xabc4e0,
      tag: 'stair',
      mu: 0.22,
    });
  }
  w.box([-5.2, 2.26, 0], [2.01, 4.72, 3.5], 0, { color: ice, tag: 'stair', mu: 0.22 });
  const P = (x, y, z = 0) => [x - 4.25, y + 4.68, z],
    doll = [];
  function limb(p, r, l, m, color, angle = 0) {
    let b = w.capsule(p, r, l, m, { q: axisQ(Z, angle), v: V(3.35), color, group: 1, tag: 'limb', mu: 0.25 });
    doll.push(b);
    return b;
  }
  const pelvis = limb(P(0, 1.04), 0.205, 0.06, 3, navy),
    chest = limb(P(0, 1.48), 0.249, 0.155, 5, gold),
    head = w.sphere(P(0, 2.095), 0.26, 1.4, { tag: 'head', color: white, group: 1, v: V(3.35) });
  function hinge(a, b, p, min, max) {
    return w.joint('hinge', a, b, p, { min, max, torque: 0.42 });
  }
  hinge(pelvis, chest, P(0, 1.22), -0.82, 0.43);
  hinge(chest, head, P(0, 1.855), -0.64, 0.55);
  for (let sign of [1, -1]) {
    let z = sign * 0.151,
      dx = 0.105 * sign;
    let thigh = limb(P(dx * 0.5, 0.74, z), 0.124, 0.137, 2, blue, dx * 2),
      shin = limb(P(dx, 0.305, z), 0.108, 0.134, 1.25, ice),
      foot = limb(P(dx + 0.073, 0.082, z), 0.096, 0.114, 0.52, navy, PI / 2);
    hinge(pelvis, thigh, P(0, 0.958, z), -0.85, 1.62);
    hinge(thigh, shin, P(dx, 0.518, z), -2.15, 0);
    hinge(shin, foot, P(dx, 0.117, z), -0.32, 0.31);
    z = sign * 0.346;
    let upper = limb(P(-dx, 1.474, z), 0.095, 0.115, 1.08, amber, -dx * 2),
      lower = limb(P(-dx * 2, 1.083, z), 0.092, 0.137, 0.86, navy);
    let shoulder = hinge(chest, upper, P(0, 1.664, z), -1.72, 2.6);
    hinge(upper, lower, P(-dx * 2, 1.29, z), 0, 2.24);
    if (sign === 1) w.arm = shoulder;
  }
  w.push = () => {
    impulse(chest, add(chest.p, Y), V(14, 2));
    w.arm.motor = 4;
    w.arm.torque = 5;
    w.motorStop = w.tick + 76;
  };
  w.before = () => {
    if (w.tick === 44) w.push();
    if (w.tick === w.motorStop) {
      w.arm.motor = 0;
      w.arm.torque = 0.42;
    }
  };
  w.doll = doll;
  return w;
}
function bullets() {
  let w = new World(1 / 120, 8);
  w.gravity = V();
  w.sleep = false;
  w.rounds = [];
  w.wall = w.box([0, 2.75, 0], [0.025, 5.5, 5.5], 0, { tag: 'wall', color: blue, e: 0.24 });
  w.fire = () => {
    const start = w.tick;
    for (let i = 0; i < 100; i++) {
      let p = [-7.6, 0.5 + Math.floor(i / 10) * 0.5, ((i % 10) - 4.5) * 0.5];
      let b = w.sphere(p, 0.099, 0.07, { ccd: true, tag: 'bullet', color: gold, group: 2, e: 0.24 });
      b.birth = start + i * 4;
      b.active = false;
      w.rounds.push(b);
    }
  };
  w.fire();
  w.before = () => {
    for (let b of w.rounds)
      if (b.birth === w.tick) {
        b.active = true;
        b.v = V(225 + (b.id % 9) * 14);
      }
  };
  w.after = () => {
    for (let b of w.rounds)
      if (b.active) {
        if (b.p[0] > 0) b.through = true;
        if (b.p[0] < -16) b.active = false;
      }
  };
  return w;
}
function topScene(dt = 1 / 120) {
  const w = new World(dt, 1);
  w.gravity = V();
  w.sleep = false;
  // Two rectangular bars, centres expressed relative to the combined mass centre.
  const pieces = [
      { size: [3.9, 0.48, 0.54], y: 0.76, m: 2 },
      { size: [0.48, 2.56, 0.54], y: -0.76, m: 2 },
    ],
    I = V();
  for (let {
    size: [x, y, z],
    m,
    y: d,
  } of pieces) {
    inc(
      I,
      V(m * ((y * y + z * z) / 12 + d * d), (m * (x * x + z * z)) / 12, m * ((x * x + y * y) / 12 + d * d)),
    );
  }
  const b = w.box(V(), [3.9, 3.04, 0.54], 4, {
    I,
    w: V(9.3, 0.26, 0.14),
    tag: 'gyro',
    meta: pieces,
    color: gold,
  });
  b.precise = true;
  w.top = b;
  w.L = unit(momentum(b));
  return w;
}
const octFaces = [
  [0, 2, 4],
  [2, 1, 4],
  [1, 3, 4],
  [3, 0, 4],
  [0, 5, 2],
  [2, 5, 1],
  [1, 5, 3],
  [3, 5, 0],
];
function pour() {
  const w = new World(1 / 100, 5),
    rnd = rng(9061);
  w.cell = 0.54;
  w.slop = 0.002;
  w.restV = 0.115;
  w.restW = 0.76;
  w.restTime = 0.32;
  w.roll = 0.047;
  w.damping = 0.36;
  // Static triangulated frustum with a flat base.
  const verts = [],
    fs = [],
    n = 24;
  for (let i = 0; i < n; i++) {
    let a = (i * PI * 2) / n,
      c = cos(a),
      s = sin(a),
      j = ((i + 1) % n) * 2;
    verts.push([8.65 * c, -0.04, 8.65 * s], [10.7 * c, 3.65, 10.7 * s]);
    fs.push([i * 2, i * 2 + 1, j], [i * 2 + 1, j + 1, j]);
  }
  w.terrain(verts, fs, { tag: 'bowl', color: ice });
  w.box([0, -0.25, 0], [18, 0.5, 18], 0, { tag: 'base', color: ice, mu: 0.75 });
  const spots = [];
  for (let i = -14; i <= 14; i++)
    for (let j = -14; j <= 14; j++) if (i * i + j * j <= 13.9 ** 2) spots.push([i, j]);
  for (let i = 0; i < 3000; i++) {
    let [x, z] = spots[i % spots.length],
      level = Math.floor(i / spots.length),
      s = 0.128 + 0.03 * rnd(),
      p = V(
        x * 0.505 + (rnd() - 0.5) * 0.07,
        1.3 + level * 1.36 + rnd() * 0.57,
        z * 0.505 + (rnd() - 0.5) * 0.07,
      );
    let o = {
      q: axisQ(unit(V(rnd(), rnd(), rnd())), rnd() * PI * 2),
      color: [gold, blue, coral, white, mint, amber][Math.floor(6 * rnd())],
      v: V(x * 0.078 + rnd() - 0.5, -0.25 * rnd(), z * 0.078 + rnd() - 0.5),
      w: V(rnd() * 3, rnd() * 3, rnd() * 3),
      e: 0.19,
      mu: 0.61,
      tag: 'grain',
    };
    switch (i % 6) {
      case 0:
        w.box(p, [s * 1.66, s * 1.66, s * 1.66], 1, o);
        break;
      case 1:
        w.hull(
          p,
          basis.flatMap((a) => [mul(a, 1.22 * s), mul(a, -1.22 * s)]),
          octFaces,
          0.78,
          o,
        );
        break;
      case 2:
        w.capsule(p, s * 0.75, s * 0.61, 1, o);
        break;
      default:
        w.sphere(p, s, 1, o);
    }
  }
  return w;
}
const scenes = [tower, jenga, domino, bridge, ragdoll, bullets, topScene, pour];
function launch(w, from, to, speed = 24) {
  let d = unit(sub(to, from)),
    p = mad(to, d, -Math.min(6, len(sub(to, from)) * 0.73));
  return w.sphere(p, 0.35, 3.8, {
    color: coral,
    tag: 'shot',
    v: mad(mul(d, speed), Y, 1.23),
    ccd: true,
    e: 0.24,
  });
}
function gap(j) {
  return Math.abs(len(sub(world(j.a, j.pa), world(j.b, j.pb))) - (j.type === 'distance' ? j.length : 0));
}
