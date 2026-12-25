/* 아이콘. 한 칸을 48단위로 보고, 천 위에 덧댄 조각(아플리케)처럼 그린다. */
const INK = '#1b2430';
const PAL = {
  steel: ['#f3f6f5', '#c3d0d6'], iron: ['#c9d2d6', '#8d9ba4'], wood: ['#c58b52', '#8a5a2e'], darkwood: ['#8f6040', '#5e3b25'], hide: ['#d9a066', '#a56f3c'], cloth: ['#f4efe2', '#cfc7b2'],
};
const ELEM = { fireD: '#e4543a', coldD: '#5db4e6', ltnD: '#f2c230', poiD: '#6cb44e', rF: '#e4543a', rC: '#5db4e6', rL: '#f2c230', rP: '#6cb44e' };
const TINTS = ['#c7435a', '#3f7fb5', '#4d9a7a', '#8b62ad', '#d6853a', '#4a5f86'];

function accentOf(it) {
  if (it.set) return SETS[it.set].thread;
  for (const k in it.aff) if (ELEM[k]) return ELEM[k];
  return TINTS[it.seed % TINTS.length];
}
/* p: 덧댄 조각, s: 겉에 박은 홈질 */
const P = (d, f, w = 2.4) => `<path d="${d}" fill="${f}" stroke="${INK}" stroke-width="${w}"/>`;
const L = (d, c, w = 1.4, dash = '3 2.4') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
const C = (x, y, r, f, w = 2.4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${INK}" stroke-width="${w}"/>`;
const R = (x, y, w, h, rx, f, sw = 2.4) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" stroke="${INK}" stroke-width="${sw}"/>`;
const wrap = (x, y, w, h, n, c) => Array.from({ length: n }, (_, i) => `<path d="M${x} ${y + (i + 0.9) * h / n}L${x + w} ${y + (i + 0.3) * h / n}" stroke="${c}" stroke-width="1.6"/>`).join('');
const tassel = (x, y, l, c) => P(`M${x - 3.5} ${y + 3}L${x + 3.5} ${y + 3}L${x + 5.5} ${y + l}L${x - 5.5} ${y + l}Z`, c, 2) + L(`M${x - 1.5} ${y + 6}L${x - 2.4} ${y + l - 2}M${x + 1.5} ${y + 6}L${x + 2.4} ${y + l - 2}`, INK, 1, '') + C(x, y + 1, 3.4, c, 2);

const DRAW = {
  sword(a, v, S1, S2) {
    const curved = v % 2 === 0;
    const blade = curved ? 'M33 7C37 40 35 70 31 95L17 95C21 66 23 36 33 7Z' : 'M24 6L32 18L32 95L16 95L16 18Z';
    return P(blade, S1) + (curved ? P('M33 7C30 34 28 66 24.5 95L31 95C35 70 37 40 33 7Z', S2, 0) + P(blade, 'none') : P('M24 6L32 18L32 95L24 95Z', S2, 0) + P(blade, 'none') + L('M24 24L24 86', INK, 1.4, '')) +
      R(19, 100, 10, 27, 2, PAL.darkwood[0]) + wrap(19, 101, 10, 25, 5, a) + R(6, 93, 36, 8.5, 4, a) + C(24, 131, 6.5, a);
  },
  dagger(a, v, S1, S2) {
    return P('M24 5C33 18 34 36 31 53L17 53C14 36 15 18 24 5Z', S1) + P('M24 5C33 18 34 36 31 53L24 53Z', S2, 0) + P('M24 5C33 18 34 36 31 53L17 53C14 36 15 18 24 5Z', 'none') +
      R(10, 52, 28, 7, 3.5, a) + R(18.5, 59, 11, 18, 3, PAL.darkwood[0]) + wrap(18.5, 60, 11, 16, 3, a) + (v % 2 ? tassel(24, 76, 15, a) : C(24, 82, 6.5, a));
  },
  axe(a, v, S1, S2) {
    return R(56, 6, 11, 84, 4, PAL.wood[0]) + wrap(56, 66, 11, 20, 4, a) + P('M70 16L54 18C42 18 30 13 22 7C9 21 8 44 20 59C30 50 42 45 54 45L70 47Z', S1) + P('M22 7C9 21 8 44 20 59L25 54.5C16 42 17 23 27 11Z', S2, 1.6) + R(52, 14, 19, 35, 3, S2) + L('M33 24C31 30 31 35 33 40', INK, 1.4, '') + (v % 2 ? P('M71 22L84 27L84 37L71 42Z', S1) : '');
  },
  mace(a, v, S1, S2) {
    if (v === 2) return P('M15 14C15 6 33 6 33 14L30 92L18 92Z', PAL.iron[0]) + [22, 38, 54, 70].map((y) => C(24, y, 3, S1, 1.8)).join('') + R(18.5, 92, 11, 34, 3, PAL.darkwood[0]) + wrap(18.5, 94, 11, 30, 5, a) + C(24, 131, 6, a);
    let sp = ''; for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4, c = Math.cos(t), s = Math.sin(t); sp += P(`M${24 + c * 22} ${28 + s * 22}L${24 + c * 13 - s * 5.5} ${28 + s * 13 + c * 5.5}L${24 + c * 13 + s * 5.5} ${28 + s * 13 - c * 5.5}Z`, S1, 2); }
    return R(19, 40, 10, 86, 3, PAL.wood[0]) + wrap(19, 98, 10, 26, 5, a) + sp + C(24, 28, 14.5, S2) + `<path d="M16 24a10 10 0 0 1 9-6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>` + R(16, 44, 16, 7, 2, a) + C(24, 131, 6, a);
  },
  greatsword(a, v, S1, S2) {
    const b = v % 2 ? 'M48 6L68 34L64 128L32 128L28 34Z' : 'M30 20L52 6C70 16 70 40 66 128L30 128Z';
    return P(b, S1, 2.8) + P(v % 2 ? 'M48 6L68 34L64 128L48 128Z' : 'M52 6C70 16 70 40 66 128L54 128C58 60 60 30 52 6Z', S2, 0) + P(b, 'none', 2.8) + L('M48 34L48 116', INK, 1.6, '') + (v % 2 ? '' : C(44, 30, 5, 'rgba(27,36,48,.75)', 2)) +
      R(41, 138, 14, 38, 3, PAL.darkwood[0]) + wrap(41, 140, 14, 34, 6, a) + P('M8 134C18 124 34 126 48 126C62 126 78 124 88 134L84 143C74 137 62 139 48 139C34 139 22 137 12 143Z', a, 2.8) + C(48, 181, 8, a, 2.8);
  },
  greataxe(a, v, S1, S2) {
    const one = (m) => { const X = (x) => m ? 96 - x : x; return P(`M${X(46)} 24C${X(36)} 24 ${X(24)} 16 ${X(16)} 8C${X(0)} 28 ${X(0)} 62 ${X(16)} 82C${X(24)} 74 ${X(36)} 66 ${X(46)} 66Z`, S1, 2.8) + P(`M${X(16)} 8C${X(0)} 28 ${X(0)} 62 ${X(16)} 82L${X(21)} 76C${X(9)} 58 ${X(9)} 32 ${X(21)} 14Z`, S2, 1.8); };
    return R(42, 6, 12, 180, 4, PAL.wood[0], 2.8) + wrap(42, 132, 12, 40, 6, a) + one(false) + (v === 1 ? one(true) : P('M54 30L74 38L74 52L54 60Z', S2, 2.8)) + R(38, 20, 20, 50, 4, a, 2.8) + L('M43 26L43 64M53 26L53 64', '#fff', 1.5);
  },
  spear(a, v, S1, S2) {
    return R(20.5, 50, 7, 136, 3, PAL.wood[0]) + L('M24 70L24 180', PAL.wood[1], 1.6) + P('M24 4L35 32L24 52L13 32Z', S1) + P('M24 4L35 32L24 52Z', S2, 0) + P('M24 4L35 32L24 52L13 32Z', 'none') + (v === 1 ? `<ellipse cx="24" cy="31" rx="2.6" ry="8" fill="${INK}"/>` : '') +
      P('M15 58L33 58L37 84L30 79L24 88L18 79L11 84Z', a) + L('M19 63L17 78M24 63L24 82M29 63L31 78', INK, 1.1, '') + R(15, 50, 18, 9, 3, PAL.iron[0]);
  },
  staff(a, v) {
    const shaft = P('M20 58C22 90 17 130 20 186L29 186C27 130 31 90 28 58Z', PAL.darkwood[0]) + L('M24 66C25 100 23 140 24.5 180', PAL.wood[0], 1.6);
    const head = v === 1 ? [0, 60, 120].map((d) => `<rect x="7" y="25.5" width="34" height="5" rx="2" fill="${PAL.wood[0]}" stroke="${INK}" stroke-width="2" transform="rotate(${d} 24 28)"/>`).join('') + C(24, 28, 9, a)
      : P('M20 62C6 56 2 34 10 18C13 12 18 8 24 7C15 16 12 34 21 44L28 44C36 34 34 18 26 10C40 12 48 34 38 52C35 57 31 60 28 62Z', PAL.darkwood[0]) + C(24, 27, 9.5, a);
    return shaft + head + `<path d="M19 25a6 6 0 0 1 5-4" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>` + R(15, 60, 18, 7, 3, a) + tassel(36, 66, 20, a);
  },
  bow(a, v) {
    const d = v === 0 ? 'M76 8C84 20 60 20 50 26C26 40 18 60 34 72C18 84 26 104 50 118C60 124 84 124 76 136' : 'M72 8C20 34 20 110 72 136';
    return `<path d="M75 9L75 135" stroke="${INK}" stroke-width="3.4"/><path d="M75 9L75 135" stroke="#fff" stroke-width="1.4"/>` +
      `<path d="M12 72L84 72" stroke="${INK}" stroke-width="6.5"/><path d="M12 72L84 72" stroke="${PAL.wood[0]}" stroke-width="2.6"/>` + P('M3 72L18 64L18 80Z', PAL.steel[0]) + P('M76 72L90 64L92 72L90 80Z', a) +
      `<path d="${d}" fill="none" stroke="${INK}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${PAL.wood[0]}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${PAL.darkwood[1]}" stroke-width="1.6" stroke-dasharray="4 3"/>` + R(v === 0 ? 24 : 26, 60, 14, 24, 4, a);
  },
  shears(a, v, S1, S2) {
    const blade = (m) => { const X = (x) => m ? 96 - x : x; return P(`M${X(30)} 6C${X(22)} 28 ${X(30)} 56 ${X(44)} 80L${X(56)} 74C${X(48)} 50 ${X(40)} 26 ${X(30)} 6Z`, m ? S2 : S1, 2.8); };
    const loop = (m) => { const X = (x) => m ? 96 - x : x; return `<path d="M${X(50)} 78C${X(60)} 88 ${X(62)} 94 ${X(66)} 98" stroke="${INK}" stroke-width="13" fill="none"/><path d="M${X(50)} 78C${X(60)} 88 ${X(62)} 94 ${X(66)} 100" stroke="${a}" stroke-width="8" fill="none"/><ellipse cx="${X(72)}" cy="117" rx="15" ry="20" fill="none" stroke="${INK}" stroke-width="13" transform="rotate(${m ? 12 : -12} ${X(72)} 117)"/><ellipse cx="${X(72)}" cy="117" rx="15" ry="20" fill="none" stroke="${a}" stroke-width="8" transform="rotate(${m ? 12 : -12} ${X(72)} 117)"/>`; };
    return loop(true) + blade(true) + loop(false) + blade(false) + C(48, 78, 5.5, PAL.steel[0]) + L('M45 78L51 78', INK, 1.6, '');
  },
  shield(a, v, S1, S2) {
    const d = v === 1 ? 'M48 8C78 8 88 40 88 72C88 104 78 136 48 136C18 136 8 104 8 72C8 40 18 8 48 8Z' : v === 2 ? 'M12 10L84 10L84 134L12 134Z' : 'M48 6L88 18C90 70 78 112 48 138C18 112 6 70 8 18Z';
    const mid = v === 1 ? 'M48 20C70 20 77 46 77 72C77 98 70 124 48 124C26 124 19 98 19 72C19 46 26 20 48 20Z' : v === 2 ? 'M22 21L74 21L74 123L22 123Z' : 'M48 18L77 27C78 68 70 100 48 122C26 100 18 68 19 27Z';
    return P(d, a, 2.8) + L(mid, '#fff', 1.8, '5 3.4') + (v === 1 ? [0, 1, 2, 3].map((i) => L(`M${26 + i * 3} ${36 + i * 24}L${70 - i * 3} ${36 + i * 24}`, INK, 1.2, '')).join('') : L('M48 20L48 122', INK, 1.4, '')) + C(48, 68, 15, S1, 2.8) + `<path d="M48 53A15 15 0 0 1 48 83A7.5 7.5 0 0 1 48 68A7.5 7.5 0 0 0 48 53Z" fill="${S2}" stroke="${INK}" stroke-width="1.8"/>`;
  },
  fan(a, v) {
    const pt = (t, r) => [48 + Math.cos(t) * r * 0.76, 76 + Math.sin(t) * r], N = 7; let s = '', fold = '';
    const t0 = Math.PI * 1.08, t1 = Math.PI * 1.92;
    for (let i = 0; i < N; i++) { const p0 = pt(lerp(t0, t1, i / N), 62), p1 = pt(lerp(t0, t1, (i + 1) / N), 62), q0 = pt(lerp(t0, t1, i / N), 24), q1 = pt(lerp(t0, t1, (i + 1) / N), 24); s += P(`M${q0}L${p0}L${p1}L${q1}Z`, i % 2 ? a : PAL.cloth[0], 1.6); }
    for (let i = 0; i <= N; i++) { const p = pt(lerp(t0, t1, i / N), 26); fold += `<path d="M48 76L${p}" stroke="${INK}" stroke-width="4.6"/><path d="M48 76L${p}" stroke="${PAL.wood[0]}" stroke-width="2"/>`; }
    const A = pt(t0, 62), B = pt(t1, 62), Q = pt(t1, 24), Z = pt(t0, 24);
    return s + `<path d="M${Z}L${A}M${B}L${Q}" stroke="${INK}" stroke-width="3"/>` + fold + C(48, 76, 5, a) + (v % 2 ? tassel(48, 78, 13, a) : '');
  },
  helm(a, v, S1, S2) {
    if (v === 2) return P('M12 62C10 26 28 12 48 12C68 12 86 26 84 62L84 84L66 88L64 62L32 62L30 88L12 84Z', PAL.hide[0]) + L('M20 60C20 34 32 21 48 21C64 21 76 34 76 60', INK, 1.5) + L('M48 13L48 60', INK, 1.4) + R(10, 54, 76, 10, 4, a) + C(48, 12, 5, a);
    return P('M10 60L30 58L28 88L14 80Z', a) + P('M86 60L66 58L68 88L82 80Z', a) + P('M14 58C14 30 28 18 48 18C68 18 82 30 82 58Z', S1) + P('M48 18C68 18 82 30 82 58L62 58C62 40 58 26 48 18Z', S2, 0) + P('M14 58C14 30 28 18 48 18C68 18 82 30 82 58Z', 'none') + (v === 1 ? [[30, 40], [48, 34], [66, 40], [38, 50], [58, 50]].map((c) => C(...c, 2.4, a, 1.4)).join('') : L('M48 20L48 56', INK, 1.6, '')) +
      P('M6 58C30 50 66 50 90 58L88 67C66 60 30 60 8 67Z', a) + P('M44 18L46 5L50 5L52 18Z', PAL.iron[0], 2) + P('M50 6C62 0 70 8 78 4C74 14 62 16 51 12Z', a, 2);
  },
  shoulder(a, v, S1) {
    const f = v === 2 ? S1 : PAL.cloth[0];
    const side = (m) => { const X = (x) => m ? 96 - x : x; return P(`M${X(46)} 26C${X(28)} 18 ${X(8)} 32 ${X(5)} 66L${X(14)} 82L${X(30)} 80L${X(36)} 60C${X(38)} 48 ${X(42)} 42 ${X(46)} 40Z`, f) + P(`M${X(5)} 66L${X(14)} 82L${X(30)} 80L${X(34)} 66C${X(24)} 70 ${X(14)} 70 ${X(5)} 66Z`, a) + L(`M${X(40)} 32C${X(26)} 28 ${X(15)} 40 ${X(12)} 60M${X(41)} 39C${X(30)} 37 ${X(22)} 46 ${X(19)} 62`, INK, 1.4); };
    return side(false) + side(true) + R(40, 24, 16, 18, 4, a) + C(48, 33, 3, PAL.cloth[0], 1.8);
  },
  chest(a, v, S1) {
    const body = v === 1 ? S1 : PAL.cloth[0];
    return P('M30 14L10 26L3 74L20 78L22 56L20 134L76 134L74 56L76 78L93 74L86 26L66 14L48 24Z', body, 2.8) + P('M3 62L21 66L20 78L3 74Z', a) + P('M93 62L75 66L76 78L93 74Z', a) +
      (v === 1 ? [0, 1, 2, 3].flatMap((r) => [32, 48, 64].map((x) => C(x, 66 + r * 17, 3, a, 1.6))).join('') : L('M30 60L66 60M29 78L67 78M28 96L68 96M27 114L69 114', '#8c8570', 1.5)) +
      P('M30 14L48 24L66 14L70 20L46 58L40 52L52 34L36 26L27 20Z', a) + P('M40 54L50 50L62 92L54 96Z', a, 2) + P('M40 54L46 50L42 84L34 82Z', a, 2);
  },
  gloves(a, v) {
    const f = v === 2 ? PAL.hide[0] : PAL.cloth[0];
    return P('M30 58L28 30C28 24 36 24 37 30L38 14C38 8 47 8 47 14L48 12C49 6 57 7 57 13L58 17C59 11 67 12 67 19L67 44L72 36C76 30 84 35 81 42L70 64L66 66L30 66Z', f) + L('M38 30L39 44M47.5 16L48 42M57.5 18L57 43', INK, 1.7, '') + L('M36 52L62 52', a, 2) +
      P('M26 62L71 62L75 88L22 88Z', a) + L('M28 69L70 69M26 81L72 81', '#fff', 1.6);
  },
  belt(a, v) {
    return P('M2 16C30 22 66 22 94 16L94 32C66 38 30 38 2 32Z', v === 1 ? PAL.cloth[0] : PAL.hide[0]) + L('M4 20C30 26 66 26 92 20M4 28C30 34 66 34 92 28', INK, 1.3) + P('M54 30L66 30L72 45L60 46Z', a, 2) + R(36, 13, 24, 26, 5, a) + R(42, 19, 12, 14, 2, PAL.cloth[0], 2) + `<path d="M48 26L60 26" stroke="${INK}" stroke-width="3"/>`;
  },
  pants(a, v) {
    const f = v === 1 ? '#a9bccb' : PAL.cloth[0];
    return P('M22 10L74 10L84 84L58 88L48 42L38 88L12 84Z', f) + (v === 1 ? '' : L('M22 34L40 34M56 34L74 34M19 52L40 52M56 52L77 52M17 68L38 68M58 68L80 68', '#8c8570', 1.4)) + P('M20 8L76 8L77 20L19 20Z', a) + P('M12 74L41 76L38 89L11 86Z', a) + P('M84 74L55 76L58 89L85 86Z', a) + P('M44 20L52 20L56 38L48 34L42 38Z', a, 2);
  },
  boots(a, v) {
    const f = v === 0 ? PAL.hide[0] : v === 1 ? '#5a6b7f' : PAL.darkwood[0];
    const b = (dx, dy) => `<g transform="translate(${dx} ${dy})">` + P('M34 6L60 6L58 48C70 52 84 56 84 68L84 74L30 74Z', f) + P('M30 70L86 70L86 78L30 78Z', PAL.cloth[1]) + P('M32 4L62 4L61 18L33 18Z', a) + L('M36 24L56 24M36 34L56 34M38 60C52 58 64 62 78 66', '#fff', 1.5) + '</g>';
    return b(-22, 2) + b(4, 12);
  },
  ring(a, v) {
    const g = v === 2 ? '#7fc8a4' : v === 1 ? '#dfe6e6' : '#e6b84a';
    return `<ellipse cx="24" cy="29" rx="13" ry="12.5" fill="none" stroke="${INK}" stroke-width="10"/><ellipse cx="24" cy="29" rx="13" ry="12.5" fill="none" stroke="${g}" stroke-width="5.4"/>` + (v === 1 ? `<ellipse cx="24" cy="29" rx="13" ry="12.5" fill="none" stroke="${INK}" stroke-width="1.3"/>` : '') + P('M24 3L33 10L24 19L15 10Z', a) + `<path d="M19 10L24 6" stroke="#fff" stroke-width="1.8"/>`;
  },
  amulet(a, v) {
    return `<path d="M9 5C9 22 17 25 24 26C31 25 39 22 39 5" fill="none" stroke="${INK}" stroke-width="5"/><path d="M9 5C9 22 17 25 24 26C31 25 39 22 39 5" fill="none" stroke="#f0dfa8" stroke-width="2" stroke-dasharray="3 1.6"/>` + (v === 2 ? P('M14 26L34 26L38 41L10 41Z', a) + P('M17 21L31 21L33 27L15 27Z', a, 2) : v === 1 ? C(24, 27, 7.5, a) + tassel(24, 33, 11, a) : C(24, 31, 10, a) + C(24, 31, 4, '#f0dfa8', 1.8));
  },
};
function gemShape(key, cx, cy, r, sw = 2.4) {
  const g = GEMS[key], s = g.shape, k = (pts) => 'M' + pts.map(([x, y]) => `${(cx + x * r).toFixed(1)} ${(cy + y * r).toFixed(1)}`).join('L') + 'Z';
  const shapes = {
    drop: `M${cx} ${cy - r * 1.15}C${cx + r * 0.5} ${cy - r * 0.4} ${cx + r} ${cy} ${cx + r * 0.95} ${cy + r * 0.35}A${r * 0.95} ${r * 0.9} 0 0 1 ${cx - r * 0.95} ${cy + r * 0.35}C${cx - r} ${cy} ${cx - r * 0.5} ${cy - r * 0.4} ${cx} ${cy - r * 1.15}Z`,
    square: k([[-0.85, -0.85], [0.85, -0.85], [0.85, 0.85], [-0.85, 0.85]]), tri: k([[0, -1.1], [1.08, 0.85], [-1.08, 0.85]]),
    hex: k([[0, -1.05], [0.92, -0.52], [0.92, 0.52], [0, 1.05], [-0.92, 0.52], [-0.92, -0.52]]), diamond: k([[0, -1.2], [0.85, 0], [0, 1.2], [-0.85, 0]]),
    round: `M${cx - r} ${cy}A${r} ${r} 0 1 1 ${cx + r} ${cy}A${r} ${r} 0 1 1 ${cx - r} ${cy}Z`,
  };
  return P(shapes[s], g.color, sw);
}
DRAW.gem = function (a, v, S1, S2, it) {
  const g = GEMS[it.gem], r = 13 + it.grade * 1.6;
  return gemShape(it.gem, 24, 25, r) + `<path d="M${24 - r * 0.45} ${25 - r * 0.2}L${24 - r * 0.1} ${25 - r * 0.5}" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>` +
    [[-3.6, -1], [3.6, -1], [-3.6, 6], [3.6, 6]].map(([x, y]) => `<circle cx="${24 + x}" cy="${25 + y}" r="1.9" fill="${g.dark}"/>`).join('') + (it.grade === 2 ? L(`M20.4 24L27.6 31M27.6 24L20.4 31`, '#fff', 1.5, '') : '');
};

