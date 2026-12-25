// 5성 전용 등장 연출. 셋 다 t만 받는 함수라 배속, 건너뛰기, 다시 보기가 그대로 된다.
import { hash } from '../core/rng.js';
import { COL, clamp, drawChar, drawTex, flat, inCubic, mix, mix3, outBack, outCubic, outExpo, prop, seg, shake, smooth, text, wipe } from './common.js';
import { openCol } from './ritual.js';

const PERSIM = [0.90, 0.40, 0.13];

/* 서리: 옆으로, 빠르게. 검정과 감빛. 컷을 잘게 끊고 한 번 얼린다. */
function seori(E, t, time, R) {
  E.setCam(0, 0, 1, 0);
  const snowUni = (o) => ({ u_scroll: 0, u_t: time, u_sun: 0, u_inv: 0, u_ridge: 230, u_fast: 0, u_trees: 1, u_sunc: PERSIM, u_sunp: [0, 0], ...o });
  const flakes = (n, vx, vy, len, a = 0.8, col = [0.9, 0.93, 1]) => {
    const W = E.vw + 120, H = E.vh + 80;
    for (let i = 0; i < n; i++) { const d = 0.35 + hash(i * 1.3) * 0.9; const x = ((((hash(i * 7.1) * W + time * vx * d) % W) + W) % W) - W / 2, y = ((((hash(i * 3.9) * H + time * vy * d + Math.sin(time * 1.2 + i) * 9) % H) + H) % H) - H / 2; E.p(0, x, y, (4 + d * 5) * len, 4 + d * 4, Math.atan2(vy, vx), col, a * d); }
    E.flush();
  };
  const tiger = (x, y, w, tt) => { const u = (tt / 0.4) % 1, A = u < 0.52, bob = -Math.sin((A ? u / 0.52 : 0) * 3.14) * w * 0.10; drawChar(E, A ? 'runA' : 'runB', x, y + bob, w, { rot: A ? -0.05 : 0.04, sway: 0 }); return [u, A]; };
  const puff = (x, y, w, tt) => { for (let i = 0; i < 26; i++) { const u = ((tt * 2.5 + hash(i)) % 1), s = hash(i * 2.7); E.p(0, x + u * w * (0.5 + s * 0.9), y - Math.sin(u * 3) * w * 0.12 * s, w * 0.10 * (0.4 + u), w * 0.075 * (0.4 + u), 0, [0.80, 0.84, 0.93], (1 - u) * 0.85); } E.flush(); };

  if (t < 1.9) { // 숲 속의 두 눈
    E.full('snow', snowUni({ u_scroll: t * 16, u_ridge: 262 }));
    flat(E, [0.01, 0.01, 0.018], 0.45);
    const bl = 1 - Math.exp(-Math.pow((t - 1.0) * 15, 2)), op = smooth(seg(t, 0.35, 0.7)) * bl, near = 1 + t * 0.10;
    for (const s of [-1, 1]) { const x = -18 + s * 34 * near, y = -26; E.p(0, x, y, 100, 80 * op, 0, PERSIM, 0.35 * op); E.p(1, x, y, 31 * near, 19 * near * op, s * 0.22, [1, 0.62, 0.16], op); E.p(1, x, y, 7, 17 * near * op, 0, [0.05, 0.02, 0.02], op); }
    E.flush();
    for (let i = 0; i < 18; i++) { const u = t - 1.15 - hash(i) * 0.25; if (u < 0) continue; const s = hash(i * 4.4); E.p(0, -18 + (s - 0.5) * 40 - u * 46 * s, 22 - u * 34, 40 + u * 150, 26 + u * 74, 0, [0.7, 0.74, 0.86], 0.13 * clamp(1 - u / 0.75)); }
    E.flush(); { E.setCam(0, 0, 1, 0); for (const [tx, tw] of [[-150 - t * 14, 92], [168 - t * 14, 64]]) for (let i = 0; i < 9; i++) E.p(1, tx + (hash(i * 1.7 + tw) - 0.5) * 7, -480 + i * 120, tw * (0.94 + hash(i + tw) * 0.12), 260, 0, [0.008, 0.008, 0.014], 1); E.flush(); }
    flakes(46, -40, 44, 1); wipe(E, 1 - seg(t, 0, 0.45), openCol('seori'));
    return;
  }
  if (t < 4.3) { // 세 컷: 멀리, 옆에서, 코앞에서
    const c = t < 2.65 ? 0 : t < 3.45 ? 1 : 2, u = t - [1.9, 2.65, 3.45][c];
    E.setCam(0, 0, 1, [0.02, -0.07, 0.10][c]);
    E.full('snow', snowUni({ u_scroll: -t * [900, 1500, 2300][c], u_ridge: [120, 210, 292][c], u_fast: [0.4, 0.8, 1.2][c] }));
    const w = [210, 430, 860][c], y = [96, 128, 120][c], x = [mix(250, -40, u / 0.75), mix(190, -20, outCubic(u / 0.8)), mix(330, -160, u / 0.85)][c];
    puff(x + w * 0.05, y + w * 0.2, w, t); tiger(x, y, w, t);
    E.full('fore', { u_scroll: -t * [500, 1100, 1700][c], u_fast: 1.1, u_a: 1 });
    flakes(60, 1500, 90, 9, 0.55); shake(E, c, time);
    return;
  }
  if (t < 4.9) { // 정지 한 컷
    const u = t - 4.3; E.setCam(0, 0, 1 + u * 0.05, -0.08);
    E.full('snow', snowUni({ u_scroll: 900, u_trees: 0, u_ridge: 900, u_inv: 1 }));
    for (let i = 0; i < 26; i++) { const a = -0.3 + hash(i) * 0.5; E.p(3, (hash(i * 2.2) - 0.5) * E.vw * 1.2, (hash(i * 3.1) - 0.5) * 800, 260 + hash(i) * 300, 5 + hash(i * 9) * 12, a, [0.07, 0.07, 0.1], 0.75, hash(i)); }
    E.flush(); drawChar(E, 'runA', 6 - u * 14, -30, 468, { rot: -0.16, sway: 0 });
    return;
  }
  if (t < 7.0) { // 할퀴어 찢긴 틈으로 얼굴
    const u = t - 4.9, open = inCubic(seg(u, 0.42, 0.85));
    if (open < 1) { E.setCam(0, 0, 1.03, -0.08); E.full('snow', snowUni({ u_trees: 0, u_ridge: 900, u_inv: 1 })); drawChar(E, 'runA', -2, -30, 468, { rot: -0.16, sway: 0 }); E.setCam(0, 0, 1, 0); E.full('slash', { u_p: seg(u, 0, 0.42), u_open: open, u_in: PERSIM, u_line: [0.06, 0.05, 0.08] }); }
    if (open > 0.5) {
      const v = seg(u, 0.72, 2.1), am = seg(u, 0.9, 1.05) * (1 - seg(u, 1.75, 2.1));
      if (open >= 1) flat(E, PERSIM, 1);
      for (let i = 0; i < 34; i++) { const a = i * 0.185 + Math.floor(time * 14) * 0.7, r = 250 + hash(i + Math.floor(time * 14)) * 90; E.p(3, Math.cos(a) * r, -20 + Math.sin(a) * r * 1.25, 300, 10 + hash(i) * 16, a, [0.10, 0.05, 0.05], 0.85 * am, hash(i)); }
      E.flush(); shake(E, am * 7, time);
      const k = outBack(seg(u, 0.62, 0.95), 1.5) * (1 + v * 0.18);
      drawChar(E, 'roarFace', 0, -30, 430 * k, { sway: 0, rot: -0.04, sx: 1 + am * 0.02 * Math.sin(time * 60) });
    }
    if (u > 2.02) flat(E, [0.01, 0.01, 0.015], 1);
    return;
  }
  // 마지막 구도: 비탈, 감빛 해, 산군
  const u = t - 7.0, e = outExpo(seg(u, 0.15, 1.5)), sun = outCubic(seg(u, 0.1, 1.3));
  E.setCam(0, 0, 1 + 0.07 * (1 - outCubic(seg(u, 0, 3.4))), 0);
  E.full('snow', snowUni({ u_scroll: -300 + (1 - e) * -500 - time * 3, u_trees: 0.75, u_ridge: 208, u_sun: sun, u_sunp: [58, -96 + (1 - sun) * 160] }));
  flakes(40, -150, 50, 1.6, 0.5);
  drawChar(E, 'seori', mix(420, 6, e), 40 + Math.sin(time * 1.2) * 1.5, 408, { t: time, rot: (1 - e) * 0.05, sway: 1 + (1 - e) });
  for (let i = 0; i < 40; i++) { const q = seg(u, 0.5 + hash(i) * 0.25, 1.5 + hash(i) * 0.7), s = hash(i * 3.3); if (q > 0 && q < 1) E.p(0, -40 - 190 * q * s - q * 40, 226 - Math.sin(q * 3.14) * 90 * s, 30 + q * 50, 24 + q * 34, 0, [0.92, 0.94, 1], (1 - q) * 0.8); }
  E.flush(); flakes(50, -420, 120, 2.6, 0.85);
  const n = text(E, '서리', 118, { vertical: true, color: '#f4eee2' }), a = seg(u, 1.35, 1.75);
  drawTex(E, n, -132, -236 + (1 - outCubic(a)) * -24, 96, { cut: a, alpha: 0.96 });
  if (u < 0.14) flat(E, [0.01, 0.01, 0.015], 1 - u / 0.14);
}

