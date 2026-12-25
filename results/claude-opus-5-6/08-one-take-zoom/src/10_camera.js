// 카메라: 시간 -> 로그 거리(λ = log10 D) -> 위치/자세. 전부 배정밀도로 계산하고,
// 셰이더에는 "그 레이어 원점 기준 상대 좌표"만 float32로 넘긴다.
const LAMBDA0 = -1.93;
const ZOOM_KEYS = [
  [0, LAMBDA0], [5, -1.02], [9.5, -0.36], [14.5, 0.10], [20.5, 0.51], [25, 0.98], [31, 1.92],
  [37, 2.70], [43, 3.45], [50.5, 5.10], [54.5, 6.45], [58.5, 7.55], [65, 9.80], [72, 12.45], [77.5, 14.35],
  [83.5, 16.65], [90, LAMBDA0 + LOOP_DEC]
];
const zoomAt = pchip(ZOOM_KEYS, true);
// 위치 상태(각도, 도). 양 끝이 0이라 21자릿수 밖의 모니터 평면과 정면으로 맞물린다.
const pitchAt = pchip([[-9, 0], [-0.7, 0], [-0.1, 9], [0.12, 11], [0.55, 6], [1.0, 5], [1.6, 9], [2.2, 19], [2.8, 31], [3.4, 43], [4.2, 54], [5.0, 53], [5.8, 45], [6.6, 41], [7.4, 40], [8.4, 34], [10, 33], [12.5, 30], [14.2, 22], [15.6, 6], [16.5, 0], [30, 0]]);
const yawAt = pchip([[-9, 0], [0.6, 0], [1.4, 5], [2.2, 14], [3.0, 22], [5.0, 22], [7.0, 10], [9.0, -14], [11, -8], [13, 12], [15, 6], [16.5, 0], [30, 0]]);
const rollAt = pchip([[-9, 0], [5.0, 0], [7.2, -7], [9.4, 6], [12, -9], [14, -13], [15.6, -4], [16.5, 0], [30, 0]]);

const HL = { x: 162, y: 83 };                       // 하이라이트 아트 픽셀(게임 좌표)
const HL_FB = { x: VIEW_X + HL.x * ART_S + 2, y: VIEW_Y + HL.y * ART_S + 2 }; // 그 한가운데 물리 픽셀
const SUB = 1 / 3;                                  // 파란 서브픽셀은 픽셀 중심에서 +1/3
const fbToWorld = (x, y) => [(x - HL_FB.x - 0.5 - SUB) * PX, -(y - HL_FB.y - 0.5) * PX, 0];

const SUN_DIR = norm3([0.30, -0.36, -0.88]);
const ORBIT_HOME = 7e8;
const GAL_R = 1e14, GAL_HOME = 5.2e13;
const GAL_N = norm3([0.34, 0.80, 0.50]);
const GAL_U = norm3(cross3([0, 0, 1], GAL_N));
const GAL_V = cross3(GAL_N, GAL_U);
const PLANET_C = [0, GROUND_Y - R_PLANET, 0];
const SUN_P = mul3(SUN_DIR, ORBIT_HOME);
const GAL_C = add3(mul3(GAL_U, -GAL_HOME * Math.cos(0.5)), mul3(GAL_V, -GAL_HOME * Math.sin(0.5))); // 집에서 본 은하 중심

// 시선 목표를 큰 물체의 중심으로 옮기는 이동. 거리와 비슷한 크기일 때만 천천히 일어난다.
const EYE_C = fbToWorld(VIEW_X + (HL.x + 1.5) * ART_S, VIEW_Y + (HL.y + 1.9) * ART_S);
const MON_C = fbToWorld(FB_W / 2, FB_H / 2);
const SHIFTS = [
  { v: EYE_C, a: -2.95, b: -2.02 },
  { v: sub3(MON_C, EYE_C), a: -1.75, b: -0.25 },
  { v: [0.0, 0.03, 0], a: 0.0, b: 0.6 },
  { v: [0, -16, 0], a: 1.3, b: 2.5 },
  { v: PLANET_C, a: 6.6, b: 7.9 },
  { v: SUN_P, a: 8.2, b: 9.6 },
  { v: GAL_C, a: 13.0, b: 14.45 }
];
const FOV_T = Math.tan(20 * Math.PI / 180);

function cameraAt(u, aspect) {
  const lam = zoomAt(mod(u, DUR));
  return cameraFromLambda(lam, aspect);
}
function cameraFromLambda(lam, aspect) {
  const D = Math.pow(10, lam);
  let T = [0, 0, 0];
  for (const s of SHIFTS) { const w = sstep(s.a, s.b, lam); if (w > 0) T = add3(T, mul3(s.v, w)); }
  { const s = SHIFTS[0], w = sstep(s.a, s.b, lam - LOOP_DEC); if (w > 0) T = add3(T, mul3(s.v, w * LOOP_R)); }
  const p = pitchAt(lam) * Math.PI / 180, y = yawAt(lam) * Math.PI / 180, r = rollAt(lam) * Math.PI / 180;
  const back = [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)];
  const right0 = [Math.cos(y), 0, -Math.sin(y)];
  const up0 = cross3(back, right0);
  const cr = Math.cos(r), sr = Math.sin(r);
  const right = add3(mul3(right0, cr), mul3(up0, sr));
  const up = add3(mul3(up0, cr), mul3(right0, -sr));
  // 세로 화면에서도 가로 구도가 잘리지 않게 시야를 넓힌다
  const ty = FOV_T * Math.max(1, 1.25 / aspect);
  return { lam, D, T, pos: add3(T, mul3(back, D)), right, up, back, tx: ty * aspect, ty };
}
const scaleCam = (c, s) => ({ ...c, D: c.D * s, T: mul3(c.T, s), pos: mul3(c.pos, s) });

// 원점이 origin인 레이어용 view-projection(배정밀도로 만든 뒤 float32로 변환)
function viewProj(cam, origin, near, far) {
  const e = sub3(cam.pos, origin), { right: x, up: y, back: z } = cam;
  const V = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot3(x, e), -dot3(y, e), -dot3(z, e), 1];
  const a = 1 / cam.tx, b = 1 / cam.ty, c = -(far + near) / (far - near), d = -2 * far * near / (far - near);
  const M = new Array(16);
  for (let i = 0; i < 4; i++) {
    const vx = V[i * 4], vy = V[i * 4 + 1], vz = V[i * 4 + 2], vw = V[i * 4 + 3];
    M[i * 4] = a * vx; M[i * 4 + 1] = b * vy; M[i * 4 + 2] = c * vz + d * vw; M[i * 4 + 3] = -vz;
  }
  return M;
}
const PLACES = [
  [-9, '눈동자'], [-1.25, '게임 화면'], [-0.42, '모니터'], [-0.1, '책상'], [0.25, '방'], [0.52, '비 오는 창문'], [1.35, '아파트'],
  [2.05, '도시'], [3.5, '구름 위'], [5.5, '행성'], [8.1, '항성계'], [10.1, '이웃 별들'], [13.0, '은하'], [14.6, '은하단'], [15.5, '우주 거대구조'], [16.75, '빛나는 서브픽셀'], [18.2, '눈동자']
];
const placeAt = lam => { let n = ''; for (const p of PLACES) if (lam >= p[0]) n = p[1]; return n; };
