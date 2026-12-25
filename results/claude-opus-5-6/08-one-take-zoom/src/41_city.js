// 도시: 지면 셰이더의 도로 격자(100m)와 같은 칸에 건물을 세운다.
const riverZ = x => 400 + 160 * Math.sin(x / 1100) + 90 * Math.sin(x / 470) + 2600 * (1 - Math.cos(x / 9000));
const CITY_R = 6200;
function hash2(a, b) { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; }
function pcg(v) { v = v >>> 0; const s = (Math.imul(v, 747796405) + 2891336453) >>> 0; const w = Math.imul(((s >>> ((s >>> 28) + 4)) ^ s), 277803737) >>> 0; return ((w >>> 22) ^ w) >>> 0; }
const h1i = (a, b) => pcg((a + pcg((b + pcg(7)) >>> 0)) >>> 0) / 4294967295; // 셰이더의 h1(ivec2)와 같은 값
function buildCity(landAt) {
  const out = [], add = (x, z, w, d, h, seed, type, y = GROUND_Y) => out.push(x, z, w, d, h, seed, type, y);
  // 우리 집이 있는 아파트: 11칸 x 20층
  add(0, OUT_Z - 6.5, 48.4, 13, 54, .137, 9); add(-14, OUT_Z - 6.5, 7, 6, 4.2, .3, 5, GROUND_Y + 54); add(9, OUT_Z - 7, 5, 5, 3, .5, 5, GROUND_Y + 54); add(-14, OUT_Z - 6.5, .5, .5, .5, .2, 6, GROUND_Y + 58.4);
  const N = Math.ceil(CITY_R / 100);
  for (let j = -N; j <= N; j++) for (let i = -N; i <= N; i++) {
    const cx = i * 100, cz = j * 100 - 20, rad = Math.hypot(cx, cz); if (rad > CITY_R) continue; const r = RNG(hash2(i, j)); r(); r();
    if (r() < sstep(CITY_R * .62, CITY_R, rad) * .85) continue;
    if (Math.abs(cz - riverZ(cx)) < 215 + 112) continue; // 강과 강변 공원. 카메라가 지나가는 하늘길이기도 하다 if (h1i(i - 1, j - 1) < .12 && !(i === 0 && j === 0)) continue; if (landAt && !landAt(cx, cz)) continue;
    if (i === 0 && j === 0) { add(-36.5, -32, 15, 26, 13, r(), 3); add(35, -34, 16, 30, 17, r(), 1); add(4, -50, 30, 12, 9, r(), 3); continue; }
    const cbd = Math.exp(-(((cx + 950) / 620) ** 2 + ((cz + 1500) / 560) ** 2)) + .8 * Math.exp(-(((cx - 1700) / 520) ** 2 + ((cz - 1500) / 480) ** 2)) + .55 * Math.exp(-(((cx + 2600) / 600) ** 2 + ((cz - 2100) / 700) ** 2));
    const apt = !cbd || (hash2(i >> 2, j >> 2) % 100) / 100 < .42 && cbd < .25, front = cz > 0 && cz < 1100;
    const cap = h => { let m = 300; if (cz > 0) m = Math.min(m, 16 + cz * .20); return Math.min(h, m); };
    const crown = (x, z, w, d, h, tall) => { add(x + (r() - .5) * w * .4, z + (r() - .5) * d * .3, Math.min(w * .35, 8), Math.min(d * .35, 7), 2.6 + r() * 2.5, r(), 5, GROUND_Y + h); if (tall) { add(x, z, .7, .7, h * .10, r(), 5, GROUND_Y + h); add(x, z, 1.3, 1.3, 1.3, r(), 6, GROUND_Y + h * 1.10); } };
    if (cbd > .30 && r() < .35 + cbd) { // 고층 업무지구
      const n = r() < .45 ? 1 : 2; for (let k = 0; k < n; k++) { const w = 24 + r() * 18, d = 24 + r() * 16, h = cap(45 + cbd * 190 * Math.pow(r(), .8) + r() * 25), x = cx + (n === 1 ? (r() - .5) * 20 : (k ? 21 : -21)), z = cz + (r() - .5) * 26, s = r(), t = r() < .6 ? 2 : 1; add(x, z, w, d, h * .78, s, t); add(x, z, w * .74, d * .74, h * .22, s, t, GROUND_Y + h * .78); crown(x, z, w * .7, d * .7, h, h > 90); }
    } else if (apt) { // 아파트 단지
      const h0 = 32 + r() * 44, n = r() < .5 ? 2 : 3, s = r(); for (let k = 0; k < n; k++) { const z = cz + (n === 2 ? (k ? 23 : -23) : (k - 1) * 30), h = cap(h0 + (r() - .5) * 10), w = 44 + Math.floor(r() * 7) * 4.4; add(cx + (r() - .5) * 8, z, w, 12.5, Math.round(h / 2.7) * 2.7, s + r() * .01, 0); crown(cx, z, w * .5, 10, Math.round(h / 2.7) * 2.7, h > 64 && r() < .4); }
    } else { // 저층 주거/상가
      const nx = r() < .5 ? 3 : 4, nz = 3; for (let a = 0; a < nx; a++) for (let c = 0; c < nz; c++) { if (r() < .08) continue; const cw = 84 / nx, cd = 84 / nz, w = cw * (.68 + r() * .24), d = cd * (.66 + r() * .26), h = cap(6 + r() * r() * 26), x = cx - 42 + (a + .5) * cw, z = cz - 42 + (c + .5) * cd; add(x, z, w, d, h, r(), r() < .55 ? 3 : 1); if (r() < .3) add(x + (r() - .5) * w * .4, z, 2.5, 2.5, 2 + r(), r(), 5, GROUND_Y + h); }
    }
  }
  // 1km 구역별로 묶어 화면 밖 구역은 건너뛴다. x z w d | h seed type baseY
  const M = new Map(), CH = 1000; for (let i = 0; i < out.length; i += 8) { const k = Math.floor(out[i] / CH) + ',' + Math.floor(out[i + 1] / CH); (M.get(k) || M.set(k, []).get(k)).push(i); }
  const data = new Float32Array(out.length), chunks = []; let o = 0; for (const L of M.values()) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], first = o / 8; for (const i of L) { for (let k = 0; k < 8; k++) data[o + k] = out[i + k]; o += 8; const x = out[i], z = out[i + 1], w = out[i + 2] / 2, d = out[i + 3] / 2, h = out[i + 4], y = out[i + 7]; [x - w, y, z - d].forEach((v, k) => { lo[k] = Math.min(lo[k], v); }); [x + w, y + h, z + d].forEach((v, k) => { hi[k] = Math.max(hi[k], v); }); } chunks.push({ first, n: L.length, c: [0, 1, 2].map(k => (lo[k] + hi[k]) / 2), r: Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 }); }
  return { data, chunks };
}
const inView = (cam, c, r) => { const e = sub3(c, cam.pos), z = -dot3(e, cam.back); if (z < -r) return false; const x = Math.abs(dot3(e, cam.right)), y = Math.abs(dot3(e, cam.up)); return x - z * cam.tx <= r * Math.hypot(1, cam.tx) && y - z * cam.ty <= r * Math.hypot(1, cam.ty); };
const CUBE = (() => { const v = [], f = (n, a, b, c, d) => [a, b, c, a, c, d].forEach(p => v.push(...p, ...n)); f([0, 0, 1], [-.5, 0, .5], [.5, 0, .5], [.5, 1, .5], [-.5, 1, .5]); f([1, 0, 0], [.5, 0, .5], [.5, 0, -.5], [.5, 1, -.5], [.5, 1, .5]); f([0, 1, 0], [-.5, 1, .5], [.5, 1, .5], [.5, 1, -.5], [-.5, 1, -.5]); return new Float32Array(v); })();