/* 여울: 아래로, 느리게. 한 번도 끊지 않는다. */
const STRIKES = [6.3, 7.9, 9.7];
function yeoul(E, t, time, R) {
  E.setCam(0, 0, 1, 0);
  const depth = smooth(seg(t, 0.2, 6.6)), sink = smooth(seg(t, 0, 6.6)) * 1900 + Math.max(0, t - 6.6) * 5;
  let ring = [0, 178, 0, 0], beatA = 0;
  for (const s of STRIKES) if (t >= s) { const u = t - s; ring = [0, 178, u * 270, Math.exp(-u * 0.75) * clamp(u * 8)]; beatA = Math.exp(-u * 0.55) * (0.62 + 0.38 * Math.cos(u * 6.3)); } // 맥놀이
  if (t > 11.3) beatA = Math.max(beatA, 0.32 + 0.14 * Math.cos(t * 1.6));
  E.full('deep', { u_depth: depth, u_t: time, u_bell: beatA * 1.1 + seg(t, 3.6, 5.6) * 0.14, u_ring: ring });
  E.full('surf', { u_y: 150 - sink * 0.9 - seg(t, 0, 1) * 40, u_t: time });
  // 빛 알갱이와 거품은 위로 멀어진다
  for (let i = 0; i < 70; i++) {
    const d = 0.3 + hash(i * 2.3), H = E.vh + 120, y = H / 2 - ((hash(i * 5.7) * H + sink * d * 0.8 + time * 16 * d) % H), x = (hash(i * 1.1) - 0.5) * (E.vw + 40) + Math.sin(time * 0.8 + i) * 10;
    if (i % 4 === 0) E.p(7, x, y, 6 + d * 16, 6 + d * 16, 0, [0.75, 0.95, 0.92], 0.55 * (1 - depth * 0.6)); else E.p(0, x, y, 3 + d * 4, 3 + d * 4, 0, [0.72, 0.95, 0.88], 0.45);
  }
  E.flush('add');
  // 종
  const up = outCubic(seg(t, 3.2, 6.2)), by = mix(860, 246, up) + smooth(seg(t, 9.0, 12.2)) * 112, hum = beatA > 0 ? Math.sin(time * 58) * beatA * 1.2 : 0;
  if (up > 0) {
    E.p(0, 0, by + 236, 560, 120, 0, [0.0, 0.02, 0.05], 0.8); E.flush();
    const g = 0.20 + beatA * 0.72; drawTex(E, prop(E, 'bell'), hum, by, 344, { tint: [0.30 + g * 0.72, 0.50 + g * 0.58, 0.62 + g * 0.42], rot: -0.045 });
  }
  // 종소리 고리
  for (const s of STRIKES) for (let j = 0; j < 3; j++) { const u = t - s - j * 0.26; if (u < 0 || u > 4) continue; const r = 120 + outCubic(u / 4) * 900; E.p(4, 0, 190, r, r * 0.72, 0, [0.62, 0.92, 0.84], Math.exp(-u * 1.1) * 0.75); }
  // 종에서 풀려난 비천의 선이 감겨 오른다
  const rel = seg(t, 6.4, 9.4);
  if (rel > 0) for (let i = 0; i < 150; i++) {
    const s = hash(i * 1.7), q = seg(t, 6.4 + (i / 150) * 1.6, 8.7 + (i / 150) * 1.5); if (q <= 0 || q >= 1) continue;
    const e = smooth(q), an = i * 0.21 + e * 7.5, rad = mix(130, 34 + s * 70, e) * (1 + Math.sin(q * 3.14) * 0.35); const x = Math.cos(an) * rad, y = mix(240, -110 + (s - 0.5) * 250, e) + Math.sin(an) * rad * 0.28;
    E.p(3, x, y, 46, 5, Math.atan2(Math.cos(an) * rad * 2.1 - 360, -Math.sin(an) * rad * 7.5), mix3([0.60, 0.95, 0.82], [1, 0.90, 0.62], s), Math.sin(q * 3.14) * 0.85, s);
  }
  E.flush('add');
  const inn = smooth(seg(t, 8.0, 10.4));
  if (inn > 0) {
    const y = mix(60, -112, smooth(seg(t, 8.0, 12.2))) + Math.sin(time * 0.8) * 5;
    E.p(0, 0, y, 520, 620, 0, [0.42, 0.82, 0.78], 0.20 * inn + beatA * 0.10); E.flush('add');
    drawChar(E, 'yeoul', 6, y, mix(320, 384, inn), { t: time, cut: inn, sil: 1 - smooth(seg(t, 9.4, 10.7)), silc: [0.80, 1.0, 0.92], sway: 1.5, rot: Math.sin(time * 0.5) * 0.025 });
  }
  for (let i = 0; i < 22; i++) { const q = ((t - 9.8) * (0.09 + hash(i) * 0.06) + hash(i * 3.1)) % 1; if (t < 9.8) break; E.p(2, (hash(i * 2.7) - 0.5) * 380 + Math.sin(time * 0.7 + i) * 24, 440 - q * 900, 12, 19, Math.sin(time * 0.8 + i * 2) * 1.4 + i, [0.95, 0.72, 0.74], Math.sin(q * 3.14) * 0.8 * seg(t, 9.8, 10.8)); }
  E.flush();
  ['여', '울'].forEach((c, i) => { const a = smooth(seg(t, 10.5 + i * 0.7, 11.7 + i * 0.7)); if (a > 0) drawTex(E, text(E, c, 100, { color: '#e9fbf3' }), i ? 128 : -128, 158 + (1 - a) * 16, 80, { alpha: a * 0.98 }); });
  wipe(E, 1 - seg(t, 0, 0.6), openCol('yeoul'), 2);
}

