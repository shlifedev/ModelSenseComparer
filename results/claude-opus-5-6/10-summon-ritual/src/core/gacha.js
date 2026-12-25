// 추첨 규칙. 화면과 무관한 순수 함수만 둔다. ?verify=1도 이 파일의 pull()을 그대로 부른다.
import { makeRng } from './rng.js';
import { POOL } from './roster.js';

export const RULES = {
  base5: 0.006, soft5From: 74, soft5Step: 0.06, hard5: 90,
  base4: 0.051, hard4: 10,
};
export const FAKE_RATE = 0.3;

export const newPity = () => ({ since5: 0, since4: 0 });

// n번째 회(1부터)의 5성 확률
export function p5At(n) {
  if (n >= RULES.hard5) return 1;
  if (n < RULES.soft5From) return RULES.base5;
  return Math.min(1, RULES.base5 + RULES.soft5Step * (n - RULES.soft5From + 1));
}

// 지금 상태에서 다음 1회의 등급별 확률
export function odds(pity) {
  const p5 = p5At(pity.since5 + 1);
  const p4 = pity.since4 + 1 >= RULES.hard4 ? 1 - p5 : Math.min(RULES.base4, 1 - p5);
  return { p5, p4 };
}

// 실제 추첨. pity를 갱신하고 등급을 돌려준다.
export function pull(pity, rng) {
  const { p5, p4 } = odds(pity);
  const r = rng();
  if (r < p5) { pity.since5 = 0; pity.since4 = 0; return 5; }
  pity.since5++;
  if (r < p5 + p4) { pity.since4 = 0; return 4; }
  pity.since4++;
  return 3;
}

const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];

/**
 * 소환 한 번의 모든 것을 여기서 정한다. 연출은 이 객체를 읽기만 한다.
 * force: null | '3' | '4' | '5' | '5fake' | 'ten' | 5성 캐릭터 id
 */
export function makePlan({ count, seed, pity, owned = [], force = null }) {
  const rng = makeRng(seed);
  const after = { ...pity };
  const have = new Set(owned);
  const results = [];
  for (let i = 0; i < count; i++) {
    let rarity;
    if (!force) rarity = pull(after, rng);
    else if (force === 'ten') rarity = i === count - 1 ? 5 : i === 3 || i === 6 ? 4 : 3;
    else rarity = force === '3' ? 3 : force === '4' ? 4 : 5;

    let id = pick(POOL[rarity], rng);
    if (force && POOL[5].includes(force)) id = force;

    // 난수 소비 횟수를 결과와 무관하게 맞춘다.
    const fakeRoll = rng();
    const decoyId = pick(POOL[4], rng);
    const lastOfTen = count > 1 && i === count - 1;
    let fake = rarity === 5 && fakeRoll < FAKE_RATE && !lastOfTen;
    if (force) fake = force === '5fake';

    results.push(Object.freeze({
      slot: i, id, rarity, fake, decoy: fake ? decoyId : null, isNew: !have.has(id),
    }));
    have.add(id);
  }
  return Object.freeze({
    seed, count, force,
    results: Object.freeze(results),
    pityAfter: Object.freeze(force ? { ...pity } : after),
    ownedAfter: Object.freeze([...have]),
  });
}

/**
 * (5성 카운트 0..89) x (4성 카운트 0..9) 마르코프 연쇄의 정상분포로 구한 장기 비율.
 * 100만 회 실측치의 표준편차도 갱신과정 근사로 같이 돌려준다.
 */
export function markovTheory(N = 1e6) {
  const A = RULES.hard5, B = RULES.hard4;
  let v = new Float64Array(A * B);
  v[0] = 1;
  let rate5 = 0, rate4 = 0, iterations = 0;
  // 주기성 흔들림을 없애려고 게으른 연쇄(절반은 제자리)로 반복한다. 정상분포는 같다.
  for (; iterations < 20000; iterations++) {
    const w = new Float64Array(A * B);
    let r5 = 0, r4 = 0;
    for (let a = 0; a < A; a++) for (let b = 0; b < B; b++) {
      const m = v[a * B + b];
      if (m === 0) continue;
      const { p5, p4 } = odds({ since5: a, since4: b });
      const p3 = Math.max(0, 1 - p5 - p4);
      r5 += m * p5; r4 += m * p4;
      w[0] += m * p5;
      if (a + 1 < A) {
        w[(a + 1) * B] += m * p4;
        if (b + 1 < B) w[(a + 1) * B + b + 1] += m * p3;
      }
    }
    let diff = 0;
    for (let i = 0; i < w.length; i++) {
      const nv = 0.5 * v[i] + 0.5 * w[i];
      diff += Math.abs(nv - v[i]);
      v[i] = nv;
    }
    rate5 = r5; rate4 = r4;
    if (diff < 1e-13) break;
  }
  // 5성 간격의 평균과 분산 (독립 검산 겸 허용오차 계산)
  let alive = 1, mean = 0, sq = 0;
  for (let n = 1; n <= A; n++) {
    const q = alive * p5At(n);
    mean += n * q; sq += n * n * q;
    alive *= 1 - p5At(n);
  }
  const varGap = sq - mean * mean;
  return {
    rate5, rate4, iterations,
    rate5ByGap: 1 / mean, meanGap: mean,
    sd5: Math.sqrt((N * varGap) / mean ** 3) / N,
    sd4: Math.sqrt((rate4 * (1 - rate4)) / N),
  };
}
