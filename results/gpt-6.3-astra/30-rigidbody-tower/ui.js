'use strict';
const $ = (s) => document.querySelector(s),
  $id = (s) => document.getElementById(s);
const paths = {
  demo: '<path d="M4 10a8 8 0 0 1 13.5-4L20 8m0-5v5h-5M20 14a8 8 0 0 1-13.5 4L4 16m0 5v-5h5"/><path fill="currentColor" stroke="none" d="M10 8.5v7l5-3.5Z"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3Zm13 1 5 5m0-5-5 5"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3Zm13-1q4 4 0 8m3-11q7 7 0 14"/>',
  full: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 3.8 2.2Q12 12 12 13.6M12 17v.1"/>',
  aim: '<circle cx="12" cy="12" r="7.6"/><circle cx="12" cy="12" r="2"/><path d="M2 12h4m12 0h4M12 2v4m0 12v4"/>',
  fit: '<path d="M3 8V4h5m8 0h5v4m0 8v4h-5m-8 0H3v-4M7 10l5-3 5 3v5l-5 3-5-3Zm0 0 5 3 5-3m-5 3v5"/>',
  point:
    '<circle cx="8" cy="8" r="5"/><circle cx="16" cy="16" r="5"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>',
  normal: '<path d="m3 15 9 5 9-5-5-3m-8 0-5 3m9 0V3m-4 4 4-4 4 4"/>',
  sleep: '<path d="M10 4a8.6 8.6 0 1 0 10 10A8.3 8.3 0 0 1 10 4ZM15 4h5l-5 5h5"/>',
  mouse: '<rect x="5" y="2.3" width="14" height="19" rx="7"/><path d="M12 6v4"/>',
  orbit: '<path d="M7 17c-7-2-7-9 1-10m8 0c8 1 9 9-1 10H9m3-3-3 3 3 3"/><circle cx="12" cy="9" r="3"/>',
  zoom: '<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6M7 10h6m-3-3v6"/>',
  reset: '<path d="M4 10a8.3 8.3 0 1 1 .6 6M4 4v6h6"/>',
  pause:
    '<g fill="currentColor" stroke="none"><rect x="6" y="4" width="4.4" height="16" rx="1"/><rect x="14" y="4" width="4.4" height="16" rx="1"/></g>',
  play: '<path d="M7 4.5v15l12-7.5Z" fill="currentColor"/>',
  step: '<path d="M6 5v14l10-7Z" fill="currentColor"/><path d="M19 5v14" stroke-width="2.6"/>',
  cube: '<path d="m3 7 9-5 9 5v10l-9 5-9-5Zm0 0 9 5 9-5m-9 5v10"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
};
const icon = (name) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  paths[name] +
  '</svg>';