/* 등급마다 다른 박음질. 색을 못 봐도 테두리 무늬와 매듭 수로 구별된다. */
const stitchCache = {};
function stitchPath(kind, w, h) {
  const key = kind + w + 'x' + h; if (stitchCache[key]) return stitchCache[key];
  const step = { cotton: 9, ramie: 9, silk: 6.4, brocade: 7.6, suit: 9.6 }[kind], inset = { cotton: 4.4, ramie: 4.2, silk: 3.6, brocade: 4.8, suit: 5 }[kind];
  let d = '';
  const sides = [[inset, inset, 1, 0, w - inset * 2], [w - inset, inset, 0, 1, h - inset * 2], [w - inset, h - inset, -1, 0, w - inset * 2], [inset, h - inset, 0, -1, h - inset * 2]];
  const f = (n) => n.toFixed(1);
  for (const [x, y, ux, uy, len] of sides) {
    const n = Math.max(3, Math.round(len / step)), st = len / n, nx = -uy, ny = ux;
    const at = (t, o) => `${f(x + ux * t + nx * o)} ${f(y + uy * t + ny * o)}`;
    for (let i = 0; i < n; i++) {
      const t = i * st;
      if (kind === 'cotton') d += `M${at(t + st * 0.22, 0)}L${at(t + st * 0.78, 0)}`;
      else if (kind === 'ramie') d += `M${at(t + st * 0.08, -1.2)}L${at(t + st * 0.8, -1.2)}M${at(t + st * 0.42, 1.9)}L${at(t + st * 1.0, 1.9)}`;
      else if (kind === 'silk') d += `M${at(t + st * 0.2, -3)}L${at(t + st * 0.95, 2.6)}`;
      else if (kind === 'brocade') d += `M${at(t + st * 0.05, 0)}Q${at(t + st * 0.5, -3.6)} ${at(t + st * 1.05, 0)}Q${at(t + st * 0.5, 3.6)} ${at(t + st * 0.05, 0)}Z`;
      else d += `M${at(t + st * 0.18, -2.7)}L${at(t + st * 0.82, 2.7)}M${at(t + st * 0.82, -2.7)}L${at(t + st * 0.18, 2.7)}`;
    }
  }
  return (stitchCache[key] = d);
}
const FABRIC = { cotton: ['#c4beab', '#5d574a'], ramie: ['#7fadc6', '#ffffff'], silk: ['#dfa336', '#5a3400'], brocade: ['#9c2340', '#ffd9a0'], suit: ['#256a57', '#ffffff'] };

