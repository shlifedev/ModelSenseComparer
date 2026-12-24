'use strict';
(() => {
  const $ = (id) => document.getElementById(id),
    { V, dt, clamp, mix, flat, facing, bearing, delta, step, aim } = Sim;
  const query = new URLSearchParams(location.search);
  let demo = query.get('demo') === '1',
    seed = query.has('seed') ? Number(query.get('seed')) >>> 0 : 777;
  let world = Sim.city(seed);
  if (query.get('verify') === '1') {
    window.__verify = { done: false, checks: [] };
    $('hud').hidden = true;
    $('check').hidden = false;
    const checks = Trials.verify(world);
    $('check').innerHTML =
      '<section><h2>SLIPLINE &nbsp; / &nbsp; 물리 검증</h2><p>시드 ' +
      seed +
      ' · 120 Hz 고정 타임스텝</p><table><thead><tr><th>검사 항목</th><th>측정값</th><th>기준</th><th>결과</th></tr></thead><tbody>' +
      checks
        .map(
          (c) =>
            '<tr><td>' +
            c.name +
            '</td><td>' +
            c.measured +
            '</td><td>' +
            c.expected +
            '</td><td class="' +
            (c.pass ? '' : 'fail') +
            '">' +
            (c.pass ? 'PASS' : 'FAIL') +
            '</td></tr>'
        )
        .join('') +
      '</tbody></table></section>';
    window.__verify = { done: true, checks };
    return;
  }
  let canvas = $('view'),
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
  let scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(61, 1, 0.06, 1750);
  scene.background = new THREE.Color(0xaac6da);
  scene.fog = new THREE.FogExp2(0xadd3e4, 0.0026);
  let key = new THREE.DirectionalLight(0xffebc8, 2.45);
  key.position.set(4, 8, -3);
  scene.add(key);
  let rim = new THREE.DirectionalLight(0xc7edff, 1.27);
  rim.position.set(-4, 3, 3);
  scene.add(rim, new THREE.HemisphereLight(0xfff7ec, 0x90b9ec, 1.97));
  const updateCity = Skyline.populate(renderer, scene, world);
  let player = Rider.create(scene),
    ghost = null;
  function resize() {
    let w = innerWidth,
      h = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7, Math.sqrt(3100000 / (w * h))));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  addEventListener('resize', resize);
  const fxMat = (color, opacity = 1) =>
    new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1 });
  const cableMat = fxMat(0xedff2d),
    border = fxMat(0x213014),
    up = new V(0, 1, 0);
  let lineGeom = new THREE.CylinderGeometry(1, 1, 1, 8),
    cables = [];
  let spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.23), fxMat(0xffff9b));
  scene.add(spark);
  function rope(s, hand) {
    let pins = s.cord?.pins || [],
      p = hand;
    for (let i = 0; i < pins.length; i++) {
      if (!cables[i]) {
        cables[i] = [border, cableMat].map((m) => {
          let line = new THREE.Mesh(lineGeom, m);
          scene.add(line);
          return line;
        });
        cables[i][0].material.side = THREE.BackSide;
      }
      let q = pins[pins.length - i - 1].p,
        d = q.clone().sub(p);
      for (let j = 0; j < 2; j++) {
        let line = cables[i][j];
        line.visible = true;
        line.position.copy(p).lerp(q, 0.5);
        line.scale.set(j ? 0.026 : 0.035, d.length(), j ? 0.026 : 0.035);
        line.quaternion.setFromUnitVectors(up, d.clone().normalize());
      }
      p = q;
    }
    for (let i = pins.length; i < cables.length; i++) for (let line of cables[i]) line.visible = false;
    spark.visible = !!s.cord;
    spark.position.copy(p);
  }
  // Short local streaks accent the camera's periphery at speed.
  let streaks = new THREE.BufferGeometry(),
    streakPos = new THREE.BufferAttribute(new Float32Array(96 * 6), 3);
  streaks.setAttribute('position', streakPos);
  let rush = new THREE.LineSegments(
    streaks,
    new THREE.LineBasicMaterial({ color: 0xf8fdff, transparent: true, opacity: 0.2, depthWrite: false })
  );
  rush.frustumCulled = false;
  scene.add(rush);
  const rand = Sim.random(345);
  const motes = Array.from({ length: 96 }, () => [rand() * 6.283, rand() * 6 + 2, rand(), rand()]);
  function motion(s, t) {
    let speed = s.v.length(),
      val = clamp((speed - 20) / 26, 0, 1);
    rush.visible = val > 0;
    rush.material.opacity = 0.13 + val * 0.48;
    let dir = s.v.clone().normalize(),
      right = new V(1, 0, 0).applyQuaternion(camera.quaternion),
      above = new V(0, 1, 0).applyQuaternion(camera.quaternion);
    for (let i = 0; i < motes.length; i++) {
      let [a, r, k, h] = motes[i],
        z = ((((k - t * (0.7 + h)) % 1) + 1) % 1) * 21 - 5;
      let p = s.p
        .clone()
        .addScaledVector(right, Math.cos(a) * r)
        .addScaledVector(above, Math.sin(a) * r * 0.68)
        .addScaledVector(dir, z);
      streakPos.setXYZ(i * 2, p.x, p.y, p.z);
      p.addScaledVector(dir, 0.24 + val * (1 + h * 1.6));
      streakPos.setXYZ(i * 2 + 1, p.x, p.y, p.z);
    }
    streakPos.needsUpdate = true;
  }
  const ring = new THREE.Group();
  scene.add(ring);
  const ringMat = fxMat(0xe5ff2b),
    wash = fxMat(0xd3ff3e, 0.083);
  wash.side = THREE.DoubleSide;
  ring.add(
    new THREE.Mesh(new THREE.TorusGeometry(14, 0.27, 8, 80), ringMat),
    new THREE.Mesh(new THREE.RingGeometry(12.2, 14, 80), wash)
  );
  for (let i = 0; i < 12; i++) {
    let a = (i * Math.PI) / 6,
      m = new THREE.Mesh(new THREE.BoxGeometry(0.83, 1.69, 0.37), ringMat);
    m.position.set(Math.sin(a) * 14, Math.cos(a) * 14, 0);
    m.rotation.z = -a;
    ring.add(m);
  }
  let s,
    bot,
    mode = -1,
    track,
    gate,
    ready = true,
    panel = '',
    done = false,
    t = 0,
    simTime = 0,
    best,
    frames,
    echo,
    ghostState;
  function timeText(sec) {
    let cs = Math.round(sec * 100);
    return (
      Math.floor(cs / 6000)
        .toString()
        .padStart(2, '0') +
      ':' +
      ((cs % 6000) / 100).toFixed(2).padStart(5, '0')
    );
  }
  const keyOf = (i) => 'slipline-v1-' + seed + '-' + i;
  function record(i) {
    try {
      return JSON.parse(localStorage.getItem(keyOf(i)) || 'null');
    } catch {
      return null;
    }
  }
  function positionGate() {
    ring.visible = !!track && !done;
    $('gateHint').hidden = !ring.visible;
    if (!ring.visible) return;
    let q = track.gates[gate],
      p = gate ? track.gates[gate - 1] : s.p;
    ring.position.copy(q);
    ring.lookAt(q.clone().add(flat(q.clone().sub(p))));
    $('progress').textContent = 'GATE ' + (gate + 1) + ' / ' + track.gates.length;
  }
  function checkpoint() {
    if (!track || done) return;
    if (!frames.length || Math.round(simTime / dt) % 6 === 0) {
      let a = s.cord?.pins.at(-1)?.p;
      frames.push(
        [s.p.x, s.p.y, s.p.z, s.v.x, s.v.y, s.v.z, s.wall, s.roll, +s.dive, +s.ground, a?.x, a?.y, a?.z].map(
          (x) => (x == null ? null : Math.round(x * 100) / 100)
        )
      );
    }
    if (s.p.distanceToSquared(ring.position) <= 14 ** 2) {
      tone('gate');
      gate++;
      done = gate >= track.gates.length;
      positionGate();
      if (done) {
        let improved = !best || simTime < best.time,
          stored = true;
        if (improved) {
          try {
            localStorage.setItem(keyOf(mode), JSON.stringify({ time: simTime, frames }));
          } catch {
            stored = false;
          }
        }
        open('finish', { improved, stored });
      }
    }
  }
  function drawGhost(h) {
    if (!echo) return;
    let f = simTime * 20,
      i = Math.floor(f);
    if (i >= echo.length) {
      ghost.show(false);
      return;
    }
    let a = echo[i],
      b = echo[i + 1] || a,
      g = ghostState;
    ghost.show(simTime > 0.2 && s.p.distanceToSquared(g.p) > 0.34);
    g.p.set(...a.slice(0, 3)).lerp(new V(...b.slice(0, 3)), f - i);
    g.v.set(...a.slice(3, 6));
    g.wall = a[6];
    g.roll = a[7];
    g.dive = a[8];
    g.ground = a[9];
    g.cord = a[10] == null ? null : { pins: [{ p: new V(...a.slice(10, 13)) }] };
    ghost.pose(g, t, h);
  }
  // Web Audio wind is filtered looping noise. Tone cues use short pitch envelopes.
  let audio,
    wind,
    filter,
    muted = false;
  function unlock() {
    if (muted) return;
    if (!audio) {
      try {
        audio = new AudioContext();
        let rate = audio.sampleRate,
          b = audio.createBuffer(1, rate * 3, rate);
        let a = b.getChannelData(0);
        for (let k = 0; k < a.length; k++) a[k] = Math.random() * 2 - 1;
        let src = audio.createBufferSource();
        src.buffer = b;
        src.loop = true;
        filter = audio.createBiquadFilter();
        filter.type = 'lowpass';
        filter.Q.value = 0.65;
        wind = audio.createGain();
        wind.gain.value = 0;
        src.connect(filter).connect(wind).connect(audio.destination);
        src.start();
      } catch {
        return;
      }
    }
    if (audio?.state === 'suspended') audio.resume().catch(() => {});
  }
  function tone(name) {
    if (!audio || muted || panel) return;
    const notes = {
      grab: [940, 254, 0.108],
      release: [340, 120, 0.074],
      dash: [128, 740, 0.15],
      jump: [232, 415, 0.091],
      land: [110, 34, 0.14],
      gate: [738, 1476, 0.18],
    };
    if (!notes[name]) return;
    let [a, b, d] = notes[name],
      o = audio.createOscillator(),
      g = audio.createGain(),
      now = audio.currentTime;
    o.type = 'triangle';
    o.frequency.setValueAtTime(a, now);
    o.frequency.exponentialRampToValueAtTime(b, now + d);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.078, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + d);
    o.connect(g).connect(audio.destination);
    o.start();
    o.stop(now + d);
  }
  function sound() {
    muted = !muted;
    $('audio')
      .querySelector('use')
      .setAttribute('href', muted ? '#mute' : '#sound');
    if (!muted) unlock();
    else if (wind) wind.gain.setTargetAtTime(0, audio.currentTime, 0.03);
  }
  let yaw = 0,
    pitch = -0.17,
    bank = 0,
    distance = 5,
    movingAt = -9,
    autoYaw = 0;
  function chase(h, snap = false) {
    let speed = s.v.length(),
      r = clamp(speed / 56, 0, 1),
      air = flat(s.v);
    let follow = snap ? 1 : 1 - Math.exp(-h * 4);
    if (demo) {
      if (air.length() > 10) autoYaw += clamp(delta(autoYaw, bearing(air)), -h * 1.7, h * 1.7);
      yaw += delta(yaw, autoYaw) * (1 - Math.exp(-h * 3.2));
      pitch = mix(pitch, clamp(-0.195 + s.v.y * 0.009, -0.5, -0.1), follow * 0.56);
    } else if (!ready && t - movingAt > 1.16 && air.length() > 6) {
      let turn = delta(yaw, bearing(air));
      if (Math.abs(turn) < 2.26) yaw += clamp(turn, -0.84, 0.84) * h * 0.97;
      pitch = mix(pitch, clamp(-0.188 + s.v.y * 0.006, -0.43, -0.09), h * 0.91);
    }
    let f = facing(yaw),
      right = new V(-f.z, 0, f.x);
    let tilt = clamp(-s.acc.dot(right) * 0.0014 - s.v.dot(right) * 0.0021, -0.082, 0.082);
    bank = mix(bank, ready ? -0.055 : tilt, follow * 0.77);
    camera.fov = mix(
      camera.fov,
      (ready ? 58 : 55 + r * 18) + (s.dash ? 4 : 0) + (camera.aspect < 1 ? 7 : 0),
      follow
    );
    camera.updateProjectionMatrix();
    distance = mix(distance, ready ? 4.36 : 4.04 + r * 2.75, follow);
    let focus = s.p.clone().addScaledVector(right, Math.min(camera.aspect, 1) * (ready ? 0.71 : 0.53));
    focus.y += ready ? 0.56 : 0.43;
    let aimDir = f.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(up, Math.sin(pitch));
    let end = focus.clone().addScaledVector(aimDir, -distance);
    end.y = Math.max(end.y, 0.44);
    let hit = world.ray(s.p, end, 0.25);
    if (hit) end.lerpVectors(s.p, end, Math.max(0, hit.t - 0.018));
    let len = end.distanceTo(s.p);
    player.show(len > 1.18);
    camera.position.copy(end);
    camera.lookAt(focus);
    camera.rotateZ(bank);
    camera.updateMatrixWorld();
  }
  let rearm = 0,
    keys = new Set(),
    buttons = {},
    once = {},
    pad = null,
    padPrev = [],
    usingPad = false,
    held = false;
  const isDown = (c) => keys.has(c);
  function keyboard() {
    if (usingPad) {
      usingPad = false;
      tips();
    }
  }
  function clear() {
    buttons = {};
    keys.clear();
    once = {};
    held = false;
  }
  function start() {
    unlock();
    if (panel || demo) return;
    if (ready) {
      ready = false;
      tipTime = t + 5.5;
      if (mode >= 0) tone('gate');
    }
  }
  function lock() {
    if (document.pointerLockElement || demo || panel) return;
    try {
      canvas.requestPointerLock()?.catch(() => {});
    } catch {}
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (panel) return;
    keyboard();
    start();
    lock();
    buttons[e.button] = true;
    if (e.button === 0) once.grab = true;
    if (e.button === 1) once.dash = true;
  });
  window.addEventListener('pointerup', (e) => {
    buttons[e.button] = false;
  });
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  function turn(dx, dy) {
    yaw += dx;
    pitch = clamp(pitch - dy, -1.06, 0.88);
    movingAt = t;
  }
  document.addEventListener('mousemove', (e) => {
    if (panel || demo || ready || !(document.pointerLockElement || buttons[0] || buttons[2])) return;
    if (Math.abs(e.movementX) < 460 && Math.abs(e.movementY) < 460)
      turn(e.movementX * 0.0026, e.movementY * 0.00215);
  });
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && !panel && !demo && !ready) open('pause');
  });
  window.addEventListener('keydown', (e) => {
    let k = e.code;
    if (k === 'Tab' || k === 'Space' || k.startsWith('Arrow') || k === 'F3' || (k === 'Enter' && panel))
      e.preventDefault();
    if (e.repeat) return;
    keyboard();
    if (k === 'F3') {
      $('dev').hidden = !$('dev').hidden;
      return;
    }
    if (k === 'KeyM') {
      sound();
      return;
    }
    if (k === 'Escape') {
      panel ? close() : open('pause');
      return;
    }
    if (k === 'Tab') {
      panel === 'courses' ? close() : open('courses');
      return;
    }
    if (k === 'KeyH') {
      panel === 'controls' ? close() : open('controls');
      return;
    }
    if (k === 'KeyR') {
      reset(mode, demo);
      return;
    }
    if (panel) {
      if (k === 'ArrowUp' || k === 'ArrowDown') select(k === 'ArrowUp' ? -1 : 1);
      if (k === 'Enter' || k === 'Space') activate();
      return;
    }
    if (!/^(Key[WASDQE]|Control(Left|Right)|Shift(Left|Right)|Space|Arrow(Left|Up|Down|Right))$/.test(k))
      return;
    start();
    keys.add(k);
    if (k === 'Space') once.jump = true;
    if (k === 'KeyQ') once.grab = true;
    if (k.startsWith('Shift')) once.dash = true;
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => {
    clear();
    if (!panel && !demo && !ready) open('pause');
  });
  function readPad(h) {
    let input = navigator.getGamepads?.();
    pad = input && Array.from(input).find((p) => p?.connected);
    if (!pad) {
      padPrev = [];
      if (usingPad) keyboard();
      return;
    }
    let down = (i) => pad.buttons[i]?.pressed,
      edge = (i) => down(i) && !padPrev[i];
    if (pad.buttons.some((b) => b.pressed) || pad.axes.some((a) => Math.abs(a) > 0.23)) {
      if (!usingPad) {
        usingPad = true;
        tips();
      }
      unlock();
      if (edge(9)) panel ? close() : open('pause');
      else if (edge(8)) open('courses');
      else if (panel) {
        if (edge(12) || edge(13)) select(edge(12) ? -1 : 1);
        if (edge(0)) activate();
        if (edge(1)) close();
      } else {
        start();
        if (edge(0)) once.jump = true;
        if (edge(2)) once.dash = true;
        if (edge(7)) once.grab = true;
        if (edge(3)) reset(mode, demo);
        turn(axis(2) * 2.3 * h, axis(3) * 1.6 * h);
      }
    }
    padPrev = pad.buttons.map((b) => b.pressed);
  }
  function axis(i) {
    let a = pad?.axes[i] || 0;
    return Math.abs(a) < 0.17 ? 0 : a;
  }
  function btn(i) {
    return !!pad?.buttons[i]?.pressed;
  }
  function controls() {
    let x = clamp(+isDown('KeyD') - isDown('KeyA') + axis(0), -1, 1),
      z = clamp(+isDown('KeyW') - isDown('KeyS') - axis(1), -1, 1);
    let look = facing(yaw),
      right = new V(-look.z, 0, look.x);
    let move = look.clone().multiplyScalar(z).addScaledVector(right, x).clampLength(0, 1);
    let reel = isDown('KeyE') || buttons[2] || btn(6);
    let hold = !!(buttons[0] || isDown('KeyQ') || btn(7) || reel);
    const grab = once.grab || (hold && !held) || (hold && !s.cord && !s.dive && s.age > rearm && !s.wall);
    if (grab || s.cord) rearm = s.age + 0.19;
    held = hold;
    let input = {
      ...once,
      look,
      move,
      steer: x,
      pitch,
      hold,
      grab,
      reel,
      dive: isDown('ControlLeft') || isDown('ControlRight') || btn(1),
    };
    once = {};
    return input;
  }
  let sel = 0,
    actions = [];
  function select(d) {
    if (!actions.length) return;
    sel = (sel + d + actions.length) % actions.length;
    actions.forEach((a, i) => a.classList.toggle('focus', sel === i));
  }
  function activate() {
    actions[sel]?.click();
  }
  function close() {
    if (done) {
      reset(mode, false);
      return;
    }
    panel = '';
    $('panel').hidden = true;
    clear();
    $('stop').querySelector('use').setAttribute('href', '#pause');
    if (!demo && !ready && !usingPad) lock();
  }
  function open(which, data) {
    panel = which;
    clear();
    document.exitPointerLock?.();
    $('panel').hidden = false;
    $('stop').querySelector('use').setAttribute('href', '#play');
    $('sectionTitle').textContent = {
      pause: '일시 정지',
      controls: '조작법',
      courses: '모드 선택',
      finish: '코스 완주',
    }[which];
    let content = $('content');
    content.innerHTML = '';
    actions = [];
    sel = 0;
    function add(label, hint, fn, style = 'menu') {
      let b = document.createElement('button');
      b.className = style;
      b.innerHTML = label + '<span>' + hint + '</span>';
      b.onclick = fn;
      let i = actions.length;
      b.onmouseenter = () => {
        sel = i;
        select(0);
      };
      actions.push(b);
      content.appendChild(b);
    }
    if (which === 'controls') {
      for (let [label, k, p] of [
        ['이동 · 공중 방향 조절', 'W A S D', '왼쪽 스틱'],
        ['시점', '마우스 · 방향키', '오른쪽 스틱'],
        ['스윙 · 놓으면 분리', '왼쪽 버튼 · Q', 'RT'],
        ['로프 감기', '오른쪽 버튼 · E', 'LT'],
        ['점프 · 벽 차기', 'Space', 'A'],
        ['공중 대시', 'Shift', 'X'],
        ['급강하', 'Ctrl', 'B'],
        ['다시 시작', 'R', 'Y'],
        ['코스 선택', 'Tab', 'View'],
      ]) {
        content.insertAdjacentHTML(
          'beforeend',
          '<div class="binding">' + label + '<span>' + k + ' &nbsp; / &nbsp; ' + p + '</span></div>'
        );
      }
      content.insertAdjacentHTML(
        'beforeend',
        '<p>벽에 비스듬히 닿으면 달리고, 빠르게 착지하면 자동으로 굴러요. 스윙 최저점에서 감고 올라갈 때 놓으면 멀리 날아가요.</p>'
      );
      add('돌아가기', 'Esc', close);
    } else if (which === 'courses') {
      add(
        '<i>00</i><b>자유 비행<span>도시 전체를 자유롭게 탐험해요</span></b>',
        'FREE',
        () => reset(-1, false),
        'course'
      );
      Trials.tracks.forEach((tr, i) => {
        let score = record(i);
        add(
          '<i>0' +
            (i + 1) +
            '</i><b>' +
            tr.name +
            '<span>' +
            tr.info +
            ' · ' +
            tr.gates.length +
            ' 게이트</span></b>',
          score ? timeText(score.time) : '--:--.--',
          () => reset(i, false),
          'course'
        );
      });
      content.insertAdjacentHTML(
        'beforeend',
        '<p>타임어택은 첫 입력부터 시간을 재요. 다음 도전에는 최고 기록 고스트가 함께 달려요.</p>'
      );
    } else if (which === 'finish') {
      content.innerHTML =
        '<div class="finish">' +
        timeText(simTime) +
        '<small>' +
        (data.improved ? 'NEW BEST' : 'BEST ' + timeText(best.time)) +
        '</small></div>';
      if (!data.stored)
        content.insertAdjacentHTML('beforeend', '<p>브라우저에서 기록 저장을 허용하지 않았어요.</p>');
      add('다시 도전', 'R', () => reset(mode, false));
      add('코스 선택', 'Tab', () => open('courses'));
    } else {
      add('계속하기', 'Esc', close);
      add('다시 시작', 'R', () => reset(mode, demo));
      add('코스 선택', 'Tab', () => open('courses'));
      add('조작법', 'H', () => open('controls'));
    }
    select(0);
  }
  $('close').onclick = close;
  $('stop').onclick = () => (panel ? close() : open('pause'));
  $('choose').onclick = () => open('courses');
  $('audio').onclick = sound;
  let tipTime = 10,
    compact = false;
  function tips() {
    let html = '';
    function mouse(button) {
      return (
        '<svg class="mouse" viewBox="0 0 18 24"><use href="#mouse"/><path d="M9 2Q' +
        (button ? 16 : 2) +
        ' 2 ' +
        (button ? 16 : 2) +
        ' 10H9Z" fill="currentColor"/></svg>'
      );
    }
    function hint(key, label, fn) {
      html +=
        '<button data-action="' +
        fn +
        '">' +
        (key.startsWith('<') ? key : '<kbd>' + key + '</kbd>') +
        label +
        '</button>';
    }
    if (!demo && !compact) {
      hint(usingPad ? 'RT' : mouse(0), '누르고 스윙', 'controls');
      hint(usingPad ? 'LT' : mouse(1), '감기', 'controls');
      hint(usingPad ? 'X' : 'Shift', '대시', 'controls');
    }
    if (demo) hint('Tab', '코스 선택', 'courses');
    else hint(usingPad ? '☰' : 'H', '조작법', 'controls');
    $('tips').innerHTML = html;
    for (let b of $('tips').children) b.onclick = () => open(b.dataset.action);
  }
  let history = [],
    lastSample = 0;
  function debug() {
    const dev = $('dev');
    if (t - lastSample > 1 / 30) {
      lastSample = t;
      history.push([Sim.lengthError(s) * 100, Sim.energy(s)]);
      if (history.length > 220) history.shift();
    }
    if (dev.hidden) return;
    let ctx = dev.firstElementChild.getContext('2d');
    ctx.clearRect(0, 0, 620, 332);
    ctx.font = 'bold 22px monospace';
    for (let i = 0; i < 2; i++) {
      let vals = history.map((row) => row[i]),
        hi = Math.max(i ? 100 : 1, ...vals),
        base = 146 + i * 155;
      ctx.fillStyle = i ? '#6aefff' : '#e6ff32';
      ctx.fillText(
        i
          ? 'TOTAL E   ' + Sim.energy(s).toFixed(1) + ' J/kg'
          : 'ROPE Δ   ' + (100 * Sim.lengthError(s)).toExponential(2) + ' cm',
        22,
        base - 106
      );
      ctx.fillStyle = '#38536f';
      ctx.fillRect(22, base, 576, 2);
      ctx.strokeStyle = i ? '#6aefff' : '#e6ff32';
      ctx.lineWidth = 3;
      ctx.beginPath();
      vals.forEach((v, k) => ctx.lineTo(22 + k * 2.62, base - (85 * v) / hi));
      ctx.stroke();
    }
  }
  const labels = {
    air: 'FREE FALL',
    swing: 'SWING',
    dive: 'DIVE',
    wall: 'WALL RUN',
    dash: 'DASH',
    roll: 'ROLL',
    run: 'RUN',
  };
  $('meter').innerHTML = '<i></i>'.repeat(18);
  function hud() {
    if (!ready && t > tipTime && !compact) {
      compact = true;
      tips();
    }
    let speed = s.v.length() * 3.6;
    $('area').lastElementChild.textContent = Sim.districts[Sim.district(s.p.x, s.p.z)];
    $('km').textContent = Math.round(speed).toString().padStart(2, '0');
    [...$('meter').children].forEach((n, i) => n.classList.toggle('on', i < speed / 11));
    $('skill').firstElementChild.textContent = labels[s.cord && s.mode === 'air' ? 'swing' : s.mode];
    $('dashState').textContent = s.cd ? 'DASH ' + s.cd.toFixed(1) : 'DASH';
    $('dashState').classList.toggle('busy', s.cd > 0);
    if (track || demo) $('clock').textContent = timeText(simTime);
    function screen(el, p, isGate) {
      if (!p) {
        el.hidden = true;
        return;
      }
      let q = p.clone().project(camera),
        back = q.z > 1 || q.z < -1;
      if (!isGate && (back || Math.max(Math.abs(q.x), Math.abs(q.y)) > 0.94)) {
        el.hidden = true;
        return;
      }
      el.hidden = false;
      if (back) {
        q.x = -Math.sign(q.x || 1) * 2;
        q.y = 0;
      }
      if (isGate) {
        let outside = Math.abs(q.x) > 0.89 || Math.abs(q.y) > 0.79;
        el.firstElementChild.style.transform =
          'rotate(' + (outside ? Math.atan2(-q.y, q.x) : Math.PI / 2) + 'rad)';
        el.lastElementChild.textContent = Math.round(s.p.distanceTo(p)) + ' m';
        if (!outside) q.y += 0.17;
      }
      el.style.left = 50 + clamp(q.x, -0.87, 0.87) * 50 + '%';
      el.style.top = 50 - clamp(q.y, -0.74, 0.73) * 50 + '%';
    }
    if (track && !done) screen($('gateHint'), ring.position, true);
    let target = s.cord
      ? s.cord.pins[0]
      : aim(world, s, facing(yaw), clamp(+isDown('KeyD') - isDown('KeyA') + axis(0), -1, 1), pitch);
    $('aim').classList.toggle('active', !!s.cord);
    screen($('aim'), target?.p, false);
    debug();
  }
  let accumulator = 0,
    prev = performance.now(),
    first = true;
  function reset(i, watch = false) {
    panel = '';
    $('panel').hidden = true;
    document.exitPointerLock?.();
    clear();
    mode = i;
    demo = watch;
    ready = !demo;
    bot = watch ? Trials.autopilot(world) : null;
    s = watch ? bot.s : Trials.spawn(world, i);
    track = Trials.tracks[i];
    gate = 0;
    rearm = 0;
    accumulator = 0;
    simTime = 0;
    history = [];
    frames = [];
    done = false;
    first = true;
    best = track && record(i);
    echo = best?.frames;
    if (echo) {
      ghost ??= Rider.create(scene, true);
      ghostState = Sim.actor(s.p.clone(), s.v.clone());
    }
    if (ghost) ghost.show(false);
    yaw = autoYaw = i === 2 ? Math.PI * 0.5 : demo || i === 1 ? 0 : -0.03;
    pitch = i === 0 ? -0.342 : ready ? -0.149 : -0.21;
    movingAt = -10;
    $('stop').querySelector('use').setAttribute('href', '#pause');
    $('mode').textContent = watch ? '데모 비행' : track ? track.name : '자유 비행';
    $('race').hidden = !track && !watch;
    $('best').textContent = best ? 'BEST ' + timeText(best.time) : '';
    $('progress').textContent = watch ? 'AUTOPILOT' : '';
    positionGate();
    compact = false;
    tips();
    prev = performance.now();
  }
  function tick(now) {
    requestAnimationFrame(tick);
    let h = clamp((now - prev) * 0.001, 0, 0.12);
    prev = now;
    readPad(h);
    if (panel) {
      if (wind) wind.gain.setTargetAtTime(0, audio.currentTime, 0.03);
      return;
    }
    t += h;
    if (!ready) {
      if (!demo && (isDown('ArrowRight') || isDown('ArrowLeft') || isDown('ArrowUp') || isDown('ArrowDown')))
        turn(
          (+isDown('ArrowRight') - isDown('ArrowLeft')) * h * 2,
          (+isDown('ArrowDown') - isDown('ArrowUp')) * h * 1.45
        );
      accumulator += h;
      while (accumulator + 1e-10 >= dt && !panel) {
        if (demo) bot.tick();
        else step(world, s, controls());
        accumulator -= dt;
        simTime += dt;
        checkpoint();
        for (let event of s.events) tone(event);
        s.events.length = 0;
      }
    }
    chase(h, first);
    let hand = player.pose(s, t, h, first);
    first = false;
    rope(s, hand);
    motion(s, t);
    drawGhost(h);
    updateCity(t, s.p);
    renderer.render(scene, camera);
    hud();
    if (wind) {
      let speed = clamp(s.v.length() / 59, 0, 1);
      filter.frequency.setTargetAtTime(210 + speed ** 2 * 1650, audio.currentTime, 0.07);
      wind.gain.setTargetAtTime(muted || ready ? 0 : 0.03 + 0.37 * speed ** 1.6, audio.currentTime, 0.09);
    }
  }
  reset(-1, demo);
  requestAnimationFrame(tick);
})();
