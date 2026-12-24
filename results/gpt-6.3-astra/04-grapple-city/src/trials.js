'use strict';
const Trials = (() => {
  const { V, dt, B, clamp, random, actor, step, attach, energy, lengthError, surface, facing } = Sim;
  const spawn = (world, which) => {
    if (which === 1) return actor(new V(-588, 74, 658), new V(0, -4, -23));
    if (which === 2) return actor(new V(588, 54, 84), new V(22, -3, 0));
    let s = actor(new V(-3.6, 121, 364), new V(-2.8, -14, -26));
    attach(s, { b: world.cell(0, 4).main, p: new V(16, 149, 350) }, false);
    return s;
  };
  // Gates are on open street axes even if the city seed changes.
  const tracks = [
    {
      name: '스카이라인',
      area: 0,
      info: '금융가 직선 코스',
      gates: [
        [0, 87, 309],
        [0, 57, 172],
        [0, 50, 43],
        [0, 50, -111],
        [0, 46, -229],
        [0, 54, -372],
      ],
    },
    {
      name: '크로스로드',
      area: 1,
      info: '재개발 지구 테크니컬 코스',
      gates: [
        [-588, 45, 549],
        [-588, 35, 420],
        [-679, 37, 420],
        [-756, 43, 420],
        [-756, 30, 313],
        [-756, 35, 174],
        [-671, 34, 168],
        [-587, 40, 168],
      ],
    },
    {
      name: '브레이크워터',
      area: 2,
      info: '항만 저고도 코스',
      gates: [
        [688, 34, 84],
        [811, 26, 84],
        [924, 23, 84],
        [924, 22, -16],
        [924, 28, -168],
        [842, 27, -168],
        [749, 22, -168],
        [672, 32, -168],
        [672, 38, -296],
      ],
    },
  ];
  for (let track of tracks) track.gates = track.gates.map((v) => new V(...v));
  function autopilot(world) {
    let s = actor(new V(-3, 63, 947), new V(0, -9, -24)),
      direction = -1,
      sign = 1,
      hookTime = 0,
      last = -3,
      wallTime = -3,
      contact = 0;
    function tick() {
      let { p, v, age: t } = s;
      if (p.z * direction > 1000) direction *= -1;
      let forward = new V(0, 0, direction),
        zspeed = v.z * direction;
      let cycle = t % 12,
        run = cycle > 4.5 && cycle < 8.3 && t - wallTime > 3 && p.y > 23;
      let lane = world.cell(sign > 0 ? 0 : -1, Math.floor(p.z / B))?.main;
      let seekWall = run && lane && (direction < 0 ? p.z - lane.z0 : lane.z1 - p.z) > 16 && lane.h > p.y + 4;
      let xgoal = seekWall ? 22 * sign : 0;
      let move = new V(
        clamp((xgoal - p.x) * 0.076 - v.x * 0.14, -1, 1),
        0,
        direction * clamp((25 - zspeed) * 0.18, -1, 1)
      ).clampLength(0, 1);
      let input = { look: forward, move, hold: true };
      if (s.wall) {
        contact += dt;
        input.hold = false;
        input.move.set(-s.normal.x * 0.22, 0, direction * 0.86);
        if (s.normal.z) {
          input.move.set(-Math.sign(p.x), 0, -s.normal.z * 0.11);
          if (s.normal.z * v.z < 0.1 && v.x * Math.sign(p.x) > -8) input.dash = true;
        }
        if (contact > 0.81 || p.y < 17) {
          wallTime = t;
          input.jump = true;
          sign = s.normal.x || -sign;
        }
      } else {
        contact = 0;
        let dive = cycle > 2.7 && cycle < 3.28 && p.y > 37 && v.y > -29;
        if (dive) {
          input.hold = false;
          input.dive = true;
        } else if (s.cord) {
          let pin = s.cord.pins.at(-1).p;
          input.hold =
            (v.y < 13 || t - hookTime < 0.32) && t - hookTime < 1.65 && p.y < 72 && (!run || p.y < 33);
          input.reel = p.y < 46 || v.y < -15 || t - hookTime < 0.32;
          if ((p.z - pin.z) * direction > 23 && v.y > 3) input.hold = false;
          if (!input.hold) last = t;
        } else if ((v.y < -5 || p.y < 29) && (t - last > 0.16 || p.y < 22) && (!run || p.y < 29)) {
          let side = p.x > 4 ? -1 : p.x < -4 ? 1 : sign;
          let next = p.z + direction * clamp(zspeed * 0.63, 6, 23);
          let b = world.cell(side === 1 ? 0 : -1, Math.floor(next / B))?.main;
          if (b) {
            let target = new V(
              side === 1 ? b.x0 : b.x1,
              clamp(p.y + 44, 50, b.h - 0.1),
              clamp(next, b.z0 + 0.2, b.z1 - 0.2)
            );
            let hit = world.ray(p, target.clone().lerp(p, -0.005));
            if (hit) {
              input.hit = hit;
              input.grab = true;
              hookTime = t;
            }
          }
        }
        if (!input.grab && !s.cord && !s.dive && (zspeed < 8 || (v.y < -16 && p.y < 25))) input.dash = true;
        if (Math.abs(p.x) > 13 && v.x * p.x > 45 && !seekWall && !input.grab) {
          input.move.set(-Math.sign(p.x), 0, direction * 0.27).normalize();
          input.dash = true;
          input.hold = false;
        }
      }
      step(world, s, input);
    }
    return { s, tick };
  }
  function verify(world) {
    let measured = [],
      rng = random(972341),
      b = world.bridge;
    const add = (name, pass, value, expected) => measured.push({ name, pass, measured: value, expected });
    let p = new V(0, 57, b.z + 17),
      s = actor(p, new V(0, 0, -18));
    attach(s, { p: new V(0, b.y0, b.z), b }, false);
    let start = energy(s),
      err = 0,
      change = 0,
      n = 0;
    for (let i = 0; i < 7200; i++) {
      step(world, s, { hold: true });
      if (!s.cord) break;
      n++;
      err = Math.max(err, lengthError(s));
      change = Math.max(change, (Math.abs(energy(s) - start) / start) * 100);
    }
    add('60초 스윙 · 최대 에너지 변화', n === 7200 && change <= 2, change.toFixed(6) + '%', '≤ 2%');
    add(
      '60초 스윙 · 로프 길이 오차',
      n === 7200 && err <= 0.01,
      (err * 100).toExponential(3) + ' cm',
      '≤ 1 cm'
    );
    s = spawn(world, 0);
    let penetrations = 0,
      misses = 0,
      checks = 0,
      fired = 0,
      frames = 0,
      inside = 0,
      input = {},
      yaw = 0;
    for (let i = 0; i < 21600; i++) {
      if (i % 27 === 0) {
        yaw += (rng() - 0.5) * 2.3;
        let look = facing(yaw),
          hold = rng() < 0.68;
        input = {
          look,
          move: facing(yaw + (rng() - 0.5) * 2.6),
          grab: hold && !s.cord,
          hold,
          reel: rng() < 0.47,
          jump: rng() < 0.2,
          dash: rng() < 0.2,
          dive: rng() < 0.115,
          steer: rng() * 2 - 1,
          pitch: rng() - 0.5,
        };
      }
      step(world, s, input);
      input.grab = input.jump = input.dash = false;
      let { x, y, z } = s.p;
      world.near(x, z, x, z, Sim.radius, (b) => {
        if (
          x > b.x0 - Sim.radius + 1e-6 &&
          x < b.x1 + Sim.radius - 1e-6 &&
          z > b.z0 - Sim.radius + 1e-6 &&
          z < b.z1 + Sim.radius - 1e-6 &&
          y - Sim.foot < b.h - 1e-6 &&
          y + Sim.radius > b.y0 + 1e-6
        )
          penetrations++;
      });
      if (!Number.isFinite(x + y + z)) inside++;
      if (fired < s.grabs) {
        fired = s.grabs;
        const hit = s.lastHit;
        if (!hit || !world.solids.includes(hit.b) || !surface(hit.p, hit.b)) misses++;
      }
      if (s.cord)
        for (let pin of s.cord.pins) {
          checks++;
          if (!world.solids.includes(pin.b) || !surface(pin.p, pin.b)) misses++;
        }
      frames++;
    }
    add(
      '180초 무작위 입력 · 건물 관통',
      !penetrations && !inside && frames === 21600,
      penetrations + '회 / ' + frames + ' 틱',
      '0회'
    );
    add(
      '갈고리 · 허공 고정',
      checks > 0 && fired > 0 && !misses,
      misses + '회 / ' + s.grabs + '번 발사',
      '0회'
    );
    return measured;
  }
  return { tracks, spawn, autopilot, verify };
})();
