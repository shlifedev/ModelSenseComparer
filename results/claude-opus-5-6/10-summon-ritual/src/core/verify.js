import { RULES, markovTheory, makePlan, newPity, p5At, pull } from './gacha.js';
import { makeRng, randomSeed } from './rng.js';
import { Director } from './director.js';

const pct = (x, d = 4) => (x * 100).toFixed(d) + '%';
const breathe = () => new Promise((r) => setTimeout(r, 0));

export function playFull(plan) {
  const d = new Director(plan);
  for (let g = 0; g < 1e5 && !d.done; g++) { d.tick(1 / 60); d.feed(d.p + 0.04); }
  return d;
}

// 배속, 끊긴 프레임, 백그라운드 복귀(큰 dt), 손 조작을 섞다가 임의 시점에 건너뛴다.
export function playChaos(plan, rng) {
  const d = new Director(plan);
  const cutAt = rng() * (plan.count > 1 ? 45 : 16);
  let wall = 0, where = d.beat.type;
  while (!d.done && wall < cutAt) {
    const r = rng();
    const dt = r < 0.01 ? rng() * 30 : r < 0.1 ? 0.1 : 1 / 60;
    if (rng() < 0.01) d.speed = 1 + Math.floor(rng() * 3);
    d.tick(dt); wall += Math.min(dt, 0.1);
    if (rng() < 0.7) d.feed(d.p + rng() * 0.05);
    where = d.beat.type;
  }
  d.skip();
  d.tick(rng() * 100); d.feed(1); d.skip(); // 끝난 뒤의 입력은 무시돼야 한다
  return { d, where };
}

export async function runVerify({ seed = randomSeed(), N = 1e6, onProgress = () => {} } = {}) {
  const checks = [];
  const add = (name, pass, measured, expected) => checks.push({ name, pass: !!pass, measured, expected });

  const th = markovTheory(N);
  const pity = newPity();
  const rng = makeRng(seed);
  let n5 = 0, n4 = 0, gap5 = 0, gap4 = 0, max5 = 0, max4 = 0;
  const tries = new Uint32Array(91), hits = new Uint32Array(91);
  for (let i = 0; i < N; i++) {
    const n = pity.since5 + 1;
    const r = pull(pity, rng);
    tries[n]++; gap5++; gap4++;
    if (r === 5) { n5++; hits[n]++; if (gap5 > max5) max5 = gap5; gap5 = 0; }
    else if (r === 4) n4++;
    if (r >= 4) { if (gap4 > max4) max4 = gap4; gap4 = 0; }
    if (i % 100000 === 99999) { onProgress((i / N) * 0.6); await breathe(); }
  }
  const m5 = n5 / N, m4 = n4 / N;
  add('5성 실측 비율과 마르코프 이론값', Math.abs(m5 - th.rate5) <= 4 * th.sd5, pct(m5), `${pct(th.rate5)} ± ${pct(4 * th.sd5)}`);
  add('4성 실측 비율과 마르코프 이론값', Math.abs(m4 - th.rate4) <= 4 * th.sd4, pct(m4), `${pct(th.rate4)} ± ${pct(4 * th.sd4)}`);
  add('이론값 검산: 정상분포와 1/평균 간격', Math.abs(th.rate5 - th.rate5ByGap) < 1e-9, pct(th.rate5, 7), pct(th.rate5ByGap, 7));
  add('5성 최대 간격', max5 <= RULES.hard5, `${max5}회`, `${RULES.hard5}회 이하`);
  add('4성 이상 최대 간격', max4 <= RULES.hard4, `${max4}회`, `${RULES.hard4}회 이하`);

  const zone = (from, to) => {
    let t = 0, h = 0, e = 0, v = 0;
    for (let n = from; n <= to; n++) { const p = p5At(n); t += tries[n]; h += hits[n]; e += tries[n] * p; v += tries[n] * p * (1 - p); }
    return { t, m: h / t, e: e / t, tol: (4 * Math.sqrt(v)) / t };
  };
  for (const [label, a, b] of [['1~73회째', 1, 73], ['74회째', 74, 74], ['80회째', 80, 80]]) {
    const z = zone(a, b);
    add(`5성 조건부 확률 ${label}`, z.t > 0 && Math.abs(z.m - z.e) <= z.tol + 1e-12, `${pct(z.m, 2)} (${z.t.toLocaleString('en-US')}회)`, `${pct(z.e, 2)} ± ${pct(z.tol, 2)}`);
  }
  // 90회째는 100만 회로도 거의 안 나와서 상태를 직접 놓고 확인한다.
  let sure5 = 0, sure4 = 0, reset = 0;
  for (let i = 0; i < 10000; i++) {
    const a = { since5: 89, since4: 3 };
    if (pull(a, rng) === 5) sure5++;
    if (a.since5 === 0 && a.since4 === 0) reset++;
    if (pull({ since5: 5, since4: 9 }, rng) >= 4) sure4++;
  }
  add('90회째 5성 확정', sure5 === 10000, `${sure5} / 10000`, '10000 / 10000');
  add('10회째 4성 이상 확정', sure4 === 10000, `${sure4} / 10000`, '10000 / 10000');
  add('5성 뒤 카운트 초기화', reset === 10000, `${reset} / 10000`, '10000 / 10000');

  let same = 0, seenWhere = new Set();
  const forces = [null, null, null, '5', '5fake', 'ten'];
  for (let k = 0; k < 500; k++) {
    const force = forces[k % forces.length];
    const count = force === 'ten' ? 10 : force ? 1 : k % 2 ? 10 : 1;
    const args = { count, force, seed: Math.floor(rng() * 4294967296), pity: { since5: Math.floor(rng() * 90), since4: Math.floor(rng() * 10) }, owned: ['ongi', 'manbok'] };
    const full = playFull(makePlan(args));
    const { d, where } = playChaos(makePlan(args), rng);
    seenWhere.add(where);
    if (full.done && !full.skipped && JSON.stringify(full.view()) === JSON.stringify(d.view())) same++;
    if (k % 25 === 24) { onProgress(0.6 + (k / 500) * 0.4); await breathe(); }
  }
  add('임의 시점 건너뛰기와 끝까지 본 결과 일치', same === 500, `${same} / 500`, '500 / 500');
  add('건너뛴 시점의 박자 종류', seenWhere.size >= 10, `${seenWhere.size}종`, '10종 이상');
  onProgress(1);
  return { done: true, seed, checks };
}
