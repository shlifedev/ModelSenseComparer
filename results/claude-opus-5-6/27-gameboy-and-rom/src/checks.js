// 게임, 저장, 어셈블러까지 묶어서 보는 검사. 브라우저(?verify=1)와 build.mjs가 같이 쓴다.
// 오래 걸리는 것은 제너레이터라서 화면을 멈추지 않고 나눠 돌릴 수 있다.
(function (root) {
  'use strict';
  const GB = root.GB, ASM = root.GBASM;
  const row = (suite, name, basis, measured, expected, pass = measured === expected) => ({ suite, name, basis, measured: String(measured), expected: String(expected), pass });
  GB.unpackTape = (keys) => { const o = []; for (let i = 0; i < keys.length; i += 2) for (let n = keys[i + 1]; n > 0; n--) o.push(keys[i]); return o; };
  GB.symTable = (text) => { const t = {}; for (const l of text.split('\n')) { const m = /^(\w+):(\w+) (\S+)/.exec(l); if (m) t[m[3]] = { bank: parseInt(m[1], 16), addr: parseInt(m[2], 16) }; } return t; };
  const same = (a, b) => { if (a.length !== b.length) return -2; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return i; return -1; };

  // data: { roms, syms, sources, demo }
  GB.checks = function* (data) {
    // ---- 어셈블러
    yield* ASM.runTests();
    const files = (n) => data.sources[n];
    for (const [name, main] of Object.entries(data.mains)) {
      if (!data.roms[name]) continue;
      const r = ASM.assemble({ files, main, defines: {} });
      if (!r.ok) { yield row('빌드', `${main} 다시 조립`, '', ASM.formatError(r.errors[0]), '성공', false); continue; }
      const at = same(r.rom, data.roms[name]);
      yield row('빌드', `${main} 다시 조립`, '여기서 소스를 조립한 결과가 함께 넣어 둔 .gb와 바이트까지 같아야 한다', at === -1 ? `${r.rom.length}바이트 모두 같음` : `${at}번째부터 다름`, `${data.roms[name].length}바이트 모두 같음`);
    }

    // ---- 녹화 입력으로 게임 끝까지
    const sym = GB.symTable(data.syms.game), A = (n) => sym[n].addr;
    const tape = GB.unpackTape(data.demo.keys), m = new GB.Machine(data.roms.game);
    let ending = -1, minHearts = 9, cleared = 0, lag = 0, playing = false, midState = null, midAt = 0;
    const watch = new Set([A('EndingScreen'), A('SaveBest'), A('PlayStage.run'), A('WipeOut'), A('VBlankInt')]);
    for (let i = 0; i < tape.length; i++) {
      m.setButtons(tape[i]);
      for (const b of watch) m.breakpoints.add(b);
      let first = false;
      while (m.runFrame(first) === 'break') {
        const pc = m.cpu.pc; first = true;
        if (pc === A('EndingScreen')) { ending = i; watch.delete(pc); m.breakpoints.delete(pc); }
        else if (pc === A('SaveBest')) cleared++;
        else if (pc === A('PlayStage.run')) playing = true;
        else if (pc === A('WipeOut')) playing = false;
        else if (pc === A('VBlankInt') && playing && !m.peek(A('hReady')) && !m.peek(A('hVbl'))) lag++;
      }
      if (playing) minHearts = Math.min(minHearts, m.peek(A('wHearts')));
      if (i === 3000) { midState = m.saveState(); midAt = i; }
      if (i % 120 === 119) yield null;
    }
    yield row('게임', '녹화 입력으로 다섯 스테이지를 모두 깬다', '스테이지를 깰 때마다 SaveBest를 한 번 지난다', `${cleared}개`, '5개');
    yield row('게임', '녹화 입력으로 엔딩에 닿는다', '전원을 켠 순간부터 버튼 입력만 준다. EndingScreen에 닿은 프레임이 녹화할 때와 같아야 한다', `${ending}번째 프레임`, `${data.demo.ending}번째 프레임`);
    yield row('게임', '녹화 중 한 번도 다치지 않는다', '하트의 최솟값($' + A('wHearts').toString(16) + ')', `${minHearts}칸`, '3칸');
    yield row('게임', '처리가 밀린 프레임이 없다', 'VBlank가 왔는데 화면 준비(hReady)가 끝나지 않은 횟수', `${lag}번`, '0번');

    // ---- 상태 저장
    const b = new GB.Machine(data.roms.game); b.loadState(midState);
    for (let i = midAt + 1; i < tape.length; i++) { b.setButtons(tape[i]); b.runFrame(); if (i % 240 === 0) yield null; }
    const at = same(m.saveState(), b.saveState());
    yield row('상태 저장', '중간 상태를 새 기계에 불러 이어 돌린다', `${midAt}프레임의 상태에서 끝까지 이어 돌린 기계와 처음부터 돌린 기계의 전체 상태(${m.stateSize}바이트) 비교`, at === -1 ? '모두 같음' : `${at}번째 바이트부터 다름`, '모두 같음');

    // ---- 배터리 저장
    const c = new GB.Machine(data.roms.game); c.cart.ram.set(m.cart.ram);
    for (let i = 0; i < 60; i++) c.runFrame();
    yield row('배터리', '전원을 껐다 켜도 진행이 남는다', '카트리지 RAM만 새 기계로 옮긴 뒤 게임이 읽은 열린 스테이지 수', c.peek(A('wUnlocked')), 5);
    const d = new GB.Machine(data.roms.game); d.cart.ram.set(m.cart.ram); d.cart.ram[4] ^= 0xff;
    for (let i = 0; i < 60; i++) d.runFrame();
    yield row('배터리', '첫 번째 저장본이 깨지면 두 번째로 살린다', '$A004 한 바이트를 뒤집으면 검사합이 틀려서 $A100의 복사본을 읽는다', d.peek(A('wUnlocked')), 5);
    d.cart.ram[0x104] ^= 0xff; const e = new GB.Machine(data.roms.game); e.cart.ram.set(d.cart.ram);
    for (let i = 0; i < 60; i++) e.runFrame();
    yield row('배터리', '둘 다 깨지면 새로 시작한다', '두 저장본 모두 검사합이 틀린 경우', e.peek(A('wUnlocked')), 1);

    // ---- 소리: 스피커로 나가는 샘플에서 주파수를 잰다
    for (const [name, regs, hz, why] of [
      ['사각파 2', [[0xff16, 0x80], [0xff17, 0xf0], [0xff18, 0xd6], [0xff19, 0x86]], 131072 / (2048 - 0x6d6), '131072 / (2048 - $6D6)'],
      ['파형', [[0xff1a, 0x80], [0xff1c, 0x20], [0xff1d, 0xd6], [0xff1e, 0x86]], 65536 / (2048 - 0x6d6), '65536 / (2048 - $6D6). 같은 값이면 사각파보다 한 옥타브 낮다'],
    ]) {
      const s = new GB.Machine(data.roms.game, { sampleRate: 16000 }), w = (a, v) => s.apu.write(a & 0xff, v);
      w(0x26, 0); w(0x26, 0x80); w(0x24, 0x77); w(0x25, 0xff); for (let i = 0; i < 16; i++) w(0x30 + i, i < 8 ? 0xff : 0);
      for (const [a, v] of regs) w(a, v);
      s.apu.bufN = 0; while (s.apu.bufN < 8000) s.tick();
      let up = 0, first = -1, final = 0; for (let i = 1001; i < 8000; i++) if (s.apu.bufL[i - 1] < 0 && s.apu.bufL[i] >= 0) { if (first < 0) first = i; else up++; final = i; }
      const got = up * 16000 / (final - first);
      yield row('소리 출력', `${name} 채널의 실제 음높이`, `${why}. 0.4초치 샘플에서 파형이 0을 지나 올라간 횟수로 잰다. 허용 오차 0.5%`, got.toFixed(1) + 'Hz', hz.toFixed(1) + 'Hz', Math.abs(got / hz - 1) < 0.005);
    }
    // ---- 악보: 네 채널의 반복 길이가 어긋나면 곡이 점점 흐트러진다
    const R = data.roms.game, at2 = (a) => R[a + 0x4000], w2 = (a) => at2(a) | at2(a + 1) << 8;
    for (const [n, label] of [['Title', '제목'], ['Low', '스테이지 1, 2, 4'], ['High', '스테이지 3, 5'], ['Ending', '엔딩']]) {
      const len = [0, 1, 2, 3].map((c) => { // 채널 하나를 끝까지 읽어 한 바퀴의 스텝 수를 센다
        let p = w2(A('Song' + n) + 1 + c * 2), step = 1, t = 0; const seen = new Map();
        for (let g = 0; g < 9999; g++) {
          const b = at2(p); if (b === 0xf0) { p = w2(p + 1); continue; } if (b === 0xc0) { p += 3; continue; } if (b === 0xff) return 0;
          if (seen.has(p)) return t - seen.get(p);
          seen.set(p, t); if (b >= 0x80) step = b & 63; else t += step; p++;
        }
        return 0;
      });
      const max = Math.max(...len);
      yield row('악보', `${label} 곡의 채널 길이가 맞는다`, '채널마다 한 바퀴의 스텝 수. 가장 긴 채널이 다른 채널의 배수여야 한다', len.join(', '), `모두 ${max}의 약수`, len.every((x) => x && max % x === 0));
    }

    // ---- 래스터 효과가 실제로 줄마다 다른 값을 쓰는지
    const t = new GB.Machine(data.roms.game); for (let i = 0; i < 300; i++) t.runFrame();
    const g = t.ppu.log, distinct = (a, z) => new Set(g.subarray(a, z)).size;
    yield row('래스터', '제목 글자가 줄마다 다르게 밀린다', '한 프레임의 8~55번 줄에 쓰인 서로 다른 SCX의 수', distinct(8, 56), '4가지 이상', distinct(8, 56) >= 4);
    yield row('래스터', '바다가 원근감 있게 흐른다', '80~127번 줄에 쓰인 서로 다른 SCX의 수', distinct(80, 128), '24가지 이상', distinct(80, 128) >= 24);
  };
})(globalThis);
