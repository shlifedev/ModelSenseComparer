'use strict';

// A small, bounded expression interpreter. Input never goes to the browser's JS engine.
const CampCode = (() => {
  const commands = {
    fire: {
      title: '모닥불 크기',
      max: 5,
      sample: 'fire(3)',
      help: '0이면 불이 꺼져요. 1부터 5까지 숫자가 클수록 활활 타올라요.',
    },
    moon: { title: '달 모양', values: ['초승달', '반달', '보름달', '없음'], sample: 'moon("보름달")' },
    stars: { title: '별 개수', max: 200, sample: 'stars(30 * 2)' },
    glow: { title: '반딧불 개수', max: 50, sample: 'glow(10)' },
    sky: { title: '하늘 색', values: ['보라', '청록', '새벽', '노을'], sample: 'sky("청록")' },
    tent: { title: '텐트 색', values: ['주황', '민트', '분홍', '파랑'], sample: 'tent("분홍")' },
    snow: { title: '눈송이 개수', max: 150, sample: 'snow(80)' },
  };
  const defaults = { fire: 0, moon: '없음', stars: 0, glow: 0, sky: '보라', tent: '주황', snow: 0 };
  const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const options = (def) =>
    def.values ? def.values.map((v) => '"' + v + '"').join(', ') : '0부터 ' + def.max + '까지 정수';
  // The editor and interpreter use one tokenizer so a highlighted comment is always ignored.
  function tokenize(line) {
    const list = [];
    const pieces = line.matchAll(/\/\/.*|\s+|"[^"]*"?|'[^']*'?|\d+(?:\.\d*)?|[A-Za-z_$가-힣][\w$가-힣]*|./gu);
    for (const m of pieces) {
      const s = m[0];
      const kind = s.startsWith('//')
        ? 'com'
        : /^\s/.test(s)
          ? 'space'
          : /^["']/.test(s)
            ? 'str'
            : /^\d/.test(s)
              ? 'num'
              : s === 'const'
                ? 'keyword'
                : /^[A-Za-z_$가-힣]/.test(s)
                  ? has(commands, s)
                    ? 'fn'
                    : 'id'
                  : 'symbol';
      list.push({ s, kind, index: m.index });
    }
    return list;
  }
  function run(text) {
    const scene = { ...defaults },
      calls = {},
      vars = Object.create(null);
    const lines = text.split('\n');
    let line = 0;
    function fail(message) {
      throw { line, message };
    }
    try {
      if (text.length > 2400 || lines.length > 90) fail('한 장면에는 90줄, 2,400자까지 쓸 수 있어요.');
      for (; line < lines.length; line++) {
        const tokens = tokenize(lines[line]).filter((t) => t.kind !== 'space' && t.kind !== 'com');
        let pos = 0;
        const next = () => tokens[pos] || { s: '', kind: 'end' };
        const eat = (s) => (next().s === s ? (pos++, true) : false);
        if (!tokens.length) continue;
        const name = tokens[0].s;
        const def = has(commands, name) ? commands[name] : null;
        const example = def ? def.sample : 'fire(3)';
        const parens = () => fail('괄호를 닫아 주세요. 예를 들어 ' + example + '처럼 끝에 )가 있어야 해요.');
        function atom(depth) {
          if (depth > 25) fail('괄호가 너무 많이 겹쳤어요. 계산을 몇 줄로 나눠 보세요.');
          const token = next(),
            v = token.s;
          if (eat('(')) {
            const val = expression(0, depth + 1);
            if (!eat(')')) parens();
            return val;
          }
          if (eat('-') || eat('+')) {
            const val = atom(depth + 1);
            if (typeof val !== 'number') fail('부호 뒤에는 숫자가 와야 해요.');
            return v === '-' ? -val : val;
          }
          if (!v || v === ')' || v === ';') fail('값이 비어 있어요. ' + example + '처럼 값을 넣어 보세요.');
          pos++;
          if (token.kind === 'num') {
            if (/^0\d/.test(v)) fail('맨 앞의 0을 지워 보세요. 03 대신 3처럼 써요.');
            return Number(v);
          }
          if (token.kind === 'str') {
            if (v.length === 1 || v.at(-1) !== v[0])
              fail(
                '따옴표를 같은 모양으로 닫아 주세요. 예를 들면 ' +
                  (def?.values ? example : '"보름달"') +
                  '처럼요.',
              );
            return v.slice(1, -1);
          }
          if (has(vars, v)) return vars[v];
          if (token.kind === 'id' || token.kind === 'fn') {
            if (def?.values) fail('글자는 따옴표로 감싸요. ' + example + '처럼 써 보세요.');
            fail(
              '아직 ' + v + '에 값이 없어요. 숫자를 쓰거나 먼저 const ' + v + ' = 3처럼 값을 정해 주세요.',
            );
          }
          if (/[“”‘’]/.test(v)) fail('굽은 따옴표가 들어갔어요. 키보드의 곧은 따옴표(")로 바꿔 보세요.');
          fail('여기에는 숫자나 따옴표로 감싼 글자가 와요. 예를 들면 ' + example + '처럼요.');
        }
        function expression(min, depth) {
          let left = atom(depth);
          while (true) {
            const op = next().s;
            const prec = op === '*' || op === '/' ? 2 : op === '+' || op === '-' ? 1 : 0;
            if (prec <= min) break;
            pos++;
            const right = expression(prec, depth + 1);
            if (typeof left !== 'number' || typeof right !== 'number')
              fail('여기선 숫자끼리만 계산해요. stars(30 * 2)처럼 써 보세요.');
            if (op === '/' && right === 0) fail('0으로 나눌 수 없어요. 0보다 큰 수로 나눠 보세요.');
            left =
              op === '+'
                ? left + right
                : op === '-'
                  ? left - right
                  : op === '*'
                    ? left * right
                    : left / right;
          }
          return left;
        }
        if (eat('const')) {
          const tok = next(),
            id = tok.s;
          if (
            tok.kind !== 'id' ||
            /^(let|class|new|this|null|true|false|function|var|default|delete|return|if|else|for|while|do|break|switch|try|case|catch|finally|throw|typeof|instanceof|extends|import|export|void|in|yield|await|enum|super|with|debugger|continue|of)$/.test(
              id,
            )
          )
            fail('const 뒤에 새 이름을 지어 주세요. 예를 들면 const count = 30처럼요.');
          if (has(vars, id)) fail(id + ' 이름은 이미 썼어요. 먼저 쓴 줄의 값을 바꿔 보세요.');
          pos++;
          if (!eat('=')) fail('이름과 값 사이에 =를 넣어 주세요. 예를 들면 const ' + id + ' = 30처럼요.');
          vars[id] = expression(0, 0);
        } else {
          if (!def) {
            const found = Object.keys(commands).find(
              (k) => k === name.toLowerCase() || k.startsWith(name.slice(0, 2)),
            );
            if (found)
              fail(
                '여기서는 ' +
                  found +
                  '를 써요. ' +
                  commands[found].sample +
                  '처럼 철자와 대소문자를 맞춰 보세요.',
              );
            fail('코드 사전에서 쓸 수 있는 이름을 골라 보세요. 설명을 적으려면 줄 앞에 //를 붙여요.');
          }
          pos++;
          if (!eat('(')) fail(name + ' 뒤에 여는 괄호 (가 필요해요. ' + example + '처럼 써 보세요.');
          const value = expression(0, 0);
          if (eat(',')) fail(name + '에는 값 하나만 넣어요. ' + example + '처럼 써 보세요.');
          if (!eat(')')) {
            if (next().s === '' || next().s === ';') parens();
            fail('괄호 안의 값을 확인해 보세요. ' + example + '처럼 한 가지 값을 넣어요.');
          }
          if (def.values) {
            if (!def.values.includes(value))
              fail(def.title + '은 ' + options(def) + ' 중 하나를 골라 주세요.');
          } else if (!Number.isInteger(value) || value < 0 || value > def.max) {
            if (typeof value === 'string')
              fail('숫자엔 따옴표가 필요 없어요. ' + example + '처럼 써 보세요.');
            fail(def.title + '에 ' + options(def) + '를 넣어 보세요.');
          }
          scene[name] = value;
          calls[name] = line;
        }
        eat(';');
        if (next().s)
          fail(
            next().s === ')'
              ? '닫는 괄호 )가 하나 더 있어요.'
              : '한 줄에 한 가지씩 써요. 다음 코드는 Enter로 줄을 바꿔 적어 주세요.',
          );
      }
      if (!Object.keys(calls).length) fail('그릴 코드가 없어요. fire(3)을 한 줄 적고 실행해 보세요.');
      return { scene, calls };
    } catch (error) {
      if (!error.message || !Number.isInteger(error.line)) throw error;
      return { error: { line: Math.min(error.line, lines.length - 1), message: error.message } };
    }
  }
  return { commands, options, run, tokenize };
})();
