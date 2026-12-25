'use strict';
// 공통 상수와 수학 도구. 좌표 단위는 미터, 원점은 "눈 하이라이트 픽셀의 파란 서브픽셀 중심"이다.
const TAU = Math.PI * 2;
const DUR = 90;                 // 한 바퀴 길이(초)
const LOOP_DEC = 21;            // 한 바퀴의 배율 = 10^21
const LOOP_R = 1e21;
const PX = 0.598 / 2560;        // 모니터 물리 픽셀 피치(m)
const FB_W = 2560, FB_H = 1440; // 모니터 해상도
const ART_W = 320, ART_H = 180, ART_S = 5; // 게임 화면은 320x180을 5배로 띄움
const VIEW_X = 400, VIEW_Y = 90;           // 게임 뷰포트의 화면 내 위치
const GROUND_Y = -22.8;         // 9층 방에서 본 지면
const R_PLANET = 6.4e6;

const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mod = (a, n) => ((a % n) + n) % n;
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul3 = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len3 = a => Math.hypot(a[0], a[1], a[2]);
const norm3 = a => { const l = len3(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

function RNG(seed) {
  let s = seed >>> 0;
  const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.pick = a => a[Math.floor(f() * a.length)];
  f.gauss = () => Math.sqrt(-2 * Math.log(1 - f())) * Math.cos(TAU * f());
  f.dir = () => { const z = f() * 2 - 1, a = f() * TAU, r = Math.sqrt(1 - z * z); return [r * Math.cos(a), z, r * Math.sin(a)]; };
  return f;
}

// 단조 3차 보간(PCHIP). 되돌아가거나 출렁이지 않아서 줌이 뒤로 튀지 않는다.
function pchip(keys, periodicDelta) {
  const n = keys.length, x = keys.map(k => k[0]), y = keys.map(k => k[1]);
  const h = [], d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) { h[i] = x[i + 1] - x[i]; d[i] = (y[i + 1] - y[i]) / h[i]; }
  const tan = (h0, h1, d0, d1) => d0 * d1 <= 0 ? 0 : 3 * (h0 + h1) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1);
  for (let i = 1; i < n - 1; i++) m[i] = tan(h[i - 1], h[i], d[i - 1], d[i]);
  if (periodicDelta) m[0] = m[n - 1] = tan(h[n - 2], h[0], d[n - 2], d[0]); // 이음매에서 속도까지 같게
  return t => {
    if (t <= x[0]) return y[0] + m[0] * (t - x[0]);
    if (t >= x[n - 1]) return y[n - 1] + m[n - 1] * (t - x[n - 1]);
    let i = 0; while (t > x[i + 1]) i++;
    const s = (t - x[i]) / h[i], s2 = s * s, s3 = s2 * s;
    return y[i] * (2 * s3 - 3 * s2 + 1) + h[i] * m[i] * (s3 - 2 * s2 + s) + y[i + 1] * (-2 * s3 + 3 * s2) + h[i] * m[i + 1] * (s3 - s2);
  };
}
