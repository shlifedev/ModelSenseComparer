// 비석, 종이, 먹방망이, 촛불. 값은 전부 박자 시간 t에서 계산하고, 쌓이는 것은 먹 자국(mask)뿐이다.
import { hash } from '../core/rng.js';
import { BY_ID } from '../core/roster.js';
import { PAPER } from '../art/props.js';
import { COL, clamp, drawChar, drawTex, flat, inCubic, mix, mix3, outBack, outCubic, outExpo, prop, relief, seg, shake, smooth, wipe } from './common.js';

export const STELE = { x: 0, y: -72, w: 276, h: 520 };
export const PY = -40; // 종이 중심 y
export const SPX = 300; // 비석 간격
const FLOOR = 196;
const FLAME = [-151, 122];
export const TRAY = { one: [-84, 312], ten: [84, 312] };
const MW = 288, MH = 470, GX = 8, GY = 13;

// 먹 자국 판. R 먹, G 낙관
export class InkMask {
  constructor() {
    this.c = document.createElement('canvas'); this.c.width = MW; this.c.height = MH;
    this.g = this.c.getContext('2d', { willReadFrequently: true });
    this.brush = [0, 1, 2, 3].map((k) => this.#brush(k));
    this.reset();
  }
  #brush(k) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 6, 64, 64, 62);
    gr.addColorStop(0, 'rgba(255,0,0,.62)'); gr.addColorStop(0.6, 'rgba(255,0,0,.5)'); gr.addColorStop(1, 'rgba(255,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 90; i++) { const a = hash(i + k * 97) * 6.28, r = 26 + hash(i * 2.3 + k) * 40; g.globalAlpha = hash(i * 5.1) * 0.5; g.beginPath(); g.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 1 + hash(i * 3.7) * 5, 0, 7); g.fill(); }
    return c;
  }
  reset() {
    this.g.globalCompositeOperation = 'source-over'; this.g.globalAlpha = 1; this.g.fillStyle = '#000'; this.g.fillRect(0, 0, MW, MH);
    this.grid = new Uint8Array(GX * GY); this.hit = 0; this.seals = 0; this.last = null; this.dirty = true;
  }
  // 종이 좌표(-w/2..w/2)에서 한 번 두드린다.
  dab(x, y, r = 46) {
    const s = MW / PAPER[0], px = (x + PAPER[0] / 2) * s, py = (y + PAPER[1] / 2) * s, R = r * s, g = this.g;
    g.save(); g.globalCompositeOperation = 'lighter'; g.translate(px, py); g.rotate(hash(x * 3 + y) * 6.28);
    g.drawImage(this.brush[(Math.abs(x * 7 + y * 3) | 0) & 3], -R, -R, R * 2, R * 2); g.restore();
    const cw = MW / GX, ch = MH / GY;
    for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
      const k = j * GX + i; if (this.grid[k]) continue;
      const dx = (i + 0.5) * cw - px, dy = (j + 0.5) * ch - py;
      if (dx * dx + dy * dy < R * R * 0.5) { this.grid[k] = 1; this.hit++; }
    }
    this.dirty = true;
  }
  get coverage() { return this.hit / (GX * GY); }
  seal(k) {
    const [x, y, r] = sealPos(k), s = MW / PAPER[0], g = this.g;
    g.save(); g.globalCompositeOperation = 'source-over'; g.translate((x + PAPER[0] / 2) * s, (y + PAPER[1] / 2) * s); g.rotate(r);
    const h = 11.5 * s; g.fillStyle = 'rgb(0,255,0)'; g.fillRect(-h, -h, h * 2, h * 2);
    g.fillStyle = 'rgb(0,0,255)'; g.font = `${h * 1.75}px "Song Myung"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('성', 0, h * 0.12);
    g.restore(); this.seals = Math.max(this.seals, k + 1); this.dirty = true;
  }
  tex(E) { const t = E.live('mask', this.c, this.dirty); this.dirty = false; return t.t; }
}
export const sealPos = (k) => [82 - k * 27, 150, (hash(k * 9.1) - 0.5) * 0.16];

const glowOf = (r) => (r >= 5 ? COL.gold : COL.blue);

// 등급 전조 1: 종이가 내려앉는 바람에 촛불이 어디로 눕는가.
// 3성은 비석 반대쪽으로 눕는다. 4성은 누웠다가 한 번 되돌아온다. 5성은 비석 쪽으로 빨려 든다.
export function flameLean(grade, t) {
  const u = t - 0.46; if (u < 0) return 0;
  const decay = Math.exp(-u * 4.2), push = Math.sin(Math.min(u * 9, Math.PI * 0.5)) * decay;
  if (grade >= 5) return 0.62 * push;
  if (grade === 4) return -0.62 * push + 0.5 * Math.exp(-Math.pow((u - 0.42) * 6.5, 2));
  return -0.62 * push + Math.sin(u * 18) * 0.06 * decay;
}

export function gradeHint(plan) {
  const max = Math.max(...plan.results.map((r) => r.rarity));
  if (plan.count === 1 || max === 5) return max;
  return plan.results.filter((r) => r.rarity === 4).length >= 2 ? 4 : 3;
}

function candle(E, S) {
  const [fx, fy] = FLAME;
  drawTex(E, prop(E, 'candle'), fx, fy + 62, 62, { tint: [0.62 + S.light * 0.35, 0.6 + S.light * 0.3, 0.6 + S.light * 0.25] });
  if (S.light > 0.06 && !S.out) E.quad('flame', [fx, fy - 14, 84, 128], { u_t: S.time, u_lean: S.lean, u_size: 0.55 + S.light * 0.45, u_col: S.lcol }, []);
  if (S.smoke > 0) for (let i = 0; i < 7; i++) { const u = S.smoke - i * 0.12; if (u > 0 && u < 2.4) E.p(0, fx + Math.sin(u * 3 + i) * 9 * u, fy + 16 - u * 74, 20 + u * 30, 26 + u * 36, 0, [0.55, 0.56, 0.62], 0.16 * (1 - u / 2.4)); }
}

function dust(E, S) {
  for (let i = 0; i < 26; i++) {
    const h = hash(i * 3.1), v = 5 + h * 9, x = ((hash(i * 7.7) * 460 + S.time * (3 + h * 6) * (i % 2 ? 1 : -1)) % 460 + 460) % 460 - 230, y = 210 - ((hash(i * 1.9) * 560 + S.time * v) % 560);
    const d = Math.hypot(x - FLAME[0], y - FLAME[1]);
    E.p(0, x, y, 3.2, 3.2, 0, S.lcol, (0.55 * S.light * (0.5 + 0.5 * Math.sin(S.time * 1.3 + i * 2))) / (1 + d * 0.006));
  }
}

const ease = (x) => smooth(clamp(x));

/**
 * @param R 실행 상태 { d: Director|null, mask, vis, time, idle }
 */
// 의식이 시작되면 비석 쪽으로 다가선다. 손 좌표도 같은 값으로 되돌려 쓴다.
export function viewOf(R) {
  const d = R.d; if (!d) return { y: 0, z: 1 };
  const e = d.beat.type === 'lay' ? smooth(clamp(d.t / 1.1)) : 1;
  return { y: -44 * e, z: 1 + 0.12 * e };
}

export function drawRitual(E, R) {
  const d = R.d, time = R.time, vis = R.vis;
  const beat = d ? d.beat : null, type = beat ? beat.type : 'idle', t = d ? d.t : 0;
  const plan = d?.plan, ten = plan && plan.count > 1, k = beat ? beat.slot : 0, res = plan ? plan.results[k] : null;
  const S = { time, light: 0.92 + Math.sin(time * 7.3) * 0.022 + Math.sin(time * 12.7) * 0.018, lean: Math.sin(time * 1.7) * 0.05 + Math.sin(time * 4.1) * 0.03, lcol: COL.candle, smoke: 0 };

  // 전조 1
  if (type === 'lay') { const l = flameLean(gradeHint(plan), t); S.lean += l; S.light *= 1 - Math.abs(l) * 0.12; }
  // 10회 중반 전조: 다섯 번째 비석부터 촛불 색이 남은 장의 최고 등급을 말한다.
  if (ten && k >= 4 && !['hush', 'palm', 'carve'].includes(type)) {
    const rest = plan.results.slice(k).reduce((m, r) => Math.max(m, r.rarity), 3), u = k === 4 && type === 'move' ? ease(t / 0.3) : 1;
    if (rest >= 4) S.lcol = mix3(COL.candle, rest === 5 ? [1.0, 0.30, 0.16] : [0.42, 0.66, 1.0], 0.72 * u);
  }

  let camX = k * SPX, sx = 0;
  if (type === 'move') camX = (k - 1 + outExpo(t / 0.3)) * SPX;
  if (type === 'hush') camX = (k - 1 + ease(t / 1.3)) * SPX;
  if (!ten) camX = 0;

  let crack = 0, aglow = 0, through = 0, quake = 0, gcol = res ? glowOf(res.fake && type !== 'break' && type !== 'peel' ? 4 : res.rarity) : COL.gold;
  const b = type === 'break' ? t : type === 'peel' && res.fake ? 99 : 0;
  if (type === 'break') {
    S.light *= 1 - seg(t, 0.8, 1.05) * 0.80 + seg(t, 3.5, 3.9) * 1.25; S.smoke = t > 1 && t < 3.5 ? t - 1 : 0; S.out = t > 0.95 && t < 3.5; if (S.out) S.lcol = [0.45, 0.58, 0.85];
    if (t > 3.5) S.lcol = [1.0, 0.36, 0.16];
    crack = seg(t, 2.9, 3.9); through = seg(t, 3.2, 4.2) * 0.32; quake = seg(t, 2.8, 3.1) * (1 - seg(t, 3.9, 4.5)) * 3.4;
    if (t < 3) gcol = COL.blue;
  }
  if (type === 'peel' && res.rarity === 5) { through = 0.32 + vis.peel * 0.5; crack = res.fake ? 1 : 0; aglow = 1; gcol = COL.gold; if (res.fake) S.lcol = [1.0, 0.36, 0.16]; }
  if (type === 'hush') { S.light *= 1 - seg(t, 0.5, 0.75) * 0.95; S.smoke = t > 0.6 ? t - 0.6 : 0; gcol = COL.gold; }
  if (type === 'palm') { S.light = 0.05 + vis.palm * 0.25; S.lcol = COL.gold; gcol = COL.gold; quake = vis.palm * 1.6; }
  if (type === 'carve') { aglow = seg(t, 0.1, 1.9); crack = seg(t, 1.2, 2.5) * 1.1; S.light = 0.3 + aglow * 0.7; S.lcol = COL.gold; gcol = COL.gold; quake = 1.5 + aglow * 4; }
  if (type === 'pop4') quake = (1 - seg(t, 0, 0.35)) * 6;
  if (type === 'seal') { const n = t < 0.15 ? 0 : (t - 0.15) % 0.17; quake = t > 0.15 && t < 0.15 + 0.17 * 5 ? Math.max(0, 1 - n * 12) * 2.2 : 0; }
  if (type === 'break' && t > 3.3) quake = Math.max(quake, (1 - seg(t, 3.42, 3.8)) * 8);

  const V = viewOf(R);
  E.setCam(camX, V.y, V.z, 0); shake(E, quake, time);
  E.full('cave', { u_light: [FLAME[0] * V.z, (FLAME[1] - V.y) * V.z, S.light], u_lcol: S.lcol, u_t: time % 1, u_dim: 1, u_floor: (FLOOR - V.y) * V.z });

  const light = [FLAME[0] + camX + S.lean * 18, FLAME[1], S.light];
  const lo = Math.floor((camX - E.vw / 2 - 150) / SPX), hi = Math.ceil((camX + E.vw / 2 + 150) / SPX);
  const pl = prop(E, 'plinth');
  const blankLast = ten && plan.results[plan.count - 1].rarity === 5;

  for (let i = lo; i <= hi; i++) {
    const inPlan = plan && i >= 0 && i < plan.count, X = i * SPX, cur = plan && i === k;
    const dimSide = !ten && i !== 0 ? 0.55 : 1;
    const isBlank = blankLast && i === plan.count - 1;
    // 이 비석에 새겨진 것
    let key = 'blank';
    if (!plan && i === 0) key = 'title';
    if (inPlan) { const r = plan.results[i]; const broke = r.fake && (i < k || (i === k && (b > 3 || ['peel', 'cut', 'hold'].includes(type)))); key = r.rarity === 5 && (!r.fake || broke) ? 'e:' + r.id : r.fake ? r.decoy : r.id; }
    const hushPaper = isBlank && (i > k || (type === 'hush' && t < 1.6)); // 마지막 빈 비석도 차례가 올 때까지는 종이가 덮여 있다
    if (inPlan && i > k) key = 'blank'; // 넓은 화면에서 다음 장의 요철이 미리 보이지 않게
    const rel = relief(E, key).t;
    drawTex(E, pl, X, FLOOR + 14, 330, { tint: [0.34, 0.33, 0.34].map((v, q) => v * (0.3 + S.light * S.lcol[q] * 1.1) * dimSide) });
    const box = [X, STELE.y, STELE.w, STELE.h];
    const paperOn = plan && inPlan && (!isBlank || hushPaper);
    let carve = key === 'title' ? 1 : paperOn ? 0 : 0.0;
    if (inPlan && isBlank && type === 'carve' && cur) carve = aglow;
    E.quad('stele', box, { u_light: light, u_lcol: S.lcol, u_carve: carve, u_crack: cur ? crack : 0, u_dim: dimSide, u_shadow: paperOn && (type !== 'lay' || t > 0.4) && !(type === 'peel') ? 0.6 : 0, u_seed: i * 1.7 + 3.3, u_aglow: cur ? aglow : 0, u_paper: [0, PY - STELE.y, PAPER[0], PAPER[1]], u_gcol: gcol }, [['u_rel', rel]]);

    if (!paperOn) continue;
    // 종이
    let px = X, py = PY, pw = ten ? SPX : PAPER[0], ph = PAPER[1], cling = 1, lift = 0, wave = 0, curl = 0, alpha = 1, scale = 1;
    if (type === 'lay') {
      const u = seg(t, 0, 0.5), e = outCubic(u); cling = ease(seg(t, 0.55, 1.15));
      wave = (1 - ease(seg(t, 0.2, 0.7))) * 0.9; lift = 1 - ease(seg(t, 0.25, 0.52));
      if (ten) px = X + (1 - e) * 900; else { px = mix(vis.fromX, 0, e); py = mix(vis.fromY, PY, e); scale = mix(0.42, 1, e); }
    }
    let fill = i < k ? 1 : 0, glow = 0, drip = 0, emerge = i < k ? 1 : 0;
    if (cur) {
      const r = plan.results[i];
      // 인물은 어느 정도 문지른 뒤에야 떠오른다. 등급이 새지 않게 모든 등급이 같다.
      emerge = type === 'lay' ? 0 : type === 'rub' ? seg(d.p, 0.2, 0.62) : type === 'dab' ? seg(d.p, 0.1, 0.5) : 1;
      if (type === 'rub') glow = r.rarity >= 4 ? seg(d.p, 0.42, 0.72) * (r.rarity === 5 && !r.fake ? 1 : 0.8) : 0;
      if (type === 'dab') glow = r.rarity >= 4 ? seg(d.p, 0.3, 0.6) * 0.9 : 0;
      if (['seal', 'peel', 'pop3', 'pop4', 'cut', 'hold'].includes(type)) { fill = type === 'seal' ? ease(t / 0.4) : type.startsWith('pop') ? ease(t / 0.14) : 1; glow = r.rarity >= 4 ? 1 : 0; }
      if (type === 'seal' && r.fake) glow = 0.8;
      if (type === 'break') { if (t < 3) { fill = 1; drip = seg(t, 1.35, 2.75); glow = 0.8 * (1 - seg(t, 0.3, 1.0)); } else { fill = ease((t - 3) / 0.5); glow = fill * 1.25; } }
      if (type === 'peel' && r.fake) glow = 1.25;
      if (type === 'peel') { curl = ease(vis.peel); }
    }
    if (isBlank && type === 'hush') { key = 'blank'; curl = ease(seg(t, 0.75, 1.55)); }
    if (type === 'hush' || type === 'palm' || type === 'carve') { const fade = type === 'hush' ? seg(t, 0.9, 2.6) : 1; if (i < k) { fill = 1; drip = fade; } }
    if (i < k && plan.results[i].rarity >= 4) glow = 0.35 * S.light;
    const useMask = cur || (type === 'lay' && i === 0);
    E.quad('paper', [px, py, pw * scale, ph * scale], {
      u_curl: curl, u_lift: lift, u_t: time, u_wave: wave, u_light: light, u_lcol: S.lcol, u_gcol: i < k ? glowOf(plan.results[i].rarity) : gcol, u_base: ten ? [0.93, 0.87, 0.75] : COL.hanji, u_ink: COL.ink,
      u_cling: cling, u_fill: fill, u_glow: glow, u_drip: drip, u_dim: 1, u_alpha: alpha, u_seed: i * 0.37 + 0.2, u_long: ten ? 1 : 0, u_through: cur ? through : 0, u_emerge: emerge,
    }, [['u_rel', relief(E, key).t], ['u_mask', useMask ? R.mask.tex(E) : zero(E)]]);
  }

  // 낙관이 내려찍힌다
  if (type === 'seal' || (type === 'break' && t > 3.3)) {
    const n = type === 'break' ? 5 : res.fake ? 4 : res.rarity;
    for (let i = 0; i < n; i++) {
      const at = type === 'break' ? 3.42 : 0.15 + i * 0.17, u = (t - at + 0.13) / 0.13; if (u < 0 || t > at + 0.02) continue;
      const [x, y, r] = sealPos(i), s = mix(3.2, 1, inCubic(clamp(u))); E.p(8, camX + x, PY + y, 25 * s, 25 * s, r, COL.cinn, clamp(u * 1.6), 0.3);
    }
    E.flush();
  }

  // 화면에 붙어 다니는 것
  E.pblend = 'add'; E.setCam(0, V.y, V.z, 0); shake(E, quake * 0.4, time);
  dust(E, S);
  if (type === 'break' && t > 3.3) for (let i = 0; i < 70; i++) { const u = t - 3.42 - hash(i) * 0.1; if (u < 0) continue; const a = hash(i * 2.1) * 6.28, v = 90 + hash(i * 5.3) * 320; E.p(6, Math.cos(a) * v * (1 - Math.exp(-u * 2.4)) * 0.8, PY + Math.sin(a) * v * (1 - Math.exp(-u * 2.4)) + u * u * 60, 9, 9, 0, COL.gold, clamp(1 - u / 1.5)); }
  if (type === 'rub' && res.rarity === 5 && !res.fake || type === 'seal' && res.rarity === 5 && !res.fake) { const g = type === 'rub' ? seg(d.p, 0.5, 0.9) : 1; for (let i = 0; i < 26; i++) { const u = (time * 0.35 + hash(i)) % 1; E.p(6, (hash(i * 3.3) - 0.5) * 230, PY + 190 - u * 380, 6, 6, 0, COL.gold, g * Math.sin(u * 3.14) * 0.8); } }
  E.flush('add'); E.pblend = 'over';

  // 마지막 빈 비석: 앞의 아홉 장에서 먹이 흘러 들어온다
  if (type === 'hush') for (let i = 0; i < 210; i++) {
    const u = seg(t, 1.0 + hash(i) * 1.1, 2.2 + hash(i * 1.7) * 1.0); if (u <= 0 || u >= 1) continue;
    const e = u * u * (3 - 2 * u), y0 = PY + (hash(i * 5.1) - 0.5) * 380, x = mix(-E.vw / 2 - 30, (hash(i * 2.9) - 0.5) * 120, e), y = mix(y0, PY + (hash(i * 7.3) - 0.5) * 160, e) + Math.sin(u * 6 + i) * 18 * (1 - u);
    E.p(3, x, y, 150 * (1 - u * 0.55), 7 + hash(i * 4.4) * 10, Math.atan2(PY - y0, E.vw * 0.6) * u + Math.sin(u * 5 + i) * 0.16, i % 7 ? [0.01, 0.01, 0.016] : [0.75, 0.52, 0.2], Math.sin(u * 3.14) * 0.95, hash(i));
  }
  if (type === 'palm') {
    E.flush(); const q = vis.palm, beatS = 1 + Math.pow(Math.max(0, Math.sin(time * (4.5 + q * 5))), 6) * 0.05;
    drawTex(E, prop(E, 'palm'), 0, PY + 8, 112 * beatS, { sil: 1, silc: mix3([0.55, 0.42, 0.22], [1, 0.82, 0.45], q), alpha: 0.32 + q * 0.6, blend: 'add' });
    for (let i = 0; i < 40; i++) { const on = i / 40 < q; const a = -1.571 + (i / 40) * 6.283; E.p(on ? 6 : 0, Math.cos(a) * 92, PY + 8 + Math.sin(a) * 92, on ? 11 : 5, on ? 11 : 5, 0, COL.gold, on ? 1 : 0.35); }
    if (R.down) for (let i = 0; i < 24; i++) { const u = (time * 1.1 + hash(i)) % 1, a = hash(i * 3.3) * 6.28, r = mix(190, 60, u); E.p(6, Math.cos(a) * r, PY + 8 + Math.sin(a) * r, 7, 7, 0, COL.gold, u * q); }
    E.flush('add');
  }
  if (type === 'carve') { for (let i = 0; i < 60; i++) { const u = (t * 0.9 + hash(i)) % 1; E.p(5, (hash(i * 3.1) - 0.5) * 260, PY + (hash(i * 1.3) - 0.5) * 300 + u * u * 260, 4 + hash(i) * 6, 4 + hash(i) * 6, u * 9, [0.34, 0.33, 0.31], (1 - u) * seg(t, 0.2, 0.6), hash(i)); } E.flush(); }

  candle(E, S); E.flush();

  if (!plan) drawTray(E, R, S);
  if (['rub', 'dab', 'move', 'pop3'].includes(type) && vis.pad > 0.01) drawPad(E, R, S);

  // 10회: 3성은 먹이 채워지는 순간 지나가고, 4성은 멈춘다
  if (type === 'pop3') { E.pblend = 'over'; for (let i = 0; i < 9; i++) { const u = t / 0.34, a = i * 0.7 + 0.2; E.p(3, Math.cos(a) * (70 + u * 130), PY + Math.sin(a) * (110 + u * 130), 90 * (1 - u * 0.4), 15, a, COL.ink, (1 - u) * 0.75, hash(i)); } E.flush(); }
  if (type === 'pop4') pop4(E, R, res, t);

  E.setCam(0, 0, 1, 0);
  // 전환: 다음 장면의 바탕색으로 덮는다
  const next = d && d.beats[d.i + 1];
  if (next?.type === 'cut' && !beat.gate) wipe(E, seg(t, beat.dur - 0.42, beat.dur - 0.04), openCol(res.id), 0, [0, PY]);
  if (type === 'peel') wipe(E, seg(vis.peel, 0.42, 1), res.rarity === 5 ? openCol(res.id) : pageCol(res.rarity), 1);
  if (type === 'move' && plan.results[k - 1].rarity === 5) flat(E, [0.02, 0.02, 0.03], 1 - seg(t, 0, 0.28));
}

export const openCol = (id) => ({ seori: [0.012, 0.012, 0.02], yeoul: [0.80, 0.90, 0.86], bari: [0.965, 0.945, 0.90] })[id];
export const pageCol = (r) => (r === 4 ? [0.115, 0.165, 0.32] : [0.93, 0.88, 0.77]);

let zc = null;
function zero(E) { if (!zc) { zc = document.createElement('canvas'); zc.width = zc.height = 4; zc.getContext('2d').fillRect(0, 0, 4, 4); } return E.tex('zero', () => zc).t; }

function drawTray(E, R, S) {
  const L = [0.42 + S.light * 0.46, 0.40 + S.light * 0.38, 0.38 + S.light * 0.28];
  for (const [id, x, y] of [['ten', ...TRAY.ten], ['one', ...TRAY.one]]) {
    const g = R.grab === id, bob = R.reduced ? 0 : Math.sin(R.time * 1.6 + (id === 'ten' ? 2 : 0)) * 2.4, px = g ? R.px : x, py = g ? R.py : y + bob;
    E.p(0, px, (g ? py + 60 : y + 50), 170, 44, 0, [0, 0, 0], g ? 0.35 : 0.75); E.flush();
    drawTex(E, prop(E, id === 'one' ? 'sheet' : 'roll'), px, py, id === 'one' ? 100 : 124, { rot: id === 'one' ? -0.1 + (g ? (R.px - x) * 0.0012 : 0) : -0.12, sx: g ? 1.12 : 1, sy: g ? 1.12 : 1, tint: L });
  }
}

function drawPad(E, R, S) {
  const v = R.vis, sq = R.press ? 1 - 0.08 * Math.max(0, Math.sin(R.time * 34)) : 1.06;
  const x = v.padX, y = v.padY - (R.press ? 0 : 14);
  E.p(0, v.padX + 8, v.padY + 16, 128, 92, 0, [0, 0, 0], 0.5 * v.pad); E.flush();
  drawTex(E, prop(E, 'pad'), x + 12, y - 10, 112, { sx: 2 - sq, sy: sq, alpha: v.pad, rot: clamp((R.vx ?? 0) * 0.0006, -0.25, 0.25), tint: [0.62 + S.light * 0.4, 0.6 + S.light * 0.34, 0.6 + S.light * 0.28] });
}

function pop4(E, R, r, t) {
  const inn = outBack(seg(t, 0.06, 0.34), 2.2), out = inCubic(seg(t, 1.62, 1.9)), a = seg(t, 0.02, 0.1) * (1 - out);
  flat(E, [0.035, 0.06, 0.15], 0.86 * a);
  E.pblend = 'over';
  for (let i = 0; i < 14; i++) { const an = i * 0.449 + 0.1, u = outExpo(seg(t, 0.06, 0.6)); E.p(3, Math.cos(an) * (120 + u * 80), PY + Math.sin(an) * (150 + u * 110), 190 * u, 24, an, [0.20, 0.47, 0.78], a * (0.9 - seg(t, 0.5, 1.8) * 0.45), hash(i)); }
  E.flush();
  const slow = t < 0.34 ? 0 : (t - 0.34) * 0.035;
  drawChar(E, r.id, 0, PY + 4, 350 * (0.55 + 0.45 * inn + slow) * (1 - out * 0.35), { t: R.time, alpha: clamp(a * 1.4), color: seg(t, 0.1, 0.42), flash: 1 - seg(t, 0.06, 0.24), sway: 1.4 });
  if (t < 0.2) flat(E, [0.75, 0.88, 1], (1 - t / 0.2) * (R.reduced ? 0.25 : 0.7), 0);
}

// 한 장 소환의 3성, 4성: 떼어 낸 종이가 그대로 화면이 된다
const PAGE = {
  ongi: { w: 330, from: [0, 90], ease: 'drop', wash: [0.55, 0.30, 0.17] }, beoksu: { w: 350, from: [0, 260], ease: 'rise', wash: [0.36, 0.42, 0.26] },
  sora: { w: 350, from: [150, -330], ease: 'dive', wash: [0.16, 0.44, 0.52] }, eoreum: { w: 384, from: [-240, -40], ease: 'swing', wash: [0.72, 0.24, 0.18] },
  hwatot: { w: 330, from: [220, 20], ease: 'walk', wash: [0.80, 0.42, 0.14] },
  mukhyeon: { w: 372, from: [0, 40], ease: 'fade', wash: [0.72, 0.76, 0.90] }, manbok: { w: 420, from: [0, -420], ease: 'pounce', wash: [0.90, 0.62, 0.22] },
  harang: { w: 400, from: [-300, 0], ease: 'dash', wash: [0.44, 0.70, 0.98] }, bidan: { w: 420, from: [0, -520], ease: 'hang', wash: [0.86, 0.50, 0.62] },
};
export function drawPage(E, r, t, time, opt = {}) {
  const c = PAGE[r.id], four = r.rarity === 4, y0 = -42;
  E.setCam(0, 0, 1, 0);
  if (four && t < 0.6) shake(E, 5 * (1 - seg(t, 0.3, 0.6)) * seg(t, 0.25, 0.3), time);
  const wash = outCubic(seg(t, four ? 0.25 : 0.05, four ? 1.05 : 0.6));
  E.full('page', { u_base: pageCol(r.rarity), u_washc: c.wash, u_edge: four ? [0.03, 0.045, 0.12] : [0.66, 0.56, 0.42], u_wash: wash, u_t: time, u_seed: (r.id.charCodeAt(1) % 10) / 10, u_c: [0, y0 - 10] });
  const D = four ? 0.34 : 0.05, L = four ? 0.55 : 0.42, u = seg(t, D, D + L);
  let e = outCubic(u), x = mix(c.from[0], 0, e), y = mix(c.from[1], 0, e), rot = 0, sx = 1, sy = 1, al = seg(t, D, D + 0.12);
  if (c.ease === 'swing') { rot = (1 - e) * -0.5; y -= Math.sin(u * 3.14) * 70; }
  if (c.ease === 'drop') { y = -120 * (1 - outBack(u, 1)); const q = Math.sin(seg(t, D + L * 0.7, D + L + 0.3) * 6.28) * 0.05 * (1 - seg(t, D + L, D + L + 0.3)); sx = 1 + q; sy = 1 - q; }
  if (c.ease === 'dive') rot = (1 - e) * 0.35;
  if (c.ease === 'pounce') { const q = Math.sin(seg(t, D + L, D + L + 0.45) * 3.14) * (1 - seg(t, D + L, D + L + 0.45)); sy = 1 - q * 0.12; sx = 1 + q * 0.09; }
  if (c.ease === 'dash') { sx = 1 + (1 - e) * 0.25; }
  if (c.ease === 'hang') { y = c.from[1] * (1 - outBack(u, 1.1)); }
  if (c.ease === 'fade') al = ease(seg(t, D, D + 1));
  const hold = Math.sin(time * 1.1) * 2.5;
  if (four) { // 4성: 하늘색 붓이 한 번 휘돈다
    for (let i = 0; i < 18; i++) { const s = hash(i * 3.7), v = seg(t, 0.3 + s * 0.25, 1.0 + s * 0.5), a = i * 0.35; if (v > 0 && v < 1) E.p(3, Math.cos(a) * (60 + outCubic(v) * 240), y0 + Math.sin(a) * (80 + outCubic(v) * 300), 130 * (1 - v * 0.4), 16, a, c.wash, (1 - v) * 0.9, s); }
    E.flush();
  }
  E.p(0, x * 0.6, 276, c.w * 0.9, 54, 0, four ? [0.01, 0.015, 0.05] : [0.25, 0.16, 0.1], 0.42 * al); E.flush();
  drawChar(E, r.id, x, y0 + y + hold + 8, c.w, { t: time, rot, sx, sy, alpha: al, color: seg(t, D + (four ? 0.3 : 0.12), D + (four ? 1.2 : 0.75)), flash: four ? 0.8 * (1 - seg(t, D, D + 0.3)) : 0 });
  for (let i = 0; i < (four ? 34 : 14); i++) { // 떠도는 먹 알갱이
    const s = hash(i * 1.9), u2 = (time * (0.05 + s * 0.05) + s) % 1; E.p(four ? 0 : 5, (hash(i * 4.3) - 0.5) * 420 + Math.sin(time * 0.6 + i) * 14, 420 - u2 * 860, 3 + s * 5, 3 + s * 5, time * s * 2, four ? c.wash : [0.3, 0.24, 0.2], Math.sin(u2 * 3.14) * (four ? 0.7 : 0.35), s);
  }
  E.flush(four ? 'add' : 'over');
  if (t < 0.4 && !opt.still) wipe(E, 1 - seg(t, 0, 0.35), pageCol(r.rarity), 2);
}
export const nameOf = (id) => BY_ID[id];
