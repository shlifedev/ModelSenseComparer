// 어셈블러 검사. 소스 조각과 손으로 적은 정답 바이트(또는 나야 하는 에러와 줄 번호)
(function (root) {
  'use strict';
  const S = 'SECTION "t", ROM0[$150]\n';
  const T = (name, src, want, basis, opt = {}) => ({ name, src, want, basis, ...opt });
  const E = (name, src, line, text, basis = '에러는 원인이 있는 줄을 가리켜야 한다') => ({ name, src, line, text, basis });
  root.GBASM.TESTS = [
    T('라벨과 상대 점프', S + 'La:\n  nop\n.b\n  jr .b\n  jr nz, La\n  jp La.b', '00 18 FE 20 FB C3 51 01', 'jr 거리는 다음 명령 주소에서 잰다: $151-$153=-2, $150-$155=-5'),
    T('지역 라벨은 전역 라벨마다 따로', S + 'La:\n.x db 1\nLb:\n.x db 2\n  dw La.x, Lb.x', '01 02 50 01 51 01', 'La.x=$150, Lb.x=$151'),
    T('상수와 식의 우선순위', S + 'DEF N EQU 3\n db N * 2 + 1, 1 + N * 2, N << 2 | 1, ~0 & $0F, 7 % 4, -7 / 2', '07 07 0D 0F 03 FC', 'C와 같은 우선순위, 나눗셈은 RGBDS처럼 내림(-3.5 → -4 = $FC)'),
    T('숫자 표기', S + ' db $1F, %1010, 0x10, 17, "A"\n dw $1234', '1F 0A 10 11 41 34 12', '16/2/10진수와 문자, 16비트는 하위 바이트부터'),
    T('매크로 인자와 _NARG', S + 'MACRO m\n db _NARG, \\1\n SHIFT\n db \\1\nENDM\n m 5, 6', '02 05 06', '인자 2개를 넘기고 SHIFT 뒤 \\1은 두 번째 인자'),
    T('매크로 안 고유 라벨 \\@', S + 'MACRO w\n.l\\@ dec a\n jr nz, .l\\@\nENDM\nLa:\n w\n w', '3D 20 FD 3D 20 FD', '두 번 펼쳐도 라벨이 겹치지 않고 각각 -3'),
    T('IF/ELIF/ELSE', S + 'DEF V EQU 2\nIF V == 1\n db 1\nELIF V == 2\n db 2\nELSE\n db 3\nENDC', '02', '참인 첫 갈래만 조립한다'),
    T('거짓 갈래의 내용은 해석하지 않음', S + 'IF 0\n 이건 문법에 안 맞음\n IF 1\n db 9\n ENDC\nENDC\n db 1', '01', '안쪽 IF까지 짝을 맞춰 건너뛴다'),
    T('REPT와 FOR', S + 'REPT 2\n db 7\nENDR\nFOR I, 1, 8, 3\n db I\nENDR', '07 07 01 04 07', 'FOR I, 1, 8, 3은 1, 4, 7'),
    T('EQUS와 {치환}', S + 'DEF R EQUS "ld a,"\n R 5\nDEF N = 255\n db "{d:N}{02X:N}"', '3E 05 32 35 35 46 46', '"255"와 "FF"의 ASCII'),
    T('DS 채우기와 정렬', S + ' db 1\n ds 2, $AA\n ds ALIGN[3], $BB\n db 2', '01 AA AA BB BB BB BB BB 02', '$153에서 8의 배수 $158까지 5바이트'),
    T('CHARMAP', S + 'NEWCHARMAP c\nCHARMAP "가", $80\nCHARMAP "나", $81\n db "나가"', '81 80', '새 문자표의 값'),
    T('LOAD 블록의 주소', S + ' ld hl, F\nLOAD "r", HRAM[$FF90]\nF: jp F\nENDL', '21 90 FF C3 90 FF', 'ROM에 놓이지만 라벨은 HRAM 주소'),
    T('메모리 명령과 단축 표기', S + ' ld a, [hl+]\n ld [hl-], a\n ldh [$FF40], a\n ldh a, [c]\n ld [$C000], sp\n ld hl, sp-1', '2A 32 E0 40 F2 08 00 C0 F8 FF', 'gb-opcodes 표의 부호'),
    T('CB 명령', S + ' bit 7, h\n res 0, [hl]\n set 3, a\n swap b\n srl [hl]', 'CB 7C CB 86 CB DF CB 30 CB 3E', 'gb-opcodes 표의 부호'),
    T('2bpp 그래픽 표기', S + ' dw `01233210', '5A 3C', '하위 평면 01011010, 상위 평면 00111100'),
    T('BANK와 ROMX 배치', S + ' db BANK(X)\n dw X\nSECTION "x", ROMX[$4100], BANK[3]\nX: db 9', '03 00 41', '뱅크 3, 주소 $4100'),
    T('뒤에 나오는 라벨의 차이', S + ' db End - Start\nStart: ds 5\nEnd:', '05 00 00 00 00 00', '링크할 때 계산되는 식'),
    T('헤더 체크섬', S + ' nop', null, '체크섬 $014D는 $0134~$014C를 x = x - 값 - 1로 줄인 값, $014E는 나머지 전부의 합', { header: true }),
    E('없는 명령의 줄 번호', S + '  nop\n  lod a, 5', 3, '모르는 명령'),
    E('없는 명령 조합', S + '  ld b, [de]', 2, '없는 명령 조합'),
    E('정의되지 않은 라벨', S + '  nop\n\n  call Nowhere', 4, 'Nowhere'),
    E('너무 먼 jr', S + 'La:\n  ds 200\n  jr La', 4, 'jr 대상이 너무 멀'),
    E('겹친 라벨은 처음 자리도 알려 준다', S + 'La:\n  nop\nLa:', 4, ':2)'),
    E('8비트를 넘는 값', S + '  ld a, 300', 2, '8비트'),
    E('매크로 안의 에러는 부른 줄을 함께', S + 'MACRO m\n  ld a, zz\nENDM\n  m', 3, 'zz', '에러는 매크로 안의 줄을, 추적에는 부른 5번 줄을 적는다', ),
    E('닫지 않은 IF', S + 'IF 1\n  nop', 2, 'ENDC'),
    E('ASSERT 실패', S + '  ds 3\n  ASSERT @ == $150, "자리가 밀렸어요"', 3, '자리가 밀렸어요'),
    E('섹션 넘침', 'SECTION "a", ROM0[$3FFE]\n  ds 4', 1, ''),
  ];
  root.GBASM.TESTS.find((t) => t.name.startsWith('매크로 안의')).trace = 5;

  const hex = (a) => Array.from(a, (v) => v.toString(16).toUpperCase().padStart(2, '0')).join(' ');
  root.GBASM.runTests = () => root.GBASM.TESTS.map((t) => {
    const r = root.GBASM.assemble({ files: (n) => (n === 't.asm' ? t.src : undefined), main: 't.asm', defines: {} });
    const out = { suite: '어셈블러', name: t.name, basis: t.basis };
    if (t.line !== undefined) {
      const e = r.ok ? null : r.errors.find((x) => x.line === t.line && x.message.includes(t.text));
      const near = r.ok ? '에러 없음' : r.errors.map((x) => `${x.line}번 줄: ${x.message}`).join(' / ');
      let pass = !!e; if (t.trace) pass = pass && JSON.stringify(e.trace || []).includes(String(t.trace));
      return { ...out, pass, measured: near, expected: `${t.line}번 줄${t.text ? `: …${t.text}…` : ''}` };
    }
    if (!r.ok) return { ...out, pass: false, measured: r.errors.map((x) => `${x.line}: ${x.message}`).join(' / '), expected: t.want || '성공' };
    if (t.header) {
      let x = 0; for (let i = 0x134; i <= 0x14c; i++) x = (x - r.rom[i] - 1) & 255;
      let sum = 0; r.rom.forEach((v, i) => { if (i !== 0x14e && i !== 0x14f) sum = (sum + v) & 0xffff; });
      const want = hex([x, sum >> 8, sum & 255]), got = hex(r.rom.subarray(0x14d, 0x150));
      return { ...out, pass: want === got, measured: got, expected: want };
    }
    const n = t.want.split(' ').length, got = hex(r.rom.subarray(0x150, 0x150 + n));
    return { ...out, pass: got === t.want, measured: got, expected: t.want };
  });
})(globalThis);