const sceneText = [
  ['타워', '20층 타워', '블록 20개를 쌓아 올린 탑이에요.\n공을 쏴서 무너뜨려 보세요.', '공 발사'],
  ['젠가', '젠가', '가운데 블록을 하나씩 빼 보세요.\n블록을 직접 잡아 빼도 돼요.', '블록 빼기'],
  ['도미노', '도미노', '도미노 200개가 곡선과 계단을 따라\n차례로 넘어져요.', '밀어 주기'],
  ['출렁다리', '출렁다리', '무거운 상자를 더 올려 보세요.\n경첩 17개가 다리를 지탱해요.', '상자 추가'],
  ['래그돌', '래그돌', '계단을 구르는 인형의 팔과 다리가\n어느 쪽으로 굽는지 살펴보세요.', '밀어 주기'],
  ['총알', '얇은 벽', '두께 2.5 cm의 벽에 총알 100발을\n초속 225~337 m로 쏴요.', '100발 발사'],
  ['T자 회전', 'T자 회전', '중력이 없는 공간에서 손잡이를 돌리면\n회전축이 주기적으로 뒤집혀요.', '회전 가속'],
  ['그릇', '3,000개의 강체', '구, 박스, 캡슐, 팔면체를 담았어요.\n다시 튀어 오르게 해 보세요.', '튀어 올리기'],
];
function miniature(index) {
  let art = '',
    color = ['#2961ec', '#ffb11c', '#fc6236', '#24b9b0', '#93b2d6', '#344e75', '#eed1a1'];
  function iso(x, y, w, h, d, i) {
    let f = color[i];
    art +=
      '<g transform="translate(' +
      x +
      ' ' +
      y +
      ')"><path d="M0 0 ' +
      w +
      ' -' +
      d +
      'v' +
      h +
      'L0 ' +
      h +
      ' ' +
      -w +
      ' ' +
      (h - d) +
      'v-' +
      h +
      'Z" fill="' +
      f +
      '"/><path d="M0 0 ' +
      w +
      ' -' +
      d +
      'v' +
      h +
      'L0 ' +
      h +
      'Z" fill="#132440" opacity=".24"/><path d="M0 0 ' +
      w +
      ' -' +
      d +
      ' 0 -' +
      2 * d +
      ' ' +
      -w +
      ' -' +
      d +
      'Z" fill="' +
      f +
      '"/><path d="M0 0 ' +
      w +
      ' -' +
      d +
      ' 0 -' +
      2 * d +
      ' ' +
      -w +
      ' -' +
      d +
      'Z" fill="white" opacity=".29"/></g>';
  }
  function bar(x, y, w, h, r, c) {
    art +=
      '<g transform="translate(' +
      x +
      ' ' +
      y +
      ') rotate(' +
      r +
      ')"><rect width="' +
      w +
      '" height="' +
      h +
      '" rx="2" fill="' +
      color[c] +
      '"/><rect width="' +
      w * 0.25 +
      '" height="' +
      h +
      '" x="' +
      w * 0.75 +
      '" rx="1" fill="#10244e" opacity=".2"/></g>';
  }
  function ball(x, y, r, c) {
    art +=
      '<circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="' +
      r +
      '" fill="' +
      color[c] +
      '"/><circle cx="' +
      (x - r * 0.28) +
      '" cy="' +
      (y - r * 0.34) +
      '" r="' +
      r * 0.32 +
      '" fill="white" opacity=".45"/>';
  }
  if (index === 0) {
    for (let i = 0; i < 8; i++) iso(50, 59 - i * 6.2, 17, 5.9, 5, [0, 1, 1, 1, 0, 1, 1, 2][i]);
  } else if (index === 1) {
    for (let i = 0; i < 6; i++) {
      let x = 50 + ((i % 3) - 1) * 2,
        y = 55 - i * 7.8;
      iso(x, y, 21, 7.6, 6, i % 2 ? 1 : 6);
      for (let j = 1; j <= 2; j++)
        art +=
          '<path stroke="#94521b" opacity=".6" stroke-width=".8" d="M' +
          (x + (i % 2 ? -7 : 7) * j) +
          ' ' +
          (y - 2 * j) +
          'v7.5"/>';
    }
  } else if (index === 2) {
    for (let i = 5; i >= 0; i--) {
      let r = [-62, -44, -28, -12, 0, 0][i],
        x = 18 + 12 * i,
        y = 52 - i * 2;
      bar(
        x + 34 * Math.sin((r * PI) / 180),
        y - 34 * Math.cos((r * PI) / 180),
        10,
        34,
        r,
        [1, 1, 2, 2, 0, 0][i],
      );
    }
  } else if (index === 3) {
    art += '<path d="M10 27 Q50 72 90 27" stroke="#304873" stroke-width="3" fill="none"/>';
    for (let j = 0; j < 9; j++) {
      let k = j - 4;
      bar(13 + j * 8, 48 - k * k * 1.11, 7, 8, -k * 7, j % 2 ? 1 : 2);
    }
    for (let x of [7, 86]) bar(x, 19, 8, 36, 0, 5);
    iso(51, 29, 11, 12, 4, 0);
  } else if (index === 4) {
    art += '<path d="M19 33H34V43H49V53H76V62H19Z" fill="#b2c7e0"/>';
    bar(49, 18, 14, 22, -24, 1);
    bar(44, 29, 20, 7, -43, 2);
    bar(57, 35, 21, 7, 13, 0);
    bar(72, 36, 8, 17, 20, 5);
    bar(58, 30, 19, 7, -37, 2);
    ball(47, 13, 9, 1);
  } else if (index === 5) {
    art +=
      '<path d="M63 5 82 13V60L63 51Z" fill="#3065ed"/><path d="M63 5 68 3 86 11 82 13 82 60 86 57 86 11 82 13" fill="#1847b8"/>';
    for (let i = 0; i < 3; i++) {
      let x = [54, 43, 57][i];
      bar(x - 32, 20 + 13 * i, 28, 3, -10, 1);
      ball(x, 16 + 13 * i, 5, 2);
    }
  } else if (index === 6) {
    art +=
      '<path d="M30 12C0 30 38 63 70 48S66 3 65 4" stroke="#88a9f9" stroke-width="2" fill="none" stroke-dasharray="4 3"/>';
    bar(42, 22, 12, 39, -22, 1);
    bar(23, 25, 49, 12, -22, 1);
    bar(23, 25, 7, 12, -22, 0);
    bar(62, 9, 7, 12, -22, 0);
    bar(54, 52, 12, 8, -22, 5);
  } else {
    art += '<ellipse cx="50" cy="34" rx="33" ry="12" fill="#96baf1"/>';
    for (let i = 0; i < 19; i++)
      ball(25 + (i % 6) * 10 + (i % 3), 31 + Math.floor(i / 6) * 4, 6, (i * 3 + Math.floor(i / 6)) % 5);
    for (let i = 0; i < 4; i++) ball(35 + i * 10, [10, 20, 8, 23][i], 5, [1, 2, 0, 1][i]);
    art +=
      '<path d="M17 34Q50 54 83 34Q76 63 50 63T17 34" fill="#3b74e8"/><path d="M22 39Q35 58 52 61Q29 63 22 39" fill="#95bdff"/>';
  }
  return (
    '<svg aria-hidden="true" viewBox="0 0 100 70"><ellipse cx="51" cy="59" rx="30" ry="4.3" fill="#416398" opacity=".13"/>' +
    art +
    '</svg>'
  );
}

