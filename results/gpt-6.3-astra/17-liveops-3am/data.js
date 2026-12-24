'use strict';
// Time is kept as integer KST minutes relative to 2026-12-24 00:00.
const N = 1440,
  SERVERS = 400,
  WIDTH = 80,
  METRICS = 12;
const regions = [
  ['서울', 'KR', 1],
  ['도쿄', 'JP', 0.88],
  ['싱가포르', 'SG', 0.65],
  ['프랑크푸르트', 'DE', 0.72],
  ['버지니아', 'US', 0.93],
];
const metrics = [
  // name, unit, palette, precision, comfortable range, aggregation
  ['매치 대기 시간', 'ms', 'rose', 0, [0, 1200], '서버별 P95 최댓값'],
  ['DB 가용 커넥션', '%', 'gold', 1, [0, 60], '최솟값'],
  ['동시 접속자', '명', 'blue', 0, null, '합계'],
  ['API 오류율', '%', 'mint', 2, [0, 0.5], '평균'],
  ['CPU 사용률', '%', 'lilac', 1, [0, 80], '평균'],
  ['메모리 사용률', '%', 'sky', 1, [30, 90], '평균'],
  ['네트워크 RTT', 'ms', 'gold', 0, [0, 80], '평균'],
  ['DB 쿼리 시간', 'ms', 'lilac', 0, [0, 80], '평균'],
  ['로그인 성공률', '%', 'sky', 2, null, '평균'],
  ['초당 요청 수', 'req/s', 'blue', 0, null, '합계'],
  ['클라이언트 크래시율', '%', 'rose', 3, [0, 0.2], '세션 가중 평균'],
  ['패킷 손실률', '%', 'gold', 2, [0, 0.2], '평균'],
];
const gpus = ['RTX 3060', 'GTX 1660', 'RX 6600', 'RTX 4070', '기타 GPU'];
for (let v = 0; v < 2; v++)
  gpus.forEach((gpu, i) =>
    metrics.push([
      gpu + ' · 1.42.' + (1 - v),
      '%',
      ['blue', 'gold', 'rose', 'mint', 'lilac'][i],
      2,
      [0, 0.25],
      'GPU × 버전별 세션 비율',
    ]),
  );
const events = [
  {
    t: 95,
    kind: 'flag',
    name: '별빛 축제',
    title: '별빛 축제 시작',
    detail: '전체 리전 · 접속 보상 2배',
    end: 120,
  },
  {
    t: 132,
    kind: 'box',
    name: 'v1.42.1',
    title: '클라이언트 v1.42.1 배포',
    detail: 'Windows · 단계적 배포 10%',
    end: 163,
  },
  { t: 182, kind: 'bell', name: '알람 발생', title: '서울 · 서버 알람', detail: 'KR · 서버 지표', end: 246 },
];
const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
const ring = (t) => ((t % N) + N) % N;
const pad = (n) => String(n).padStart(2, '0');
const clock = (t) => pad(Math.floor(ring(t) / 60)) + ':' + pad(ring(t) % 60);
const dateAt = (t) => new Date(Date.UTC(2026, 11, 24, 0, Math.floor(t))).toISOString().slice(0, 10);
const serverId = (s) => regions[Math.floor(s / WIDTH)][1] + '-' + String(1 + (s % WIDTH)).padStart(3, '0');
const fmt = (m, v) =>
  Number.isFinite(v) ? v.toFixed(metrics[m][3]).replace(/\B(?=(\d{3})+(?!\d))/g, ',') : '–';
