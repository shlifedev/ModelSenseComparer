'use strict';
const query = new URLSearchParams(location.search),
  previewPhase = [2, 3].includes(+query.get('phase')) ? +query.get('phase') : 1;
let demo = query.get('demo') === '1',
  debug = false,
  paused = false,
  g,
  p,
  b;
const keys = new Set(),
  inputs = [],
  effects = [],
  ghosts = [];
const read = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem('vesper.' + k)) ?? d;
  } catch {
    return d;
  }
};
function save(k, v) {
  try {
    localStorage.setItem('vesper.' + k, JSON.stringify(v));
  } catch {}
}
const settings = Object.assign({ sound: true, shake: 1, flash: 1 }, read('options', {}));
const seen = read('seen', {}),
  health = [0, 1660, 1920, 2130],
  hpMax = 120;
const names = ['', '낙일의 성채', '끝없는 낙하', '일식의 궤도'];
const tip = [
  '',
  '표시가 빛나는 순간  ·  황금은 K 패링  /  붉은색은 Space 회피',
  'W · S 상승과 하강   /   공중에서 접근해 연격',
  'A · D 궤도 이동   /   검기는 중심을 향해 발사',
];
const baseP = (phase) =>
  phase === 1 ? [389, 606] : phase === 2 ? [418, 513] : [OX - OR * 0.74, OY + OR * 0.6726];
