'use strict';
/* 공용 도구: 시드 난수, 조사, 숫자 표기, DOM */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sum = (a) => a.reduce((x, y) => x + y, 0);

function rngFrom(seed) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.int = (a, b) => a + Math.floor(next() * (b - a + 1));
  next.pick = (arr) => arr[Math.floor(next() * arr.length)];
  next.shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  next.weighted = (pairs) => {
    let r = next() * sum(pairs.map((p) => p[1]));
    for (const [v, w] of pairs) { r -= w; if (r <= 0) return v; }
    return pairs[pairs.length - 1][0];
  };
  return next;
}
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/* 조사: josa('투구','을/를') → '투구를'. 따옴표나 괄호로 끝나면 안쪽 글자를 본다. */
function hasFinal(word) {
  const w = String(word).replace(/[\s’”'"》〉)\]]+$/g, '');
  const ch = w[w.length - 1];
  if (!ch) return [false, false];
  const c = ch.charCodeAt(0);
  if (c >= 0xAC00 && c <= 0xD7A3) { const f = (c - 0xAC00) % 28; return [f > 0, f === 8]; }
  if (ch === '%') return [false, false];
  if (/[0-9]/.test(ch)) return ['013678'.includes(ch), '178'.includes(ch)];
  return [false, false];
}
function josa(word, pair) {
  const [a, b] = pair.split('/');
  const [fin, isL] = hasFinal(word);
  if (a === '으로') return word + (fin && !isL ? '으로' : '로');
  return word + (fin ? a : b);
}

const fmt = (n) => Math.round(n).toLocaleString('ko-KR');
const MINUS = '−';
const signed = (n, unit = '') => (n > 0 ? '+' : n < 0 ? MINUS : '±') + fmt(Math.abs(n)) + unit;
const pctText = (r) => { const p = Math.round(r * 100); return signed(p, '%'); };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
/* 넘친 내용에 끌려 커지는 innerWidth 대신 배치 기준 폭을 쓴다(휴대폰에서 중요) */
const VW = () => document.documentElement.clientWidth, VH = () => document.documentElement.clientHeight;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
