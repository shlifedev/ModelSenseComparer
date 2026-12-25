import { bake } from '../art/kit.js';
import { CHARS } from '../art/index.js';
import { PROPS, reliefCanvas, textCanvas } from '../art/props.js';

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = (t) => t * t * (3 - 2 * t);
export const outCubic = (t) => 1 - Math.pow(1 - t, 3);
export const outExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
export const inCubic = (t) => t * t * t;
export const outBack = (t, s = 1.7) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
export const mix = (a, b, t) => a + (b - a) * t;
export const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

export const COL = { gold: [1.0, 0.72, 0.26], blue: [0.22, 0.66, 1.0], persim: [0.90, 0.42, 0.15], ink: [0.07, 0.06, 0.085], hanji: [0.95, 0.90, 0.79], candle: [1.0, 0.62, 0.30], cinn: [0.78, 0.22, 0.15] };

export const prop = (E, k) => E.tex('prop:' + k, PROPS[k]);
export const relief = (E, k) => E.tex('rel:' + k, () => reliefCanvas(k));
export const text = (E, s, px, opt) => E.tex(`txt:${s}:${px}:${opt?.vertical ? 1 : 0}:${opt?.color ?? ''}:${opt?.space ?? 0}`, () => textCanvas(s, px, opt));
const bakeScale = (id) => (CHARS[id].size[0] > 800 ? 1.15 : 1.25);
export const layerTex = (E, id, i) => E.tex(`char:${id}:${i}`, () => bake(CHARS[id], CHARS[id].layers[i], bakeScale(id)));

// 연출 중 끊기지 않도록 미리 굽는 목록
export function charJobs(E, ids) {
  const jobs = [];
  for (const id of ids) CHARS[id].layers.forEach((_, i) => jobs.push(() => layerTex(E, id, i)));
  return jobs;
}

/** 캐릭터 그리기. w는 화면에서의 폭, (x, y)는 그림 중심. */
export function drawChar(E, id, x, y, w, o = {}) {
  const ch = CHARS[id], [cw, chh] = ch.size, h = (w * chh) / cw, [ox, oy] = ch.origin ?? [0, 0];
  const piv = o.pivot ?? [0.5, 0.5];
  ch.layers.forEach((l, i) => {
    if (o.only && !o.only.includes(l.id)) return;
    const s = l.sway ?? { root: [cw / 2, chh], ax: 0, ay: 0, f: 0 }, k = o.sway ?? 1;
    E.quad('spr', [x, y, w * (o.sx ?? 1), h * (o.sy ?? 1)], {
      u_rot: [o.rot ?? 0, o.skew ?? 0, piv[0], piv[1]],
      u_root: [s.root[0] + ox, s.root[1] + oy, cw, chh], u_sway: [s.ax * k, s.ay * k, s.f, 0],
      u_t: o.t ?? 0, u_alpha: o.alpha ?? 1, u_color: o.color ?? 1, u_sil: o.sil ?? 0, u_silc: o.silc ?? [0, 0, 0],
      u_flash: o.flash ?? 0, u_flashc: o.flashc ?? [1, 1, 1], u_cut: o.cut ?? 1, u_tint: o.tint ?? [1, 1, 1],
    }, [['u_tex', layerTex(E, id, i).t]], o.blend);
  });
}
export function drawTex(E, t, x, y, w, o = {}) {
  const h = (w * t.h) / t.w;
  E.quad('spr', [x, y, w * (o.sx ?? 1), h * (o.sy ?? 1)], {
    u_rot: [o.rot ?? 0, 0, 0.5, 0.5], u_root: [0, 0, 1, 1], u_sway: [0, 0, 0, 0], u_t: 0, u_alpha: o.alpha ?? 1, u_color: 1,
    u_sil: o.sil ?? 0, u_silc: o.silc ?? [0, 0, 0], u_flash: o.flash ?? 0, u_flashc: o.flashc ?? [1, 1, 1], u_cut: o.cut ?? 1, u_tint: o.tint ?? [1, 1, 1],
  }, [['u_tex', t.t]], o.blend);
}
export function shake(E, amt, t) {
  if (!amt || E.calm) return;
  E.setCam(E.cam.x + Math.sin(t * 71) * amt + Math.sin(t * 43) * amt * 0.6, E.cam.y + Math.cos(t * 61) * amt, E.cam.z, E.cam.r + Math.sin(t * 53) * amt * 0.0012);
}
export const wipe = (E, p, col, mode = 0, c = [0, 0]) => { if (p > 0) E.full('wipe', { u_p: clamp(p), u_col: col, u_mode: mode, u_c: c }); };
export const flat = (E, col, a, vig = 0, blend) => { if (a > 0.002) E.full('flat', { u_col: [...col, a], u_vig: vig }, [], blend); };
