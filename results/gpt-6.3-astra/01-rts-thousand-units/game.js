'use strict';
(() => {
  const params = new URLSearchParams(location.search);
  if (params.get('verify') === '1') {
    verify();
    return;
  }
  const { create, step, save, seek, U, W, H, N, X, Y, home, pos, dist } = RTS;
  const $ = (id) => document.getElementById(id);
  const icons = {
    map: 'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3z M9 2v17m6 3V5',
    time: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
    army: 'M15 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0M6 20v-2a6 6 0 0 1 12 0v2zM5 5a3 3 0 0 0 0 6M4 14q-3 1-3 5h2M19 5a3 3 0 0 1 0 6m1 3q3 1 3 5h-2',
    pause: 'M8 5v14M16 5v14',
    play: 'M6 4l14 8-14 8z',
    volume: 'M4 9h4l5-5v16l-5-5H4zM16 9q3 3 0 6m3-9q6 6 0 12',
    mute: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6l-6 6',
    film: 'M3 4h18v16H3zM3 8h18M7 4v4m5-4v4m5-4v4m-7 3 5 3-5 3z',
    menu: 'M3 5h18M3 12h18M3 19h18',
    help: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 0 1 6 0c0 3-3 2-3 5m0 3h.01',
    target: 'M12 2l10 10-10 10L2 12zM12 9l3 3-3 3-3-3z',
    radar: 'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 9-9',
    mountain: 'M1 20 9 5l5 9 3-5 6 11zM6 11l3 2 2-3',
    home: 'M2 11l10-8 10 8m-17-2v12h14V9m-9 12v-7h4v7',
    cmd: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    move: 'M3 18 17 5M7 5h10v10M9 21l12-12',
    attack: 'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v6m0 10v6M1 12h6m10 0h6m-11 0h.01',
    patrol: 'M3 10a9 9 0 0 1 16-4l2 3M21 3v6h-6M21 14a9 9 0 0 1-16 4l-2-3M3 21v-6h6',
    stop: 'M8 3h8l5 5v8l-5 5H8l-5-5V8zM8 12h8',
    hold: 'M12 2L3 6l1 8q1 5 8 8 7-3 8-8l1-8zM12 6v11',
    build: 'M15 3 5 13l6 6 10-10zM11 13l-8 8M5 5l3-3 4 4-3 3z',
    rally: 'M5 22V3q4-3 8 0t8 0v10q-4 3-8 0t-8 0',
    back: 'M10 5l-7 7 7 7M3 12h18',
    power: 'M3 21l6-6m-4-4 8 8M8 13l9-10 5-1-1 5-10 9',
    eye: 'M2 12q10-14 20 0-10 14-20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  };
  const icon = (key, color = 'currentColor') =>
    '<svg viewBox="0 0 24 24" fill="none" stroke="' +
    color +
    '" stroke-width="' +
    (key === 'pause' ? 4 : 1.9) +
    '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    icons[key] +
    '"/></svg>';
  for (const e of document.querySelectorAll('[data-icon]')) {
    e.innerHTML = icon(e.dataset.icon);
    if (e.dataset.tip) e.ariaLabel = e.dataset.tip;
  }
  const img = (c) => '<img draggable="false" alt="" src="' + c.toDataURL() + '">';
  const portraits = Art.portraits.map((row) => row.map(img));
  $('mineral').innerHTML = img(Art.gems[0]);
  $('gas').innerHTML = img(Art.gems[1]);
  let mode = params.get('stress') === '1' ? 'stress' : params.get('demo') === '1' ? 'demo' : 'play';
  let seed = params.has('seed') ? Number(params.get('seed')) >>> 0 : 1827;
  let a = create(seed, mode),
    terrain = Art.ground(a),
    log = [],
    snaps = [save(a, 0)],
    pending = [],
    replay = null;
  let observer = mode !== 'play',
    stress = mode === 'stress',
    paused = false,
    speed = 1,
    high = false,
    sound = true,
    audio,
    battleSound = 0;
  const screen = $('world'),
    ctx = screen.getContext('2d', { alpha: false }),
    mini = $('mini'),
    mc = mini.getContext('2d');
  const fog = Art.canvas(W, H),
    fc = fog.getContext('2d'),
    mask = fc.createImageData(W, H),
    map = Art.canvas(W, H),
    mm = map.getContext('2d');
  let sw,
    sh,
    topSize,
    dock,
    z,
    cx = 39,
    cy = 40,
    ox,
    oy,
    zoom = 1,
    drag = null,
    mouse = { x: -1, y: -1 },
    keys = new Set(),
    lastClick = 0,
    lastKind = -1;
  let selected = a.units.filter((u) => !u.s && [1, 2, 5].includes(u.k)).map((u) => u.id),
    sel = new Set(selected),
    groups = {},
    groupTime = 0,
    lastGroup = '',
    action = '',
    build = -1,
    buildMenu = false;
  let trails = [],
    sparks = [],
    marker = null,
    notice = 0,
    uiKey = '',
    lastFog = -1,
    auto = true,
    aim = home(0),
    take = 0,
    ended = false;
  let lag = 0,
    time = 0,
    simMs = 0,
    renderMs = 0,
    fps = 0,
    frames = 0,
    sample = 0,
    renderSum = 0,
    simSum = 0,
    tickCount = 0;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const mmss = (t) => [Math.floor(t / 1200), Math.floor(t / 20) % 60].map((n) => ('0' + n).slice(-2)).join(':');
  const html = (id, v) => {
    if ($(id).innerHTML !== String(v)) $(id).innerHTML = v;
  };
  function beep(freq = 540, len = 0.065, type = 'sine', vol = 0.024) {
    if (!sound || !audio || audio.state !== 'running') return;
    const o = audio.createOscillator(),
      g = audio.createGain(),
      t = audio.currentTime;
    o.type = type;
    o.frequency.value = freq;
    o.frequency.exponentialRampToValueAtTime(freq * 0.52, t + len);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g);
    g.connect(audio.destination);
    o.start(t);
    o.stop(t + len);
  }
  window.addEventListener('pointerdown', () => {
    if (!audio && window.AudioContext) audio = new AudioContext();
    if (audio?.state === 'suspended') audio.resume();
  });
  function toast(text) {
    $('toast').textContent = text;
    notice = performance.now() + 2100;
  }
  function focus(p) {
    cx = X(p) + 0.5;
    cy = Y(p) + 0.5;
    auto = false;
    camera();
  }
  function resize() {
    sw = screen.width = innerWidth;
    sh = screen.height = innerHeight;
    topSize = document.querySelector('header').offsetHeight;
    dock = stress ? 0 : observer ? (replay ? 86 : 0) : $('dock').offsetHeight + 18;
    ctx.imageSmoothingEnabled = false;
    camera();
  }
  function camera() {
    const h = sh - topSize - dock;
    z = stress ? Math.min(sw / 60, (h - (replay ? 80 : 0)) / 41) * zoom : clamp(sw / 53, 18, 36) * zoom;
    const w = sw / z / 2,
      dy = Math.max(0, h / z / 2);
    cx = clamp(cx, Math.min(w, W / 2), Math.max(W - w, W / 2));
    cy = clamp(cy, Math.min(dy, H / 2), Math.max(H - dy, H / 2));
    ox = Math.round(sw / 2 - cx * z);
    oy = Math.round(topSize + (h - (stress && replay ? 80 : 0)) / 2 - cy * z);
  }
  function setup() {
    observer = mode !== 'play' || !!replay;
    stress = mode === 'stress';
    document.body.className = (observer ? 'observer ' : '') + (stress ? 'stress' : '');
    $('metrics').hidden = !stress;
    $('timeline').hidden = !replay;
    $('mission').innerHTML =
      icon(replay ? 'film' : observer ? 'eye' : 'target') +
      (replay
        ? '리플레이'
        : stress
          ? '부하 테스트　500 vs 500'
          : observer
            ? 'AI 대전　·　자동 관전'
            : '적 사령부 파괴');
    if (observer) {
      selected = [];
      sel.clear();
    }
    cx = stress ? 64 : 39;
    cy = 40;
    zoom = 1;
    auto = mode === 'demo';
    aim = home(0);
    take = 0;
    lastFog = -1;
    uiKey = '';
    resize();
    updateMap();
    hud();
  }
  const sx = (p) => ox + (X(p) + 0.5) * z,
    sy = (p) => oy + (Y(p) + 0.5) * z;
  function cell(x, y) {
    return pos(clamp(Math.floor((x - ox) / z), 0, W - 1), clamp(Math.floor((y - oy) / z), 0, H - 1));
  }
  function visible(p) {
    return observer || a.teams[0].visible[p];
  }
  function updateMap() {
    const f = a.teams[0],
      pixels = mm.createImageData(W, H),
      d = pixels.data;
    for (let p = 0; p < N; p++) {
      const t = a.land[p],
        v = observer || f.visible[p],
        seen = v || f.seen[p],
        i = p * 4;
      mask.data[i] = 4;
      mask.data[i + 1] = 12;
      mask.data[i + 2] = 24;
      mask.data[i + 3] = v ? 0 : seen ? 140 : 239;
      const tint =
        t === 1
          ? 0x195a77
          : t === 2
            ? 0xa19e83
            : t === 3
              ? 0x12322d
              : t === 4
                ? 0x465357
                : t === 5
                  ? 0x28e8ff
                  : t === 6
                    ? 0xffb439
                    : a.high[p]
                      ? high
                        ? 0x95b271
                        : 0x4a7759
                      : 0x355747;
      const factor = v ? 1 : seen ? 0.68 : 0.42;
      d[i] = (tint >> 16) * factor;
      d[i + 1] = ((tint >> 8) & 255) * factor;
      d[i + 2] = (tint & 255) * factor;
      d[i + 3] = 255;
    }
    mm.putImageData(pixels, 0, 0);
    fc.putImageData(mask, 0, 0);
    lastFog = a.t;
  }
  function minimap() {
    mc.imageSmoothingEnabled = false;
    mc.drawImage(map, 0, 0, 384, 240);
    for (const u of a.units) {
      if (u.s && !visible(u.p)) continue;
      const d = u.k === 6 ? 12 : u.k > 5 ? 8 : 5;
      mc.fillStyle = u.s ? '#ff6155' : u.k === 6 ? '#ffffff' : '#4ca9ff';
      mc.fillRect(X(u.p) * 3 - (d >> 1), Y(u.p) * 3 - (d >> 1), d, d);
    }
    mc.strokeStyle = '#c7faff';
    mc.lineWidth = 2;
    mc.strokeRect((-ox / z) * 3, ((topSize - oy) / z) * 3, (sw / z) * 3, ((sh - topSize - dock) / z) * 3);
  }
  function events(now) {
    let battle = 0,
      mass = 0;
    const density = new Map();
    for (const [kind, p, q, s, k] of a.events) {
      if (!visible(p) && !visible(q)) continue;
      if (kind === 1) {
        trails.push({ p, q, k, s, at: now });
        if (auto) {
          const bucket = (X(q) >> 3) + (Y(q) >> 3) * 16,
            n = (density.get(bucket) || 0) + 1;
          density.set(bucket, n);
          if (n > mass) {
            mass = n;
            battle = q;
          }
        }
      }
      if (kind === 2) sparks.push({ p, k, at: now });
      if (kind === 3 && !s && !observer) toast(U[k].name + ' 건설 완료');
    }
    if (auto && a.t > take && battle) {
      aim = battle;
      take = a.t + 36;
    }
    if (a.events.length && now > battleSound && trails.length) {
      beep(90, 0.09, 'sawtooth', 0.012);
      battleSound = now + 90;
    }
  }
  function drawEffects(now) {
    const c = ctx;
    let m = 0;
    for (const v of trails) {
      const t = (now - v.at) / 145;
      if (t > 1) continue;
      trails[m++] = v;
      const x = sx(v.p),
        y = sy(v.p) - z * 0.16,
        dx = sx(v.q) - x,
        dy = sy(v.q) - z * 0.15 - y;
      const l = v.k === 5 ? 0.7 : v.k === 4 ? 0.19 : 0.3;
      c.lineWidth = v.k === 4 ? 3 : v.k === 2 ? 4 : 1.6;
      c.strokeStyle = v.k === 5 ? '#84fffa' : v.s ? '#ff9162' : '#fff1a2';
      c.beginPath();
      c.moveTo(x + dx * Math.max(0, t - l), y + dy * Math.max(0, t - l));
      c.lineTo(x + dx * t, y + dy * t);
      c.stroke();
      c.fillStyle = '#fffde3';
      c.fillRect(x + dx * t - 2, y + dy * t - 2, 4, 4);
    }
    trails.length = m;
    m = 0;
    for (const v of sparks) {
      const t = (now - v.at) / 460;
      if (t > 1) continue;
      sparks[m++] = v;
      const x = sx(v.p),
        y = sy(v.p),
        r = z * (v.k >= 6 ? 2.4 : 0.8);
      for (let i = 0; i < 10; i++) {
        const d = (1 - t) * r * ((i % 3) + 1) * 0.22;
        c.fillStyle = t < 0.25 ? '#fff4ac' : t < 0.55 ? (i % 2 ? '#ffac30' : '#f26124') : '#48565bd0';
        c.fillRect(x + Math.cos(i * 7) * r * t - d / 2, y + Math.sin(i * 7) * r * t - d / 2, d, d);
      }
    }
    sparks.length = m;
  }
  function draw(now) {
    const c = ctx,
      f = a.teams[0],
      progress = (((a.t + 3) % 4) + lag / 50) / 4;
    c.fillStyle = '#06101c';
    c.fillRect(0, 0, sw, sh);
    c.drawImage(terrain, ox, oy, Math.round(W * z), Math.round(H * z));
    if (lastFog < 0 || (!observer && a.t - lastFog >= 4)) updateMap();
    if (high)
      for (let p = 0; p < N; p++)
        if (a.high[p]) {
          c.fillStyle = '#d4ee503a';
          c.fillRect(ox + X(p) * z, oy + Y(p) * z, z, z);
        }
    if (!stress) {
      for (let j = 0; j < 135; j++) {
        const p = pos(58 + ((j * 19) % 12), (j * 53) % 80);
        if (a.land[p] !== 1) continue;
        c.fillStyle = j % 2 ? '#86ffff74' : '#66e8fa4a';
        c.fillRect(sx(p) + Math.sin(now * 0.001 + j) * 7, sy(p) + ((now * 0.009 + j) % 12), z * 0.3, 1.5);
      }
      for (const o of a.ore) {
        if (!o.left) continue;
        const x = sx(o.p),
          y = sy(o.p);
        c.drawImage(Art.ores[o.t], x - 2 * z, y - 2 * z, 4 * z, 4 * z);
        if ((now / 100 + o.p) % 20 < 8) {
          const w = x + Math.sin(o.p + Math.floor(now / 2000)) * z,
            h = y - ((now / 100 + o.p) % 20) * 2;
          c.fillStyle = '#edffff';
          c.fillRect(w - 3, h, 7, 1);
          c.fillRect(w, h - 3, 1, 7);
        }
      }
    }
    const hover = cell(mouse.x, mouse.y);
    for (const u of a.units) {
      if (u.s && !visible(u.p)) continue;
      const b = U[u.k],
        big = u.k >= 6;
      const x = Math.round(sx(u.from) + (sx(u.p) - sx(u.from)) * progress),
        y = Math.round(sy(u.from) + (sy(u.p) - sy(u.from)) * progress);
      if (x < -3 * z || y < -3 * z || x > sw + 3 * z || y > sh + 3 * z) continue;
      const chosen = sel.has(u.id),
        over = !observer && a.occ[hover] === u.id;
      if (chosen || over) {
        c.strokeStyle = u.s ? '#ff7455' : chosen ? '#65ffd2' : 'white';
        c.lineWidth = 1.6;
        c.beginPath();
        c.ellipse(x, y + z * 0.29, z * (b.r + 0.62), z * (b.r * 0.78 + 0.32), 0, 0, 7);
        c.stroke();
      }
      if (big) {
        const d = z * (u.k === 6 ? 6.3 : u.k === 10 ? 4.7 : 5.8);
        if (u.work) c.globalAlpha = 0.52;
        c.drawImage(Art.buildings[u.s][u.k], x - d * 0.5, y - d * 0.54, d, d);
        c.globalAlpha = 1;
        if (!u.work) {
          const bx = x + (u.k === 6 ? -1.52 : u.k === 7 ? -0.94 : u.k === 9 ? -0.8 : 0.1) * z;
          const by = y - (u.k === 6 ? 2.6 : u.k === 7 ? 1.83 : u.k === 9 ? 1.45 : 1.3) * z;
          if (u.k === 6 || u.k === 7) {
            for (let i = 0; i < 10; i++) {
              c.fillStyle = i === 0 ? '#cde3ee' : u.s ? '#ff584d' : '#409afa';
              c.fillRect(
                bx + i * z * 0.085,
                by + Math.round(Math.sin(i * 0.45 - now * 0.006) * 1.6),
                Math.ceil(z * 0.09),
                z * 0.42
              );
            }
            c.fillStyle = '#fff';
            c.fillRect(bx + z * 0.25, by + z * 0.16, z * 0.27, 2);
          }
          if (u.k === 8)
            for (let i = 0; i < 6; i++) {
              const t = (now / 1850 + i * 0.32) % 1,
                d = z * (0.18 + t * 0.27);
              c.fillStyle = '#cfddd933';
              c.fillRect(x + z * ((i % 3) * 0.53 - 0.35 + t * 0.4), by - z * t * 1.1, d, d);
            }
        }
        if (chosen && u.rally && b.train.length) {
          c.strokeStyle = '#ffcc59';
          c.setLineDash([6, 5]);
          c.lineWidth = 1.5;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(sx(u.rally), sy(u.rally));
          c.stroke();
          c.setLineDash([]);
          c.fillStyle = '#ffcc59';
          c.fillRect(sx(u.rally), sy(u.rally) - 24, 2, 24);
          c.fillRect(sx(u.rally), sy(u.rally) - 24, 14, 9);
        }
      } else {
        const v = a.byId[u.target],
          flip = v ? X(v.p) < X(u.p) : u.from !== u.p ? X(u.from) > X(u.p) : u.s;
        const frame = (flip ? 1 : 0) + (u.from !== u.p && a.t & 2 ? 2 : 0);
        const d = Math.round(z * (u.k === 4 ? 1.42 : 1.23));
        c.drawImage(Art.sprites[u.s][u.k][frame], x - (d >> 1), y - (d >> 1), d, d);
        if (u.cargo) {
          c.fillStyle = u.cargo === 1 ? '#63f9ff' : '#ffc334';
          c.fillRect(x - z * 0.27, y - z * 0.36, z * 0.27, z * 0.24);
        }
        if (u.flash) {
          c.fillStyle = '#ffec9b';
          c.fillRect(x + (flip ? -1 : 1) * z * 0.44, y - z * 0.09, 4, 4);
        }
      }
      if (chosen || over || u.work || (u.hp < b.hp && !stress)) {
        const w = Math.round(z * (big ? b.r * 1.5 : 0.88)),
          l = x - (w >> 1),
          h = Math.round(y - z * (big ? (u.k === 6 ? 2.92 : 2.23) : 0.78));
        c.fillStyle = '#07161c';
        c.fillRect(l - 1, h - 1, w + 2, 5);
        c.fillStyle = u.work ? '#fdca52' : u.s ? '#ff665b' : u.hp > b.hp * 0.4 ? '#63f6ac' : '#f8a144';
        c.fillRect(l, h, Math.ceil(w * (u.work ? 1 - u.work / b.time : u.hp / b.hp)), 3);
      }
    }
    drawEffects(now);
    if (!observer) {
      c.imageSmoothingEnabled = true;
      c.drawImage(fog, ox, oy, W * z, H * z);
      c.imageSmoothingEnabled = false;
    }
    if (marker && now < marker.end) {
      c.strokeStyle = marker.color;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(sx(marker.p), sy(marker.p), 5 + (marker.end - now) * 0.05, 0, 7);
      c.stroke();
    }
    if (drag?.kind === 'select') {
      c.fillStyle = '#4cffc32a';
      c.strokeStyle = '#7fffd5';
      c.lineWidth = 1;
      c.fillRect(drag.x, drag.y, mouse.x - drag.x, mouse.y - drag.y);
      c.strokeRect(drag.x, drag.y, mouse.x - drag.x, mouse.y - drag.y);
    }
    if (build >= 6) {
      const r = U[build].r + 0.5;
      c.fillStyle = RTS.canBuild(a, 0, build, hover, selected[0]) ? '#34ed9e88' : '#ff513e88';
      c.fillRect(sx(hover) - r * z, sy(hover) - r * z, 2 * r * z, 2 * r * z);
    }
    if (!observer && keys.has('Shift')) {
      const u = a.byId[selected[0]];
      if (u && u.cmd) {
        c.lineWidth = 2;
        c.strokeStyle = '#9effe2';
        c.fillStyle = '#c0ffe7';
        c.setLineDash([6, 5]);
        c.beginPath();
        c.moveTo(sx(u.p), sy(u.p));
        for (const v of [u.cmd, ...u.q]) {
          const x = sx(v.p),
            y = sy(v.p);
          c.lineTo(x, y);
          c.fillRect(x - 3, y - 3, 6, 6);
        }
        c.stroke();
        c.setLineDash([]);
      }
    }
    if (!stress) minimap();
  }
  const labels = {
    move: '이동',
    attack: '공격',
    patrol: '순찰',
    hold: '홀드',
    stop: '정지',
    army: '전 병력',
    rally: '집결지',
    build: '건설',
    back: '뒤로',
  };
  const keysBy = {
    move: 'M',
    attack: 'A',
    patrol: 'P',
    hold: 'H',
    stop: 'S',
    army: 'F2',
    rally: 'R',
    build: 'B',
    back: 'Esc',
  };
  const colors = {
    move: '#69eac4',
    attack: '#ff7667',
    patrol: '#ffc669',
    hold: '#75baff',
    stop: '#d1dbe5',
    army: '#9cabe9',
    rally: '#ffbe62',
    build: '#ffbe62',
  };
  const desc = [
    '자원 채취 · 건설',
    '경보병 · 레일건병에 강함',
    '중장갑 · 경보병에 강함',
    '경차량 · 장거리 시야',
    '중장갑 · 건물에 강함',
    '특수병 · 중장갑에 강함',
    '채굴기 생산 · 보급 +55',
    '보병 훈련',
    '차량 생산',
    '보급 한도 +30',
    '자동 방어',
  ];
  const helpText = {
    move: '교전을 무시하고 이동해요',
    attack: '지면을 찍으면 적을 공격하며 전진해요',
    patrol: '시작점과 목적지를 왕복해요',
    stop: '예약을 지우고 정지해요',
    hold: '제자리에서 사거리 안의 적만 공격해요',
    army: '채굴기를 제외한 전투 병력을 선택해요',
    rally: '새 병력이 이동할 지점을 지정해요',
    build: '시설을 선택하고 지면을 클릭하세요',
    back: '건설 목록을 닫아요',
  };
  let hot = {},
    hoverTimer;
  function resetAction() {
    if (action) $('toast').textContent = '';
    build = -1;
    action = '';
    buildMenu = false;
    screen.style.cursor = 'default';
    uiKey = '';
    $('tip').hidden = true;
  }
  function select(list) {
    selected = [...new Set(list)].filter((id) => a.byId[id]?.s === 0);
    sel = new Set(selected);
    resetAction();
    hud();
  }
  function hud() {
    const f = a.teams[0];
    if (observer && !stress) {
      if (!replay) {
        const name = auto ? 'AI 대전　·　자동 관전' : 'AI 대전　·　Home 자동 관전';
        if ($('mission').textContent !== name) $('mission').innerHTML = icon('eye') + name;
      }
      html(
        'economy',
        '<div style="color:#73b8ff">청군　' +
          f.n +
          '</div><small>VS</small><div style="color:#ff8678">' +
          a.teams[1].n +
          '　적군</div>'
      );
    } else if (!stress) {
      html('m', f.m);
      html('g', f.g);
      html('n', f.n + f.reserved + '<em>/</em>' + f.cap);
    }
    html('clock', mmss(a.t));
    if (replay) {
      $('seek').value = a.t;
      html('elapsed', mmss(a.t));
      html('end', mmss(replay.end));
    }
    if (observer) return;
    if (a.t % 4 === 0 || !uiKey) {
      let slots = '';
      for (const [n, ids] of Object.entries(groups)) {
        const live = ids.filter((id) => a.byId[id]);
        if (!live.length) continue;
        slots +=
          '<button data-group="' +
          n +
          '" class="' +
          (live.every((id) => sel.has(id)) ? 'active' : '') +
          '"><b>' +
          n +
          '</b>' +
          live.length +
          '</button>';
      }
      html('groups', slots);
    }
    const list = selected.map((id) => a.byId[id]).filter(Boolean);
    if (list.length !== selected.length) {
      select(list.map((u) => u.id));
      return;
    }
    const u = list[0],
      key = [
        selected.join(','),
        u?.hp,
        u?.remain,
        u?.work,
        u?.prod.join(),
        u?.q.length,
        action,
        build,
        buildMenu,
        Math.floor(a.t / 10),
      ].join(':');
    if (key === uiKey) return;
    uiKey = key;
    hot = {};
    html(
      'selTitle',
      icon('army') +
        (u?.k >= 6 ? '선택 시설' : '선택 부대') +
        ' <strong>' +
        list.length +
        '</strong><span class="grow"></span><small>' +
        (u?.q.length ? '예약 명령 ' + u.q.length : list.length > 1 ? '더블클릭 · 같은 유닛 선택' : '') +
        '</small>'
    );
    let info = '',
      actions = '';
    function button(type) {
      hot[keysBy[type].toLowerCase()] = type;
      actions +=
        '<button class="act ' +
        (action === type ? 'active' : '') +
        '" data-do="' +
        type +
        '" data-tip="' +
        helpText[type] +
        '">' +
        icon(type, colors[type]) +
        '<span>' +
        labels[type] +
        '</span><kbd>' +
        keysBy[type] +
        '</kbd></button>';
    }
    if (!u) {
      info = '<div id="empty">유닛이나 건물을 선택하세요<br>드래그로 부대 선택　·　F2 전 병력</div>';
      button('army');
    } else {
      const k = u.k,
        b = U[k];
      info =
        '<div id="avatar">' +
        portraits[0][k] +
        '</div><div id="stats"><b>' +
        b.name +
        '</b><small>' +
        desc[k] +
        '</small><span class="bar"><i style="width:' +
        (u.hp / b.hp) * 100 +
        '%"></i></span><span class="hp">' +
        u.hp +
        ' / ' +
        b.hp +
        '</span><div class="row">' +
        icon('power') +
        b.power +
        icon('target') +
        b.range +
        icon('eye') +
        b.vision +
        '</div></div>';
      if (list.length > 1) {
        info += '<div id="roster">';
        const roster = list.length <= 12 ? list : list.filter((v, i) => list.findIndex((w) => w.k === v.k) === i);
        for (const v of roster) {
          const count = list.filter((w) => w.k === v.k).length;
          info +=
            '<button class="slot" data-id="' +
            v.id +
            '" data-tip="' +
            U[v.k].name +
            ' · 클릭으로 선택">' +
            portraits[v.s][v.k] +
            (list.length > 12 ? '<b>×' + count + '</b>' : '') +
            '<i style="width:' +
            (v.hp / U[v.k].hp) * 100 +
            '%"></i></button>';
        }
        info += '</div>';
      } else if (b.train.length || u.work) {
        const progress = u.work ? 1 - u.work / b.time : u.prod.length ? 1 - u.remain / U[u.prod[0]].time : 0;
        info +=
          '<div class="prod">' +
          (u.work
            ? '건설 중'
            : u.prod.length
              ? U[u.prod[0]].name + ' 생산 중　' + Math.ceil(u.remain / 20) + '초'
              : '생산 대기') +
          '<div>';
        for (let i = 0; i < 8; i++)
          info +=
            i < u.prod.length
              ? '<button class="slot" data-cancel="' +
                i +
                '" data-tip="생산 취소 · 비용 반환">' +
                portraits[0][u.prod[i]] +
                '</button>'
              : '<span class="slot"></span>';
        info += '</div><span class="bar"><i style="width:' + 100 * progress + '%"></i></span></div>';
      } else
        info +=
          '<div class="sub" style="border-left:1px solid #344957;padding:12px 18px">' +
          (u.k
            ? '우클릭으로 이동 · 적을 찍어 집중 공격<br>A + 클릭으로 공격 이동'
            : '수정이나 연료를 우클릭해 채취하세요.<br>B로 건설 메뉴를 열어요.') +
          '</div>';
      if (!u.work) {
        if (buildMenu || b.train.length) {
          const pool = buildMenu ? [6, 7, 8, 9, 10] : b.train;
          pool.forEach((n, i) => {
            const v = U[n],
              shortcut = 'QWERT'[i],
              tag = (buildMenu ? 'b' : 't') + n;
            hot[shortcut.toLowerCase()] = tag;
            actions +=
              '<button class="act ' +
              (build === n ? 'active' : '') +
              '" data-do="' +
              tag +
              '" data-tip="' +
              v.name +
              ' · ' +
              desc[n] +
              '&#10;수정 ' +
              v.m +
              '　연료 ' +
              v.g +
              '　' +
              v.time / 20 +
              '초">' +
              portraits[0][n] +
              '<span>' +
              v.name +
              '<br><span class="cost">' +
              v.m +
              (v.g ? ' / ' + v.g : '') +
              '</span></span><kbd>' +
              shortcut +
              '</kbd></button>';
          });
          button(buildMenu ? 'back' : 'rally');
        } else if (k < 6)
          for (const type of ['move', 'attack', 'patrol', 'stop', 'hold', list.some((v) => !v.k) ? 'build' : 'army'])
            button(type);
      }
    }
    html('orderName', buildMenu ? '시설 건설' : u && U[u.k].train.length ? '생산' : '명령');
    html('hint', buildMenu ? '수정 / 연료' : u && u.k >= 6 ? '큐 클릭으로 취소' : 'Shift + 클릭으로 예약');
    html('info', info);
    html('actions', actions);
  }
  function send(type, p = 0, k = 0, shift = false, id = 0, ids = selected) {
    if (observer || ended || !ids.length) return;
    pending.push({ s: 0, type, p, k, id, ids: [...ids], shift });
    if (p)
      marker = {
        p,
        end: performance.now() + 520,
        color: type === 'attack' || type === 'focus' ? '#ff6d60' : '#62ffcb',
      };
    beep(610);
  }
  function choose(type) {
    if (observer || !type) return;
    if (type === 'army') {
      select(a.units.filter((u) => !u.s && u.k > 0 && u.k < 6).map((u) => u.id));
      return;
    }
    if (type === 'hold' || type === 'stop') {
      send(type, 0, 0, keys.has('Shift'));
      resetAction();
    } else if (type === 'build') {
      buildMenu = true;
      action = '';
      build = -1;
    } else if (type === 'back') resetAction();
    else if (/^t\d/.test(type)) send('train', 0, +type.slice(1));
    else {
      build = /^b\d/.test(type) ? +type.slice(1) : -1;
      action = build >= 0 ? 'build' : type;
      screen.style.cursor = 'crosshair';
      toast((build >= 0 ? U[build].name : labels[type]) + ' 위치를 지정하세요　·　Esc 취소');
    }
    hud();
  }
  function orderAt(p, shift, context) {
    if (observer || !selected.length) return;
    if (context && action) {
      resetAction();
      $('toast').textContent = '';
      return;
    }
    const u = a.byId[selected[0]],
      v = a.byId[a.occ[p]],
      ore = a.ore.find((o) => dist(o.p, p) <= 1 && o.left);
    if (!u) return;
    let type = action || 'move';
    if (build >= 6) {
      if (!RTS.canBuild(a, 0, build, p, selected[0])) {
        toast('여기에 건설할 수 없어요');
        return;
      }
      send('build', p, build, shift);
    } else if (U[u.k].train.length) send('rally', ore?.p || p);
    else if ((context || type === 'attack') && v?.s && visible(v.p)) send('focus', p, 0, shift, v.id);
    else if (context && ore && visible(ore.p) && selected.some((id) => a.byId[id]?.k === 0))
      send('mine', ore.p, 0, shift);
    else send(type, p, 0, shift);
    if (!shift) resetAction();
    $('toast').textContent = '';
  }
  $('groups').onclick = (e) => {
    const k = e.target.closest('button')?.dataset.group;
    if (k) {
      select(groups[k]);
      if (e.detail > 1 && selected.length) focus(a.byId[selected[0]].p);
    }
  };
  $('actions').onclick = (e) => choose(e.target.closest('button')?.dataset.do);
  $('info').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const id = Number(b.dataset.id);
    if (b.dataset.cancel != null) send('cancel', 0, +b.dataset.cancel);
    else if (id)
      select(
        e.shiftKey
          ? selected.filter((n) => n !== id)
          : selected.length > 12 || e.ctrlKey
            ? selected.filter((n) => a.byId[n].k === a.byId[id].k)
            : [id]
      );
  };
  const inside = (u) => sx(u.p) >= 0 && sx(u.p) < sw && sy(u.p) > topSize && sy(u.p) < sh - dock;
  function selectArea(e) {
    const x = e.clientX,
      y = e.clientY,
      p = cell(x, y);
    let ids = [];
    if (Math.hypot(drag.x - x, drag.y - y) < 6) {
      let u = a.byId[a.occ[p]];
      if (!u || u.s)
        u = a.units.find((v) => !v.s && v.k < 6 && Math.hypot(sx(v.from) - x, sy(v.from) - y) < z * 0.56);
      if (u && !u.s) {
        const t = performance.now();
        ids =
          (t - lastClick < 330 && lastKind === u.k) || e.ctrlKey
            ? a.units.filter((v) => v.k === u.k && !v.s && inside(v)).map((v) => v.id)
            : [u.id];
        lastKind = u.k;
        lastClick = t;
      } else if (a.land[p] >= 5) {
        const ore = a.ore.find((o) => dist(p, o.p) <= 1);
        if (ore && visible(ore.p)) toast((ore.t ? '연료' : '수정') + ' 잔량 ' + ore.left);
      }
    } else {
      const list = a.units.filter(
        (v) => !v.s && (sx(v.p) - x) * (sx(v.p) - drag.x) <= 0 && (sy(v.p) - y) * (sy(v.p) - drag.y) <= 0
      );
      ids = list.filter((u) => u.k < 6).map((u) => u.id);
      if (!ids.length && list.length) ids = [list[0].id];
    }
    if (e.shiftKey)
      ids = ids.length === 1 && sel.has(ids[0]) ? selected.filter((n) => n !== ids[0]) : [...selected, ...ids];
    select(ids);
    if (ids.length) beep(800, 0.06);
  }
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  screen.onpointerdown = (e) => {
    const x = e.clientX,
      y = e.clientY;
    mouse = { x, y };
    if (e.button === 1 || (observer && e.button === 0)) {
      drag = { kind: 'pan', x, y, cx, cy };
      auto = false;
    } else if (e.button === 2 || action) {
      orderAt(cell(x, y), e.shiftKey, e.button === 2);
      return;
    } else drag = { kind: 'select', x, y };
    screen.setPointerCapture(e.pointerId);
  };
  screen.onpointermove = (e) => {
    mouse = { x: e.clientX, y: e.clientY };
    if (drag?.kind === 'pan') {
      cx = drag.cx + (drag.x - mouse.x) / z;
      cy = drag.cy + (drag.y - mouse.y) / z;
      camera();
    }
  };
  screen.onpointerup = (e) => {
    if (drag?.kind === 'select') selectArea(e);
    drag = null;
  };
  screen.onpointercancel = () => (drag = null);
  screen.onpointerleave = () => {
    if (!drag) mouse.x = -1;
  };
  screen.onwheel = (e) => {
    e.preventDefault();
    const x = e.clientX,
      y = e.clientY,
      px = (x - ox) / z,
      py = (y - oy) / z;
    zoom = clamp(zoom * (e.deltaY > 0 ? 0.88 : 1.137), 0.5, 2.4);
    camera();
    cx += px - (x - ox) / z;
    cy += py - (y - oy) / z;
    camera();
  };
  function miniCommand(e) {
    const b = mini.getBoundingClientRect(),
      p = pos(
        clamp(Math.floor(((e.clientX - b.left) * W) / b.width), 0, W - 1),
        clamp(Math.floor(((e.clientY - b.top) * H) / b.height), 0, H - 1)
      );
    if (e.button === 2 || action) orderAt(p, e.shiftKey, e.button === 2);
    else focus(p);
  }
  mini.onpointerdown = (e) => {
    if (e.button === 0 && !action) mini.setPointerCapture(e.pointerId);
    miniCommand(e);
  };
  mini.onpointermove = (e) => {
    if (mini.hasPointerCapture(e.pointerId)) miniCommand(e);
  };
  $('height').onclick = () => {
    high = !high;
    $('height').classList.toggle('active', high);
    lastFog = -1;
    toast(high ? '고지대 강조 · 시야 +4, 저지대 공격력 +15%' : '고지대 강조 끔');
  };
  $('home').onclick = () => {
    if (mode === 'demo') {
      auto = true;
      take = 0;
      toast('자동 관전 켜짐');
    } else focus(home(0));
  };
  function togglePause(v = !paused) {
    paused = v;
    $('pause').innerHTML = $('play').innerHTML = icon(paused ? 'play' : 'pause');
    $('pause').classList.toggle('active', paused);
    if (!replay && !ended) toast(paused ? '일시정지　·　Space로 재개' : '게임 재개');
  }
  $('pause').onclick = () => {
    if (ended) result();
    else if (replay && a.t === replay.end) {
      jump(0);
      togglePause(false);
    } else togglePause();
  };
  $('play').onclick = $('pause').onclick;
  $('speed').onclick = () => {
    speed = speed === 1 ? 2 : speed === 2 ? 4 : speed === 4 ? 0.5 : 1;
    $('speed').textContent = speed + '×';
  };
  $('sound').onclick = () => {
    sound = !sound;
    $('sound').innerHTML = icon(sound ? 'volume' : 'mute');
    beep();
  };
  window.onblur = () => {
    keys.clear();
    drag = null;
    mouse.x = -1;
  };
  window.onkeydown = (e) => {
    if (e.target === $('seek') && e.key.startsWith('Arrow')) return;
    if (e.key === 'Escape') {
      if (!$('dialog').hidden) closeBox();
      else if (action || buildMenu) resetAction();
      else menu();
      return;
    }
    if (!$('dialog').hidden) return;
    keys.add(e.key);
    const k = (e.code.startsWith('Key') ? e.code.slice(3) : e.key).toLowerCase();
    if (k === 'f1' || k === 'f2' || k === ' ' || k === 'home' || /^[0-9]$/.test(k)) e.preventDefault();
    if (e.repeat) return;
    if (k === ' ') $('pause').click();
    else if (k === 'f1') help();
    else if (k === 'v') $('height').click();
    else if (k === 'home') $('home').click();
    else if (!observer) {
      if (k === 'f2') choose('army');
      else if (/^[0-9]$/.test(k)) {
        if (e.ctrlKey || e.metaKey) {
          groups[k] = selected.slice();
          uiKey = '';
          toast(k + '번 부대 지정　·　' + selected.length + '기');
        } else if (groups[k]) {
          select(groups[k]);
          const now = performance.now();
          if (lastGroup === k && now - groupTime < 400 && selected.length) focus(a.byId[selected[0]].p);
          groupTime = now;
          lastGroup = k;
        }
      } else if (hot[k]) choose(hot[k]);
    }
  };
  window.onkeyup = (e) => {
    keys.delete(e.key);
    if (e.key === 'Shift' && action) resetAction();
  };
  document.onpointermove = (e) => {
    const tip = $('tip'),
      el = e.target.closest('[data-tip]');
    clearTimeout(hoverTimer);
    let text = el?.dataset.tip;
    if (!text && e.target === screen && !drag && !stress) {
      hoverTimer = setTimeout(() => {
        tip.hidden = true;
      }, 1200);
      const p = cell(e.clientX, e.clientY),
        v = a.byId[a.occ[p]];
      if (visible(p) && a.land[p] >= 5) {
        const o = a.ore.find((o) => dist(o.p, p) <= 1);
        if (o) text = (o.t ? '연료' : '수정') + '　' + o.left + (observer ? '' : '　·　채굴기로 우클릭');
      } else if (v && visible(v.p) && (v.k >= 6 || v.s || observer)) {
        text = U[v.k].name + '　' + v.hp + ' / ' + U[v.k].hp + '\n' + desc[v.k];
      }
    }
    if (!text) {
      tip.hidden = true;
      return;
    }
    tip.textContent = text;
    tip.hidden = false;
    tip.style.left = clamp(e.clientX + 12, 6, sw - tip.offsetWidth - 10) + 'px';
    tip.style.top = (e.clientY > sh / 2 ? e.clientY - tip.offsetHeight - 14 : e.clientY + 24) + 'px';
  };
  function closeBox() {
    $('dialog').hidden = true;
    $('tip').hidden = true;
    time = performance.now();
  }
  function box(title, content, buttons) {
    $('tip').hidden = true;
    $('dialog').hidden = false;
    keys.clear();
    drag = null;
    $('box').innerHTML = '<h2>' + title + '</h2><button id="close" aria-label="닫기">×</button>' + content;
    $('close').onclick = closeBox;
    for (const [i, [label, fn]] of buttons.entries()) {
      const button = document.createElement('button');
      button.textContent = label;
      button.onclick = fn;
      if (!i) button.className = 'primary';
      $('box').append(button);
    }
  }
  function menu() {
    box('게임 메뉴', '<p>루멘 협곡　·　시드 ' + seed + '　·　' + mmss(a.t) + '</p>', [
      ['계속하기', closeBox],
      ['조작법', help],
      ['리플레이', replays],
      ['새 게임', () => (location.search = '?seed=' + seed)],
      ['AI 대전 관전', () => (location.search = '?demo=1&seed=' + seed)],
      ['500 대 500 부하 테스트', () => (location.search = '?stress=1')],
    ]);
  }
  function help() {
    box(
      '작전 안내',
      '<dl><dt>적 사령부를 모두 파괴하세요</dt><dd>채굴기로 수정과 연료를 채취해 병영과 군수공장에서 병력을 생산하세요. 보급소는 한도를 30 늘려요.</dd><dt>선택과 이동</dt><dd>클릭 · 드래그로 선택, 더블클릭으로 화면 안의 같은 유닛 선택, Shift로 추가, F2로 전 병력 선택. Ctrl + 숫자로 부대를 지정하고 숫자 두 번으로 이동해요.</dd><dt>부대 명령</dt><dd>우클릭으로 이동 · 공격 · 채취, A 공격 이동, M 이동, P 순찰, H 홀드, S 정지. Shift를 누른 채 명령을 예약해요. Esc로 취소해요.</dd><dt>건설과 생산</dt><dd>채굴기 선택 후 B로 건설, 건물 선택 후 Q · W · E로 생산해요. 큐를 클릭하면 취소하고, 우클릭 또는 R로 집결지를 지정해요.</dd><dt>상성과 시야</dt><dd>돌격병 → 레일건병 → 화염병 → 돌격병 순으로 강해요. V로 고지대를 강조해요. 높은 곳은 시야 +4, 저지대 공격력 +15%예요. 낮은 곳에서는 3칸 안의 고지대만 보여요.</dd><dt>카메라와 시간</dt><dd>방향키 · 휠 버튼 드래그 · 미니맵으로 이동, 휠로 확대, Home으로 본진 또는 자동 관전, Space로 일시정지해요.</dd></dl>',
      [['확인', closeBox]]
    );
  }
  function result() {
    box(
      observer ? (a.win ? '적군' : '청군') + ' 승리' : a.win ? '패배' : '승리',
      '<p>경기 시간 ' + mmss(a.t) + ' · 청군 처치 ' + a.teams[0].kills + ' · 적군 처치 ' + a.teams[1].kills + '</p>',
      [
        ['다시 보기', () => watch()],
        ['리플레이 내보내기', download],
        ['새 경기', () => location.reload()],
      ]
    );
  }
  $('menu').onclick = menu;
  $('help').onclick = help;
  $('replays').onclick = replays;
  function replays() {
    box(
      '리플레이',
      '<p>현재 경기　' + mmss(a.t) + '　·　명령 ' + log.length + '건<br>파일에는 초기 설정과 명령만 저장해요.</p>',
      [
        ...(replay ? [['원래 경기로 돌아가기', leave]] : [['현재 경기 다시 보기', () => watch()]]),
        ['파일로 내보내기', download],
        ['파일 불러오기', () => $('file').click()],
      ]
    );
  }
  function download() {
    const data = { version: 1, mode, seed, ticks: replay ? replay.end : a.t, commands: log };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'iron-tide-' + seed + '-' + data.ticks + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  let suspended = null;
  const economyHTML = $('economy').innerHTML;
  function watch(file) {
    if (!suspended)
      suspended = { a, log, snaps, seed, mode, selected, cx, cy, zoom, paused, ended, pending, terrain, speed, auto };
    if (file) {
      a = file.a;
      mode = file.mode;
      seed = file.seed;
      log = file.commands;
      snaps = file.snaps;
      terrain = Art.ground(a);
    }
    replay = { end: file ? file.ticks : a.t, index: 0 };
    pending = [];
    ended = false;
    $('seek').max = replay.end;
    resetAction();
    closeBox();
    jump(0);
    setup();
    togglePause(false);
  }
  function jump(t) {
    const r = seek(a, log, snaps, t);
    a = r.a;
    replay.index = r.index;
    lastFog = -1;
    lag = 0;
    trails = [];
    sparks = [];
    take = 0;
    if (auto) {
      aim = a.lastHit[0] || home(0);
      take = a.t + 18;
      cx = X(aim) + 0.5;
      cy = Y(aim) + 0.5;
    }
    hud();
  }
  function leave() {
    if (!suspended) return;
    replay = null;
    closeBox();
    const old = suspended;
    suspended = null;
    ({ a, log, snaps, seed, mode, paused, ended, pending, terrain, speed } = old);
    $('economy').innerHTML = economyHTML;
    $('speed').textContent = speed + '×';
    setup();
    cx = old.cx;
    cy = old.cy;
    zoom = old.zoom;
    auto = old.auto;
    camera();
    select(old.selected);
    trails = [];
    sparks = [];
    lag = 0;
    togglePause(paused);
    if (ended) result();
  }
  $('leave').onclick = leave;
  $('seek').oninput = (e) => {
    togglePause(true);
    jump(+e.target.value);
  };
  $('file').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = '';
    try {
      if (file.size > 32 * 1024 * 1024) throw Error();
      const data = JSON.parse(await file.text()),
        { commands, ticks, seed, mode } = data;
      const valid = (n, limit) => Number.isInteger(n) && n >= 0 && n <= limit;
      if (
        data.version !== 1 ||
        !['play', 'stress', 'demo'].includes(mode) ||
        !valid(ticks, 432000) ||
        !valid(seed, 4294967295) ||
        !Array.isArray(commands)
      )
        throw Error();
      let prev = 0;
      for (const c of commands) {
        if (
          !valid(c.t, ticks - 1) ||
          c.t < prev ||
          !valid(c.s, 1) ||
          !valid(c.p, N - 1) ||
          !valid(c.k, 10) ||
          !Array.isArray(c.ids) ||
          c.ids.length > 1200 ||
          !c.ids.every((i) => valid(i, 1000000)) ||
          ![
            'move',
            'attack',
            'hold',
            'stop',
            'patrol',
            'focus',
            'mine',
            'build',
            'train',
            'rally',
            'cancel',
          ].includes(c.type) ||
          (c.type === 'focus' && !valid(c.id, 1000000)) ||
          (c.type === 'build' && c.k < 6)
        )
          throw Error();
        prev = c.t;
      }
      const base = create(seed, mode),
        index = [save(base, 0)];
      let i = 0,
        last = performance.now();
      box('리플레이 준비 중', '<p id="loading">명령을 검토하고 있어요.</p>', []);
      $('close').hidden = true;
      for (let t = 0; t < ticks; t += 200) {
        i = RTS.advance(base, commands, i, Math.min(ticks, t + 200));
        index.push(save(base, i));
        if (performance.now() - last > 60) {
          if (!$('loading') || $('dialog').hidden) return;
          $('loading').textContent = '탐색 지점 생성 중　' + Math.floor((100 * base.t) / ticks) + '%';
          await new Promise((r) => setTimeout(r, 0));
          last = performance.now();
        }
      }
      watch({ ...data, a: base, snaps: index });
    } catch (err) {
      box('불러오기 실패', '<p>지원하는 IRON TIDE 리플레이 파일인지 확인하세요.</p>', [['닫기', closeBox]]);
    }
  };
  function run(now) {
    if (replay) {
      if (a.t >= replay.end) {
        togglePause(true);
        return;
      }
      replay.index = RTS.advance(a, log, replay.index, a.t + 1);
    } else {
      const n = log.length,
        m = pending.length;
      step(a, pending, log, true);
      pending = [];
      if (m && log.slice(n).filter((c) => !c.s).length < m)
        toast('명령을 실행하지 못했어요. 자원과 보급량, 위치를 확인하세요.');
      if (a.t % 200 === 0) snaps.push(save(a, log.length));
      if (a.win >= 0) {
        ended = true;
        paused = true;
        result();
      }
    }
    events(now);
  }
  function frame(now) {
    const dt = clamp(now - time, 0, 200);
    time = now;
    if ($('dialog').hidden) {
      if (!paused && !ended) lag += dt * speed;
      while (lag >= 50 && !paused && !ended) {
        lag -= 50;
        const t = performance.now();
        run(now);
        simSum += performance.now() - t;
        tickCount++;
      }
      const edge = !observer && mouse.x >= 0 && !drag;
      const dx =
        +(keys.has('ArrowRight') || (edge && mouse.x > sw - 6)) - +(keys.has('ArrowLeft') || (edge && mouse.x < 5));
      const dy =
        +(keys.has('ArrowDown') || (edge && mouse.y > sh - 6)) -
        +(keys.has('ArrowUp') || (edge && mouse.y >= topSize && mouse.y < topSize + 5));
      if (dx || dy) {
        auto = false;
        cx += (dx * dt * 0.7) / z;
        cy += (dy * dt * 0.7) / z;
      }
      if (auto && !paused) {
        if (a.t > take + 45 || !take) {
          const scout = a.units.find((u) => u.k === 3 && u.cmd?.type === 'move' && Math.abs(X(u.p) - 64) < 18);
          let target = scout?.p;
          if (!target) {
            const army = a.units.filter((u) => u.k && u.k < 6 && u.cmd?.type === 'attack');
            if (army.length) target = army[0].p;
            else {
              const base = a.units.filter((u) => u.k === 6);
              target = base[Math.floor(a.t / 180) % base.length]?.p || home(0);
            }
          }
          aim = target;
        }
        const f = 1 - Math.exp(-dt * 0.003);
        cx += (X(aim) + 0.5 - cx) * f;
        cy += (Y(aim) + 0.5 - cy) * f;
      }
      camera();
    }
    const t = performance.now();
    draw(now);
    hud();
    if (now > notice) $('toast').textContent = '';
    renderSum += performance.now() - t;
    frames++;
    if (now - sample >= 500) {
      fps = (frames * 1000) / (now - sample);
      simMs = simSum / Math.max(tickCount, 1);
      renderMs = renderSum / frames;
      if (stress)
        html(
          'metrics',
          '<strong>' +
            fps.toFixed(1) +
            ' FPS</strong>\nSim     ' +
            simMs.toFixed(2) +
            ' ms\nRender  ' +
            renderMs.toFixed(2) +
            ' ms\nUnits   ' +
            (a.teams[0].n + a.teams[1].n)
        );
      sample = now;
      frames = tickCount = renderSum = simSum = 0;
    }
    requestAnimationFrame(frame);
  }
  window.addEventListener('resize', resize);
  setup();
  time = sample = performance.now();
  requestAnimationFrame(frame);
})();