class AudioLab {
  constructor() {
    this.on = false;
    this.next = 0;
  }
  toggle() {
    this.ctx ??= new AudioContext();
    this.ctx.resume();
    this.on = !this.on;
    $id('sound').classList.toggle('active', this.on);
    $id('sound').innerHTML = icon(this.on ? 'sound' : 'mute');
    $id('sound').title = this.on ? '소리 끄기 (M)' : '소리 켜기 (M)';
    $id('sound').setAttribute('aria-label', $id('sound').title);
  }
  impact(strength, p, a, b) {
    if (!this.on || this.ctx.currentTime < this.next || strength < 0.21) return;
    const ac = this.ctx,
      t = ac.currentTime,
      metal = a.tag === 'wall' || b.tag === 'wall',
      wood = a.tag === 'wood' || b.tag === 'wood';
    this.next = t + (metal ? 0.021 : 0.036);
    const f = (metal ? 1140 : wood ? 315 : 128) + ((a.id * 7 + b.id * 19) % 87);
    for (let k = 0; k < 3; k++) {
      let osc = ac.createOscillator(),
        amp = ac.createGain(),
        duration = (metal ? 0.28 : wood ? 0.084 : 0.14) / (1 + k * 0.45);
      osc.type = k === 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f * [1, 2.39, 4.25][k], t);
      osc.frequency.exponentialRampToValueAtTime(f * [0.65, 1.82, 3.6][k], t + duration);
      amp.gain.setValueAtTime(0, t);
      amp.gain.linearRampToValueAtTime(Math.min(0.13, 0.04 * Math.sqrt(strength)) / (1 + k), t + 0.002);
      amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      osc.connect(amp);
      amp.connect(ac.destination);
      osc.start(t);
      osc.stop(t + duration + 0.01);
    }
  }
}
async function report() {
  $id('report').hidden = false;
  window.__verify = { done: false, checks: [] };
  const wait = () => new Promise((r) => setTimeout(r, 1));
  await wait();
  window.__verify = await verify((checks, status) => {
    $id('status').textContent = '측정 중 · ' + status;
    $('progress').value = checks.length;
    if ($('tbody').childElementCount !== checks.length)
      $('tbody').innerHTML = checks
        .map(
          (r) =>
            '<tr><td>' +
            r.name +
            '</td><td>' +
            r.measured +
            '</td><td>' +
            r.expected +
            '</td><td class="' +
            (r.pass ? '' : 'fail') +
            '">' +
            (r.pass ? '통과' : '실패') +
            '</td></tr>',
        )
        .join('');
  }, wait);
  const list = window.__verify.checks;
  $id('status').textContent = '완료 · ' + list.filter((c) => c.pass).length + ' / ' + list.length + ' 통과';
}
const query = new URLSearchParams(location.search);
function startLab() {
  const canvas = $id('view'),
    stage = new Stage(canvas),
    audio = new AudioLab(),
    nav = $('nav'),
    buttons = [];
  let index,
    w,
    rate = 1,
    paused = false,
    demo = query.get('demo') === '1',
    demoActed = false;
  let acc = 0,
    last = performance.now(),
    frames = 0,
    fpsTime = last,
    dirty = true,
    toastTimer,
    drag = null,
    points = new Map(),
    pinch;
  const toast = (str) => {
    $id('toast').textContent = str;
    $id('toast').classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $id('toast').classList.remove('on'), 1400);
  };
  for (let el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon);
  for (let i = 0; i < 8; i++) {
    const btn = document.createElement('button');
    btn.innerHTML = '<small>0' + (i + 1) + '</small>' + miniature(i) + '<span>' + sceneText[i][0] + '</span>';
    btn.title = sceneText[i][1] + ' (' + (i + 1) + ')';
    btn.onclick = () => select(i);
    buttons.push(btn);
    nav.appendChild(btn);
  }
  function pause(p) {
    paused = p;
    acc = 0;
    dirty = true;
    $id('play').innerHTML = icon(p ? 'play' : 'pause');
    $id('play').title = p ? '재생 (Space)' : '일시 정지 (Space)';
    $id('play').setAttribute('aria-label', p ? '재생' : '일시 정지');
  }
  function select(i) {
    drag = null;
    points.clear();
    demoActed = false;
    index = (i + 8) % 8;
    w = scenes[index]();
    stage.init(w, index);
    w.impact = audio.impact.bind(audio);
    pause(false);
    let [, name, desc, action] = sceneText[index];
    $id('num').textContent = 'SCENE 0' + (index + 1);
    $('h1').textContent = name;
    $id('desc').textContent = desc;
    $('#action span').textContent = action;
    buttons.forEach((b, k) => {
      b.classList.toggle('current', index === k);
      b.setAttribute('aria-pressed', index === k);
    });
    buttons[index].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    $id('demo').classList.toggle('active', demo);
    $id('demo').setAttribute('aria-pressed', demo);
    $id('demo').title = demo ? '자동 재생 끄기' : '자동 재생 켜기';
    last = performance.now();
    dirty = true;
  }
  function act() {
    const first = w.bodies.length;
    switch (index) {
      case 0:
        launch(w, stage.camera.position.toArray(), w.aim);
        break;
      case 1:
        if (w.order.length) w.remove();
        else toast('가운데 블록을 모두 뺐어요');
        break;
      case 2:
        w.start();
        break;
      case 3:
        w.load();
        break;
      case 4:
        w.push();
        break;
      case 5:
        w.fire();
        break;
      case 6:
        if (len(w.top.w) < 32) {
          w.top.w = mul(w.top.w, 1.25);
        } else toast('최대 회전 속도예요');
        break;
      case 7: {
        const rnd = rng(432 + w.tick);
        for (let b of w.moving) {
          impulse(b, b.p, V(-b.p[0] * 0.18, 4 + rnd() * 4, -b.p[2] * 0.18));
        }
        break;
      }
    }
    for (let b of w.bodies.slice(first)) stage.attach(b);
    dirty = true;
  }
  $id('action').onclick = act;
  $id('reset').onclick = () => select(index);
  $id('play').onclick = () => pause(!paused);
  $id('step').onclick = () => {
    pause(true);
    w.step();
  };
  $id('demo').onclick = () => {
    demo = !demo;
    if (demo) select(0);
    else {
      $id('demo').classList.remove('active');
      $id('demo').setAttribute('aria-pressed', false);
      $id('demo').title = '자동 재생 켜기';
    }
  };
  $id('fit').onclick = () => {
    stage.fit();
    dirty = true;
  };
  $id('rate').onclick = () => {
    let rates = [1, 2, 0.25, 0.5];
    rate = rates[(rates.indexOf(rate) + 1) % 4];
    $id('rate').textContent = rate + '×';
  };
  function unlockAudio() {
    if (!audio.ctx && typeof AudioContext !== 'undefined') audio.toggle();
    window.removeEventListener('pointerdown', unlockAudio);
    window.removeEventListener('keydown', unlockAudio);
  }
  window.addEventListener('pointerdown', unlockAudio);
  window.addEventListener('keydown', unlockAudio, true);
  $id('sound').onclick = () => audio.toggle();
  $id('full').onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  };
  $id('help').onclick = () => $id('guide').showModal();
  $('.close').onclick = () => $id('guide').close();
  for (let name of Object.keys(stage.debug))
    $id(name).onclick = () => {
      stage.debug[name] = !stage.debug[name];
      dirty = true;
      $id(name).setAttribute('aria-pressed', stage.debug[name]);
      $id('legends').innerHTML = Object.keys(stage.debug)
        .filter((k) => stage.debug[k])
        .map(
          (k) =>
            '<span><b style="background:' +
            { points: '#ff5a00', normals: '#e62d70', sleep: '#16c9b1' }[k] +
            '"></b>' +
            $id(k).getAttribute('aria-label') +
            '</span>',
        )
        .join('<br>');
    };
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.altKey || e.ctrlKey || $id('guide').open) return;
    const key = e.key.toLowerCase(),
      id = {
        ' ': 'play',
        '.': 'step',
        f: 'action',
        m: 'sound',
        n: 'normals',
        s: 'sleep',
        p: 'points',
        c: 'fit',
        r: 'reset',
        '?': 'help',
      }[key];
    if (id) {
      e.preventDefault();
      if (!e.repeat || key === '.') $id(id).click();
    }
    if (e.repeat) return;
    if (/^[1-8]$/.test(key)) select(+key - 1);
    if (key === 'arrowleft' || key === 'arrowright') select(index + (key === 'arrowright' ? 1 : -1));
  });
  function zoom(f) {
    stage.zoom = clamp(stage.zoom * f, 0.32, 2.35);
    stage.orbit();
    dirty = true;
  }
  const dist = () => {
    let [a, b] = Array.from(points.values());
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom(Math.exp(e.deltaY * 0.001));
  };
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.style.cursor = 'grabbing';
    if (points.size === 2) {
      pinch = dist();
      w.drag = drag = null;
      return;
    }
    let hit = e.button === 0 ? stage.pick(e) : null;
    if (hit) {
      const { p, b } = hit;
      if (w.wakeIsland) w.wakeAll();
      w.drag = { b, at: local(b, p.toArray()), to: p.toArray() };
      drag = new T.Plane().setFromNormalAndCoplanarPoint(stage.camera.getWorldDirection(new T.Vector3()), p);
    }
    dirty = true;
  };
  canvas.onpointermove = (e) => {
    const old = points.get(e.pointerId);
    if (!old) return;
    points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (points.size === 2) {
      const d = dist();
      if (d > 0 && pinch > 0) zoom(pinch / d);
      pinch = d;
      return;
    }
    if (drag && w.drag) {
      let p = stage.cast(e).intersectPlane(drag, new T.Vector3());
      if (p) w.drag.to = p.toArray();
    } else {
      stage.yaw -= (e.clientX - old.x) * 0.007;
      stage.pitch = clamp(stage.pitch + (e.clientY - old.y) * 0.006, 0.005, 1.49);
      stage.orbit();
    }
    dirty = true;
  };
  canvas.onpointerup =
    canvas.onpointercancel =
    canvas.onlostpointercapture =
      (e) => {
        points.delete(e.pointerId);
        if (!points.size) {
          w.drag = drag = null;
          canvas.style.cursor = 'grab';
        }
        dirty = true;
      };
  window.addEventListener('resize', () => {
    stage.resize();
    dirty = true;
  });
  function frame(now) {
    let elapsed = clamp((now - last) * 0.001, 0, 0.09);
    last = now;
    if (!paused) {
      acc += elapsed * rate;
      let start = performance.now();
      while (acc >= w.dt) {
        w.step();
        dirty = true;
        acc -= w.dt;
        if (demo && !demoActed && w.time > 1.7) {
          if (index === 0 || index === 1 || index === 3 || index === 7) act();
          demoActed = true;
        }
        if (performance.now() - start > 26) {
          acc = Math.min(acc, 0.06);
          break;
        }
      }
      if (demo && w.time >= [6, 5, 29, 6, 11, 5.3, 8, 6][index]) select(index + 1);
    }
    if (dirty) {
      stage.render();
      dirty = false;
      let t = Math.floor(w.time * 1000 + 1e-6),
        pad = (n) => String(n).padStart(2, '0');
      $id('time').textContent =
        pad(Math.floor(t / 60000)) +
        ':' +
        pad(Math.floor(t / 1000) % 60) +
        '.' +
        String(t % 1000).padStart(3, '0');
      const label =
        index === 5
          ? w.rounds.filter((b) => b.wallHit).length + ' / ' + w.rounds.length + ' HIT'
          : w.moving.filter((b) => b.active).length.toLocaleString('en-US') + ' BODIES';
      if ($id('count').dataset.label !== label) {
        $id('count').innerHTML = icon('cube') + label;
        $id('count').dataset.label = label;
      }
    }
    frames++;
    if (now - fpsTime >= 500) {
      $id('fps').textContent = Math.round((frames * 1000) / (now - fpsTime)) + ' FPS';
      fpsTime = now;
      frames = 0;
    }
    requestAnimationFrame(frame);
  }
  select(demo ? 0 : clamp(parseInt(query.get('scene'), 10) || 1, 1, 8) - 1);
  requestAnimationFrame(frame);
}
if (query.get('verify') === '1') report();
else startLab();
