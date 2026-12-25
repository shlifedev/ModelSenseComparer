// CPU 테스트의 기대값을 에뮬레이터와 다른 방식으로 계산한다.
// 에뮬레이터는 정수 덧셈과 비교로 플래그를 구하지만, 여기서는
//   덧셈/뺄셈: 1비트 전가산기를 이어 붙여 비트별 자리올림을 직접 꺼내고
//   회전/시프트: '01010101' 같은 문자열을 자르고 붙이며
//   DAA: 십진수 덧셈과 뺄셈의 답에서 출발한다.
// src/ 아래의 코드는 하나도 가져다 쓰지 않는다.
const bits = (v, n) => Array.from({ length: n }, (_, i) => Math.floor(v / 2 ** i) % 2); // [비트0, 비트1, ...]
const value = (b) => b.reduce((s, x, i) => s + x * 2 ** i, 0);
const F = (z, n, h, c) => (z ? 128 : 0) + (n ? 64 : 0) + (h ? 32 : 0) + (c ? 16 : 0);

function adder(a, b, carry, n) { // 비트 배열끼리 더하고 각 자리의 자리올림도 돌려준다
  const sum = [], carries = [];
  for (let i = 0; i < n; i++) {
    const ones = [a[i], b[i], carry].filter(Boolean).length;
    sum.push(ones === 1 || ones === 3 ? 1 : 0);
    carry = ones >= 2 ? 1 : 0;
    carries.push(carry);
  }
  return { sum, carries };
}
const add8 = (a, b, k) => { const r = adder(bits(a, 8), bits(b, 8), k, 8), v = value(r.sum); return [v, F(!v, 0, r.carries[3], r.carries[7])]; };
const sub8 = (a, b, k) => { // a + ~b + (빌림이 없으면 1)
  const r = adder(bits(a, 8), bits(b, 8).map((x) => 1 - x), 1 - k, 8), v = value(r.sum);
  return [v, F(!v, 1, !r.carries[3], !r.carries[7])];
};
const logic = (f, h) => (a, b) => { const x = bits(a, 8), y = bits(b, 8), v = value(x.map((p, i) => f(p, y[i]))); return [v, F(!v, 0, h, 0)]; };

class Sum { // 테스트 ROM의 ACC와 같은 검사합: 왼쪽 회전 후 더하기
  constructor() { this.v = 0; }
  add(hi, lo) { const s = this.v.toString(2).padStart(16, '0'); this.v = (parseInt(s.slice(1) + s[0], 2) + hi * 256 + lo) % 65536; }
}
const sweep2 = (f) => { const s = new Sum(); for (let c = 0; c < 2; c++) for (let a = 0; a < 256; a++) for (let b = 0; b < 256; b++) s.add(...f(a, b, c)); return s.v; };
const sweep1 = (fs) => { const s = new Sum(); for (const f of fs) for (let c = 0; c < 2; c++) for (let a = 0; a < 256; a++) s.add(...f(a, c)); return s.v; };

// 문자열은 비트 7이 맨 앞
const S = (v) => v.toString(2).padStart(8, '0'), P = (s) => parseInt(s, 2);
const rot = (f, zero) => (a, c) => { const [s, out] = f(S(a), String(c)), v = P(s); return [v, F(zero ? 0 : !v, 0, 0, out === '1')]; };
const RLC = (s) => [s.slice(1) + s[0], s[0]], RRC = (s) => [s[7] + s.slice(0, 7), s[7]];
const RL = (s, c) => [s.slice(1) + c, s[0]], RR = (s, c) => [c + s.slice(0, 7), s[7]];
const SLA = (s) => [s.slice(1) + '0', s[0]], SRA = (s) => [s[0] + s.slice(0, 7), s[7]];
const SWAP = (s) => [s.slice(4) + s.slice(0, 4), '0'], SRL = (s) => ['0' + s.slice(0, 7), s[7]];

