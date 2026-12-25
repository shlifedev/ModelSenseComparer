// 별, 소행성, 은하의 배치. 반지름을 로그 균등하게 뽑아서 어느 배율에서도 화면 밀도가 비슷하다.
const starCol = r => { const k = r(); return k < .16 ? [1, .62, .38] : k < .4 ? [1, .85, .66] : k < .72 ? [1, .97, .92] : k < .92 ? [.72, .84, 1] : [.55, .70, 1]; };
function buildStars() { // 원점 = 태양
  const r = RNG(2024), o = [], N = 17000, L0 = Math.log(3.2e10), L1 = Math.log(4.5e13);
  for (let i = 0; i < N; i++) { const R = Math.exp(lerp(L0, L1, r())), d = r.dir(); let p = mul3(d, R); const h = dot3(p, GAL_N), k = sstep(1.5e12, 9e12, R); p = add3(p, mul3(GAL_N, -h * k * .93)); const L = .05 + .9 * Math.pow(r(), 7) * 9 + .14 * r(); o.push(...p, ...starCol(r), L); }
  return new Float32Array(o);
}
function buildDust() { // 소행성대, 카이퍼대, 오르트 구름: 원점 = 태양
  const r = RNG(8), o = [], n = ORB_N, u = ORB_U, v = ORB_V;
  const ring = (N, a, b, th, L, c) => { for (let i = 0; i < N; i++) { const R = lerp(a, b, (r() + r()) / 2), q = r() * TAU, h = r.gauss() * th * R; o.push(...add3(add3(mul3(u, Math.cos(q) * R), mul3(v, Math.sin(q) * R)), mul3(n, h)), ...c.map(x => x * (.7 + .6 * r())), L * (.3 + r() * r() * 2)); } };
  ring(3600, 1.30e9, 1.72e9, .012, .20, [1, .78, .55]); ring(3400, 7.2e9, 1.25e10, .035, .16, [.62, .75, 1]);
  for (let i = 0; i < 5200; i++) { const R = Math.exp(lerp(Math.log(1.2e10), Math.log(1.5e11), r())); o.push(...mul3(r.dir(), R), .60, .74, 1, .10 + .35 * Math.pow(r(), 5)); }
  for (let i = 0; i < 1500; i++) { const R = Math.exp(lerp(Math.log(9e7), Math.log(1.2e9), r())), q = r() * TAU; o.push(...add3(add3(mul3(u, Math.cos(q) * R), mul3(v, Math.sin(q) * R)), mul3(n, r.gauss() * .05 * R)), 1, .85, .65, .05 + .06 * r()); }
  return new Float32Array(o);
}
const ORB_N = norm3(sub3([0.10, 1, 0.12], mul3(SUN_DIR, dot3([0.10, 1, 0.12], SUN_DIR))));
const ORB_U = mul3(SUN_DIR, -1), ORB_V = cross3(ORB_N, ORB_U); // 집 행성은 각도 0
const orbitPos = (a, q) => add3(mul3(ORB_U, Math.cos(q) * a), mul3(ORB_V, Math.sin(q) * a));
// type 0 태양, 1 암석, 2 가스, 3 고리
const BODIES = [
  { a: 2.1e8, q: 2.5, r: 5e6, t: 1, A: '#5a4638', B: '#c9a27a', s: .1 }, { a: 4.1e8, q: -1.25, r: 8e6, t: 1, A: '#c98a45', B: '#ffe3ac', s: 1.7 },
  { a: 1.02e9, q: .95, r: 7e6, t: 1, A: '#7a2f1c', B: '#e8875a', s: 3.1 }, { a: 2.3e9, q: -.62, r: 5.6e7, t: 2, A: '#8f5a3a', B: '#f2dcb8', s: 2.2 },
  { a: 3.6e9, q: 1.9, r: 4.6e7, t: 3, A: '#a88a55', B: '#f5e2b0', s: 4.4 }, { a: 5.0e9, q: 3.6, r: 3.2e7, t: 2, A: '#3f8f9c', B: '#a8ecec', s: 5.8 }, { a: 6.4e9, q: .35, r: 3.1e7, t: 2, A: '#1f3f9c', B: '#6fa4ff', s: 6.6 }
].map(b => ({ ...b, A: hex(b.A).map(v => (v / 255) ** 2.2), B: hex(b.B).map(v => (v / 255) ** 2.2), p: orbitPos(b.a, b.q) }));
const HOME_REL = mul3(SUN_DIR, -ORBIT_HOME); // 태양 기준 집 행성
const MOONS = [{ d: norm3([-.80, .40, .05]), a: 3.4e7, r: 1.9e6, s: 7.1, A: [.16, .155, .15], B: [.62, .60, .56] }, { d: norm3([.86, .10, -.42]), a: 7.6e7, r: 1.4e6, s: 2.9, A: [.20, .13, .09], B: [.66, .47, .34] }]
  .map(m => ({ ...m, t: 1, p: add3(HOME_REL, mul3(m.d, m.a)) }));
