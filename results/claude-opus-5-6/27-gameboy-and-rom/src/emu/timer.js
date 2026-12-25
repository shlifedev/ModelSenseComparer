// 시스템 카운터(DIV), TIMA, 직렬 포트. M-cycle(4 T-cycle)마다 step()을 한 번 부른다.
(function (root) {
  'use strict';
  const GB = (root.GB = root.GB || {});
  const TAC_BIT = [1 << 9, 1 << 3, 1 << 5, 1 << 7];

  class Timer {
    constructor(m) {
      this.m = m;
      this.counter = 0xabcc; // 부트 ROM이 끝난 시점의 DMG 값. 상위 바이트가 DIV
      this.tima = 0; this.tma = 0; this.tac = 0;
      this.overflow = 0;  // 1: 방금 넘침(사이클 A). TIMA=0이고 아직 IF가 서지 않았다
      this.reloading = 0; // 1: TMA를 옮기는 중(사이클 B)
      this.sb = 0; this.sc = 0; this.serialBits = 0;
      this.serialOut = ''; // 테스트 ROM 디버그용
    }
    signal(counter, tac) { return tac & 4 && counter & TAC_BIT[tac & 3] ? 1 : 0; }
    setCounter(next) {
      const prev = this.counter;
      this.counter = next;
      const fell = prev & ~next;
      if (!fell) return;
      if (this.tac & 4 && fell & TAC_BIT[this.tac & 3]) this.inc();
      if (fell & 0x1000) this.m.apu.sequencer(); // DIV 비트 4의 하강 에지 = 512Hz
      if (fell & 0x100 && this.serialBits) this.serialStep();
    }
    inc() {
      this.tima = (this.tima + 1) & 0xff;
      if (!this.tima) this.overflow = 1;
    }
    step() {
      this.reloading = 0;
      if (this.overflow) {
        this.overflow = 0;
        this.reloading = 1;
        this.tima = this.tma;
        this.m.iflag |= 4;
      }
      this.setCounter((this.counter + 4) & 0xffff);
    }
    serialStep() {
      this.sb = ((this.sb << 1) | 1) & 0xff; // 상대 기기가 없으면 1이 들어온다
      if (--this.serialBits === 0) { this.sc &= 0x7f; this.m.iflag |= 8; }
    }
    read(a) {
      switch (a) {
        case 0x01: return this.sb;
        case 0x02: return this.sc | 0x7e;
        case 0x04: return this.counter >> 8;
        case 0x05: return this.tima;
        case 0x06: return this.tma;
        case 0x07: return this.tac | 0xf8;
      }
      return 0xff;
    }
    write(a, v) {
      switch (a) {
        case 0x01: this.sb = v; break;
        case 0x02:
          this.sc = v & 0x81;
          if (this.sc === 0x81) {
            this.serialBits = 8;
            if (this.serialOut.length < 4096) this.serialOut += String.fromCharCode(this.sb);
          } else this.serialBits = 0;
          break;
        case 0x04: this.setCounter(0); break;
        case 0x05:
          if (this.reloading) break;  // 사이클 B의 쓰기는 무시된다
          this.overflow = 0;          // 사이클 A의 쓰기는 재장전을 취소한다
          this.tima = v; break;
        case 0x06:
          this.tma = v;
          if (this.reloading) this.tima = v;
          break;
        case 0x07: {
          const before = this.signal(this.counter, this.tac);
          this.tac = v & 7;
          if (before && !this.signal(this.counter, this.tac)) this.inc();
          break;
        }
      }
    }
  }
  Timer.FIELDS = ['counter', 'tima', 'tma', 'tac', 'overflow', 'reloading', 'sb', 'sc', 'serialBits'];
  GB.Timer = Timer;
})(globalThis);
