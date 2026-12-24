"use strict";
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const Sound = (() => {
  let ctx,
    bus,
    noise,
    enabled = false;
  function init() {
    if (!ctx) {
      ctx = new AudioContext();
      bus = ctx.createGain();
      bus.gain.value = 0.46;
      bus.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      let data = noise.getChannelData(0),
        n = 8027;
      for (let i = 0; i < data.length; i++) {
        n = Math.imul(n, 16807);
        data[i] = n / 2147483648;
      }
    }
    ctx.resume().catch(() => {});
  }
  function set(on) {
    if (on) init();
    enabled = on;
    if (ctx) bus.gain.setTargetAtTime(on ? 0.46 : 0, ctx.currentTime, 0.008);
  }
  function voice(w, hz, end, dur, vol, delay = 0, attack = 0.003) {
    let when = ctx.currentTime + delay,
      env = ctx.createGain(),
      node,
      tone;
    if (w === "noise") {
      node = ctx.createBufferSource();
      node.buffer = noise;
      let band = ctx.createBiquadFilter();
      band.type = "bandpass";
      band.Q.value = 0.76;
      tone = band.frequency;
      node.connect(band);
      band.connect(env);
    } else {
      node = ctx.createOscillator();
      node.type = w;
      tone = node.frequency;
      node.connect(env);
    }
    tone.setValueAtTime(hz, when);
    tone.exponentialRampToValueAtTime(end, when + dur * 0.8);
    env.gain.setValueAtTime(0.0001, when);
    env.gain.linearRampToValueAtTime(vol, when + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    env.connect(bus);
    node.start(when);
    node.stop(when + dur + 0.01);
  }
  function play(event) {
    if (!enabled || !event) return;
    const { wind, pitch: k, power, blocked, layers } = event;
    if (wind) {
      voice("noise", 420 * k, 2700 * k, 0.18, wind * 0.005, 0, 0.04);
      voice("noise", 1280 * k, 190 * k, 0.19, wind * 0.003, 0.036, 0.014);
      return;
    }
    // 하나의 접촉 묶음에서 가장 중요한 한 소리만 합성한다.
    let p = Math.min(1.4, power),
      f = blocked ? 1.65 * k : k,
      t = Math.min(2, power / k);
    if (layers > 0) voice("noise", 5600 * f, 480 * f, 0.155 * t + 0.052, 0.85 * p);
    if (layers > 1) voice("triangle", 390 * f, 65 * f, 0.15 * t + 0.045, 0.78 * p);
    if (layers > 2) voice("sine", 165 * k, 43 * k, 0.22 * t + 0.09, 1.15, 0.008);
    if (layers > 3) {
      voice("sine", 1430 * f, 1120 * f, 0.26 * t, 0.19, 0.012);
      voice("noise", 800 * f, 140 * f, 0.32 * t, 0.6, 0.02);
    }
    if (layers > 4) voice("sawtooth", 240 * f, 36 * f, 0.58, 0.32, 0.022);
  }
  return {
    set,
    play,
    get on() {
      return enabled;
    },
  };
})();
function target(i, n) {
  let type = [0, 2, 1][i % 3],
    pack = n > 3;
  let x = pack ? 189 + ((i * 61) % 201) : [220, 301, 388][i];
  const max = [126, 240, 160][type];
  return {
    i,
    type,
    x,
    y: pack ? ((i * 17) % 35) - 22 : 0,
    dir: -1,
    max,
    hp: max,
    broken: false,
    dead: 0,
    flash: 0,
    stun: 0,
    force: 0,
    tilt: 0,
    sq: 0,
    walk: 0,
    shot: 0,
  };
}
function create(n) {
  return {
    t: 0,
    camera: 175,
    p: { x: 140, dir: 1, act: "", age: 0, serial: 0, chain: 0, expires: 0, run: false, squish: 0 },
    foes: Array.from({ length: n }, (_, i) => target(i, n)).sort((a, b) => a.y - b.y),
    hold: 0,
    slow: 0,
    rate: 1,
    acc: 0,
    queue: null,
    fx: [],
    trail: [],
    hits: 0,
    lastHit: -100,
    hitCount: 0,
    sounds: null,
    events: [],
    stage: "",
    phase: "",
    motion: 0,
  };
}
function cloneWorld(s) {
  return {
    ...s,
    p: { ...s.p },
    foes: s.foes.map((e) => ({ ...e })),
    fx: s.fx.slice(),
    trail: s.trail.slice(),
    queue: s.queue && { ...s.queue },
  };
}
function emit(s, k, wind, power, blocked) {
  if (wind ? !k.wind : !k.layers) return;
  let shift = Math.sin(s.p.serial * 7.8 + s.t * 0.19) * k.pitch;
  s.sounds = {
    wind: wind ? k.wind : 0,
    pitch: 2 ** ((k.tone + shift) / 12),
    power,
    blocked,
    layers: k.layers,
  };
  s.events.push(wind ? "wind" : "layers");
  if (k.pitch) s.events.push("pitch");
  if (k.tone) s.events.push("tone");
}
function begin(s, k, key, dir) {
  let p = s.p;
  if (dir) p.dir = dir;
  else if (k.aim && key !== "c") {
    let best = k.aim,
      face = p.dir;
    for (let e of s.foes)
      if (!e.dead && Math.abs(e.x - p.x) < best && Math.abs(e.x - p.x) > 1) {
        best = Math.abs(e.x - p.x);
        face = Math.sign(e.x - p.x);
      }
    if (face !== p.dir) {
      p.dir = face;
      s.events.push("aim");
    }
  }
  p.chain = key === "z" ? (s.t <= p.expires ? (p.chain % 3) + 1 : 1) : 0;
  p.act = key === "z" ? "z" + p.chain : key;
  p.serial++;
  p.age = 0;
  p.squish = 0;
  p.run = false;
  s.hitCount = 0;
}
function travel(s) {
  for (let e of s.foes) {
    if (e.dead) {
      if (++e.dead === 17) e.stun = 0;
      if (e.dead > 85) {
        let f = target(e.i, s.foes.length);
        f.x = clamp(s.p.x + (s.p.x > 270 ? -1 : 1) * (f.x - 140), 24, 456);
        f.dir = f.x > s.p.x ? -1 : 1;
        Object.assign(e, f);
      }
      continue;
    }
    if (e.stun > 0) {
      e.x = clamp(e.x + (e.force * e.stun) / 78, 24, 456);
      e.stun--;
      continue;
    }
    let dx = s.p.x - e.x,
      dist = Math.abs(dx);
    if (dist > 1) e.dir = Math.sign(dx);
    let gap = s.foes.length > 3 ? 38 + ((e.i * 23) % 168) : [60, 192, 127][e.type];
    let step = dist - gap;
    // 같은 편에 선 적이 겹치지 않도록 경갑, 방패, 중갑 순서로 간격을 둔다.
    if (s.foes.length === 3 && dist > 18) {
      for (let other of s.foes) {
        if (other === e || other.dead || other.stun || Math.sign(s.p.x - other.x) !== e.dir) continue;
        if (e.type !== 0 && (other.type === 0 || (e.type === 1 && other.type === 2))) {
          step = Math.min(step, Math.abs(dx) - Math.abs(s.p.x - other.x) - 59);
        }
      }
    }
    e.walk = 0;
    if (s.t > 48 && Math.abs(step) > 1 && !s.p.act.startsWith("c")) {
      let v = clamp(step, -1.25, e.type === 1 ? 0.52 : 0.85);
      e.x = clamp(e.x + e.dir * v, 24, 456);
      e.walk = v;
    }
  }
}
// 판정은 전원에게 적용한다. 히트스톱과 카메라, 사운드는 공격당 첫 접점 한 곳에서만 시작한다.
function strike(s, k, m) {
  let { p } = s,
    finish = p.act === "v",
    heavy = p.act === "x" || finish;
  let group = s.foes.filter((e) => {
    let d = (e.x - p.x) * p.dir;
    return !e.dead && e.shot !== p.serial && (finish ? Math.abs(d) <= m.reach : d >= -8 && d <= m.reach);
  });
  if (!group.length) return;
  group.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
  let pack = s.foes.length > 10,
    first = s.hitCount === 0,
    total = 0;
  let contact = [],
    pow = m.power;
  for (let [j, e] of group.entries()) {
    e.shot = p.serial;
    let guard = e.type === 2 && !e.broken && e.dir === -Math.sign(e.x - p.x);
    if (guard && heavy) e.broken = true;
    let blocked = guard && !heavy,
      dir = Math.sign(e.x - p.x) || p.dir;
    let dmg = Math.round(m.dmg * (blocked ? 0.23 : e.type === 1 ? 0.85 : 1));
    e.hp = Math.max(0, e.hp - dmg);
    total += dmg;
    let weight = blocked ? 0.23 : e.type === 1 ? 0.47 : 1;
    e.force = k.push * pow * weight * dir;
    e.stun = 12;
    e.tilt = k.recoil * pow * weight * dir;
    e.sq = k.squash * weight;
    e.flash = pack && j + s.hitCount > 4 ? 0 : k.flash;
    if (!e.hp) e.dead = 1;
    if (j + s.hitCount < (pack ? 1 : 4))
      contact.push({ x: e.x, y: e.y - (e.type === 1 ? 51 : 35), blocked, dir, dmg, broken: guard && heavy });
  }
  s.hits += group.length;
  s.lastHit = s.t;
  s.hitCount += group.length;
  if (first) {
    s.hold = Math.round(k.stop * pow);
    s.slow = k.slow ? Math.round(10 * pow) : 0;
    s.rate = 1 - k.slow / 100;
    emit(s, k, false, pow, contact[0].blocked);
  }
  // 판정 후반에 추가로 닿은 적도 같은 합계에 넣는다. 과거 스냅샷은 수정하지 않는다.
  if (pack && !first) {
    s.fx = s.fx.map((a) =>
      a.fxid === p.serial ? { ...a, count: s.hitCount, dmg: a.dmg + total, blocked: false } : a,
    );
    return;
  }
  if (!contact.length) return;
  if (pack && group.length > 1)
    contact = [{ ...contact[0], count: group.length, dmg: total, blocked: false }];
  for (let [j, c] of contact.entries()) {
    const main = first && j === 0;
    s.fx.push({
      ...c,
      t: s.t,
      pow,
      main,
      fxid: p.serial,
      shake: main ? k.shake : 0,
      zoom: main ? k.zoom : 0,
      ring: main ? k.ring : 0,
      chips: Math.round(Math.min(pack ? 16 : 44, k.chips) * (main ? 1 : 0.23)),
      digits: k.digits,
      mark: k.mark,
      finish,
      stagger: j,
    });
  }
}
function update(s, k, keys, dir) {
  let { p } = s;
  s.t++;
  s.events = [];
  s.sounds = null;
  if (s.t - s.lastHit > 75) s.hits = 0;
  for (let e of s.foes) if (e.flash > 0) e.flash--;
  s.fx = s.fx.filter((a) => s.t - a.t < Math.max(41, a.mark));
  s.trail = s.trail.filter((a) => s.t - a.t < a.life);
  // 화면 효과는 60Hz로 흘러가고, 캐릭터만 히트스톱과 슬로모션의 영향을 받는다.
  let step = true;
  if (s.hold > 0) {
    s.hold--;
    step = s.hold === 0;
  } else if (s.slow > 0) {
    s.slow--;
    s.events.push("slow");
    s.acc += s.rate;
    if (s.acc < 1) step = false;
    else s.acc--;
  } else s.acc = 0;
  if (step) {
    s.motion++;
    if (p.act) {
      p.age++;
      const m = moves[p.act];
      if (p.age >= m.prep + m.active + m.recover) {
        p.act = "";
        p.age = 0;
        p.expires = s.t + 31;
      }
    }
  }
  if (s.queue && s.t > s.queue.end) s.queue = null;
  for (let key of keys) {
    if (!p.act && step) {
      begin(s, k, key, dir);
      s.queue = null;
    } else if (k.buffer) {
      s.queue = { key, end: s.t + k.buffer, dir };
    }
  }
  if (s.queue) {
    s.events.push("buffer");
    // 연속 베기끼리는 회복 마지막 6f를 다음 준비 동작으로 연결한다.
    if (step && p.act.startsWith("z") && p.chain < 3 && s.queue.key === "z") {
      let current = moves[p.act];
      if (p.age >= current.prep + current.active + current.recover - 6) {
        p.act = "";
        p.expires = s.t + 31;
      }
    }
    if (!p.act && step) {
      begin(s, k, s.queue.key, s.queue.dir || dir);
      s.queue = null;
    }
  }
  let m = moves[p.act];
  if (step) {
    if (!m) {
      p.run = !!dir;
      p.squish = 0;
      if (dir) {
        p.dir = dir;
        p.x = clamp(p.x + dir * 3.1, 24, 456);
      }
    } else {
      let a = p.age - m.prep,
        active = a >= 0 && a < m.active,
        dash = p.act === "c";
      if (a === -2) emit(s, k, true, m.power || 0.6, false);
      p.squish =
        k.squash *
        (a < 0 ? (-0.6 * p.age) / m.prep : active ? 0.72 : -0.24 * Math.max(0, 1 - (a - m.active) / 6));
      if (active) {
        if (k.ghost && (dash || a % 2 === 0)) s.trail.push({ t: s.t, p: { ...p }, life: 4 + k.ghost * 2 });
        if (s.trail.length > k.ghost) s.trail = s.trail.slice(-k.ghost);
        let advance = dash ? 92 / m.active : (k.step * m.power) / m.active;
        p.x = clamp(p.x + p.dir * advance, 24, 456);
        if (!dash) strike(s, k, m);
      }
    }
    travel(s);
  }
  s.camera += clamp(clamp(p.x + 35 * p.dir, 120, 360) - s.camera, -5, 5);
  s.smear = k.smear;
  s.phase = !m ? "" : p.age < m.prep ? "준비" : p.age < m.prep + m.active ? "타격" : "회복";
  if (p.act === "c" && s.phase === "타격") s.phase = "이동";
  s.stage = m ? m.name + " " + s.phase : p.run ? "이동" : "";
  if (s.hold) s.events.push("stop");
  if (p.squish || s.foes.some((e) => e.stun && e.sq)) s.events.push("squash");
  if (step && s.phase === "타격" && k.step) s.events.push("step");
  if (m && p.act !== "c" && p.age >= m.prep && p.age < m.prep + k.smear) s.events.push("smear");
  if (s.trail.length) s.events.push("ghost");
  if (step && s.foes.some((e) => e.stun && e.force && !e.dead)) s.events.push("push");
  if (s.foes.some((e) => e.stun && e.tilt)) s.events.push("recoil");
  if (s.foes.some((e) => e.flash)) s.events.push("flash");
  for (let [id, n] of Object.entries({ shake: 13, zoom: 16, ring: 14, mark: 0, chips: 22, digits: 40 })) {
    if (s.fx.some((a) => a[id] && s.t - a.t < (n || a.mark))) s.events.push(id);
  }
}
