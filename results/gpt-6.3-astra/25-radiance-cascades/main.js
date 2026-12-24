'use strict';
const $ = (id) => document.getElementById(id);
const icons = {
  pad: '<path d="M7 5h10c2 0 3 2 4 6l1 6c0 3-3 4-5 1l-2-2H9l-2 2c-2 3-5 2-5-1l1-6q1-6 4-6Z M6 11h5M8.5 8.5v5M15 12h.1M18 9h.1"/>',
  brush: '<path d="m10 12 8-9q3-2 3 1l-7 11Z M10 12q-4 0-4 4c0 2-2 3-4 3q9 5 12-4"/>',
  layers: '<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3zM17 10l5 5M22 10l-5 5"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
  help: '<circle cx="12" cy="12" r="9.25"/><path d="M9.5 9a2.6 2.6 0 1 1 4 2.3Q12 12 12 14M12 17h.01"/>',
  run: '<path d="M6 4v16l14-8Z"/>',
  stop: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
  reset: '<path d="M3 11A9 9 0 1 1 5 18M3 4v7h7"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  undo: '<path d="m8 4-5 5 5 5M3 9h11q7 0 7 6t-7 6"/>',
  trash: '<path d="M3 6h18M9 3h6M5 6l1 15h12l1-15M10 10v7M14 10v7"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
  wall: '<path d="M2 4h20v16H2zM2 9h20M2 15h20M12 4v5m0 6v5M7 9v6m10-6v6"/>',
  eraser: '<path d="m3 13 11-11 8 8-11 11H8l-5-5zM8 8l8 8M11 21h11"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 6-6"/>',
  flame:
    '<path stroke="none" fill="currentColor" d="M11 1h3v4h3v4h2v3h2v6h-3v3h-3v2H8v-2H5v-3H3V9h2V7h2v5h2V6h2Z"/><path stroke="none" fill="#fff4dd" d="M11 11h2v3h2v3h1v3h-2v2h-4v-2H8v-4h2v-2h1z"/>',
};
const icon = (n) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  icons[n] +
  '</svg>';
document.querySelectorAll('[data-i]').forEach((el) => {
  el.insertAdjacentHTML('afterbegin', icon(el.dataset.i));
  if (el.title) el.setAttribute('aria-label', el.title);
});
const canvas = $('screen'),
  query = new URLSearchParams(location.search);
let gpu;
function failure(e) {
  console.error(e);
  $('error').hidden = false;
  $('error').textContent = '화면을 그리지 못했어요. ' + e.message;
}
try {
  gpu = buildLight(canvas);
} catch (e) {
  failure(e);
  throw e;
}
canvas.addEventListener('webglcontextlost', () => failure(Error('GPU 연결이 끊겼어요. 새로고침해 주세요.')));
let mode = 'play',
  previous = 'play',
  demo = query.has('demo'),
  finished = false,
  version = 0;
let player,
  level,
  keys = new Set(),
  waypoints = [],
  goalKey = '',
  tipTimer,
  now = 0;
