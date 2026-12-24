'use strict';
function simulate(w, seconds, after) {
  const steps = Math.round(seconds / w.dt);
  for (let k = 0; k < steps; k++) {
    w.step();
    if (after) after(w);
  }
}
function totals(w) {
  let P = V(),
    L = V();
  for (let b of w.moving) {
    const p = mul(b.v, b.m);
    inc(P, p);
    inc(L, add(momentum(b), cross(b.p, p)));
  }
  return [P, L];
}
function collisionTrials() {
  const rnd = rng(720),
    errors = [0, 0];
  let hits = 0;
  for (let i = 0; i < 100; i++) {
    let w = new World();
    w.gravity = V();
    w.sleep = false;
    w.sphere(V(-1.7, 0.55 * rnd() - 0.26, 0.4 * rnd() - 0.2), 0.29, 1 + rnd(), {
      v: V(5 + rnd(), 0.32, -0.17),
      w: V(2 * rnd(), 0.2, -0.3),
      e: 0.81,
    });
    w.box(V(0, 0.13, -0.05), [0.82, 1.3, 0.97], 1 + rnd(), {
      v: V(-0.67, 0.06, 0.17),
      q: axisQ(X, rnd()),
      w: V(0.4, rnd(), -0.3),
      e: 0.81,
    });
    let start = totals(w),
      hit = false;
    simulate(w, 0.56, () => {
      if (w.contacts.length) hit = true;
    });
    if (hit) hits++;
    let end = totals(w);
    for (let k = 0; k < 2; k++)
      errors[k] = Math.max(errors[k], (100 * len(sub(end[k], start[k]))) / len(start[k]));
  }
  return { errors, hits };
}
function incline(mu) {
  let low = 0,
    high = PI / 3;
  for (let i = 0; i < 12; i++) {
    const angle = (low + high) * 0.5,
      q = axisQ(Z, angle),
      n = axes(q)[1],
      w = new World();
    w.sleep = false;
    w.box(mul(n, -0.25), [16, 0.5, 4], 0, { mu, q });
    let b = w.box(mul(n, 0.2), [1.65, 0.4, 1], 1, { mu, q });
    simulate(w, 1);
    if (dot(b.v, axes(q)[0]) < -0.01) high = angle;
    else low = angle;
  }
  return (high * 180) / PI;
}
function flipInterval(dt) {
  let w = topScene(dt),
    prev = dot(w.top.A[0], w.L),
    times = [];
  while (w.time < 30 && times.length < 3) {
    w.step();
    const cur = dot(w.top.A[0], w.L);
    if (cur * prev < 0) times.push(w.time - (dt * cur) / (cur - prev));
    prev = cur;
  }
  return (times[2] - times[0]) * 0.5;
}
// FNV-1a over the binary64 state, in creation order. Include all orientations and velocities.
function stateHash(w) {
  let h = 2166136261,
    view = new DataView(new ArrayBuffer(8));
  function push(x) {
    view.setFloat64(0, x, true);
    for (let i = 0; i < 8; i++) h = Math.imul(h ^ view.getUint8(i), 16777619);
  }
  for (let b of w.moving) {
    push(b.id);
    for (let x of [...b.p, ...b.q, ...b.v, ...b.w]) push(x);
    push(+b.sleep);
    push(+b.active);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
async function verify(progress = () => {}, pause = () => Promise.resolve()) {
  const checks = [],
    addResult = (name, pass, measured, expected) => {
      checks.push({ name, pass, measured, expected });
      progress(checks, name);
    };
  let w = tower();
  const start = w.top.p.slice();
  simulate(w, 60);
  let cm = 100 * Math.hypot(w.top.p[0] - start[0], w.top.p[2] - start[2]);
  addResult('탑 · 60초', cm <= 1 && w.top.p[1] > 10, cm.toFixed(4) + ' cm', '수평 이동 ≤ 1 cm');
  await pause();
  const {
    hits,
    errors: [linear, angular],
  } = collisionTrials();
  addResult(
    '운동량 · ' + hits + '회',
    hits === 100 && linear <= 0.1,
    linear.toExponential(3) + '%',
    '최대 오차 ≤ 0.1%',
  );
  addResult(
    '각운동량 · ' + hits + '회',
    hits === 100 && angular <= 0.1,
    angular.toExponential(3) + '%',
    '최대 오차 ≤ 0.1%',
  );
  const mu = 0.56,
    angle = incline(mu),
    ref = (Math.atan(mu) * 180) / PI;
  addResult('경사면 · μ = 0.56', Math.abs(angle - ref) <= 1, angle.toFixed(3) + '°', ref.toFixed(3) + '° ± 1°');
  w = new World();
  let b = w.sphere([0, 2, 0], 0.2, 1, { v: [8, 12, -4] }),
    exact = mad(mad(b.p, b.v, 5), w.gravity, 12.5);
  simulate(w, 5);
  let err = (100 * len(sub(exact, b.p))) / len(exact);
  addResult('포물선 · 5초', err <= 1, err.toFixed(4) + '%', '위치 오차 ≤ 1%');
  await pause();
  let flip = flipInterval(1 / 120),
    fine = flipInterval(1 / 4800),
    diff = Math.abs(flip / fine - 1) * 100;
  addResult(
    'T자 · 반전 간격',
    diff <= 3,
    flip.toFixed(5) + ' s (' + diff.toFixed(3) + '%)',
    fine.toFixed(5) + ' s ± 3%',
  );
  w = bullets();
  simulate(w, 5);
  let miss = w.rounds.filter((b) => b.through || !b.wallHit).length;
  addResult('총알 · 100발', miss === 0, miss + '발', '관통 또는 미충돌 0발');
  await pause();
  w = bridge();
  let peak = 0;
  simulate(w, 10, () => {
    for (let j of w.joints) peak = Math.max(peak, gap(j));
  });
  addResult('출렁다리 · 10초', peak <= 0.01, (peak * 100).toFixed(4) + ' cm', '최대 간격 ≤ 1 cm');
  let hashes = [],
    sum = 0,
    max = 0,
    count = 0,
    valid = true;
  for (let run = 0; run < 2; run++) {
    w = pour();
    let last = performance.now();
    for (let i = 0; i < Math.round(10 / w.dt); i++) {
      if (performance.now() - last > 68) {
        progress(checks, '3,000개 · ' + (run + 1) + '/2 · ' + w.time.toFixed(2) + ' s');
        await pause();
        last = performance.now();
      }
      const t = performance.now();
      w.step();
      let elapsed = performance.now() - t;
      sum += elapsed;
      max = Math.max(max, elapsed);
      count++;
    }
    hashes.push(stateHash(w));
    valid =
      valid && w.moving.length === 3000 && w.moving.every((b) => b.p.every(Number.isFinite) && b.p[1] > 0);
  }
  addResult('결정론 · 10초 × 2', hashes[0] === hashes[1] && valid, hashes.join(' / '), '상태 해시 일치');
  addResult(
    '3,000개 · 평균 스텝',
    Number.isFinite(sum),
    (sum / count).toFixed(3) + ' ms',
    count + ' 스텝 실측',
  );
  addResult('3,000개 · 최악 스텝', Number.isFinite(max), max.toFixed(3) + ' ms', count + ' 스텝 실측');
  return { done: true, checks };
}
