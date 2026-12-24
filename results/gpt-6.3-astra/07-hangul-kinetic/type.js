// 밤체. 좌표는 글자틀 한 변을 100으로 놓은 붓의 중심선이다.
const Bam = (() => {
  const onset = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
  const vowel = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
  const final = [...' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
  const twins = {
    ㄲ: 'ㄱㄱ',
    ㄸ: 'ㄷㄷ',
    ㅃ: 'ㅂㅂ',
    ㅆ: 'ㅅㅅ',
    ㅉ: 'ㅈㅈ',
    ㄳ: 'ㄱㅅ',
    ㄵ: 'ㄴㅈ',
    ㄶ: 'ㄴㅎ',
    ㄺ: 'ㄹㄱ',
    ㄻ: 'ㄹㅁ',
    ㄼ: 'ㄹㅂ',
    ㄽ: 'ㄹㅅ',
    ㄾ: 'ㄹㅌ',
    ㄿ: 'ㄹㅍ',
    ㅀ: 'ㄹㅎ',
    ㅄ: 'ㅂㅅ',
  };
  const mixed = { ㅘ: 'ㅗㅏ', ㅙ: 'ㅗㅐ', ㅚ: 'ㅗㅣ', ㅝ: 'ㅜㅓ', ㅞ: 'ㅜㅔ', ㅟ: 'ㅜㅣ', ㅢ: 'ㅡㅣ' };
  const lines = [
    '밤은 낱자로 내린다',
    '지붕에 ㅂ, 창틀에 ㅏ, 네 어깨에 ㅁ',
    '흩어진 것들은 서로를 부르고',
    '부르다 보면 말이 된다',
    '말이 되면, 아침',
  ];
  const syllables = [...new Set([...lines.join('')].filter((c) => /[가-힣]/.test(c)))];
  // One filled contour per pen gesture. A broad downstroke, a thin rising
  // cross-stroke and a split, pointed departure share a single pen width.
  function pen(letter, [x, y, r, b], weight, slot) {
    const marks = [];
    const w = r - x,
      h = b - y,
      u = weight,
      mid = (y + b) / 2,
      cx = (x + r) / 2;
    const last = slot === 2,
      low = last || h < 34;
    function mark(fn) {
      const p = new Path2D();
      fn(p);
      p.closePath();
      marks.push(p);
    }
    function bar(a, z, d, tip = 1, join = false) {
      const n = Math.min(u * 0.27, (h || 100) * 0.109),
        l = d - a,
        e = join ? 0 : Math.min(n * 0.62, l * 0.04);
      const f = Math.min(u, l * 0.25) * tip;
      mark((p) => {
        p.moveTo(a - (join ? 0 : n * 0.65), z + e - n * 1.29);
        p.quadraticCurveTo(a + l * 0.2, z + e - n * 0.54, d - f * 0.92, z - n - e);
        if (f) {
          p.lineTo(d - f * 0.48, z - n - e - f * 0.304);
          p.quadraticCurveTo(d + f * 0.14, z - n * 0.26 - e, d + f * 0.25, z + n * 0.55 - e);
        } else p.lineTo(d, z + n - e);
        p.quadraticCurveTo(a + l * 0.28, z + n * 0.72, a + n * 0.48, z + n * 1.24 + e);
      });
    }
    function stem(a, z, d, head = 1, foot = 0, ww = u, lean = 0) {
      const m = ww * 0.5,
        L = d - z;
      mark((p) => {
        p.moveTo(a - m - head * m * 0.99, z - head * m * 0.56);
        p.quadraticCurveTo(a - m * 0.29, z - head * m * 0.65, a + m * 1.25, z + head * m * 0.25);
        p.quadraticCurveTo(a + m * 0.82, z + L * 0.4, a + lean + m * 0.85, d);
        if (foot === 1) {
          p.quadraticCurveTo(a + lean + m * 0.57, d + m * 0.91, a + lean - m * 0.49, d + m * 1.14);
          p.lineTo(a + lean - m * 0.93, d - m * 0.63);
        } else if (foot === 2) {
          p.quadraticCurveTo(a + lean + m * 0.41, d + m * 0.82, a + lean - m * 1.31, d + m * 1.09);
          p.lineTo(a + lean - m * 0.79, d - m * 0.57);
        } else p.lineTo(a + lean - m * 0.9, d + m * 0.45);
        p.quadraticCurveTo(a - m * 0.79, z + L * 0.24, a - m * 1.05, z + m * head * 0.64);
      });
    }
    function bend(a, z, d, end = 2) {
      const drop = d - z;
      mark((p) => {
        p.moveTo(a - u * 0.6, z - u * 0.17);
        p.lineTo(a - u * 0.05, z - u * 0.5);
        p.lineTo(a + u * 0.62, z - u * 0.15);
        p.bezierCurveTo(a + u * 0.32, z + drop * 0.29, a + u * 0.53, d - drop * 0.19, a - end, d + u * 0.25);
        p.lineTo(a - u * 0.45 - end, d + u * 0.27);
        p.quadraticCurveTo(a - u * 0.13, z + drop * 0.32, a - u * 0.6, z - u * 0.17);
      });
    }
    function oval(a, z, d, v, ww = u) {
      const X = (a + d) * 0.5,
        Y = (z + v) * 0.5,
        W = (d - a) * 0.5,
        H = (v - z) * 0.5;
      const m = Math.min(ww * 0.52, W * 0.5),
        n = Math.min(ww * 0.249, H * 0.44);
      mark((p) => {
        p.moveTo(X - m * 0.88, z - n * 0.63);
        p.bezierCurveTo(a + W * 0.04, z - n * 0.51, a - m, Y - H * 0.53, a - m, Y + H * 0.12);
        p.bezierCurveTo(a - m, v - H * 0.21, X - W * 0.55, v + n * 1.09, X - W * 0.05, v + n * 1.09);
        p.bezierCurveTo(d - W * 0.18, v + n, d + m, Y + H * 0.58, d + m, Y - H * 0.1);
        p.bezierCurveTo(d + m, z + H * 0.27, d - W * 0.14, z - n, X + m * 0.73, z - n);
        p.lineTo(X - m * 1.75, z - n * 2.08);
        p.lineTo(X - m * 0.88, z - n * 0.63);
        p.closePath();
        p.moveTo(X + W * 0.03, z + n);
        p.bezierCurveTo(d - m, z + n, d - m * 0.92, Y - H * 0.48, d - m * 0.92, Y);
        p.bezierCurveTo(d - m * 0.92, v - H * 0.4, X + W * 0.46, v - n, X - W * 0.02, v - n);
        p.bezierCurveTo(a + m, v - n, a + m * 0.92, Y + H * 0.49, a + m * 0.92, Y);
        p.bezierCurveTo(a + m * 0.92, z + H * 0.41, X - W * 0.43, z + n, X + W * 0.03, z + n);
      });
    }
    function branch(top, hook) {
      const span = b - top,
        k = cx + (hook ? w * 0.1 : 0);
      const spread = w * 0.12;
      mark((p) => {
        p.moveTo(k - u * (hook ? 0.5 : 1), top - u * 0.23);
        p.lineTo(k + u * 0.62, top + u * 0.12);
        p.bezierCurveTo(
          k + u * 0.22,
          top + span * 0.45,
          cx - spread,
          b - span * 0.11,
          x - u * 0.52,
          b + u * 0.17,
        );
        p.lineTo(x - u * 0.63, b - u * 0.14);
        p.bezierCurveTo(
          cx - w * 0.23,
          top + span * 0.64,
          k - u * 0.36,
          top + span * 0.2,
          k - u * (hook ? 0.5 : 1),
          top - u * 0.23,
        );
      });
      mark((p) => {
        const t = top + span * 0.4;
        p.moveTo(cx, t + u * 0.05);
        p.bezierCurveTo(cx + spread, t + span * 0.17, r - spread, b - u * 1.14, r + u * 0.71, b - u * 0.61);
        p.lineTo(r + u * 0.04, b + u * 0.23);
        p.bezierCurveTo(r - spread, b + u * 0.33, cx + u * 0.08, t + u * 0.82, cx - u * 0.28, t + u * 0.13);
      });
    }
    function dot() {
      mark((p) => {
        p.moveTo(cx - w * 0.24, y - u * 0.38);
        p.quadraticCurveTo(cx + w * 0.02, y - u * 0.36, cx + w * 0.24, y + u * 0.09);
        p.lineTo(cx + w * 0.14, y + u * 0.48);
        p.quadraticCurveTo(cx - w * 0.15, y + u * 0.23, cx - w * 0.24, y - u * 0.38);
      });
    }
    switch (letter) {
      case 'ㄱ':
      case 'ㅋ':
        bar(x - u * 0.23, y, r, 0);
        bend(r, y, b, low ? w * 0.09 : w * 0.17);
        if (letter === 'ㅋ') bar(x - u * 0.17, mid, r - u * 0.2, 0);
        break;
      case 'ㄴ':
      case 'ㄷ':
      case 'ㅌ':
        stem(x, y, b, letter === 'ㄴ' ? 1 : 0.61);
        if (letter !== 'ㄴ') bar(x, y, r, 0.86);
        if (letter === 'ㅌ') bar(x, mid, r - u * 0.25, 0.78);
        bar(x, b, r + u * 0.28);
        break;
      case 'ㄹ':
        bar(x - u * 0.31, y, r, 0);
        bend(r, y, mid, w * 0.036);
        bar(x, mid, r - u * 0.04, 0, true);
        stem(x, mid, b, 0.51);
        bar(x, b, r + u * 0.28);
        break;
      case 'ㅁ':
        stem(x, y, b + u * 0.18, 0.89);
        bar(x, y, r, 0, true);
        stem(r, y, b + u * 0.12, 0.63, 0, u, -u * 0.15);
        bar(x, b, r, 0, true);
        break;
      case 'ㅂ':
        stem(x, y, b + u * 0.07, 1, 0, u, u * 0.07);
        stem(r, y - u * 0.16, b + u * 0.03, 0.92, 0, u, -u * 0.1);
        bar(x, y + h * (h > w * 1.1 ? 0.52 : 0.45), r, 0, true);
        bar(x, b, r, 0, true);
        break;
      case 'ㅍ':
        stem(x + w * 0.22, y, b, 0, 0, u * 0.93, u * 0.06);
        stem(r - w * 0.21, y, b, 0, 0, u * 0.93, -u * 0.22);
        bar(x - u * 0.2, y, r, 0.85);
        bar(x - u * 0.44, b, r + u * 0.3);
        break;
      case 'ㅎ':
      case 'ㅊ':
        dot();
        if (letter === 'ㅎ') {
          bar(x - u * 0.17, y + h * 0.27, r + u * 0.08, 0.82);
          oval(x + w * 0.106, y + h * 0.51, r - w * 0.1, b, u * 0.89);
          break;
        }
      // fall through
      case 'ㅈ':
      case 'ㅅ': {
        const top = letter === 'ㅊ' ? y + h * 0.3 : y;
        if (letter !== 'ㅅ') bar(x, top, r, 0.83);
        branch(top, letter !== 'ㅅ');
        break;
      }
      case 'ㅇ':
        oval(x, y, r, b);
        break;
      case 'ㅗ':
      case 'ㅛ':
      case 'ㅜ':
      case 'ㅠ':
      case 'ㅡ': {
        const up = 'ㅗㅛ'.includes(letter),
          two = 'ㅛㅠ'.includes(letter);
        if (letter !== 'ㅡ')
          for (const m of two ? [-0.183, 0.183] : [0]) {
            stem(cx + w * m, y, b, up ? 0.94 : 0, up ? 0 : 1, u * 0.94);
          }
        bar(x, up ? b : y, r);
        break;
      }
      case 'ㅏ':
      case 'ㅐ':
      case 'ㅑ':
      case 'ㅒ':
      case 'ㅓ':
      case 'ㅔ':
      case 'ㅕ':
      case 'ㅖ':
      case 'ㅣ': {
        const side = 'ㅏㅑㅐㅒ'.includes(letter),
          two = 'ㅐㅒㅔㅖ'.includes(letter),
          pair = 'ㅑㅒㅕㅖ'.includes(letter);
        const k = side ? x : two ? x + w * 0.485 : r;
        if (letter !== 'ㅣ')
          for (const n of pair ? [-0.137, 0.113] : [-0.036]) {
            const z = y + h * (0.5 + n);
            if (side) bar(k, z, r, two ? 0 : 0.93);
            else bar(x, z, k, 0);
          }
        stem(k, y + (two ? h * 0.056 : 0), b - (two ? h * 0.03 : 0), 1, 1, u);
        if (two) stem(r, y, b, 1, 1, u);
        break;
      }
      case ',':
        mark((p) => {
          p.moveTo(10, 99);
          p.bezierCurveTo(20, 88, 5, 88, 10, 80);
          p.bezierCurveTo(23, 74, 30, 89, 10, 99);
        });
        break;
    }
    return marks;
  }
  function build(c) {
    const code = c.codePointAt(0),
      list = [];
    function add(ch, rect, u, slot = 0) {
      const [x, y, r, b] = rect;
      let marks;
      if (twins[ch]) {
        const cx = (x + r) * 0.5;
        const q = Math.min(u * 0.76, (r - x) * 0.149);
        const gap = q * (twins[ch].includes('ㅅ') ? 2.17 : 1.67);
        marks = [
          ...pen(twins[ch][0], [x, y, cx - gap * 0.5, b], q, slot),
          ...pen(twins[ch][1], [cx + gap * 0.5, y, r, b], q, slot),
        ];
      } else marks = pen(ch, rect, u, slot);
      const path = new Path2D();
      marks.forEach((m) => path.addPath(m));
      list.push({ ch, path, marks, x: (x + r) * 0.5, y: (y + b) * 0.5, slot });
    }
    function horizontal(v, l, r, top, bottom, u) {
      add(v, [l, v === 'ㅡ' ? bottom : top, r, bottom], u, 1);
    }
    function vertical(v, l, r, top, bottom, u) {
      add(v, [l, top, r, bottom], u, 1);
    }
    if (code >= 44032 && code <= 55203) {
      const i = code - 44032,
        j = onset[Math.floor(i / 588)],
        v = vowel[Math.floor(i / 28) % 21],
        f = final[i % 28];
      const base = f !== ' ',
        both = mixed[v],
        flat = 'ㅗㅛㅜㅠㅡ'.includes(v);
      if (flat) {
        const high = 'ㅗㅛ'.includes(v),
          line = v === 'ㅡ';
        const edge = base ? (line ? 42 : high ? 31 : 35) : line ? 60 : high ? 44 : 51;
        const span = 'ㅅㅈㅊ'.includes(j) ? [23, 77] : [22, 78];
        add(j, [span[0], base ? 6 : 9, span[1], edge], base ? 8.8 : 10.6);
        horizontal(
          v,
          7,
          93,
          edge + (base ? 10 : 13),
          base ? (high || line ? 56 : 59) : high || line ? 87 : 90,
          base ? 8.6 : 10.5,
        );
      } else if (both) {
        const tail = both[1],
          tight = tail === 'ㅔ',
          single = tail === 'ㅣ',
          left = tail === 'ㅓ';
        const down = both[0] === 'ㅜ',
          line = both[0] === 'ㅡ';
        const jEnd = tight ? 43 : left ? 49 : single ? 59 : 51;
        const floor = base ? 58 : 88;
        const bottom = base ? (line ? 38 : down ? 31 : 29) : line ? 58 : down ? 46 : 44;
        add(j, [tight ? 11 : 15, base ? 7 : 10, jEnd, bottom], base ? 7.6 : 9.2);
        horizontal(
          both[0],
          5,
          tight ? 59 : left ? 68 : single ? 69 : 60,
          bottom + (base ? 10 : 13),
          down ? floor : floor - (base ? 4 : 7),
          base ? 7.8 : 9.5,
        );
        vertical(
          tail,
          tight ? 56 : left ? 64 : single ? 84 : 73,
          tight ? 92 : left ? 84 : single ? 84 : 94,
          5,
          base ? 57 : 90,
          tight ? 8.4 : 10.4,
        );
      } else {
        const a = 'ㅏㅑ'.includes(v),
          e = 'ㅐㅒ'.includes(v),
          short = 'ㅔㅖ'.includes(v),
          one = v === 'ㅣ';
        const q = short ? 41 : e ? 45 : a ? 49 : one ? 56 : 47;
        const tall = base ? 54 : 80;
        const off = !base && 'ㄱㅋㄲㅃㄸㅉ'.includes(j) ? (twins[j] ? 9 : 5) : 0;
        add(
          j,
          [short ? 10 : e ? 11 : 12, base ? 9 : twins[j] ? 19 : 16, q + (twins[j] ? 2 : 0), tall - off],
          base || short || e ? 9.3 : 10.9,
        );
        vertical(
          v,
          one ? 81 : a ? 72 : short ? 52 : e ? 66 : 59,
          one ? 81 : a ? 94 : short ? 92 : e ? 90 : 83,
          5,
          base ? 56 : 91,
          short || e ? 9 : 10.8,
        );
      }
      if (base) {
        const compact = 'ㅊㅎ'.includes(f) || twins[f]?.includes('ㅎ');
        const top = compact ? 69 : 70,
          thick = f === 'ㄹ' ? 8.5 : compact ? 7.9 : 9.5;
        let l = flat ? 22 : 24,
          r = flat ? 78 : 82;
        if (twins[f]) {
          l = flat ? 16 : 19;
          r = flat ? 84 : 87;
        }
        if (f === 'ㅇ') {
          l += 5;
          r -= 5;
        }
        add(f, [l, top, r, 93], thick, 2);
      }
    } else if (mixed[c]) {
      const [a, b] = mixed[c],
        narrow = b === 'ㅔ';
      horizontal(a, 6, narrow ? 52 : 57, 39, 73, 10);
      vertical(b, narrow ? 51 : b === 'ㅓ' ? 54 : 71, b === 'ㅓ' ? 80 : 92, 9, 88, 10);
    } else if (vowel.includes(c)) {
      if ('ㅜㅠㅗㅛㅡ'.includes(c)) horizontal(c, 7, 93, c === 'ㅡ' ? 50 : 30, c === 'ㅡ' ? 50 : 70, 11.4);
      else
        vertical(
          c,
          c === 'ㅣ' ? 50 : 'ㅐㅒ'.includes(c) ? 32 : 'ㅔㅖ'.includes(c) ? 17 : 34,
          c === 'ㅣ' ? 50 : 'ㅔㅖ'.includes(c) ? 82 : 68,
          10,
          88,
          11.8,
        );
    } else if (c === ',' || onset.includes(c) || twins[c]) {
      const curved = 'ㅇㅅㅈㅊ'.includes(c);
      add(c, [curved ? 16 : 19, 18, curved ? 84 : 81, 82], 12);
    }
    return list;
  }
  const cache = new Map();
  function glyph(c) {
    if (!cache.has(c)) {
      if (cache.size > 600) cache.delete(cache.keys().next().value);
      cache.set(c, build(c));
    }
    return cache.get(c);
  }
  function compat(ch) {
    const i = ch.codePointAt(0);
    if (i >= 4352 && i < 4371) return onset[i - 4352];
    if (i >= 4449 && i < 4470) return vowel[i - 4449];
    if (i >= 4520 && i < 4547) return final[i - 4519];
    return ch;
  }
  function draw(ctx, c, x, y, size, color, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size * 0.01 * scale, size * 0.01);
    ctx.fillStyle = color;
    for (const part of glyph(compat(c))) ctx.fill(part.path);
    ctx.restore();
  }
  return { onset, vowel, final, lines, syllables, glyph, compat, draw, pen };
})();