const stageNames = ['잿불의 전당', '그림자 회랑', '황금 광맥', '쌍둥이 제단', '새벽의 문'];
const hints = [
  '붉은 빛으로 봉인을 밝히세요',
  '초록빛으로 봉인을 밝히고 그림자를 피하세요',
  '초록 광석에 붉은 빛을 더해 노란빛을 만드세요',
  '초록과 파랑 봉인을 모두 밝히세요',
  '광석과 횃불을 섞어 두 봉인을 밝히세요',
];
const hues = ['#ff534a', '#48ffac', '#5094ff', '#ffd351', '#fc75ff'];
function room(n) {
  const walls = [
    [0, 0, 480, 44],
    [0, 228, 480, 42],
    [0, 0, 27, 270],
    [453, 0, 27, 270],
  ];
  walls.push(
    ...[
      [
        [123, 81, 28, 23],
        [299, 81, 28, 23],
        [123, 186, 28, 23],
        [299, 186, 28, 23],
      ],
      [
        [136, 47, 24, 85],
        [207, 174, 27, 52],
        [273, 108, 27, 32],
        [355, 189, 25, 22],
      ],
      [
        [105, 181, 26, 28],
        [166, 91, 26, 28],
        [253, 145, 26, 81],
        [345, 71, 27, 32],
      ],
      [
        [118, 111, 26, 50],
        [210, 53, 28, 44],
        [211, 184, 28, 42],
        [313, 115, 27, 43],
      ],
      [
        [141, 55, 27, 42],
        [141, 177, 27, 48],
        [228, 100, 25, 60],
        [316, 59, 25, 35],
        [316, 192, 25, 26],
      ],
    ][n]
  );
  const lamps = [];
  const torch = (x, y) => lamps.push({ x, y, r: 4, color: '#ff9020', kind: 'torch' });
  const crystal = (x, y, color, r = 6) => lamps.push({ x, y, r, color, kind: 'crystal' });
  for (const x of [126, 354]) torch(x, 45);
  torch(35, 134);
  torch(435, 200);
  const ca = ['#24f6ed', '#4676ff', '#32d1ff', '#b647ff', '#44e8fc'][n];
  const cb = ['#ad45ff', '#f3479e', '#ff476b', '#3aacff', '#ff658c'][n];
  crystal(56, 65, ca, 7);
  crystal(68, 204, cb, 8);
  crystal(418, 62, cb, 7);
  crystal(392, 211, ca, 7);
  if (n === 0) {
    torch(204, 220);
    torch(277, 219);
  }
  if (n === 1) {
    crystal(174, 76, '#7045ff');
    torch(258, 213);
  }
  if (n === 2) {
    crystal(183, 193, '#5a76ff');
    torch(219, 49);
  }
  if (n === 3) {
    torch(172, 212);
    crystal(291, 69, '#fc3966');
  }
  if (n === 4) {
    torch(226, 218);
    torch(253, 53);
  }
  const seals = [
    [[353, 142, 0]],
    [[353, 127, 1]],
    [[331, 145, 3]],
    [
      [179, 82, 1],
      [357, 181, 2],
    ],
    [
      [176, 129, 4],
      [359, 134, 3],
    ],
  ][n].map(([x, y, c]) => {
    const channels = c < 3 ? [c] : c === 3 ? [0, 1] : [0, 2];
    const redOre = n === 4 && c === 3;
    if (c > 2) crystal(x + 17, y - 5, redOre ? '#ff1206' : c === 3 ? '#05ff24' : '#142eff', 5);
    return { x, y, channels, torch: redOre ? 1 : channels[0], color: hues[c], lit: false, charge: 0 };
  });
  const enemies = [
    [],
    [[225, 74]],
    [[185, 132]],
    [
      [250, 134],
      [388, 123],
    ],
    [
      [204, 56],
      [285, 210],
      [395, 118],
    ],
  ][n].map(([x, y]) => ({ x, y, frozen: false }));
  return { index: n, walls, lamps, seals, enemies, unlocked: false };
}
let sound = false,
  ac;
