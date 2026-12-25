// 식 파서. 문자열 → AST. 우선순위는 RGBDS 문서와 같다.
//   **  >  단항(- + ~ !)  >  * / %  >  << >> >>>  >  & | ^  >  + -  >  비교  >  &&  >  ||
(function (root) {
  'use strict';
  const ASM = (root.GBASM = root.GBASM || {});
  const BIN = {
    '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 3, '>': 3, '<=': 3, '>=': 3,
    '+': 4, '-': 4, '&': 5, '|': 5, '^': 5, '<<': 6, '>>': 6, '>>>': 6, '*': 7, '/': 7, '%': 7, '**': 9,
  };
  const UNARY = 8;
  ASM.gfxChars = '0123';
  const TOKEN = new RegExp([
    '\\s+',
    '(\\$[0-9A-Fa-f_]+|0[xX][0-9A-Fa-f_]+)',        // 1 16진
    '(%[01][01_]*|0[bB][01_]+)',                     // 2 2진
    '(\\d[\\d_]*\\.\\d+)',                           // 3 고정소수점 Q16.16
    '(\\d[\\d_]*)',                                  // 4 10진
    '`([^\\s,]{1,8})',                                 // 5 2bpp 그래픽(문자는 OPT g로 바꾼다)
    '"((?:[^"\\\\]|\\\\.)*)"',                       // 6 문자열
    '((?:[A-Za-z_][\\w#@$]*)?\\.[A-Za-z_][\\w#@$]*|[A-Za-z_][\\w#@$]*)', // 7 식별자
    '(:[+-]+)',                                      // 8 익명 라벨 참조
    '(\\*\\*|>>>|<<|>>|<=|>=|==|!=|&&|\\|\\||[-+*/%&|^~!<>(),@\\[\\]])', // 9 연산자
  ].join('|'), 'y');

  const unescape = (s, fail) => s.replace(/\\(.)/g, (_, c) => {
    const m = { n: '\n', r: '\r', t: '\t', 0: '\0', '"': '"', '\\': '\\', '{': '{', '}': '}', ',': ',' }[c];
    if (m === undefined) fail(`모르는 이스케이프예요: \\${c}`);
    return m;
  });

  function lex(s, fail) {
    const out = [];
    TOKEN.lastIndex = 0;
    let at = 0;
    while (at < s.length) {
      TOKEN.lastIndex = at;
      const m = TOKEN.exec(s);
      if (!m) {
        // "% " 뒤에 숫자가 아닌 것이 오는 나머지 연산 등은 위에서 처리된다
        fail(`알 수 없는 문자예요: ${s.slice(at, at + 8)}`);
      }
      at = TOKEN.lastIndex;
      if (m[1]) out.push({ t: 'num', v: parseInt(m[1].replace(/^\$|^0[xX]|_/g, ''), 16) | 0 });
      else if (m[2]) {
        const prev = out[out.length - 1];
        if (m[2][0] === '%' && prev && (prev.t !== 'op' || prev.v === ')' || prev.v === '@')) { // a%10 은 나머지
          out.push({ t: 'op', v: '%' }); at -= m[2].length - 1;
        } else out.push({ t: 'num', v: parseInt(m[2].replace(/^%|^0[bB]|_/g, ''), 2) | 0 });
      } else if (m[3]) out.push({ t: 'num', v: Math.round(parseFloat(m[3].replace(/_/g, '')) * 65536) | 0 });
      else if (m[4]) out.push({ t: 'num', v: Number(m[4].replace(/_/g, '')) | 0 });
      else if (m[5]) {
        let lo = 0, hi = 0;
        for (const ch of m[5]) {
          const c = ASM.gfxChars.indexOf(ch);
          if (c < 0) fail(`그래픽 문자는 ${ASM.gfxChars}만 쓸 수 있어요: ${ch}`);
          lo = (lo << 1) | (c & 1); hi = (hi << 1) | (c >> 1);
        }
        out.push({ t: 'num', v: (hi << 8) | lo });
      } else if (m[6] !== undefined) out.push({ t: 'str', v: unescape(m[6], fail) });
      else if (m[7]) out.push({ t: 'id', v: m[7] });
      else if (m[8]) {
        const prev = out[out.length - 1];
        if (prev && prev.t !== 'op') fail('익명 라벨 참조의 위치가 잘못됐어요');
        out.push({ t: 'anon', v: m[8].length - 1, back: m[8][1] === '-' });
      } else if (m[9]) out.push({ t: 'op', v: m[9] });
    }
    return out;
  }

  // 토큰 → AST. ctx는 이름 해석에만 쓴다
  function parseTokens(toks, fail) {
    let i = 0;
    const peek = () => toks[i];
    const isOp = (v) => toks[i] && toks[i].t === 'op' && toks[i].v === v;
    const expect = (v) => { if (!isOp(v)) fail(`'${v}'가 필요해요`); i++; };
    function primary() {
      const k = toks[i++];
      if (!k) fail('식이 중간에 끝났어요');
      if (k.t === 'num') return { t: 'num', v: k.v };
      if (k.t === 'str') return { t: 'str', v: k.v };
      if (k.t === 'anon') return { t: 'anon', n: k.v, back: k.back };
      if (k.t === 'op') {
        if (k.v === '(') { const e = binary(1); expect(')'); return e; }
        if (k.v === '@') return { t: 'pc' };
        if (k.v === '-' || k.v === '+' || k.v === '~' || k.v === '!') return { t: 'un', op: k.v, a: binary(UNARY) };
        fail(`식에서 예상하지 못한 '${k.v}'`);
      }
      if (isOp('(')) {
        i++;
        const args = [];
        if (!isOp(')')) for (;;) { args.push(binary(1)); if (!isOp(',')) break; i++; }
        expect(')');
        return { t: 'call', f: k.v.toUpperCase(), args };
      }
      return { t: 'sym', name: k.v };
    }
    function binary(min) {
      let a = primary();
      for (;;) {
        const k = peek();
        if (!k || k.t !== 'op' || !BIN[k.v] || BIN[k.v] < min) return a;
        i++;
        const p = BIN[k.v];
        const b = binary(k.v === '**' ? p : p + 1);
        a = { t: 'bin', op: k.v, a, b };
      }
    }
    const e = binary(1);
    return { e, rest: toks.slice(i) };
  }

  function binop(op, a, b, fail) {
    switch (op) {
      case '+': return (a + b) | 0; case '-': return (a - b) | 0; case '*': return Math.imul(a, b);
      case '/': if (!b) fail('0으로 나눌 수 없어요'); return Math.floor(a / b) | 0;
      case '%': if (!b) fail('0으로 나눌 수 없어요'); return (a - b * Math.floor(a / b)) | 0;
      case '**': return Math.pow(a, b) | 0;
      case '<<': return b > 31 ? 0 : a << b; case '>>': return a >> Math.min(b, 31); case '>>>': return b > 31 ? 0 : (a >>> b) | 0;
      case '&': return a & b; case '|': return a | b; case '^': return a ^ b;
      case '==': return +(a === b); case '!=': return +(a !== b);
      case '<': return +(a < b); case '>': return +(a > b); case '<=': return +(a <= b); case '>=': return +(a >= b);
      case '&&': return +(!!a && !!b); case '||': return +(!!a || !!b);
    }
    return fail('모르는 연산자: ' + op);
  }
  Object.assign(ASM, { lex, parseTokens, binop });
})(globalThis);