function noise(x) {
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return ((x ^ (x >>> 16)) >>> 0) / 2147483648 - 1;
}
const affected = (s) => (s >= 12 && s < 30) || (s >= 51 && s < 57);
const weight = [0.33, 0.19, 0.045, 0.135, 0.3];
class Store {
  constructor(now) {
    this.last = now - N;
    // Each series has a stable address. Only one slot per series changes per tick.
    this.raw = new Float32Array(SERVERS * METRICS * N);
    this.summary = new Float32Array(6 * METRICS * N);
    this.clients = new Float32Array(10 * N);
    this.advance(now);
  }
  advance(now) {
    if (now < this.last || now - this.last > N) this.last = now - N;
    for (let t = this.last + 1; t <= now; t++) this.append(t);
    this.last = now;
  }
  append(t) {
    const p = ring(t),
      key = Math.imul(t, 91963) + 42091;
    const wave = (start, up, end, down) => clamp((t - start + 1) / up, 0, 1) * clamp((end - t) / down, 0, 1);
    const crowd = wave(95, 6, 126, 6),
      db = wave(179, 4, 243, 4),
      queue = wave(183, 5, 245, 5);
    const fallout = wave(190, 8, 262, 18),
      err = wave(186, 4, 246, 2);
    let crash = 0;
    for (let i = 0; i < 10; i++) {
      const rate =
        0.084 +
        noise(key + 973 * i) * 0.026 +
        (i === 2 ? wave(133, 4, 163, 4) * (4.7 + 0.58 * noise(key + 88)) : 0);
      this.clients[i * N + p] = rate;
      crash += rate * weight[i % 5] * (i < 5 ? 0.1 : 0.9);
    }
    const total = new Float64Array(METRICS);
    for (let r = 0; r < 5; r++) {
      const sums = new Float64Array(METRICS);
      sums[1] = Infinity;
      const n = (x) => noise(key + 341 * r + x);
      const daily = 1 + 0.17 * Math.cos(((t + 90 - 250 * r) * Math.PI) / 720);
      const load = (1 + crowd * 0.41) * daily;
      const base =
        530 * regions[r][2] * load * (1 + 0.012 * n(0) + 0.014 * Math.sin(t * 0.17) + 0.007 * n(2));
      const wait = 482 + crowd * 104 + 67 * Math.sin(t * 0.24) + 86 * n(1) + 62 * n(6);
      const free = 43 - 5 * crowd + 3.5 * Math.cos(t * 0.15) + 3.8 * n(3) + 2.1 * n(7);
      const errors = 0.13 + 0.04 * n(4) + 0.028 * n(9) + 0.018 * Math.sin(t * 0.5);
      const cpu = 35 * load + 4 * n(5) + 2 * Math.sin(0.31 * t);
      for (let s = r * WIDTH; s < (r + 1) * WIDTH; s++) {
        const seed = key + s * 197,
          bad = affected(s),
          id = noise(315 * s);
        const factor = 1 + id * 0.15;
        const online = Math.round(
          base * factor * (1 + 0.023 * noise(seed)) * (1 - (bad ? 0.75 : r === 0 ? 0.055 : 0) * fallout),
        );
        const vals = [
          (wait + (bad ? queue * (4250 + 325 * n(12) + 168 * Math.sin(t)) : 0)) *
            (1 + 0.1 * noise(seed + 1)) +
            18 * id,
          Math.max(0.2, free * (bad ? 1 - 0.947 * db : 1) + (bad ? 1.2 : 3) * noise(seed + 2)),
          online,
          Math.max(
            0.01,
            errors + 0.045 * noise(seed + 3) + (bad ? err * (7.4 + 1.1 * n(8) + 0.7 * noise(seed)) : 0),
          ),
          cpu + id * 5 + 4 * noise(seed + 4) + (bad ? db * 14 : 0),
          58 + 4 * Math.sin(0.021 * t) + n(31) * 1.4 + noise(seed + 5) * 4 + id * 7,
          33 + r * 3 + n(45) * 5 + noise(seed + 6) * 7 + crowd * 4,
          28 + 5 * n(42) + 5 * noise(seed + 7) + (bad ? wave(181, 5, 244, 4) * (621 + n(55) * 94) : 0),
          Math.min(100, 99.83 + 0.08 * n(15) + 0.08 * noise(seed + 8) - (bad ? err * (12 + 2 * n(17)) : 0)),
          Math.round(online * (1.83 + 0.11 * n(24) + 0.15 * noise(seed + 9))),
          crash + 0.018 * noise(seed + 10),
          0.068 + 0.029 * n(63) + 0.003 * r + 0.015 * noise(seed + 11),
        ];
        for (let m = 0; m < METRICS; m++) {
          const v = vals[m];
          this.raw[(s * METRICS + m) * N + p] = v;
          if (m === 0) sums[m] = Math.max(sums[m], v);
          else if (m === 1) sums[m] = Math.min(sums[m], v);
          else sums[m] += m === 10 ? v * online : v;
        }
      }
      for (let m = 0; m < METRICS; m++) {
        const v = sums[m] / (m === 10 ? sums[2] : [0, 1, 2, 9].includes(m) ? 1 : WIDTH);
        this.summary[(r * METRICS + m) * N + p] = v;
        if (m === 0) total[m] = Math.max(total[m], v);
        else if (m === 1) total[m] = r ? Math.min(total[m], v) : v;
        else total[m] += m === 10 ? sums[m] : v;
      }
    }
    for (let m = 0; m < METRICS; m++)
      this.summary[(5 * METRICS + m) * N + p] =
        total[m] / (m === 10 ? total[2] : [0, 1, 2, 9].includes(m) ? 1 : 5);
  }
  series(region, server, m) {
    const source = m >= 12 ? this.clients : server < 0 ? this.summary : this.raw;
    const start = (m >= 12 ? m - 12 : (server < 0 ? region : server) * METRICS + m) * N;
    return source.subarray(start, start + N);
  }
  at(r, s, m, t = this.last) {
    return this.series(r, s, m)[ring(t)];
  }
  status(s, t = this.last) {
    if (this.at(0, s, 1, t) < 6 || this.at(0, s, 0, t) > 2000) return 2;
    return this.at(0, s, 3, t) > 1 ? 1 : 0;
  }
}
// Signed Pearson coefficient, retaining the shift that best aligns both changes.
// Compare to a short lead-in to preserve edges just inside the selected range.
function correlate(a, b, lo, hi, earliest) {
  let best = { score: 0, lag: 0, r: 0 };
  const start = Math.max(earliest, lo - 8);
  const maxLag = Math.min(10, Math.floor((hi - start) / 2));
  for (let lag = -maxLag; lag <= maxLag; lag++) {
    let x = 0,
      y = 0,
      xx = 0,
      yy = 0,
      xy = 0;
    const left = Math.max(start, start - lag),
      right = Math.min(hi, hi - lag);
    const count = right - left + 1;
    if (count < Math.max(5, (hi - start) * 0.62)) continue;
    for (let t = left; t <= right; t++) {
      const av = a[ring(t)],
        bv = b[ring(t + lag)];
      x += av;
      y += bv;
      xx += av * av;
      yy += bv * bv;
      xy += av * bv;
    }
    const den = Math.sqrt(Math.max(0, (count * xx - x * x) * (count * yy - y * y)));
    if (den < 1e-8) continue;
    const r = clamp((count * xy - x * y) / den, -1, 1);
    const score = Math.abs(r) - 0.008 * Math.abs(lag);
    if (score > best.score) best = { score, lag, r };
  }
  return best;
}