function tone(hz, len = 0.15, delay = 0, volume = 0.055) {
  if (!sound) return;
  const a = ac.createOscillator(),
    v = ac.createGain(),
    t = ac.currentTime + delay;
  a.type = 'triangle';
  a.frequency.value = hz;
  v.gain.setValueAtTime(0.001, t);
  v.gain.exponentialRampToValueAtTime(volume, t + 0.012);
  v.gain.exponentialRampToValueAtTime(0.0001, t + len);
  a.connect(v);
  v.connect(ac.destination);
  a.start(t);
  a.stop(t + len);
}
$('audio').onclick = () => {
  ac ??= new AudioContext();
  ac.resume();
  sound = !sound;
  $('audio').innerHTML = icon(sound ? 'sound' : 'mute');
  $('audio').title = sound ? '소리 끄기 (M)' : '소리 켜기 (M)';
  $('audio').setAttribute('aria-label', $('audio').title);
  tone(480);
  tone(720, 0.25, 0.11);
};
$('help').onclick = () => {
  keys.clear();
  $('manual').showModal();
};
$('dismiss').onclick = () => $('manual').close();
function tip(text, duration = 1600) {
  clearTimeout(tipTimer);
  $('tip').textContent = text;
  $('tip').hidden = false;
  tipTimer = setTimeout(() => ($('tip').hidden = true), duration);
}
function buttonSet(id, names, onselect) {
  names.forEach((text, i) => {
    const b = document.createElement('button');
    b.innerHTML = text;
    b.onclick = () => onselect(i);
    $(id).append(b);
  });
}
function activate(id, k) {
  [...$(id).children].forEach((b, i) => {
    b.classList.toggle('active', k === i);
    b.setAttribute('aria-pressed', k === i);
  });
}
function toggleFlame() {
  endBot();
  player.on = !player.on;
  $('torches').classList.toggle('off', !player.on);
  $('toggle').textContent = player.on ? '횃불 끄기' : '횃불 켜기';
  tone(player.on ? 600 : 250);
}
$('toggle').onclick = toggleFlame;
function torchColor(i) {
  $('toggle').textContent = '횃불 끄기';
  player.channel = i;
  player.on = true;
  activate('torches', i);
  $('torches').classList.remove('off');
}
buttonSet(
  'torches',
  [1, 2, 3].map((n) => icon('flame') + n),
  (i) => {
    endBot();
    torchColor(i);
    tone(300 + 100 * i);
  }
);
[...$('torches').children].forEach((b, i) => {
  b.style.setProperty('--c', hues[i]);
  b.title = ['빨강', '초록', '파랑'][i] + ' (' + (i + 1) + ')';
  b.setAttribute('aria-label', b.title);
});
function refreshGame() {
  const n = level.index;
  $('roomId').textContent = '0' + (n + 1);
  $('roomTitle').textContent = stageNames[n];
  const left = level.seals.filter((s) => !s.lit);
  $('mission').textContent = level.unlocked
    ? '오른쪽 문으로 이동하세요'
    : hints[n] + (level.seals.length > 1 ? '  (' + (2 - left.length) + '/2)' : '');
  document.documentElement.style.setProperty('--gem', left.length ? left[0].color : '#70ffc4');
  $('demo').innerHTML = icon(demo ? 'stop' : 'run') + (demo ? '시연 중지' : '자동 시연');
  $('demo').classList.toggle('active', demo);
}
function start(n) {
  version++;
  finished = false;
  $('result').hidden = true;
  $('tip').hidden = true;
  level = room(n);
  player = { x: 80, y: 143, face: 1, on: true, channel: 0, moving: false };
  waypoints = [];
  goalKey = '';
  keys.clear();
  paintDungeon(level);
  gpu.setWorld(rock.canvas);
  gpu.setArt(decor.canvas);
  torchColor(0);
  refreshGame();
}
function endBot() {
  if (!demo) return;
  demo = false;
  waypoints = [];
  goalKey = '';
  refreshGame();
}
$('demo').onclick = () => {
  if (demo) endBot();
  else {
    demo = true;
    start(0);
  }
};
$('again').onclick = () => {
  demo = false;
  start(0);
};
$('reset').onclick = () => start(level.index);
function canWalk(x, y, r = 6) {
  for (const [a, b, w, h] of level.walls) {
    if (x > a - r && x < a + w + r && y > b - r && y < b + h + r) return false;
  }
  return true;
}
// Mouse navigation and the demo share a four-pixel path grid and collision rules.
function pathTo(x, y) {
  const nx = W / 4,
    ny = Math.floor(H / 4),
    count = nx * ny;
  const prev = new Int32Array(count).fill(-1),
    q = new Int32Array(count);
  const origin = Math.round(player.x / 4) + nx * Math.round(player.y / 4);
  let seek = 0,
    end = 1,
    best = origin,
    dist = 1e9;
  q[0] = origin;
  prev[origin] = origin;
  while (seek < end) {
    const a = q[seek++],
      ax = (a % nx) * 4,
      ay = Math.floor(a / nx) * 4;
    const d = (x - ax) ** 2 + (y - ay) ** 2;
    if (d < dist) {
      best = a;
      dist = d;
    }
    if (d <= 6) break;
    for (const off of [1, -1, nx, -nx]) {
      const b = a + off;
      if (prev[b] !== -1 || !canWalk((b % nx) * 4, Math.floor(b / nx) * 4, 7)) continue;
      prev[b] = a;
      q[end++] = b;
    }
  }
  const route = [];
  for (let j = best; j !== origin; j = prev[j]) route.push([(j % nx) * 4, Math.floor(j / nx) * 4]);
  return route.reverse();
}
function sensors() {
  const v = new Float32Array(16).fill(-50);
  [...level.seals, ...level.enemies].forEach((s, i) => {
    v[i * 2] = Math.floor(s.x);
    v[i * 2 + 1] = Math.floor(s.y);
  });
  return v;
}
function brightness(rgb) {
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
function matches(rgb, ch) {
  const wanted = Math.min(...ch.map((i) => rgb[i]));
  const rest = Math.max(...rgb.map((n, i) => (ch.includes(i) ? 0 : n)));
  return wanted >= 0.63 && wanted - rest > 0.18;
}
function decode(bytes, i) {
  return [bytes[4 * i] / 255, bytes[4 * i + 1] / 255, bytes[4 * i + 2] / 255];
}
function stopsEnemy(c) {
  return brightness(c) >= 0.32 || Math.max(...c) >= 0.56;
}
function applyLight(bytes) {
  let idx = 0;
  for (const s of level.seals) {
    const c = decode(bytes, idx++);
    s.power = matches(c, s.channels);
  }
  for (const e of level.enemies) {
    const c = decode(bytes, idx++);
    e.frozen = stopsEnemy(c);
  }
}
function stepGame(dt) {
  if (demo) {
    const k = level.seals.findIndex((s) => !s.lit),
      s = level.seals[k];
    if (goalKey !== k) {
      goalKey = k;
      if (s) torchColor(s.torch);
      waypoints = pathTo(s ? s.x - 22 : 430, s ? s.y + 15 : 146);
    }
    if (s && waypoints.length < 9) player.face = 1;
  }
  const down = (a, b) => Number(keys.has(a) || keys.has(b));
  let dx = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft');
  let dy = down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp');
  const speed = dt * (demo ? 106 : 86);
  const oldX = player.x,
    oldY = player.y;
  if (dx || dy) {
    waypoints = [];
    goalKey = '';
    const k = speed / Math.hypot(dx, dy);
    if (canWalk(player.x + dx * k, player.y)) player.x += dx * k;
    if (canWalk(player.x, player.y + dy * k)) player.y += dy * k;
  } else {
    let budget = speed;
    while (budget > 0 && waypoints.length) {
      const [x, y] = waypoints[0],
        d = Math.hypot(x - player.x, y - player.y),
        f = Math.min(1, budget / Math.max(d, 0.0001));
      const a = player.x + (x - player.x) * f,
        b = player.y + (y - player.y) * f;
      if (!canWalk(a, b)) {
        waypoints = [];
        goalKey = '';
        break;
      }
      player.x = a;
      player.y = b;
      budget -= d;
      if (f === 1) waypoints.shift();
    }
  }
  player.moving = oldX !== player.x || oldY !== player.y;
  if (oldX !== player.x) player.face = Math.sign(player.x - oldX);
  if ((demo || goalKey === 'faceRight') && waypoints.length < 6) player.face = 1;
  if (!demo && !waypoints.length) goalKey = '';
  for (const s of level.seals) {
    if (s.lit) continue;
    s.charge = Math.max(0, s.charge + dt * (s.power ? 1.75 : -0.65));
    if (s.charge >= 1) {
      s.lit = true;
      tone(523, 0.35);
      tone(659, 0.3, 0.11);
      tone(784, 0.45, 0.22);
      level.unlocked = level.seals.every((a) => a.lit);
      gateLight(level);
      gpu.setWorld(rock.canvas, false);
      refreshGame();
    }
  }
  for (const e of level.enemies) {
    if (e.frozen) continue;
    const dx = player.x - e.x,
      dy = player.y - e.y,
      d = Math.hypot(dx, dy);
    if (d < 10) {
      start(level.index);
      tip('그림자에 붙잡혔어요. 빛을 비춰 멈추세요.');
      tone(90, 0.48);
      return;
    }
    const a = e.x + (dx / d) * dt * 19,
      b = e.y + (dy / d) * dt * 19;
    if (canWalk(a, e.y, 5)) e.x = a;
    if (canWalk(e.x, b, 5)) e.y = b;
  }
  if (Math.hypot(player.x - 431, player.y - 146) < 17) {
    if (level.unlocked) {
      if (level.index === 4) {
        finished = true;
        $('result').hidden = false;
        [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.6, i * 0.15));
      } else {
        start(level.index + 1);
        tone(330, 0.2);
        tone(523, 0.32, 0.15);
      }
    } else if ($('tip').hidden) tip('먼저 방의 봉인을 풀어야 해요.');
  }
}
function gameLight() {
  const { x, y, face, on, channel } = player;
  gpu.frame([Math.round(x) + 12 * face + 0.5, Math.round(y) - 14.5, on ? 6.7 : 0], fireRGB[channel]);
}
function runGame(dt) {
  gpu.poll();
  if (!$('manual').open && !finished) stepGame(dt);
  paintActors(level, player, now);
  gameLight();
  const at = sensors(),
    stamp = version;
  gpu.sample(at, (data) => {
    if (stamp === version) applyLight(data);
  });
  gpu.draw(fx.canvas, false, at, level.seals.length);
}

