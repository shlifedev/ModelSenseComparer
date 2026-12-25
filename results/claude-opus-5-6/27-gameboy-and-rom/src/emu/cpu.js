// SM83 CPU. 메모리 접근마다 m.tick()이 먼저 4 T-cycle을 흘려보내므로
// 모든 읽기/쓰기가 명령 안의 제 M-cycle에서 일어난다.
(function (root) {
  'use strict';
  const GB = (root.GB = root.GB || {});
  const Z = 0x80, N = 0x40, H = 0x20, C = 0x10;

  class CPU {
    constructor(m) {
      this.m = m;
      // 부트 ROM이 끝난 직후의 DMG 레지스터
      this.a = 0x01; this.f = 0xb0; this.b = 0; this.c = 0x13;
      this.d = 0; this.e = 0xd8; this.h = 0x01; this.l = 0x4d;
      this.sp = 0xfffe; this.pc = 0x0100;
      this.ime = 0; this.eiDelay = 0;
      this.halted = 0; this.haltBug = 0; this.stopped = 0; this.locked = 0;
    }
    get bc() { return (this.b << 8) | this.c; } set bc(v) { this.b = (v >> 8) & 255; this.c = v & 255; }
    get de() { return (this.d << 8) | this.e; } set de(v) { this.d = (v >> 8) & 255; this.e = v & 255; }
    get hl() { return (this.h << 8) | this.l; } set hl(v) { this.h = (v >> 8) & 255; this.l = v & 255; }
    get af() { return (this.a << 8) | this.f; } set af(v) { this.a = (v >> 8) & 255; this.f = v & 0xf0; }

    rd(a) { this.m.tick(); return this.m.read(a); }
    wr(a, v) { this.m.tick(); this.m.write(a, v); }
    imm() { const v = this.rd(this.pc); this.pc = (this.pc + 1) & 0xffff; return v; }
    imm16() { const l = this.imm(); return l | (this.imm() << 8); }
    push(v) { // 내부 1사이클 → 상위 → 하위
      this.m.tick();
      this.sp = (this.sp - 1) & 0xffff; this.wr(this.sp, v >> 8);
      this.sp = (this.sp - 1) & 0xffff; this.wr(this.sp, v & 255);
    }
    pop() {
      const l = this.rd(this.sp); this.sp = (this.sp + 1) & 0xffff;
      const h = this.rd(this.sp); this.sp = (this.sp + 1) & 0xffff;
      return (h << 8) | l;
    }

    // r8: 0 B, 1 C, 2 D, 3 E, 4 H, 5 L, 6 [HL], 7 A
    getR(i) {
      switch (i) {
        case 0: return this.b; case 1: return this.c; case 2: return this.d; case 3: return this.e;
        case 4: return this.h; case 5: return this.l; case 6: return this.rd(this.hl);
      }
      return this.a;
    }
    setR(i, v) {
      switch (i) {
        case 0: this.b = v; break; case 1: this.c = v; break; case 2: this.d = v; break; case 3: this.e = v; break;
        case 4: this.h = v; break; case 5: this.l = v; break; case 6: this.wr(this.hl, v); break;
        default: this.a = v;
      }
    }
    getRR(i) { return i === 0 ? this.bc : i === 1 ? this.de : i === 2 ? this.hl : this.sp; }
    setRR(i, v) { if (i === 0) this.bc = v; else if (i === 1) this.de = v; else if (i === 2) this.hl = v; else this.sp = v & 0xffff; }
    cond(i) { // NZ Z NC C
      const bit = this.f & (i & 2 ? C : Z);
      return i & 1 ? bit !== 0 : bit === 0;
    }

    alu(op, v) {
      const a = this.a, cy = this.f & C ? 1 : 0;
      let r;
      switch (op) {
        case 0: case 1: { // ADD ADC
          const k = op ? cy : 0; r = a + v + k;
          this.f = (r & 255 ? 0 : Z) | ((a & 15) + (v & 15) + k > 15 ? H : 0) | (r > 255 ? C : 0);
          this.a = r & 255; break;
        }
        case 2: case 3: case 7: { // SUB SBC CP
          const k = op === 3 ? cy : 0; r = a - v - k;
          this.f = (r & 255 ? 0 : Z) | N | ((a & 15) - (v & 15) - k < 0 ? H : 0) | (r < 0 ? C : 0);
          if (op !== 7) this.a = r & 255; break;
        }
        case 4: this.a = a & v; this.f = (this.a ? 0 : Z) | H; break;
        case 5: this.a = a ^ v; this.f = this.a ? 0 : Z; break;
        case 6: this.a = a | v; this.f = this.a ? 0 : Z; break;
      }
    }
    shift(op, v) { // CB $00-$3F
      let r, c;
      const cy = this.f & C ? 1 : 0;
      switch (op) {
        case 0: c = v >> 7; r = (v << 1) | c; break;          // RLC
        case 1: c = v & 1; r = (v >> 1) | (c << 7); break;    // RRC
        case 2: c = v >> 7; r = (v << 1) | cy; break;         // RL
        case 3: c = v & 1; r = (v >> 1) | (cy << 7); break;   // RR
        case 4: c = v >> 7; r = v << 1; break;                // SLA
        case 5: c = v & 1; r = (v >> 1) | (v & 0x80); break;  // SRA
        case 6: c = 0; r = (v >> 4) | (v << 4); break;        // SWAP
        default: c = v & 1; r = v >> 1;                       // SRL
      }
      r &= 255;
      this.f = (r ? 0 : Z) | (c ? C : 0);
      return r;
    }
    daa() {
      let a = this.a, c = this.f & C;
      if (this.f & N) {
        if (this.f & H) a -= 0x06;
        if (c) a -= 0x60;
      } else {
        let k = 0;
        if (this.f & H || (a & 15) > 9) k = 0x06;
        if (c || a > 0x99) { k |= 0x60; c = C; }
        a += k;
      }
      this.a = a & 255;
      this.f = (this.a ? 0 : Z) | (this.f & N) | c;
    }
    spRel() { // SP+e8: 플래그는 하위 바이트의 부호 없는 덧셈에서 나온다
      const e = this.imm(), sp = this.sp;
      this.f = ((sp & 15) + (e & 15) > 15 ? H : 0) | ((sp & 255) + e > 255 ? C : 0);
      return (sp + ((e << 24) >> 24)) & 0xffff;
    }

    interrupt() { // 5 M-cycle: 대기 2, 상위 push, 하위 push, 점프
      const m = this.m;
      this.ime = 0;
      m.tick(); m.tick();
      this.sp = (this.sp - 1) & 0xffff; this.wr(this.sp, this.pc >> 8);
      // 벡터는 상위 바이트를 쓴 다음에 정해진다. 그 쓰기가 IE를 지웠으면 $0000으로 간다
      let q = m.ie;
      this.sp = (this.sp - 1) & 0xffff;
      m.tick();
      q &= m.iflag & 0x1f;
      m.write(this.sp, this.pc & 255);
      m.tick();
      if (!q) { this.pc = 0; return; }
      const bit = q & -q;
      m.iflag &= ~bit;
      this.pc = 0x40 + 8 * (31 - Math.clz32(bit));
    }

    step() {
      const m = this.m;
      if (this.locked) { m.tick(); return; }
      if (this.stopped) {
        if ((m.joypadLines() & 15) !== 15) this.stopped = 0; else { m.idleTick(); return; }
      }
      if (this.halted) {
        m.tick();
        if (m.ie & m.iflag & 0x1f) this.halted = 0;
        return;
      }
      if (this.ime && m.ie & m.iflag & 0x1f) { this.interrupt(); return; }
      if (this.eiDelay) { this.eiDelay = 0; this.ime = 1; } // EI는 다음 명령이 끝난 뒤부터 효과가 난다
      const op = this.rd(this.pc);
      if (this.haltBug) this.haltBug = 0; else this.pc = (this.pc + 1) & 0xffff;
      this.exec(op);
    }

    exec(op) {
      const m = this.m, y = (op >> 3) & 7, z = op & 7;
      if (op >= 0x40 && op < 0x80) {
        if (op === 0x76) { this.halt(); return; }
        this.setR(y, this.getR(z)); return;
      }
      if (op >= 0x80 && op < 0xc0) { this.alu(y, this.getR(z)); return; }
      const p = y >> 1, q = y & 1;
      if (op < 0x40) {
        switch (z) {
          case 0:
            if (y === 0) return; // NOP
            if (y === 1) { const a = this.imm16(); this.wr(a, this.sp & 255); this.wr((a + 1) & 0xffff, this.sp >> 8); return; }
            if (y === 2) { this.imm(); m.stop(); this.stopped = 1; return; }
            { const e = (this.imm() << 24) >> 24; if (y === 3 || this.cond(y - 4)) { m.tick(); this.pc = (this.pc + e) & 0xffff; } }
            return;
          case 1:
            if (!q) { this.setRR(p, this.imm16()); return; }
            { const hl = this.hl, v = this.getRR(p), r = hl + v; // ADD HL,rr
              m.tick();
              this.f = (this.f & Z) | ((hl & 0xfff) + (v & 0xfff) > 0xfff ? H : 0) | (r > 0xffff ? C : 0);
              this.hl = r & 0xffff; }
            return;
          case 2: {
            const a = p === 0 ? this.bc : p === 1 ? this.de : this.hl;
            if (q) this.a = this.rd(a); else this.wr(a, this.a);
            if (p === 2) this.hl = (a + 1) & 0xffff; else if (p === 3) this.hl = (a - 1) & 0xffff;
            return;
          }
          case 3: m.tick(); this.setRR(p, (this.getRR(p) + (q ? -1 : 1)) & 0xffff); return;
          case 4: { const r = (this.getR(y) + 1) & 255; this.setR(y, r); this.f = (this.f & C) | (r ? 0 : Z) | (r & 15 ? 0 : H); return; }
          case 5: { const r = (this.getR(y) - 1) & 255; this.setR(y, r); this.f = (this.f & C) | N | (r ? 0 : Z) | ((r & 15) === 15 ? H : 0); return; }
          case 6: this.setR(y, this.imm()); return;
          default:
            switch (y) {
              case 0: case 1: case 2: case 3: this.a = this.shift(y, this.a); this.f &= C; return; // Z는 항상 0
              case 4: this.daa(); return;
              case 5: this.a ^= 255; this.f |= N | H; return;
              case 6: this.f = (this.f & Z) | C; return;
              default: this.f = (this.f & Z) | (this.f & C ? 0 : C); return;
            }
        }
      }
      switch (z) { // $C0-$FF
        case 0:
          if (y < 4) { m.tick(); if (this.cond(y)) { const a = this.pop(); m.tick(); this.pc = a; } return; }
          if (y === 4) { const a = 0xff00 | this.imm(); this.wr(a, this.a); return; }
          if (y === 6) { const a = 0xff00 | this.imm(); this.a = this.rd(a); return; }
          if (y === 5) { const v = this.spRel(); m.tick(); m.tick(); this.sp = v; return; }
          { const v = this.spRel(); m.tick(); this.hl = v; return; }
        case 1:
          if (!q) { const v = this.pop(); if (p === 3) this.af = v; else this.setRR(p, v); return; }
          if (p === 0) { const a = this.pop(); m.tick(); this.pc = a; return; }
          if (p === 1) { const a = this.pop(); m.tick(); this.pc = a; this.ime = 1; return; }
          if (p === 2) { this.pc = this.hl; return; }
          m.tick(); this.sp = this.hl; return;
        case 2:
          if (y < 4) { const a = this.imm16(); if (this.cond(y)) { m.tick(); this.pc = a; } return; }
          if (y === 4) { this.wr(0xff00 | this.c, this.a); return; }
          if (y === 6) { this.a = this.rd(0xff00 | this.c); return; }
          { const a = this.imm16(); if (y === 5) this.wr(a, this.a); else this.a = this.rd(a); return; }
        case 3:
          if (y === 0) { const a = this.imm16(); m.tick(); this.pc = a; return; }
          if (y === 1) { this.cb(this.imm()); return; }
          if (y === 6) { this.ime = 0; this.eiDelay = 0; return; }
          if (y === 7) { if (!this.ime) this.eiDelay = 1; return; }
          break;
        case 4: if (y < 4) { const a = this.imm16(); if (this.cond(y)) { this.push(this.pc); this.pc = a; } return; } break;
        case 5:
          if (!q) { this.push(p === 3 ? this.af : this.getRR(p)); return; }
          if (p === 0) { const a = this.imm16(); this.push(this.pc); this.pc = a; return; }
          break;
        case 6: this.alu(y, this.imm()); return;
        case 7: this.push(this.pc); this.pc = y * 8; return;
      }
      this.locked = 1; // 정의되지 않은 명령: 실기처럼 CPU가 멈춘다
    }

    cb(op) {
      const y = (op >> 3) & 7, z = op & 7, v = this.getR(z);
      switch (op >> 6) {
        case 0: this.setR(z, this.shift(y, v)); break;
        case 1: this.f = (this.f & C) | H | (v & (1 << y) ? 0 : Z); break;
        case 2: this.setR(z, v & ~(1 << y)); break;
        case 3: this.setR(z, v | (1 << y)); break;
      }
    }

    halt() {
      const m = this.m;
      if (!(m.ie & m.iflag & 0x1f)) { this.halted = 1; return; }
      // 이미 대기 중인 인터럽트가 있으면 멈추지 않는다.
      // IME=1(EI 직후)이면 처리 후 HALT로 되돌아오고, IME=0이면 다음 바이트를 두 번 읽는다
      if (this.ime) this.pc = (this.pc - 1) & 0xffff; else this.haltBug = 1;
    }
  }
  CPU.FIELDS = ['a', 'f', 'b', 'c', 'd', 'e', 'h', 'l', 'sp', 'pc', 'ime', 'eiDelay', 'halted', 'haltBug', 'stopped', 'locked'];
  GB.CPU = CPU;
})(globalThis);