const baseB = (phase) => (phase === 1 ? [1093, 535] : phase === 2 ? [1103, 408] : [OX, OY]);
function reset(phase = previewPhase, quick = false) {
  let from = quick ? phase : max(1, phase - 1),
    [x, y] = baseP(from),
    [u, v] = baseB(from);
  p = {
    x,
    y,
    a: -0.83,
    face: 1,
    hp: hpMax,
    hpBar: hpMax,
    energy: quick ? 45 : 25,
    move: 'idle',
    elapsed: 0,
    dur: 0,
    inv: 0,
    parryCD: 0,
    dashCD: 0,
    combo: 0,
    comboLeft: 0,
    hit: false,
    run: 0,
    walk: 0,
    trail: 0,
    dx: 0,
    dy: 0,
    flash: 0,
  };
  b = {
    x: u,
    y: v,
    hp: phase === from ? health[from] : 0,
    bar: phase === from ? health[from] : 0,
    face: -1,
    hit: 0,
    pattern: 0,
    cd: quick ? 2.25 : 1.55,
    stagger: 0,
    attack: null,
    dash: null,
    recoil: 0,
  };
  g = {
    mode: quick || demo || phase > 1 ? 'fight' : 'ready',
    phase: from,
    age: 0,
    elapsed: 0,
    sim: 0,
    real: 0,
    camera: { x: 800, y: 450, z: 1, roll: 0 },
    shake: 0,
    flash: 0,
    color: '#fff6cc',
    stop: 0,
    slow: 0,
    rate: 1,
    prologue: !quick && phase > 1 ? 0.63 : 0,
    pending: 0,
    shift: null,
    cue: 0,
    msg: null,
    stats: { hits: 0, parries: 0, ult: 0, dodges: 0, damage: 0, times: [] },
    bufferWalk: null,
    auto: { dx: 0, dy: 0, timer: 0 },
    streak: 0,
    streakLeft: 0,
    alert: 0,
    finish: null,
  };
  if (from === 3) orbitPlayer();
  inputs.length = effects.length = ghosts.length = 0;
  keys.clear();
  paused = false;
  score.phase(from);
}
function orbitPlayer() {
  p.x = OX + OR * sin(p.a);
  p.y = OY + OR * cos(p.a);
}
function enqueue(action) {
  if (g.mode === 'won' || g.mode === 'dead' || g.mode === 'ending' || paused || demo) return;
  if (g.mode === 'ready') start();
  if (inputs.some((q) => q.action === action)) {
    const item = inputs.find((q) => q.action === action);
    item.left = 0.32;
    return;
  }
  inputs.push({ action, left: 0.32 });
}
function start() {
  if (g.mode === 'ready') {
    g.mode = 'fight';
    g.age = 0;
    g.cue = 3.6;
  }
}
function enterShift(to) {
  const short = !!seen[to] && !demo;
  g.mode = 'shift';
  g.age = 0;
  g.pending = 0;
  g.shift = {
    to,
    short,
    duration: short ? 1.55 : to === 2 ? 5.7 : 6.3,
    t: 0,
    px: p.x,
    py: p.y,
    bx: b.x,
    by: b.y,
    face: b.face,
    break: false,
    burst: false,
  };
  g.stats.times.push(g.elapsed);
  g.msg = null;
  g.cue = 0;
  g.streakLeft = 0;
  p.move = 'idle';
  p.comboLeft = 0;
  p.inv = 0;
  b.attack = null;
  b.stagger = 0;
  b.hit = 0;
  b.dash = null;
  g.slow = 0;
  score.fx('change');
}
function shiftStep(dt) {
  let s = g.shift,
    t = (s.t = min(1, s.t + dt / s.duration));
  let k = ease((t - 0.17) / 0.74);
  if (!s.break && t >= 0.22) {
    s.break = true;
    impact(12, 0.33, '#ffbe63');
    score.fx('slam');
    burst(b.x, b.y, 64, gold, 650);
    score.phase(s.to);
  }
  if (!s.burst && t > 0.74) {
    s.burst = true;
    burst(p.x, p.y, 37, cyan, 460);
    impact(6, 0.23, '#d2fcff');
    score.fx('warn');
  }
  let [x, y] = baseP(s.to),
    [u, v] = baseB(s.to);
  if (s.to === 3) {
    p.a = -0.83 - 2.26 * (1 - ease((t - 0.33) / 0.61));
    orbitPlayer();
    x = p.x;
    y = p.y;
  }
  p.x = mix(s.px, x, k) + sin(k * PI) * (s.to === 2 ? -104 : 0);
  p.y = mix(s.py, y, k) + sin(k * TAU) * (s.to === 2 ? 115 : -82);
  b.x = mix(s.bx, u, k);
  b.y = mix(s.by, v, k) - sin(k * PI) * 162;
  if (t > 0.52) {
    p.face = 1;
    b.face = -1;
  }
  if (t >= 1) {
    seen[s.to] = true;
    save('seen', seen);
    g.phase = s.to;
    g.shift = null;
    g.mode = 'fight';
    g.age = 0;
    b.hp = b.bar = health[g.phase];
    b.cd = 1.9;
    b.pattern = 0;
    b.dash = null;
    b.recoil = 0;
    p.hp = min(hpMax, p.hp + 37);
    p.energy = min(100, p.energy + 15);
    p.inv = 0.4;
    p.parryCD = p.dashCD = 0;
    g.cue = 4.1;
    g.alert = 0;
  }
}
function skipShift() {
  if (!g.shift?.short) return;
  g.shift.t = 0.999;
  shiftStep(0.01);
}
function impact(shake, flash, color, stop = 0, slow = 0, rate = 1) {
  g.shake = max(g.shake, shake);
  g.flash = max(g.flash, flash);
  g.color = color;
  g.stop = max(g.stop, stop);
  if (slow > g.slow) {
    g.slow = slow;
    g.rate = rate;
  }
}
function message(str, col, dur = 0.82) {
  g.msg = { str, col, dur, left: dur };
}
function burst(x, y, count, col, speed = 370) {
  for (let i = 0; i < count; i++) {
    let a = Math.random() * TAU,
      v = speed * (0.16 + 0.84 * Math.random()),
      life = 0.19 + Math.random() * 0.56;
    effects.push({
      type: 'spark',
      x,
      y,
      vx: v * cos(a),
      vy: v * sin(a),
      life,
      max: life,
      col,
      w: 0.8 + Math.random() * 3,
    });
  }
}
function ring(x, y, col, r, dur = 0.43, type = 'ring', a = 0) {
  effects.push({ type, x, y, col, r, max: dur, life: dur, a });
}
function ageFx(dt) {
  for (let i = effects.length - 1; i >= 0; i--) {
    let e = effects[i];
    e.life -= dt;
    if (e.life < 0) {
      effects.splice(i, 1);
      continue;
    }
    if (e.type === 'spark') {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vy += 384 * dt;
      e.vx *= 1 - dt * 0.82;
    }
  }
  for (let i = ghosts.length - 1; i >= 0; i--) {
    ghosts[i].life -= dt;
    if (ghosts[i].life <= 0) ghosts.splice(i, 1);
  }
}
function moveTo(move, dur) {
  p.move = move;
  p.elapsed = 0;
  p.dur = dur;
  p.hit = false;
}
function drive() {
  const held = (key) => +keys.has(key);
  if (demo) return [g.auto.dx, g.auto.dy];
  let dx = held('KeyD') + held('ArrowRight') - held('KeyA') - held('ArrowLeft'),
    dy = held('KeyS') + held('ArrowDown') - held('KeyW') - held('ArrowUp');
  if (g.bufferWalk) {
    if (!dx && !dy) {
      dx = g.bufferWalk.dx;
      dy = g.bufferWalk.dy;
    }
  }
  return [Math.sign(dx), g.phase === 2 ? Math.sign(dy) : 0];
}
function reach() {
  return (
    g.phase === 3 ||
    (g.phase === 1 && abs(p.x - b.x) <= 242) ||
    (g.phase === 2 && hypot(p.x - b.x, p.y - b.y) <= 264)
  );
}
function translate(dx, dy) {
  if (g.phase === 3) {
    p.a = ang(p.a + dx / OR);
    orbitPlayer();
  } else {
    p.x = clamp(p.x + dx, 107, 1493);
    if (g.phase === 2) p.y = clamp(p.y + dy, 195, 749);
  }
}
function action(a, dx, dy) {
  if (!['idle', 'attack', 'guard'].includes(p.move)) return false;
  if (a === 'dodge' && p.dashCD <= 0) {
    if (!dx && !dy) dx = p.face;
    const l = hypot(dx, dy);
    moveTo('dodge', 0.342);
    p.dashCD = 0.61;
    p.inv = max(p.inv, 0.325);
    p.dx = dx / l;
    p.dy = dy / l;
    g.stats.dodges++;
    score.fx('dodge');
    return true;
  }
  if (a === 'parry' && p.parryCD <= 0 && p.move !== 'guard') {
    moveTo('guard', 0.405);
    p.parryCD = 0.56;
    score.fx('guard');
    return true;
  }
  if (a === 'ult' && p.energy >= 100) {
    const tx = b.x,
      ty = b.y;
    moveTo('ult', 1.03);
    p.energy = 0;
    p.inv = 1.18;
    g.stats.ult++;
    p.dx = p.x;
    p.dy = p.y;
    ring(p.x, p.y, cyan, 290, 0.41, 'draw');
    ring(tx, ty, pale, 195, 0.44, 'draw');
    score.fx('ult');
    impact(3, 0.11, '#aaffff', 0.045, 0.36, 0.52);
    message('성흔 개방', cyan, 1.28);
    return true;
  }
  if (a === 'attack' && p.move === 'idle') {
    p.combo = p.comboLeft > 0 ? (p.combo % 3) + 1 : 1;
    p.comboLeft = 0.85;
    moveTo('attack', [0, 0.345, 0.39, 0.56][p.combo]);
    score.fx('cut', p.combo);
    return true;
  }
  return false;
}
function damageBoss(n, kind) {
  if (g.pending || g.mode !== 'fight') return;
  b.hp = max(0, b.hp - n);
  b.hit = 0.132;
  b.recoil = kind === 'attack' ? 0.18 : 0.45;
  let a = atan2(p.y - b.y, p.x - b.x),
    x = b.x + cos(a) * 76,
    y = b.y + sin(a) * 76;
  g.stats.hits++;
  g.streak = g.streakLeft > 0 ? g.streak + 1 : 1;
  g.streakLeft = 2;
  let heavy = p.combo === 3;
  if (kind === 'attack') {
    p.energy = min(100, p.energy + (heavy ? 6 : 3.7));
    burst(x, y, heavy ? 26 : 12, heavy ? gold : cyan, heavy ? 500 : 301);
    ring(x, y, pale, heavy ? 90 : 48, 0.2, 'glint', a);
    score.fx('hit', p.combo);
    impact(heavy ? 6 : 2.5, heavy ? 0.09 : 0, '#fff3d4', heavy ? 0.079 : 0.035);
  }
  if (b.hp <= 0) {
    g.pending = g.phase + 1;
    b.attack = null;
    g.stop = max(g.stop, 0.15);
    if (g.phase === 3) finish();
  }
}
function parry() {
  moveTo('counter', 0.37);
  p.inv = 0.74;
  p.parryCD = 0.17;
  b.attack = null;
  b.stagger = 1.38;
  b.cd = 1.85;
  p.hp = min(hpMax, p.hp + 5);
  p.energy = min(100, p.energy + 24);
  g.stats.parries++;
  score.fx('parry');
  const x = p.x + (b.x - p.x) * 0.15,
    y = p.y + (b.y - p.y) * 0.15;
  ring(x, y, pale, 410, 0.61, 'parry', atan2(y - b.y, x - b.x));
  ring(x, y, cyan, 268, 0.37);
  burst(x, y, 81, gold, 825);
  burst(x, y, 34, cyan, 600);
  impact(14, 0.42, '#fff8c9', 0.156, 0.52, 0.29);
  message('완벽한 패링', pale, 1.17);
  damageBoss(41, 'parry');
}
function playerStep(dt) {
  let [dx, dy] = drive(),
    l = hypot(dx, dy) || 1;
  for (let k of ['inv', 'parryCD', 'dashCD', 'comboLeft', 'flash']) p[k] = max(0, p[k] - dt);
  if (g.bufferWalk) {
    g.bufferWalk.left -= dt;
    if (g.bufferWalk.left <= 0) g.bufferWalk = null;
  }
  p.elapsed += dt;
  if (p.elapsed >= p.dur && p.move !== 'idle') moveTo('idle', 0);
  if (g.phase !== 3 && p.move !== 'ult' && abs(b.x - p.x) > 7) p.face = Math.sign(b.x - p.x);
  if (g.phase === 3 && dx) p.face = dx;
  for (let a of ['dodge', 'parry', 'ult', 'attack']) {
    let i = inputs.findIndex((q) => q.action === a);
    if ((i >= 0 || (a === 'attack' && !demo && keys.has('KeyJ'))) && action(a, dx, dy)) {
      if (i >= 0) inputs.splice(i, 1);
      break;
    }
  }
  for (let i = inputs.length - 1; i >= 0; i--) {
    inputs[i].left -= dt;
    if (inputs[i].left <= 0) inputs.splice(i, 1);
  }
  let moving = ['idle', 'attack'].includes(p.move) && !!(dx || dy);
  p.run = mix(p.run, moving ? 1 : 0, dt * 17);
  p.walk += dt * p.run * 15;
  if (moving) {
    let speed = (g.phase === 3 ? 434 : 375) * (p.move === 'attack' ? 0.74 : 1);
    translate((dx / l) * dt * speed, (dy / l) * dt * speed);
  }
  let t = p.elapsed / p.dur;
  if (p.move === 'dodge') {
    translate(p.dx * dt * 1000 * (1.26 - t * 0.86), p.dy * dt * 1000 * (1.26 - t * 0.86));
  } else if (p.move === 'ult') {
    if (g.phase !== 3) {
      p.x = mix(p.dx, b.x - p.face * 132, ease(t / 0.48));
      p.y = mix(p.dy, g.phase === 1 ? 606 : b.y, ease(t / 0.48));
    }
    if (t >= 0.46 && !p.hit) {
      p.hit = true;
      for (let j = 0; j < 6; j++)
        ring(b.x, b.y, j % 2 ? pale : cyan, 450, 0.33 + 0.08 * j, 'slash', (PI * j) / 6 + 0.27);
      burst(b.x, b.y, 74, cyan, 695);
      score.fx('slam');
      impact(11, 0.34, '#b3faff', 0.115, 0.35, 0.47);
      damageBoss(132, 'ult');
    }
  } else if (p.move === 'attack') {
    if (g.phase !== 3 && t < 0.36) {
      let distance = hypot(b.x - p.x, b.y - p.y);
      if (distance > 154)
        translate((184 * dt * (b.x - p.x)) / distance, g.phase === 2 ? (184 * dt * (b.y - p.y)) / distance : 0);
    }
    if (!p.hit && t >= [0, 0.255, 0.29, 0.385][p.combo] && t < 0.66 && reach()) {
      p.hit = true;
      damageBoss([0, 12, 16, 26][p.combo], 'attack');
    }
  } else if (p.move === 'hurt' && t < 0.5) translate(-p.face * dt * 355, 0);
  if (['dodge', 'ult', 'counter'].includes(p.move)) {
    p.trail -= dt;
    if (p.trail <= 0) {
      p.trail = 0.036;
      ghosts.push({ x: p.x, y: p.y, a: p.a, face: p.face, life: 0.216 });
    }
  }
}
// All hazards use the same world-space primitives for preview, impact and debug.
// The luminous centre of the knight is the hurt point. Touching an edge is safe.
function contains(z, x = p.x, y = p.y) {
  if (z.type === 'box') return x > z.x && x < z.x + z.w && y > z.y && y < z.y + z.h;
  if (z.type === 'circle') return hypot(x - z.x, y - z.y) < z.r;
  return abs(ang(atan2(x - OX, y - OY) - z.a)) < z.w && hypot(x - OX, y - OY) > z.r;
}
const box = (x, y, w, h) => ({ type: 'box', x, y, w, h });
const sector = (a, w) => ({ type: 'sector', a, w, r: 92 });
const patterns = [
  [],
  ['thrust', 'sweep', 'pillars', 'thrust', 'pillars', 'sweep'],
  ['beam', 'shafts', 'nova', 'beam', 'cross', 'nova', 'shafts'],
  ['trident', 'sun', 'wheel', 'trident', 'wheel', 'sun', 'trident'],
];
const titles = {
  thrust: '관통',
  sweep: '황금 가르기',
  pillars: '불기둥',
  beam: '천공창',
  shafts: '별의 비',
  nova: '성운 폭발',
  cross: '십자 낙인',
  trident: '삼지창',
  wheel: '화염 부채',
  sun: '일식',
};
function telegraph() {
  const pat = patterns[g.phase],
    kind = pat[b.pattern++ % pat.length],
    z = [];
  let wind = 1.15,
    parryable = true;
  b.face = p.x < b.x ? -1 : 1;
  const d = b.face;
  switch (kind) {
    case 'thrust':
      z.push(box(b.x + (d < 0 ? -858 : -66), 481, 924, 197));
      wind = 1.05;
      break;
    case 'sweep':
      z.push(box(b.x - 475, 478, 950, 200));
      wind = 1.29;
      break;
    case 'pillars':
    case 'shafts':
      for (let i = -3; i <= 3; i++)
        z.push(box(p.x - 96 + 362 * i, kind === 'pillars' ? 125 : 0, 192, kind === 'pillars' ? 549 : 900));
      wind = 1.36;
      parryable = false;
      break;
    case 'beam':
      z.push(box(-200, p.y - 91, 2000, 182));
      wind = 1;
      break;
    case 'nova':
      z.push({ type: 'circle', x: p.x, y: p.y, r: 200 });
      break;
    case 'cross':
      z.push(box(p.x - 88, -80, 176, 1060), box(-200, p.y - 80, 2000, 160));
      parryable = false;
      wind = 1.29;
      break;
    case 'trident':
    case 'wheel':
      let n = kind === 'trident' ? 3 : 5;
      for (let i = 0; i < n; i++) z.push(sector(p.a + (TAU * i) / n, n === 3 ? 0.5 : 0.34));
      wind = n === 3 ? 0.97 : 1.2;
      parryable = n === 3;
      break;
    case 'sun':
      z.push({ type: 'circle', x: OX, y: OY, r: 399 });
      wind = 1.23;
      break;
  }
  b.attack = { kind, z, wind, remain: wind, parryable, fired: false, signal: false };
  score.fx('warn', !parryable);
}
function resolve(a) {
  a.fired = true;
  const touched = a.z.some((z) => contains(z));
  if (touched && p.inv <= 0 && a.parryable && p.move === 'guard' && p.elapsed <= 0.245) {
    parry();
    return;
  }
  score.fx('slam');
  impact(5, 0.065, '#ff9743');
  if (touched && p.inv <= 0) {
    const n = a.parryable ? 19 : 25;
    p.hp = max(0, p.hp - n);
    p.inv = 1.05;
    p.flash = 0.29;
    g.stats.damage += n;
    moveTo('hurt', 0.29);
    g.streakLeft = 0;
    burst(p.x, p.y, 33, '#ff503b', 531);
    impact(8, 0.26, '#ff3421', 0.076);
    score.fx('hurt');
    message(
      titles[a.kind] + '   −' + n + '   ·   ' + (a.parryable ? '패링 또는 회피' : '회피 전용'),
      '#ffaea0',
      1.28
    );
    if (!p.hp) {
      g.mode = 'dead';
      g.age = 0;
      g.stop = 0;
      score.fx('death');
    }
  } else if (touched && p.move === 'dodge') {
    p.energy = min(100, p.energy + 9);
    ring(p.x, p.y, cyan, 119);
    message('간파', cyan, 0.59);
    impact(2, 0.02, '#afffff', 0, 0.22, 0.52);
  }
}
function bossStep(dt) {
  b.stagger = max(0, b.stagger - dt);
  b.hit = max(0, b.hit - dt);
  b.recoil = max(0, b.recoil - dt);
  if (b.attack) {
    const a = b.attack;
    a.remain -= dt;
    if (!a.signal && a.remain <= 0.225) {
      a.signal = true;
      if (a.parryable) score.fx('ready');
    }
    if (!a.fired && a.remain <= 0) resolve(a);
    if (a.remain < -0.4) {
      b.attack = null;
      b.cd = [0, 1.72, 1.45, 1.23][g.phase];
      // Cross the arena in the recovery after a large spell. The flight does no damage.
      if (g.phase !== 3 && !a.parryable) {
        let side = b.x > 800 ? -1 : 1;
        b.dash = {
          x: b.x,
          y: b.y,
          u: clamp(p.x + side * 615, 325, 1275),
          v: g.phase === 2 ? 878 - b.y : b.y,
          t: 0,
        };
        burst(b.x, b.y, 22, gold, 447);
        score.fx('dodge');
      }
    }
    return;
  }
  b.cd -= dt;
  if (b.stagger > 0) return;
  if (b.dash) {
    let d = b.dash;
    d.t = min(1, d.t + dt / 0.78);
    let k = ease(d.t);
    b.x = mix(d.x, d.u, k);
    b.y = mix(d.y, d.v, k);
    if (abs(p.x - b.x) > 41) b.face = Math.sign(p.x - b.x);
    if (d.t === 1) b.dash = null;
    return;
  }
  if (g.phase < 3) {
    if (abs(b.x - p.x) > 12) b.face = Math.sign(p.x - b.x);
    let gap = abs(p.x - b.x),
      d = b.face;
    if (g.phase === 1) {
      let target = clamp(p.x - d * 272, 232, 1368);
      if (gap < 96 && b.cd > 1.12) target = clamp(b.x - d * 444, 262, 1338);
      b.x += clamp(target - b.x, -215 * dt, 215 * dt);
    } else {
      let target = clamp(p.x - d * 228, 250, 1350);
      b.x += clamp(target - b.x, -202 * dt, 202 * dt);
      b.y += clamp(439 + sin(g.sim * 1.21) * 171 - b.y, -212 * dt, 212 * dt);
    }
  }
  if (b.cd <= 0) telegraph();
}
// Autoplay only submits ordinary actions and movement. It never writes combat stats.
function pilot(dt) {
  const ai = g.auto,
    a = b.attack;
  ai.timer -= dt;
  ai.dx = ai.dy = 0;
  function press(action) {
    if (!inputs.some((q) => q.action === action)) inputs.push({ action, left: 0.15 });
  }
  if (g.phase === 3) ai.dx = sin(g.sim * 1.47) > 0.08 ? 1 : -1;
  else {
    if (abs(p.x - b.x) > 159) ai.dx = Math.sign(b.x - p.x);
    if (g.phase === 2 && abs(p.y - b.y) > 42) ai.dy = Math.sign(b.y - p.y);
  }
  if (a && !a.fired) {
    const danger = a.z.some((z) => contains(z));
    if ((g.phase === 3 && a.parryable) || (g.phase === 2 && a.kind === 'nova')) {
      ai.dx = 0;
      ai.dy = 0;
    }
    if (danger && a.remain < 0.143) {
      if (a.parryable && b.pattern % 6 !== 4) press('parry');
      else {
        if (!ai.dx) ai.dx = p.x > 800 ? -1 : 1;
        press('dodge');
      }
      return;
    }
    if (a.remain < 0.255) return;
  }
  if (p.energy >= 100 && p.move === 'idle' && (!a || a.fired)) press('ult');
  else if (reach() && p.move === 'idle' && ai.timer <= 0) {
    press('attack');
    ai.timer = 0.46;
  }
}
function finish() {
  g.mode = 'ending';
  g.age = 0;
  g.pending = 0;
  g.msg = null;
  g.cue = 0;
  b.attack = null;
  g.stats.times.push(g.elapsed);
  g.finish = { px: p.x, py: p.y, a: p.a, hit: false, split: false };
  impact(13, 0.36, '#fff5cc', 0.27);
  score.fx('parry');
}
function finale() {
  let f = g.finish,
    t = g.age;
  let k = ease((t - 0.18) / 1.39),
    l = out((t - 1.59) / 0.34);
  p.x = mix(f.px, 555, k) + l * 501;
  p.y = mix(f.py, 668, k) - sin(k * PI) * 188 - l * 409;
  p.a = mix(f.a, -0.81, k) + l * 3.14;
  p.face = 1;
  let landing = ease((t - 2.8) / 2.48);
  p.a = mix(p.a, TAU, landing);
  p.x += sin(PI * landing) * 164;
  p.y += landing * 463;
  if (t >= 1.63 && !f.hit) {
    f.hit = true;
    score.fx('end');
    impact(24, 0.85, '#fffdde', 0.287);
    ring(OX, OY, pale, 1450, 1.36, 'slash', -0.682);
    ring(OX, OY, cyan, 844, 1.02, 'parry', -0.682);
    burst(OX, OY, 181, gold, 1000);
    burst(OX, OY, 87, cyan, 750);
  }
  if (t >= 2.89 && !f.split) {
    f.split = true;
    score.phase(4);
    score.fx('change');
    impact(15, 0.5, '#ffda99');
    burst(OX, OY, 237, pale, 952);
    ring(OX, OY, gold, 925, 1.43);
  }
  if (t > 5.64) {
    g.mode = 'won';
    g.age = 0;
  }
}
function cameraStep(dt) {
  const cam = g.camera,
    sh = g.shift,
    a = b.attack;
  let x = 800,
    y = 450,
    z = 1,
    roll = 0;
  if (g.mode === 'fight' && g.phase !== 3 && !g.prologue) {
    x = clamp((p.x + b.x) * 0.5, 562, 1038);
    y = g.phase === 2 ? clamp((p.y + b.y) * 0.5, 387, 530) : 477;
    z = 1.04 + clamp(1 - abs(b.x - p.x) / 840) * 0.1;
    // Keep both combatants inside the crop even when they run to opposite edges.
    let reachX = 725 / z;
    if (abs(p.x - b.x) > reachX * 2) {
      z = 1;
      x = 800;
    } else x = clamp(x, max(p.x, b.x) - reachX, min(p.x, b.x) + reachX);
    if (g.phase === 2) y = clamp(y, p.y - 319, p.y + 259);
  }
  if (sh) {
    let k = sin(PI * sh.t) ** 2;
    x = mix(x, b.x, 0.36 * k);
    y -= 51 * k;
    z += 0.34 * k + 0.27 * sin(sh.t * TAU) ** 4;
    roll = sin(sh.t * TAU) * k * (sh.to === 2 ? 0.19 : -0.28);
  }
  if (p.move === 'ult' && g.mode === 'fight') {
    z += 0.11 * sin((PI * p.elapsed) / p.dur);
    x = mix(x, b.x, 0.16);
  }
  if (p.move === 'counter' && g.mode === 'fight') {
    z += 0.14;
    x = mix(x, p.x, 0.23);
    y = mix(y, p.y, 0.17);
  }
  if (g.mode === 'ending') {
    let k = ease(g.age / 0.74) - ease((g.age - 1.57) / 1.43);
    z = 1 + 0.67 * k;
    x -= 69 * k;
    y += 27 * k;
    roll = -0.102 * k;
  }
  const f = 1 - Math.exp(-dt * (sh || g.mode === 'ending' ? 8 : 5));
  cam.x = mix(cam.x, x, f);
  cam.y = mix(cam.y, y, f);
  cam.z = mix(cam.z, z, f);
  cam.roll = mix(cam.roll, roll, f);
}
function step(real) {
  if (paused) return;
  g.real += real;
  if (g.mode === 'fight' || g.mode === 'shift') g.elapsed += real;
  g.flash = max(0, g.flash - real * 2.45);
  g.shake = max(0, g.shake - real * 37);
  if (g.msg && (g.msg.left -= real) <= 0) g.msg = null;
  if (g.stop > 0) {
    g.stop = max(0, g.stop - real);
    return;
  }
  if (g.pending) enterShift(g.pending);
  const inTransition = g.mode === 'shift';
  let dt = real;
  if (g.slow > 0) {
    g.slow -= real;
    dt *= g.rate;
  }
  g.sim += dt;
  g.age += dt;
  if (g.mode === 'fight') {
    if (g.prologue > 0) {
      g.prologue -= dt;
      if (g.prologue <= 0) enterShift(previewPhase);
    } else {
      g.cue = max(0, g.cue - dt);
      g.streakLeft = max(0, g.streakLeft - dt);
      if (demo) pilot(dt);
      playerStep(dt);
      if (!g.pending && g.mode === 'fight') bossStep(dt);
    }
  } else if (g.mode === 'shift') shiftStep(dt);
  else if (g.mode === 'ending') finale();
  else if (g.mode === 'dead' && g.age > 1.32) {
    reset(g.phase, true);
    return;
  }
  b.bar = max(b.hp, b.bar - dt * health[g.phase] * 0.33);
  p.hpBar = max(p.hp, p.hpBar - dt * 67);
  ageFx(g.mode === 'ending' && g.age < 2.8 ? dt * 0.36 : dt);
  // Hand back the last cinematic pose verbatim. Follow resumes with the first playable tick.
  if (!inTransition || g.mode === 'shift') cameraStep(dt);
}