const BIG = BODIES[3]; for (let i = 0; i < 4; i++) MOONS.push({ a: 1, r: 6e6 - i * 8e5, s: i + .4, t: 1, A: [[.4, .3, .12], [.5, .5, .5], [.2, .16, .12], [.3, .3, .34]][i], B: [[.95, .8, .4], [.9, .92, 1], [.6, .5, .42], [.7, .72, .8]][i], p: add3(BIG.p, orbitPos(1.15e8 + i * 6.5e7, i * 2.3 + .5)) });
function buildOrbits() { // 행성이 지나온 먼지 자취. 행성 바로 뒤가 가장 진하다
  const o = [], rings = [], S = 420, add = (c, a, q0, k) => { rings.push([o.length / 4, S + 1]); for (let i = 0; i <= S; i++) { const t = i / S; o.push(...add3(c, orbitPos(a, q0 - t * TAU)), k * (.10 + .90 * Math.pow(1 - t, 2.2))); } };
  add([0, 0, 0], ORBIT_HOME, 0, .55); for (const b of BODIES) add([0, 0, 0], b.a, b.q, .42); return { data: new Float32Array(o), rings };
}
// 은하들: 집에서 사방으로 뻗는 필라멘트를 로그 거리 위에서 걷는다(어느 배율에서도 같은 그물 구조)
function buildGalaxies() { // 원점 = 집(서브픽셀 중심)
  const r = RNG(515), P = [], S = [], C = [], NF = 22, L0 = Math.log(1.9e14), L1 = Math.log(1.0e17);
  const put = (p, s, w, col, tp, q = .3 + .7 * r()) => { P.push(...p, s); S.push(r() * TAU, q, tp, 0); C.push(...col, w); };
  const pal = () => r() < .42 ? [1, .78, .52] : r() < .6 ? [.62, .78, 1] : r() < .5 ? [1, .92, .80] : [.80, .72, 1];
  put(add3(GAL_C, [1.75e14, 0.98e14, -.4e14]), 3.0e13, 1, [.72, .84, 1], .7, .55); put(add3(GAL_C, [-2.3e14, -.80e14, .3e14]), 2.0e13, 1, [1, .84, .66], .15, .7); put(add3(GAL_C, [-3.9e14, 3.0e14, -1.8e14]), 9.5e13, 1, [.85, .90, 1], .95, .42); put(add3(GAL_C, [6.2e14, -2.6e14, -2.4e14]), 7.0e13, 1, [1, .86, .70], .9, .62); put(add3(GAL_C, [1.6e14, -4.4e14, 1e14]), 3.6e13, 1, [1, .80, .58], .05, .75);
  for (let f = 0; f < NF; f++) { let d = r.dir(); d = norm3([d[0], d[1] * 1.0, d[2] * .55]); const st = lerp(L0, L1, r() * .35), n = 330; let l = st, w = r.dir();
    for (let i = 0; i < n; i++) { l = lerp(st, L1, i / n); w = norm3(add3(w, mul3(r.dir(), .45))); d = norm3(add3(d, mul3(w, .035))); const R = Math.exp(l), node = r() < .035 ? 9 : 1; for (let k = 0; k < node; k++) { const p = add3(mul3(d, R), mul3([r.gauss(), r.gauss(), r.gauss()].map(q => clamp(q, -2.2, 2.2)), R * (node > 1 ? .045 : .05))); if (Math.abs(p[0]) > 3.0e16 || Math.abs(p[1]) > 9.6e16 || Math.abs(p[2]) > 3e16) continue; if (len3(sub3(p, GAL_C)) < 1.5e14) continue; put(p, Math.min(7e13, R * .055) * (.25 + 1.0 * Math.pow(r(), 2.2)), .10 + .8 * Math.pow(r(), 3), pal(), r() < .58 ? 1 : r() * .4); } } }
  for (let i = 0; i < 2600; i++) { const R = Math.exp(lerp(L0 + 1, L1, r())), p = mul3(r.dir(), R); if (Math.abs(p[0]) > 3e16 || Math.abs(p[1]) > 9.6e16 || Math.abs(p[2]) > 3e16) continue; put(p, Math.min(5e13, R * .045) * (.2 + .8 * r()), .06 + .3 * Math.pow(r(), 4), pal(), r() < .5 ? 1 : .2); }
  const n = P.length / 4, all = new Float32Array(n * 12); for (let i = 0; i < n; i++) { all.set(P.slice(i * 4, i * 4 + 4), i * 12); all.set(S.slice(i * 4, i * 4 + 4), i * 12 + 4); all.set(C.slice(i * 4, i * 4 + 4), i * 12 + 8); } return all;
}
