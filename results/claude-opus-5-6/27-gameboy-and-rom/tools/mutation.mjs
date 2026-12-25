// 돌연변이 검사: 에뮬레이터를 한 군데씩 일부러 틀리게 고친 뒤 테스트 ROM이 실패하는지 본다.
// 실패하지 않으면 그 동작은 테스트가 지키지 못하고 있다는 뜻이다.
import { runSuites } from './run-tests.mjs';

const M = [ // [설명, 파일, 원래 코드, 틀린 코드, 돌릴 테스트]
  ['ADC가 캐리를 무시', 'cpu', 'const k = op ? cy : 0; r = a + v + k;', 'const k = 0; r = a + v + k;', 'cpu'],
  ['ADC의 하프 캐리에서 캐리 누락', 'cpu', '(a & 15) + (v & 15) + k > 15', '(a & 15) + (v & 15) > 15', 'cpu'],
  ['SBC의 하프 캐리에서 빌림 누락', 'cpu', '(a & 15) - (v & 15) - k < 0', '(a & 15) - (v & 15) < 0', 'cpu'],
  ['AND가 H를 세우지 않음', 'cpu', 'this.a = a & v; this.f = (this.a ? 0 : Z) | H;', 'this.a = a & v; this.f = (this.a ? 0 : Z);', 'cpu'],
  ['DAA가 뺄셈 뒤를 덧셈처럼 처리', 'cpu', 'if (this.f & N) {\n        if (this.f & H)', 'if (false) {\n        if (this.f & H)', 'cpu'],
  ['DAA의 상위 자리 기준이 $9F', 'cpu', 'a > 0x99', 'a > 0x9f', 'cpu'],
  ['RLCA가 Z를 남김', 'cpu', 'this.a = this.shift(y, this.a); this.f &= C;', 'this.a = this.shift(y, this.a);', 'cpu'],
  ['ADD HL의 H가 비트 7 기준', 'cpu', '(hl & 0xfff) + (v & 0xfff) > 0xfff', '(hl & 0xff) + (v & 0xff) > 0xff', 'cpu'],
  ['POP AF가 F 하위 비트를 남김', 'cpu', 'this.f = v & 0xf0', 'this.f = v & 0xff', 'cpu'],
  ['LD [nn],SP의 상하위 순서가 반대', 'cpu', 'this.wr(a, this.sp & 255); this.wr((a + 1) & 0xffff, this.sp >> 8);', 'this.wr((a + 1) & 0xffff, this.sp >> 8); this.wr(a, this.sp & 255);', 'cpu'],
  ['PUSH의 대기 사이클이 쓰기 뒤에 옴', 'cpu', "push(v) { // 내부 1사이클 → 상위 → 하위\n      this.m.tick();\n      this.sp = (this.sp - 1) & 0xffff; this.wr(this.sp, v >> 8);\n      this.sp = (this.sp - 1) & 0xffff; this.wr(this.sp, v & 255);", "push(v) {\n      this.sp = (this.sp - 1) & 0xffff; this.wr(this.sp, v >> 8);\n      this.sp = (this.sp - 1) & 0xffff; this.wr(this.sp, v & 255);\n      this.m.tick();", 'cpu'],
  ['분기 성립의 추가 사이클 누락', 'cpu', 'if (y === 3 || this.cond(y - 4)) { m.tick();', 'if (y === 3 || this.cond(y - 4)) {', 'cpu'],
  ['HALT 버그 없음', 'cpu', 'else this.haltBug = 1;', 'else ;', 'interrupts'],
  ['EI가 바로 들음', 'cpu', 'if (!this.ime) this.eiDelay = 1;', 'this.ime = 1;', 'interrupts'],
  ['인터럽트 디스패치가 4사이클', 'cpu', 'this.ime = 0;\n      m.tick(); m.tick();', 'this.ime = 0;\n      m.tick();', 'interrupts'],
  ['인터럽트 우선순위가 반대', 'cpu', 'const bit = q & -q;', 'const bit = 1 << (31 - Math.clz32(q));', 'interrupts'],
  ['IE 푸시로 취소되지 않음', 'cpu', 'if (!q) { this.pc = 0; return; }', 'if (!q) q = m.iflag & 31;', 'interrupts'],
  ['TIMA 재장전 지연 없음', 'timer', 'if (!this.tima) this.overflow = 1;', 'if (!this.tima) { this.tima = this.tma; this.m.iflag |= 4; }', 'timer'],
  ['사이클 A 쓰기가 취소하지 않음', 'timer', 'this.overflow = 0;          //', '//', 'timer'],
  ['사이클 B의 TIMA 쓰기가 들어감', 'timer', 'if (this.reloading) break;', '', 'timer'],
  ['DIV 쓰기가 하강 에지를 만들지 않음', 'timer', 'case 0x04: this.setCounter(0); break;', 'case 0x04: this.counter = 0; break;', 'timer'],
  ['TAC 쓰기가 하강 에지를 만들지 않음', 'timer', 'if (before && !this.signal(this.counter, this.tac)) this.inc();', '', 'timer'],
  ['TAC 1과 2의 주기가 바뀜', 'timer', '[1 << 9, 1 << 3, 1 << 5, 1 << 7]', '[1 << 9, 1 << 5, 1 << 3, 1 << 7]', 'timer'],
  ['윈도 지연 없음', 'ppu', 'if (this.fs < 6) { this.fetch(); return; }', 'while (this.fs < 6) this.fetch();', 'screen'],
  ['스프라이트 지연이 항상 6도트', 'ppu', 'Math.max(0, 5 - this.fs) + 5', '5', 'screen'],
  ['SCX 미세 스크롤의 지연 없음', 'ppu', 'else { this.fine++; this.popBg(); this.fetch(); return; }', 'else { while (this.fine < (this.scx & 7)) { this.fine++; this.popBg(); this.fetch(); } }', 'screen'],
  ['스프라이트 한 줄 제한이 9개', 'ppu', 'this.objN === 10', 'this.objN === 9', 'screen'],
  ['스프라이트 우선순위가 OAM 순서', 'ppu', 'while (p > 0 && this.objX[p - 1] > x)', 'while (false)', 'screen'],
  ['윈도 줄 카운터 대신 LY-WY 사용', 'ppu', 'const y = win ? this.winLine :', 'const y = win ? this.line - this.wy :', 'screen'],
  ['SCX를 프레임 시작에만 읽음', 'ppu', '((this.scx >> 3) + this.fetchX)', '((this.scx0 >> 3) + this.fetchX)', 'screen'],
  ['STAT blocking 없음', 'ppu', 'if (level && !this.statLine) this.m.iflag |= 2;', 'if (level && (!this.statLine || this.line === 144 && this.mode === 1 && this.dot === 1)) this.m.iflag |= 2;', 'ppu'],
  ['한 줄이 452도트', 'ppu', 'if (++this.dot === 456)', 'if (++this.dot === 452)', 'ppu'],
  ['모드 3에서도 VRAM 접근 가능', 'ppu', "get vramBlocked() { return this.statMode === 3 || (this.mode === 3 && !this.firstLine); }", 'get vramBlocked() { return false; }', 'ppu'],
  ['LYC=0 비교가 0번 줄에서야 맞음', 'ppu', 'else if (t === 12) { this.lyCmp = 0; this.updateStat(); }', '', 'ppu'],
  ['DMA가 즉시 시작', 'machine', 'this.dmaDelay = 2;', 'this.dmaDelay = 1;', 'ppu'],
  ['MBC1 뱅크 0을 1로 바꾸지 않음', 'cart', 'this.bank1 = v & 0x1f || 1;', 'this.bank1 = v & 0x1f;', 'mbc1'],
  ['MBC1 모드 1이 $0000 영역에 영향 없음', 'cart', 'this.mode ? this.bank2 << 5 : 0', '0', 'mbc1'],
  ['MBC1 RAM이 항상 열림', 'cart', 'if (!this.ramEnabled || !this.ram.length) return 0xff;', '', 'mbc1'],
  ['길이 카운터가 두 배 빠름', 'apu', 'if (!(s & 1)) for', 'for', 'apu'],
  ['스윕 넘침 검사 없음', 'apu', 'if (n > 2047) this.stop(0);', '', 'apu'],
  ['꺼진 APU에 쓰기가 들어감', 'apu', 'this.regs.fill(0); this.swOn = 0; this.swNeg = 0;\n        this.power = 0;', 'this.swOn = 0;', 'apu'],
];

let missed = 0;
for (const [name, file, from, to, suite] of M) {
  let hit = false;
  const { results } = runSuites([suite], (f, src) => {
    if (!f.endsWith(`/${file}.js`)) return src;
    if (!src.includes(from)) throw new Error(`"${name}": 바꿀 코드를 찾지 못했어요. tools/mutation.mjs를 고쳐야 해요`);
    hit = true;
    let s = src.replace(from, () => to);
    if (to.includes('scx0')) s = s.replace('startLine() {', 'startLine() { if (this.line === 0) this.scx0 = this.scx;');
    return s;
  });
  const failed = results.filter((r) => !r.pass);
  const caught = hit && failed.length > 0;
  if (!caught) missed++;
  console.log(`${caught ? '잡음  ' : '놓침  '} [${suite}] ${name}${caught ? ` → ${failed[0].name}${failed.length > 1 ? ` 외 ${failed.length - 1}개` : ''}` : ''}`);
}
console.log(`${M.length - missed}/${M.length} 잡음`);
process.exit(missed ? 1 : 0);