export function oracle() {
  const o = {};
  o.ADD = sweep2((a, b) => add8(a, b, 0));
  o.ADC = sweep2((a, b, c) => add8(a, b, c));
  o.SUB = sweep2((a, b) => sub8(a, b, 0));
  o.SBC = sweep2((a, b, c) => sub8(a, b, c));
  o.AND = sweep2(logic((p, q) => (p && q ? 1 : 0), 1));
  o.XOR = sweep2(logic((p, q) => (p !== q ? 1 : 0), 0));
  o.OR = sweep2(logic((p, q) => (p || q ? 1 : 0), 0));
  o.CP = sweep2((a, b) => [a, sub8(a, b, 0)[1]]);
  const flag = (f, bit) => Math.floor(f / bit) % 2;
  o.INCDEC = sweep1([
    (a, c) => { const [v, f] = add8(a, 1, 0); return [v, F(!v, 0, flag(f, 32), c)]; },
    (a, c) => { const [v, f] = sub8(a, 1, 0); return [v, F(!v, 1, flag(f, 32), c)]; },
  ]);
  o.SHIFT = sweep1([RLC, RRC, RL, RR, SLA, SRA, SWAP, SRL].map((f) => rot(f, false)).concat([RLC, RRC, RL, RR].map((f) => rot(f, true))));
  const af = (fs) => { const s = new Sum(); for (const f of fs) for (let a = 0; a < 256; a++) for (let n = 0; n < 16; n++) s.add(...f(a, n * 16)); return s.v; };
  const keep = (f, bit) => (flag(f, bit) ? bit : 0);
  const invert = (s) => s.replace(/./g, (x) => (x === '0' ? '1' : '0'));
  o.MISC = af([
    (a, f) => [P(invert(S(a))), keep(f, 128) + 64 + 32 + keep(f, 16)],
    (a, f) => [a, keep(f, 128) + 16],
    (a, f) => [a, keep(f, 128) + 16 - keep(f, 16)],
  ]);
  const put = (a, b, w) => { const y = bits(a, 8); y[b] = w; return value(y); };
  o.BITS = af([0, 1, 2, 3, 4, 5, 6, 7].flatMap((b) => [
    (a, f) => [a, (bits(a, 8)[b] ? 0 : 128) + 32 + keep(f, 16)],
    (a, f) => [put(a, b, 0), f],
    (a, f) => [put(a, b, 1), f],
  ]));
  const bcd = (n) => Math.floor(n / 10) * 16 + (n % 10);
  const dec = (f) => { const s = new Sum(); for (let x = 0; x < 100; x++) for (let y = 0; y < 100; y++) s.add(...f(x, y)); return s.v; };
  o.DAAADD = dec((x, y) => { const t = x + y, r = bcd(t % 100); return [r, F(!r, 0, 0, t >= 100)]; });
  o.DAASUB = dec((x, y) => { const t = x - y, r = bcd((t + 100) % 100); return [r, F(!r, 1, 0, t < 0)]; });
  // gbz80(7)의 DAA 설명 그대로: N=0이면 조건에 따라 $06, $60을 더하고, N=1이면 H, C만 보고 뺀다
  o.DAAALL = af([(a, f) => {
    const n = flag(f, 64), h = flag(f, 32), c = flag(f, 16);
    const low = h || (!n && a % 16 >= 10), high = c || (!n && a >= 154);
    const v = (a + (n ? -1 : 1) * ((low ? 6 : 0) + (high ? 96 : 0)) + 256) % 256;
    return [v, F(!v, n, 0, high)];
  }]);
  o.ADDHL = (() => {
    const s = new Sum(); let x = 0x1234, y = 0x5678;
    for (let i = 0; i < 4096; i++) {
      const r = adder(bits(x, 16), bits(y, 16), 0, 16), v = value(r.sum);
      s.add(0, F(1, 0, r.carries[11], r.carries[15])); s.add(Math.floor(v / 256), v % 256);
      x = (x + 0x3a7b) % 65536; y = (y + 0x9e35) % 65536;
    }
    return s.v;
  })();
  o.SPREL = (() => {
    const s = new Sum();
    for (let i = 0; i < 64; i++) for (let e = 0; e < 256; e++) {
      const sp = (i * 0x0437) % 65536, v = (sp + (e < 128 ? e : e - 256) + 65536) % 65536;
      const c = adder(bits(sp % 256, 8), bits(e, 8), 0, 8).carries, f = F(0, 0, c[3], c[7]);
      for (let k = 0; k < 2; k++) { s.add(0xff, f); s.add(Math.floor(v / 256), v % 256); }
    }
    return s.v;
  })();
  return o;
}
export const oracleInc = () => '; tests/oracle.mjs가 만든 파일. 고치지 마세요\n' + Object.entries(oracle()).map(([k, v]) => `DEF ORA_${k} EQU $${v.toString(16).toUpperCase().padStart(4, '0')}`).join('\n') + '\n';