const colors = ['#fff2cd', '#ff360d', '#ffad14', '#18ff61', '#06dbff', '#284bff', '#9922ff', '#ff218e'];
const materials = ['#949298', '#931f19', '#985315', '#168544', '#197685', '#243690', '#592991', '#941749'];
const presets = ['별의 신전', '프리즘', '빛의 숲', '네온 미로'];
function strokeLine(ax, ay, bx, by, r, c) {
  const n = Math.max(1, Math.ceil(Math.hypot(ax - bx, ay - by)));
  for (let i = 0; i <= n; i++)
    disc(Math.round(ax + ((bx - ax) * i) / n), Math.round(ay + ((by - ay) * i) / n), r, c);
}
function preset(ctx, n) {
  g = ctx;
  g.clearRect(0, 0, W, H);
  const wall = '#595170';
  if (n === 0) {
    // A ruined temple with apertures between its buttresses.
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6,
        dx = Math.cos(a),
        dy = Math.sin(a);
      const radius = i % 2 ? 88 : 71;
      const x = 240 + radius * dx,
        y = 135 + radius * dy;
      strokeLine(x - dy * 13, y + dx * 13, x + dy * 13, y - dx * 13, 4, i % 2 ? materials[4] : materials[6]);
      if (!(i % 2)) disc(Math.round(240 + dx * 104), Math.round(135 + dy * 104), 4, '#9138ff');
    }
    for (const side of [-1, 1]) {
      for (const offset of [0, 72, 144, 216]) {
        const x = 240 + side * 163,
          y = 27 + offset;
        diamond(x, y, 17, wall, true);
        diamond(x, y, 10, materials[4], true);
        diamond(x, y, 5, '#1ef9ff', true);
      }
      rect(240 + side * 210, 25, 6, 220, '#17bfff');
      for (const y of [60, 206]) rect(240 + side * 206 - 15, y, 38, 7, wall);
    }
    diamond(240, 135, 26, '#ff7516', true);
    diamond(240, 135, 20, wall, true);
    diamond(240, 135, 12, '#ffcc65', true);
    for (const sign of [-1, 1]) for (const sy of [-1, 1]) disc(240 + sign * 112, 135 + sy * 85, 8, '#ff3377');
  } else if (n === 1) {
    for (const [x, y, c] of [
      [114, 135, '#fa2906'],
      [238, 72, '#153bff'],
      [353, 156, '#05ff64'],
    ]) {
      disc(x, y, 15, c);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      disc(Math.round(237 + Math.cos(a) * 55), Math.round(152 + Math.sin(a) * 54), 8, wall);
    }
    for (const side of [-1, 1]) {
      const x = side < 0 ? 48 : 430;
      strokeLine(x, 60, x, 210, 5, side < 0 ? materials[1] : materials[3]);
      strokeLine(x, 60, x - side * 70, 28, 5, materials[6]);
      strokeLine(x, 210, x - side * 70, 243, 5, materials[2]);
    }
    strokeLine(176, 245, 302, 245, 4, '#ffd446');
  } else if (n === 2) {
    const rd = randomStream(998);
    for (let i = 0; i < 150; i++) {
      const x = Math.floor(rd() * W),
        y = Math.floor(rd() * H);
      disc(x, y, 2 + Math.floor(rd() * 6), materials[i % 2 ? 4 : 0]);
    }
    for (let i = 0; i < 27; i++) {
      const x = Math.floor(rd() * W),
        y = Math.floor(rd() * H);
      disc(x, y, 3 + Math.floor(rd() * 4), [colors[2], colors[4], colors[3]][i % 3]);
    }
  } else {
    for (let j = 0; j < 4; j++) {
      const c = [colors[7], colors[5], colors[4], colors[2]][j];
      const x = 34 + j * 113;
      for (let i = 0; i < 4; i++) {
        const y = 36 + i * 66;
        rect(x, y, 80, 7, wall);
        rect(x + (i % 2 ? 0 : 73), y, 7, 35, wall);
        rect(x + (i % 2 ? 22 : 12), y + 15, 45, 4, c);
      }
      rect(x + 92, 65, 5, 145, materials[(j + 4) % 8]);
    }
  }
}
const sand = bitmap(),
  historyStack = [];