function pips(rank, x, y, c, edge) {
  if (rank === 5) return `<g fill="none" stroke="${edge}" stroke-width="4.6"><circle cx="${x}" cy="${y}" r="3.1"/><circle cx="${x}" cy="${y + 5.6}" r="3.1"/></g><g fill="none" stroke="${c}" stroke-width="2"><circle cx="${x}" cy="${y}" r="3.1"/><circle cx="${x}" cy="${y + 5.6}" r="3.1"/></g>`;
  return Array.from({ length: rank }, (_, i) => `<circle cx="${x}" cy="${y + i * 6.3}" r="2.6" fill="${c}" stroke="${edge}" stroke-width="1.3"/>`).join('');
}
/* 물건 한 장: 천 + 박음질 + 덧댄 그림 + 매듭 + 단춧구멍 */
function itemSVG(S, id, r = 0, opt = {}) {
  const it = ITEMS[id], w = it.w * 48, h = it.h * 48, W_ = r % 2 ? h : w, H_ = r % 2 ? w : h;
  const [bg, th] = FABRIC[it.rarity], a = accentOf(it), m = 1.6;
  const j = (n) => ((it.seed >> n) % 5 - 2) * 0.35;
  const cloth = `M${m + 2} ${m + j(1)}L${W_ - m - 2} ${m + j(3)}Q${W_ - m} ${m} ${W_ - m + j(5) * 0.6} ${m + 3}L${W_ - m + j(7) * 0.6} ${H_ - m - 3}Q${W_ - m} ${H_ - m} ${W_ - m - 3} ${H_ - m + j(9) * 0.6}L${m + 3} ${H_ - m + j(11) * 0.6}Q${m} ${H_ - m} ${m + j(13) * 0.6} ${H_ - m - 3}L${m + j(15) * 0.6} ${m + 3}Q${m} ${m} ${m + 2} ${m + j(1)}Z`;
  const steel = it.rarity === 'brocade' ? ['#fff6dc', '#e2c98e'] : it.rarity === 'cotton' ? ['#dfe3e0', '#a9b3b6'] : PAL.steel;
  const art = DRAW[it.base](a, it.variant, steel[0], steel[1], it);
  const tiny = it.w * it.h === 1, pad = tiny ? 0.84 : 0.9, sx = tiny ? 3.4 : it.w === 1 ? 2 : 0;
  const inner = r % 2 ? `translate(${W_ / 2} ${H_ / 2}) rotate(90) scale(${pad}) translate(${-w / 2} ${-h / 2})` : `translate(${W_ / 2 + sx} ${H_ / 2 + (tiny ? 1 : 0)}) scale(${pad}) translate(${-w / 2} ${-h / 2})`;
  const socks = (S.sock[id] || []).map((g, i, arr) => {
    const x = W_ - 13, y = H_ - 13 - (arr.length - 1 - i) * 15.5;
    return g ? `<circle cx="${x}" cy="${y}" r="7.4" fill="#fff" stroke="${INK}" stroke-width="1.6"/>` + gemShape(ITEMS[g].gem, x, y, 4.9, 1.4) : `<circle cx="${x}" cy="${y}" r="7" fill="${INK}"/><circle cx="${x}" cy="${y}" r="5.2" fill="#0c131c" stroke="#fff" stroke-width="1.7" stroke-dasharray="2.7 1.4"/>`;
  }).join('');
  return `<svg class="art" viewBox="0 0 ${W_} ${H_}" aria-hidden="true"><path d="${cloth}" transform="translate(0 2.2)" fill="#0f1a26" opacity=".38"/><path d="${cloth}" fill="${bg}"/><path d="${cloth}" fill="url(#wv-${it.rarity})"/>` +
    `<path class="st" d="${stitchPath(it.rarity, W_, H_)}" fill="none" stroke="${th}" stroke-width="${it.rarity === 'brocade' ? 1.5 : 1.9}" stroke-linecap="round"/>` +
    `<g transform="${inner}" stroke-linejoin="round">${art}</g>${pips(RARITY[it.rarity].rank, 10.4, 11, '#fff', INK)}${opt.noSock ? '' : socks}</svg>`;
}
/* 천 무늬. 등급마다 짜임이 다르다. */
function svgDefs() {
  const pat = (id, s, body) => `<pattern id="wv-${id}" width="${s}" height="${s}" patternUnits="userSpaceOnUse">${body}</pattern>`;
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>` +
    pat('cotton', 4, '<path d="M0 1H4M0 3H4" stroke="#fff" stroke-opacity=".22" stroke-width=".9"/><path d="M1 0V4M3 0V4" stroke="#4c4637" stroke-opacity=".16" stroke-width=".8"/>') +
    pat('ramie', 6, '<path d="M0 1.5H6M0 4.5H6M1.5 0V6M4.5 0V6" stroke="#fff" stroke-opacity=".3" stroke-width=".7"/>') +
    pat('silk', 8, '<path d="M-2 2L2 -2M0 8L8 0M6 10L10 6" stroke="#fff3c8" stroke-opacity=".4" stroke-width="1.6"/>') +
    pat('brocade', 24, '<g fill="none" stroke="#ff9a8a" stroke-opacity=".3" stroke-width="1.3"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3"/><path d="M0 0L5 5M24 0L19 5M0 24L5 19M24 24L19 19"/></g>') +
    pat('suit', 12, '<path d="M0 6L6 0L12 6L6 12Z" fill="none" stroke="#a9ecd2" stroke-opacity=".26" stroke-width="1.2"/>') +
    `</defs></svg>`;
}
