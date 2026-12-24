'use strict';
async function verify() {
  const { step, create, hash, save, seek, dist, X, Y, pos, U, add } = RTS;
  const checks = [],
    seed = 1827,
    ticks = 12000,
    log = [],
    snaps = [],
    hashes = new Uint32Array(ticks + 1);
  window.__verify = { done: false, checks };
  document.body.innerHTML =
    '<main id="board" class="panel"><h2>IRON TIDE　<span class="pass">시뮬레이션 검증</span></h2><p>시드 1827 · 20 Hz · 10분 경기 × 2</p><div class="bar"><i id="progress"></i></div><table><thead><tr><th>검사 항목</th><th>측정값</th><th>기대값</th><th>결과</th></tr></thead><tbody id="rows"></tbody></table><p id="status"></p></main>';
  const status = document.getElementById('status'),
    bar = document.getElementById('progress');
  const update = async (message, percent) => {
    status.textContent = message;
    bar.style.width = percent + '%';
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  function check(name, measured, expected, pass = measured === expected) {
    checks.push({ name, pass, measured, expected });
    const row = document.getElementById('rows').insertRow();
    for (const label of [name, measured, expected, pass ? 'PASS' : 'FAIL']) row.insertCell().textContent = label;
    row.lastChild.className = pass ? 'pass' : 'fail';
  }
  const start = performance.now();
  try {
    const one = create(seed, 'verify'),
      two = create(seed, 'verify');
    let mismatches = 0;
    for (let i = 0; i < ticks; i++) {
      if (i % 200 === 0) snaps.push(save(one, log.length));
      if (i % 600 === 0) await update('두 경기의 틱별 상태 비교 중　' + i + ' / 12,000', (80 * i) / ticks);
      step(one, [], log, true);
      step(two, [], null, true);
      hashes[one.t] = hash(one);
      if (
        hashes[one.t] !== hash(two) ||
        one.rng !== two.rng ||
        one.teams.some((f, s) => {
          const g = two.teams[s];
          return (
            f.phase !== g.phase ||
            f.goal !== g.goal ||
            f.next !== g.next ||
            f.scout !== g.scout ||
            f.report !== g.report ||
            f.retreats !== g.retreats ||
            f.expanded !== g.expanded ||
            f.memory.some((m, i) => m !== g.memory[i])
          );
        })
      )
        mismatches++;
    }
    check('결정성 · 일치한 틱', ticks - mismatches, ticks);
    await update('명령 리플레이 탐색 중', 83);
    let misses = 0,
      maxTime = 0;
    for (const t of [6000, 6117, 123, 2799, 10561, 11999, 12000]) {
      const then = performance.now(),
        result = seek(one, log, snaps, t);
      maxTime = Math.max(maxTime, performance.now() - then);
      if (hash(result.a) !== hashes[t]) misses++;
    }
    check('중간 탐색 · 해시 일치', 7 - misses, 7);
    check('최장 탐색 시간', maxTime.toFixed(1) + ' ms', '< 1000 ms', maxTime < 1000);
    const replay = create(seed, 'verify');
    let errors = 0;
    for (let t = 1, i = 0; t <= ticks; t++) {
      i = RTS.advance(replay, log, i, t);
      if (hash(replay) !== hashes[t]) errors++;
      if (t % 1600 === 0) await update('명령만으로 재현 중　' + t + ' / 12,000', 84 + (10 * t) / ticks);
    }
    check('처음부터 명령 재생 · 불일치', errors, 0);
    await update('500기 협곡 다리 통과 중', 95);
    const a = create(seed, 'bridge'),
      goal = pos(99, 40),
      lanes = new Set();
    const c = { type: 'move', s: 0, p: goal, ids: a.units.map((u) => u.id) };
    let overlap = 0,
      cross = 0;
    for (let i = 0; i < 2400; i++) {
      step(a, i ? [] : [c]);
      if (i % 4 === 0) {
        for (const u of a.units) {
          if (a.occ[u.p] !== u.id || a.block[u.p]) overlap++;
          if (X(u.p) === 64) lanes.add(Y(u.p));
        }
        if (!cross && a.units.every((u) => X(u.p) >= 68)) cross = i + 1;
      }
    }
    check(
      '다리 · 미도착 또는 이동 중',
      500 - a.units.filter((u) => X(u.p) >= 68 && !u.cmd && dist(u.p, goal) <= 14).length,
      0
    );
    check('다리 · 중복 점유', overlap, 0);
    check('다리 · 사용한 통로 폭', lanes.size, 6);
    // Swap sides in equal-budget contests to eliminate first-strike bias.
    function duel(left, right) {
      const game = create(seed, 'duel');
      for (let i = 0; i < 10; i++)
        for (let s = 0; s < 2; s++) {
          const u = add(game, s, i < (s ? right : left) ? 5 : 2, pos(s ? 69 : 58, 33 + i));
          u.cmd = RTS.order('attack', pos(s ? 58 : 69, 38));
        }
      for (let i = 0; i < 600 && game.teams[0].n && game.teams[1].n; i++) step(game);
      return game.teams[0].n - game.teams[1].n;
    }
    // Each army costs 600 minerals and 200 fuel. The fixed opponent has 5 of each type.
    const wins = (x, y) => duel(x, y) > 0 && duel(y, x) < 0;
    const flip = wins(5, 2) && wins(8, 5);
    check('동일 비용 · 조합 교체', flip ? '패배 → 승리' : '역전 실패', '패배 → 승리');
    await update(
      '완료 · 최종 해시 ' +
        hashes[ticks].toString(16).padStart(8, '0') +
        ' · 명령 ' +
        log.length +
        '건 · 전원 통과 ' +
        (cross / 20).toFixed(1) +
        '초 · 검사 ' +
        ((performance.now() - start) / 1000).toFixed(2) +
        '초',
      100
    );
  } catch (error) {
    check('실행 오류', String(error), '오류 없음', false);
    console.error(error);
  }
  window.__verify = { done: true, checks };
}