let brush = 0,
  ink = 2,
  presetIndex = 0,
  pointer = null,
  drawing = null,
  changed = false,
  resetHistory = true;
preset(sand, 0);
function storeUndo() {
  historyStack.push([sand.getImageData(0, 0, W, H), presetIndex]);
  if (historyStack.length > 25) historyStack.shift();
  $('undo').disabled = false;
}
function dirty(k = -1, reset = true) {
  changed = true;
  resetHistory ||= reset;
  presetIndex = k;
  activate('presets', k);
}
buttonSet('presets', presets, (k) => {
  storeUndo();
  preset(sand, k);
  dirty(k);
});
buttonSet(
  'inks',
  colors.map(() => ''),
  (k) => {
    ink = k;
    activate('inks', k);
  }
);
[...$('inks').children].forEach((b, i) => {
  b.style.setProperty('--c', colors[i]);
  b.title = ['흰색', '빨강', '주황', '초록', '하늘', '파랑', '보라', '분홍'][i];
  b.setAttribute('aria-label', b.title);
});
activate('inks', ink);
activate('presets', 0);
$('undo').disabled = true;
[...$('brush').children].forEach(
  (b, i) =>
    (b.onclick = () => {
      brush = i;
      activate('brush', i);
      $('inks').style.opacity = i === 2 ? 0.38 : 1;
    })
);
$('undo').onclick = () => {
  if (!historyStack.length) return;
  const [data, k] = historyStack.pop();
  sand.putImageData(data, 0, 0);
  dirty(k);
  $('undo').disabled = !historyStack.length;
};
$('clear').onclick = () => {
  storeUndo();
  sand.clearRect(0, 0, W, H);
  dirty();
};
$('size').oninput = () => (document.querySelector('output').value = $('size').value);
function pos(e) {
  const r = canvas.getBoundingClientRect();
  return [Math.floor(((e.clientX - r.left) * W) / r.width), Math.floor(((e.clientY - r.top) * H) / r.height)];
}
function paintPoint(point) {
  g = sand;
  const erase = brush === 2 || drawing.erase;
  g.globalCompositeOperation = erase ? 'destination-out' : 'source-over';
  strokeLine(
    ...drawing.last,
    ...point,
    Math.floor(+$('size').value / 2),
    brush === 1 ? materials[ink] : colors[ink]
  );
  g.globalCompositeOperation = 'source-over';
  drawing.last = point;
  dirty(-1, false);
}
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onpointerdown = (e) => {
  if (mode === 'play' && !finished) {
    endBot();
    const [x, y] = pos(e);
    const seal = level.seals.find((s) => Math.hypot(x - s.x, y - s.y + 7) < 24);
    const gate = Math.hypot(x - 431, y - 126) < 27;
    waypoints = seal ? pathTo(seal.x - 22, seal.y + 15) : gate ? pathTo(430, 146) : pathTo(x, y);
    if (seal) goalKey = 'faceRight';
    return;
  }
  if (mode !== 'sandbox') return;
  pointer = pos(e);
  canvas.setPointerCapture(e.pointerId);
  storeUndo();
  drawing = { last: pointer, erase: e.button === 2 };
  paintPoint(pointer);
};
canvas.onpointermove = (e) => {
  pointer = pos(e);
  if (drawing) paintPoint(pointer);
};
canvas.onpointerleave = () => (pointer = null);
canvas.onlostpointercapture = canvas.onpointerup = canvas.onpointercancel = () => (drawing = null);
canvas.addEventListener(
  'wheel',
  (e) => {
    if (mode !== 'sandbox') return;
    e.preventDefault();
    $('size').value = +$('size').value - Math.sign(e.deltaY) * 2;
    $('size').oninput();
  },
  { passive: false }
);
function runSand() {
  if (changed) {
    gpu.setWorld(sand.canvas, resetHistory);
    resetHistory = changed = false;
  }
  gpu.frame();
  g = fx;
  g.clearRect(0, 0, W, H);
  if (pointer) {
    const r = Math.floor(+$('size').value / 2);
    ring(...pointer, r + 1, '#050310a0');
    ring(...pointer, r, '#ffffffce');
  }
  gpu.draw(fx.canvas, true);
}
let view = 0,
  step = 0;