/* 바리: 한가운데서, 장단에 맞춰. 종이꽃이 접히고 펴진다. */
export const BEAT = 0.46;
const OB = [[0.78, 0.22, 0.17], [0.93, 0.74, 0.30], [0.19, 0.40, 0.70], [0.98, 0.95, 0.88], [0.24, 0.58, 0.46], [0.93, 0.60, 0.61]];
const stepB = (x) => { const f = Math.floor(x); return f + outBack(clamp((x - f) * 2.3), 2.4); };
function ring(E, n, r, size, rot, col, open, c = [0, -30]) {
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832 + rot, q = clamp(open * 1.5 - (i % 2) * 0.5); if (q <= 0) continue; const k = outBack(q, 2); E.p(2, c[0] + Math.cos(a) * r * k, c[1] + Math.sin(a) * r * k, size * 0.72 * Math.max(0.12, k), size * k, a - 1.571, OB[(col + (i % 2) * 2) % 6], 1); }
}
function bari(E, t, time, R) {
  E.setCam(0, 0, 1, 0);
  const b = t / BEAT, B = stepB(b), pulse = Math.exp(-(b % 1) * 5), C0 = [0, -30];
  const shut = smooth(seg(t, 5.06, 5.98)), T0 = 6.44, u = t - T0;
  const ray = u < 0 ? outCubic(seg(t, 2.76, 4.2)) * (1 - shut) : outExpo(seg(u, 0, 0.9));
  if (u >= 0) shake(E, 6 * (1 - seg(u, 0, 0.35)), time);
  E.full('bloom', { u_rot: B * 0.196, u_ray: ray, u_fold: 1 - ray * 0.6 + pulse * 0.2, u_n: 16, u_t: time, u_c: C0 });
  if (u < 0) {
    // 박마다 바깥 꽃잎이 커지며 지나가고 안쪽에서 새 꽃이 열린다
    const grow = Math.max(0, B - 3);
    for (let j = -4; j < 9; j++) {
      const from = j <= 0 ? -j * 0.75 : 3 + j; if (b < from) continue;
      const sc = Math.pow(1.52, grow - j), rr = Math.min(46 * sc, 640) * (1 - shut * 0.96); if (46 * sc > 1100) continue;
      ring(E, 8 + ((j + 6) % 3) * 4, rr, Math.min(66 * sc, 900) * (1 - shut) + shut * 62, (j % 2 ? 1 : -1) * B * 0.19 + j * 0.4, (j + 12) % 6, clamp((b - from) * 1.7));
    }
    const bud = 1 + pulse * 0.12 * (1 - shut) + Math.sin(seg(t, 6.0, 6.44) * 40) * 0.04 * shut;
    E.p(1, 0, -30, 46 * bud, 46 * bud, 0, OB[1], 1); E.p(1, 0, -30, 20 * bud, 20 * bud, 0, OB[0], 1); E.flush();
  } else {
    // 후광 꽃: 박마다 한 칸씩 돈다
    const h = outBack(seg(u, 0, 0.5), 1.6);
    ring(E, 24, 268 * h, 118, B * 0.131, 2, h); ring(E, 20, 208 * h, 96, -B * 0.157, 0, h); ring(E, 16, 152 * h, 82, B * 0.196, 4, h); E.flush();
    const q = outBack(seg(u, 0.05, 0.42), 2.1), dance = seg(u, 0.9, 1.4), side = Math.floor(b) % 2 ? 1 : -1, sw = mix(-side, side, outBack(clamp((b % 1) * 2.2), 1.4));
    drawChar(E, 'bari', 0, 16 - pulse * 9 * dance, 404 * q, { t: time, rot: sw * 0.045 * dance, sx: 1 + pulse * 0.025, sy: 1 - pulse * 0.03, sway: 1 + pulse, flash: 1 - seg(u, 0.02, 0.25), flashc: [1, 0.97, 0.9] });
    for (let i = 0; i < 90; i++) { // 지화 꽃비
      const s = hash(i * 1.3), a = hash(i * 2.9) * 6.28, v = 150 + s * 420, e = 1 - Math.exp(-u * 2.6); let x = Math.cos(a) * v * e, y = -30 + Math.sin(a) * v * e + u * (26 + s * 36);
      const H = E.vh + 60; y = ((((y + H / 2) % H) + H) % H) - H / 2; x += Math.sin(time * 1.1 + i) * 14; if (Math.abs(x) < 120 && Math.abs(y + 60) < 200 && u > 1.2) continue;
      E.p(2, x, y, 13 + s * 11, (20 + s * 15) * (0.35 + 0.65 * Math.abs(Math.sin(time * (1 + s) + i))), time * (s - 0.5) * 2 + i, OB[i % 6], 1);
    }
    E.flush();
    ['바', '리'].forEach((c, i) => { const a = seg(u, 1.38 + i * BEAT, 1.60 + i * BEAT); if (a <= 0) return; const x = i ? 150 : -150, k = mix(1.9, 1, outBack(a, 2)); E.p(1, x, -334, 88 * k, 88 * k, 0, OB[i ? 2 : 0], clamp(a * 2)); E.flush(); drawTex(E, text(E, c, 100, { color: '#fff6e2' }), x, -334, 74 * k, { alpha: clamp(a * 2) }); });
    if (u < 0.22) flat(E, [1, 0.97, 0.9], (R.reduced ? 0.3 : 0.85) * (1 - u / 0.22));
  }
  wipe(E, 1 - seg(t, 0, 0.35), openCol('bari'));
}

export const CUTS = { seori, yeoul, bari };
export const CUT_ASSETS = { seori: ['seori', 'runA', 'runB', 'roarFace'], yeoul: ['yeoul'], bari: ['bari'] };
export function cutTexts(E, id) { if (id === 'seori') text(E, '서리', 118, { vertical: true, color: '#f4eee2' }); if (id === 'yeoul') { text(E, '여', 100, { color: '#e9fbf3' }); text(E, '울', 100, { color: '#e9fbf3' }); prop(E, 'bell'); } if (id === 'bari') { text(E, '바', 100, { color: '#fff6e2' }); text(E, '리', 100, { color: '#fff6e2' }); } }
