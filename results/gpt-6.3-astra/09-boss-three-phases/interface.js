'use strict';
const ivory = '#fff4d8',
  sand = '#f4d18e',
  muted = '#c6c8cb',
  roman = ['', 'I', 'II', 'III'];
const keyList = [
  ['A', 'D', '이동'],
  ['J', '연격'],
  ['K', '패링'],
  ['Space', '회피'],
  ['L', '필살기'],
];
let hover = '',
  selected = 0;
function ornate(x, y, r, mid) {
  for (let s of [-1, 1]) {
    group(x, y, 0, s, 1);
    line(mid, 0, r, 0, grad(mid, 0, r, 0, sand, '#e4b67920'), 1.3);
    diamond(mid - 9, 0, 4, sand);
    diamond(mid + 2, 0, 2, sand);
    end();
  }
}
function gradientBar(x, y, w, h, n, trail, col1, col2, parts) {
  group(x, y);
  poly([-6, h / 2, 0, -1, w, -1, w + 6, h / 2, w, h + 1, 0, h + 1], '#100f19', '#c19b69', 1.3);
  rect(2, 2, w * trail - 3, h - 4, '#fff4cb96');
  if (n > 0) rect(2, 2, max(1, (w - 4) * n), h - 4, vert(2, h - 2, col1, col2));
  for (let i = 1; i < parts; i++) {
    let u = (w * i) / parts;
    line(u, 1, u, h - 1, '#281c2ac2', 1.6);
  }
  line(2, 2, w * n, 2, '#fffac892', 1.4);
  end();
}
function crest(x, y) {
  group(x, y);
  disc(0, 0, 36, '#090f20', sand, 1.5);
  disc(0, 0, 31, radial(0, 3, 35, '#28617e', '#12243c', '#0b1223'), '#a97645', 2);
  for (let s of [-1, 1]) {
    group(0, 0, 0, s, 1);
    ink('M0 26 L-5 9 L-22 -10 L-13 -6 L-18 -18 L-4 -5 L-2 -23 L0 -31Z', grad(-14, -12, 0, 19, ivory, '#ab7432'));
    ink('M-1 17 L-6 4 L-17 -7 L-5 0 L0 -14Z', '#172135');
    ink('M-29 2 L-23 16 L-9 27 M-26 6 L-23 14 L-15 20', null, sand, 1.3);
    end();
  }
  glow(0, -1, 18, '#66efff92');
  star(0, -1, 12, cyan, 0.24);
  diamond(0, -36, 4, sand);
  diamond(0, 36, 4, sand);
  end();
}
function hud() {
  rect(0, 0, 1600, 182, vert(0, 182, '#050913c9', '#0a0d1969', '#0d101e00'));
  let full = p.energy >= 100;
  label('성흔의 기사', 113, 41, 18, ivory, 'left', 650, sans, 1);
  label(Math.ceil(p.hp) + '  /  ' + hpMax, 366, 42, 16, ivory, 'right', 500, serif, 1);
  gradientBar(108, 58, 258, 14, p.hp / hpMax, p.hpBar / hpMax, '#ff7767', '#c62434', 6);
  gradientBar(
    108,
    82,
    214,
    9,
    p.energy / 100,
    p.energy / 100,
    full ? '#fff6ac' : '#8effff',
    full ? '#ffbe40' : '#1493bd',
    4
  );
  if (full) glow(321, 86, 22, '#ffed75ac');
  label(floor(p.energy) + '%', 368, 87, 15, full ? pale : '#9deaff', 'right', 650);
  crest(74, 68);
  const phase = g.phase;
  label(roman[phase] + '   ·   ' + names[phase], 800, 30, 16, sand, 'center', 600, sans, 2.4);
  label('일식왕 아스테르', 800, 62, 29, ivory, 'center', 650, serif, 3.5);
  let n = b.hp / health[phase];
  gradientBar(511, 89, 578, 12, n, b.bar / health[phase], '#ffb150', '#da4729', 1);
  for (let s of [-1, 1]) {
    group(800, 95, 0, s, 1);
    ink('M289 0 L307 -8 L330 0 L307 8Z', '#211925', sand, 1.4);
    ink('M294 0 L307 -4 L321 0 L307 4Z', gold);
    ink('M302 -15 L309 -11 L352 0 L309 11 L302 15', null, '#d1a567', 1.4);
    line(98, -34, 244, -34, grad(98, 0, 244, 0, '#eabc75bd', '#efc79300'));
    diamond(99, -34, 3.7, sand);
    end();
  }
  for (let i = 1; i <= 3; i++)
    diamond(800 + (i - 2) * 22, 114, i === phase ? 6 : 4, i <= phase ? sand : '#101321', sand, 1);
  if (demo) {
    label('DEMO', 1394, 58, 17, sand, 'right', 600, serif, 3);
    disc(1300, 57, 4, '#ffc37a');
  }
  if (settings.sound && score.debug().status === 'suspended')
    label('클릭하면 소리가 켜져요', 1550, 111, 16, ivory, 'right');
  for (let i = 0; i < 2; i++) {
    let hot = hover === (i ? 'pause' : 'sound');
    group(1458 + 70 * i, 59);
    disc(0, 0, 24, hot ? '#76512c' : '#0e1420a9', hot ? pale : '#ebcf98ae', 1.4);
    if (!i) {
      ink('M-12 -4 H-7 L0 -10 V10 L-7 4 H-12Z', ivory);
      if (settings.sound) {
        arc(0, 0, 6, -0.88, 0.88, ivory, 2);
        arc(0, 0, 11, -0.77, 0.77, ivory, 2);
      } else {
        line(4, -4, 12, 4, ivory, 2);
        line(4, 4, 12, -4, ivory, 2);
      }
    } else {
      rect(-7, -8, 4, 16, ivory);
      rect(3, -8, 4, 16, ivory);
    }
    end();
  }
}
function keycap(text, x, y, active = false, wide = 32) {
  const w = wide;
  let r = new Path2D();
  r.roundRect(x - w * 0.5, y - 15, w, 30, 5);
  path(r, active ? '#f1d5a1' : '#101724d9', active ? '#fff1cd' : '#dbd4bdac', 1.4);
  label(text, x, y + 1, text.length === 1 ? 17 : 15, active ? '#251d22' : ivory, 'center', 600);
}
function controls() {
  const ready = g.mode === 'ready';
  rect(
    0,
    ready ? 655 : 744,
    1600,
    ready ? 245 : 156,
    vert(ready ? 655 : 744, 900, '#060a1300', '#070c18c9', '#050813ef')
  );
  if (ready) {
    ornate(800, 774, 333, 176);
    label('아무 키나 눌러 전투 시작', 800, 775, 22, ivory, 'center', 550, serif, 2.6);
  }
  const extra = g.phase === 2,
    items = extra ? [keyList[0], ['W', 'S', '상하'], ...keyList.slice(1)] : keyList;
  const widths = items.map((it) => (it.length === 3 ? 181 : it[0] === 'Space' ? 173 : it[0] === 'L' ? 143 : 139));
  let x = 800 - widths.reduce((a, v) => a + v, 0) / 2 + 18,
    y = 847;
  items.forEach((it, i) => {
    const full = it[0] === 'L' && p.energy >= 100;
    let a = x;
    it.slice(0, -1).forEach((k) => {
      let wide = k === 'Space' ? 68 : 32,
        held = keys.has(k === 'Space' ? k : 'Key' + k);
      keycap(k, a + wide / 2, y, held || full, wide);
      a += wide + 6;
    });
    label(it.at(-1), a + 5, y + 1, 18, full ? pale : ivory, 'left', 550, sans, 0.4);
    if (i < items.length - 1) line(x + widths[i] - 18, y - 8, x + widths[i] - 18, y + 8, '#cbb89160');
    x += widths[i];
  });
}
function warning() {
  let a = b.attack;
  if (!a || a.fired) return;
  const cam = g.camera;
  let x = clamp(800 + cam.z * (p.x - cam.x), 119, 1481),
    y = 450 + cam.z * (p.y - cam.y);
  y = y < 299 ? y + 127 : y - 141;
  let danger = a.z.some((z) => contains(z)),
    warm = a.parryable,
    on = a.remain <= (warm ? 0.245 : 0.315),
    col = warm ? '#ffda68' : '#ff6555',
    right = warm ? 'K  패링' : 'Space  회피';
  let w = warm ? 143 : 170;
  if (!on) {
    right = titles[a.kind] + '  ' + a.remain.toFixed(1);
    w = 181;
  }
  if (!danger) {
    right = '안전';
    col = '#8fffe6';
    w = 118;
  } else if (p.inv >= a.remain) {
    right = '무적';
    col = cyan;
    w = 118;
  } else if (on && warm && p.move === 'guard' && p.elapsed + a.remain <= 0.245) {
    right = '반격';
    w = 118;
  }
  if (danger && !on) {
    const progress = clamp((a.remain - (warm ? 0.245 : 0.315)) / (a.wind - (warm ? 0.245 : 0.315)));
    for (let side of [1, -1]) {
      group(x, y, 0, side, 1);
      let d = w / 2 + 7 + progress * 39;
      poly([d + 11, -9, d, 0, d + 11, 9], col, '#36182a', 1.4);
      end();
    }
  }
  group(x, y);
  let panel = new Path2D();
  panel.roundRect(-w / 2, -23, w, 46, 24);
  path(panel, danger && on ? col : '#0e1021f2', col, on ? 3 : 1.5);
  group(-w / 2 + 24, 0);
  disc(0, 0, 14, '#14121f', col, 1.4);
  arc(0, 0, 17, -PI / 2, TAU * (1 - a.remain / a.wind) - PI / 2, on ? ivory : col, 3.5);
  if (warm || !danger) diamond(0, 0, 6, col);
  else {
    line(-5, -5, 5, 5, col, 3);
    line(5, -5, -5, 5, col, 3);
  }
  end();
  label(right, 17, 1, 18, on && danger ? '#1c0e1d' : ivory, 'center', 700);
  end();
}
function caption() {
  let a = b.attack;
  let conflict = (g.phase === 3 || g.phase === 2) && p.y < 312 && abs(p.x - 800) < 359;
  if (conflict) group(0, 565);
  if (g.msg) {
    let m = g.msg,
      k = min(1, m.left * 4);
    fade(k);
    rect(
      455,
      136,
      690,
      69,
      grad(455, 0, 1145, 0, '#0d101b00', '#0a1020ca', '#0a1020ef', '#0a1020ca', '#0d101b00')
    );
    label(m.str, 800, 171, m.str.length > 10 ? 20 : 28, m.col, 'center', 700, serif, 2.5);
    ornate(800, 171, 257, m.str.length > 10 ? 193 : 122);
    end();
  } else if (g.cue > 0 && !a) {
    fade(min(1, g.cue * 2));
    rect(
      430,
      139,
      740,
      50,
      grad(430, 0, 1170, 0, '#070c1d00', '#070c1dc8', '#070c1de8', '#070c1dc8', '#070c1d00')
    );
    label(tip[g.phase], 800, 164, 19, ivory, 'center', 600, sans, 1);
    end();
  }
  if (conflict) end();
  if (g.streakLeft > 0 && g.streak > 1) {
    fade(min(1, g.streakLeft * 3));
    group(79, 158);
    c.shadowColor = '#070918';
    c.shadowBlur = 6;
    c.shadowOffsetY = 2;
    label(g.streak, 0, 0, 36, pale, 'center', 600, serif);
    label('연격', 0, 29, 15, ivory, 'center', 650, sans, 3);
    end();
    end();
  }
  warning();
}
function cutscene() {
  let s = g.shift,
    k = s ? s.t : g.age / 5.65,
    open = ease(min(k, 1 - k) * 7);
  if (g.mode === 'won') open = 0;
  rect(0, 0, 1600, 54 * open, '#080912');
  rect(0, 900 - 54 * open, 1600, 54 * open, '#080912');
  if (!s) return;
  fade(ease((k - 0.18) * 5) * ease((1 - k) * 6));
  rect(0, 555, 1600, 295, vert(555, 850, '#0b0c1900', '#080a19c2', '#0b0c1900'));
  ornate(800, 645, 324, 163);
  label(s.to === 2 ? 'II   /   DESCENT' : 'III   /   ECLIPSE', 800, 645, 20, sand, 'center', 600, serif, 4);
  label(names[s.to], 800, 709, 55, ivory, 'center', 600, serif, 9);
  label(tip[s.to], 800, 767, 20, ivory, 'center', 530, sans, 1);
  end();
  if (s.short) label('Enter  건너뛰기', 1514, 825, 17, ivory, 'right', 600);
}
function result() {
  let win = g.mode === 'won';
  fade(ease(g.age * 2.9));
  rect(0, 0, W, H, vert(0, 911, '#0b0c1b24', '#0b0c1bdf', '#0b0c1be8', '#0b0c1b1f'));
  ornate(800, win ? 315 : 366, 347, 145);
  label(win ? 'V E S P E R' : 'F A L L E N', 800, win ? 315 : 366, 22, sand, 'center', 550, serif, 5);
  label(
    win ? '일식의 끝' : '성흔이 꺼졌어요',
    800,
    win ? 399 : 450,
    win ? 72 : 48,
    ivory,
    'center',
    600,
    serif,
    8
  );
  if (win) {
    const sec = floor(g.elapsed);
    label(
      '전투 시간  ' +
        floor(sec / 60) +
        '분 ' +
        (sec % 60) +
        '초      ·      패링  ' +
        g.stats.parries +
        '회      ·      필살기  ' +
        g.stats.ult +
        '회',
      800,
      495,
      21,
      ivory
    );
    label(demo ? 'Enter   직접 플레이' : 'Enter   다시 도전', 800, 592, 21, sand, 'center', 600);
  } else label('현재 페이즈에서 다시 시작해요', 800, 536, 20, sand);
  end();
}
const menuRows = ['전투 계속', '소리', '화면 흔들림', '번쩍임', '처음부터 다시 시작'];
function menu() {
  rect(0, 0, W, H, '#030713a6');
  rect(526, 162, 548, 576, '#0b1020f7');
  c.strokeStyle = '#c8a578';
  c.lineWidth = 1.5;
  c.strokeRect(532, 168, 536, 564);
  ornate(800, 212, 189, 77);
  label('VESPER', 800, 212, 16, sand, 'center', 550, serif, 4);
  label('일시정지', 800, 264, 34, ivory, 'center', 650, serif, 4);
  for (let i = 0; i < menuRows.length; i++) {
    const active = selected === i,
      y = 346 + i * 62;
    if (active) {
      rect(570, y - 25, 460, 50, '#f5d0881c');
      diamond(584, y, 5, sand);
    }
    label(menuRows[i], 610, y, 21, active ? pale : ivory, 'left', 570);
    if (i > 0 && i < 4) {
      let val =
        i === 1
          ? settings.sound
            ? '켜짐'
            : '꺼짐'
          : { 1: '기본', 0.35: '약하게', 0: '끄기' }[i === 2 ? settings.shake : settings.flash];
      label('‹   ' + val + '   ›', 988, y, 19, sand, 'right', 550);
    }
  }
  label('↑ ↓  선택      Enter  변경      Esc  닫기', 800, 680, 17, muted);
}
function drawBounds() {
  if (b.attack) for (let z of b.attack.z) path(hazardPath(z), '#ff00df25', '#ff4df4', 3);
  disc(b.x, b.y, 81, null, '#ffda60', 2);
  if (g.phase === 1) path(hazardPath(box(b.x - 242, 575, 484, 62)), null, '#45ff9b', 3);
  else if (g.phase === 2) disc(b.x, b.y, 264, null, '#45ff9b', 2);
  else disc(OX, OY, OR, null, '#45ff9b', 2);
  if (p.inv > 0) disc(p.x, p.y, 71, '#00ffff35', '#00ffff', 3);
  disc(p.x, p.y, 6, '#0f1', '#021126', 2);
  line(p.x - 19, p.y, p.x + 19, p.y, '#03ff85', 2);
  line(p.x, p.y - 19, p.x, p.y + 19, '#03ff85', 2);
}
function debugInfo() {
  const a = b.attack,
    s = score.debug(),
    fmt = (x) => max(0, x).toFixed(3);
  let rows = [
    'F3   ' + g.mode + '  P' + g.phase + '   ' + g.elapsed.toFixed(2) + 's   ' + fps + 'fps',
    'player ' + p.move + ' ' + fmt(p.elapsed) + '  HP ' + p.hp + '   MP ' + floor(p.energy),
    'i-frame ' + fmt(p.inv) + 's    guard ' + fmt(p.move === 'guard' ? 0.245 - p.elapsed : 0),
    'parry CD ' + fmt(p.parryCD) + '    dodge CD ' + fmt(p.dashCD),
    'boss ' + b.hp + '  ' + (a ? a.kind + ' ' + fmt(a.remain) + 's' : b.stagger ? 'stagger' : 'idle'),
    'queue ' + (inputs.map((q) => q.action + ' ' + fmt(q.left)).join(' ') || '–'),
    'motion ' + (g.bufferWalk ? [g.bufferWalk.dx, g.bufferWalk.dy].join(',') : '–') + '   hitstop ' + fmt(g.stop),
    'parry ' + g.stats.parries + '   ult ' + g.stats.ult + '   hits ' + g.stats.hits,
    'bar ' + s.bar + '   music ' + s.current + ' > ' + s.wanted + '   ' + s.status,
    '녹색 중심점 · 연두 공격 사거리 · 자홍 피격 범위',
  ];
  rect(23, 221, 460, rows.length * 23 + 20, '#050a15e6');
  rows.forEach((r, i) =>
    label(r, 35, 243 + i * 23, 15, i === 2 ? '#7cffda' : '#f4fffc', 'left', 550, 'monospace')
  );
}
function render() {
  paintScene();
  if (g.mode === 'shift' || g.mode === 'ending') cutscene();
  else if (['dead', 'won'].includes(g.mode)) result();
  else {
    hud();
    controls();
    caption();
  }
  if (debug) debugInfo();
  if (paused) menu();
}