function labView(k) {
  view = k;
  activate('views', k);
  $('labels').hidden = k !== 0;
  $('steps').hidden = k !== 2;
  $('scores').hidden = k === 2;
  gpu.show(view, step);
}
buttonSet(
  'steps',
  depths.slice(0, -1).map((a, i) => 'C' + i + ' · ' + a + '–' + depths[i + 1] + ' px'),
  (i) => {
    step = i;
    activate('steps', step);
    labView(2);
  }
);
activate('steps', step);
[...$('views').children].forEach((b, i) => (b.onclick = () => labView(i)));
async function analyze() {
  const id = version;
  if (previous === 'sandbox') gpu.setWorld(sand.canvas);
  else gpu.setWorld(rock.canvas);
  for (let i = 0; i < 5; i++) previous === 'sandbox' ? gpu.frame() : gameLight();
  $('scores').textContent = '기준 영상 계산 중';
  $('progress').textContent = '0 / 1,024 rays';
  labView(0);
  const stats = await gpu.reference(
    (n) => {
      $('progress').textContent = n.toLocaleString('en-US') + ' / 1,024 rays';
      gpu.show(view, step);
    },
    () => version === id
  );
  if (id !== version || !stats) return;
  $('scores').textContent = 'MAE  ' + stats.mae.toFixed(5) + '　 RMSE  ' + stats.rmse.toFixed(5);
  $('progress').textContent = '480 × 270  ·  1,024 rays / px';
}
function switchMode(next) {
  if (mode === 'sandbox' || mode === 'play') previous = mode;
  mode = next;
  keys.clear();
  drawing = null;
  pointer = null;
  version++;
  $('tip').hidden = true;
  $('result').hidden = !finished || mode !== 'play';
  for (const [name, id] of [
    ['play', 'game'],
    ['sandbox', 'sand'],
    ['analysis', 'lab'],
  ]) {
    $(id + 'Bar').hidden = $(id + 'Controls').hidden = mode !== name;
    $(name).classList.toggle('active', mode === name || (name === 'analysis' && mode === 'verify'));
  }
  $('report').hidden = mode !== 'verify';
  $('labels').hidden = true;
  canvas.style.cursor = mode === 'sandbox' ? 'crosshair' : mode === 'play' ? 'pointer' : 'default';
  if (mode === 'sandbox') resetHistory = changed = true;
  if (mode === 'play') {
    gpu.setWorld(rock.canvas);
    gpu.setArt(decor.canvas);
  }
  if (mode === 'analysis') analyze().catch(failure);
  if (mode === 'verify')
    verify().catch((e) => {
      $('status').textContent = '검증 실패';
      $('info').textContent = e.message;
      window.__verify = {
        done: true,
        checks: [{ name: '검증 실행', pass: false, measured: e.message, expected: '완료' }],
      };
      console.error(e);
    });
}
for (const name of ['play', 'sandbox', 'analysis', 'verify'])
  $(name).onclick = () => {
    if (mode !== name) switchMode(name);
  };
