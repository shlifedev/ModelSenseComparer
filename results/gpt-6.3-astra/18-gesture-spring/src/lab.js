// The demo and test runner both send pointer events into the production recognizer.
const inspected = params.get('inspect') === '1',
  panel = $('#inspect');
panel.hidden = !inspected;
let previous = performance.now();
function inspect() {
  const n = (x) => x.toFixed(2);
  const springs = { open: opening, page, zoom, panX, panY, sheet: travel, scroll: scrollYpx };
  if (gesture?.row) springs.row = gesture.row.swipe;
  const state = gesture?.kind || wheel?.kind || (active.size ? 'spring' : 'idle');
  const v = gesture ? [gesture.vx, gesture.vy] : wheel ? [wheel.vx, wheel.vy] : [0, 0];
  panel.textContent = [
    state + ' · ' + contacts.size + ' ptr · ' + n(frameTime) + ' ms',
    'v (' + v.map(n).join(', ') + ') px/s',
    'axis    x → goal   v   [k/c]',
    ...Object.entries(springs).map(
      ([k, a]) => k.padEnd(7) + n(a.x) + ' → ' + n(a.goal) + '  ' + n(a.v) + '  [' + a.k + '/' + a.c + ']'
    ),
    reduced.matches ? 'reduced motion' : '',
  ]
    .join('\n')
    .trim();
}
function frame(t) {
  advance(Math.max(0.01, t - previous));
  previous = t;
  if (inspected) inspect();
  requestAnimationFrame(frame);
}
const fingers = [$('#finger1'), $('#finger2')];
let cancelled = false;
function send(type, x, y, id = 1) {
  if (cancelled) return;
  const finger = fingers[id - 1];
  finger.hidden = testing || type === 'pointerup' || type === 'pointercancel';
  move(finger, x, y);
  const target = document.elementFromPoint(x, y) || document.body;
  target.dispatchEvent(
    new PointerEvent(type, {
      clientX: x,
      clientY: y,
      pointerId: 100 + id,
      pointerType: 'touch',
      isPrimary: id === 1,
      button: 0,
      buttons: type === 'pointerup' ? 0 : 1,
      bubbles: true,
      cancelable: true,
    })
  );
}
const pt = (x, y) => ({ x, y });
function center(el) {
  const b = el.getBoundingClientRect();
  return pt(b.left + b.width * 0.5, b.top + b.height * 0.5);
}
const tile = (i) => center(tiles.get(visible[i]).el);
const photo = () => pt(L.cx, L.cy);
const handle = () => center($('#grip'));
function* tapAt(p, ms = 63) {
  send('pointerdown', p.x, p.y);
  yield ms;
  send('pointerup', p.x, p.y);
}
function* button(el) {
  yield* tapAt(center(el));
  el.click();
}
function* drag(a, b, ms, hold = 0, rest = 0, kind = 'ease') {
  send('pointerdown', a.x, a.y);
  if (hold) yield hold;
  let n = Math.ceil(ms / 16.667);
  for (let i = 1; i <= n; i++) {
    yield ms / n;
    const u = i / n,
      t = kind === 'ease' ? 0.5 - 0.5 * Math.cos(Math.PI * u) : kind === 'flick' ? u ** 1.55 : u;
    send('pointermove', mix(a.x, b.x, t), mix(a.y, b.y, t));
  }
  if (rest) yield rest;
  send('pointerup', b.x, b.y);
}
function* pinch() {
  const x = L.cx,
    y = L.cy,
    r = Math.min(74, L.vw * 0.139, L.fh * 0.21);
  send('pointerdown', x - r, y);
  send('pointerdown', x + r, y, 2);
  for (let i = 1; i <= 26; i++) {
    yield 1000 / 60;
    const t = 0.5 - 0.5 * Math.cos((i / 26) * Math.PI),
      d = r * (1 + t * 0.85);
    send('pointermove', x - d + r * t * 0.29, y - r * t * 0.23);
    send('pointermove', x + d + r * t * 0.29, y - r * t * 0.23, 2);
  }
  send('pointerup', x + r * 2.14, y - r * 0.23, 2);
  send('pointerup', x - r * 1.56, y - r * 0.23);
}
function* openFirst(wait = 700) {
  yield* tapAt(tile(0));
  yield wait;
}
function* flick(dir = 1, ms = 207) {
  const w = L.vw;
  yield* drag(pt(w * (0.5 + 0.21 * dir), L.cy), pt(w * (0.5 - 0.24 * dir), L.cy), ms, 0, 0, 'flick');
}
function* pullDown(amount = 0.38, ms = 345, rest = 90) {
  const a = pt(L.cx, L.cy - 0.04 * L.vh);
  yield* drag(a, pt(a.x + 0.035 * L.vw, a.y + amount * L.vh), ms, 0, rest);
}
function* transfer() {
  const a = handle();
  yield* drag(a, pt(a.x, Math.max(8, a.y - L.range - 120)), 690, 0, 85);
}
function* longDrag() {
  const a = tile(0),
    b = pt(L.vw * 0.7, L.vh - 18);
  yield* drag(a, b, 704, 510, 550);
}
function* erase() {
  const el = tiles.get(visible[0]).el.getBoundingClientRect();
  yield* drag(
    pt(el.left + el.width * 0.77, el.top + el.height * 0.5),
    pt(el.left + el.width * 0.19, el.top + el.height * 0.5),
    270
  );
}
function* pullFeed() {
  const a = tile(0);
  yield* drag(a, pt(a.x, a.y + Math.min(193, L.vh * 0.44)), 460, 0, 130);
}
// Positions are normalized by the corresponding viewport dimension. Finite
// differences include pointer-down, hand-off, release and the spring tail.
const dt = 1000 / 60;
let trace;
function sample() {
  if (!trace) return;
  const values = { scroll: [scrollYpx.x, L.vh] };
  if (view) {
    const { cx, cy, w, h } = view.rect;
    Object.assign(values, {
      cx: [cx, L.vw],
      cy: [cy, L.vh],
      width: [w, L.vw],
      height: [h, L.vh],
      page: [page.x, L.step],
      zoom: [zoom.x, 2],
      panX: [panX.x, L.vw],
      panY: [panY.x, L.vh],
      travel: [travel.x, L.vh],
      opacity: [opening.x, 1],
    });
  }
  if (dragId != null || dropId != null) {
    const t = tiles.get(dragId ?? dropId);
    values.dragX = [t.x.x, L.vw];
    values.dragY = [t.y.x - scrollYpx.x, L.vh];
  }
  if (list && tiles.has(0)) values.swipe = [tiles.get(0).swipe.x, L.w];
  let next = {};
  for (const [key, [x, scale]] of Object.entries(values)) {
    const last = trace.last[key];
    const d = last ? x - last.x : 0,
      v = (d / scale) * 60;
    next[key] = { x, v };
    if (!Number.isFinite(v) || !Number.isFinite(x)) trace.bad = true;
    if (key === 'opacity') {
      trace.fade = Math.max(trace.fade, Math.abs(v));
      continue;
    }
    if (reduced.matches && !gesture) continue;
    if (Math.abs(d / scale) > trace.move) {
      trace.move = Math.abs(d / scale);
      trace.axis = key;
    }
    if (last && Math.abs(v - last.v) > trace.dv) {
      trace.dv = Math.abs(v - last.v);
      trace.vaxis = key;
    }
  }
  trace.last = next;
  trace.frames++;
}
function setup() {
  gesture = null;
  contacts.clear();
  wheel = null;
  lastTap = null;
  if (view) finishClose();
  active.clear();
  order = [...defaultOrder];
  sorting = 'new';
  list = false;
  onlyLiked = false;
  dragId = dropId = null;
  scrollYpx.set(0);
  refreshUntil = 0;
  removed = [];
  $('#toast').hidden = true;
  layout(true);
  trace = { frames: 0, last: {}, fade: 0, move: 0, dv: 0, bad: false, axis: '', vaxis: '' };
}
const tests = [
  [
    '열다가 잡아 닫기',
    '중간 위치 유지, 앨범 복귀',
    function* () {
      yield* openFirst(100);
      const p = opening.x;
      const a = pt(view.rect.cx, view.rect.cy);
      yield* drag(a, pt(a.x, Math.min(L.vh - 8, a.y + 0.34 * L.vh)), 306, 35, 48);
      yield 830;
      return [p > 0 && p < 1 && !view, '진행률 ' + p.toFixed(2) + '에서 ' + (!view ? '닫힘' : '유지')];
    },
  ],
  [
    '빠르게 두 번 넘기기',
    '첫 스프링 도중 재입력, 3번째 사진',
    function* () {
      yield* openFirst();
      yield* flick();
      yield 100;
      const mid = page.x / L.step;
      yield* flick();
      yield 820;
      return [
        (reduced.matches || mid < 1) && view.index === 2 && Math.abs(page.x / L.step - 2) < 0.01,
        '재입력 ' + mid.toFixed(2) + ' → ' + (view.index + 1) + '번째',
      ];
    },
  ],
  [
    '시트에서 본문 스크롤로',
    '완전 확장 후 본문 1px 이상',
    function* () {
      yield* openFirst();
      yield* transfer();
      yield 810;
      const d = travel.x - L.range;
      return [d >= 1 && d <= L.end - L.range + 0.1, '본문 ' + d.toFixed(1) + 'px'];
    },
  ],
  [
    '짧은 당김과 빠른 당김',
    '같은 거리에서 복원 후 닫기',
    function* () {
      yield* openFirst();
      yield* pullDown(0.155, 360, 148);
      yield 720;
      const restored = view && opening.x > 0.99;
      let a = photo();
      yield* drag(a, pt(a.x, a.y + L.vh * 0.155), 116, 0, 0, 'flick');
      yield 850;
      return [restored && !view, (restored ? '복원' : '실패') + ' → ' + (!view ? '닫힘' : '유지')];
    },
  ],
  [
    '두 손가락 확대와 가장자리 이동',
    '1.7배 이상, 다음 사진으로 이동',
    function* () {
      yield* openFirst();
      yield* pinch();
      yield 690;
      const z = zoom.x;
      yield* drag(pt(L.vw * 0.838, L.cy), pt(L.vw * 0.045, L.cy), 426, 0, 0, 'linear');
      yield 825;
      return [z > 1.7 && view.index === 1 && zoom.x < 1.01, z.toFixed(2) + '배 → ' + (view.index + 1) + '번째'];
    },
  ],
  [
    '두 번 탭해 확대와 복원',
    '2배 이상, 다시 1배',
    function* () {
      yield* openFirst();
      let z;
      for (let i = 0; i < 2; i++) {
        yield* tapAt(photo());
        yield 84;
        yield* tapAt(photo());
        yield 802;
        if (!i) z = zoom.x;
      }
      return [z > 2 && zoom.x === 1, z.toFixed(2) + '배 → ' + zoom.x.toFixed(2) + '배'];
    },
  ],
  [
    '닫히는 사진을 잡아 다시 열기',
    '위로 끌어 상세 유지',
    function* () {
      yield* openFirst();
      yield* pullDown();
      yield 84;
      const p = opening.x,
        a = pt(view.rect.cx, view.rect.cy);
      yield* drag(a, pt(a.x, Math.max(0, a.y - L.vh * 0.52)), 300, 0, 45);
      yield 840;
      return [p < 0.8 && !!view && opening.x > 0.99, p.toFixed(2) + ' → ' + opening.x.toFixed(2)];
    },
  ],
  [
    '길게 눌러 가장자리 정렬',
    '순서 변경, 자동 스크롤',
    function* () {
      yield* longDrag();
      yield 875;
      return [
        order.indexOf(0) > 0 && scrollYpx.x > 4,
        '이동 ' + (order.indexOf(0) + 1) + '번째, ' + Math.round(scrollYpx.x) + 'px',
      ];
    },
  ],
  [
    '일기 밀어 삭제 후 되돌리기',
    '59편 → 60편, 원래 순서',
    function* () {
      yield* button($('#journal'));
      yield 84;
      yield* erase();
      yield 910;
      const n = order.length;
      yield* button($('#undo'));
      yield 800;
      return [n === 59 && order.length === 60 && order[0] === 0, n + '편 → ' + order.length + '편'];
    },
  ],
  [
    '고무줄 저항과 새로고침',
    '1회 새로고침, 원점 복귀',
    function* () {
      const count = refreshCount;
      yield* pullFeed();
      const d = -scrollYpx.x;
      yield 1580;
      return [
        refreshCount === count + 1 && d > 72 && d < 190 && Math.abs(scrollYpx.x) < 0.1,
        '당김 ' + Math.round(d) + 'px → ' + scrollYpx.x.toFixed(1) + 'px, ' + (refreshCount - count) + '회',
      ];
    },
  ],
];
async function verify() {
  window.__verify = { done: false, checks: [] };
  const report = $('#report'),
    checks = [];
  for (const [name, expected, run] of tests) {
    setup();
    let pass = false,
      measured = '';
    try {
      const it = run();
      let result = it.next(),
        elapsed = 0,
        target = 0;
      while (!result.done) {
        target += result.value;
        while (elapsed < target - 0.001) {
          advance(dt);
          sample();
          elapsed += dt;
        }
        result = it.next();
      }
      [pass, measured] = result.value;
    } catch (err) {
      measured = String(err);
      console.error(err);
    }
    const smooth = trace.frames > 0 && !trace.bad && trace.move < 0.145 && trace.dv < 4.8 && trace.fade < 9;
    measured +=
      ' · ' +
      trace.frames +
      'f · ' +
      trace.axis +
      ' ' +
      (trace.move * 100).toFixed(1) +
      '% · Δv ' +
      trace.vaxis +
      ' ' +
      trace.dv.toFixed(2);
    checks.push({ name, pass: !!pass && smooth, measured, expected: expected + ' · <14.5%, Δv<4.8/s' });
    if (inspected) inspect();
    await new Promise(requestAnimationFrame);
  }
  setup();
  trace = null;
  const n = checks.filter((c) => c.pass).length;
  report.innerHTML = `<button>닫기</button><h2>제스처 검증 ${n} / ${checks.length}</h2><p>60Hz 합성 입력 · 축별로 한 프레임 최대 이동률과 속도 변화를 검사해요. 페이드 한도는 초당 9예요. ${reduced.matches ? '움직임 줄이기에서 즉시 전환하는 구간은 제외해요.' : ''}</p>
    <table><thead><tr><th>시나리오</th><th>결과</th><th>측정값</th><th>기준</th></tr></thead>
    <tbody>${checks.map((c) => `<tr><td>${c.name}</td><td class="${c.pass ? 'pass' : 'fail'}">${c.pass ? 'PASS' : 'FAIL'}</td><td>${c.measured}</td><td>${c.expected}</td></tr>`).join('')}</tbody></table>`;
  report.querySelector('button').onclick = () => (report.hidden = true);
  report.hidden = false;
  window.__verify = { done: true, checks };
  previous = performance.now();
  requestAnimationFrame(frame);
}
if (testing) verify();
else requestAnimationFrame(frame);
function* tour() {
  const label = (s) => ($('#demo span').textContent = s);
  label('사진을 열다가 다시 잡기');
  yield 720;
  yield* openFirst(112);
  let a = pt(view.rect.cx, view.rect.cy);
  yield* drag(a, pt(a.x, Math.min(a.y + 0.37 * L.vh, L.vh - 1)), 372, 53, 67);
  yield 880;
  label('가볍게 당겼다 놓기');
  yield* openFirst(755);
  yield* pullDown(0.14, 429, 154);
  yield 726;
  label('좌우로 빠르게 넘기기');
  yield* flick();
  yield 114;
  yield* flick();
  yield 735;
  yield* flick(-1, 355);
  yield 730;
  label('두 손가락으로 확대하고 이동하기');
  yield* pinch();
  yield 530;
  yield* drag(pt(L.cx, L.cy), pt(L.cx - L.vw * 0.12, L.cy - L.fh * 0.08), 395, 0, 102);
  yield 477;
  label('사진 끝에서 다음 장으로');
  yield* drag(pt(L.vw * 0.828, L.cy), pt(L.vw * 0.03, L.cy), 402, 0, 0, 'linear');
  yield 870;
  for (let i = 0; i < 2; i++) {
    label(i ? '두 번 탭해서 원래 크기로' : '두 번 탭해서 확대하기');
    yield* tapAt(photo());
    yield 75;
    yield* tapAt(photo());
    yield 822;
  }
  label('일기를 중간까지 펼치기');
  a = handle();
  yield* drag(a, pt(a.x, a.y - L.mid), 394, 0, 88);
  yield 930;
  label('끝까지 펼치고 본문 스크롤하기');
  a = handle();
  yield* drag(a, pt(a.x, 14), 720, 0, 78);
  yield 688;
  a = pt(L.cx, L.vh * 0.69);
  yield* drag(a, pt(a.x, L.vh * 0.37), 522, 0, 115);
  yield 835;
  label('본문에서 시트로 돌아오기');
  for (let j = 0; travel.x > 4 && j < 5; j++) {
    a = pt(L.cx, Math.max(handle().y + 27, L.vh * 0.22));
    yield* drag(a, pt(a.x, L.vh * 0.95), 440, 0, 0, 'linear');
    yield 740;
  }
  label('아래로 밀어서 닫기');
  yield* pullDown();
  yield 820;
  label('길게 눌러 순서 변경 · 가장자리 스크롤');
  yield* longDrag();
  yield 972;
  yield* button($('#journal'));
  yield 540;
  label('일기를 밀어 삭제하기');
  yield* erase();
  yield 1030;
  label('삭제한 기록 되돌리기');
  yield* button($('#undo'));
  yield 905;
  label('당겨서 새로고침');
  yield* pullFeed();
  yield 1850;
  yield* button($('#album'));
  yield 410;
  label('시연을 마쳤어요');
  yield 1235;
}
function demo() {
  const box = $('#demo'),
    sequence = tour();
  box.hidden = false;
  document.body.classList.add('touring');
  let waitUntil = 0;
  function cleanup() {
    cancelled = true;
    for (const f of fingers) f.hidden = true;
    box.hidden = true;
    document.body.classList.remove('touring');
    setup();
    trace = null;
  }
  $('#demo button').onclick = cleanup;
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (e.isTrusted && !cancelled) {
        e.stopImmediatePropagation();
        cleanup();
      }
    },
    true
  );
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.isTrusted && !cancelled) {
        e.stopImmediatePropagation();
        cleanup();
      }
    },
    true
  );
  function run() {
    if (cancelled) return;
    if (time >= waitUntil - 0.4) {
      const result = sequence.next();
      if (result.done) {
        cleanup();
        return;
      }
      waitUntil = time + result.value;
    }
    requestAnimationFrame(run);
  }
  requestAnimationFrame(run);
}
if (showing) demo();