$('closeLab').onclick = () => switchMode(previous);
$('exitVerify').onclick = () => switchMode(previous);
window.addEventListener('keydown', (e) => {
  const key = e.code;
  if ($('manual').open) return;
  if (key === 'Escape' && (mode === 'analysis' || mode === 'verify')) {
    switchMode(previous);
    return;
  }
  if (key === 'KeyM' && !e.repeat) $('audio').click();
  if (e.key === '?' && !e.repeat) $('help').click();
  if (mode === 'sandbox' && (e.ctrlKey || e.metaKey) && key === 'KeyZ') {
    e.preventDefault();
    $('undo').click();
  }
  if (mode !== 'play' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (key === 'KeyR' && !e.repeat) {
    start(level.index);
    return;
  }
  if (finished) return;
  if (
    [
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'ArrowUp',
      'ArrowLeft',
      'ArrowDown',
      'ArrowRight',
      'Space',
      'Digit1',
      'Digit2',
      'Digit3',
    ].includes(key)
  ) {
    e.preventDefault();
    endBot();
    keys.add(key);
    if (e.repeat) return;
    if (key === 'Space') toggleFlame();
    if (key.startsWith('Digit')) {
      torchColor(+key.slice(-1) - 1);
      tone(300 + 100 * player.channel);
    }
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => {
  keys.clear();
  drawing = null;
});
let last = 0,
  frames = 0,
  lastCount = 0;
function animate(t) {
  const dt = Math.min(0.05, Math.max(0, (t - last) * 0.001));
  now = t * 0.001;
  last = t;
  if (mode === 'play') runGame(dt);
  if (mode === 'sandbox') runSand();
  frames++;
  if (t - lastCount >= 800) {
    $('fps').textContent =
      mode === 'play' || mode === 'sandbox' ? Math.round((frames * 1000) / (t - lastCount)) : '–';
    frames = 0;
    lastCount = t;
  }
  requestAnimationFrame(animate);
}
start(0);
switchMode(query.has('verify') ? 'verify' : query.has('sandbox') ? 'sandbox' : 'play');
requestAnimationFrame(animate);

// Verification uses the production shaders, dimensions, sensor path and game rules.
async function verify() {
  const id = version,
    active = () => id === version;
  const checks = [],
    body = document.querySelector('tbody');
  body.replaceChildren();
  window.__verify = { done: false, checks };
  $('info').textContent = '1920 × 1080 출력 · 480 × 270 조명 · RGB 범위 0–1 · 기준 영상 1,024 rays / px';
  function record(name, pass, measured, expected) {
    checks.push({ name, pass, measured, expected });
    const row = body.insertRow();
    for (const value of [name, measured, expected, pass ? '통과' : '실패'])
      row.insertCell().textContent = value;
    row.lastElementChild.className = pass ? 'pass' : 'fail';
  }
  const test = bitmap();
  for (let k = 0; k < 3; k++) {
    $('status').textContent = '기준 영상 계산 중 · ' + (k + 1) + ' / 3';
    preset(test, k);
    gpu.setWorld(test.canvas);
    for (let f = 0; f < 6; f++) gpu.frame();
    const result = await gpu.reference(() => {}, active);
    if (!active()) return;
    const { mae, rmse } = result;
    record(
      '기준 오차 · ' + presets[k],
      mae <= 0.03 && rmse <= 0.065,
      'MAE ' + mae.toFixed(5) + ' / RMSE ' + rmse.toFixed(5),
      '≤ 0.030 / 0.065'
    );
  }
  $('status').textContent = '밀폐실 빛샘 확인 중';
  g = test;
  g.clearRect(0, 0, W, H);
  // A five-pixel closed square with strong, long emitters right outside it.
  for (const x of [146, 329]) rect(x, 49, 5, 172, '#928795');
  for (const y of [49, 216]) rect(146, y, 188, 5, '#928795');
  for (const x of [131, 338]) rect(x, 40, 10, 180, '#fff5cd');
  for (const y of [33, 226]) rect(135, y, 210, 10, '#fe63f9');
  gpu.setWorld(test.canvas);
  for (let i = 0; i < 10; i++) gpu.frame();
  const sealed = await gpu.pixels(gpu.light, 151, 54, 178, 162);
  const edge = await gpu.pixels(gpu.light, 144, 91, 1, 1);
  if (!active()) return;
  let peak = 0,
    total = 0;
  for (let k = 0; k < sealed.length; k += 4) {
    const y = brightness(decode(sealed, k / 4));
    peak = Math.max(peak, y);
    total += y;
  }
  const avg = (total * 4) / sealed.length;
  record(
    '밀폐실 휘도',
    peak <= 0.01 && avg <= 0.001 && edge[0] > 127,
    '평균 ' + avg.toFixed(5) + ' / 최대 ' + peak.toFixed(5),
    '≤ 0.001 / 0.01'
  );

  // White light, an occluding baffle and a colored ceiling. At the sampling
  // line the source is hidden. Repainting just the ceiling should swap R/B.
  const bounce = [];
  for (const wall of ['#960808', '#080896']) {
    g = test;
    g.clearRect(0, 0, W, H);
    rect(80, 70, 240, 12, wall);
    rect(221, 103, 8, 115, '#101010');
    disc(200, 109, 8, '#ffffff');
    gpu.setWorld(test.canvas);
    for (let i = 0; i < 8; i++) gpu.frame();
    const row = await gpu.pixels(gpu.light, 232, 110, 20, 1);
    if (!active()) return;
    let difference = 0;
    for (let k = 0; k < 20; k++) difference += (row[k * 4] - row[k * 4 + 2]) / (255 * 20);
    bounce.push(difference);
  }
  record(
    '벽 색 반사 · R−B',
    bounce[0] > 0.005 && bounce[1] < -0.005,
    bounce.map((v) => v.toFixed(5)).join(' / '),
    '빨강 > 0.005 / 파랑 < −0.005'
  );
  $('status').textContent = '판정과 화면 비교 중';
  // Cover the lit and unlit states of both game rules and a mixed-light socket.
  let delta = 0,
    agree = 0,
    cases = 0,
    states = new Set(),
    mixed = false;
  const points = new Float32Array(16).fill(-50);
  points.set([353, 142, 182, 141, 195, 134, 267, 176, 74, 148, 55, 76, 130, 151, 250, 90]);
  g = test;
  g.clearRect(0, 0, W, H);
  disc(370, 137, 5, '#05ff24');
  rect(216, 86, 12, 91, '#826578');
  gpu.setWorld(test.canvas);
  gpu.setArt(decor.canvas);
  fx.clearRect(0, 0, W, H);
  gpu.poll();
  for (const [x, y, r, tint] of [
    [343, 141, 7, 0],
    [180, 133, 7, 1],
    [267, 185, 7, 2],
    [0, 0, 0, 0],
  ]) {
    for (let i = 0; i < 5; i++) gpu.frame([x, y, r], fireRGB[tint]);
    gpu.draw(fx.canvas, false, points, 1);
    const samples = Array.from({ length: 8 }, (_, i) =>
      gpu.pixels(null, points[2 * i] * 4 + 2, (H - 1 - points[2 * i + 1]) * 4 + 2, 1, 1)
    );
    let packed;
    gpu.sample(points, (data) => {
      packed = data.slice();
    });
    const visible = await Promise.all(samples);
    const image = await gpu.pixels(gpu.light);
    gpu.poll();
    if (!active()) return;
    if (!packed) throw Error('비동기 조명 샘플 누락');
    for (let i = 0; i < 8; i++) {
      const a = decode(packed, i),
        b = decode(visible[i], 0);
      const field = decode(image, points[2 * i] + W * points[2 * i + 1]);
      delta = Math.max(
        delta,
        Math.abs(brightness(a) - brightness(b)),
        ...a.map((c, j) => Math.max(Math.abs(c - b[j]), Math.abs(field[j] - c)))
      );
      const channels = i === 0 ? [0, 1] : [tint];
      const match = matches(a, channels),
        freeze = stopsEnemy(a);
      if (!i && match) mixed = true;
      states.add('door' + match);
      states.add('enemy' + freeze);
      if (match === matches(b, channels) && freeze === stopsEnemy(b)) agree++;
      cases++;
    }
  }
  record(
    '게임 판정 ↔ 화면',
    agree === cases && mixed && states.size === 4 && delta <= 1 / 255,
    agree + ' / ' + cases + ' 일치 · 최대 Δ ' + delta.toFixed(5),
    '전부 일치 · Δ ≤ 1/255'
  );

  // Alternate both workloads to reduce thermal and clock bias. Geometry is
  // rasterized once per scene just as in the sandbox. JFA and all RC levels
  // plus the full-size display pass run on every measured frame.
  const scenes = [1, 1000].map((count) => {
    const ctx = bitmap();
    g = ctx;
    for (let i = 0; i < count; i++) {
      const k = (i * 409 + 500) % 1000;
      disc(6 + (k % 40) * 12, 5 + Math.floor(k / 40) * 10, 2, colors[i % 8]);
    }
    return ctx.canvas;
  });
  const times = [[], []],
    batch = 24;
  for (const k of [0, 1, 1, 0, 0, 1, 1, 0, 0, 1]) {
    $('status').textContent = '프레임 측정 중 · ' + (times[0].length + times[1].length + 1) + ' / 10';
    gpu.setWorld(scenes[k]);
    for (let j = 0; j < 3; j++) {
      gpu.frame();
      gpu.draw(null, true);
    }
    await gpu.fence();
    if (!active()) return;
    const t = performance.now();
    for (let j = 0; j < batch; j++) {
      gpu.frame();
      gpu.draw(null, true);
    }
    await gpu.fence();
    if (!active()) return;
    times[k].push((performance.now() - t) / batch);
  }
  const [one, many] = times.map((t) => t.sort((a, b) => a - b)[2]),
    ratio = many / one;
  record(
    '광원 1개 → 1,000개',
    ratio <= 1.25,
    one.toFixed(2) + ' → ' + many.toFixed(2) + ' ms (' + ratio.toFixed(2) + '×)',
    '≤ 1.25×'
  );
  record(
    '1080p · 프레임 예산',
    Math.max(one, many) <= 1000 / 60,
    Math.max(one, many).toFixed(2) + ' ms',
    '≤ 16.67 ms'
  );
  const passed = checks.filter((c) => c.pass).length;
  $('status').textContent = passed + ' / ' + checks.length + ' 통과';
  $('info').textContent += ' · 프레임 시간은 GPU 완료까지 24프레임씩 5회 측정한 중앙값이에요.';
  window.__verify = { done: true, checks };
}
