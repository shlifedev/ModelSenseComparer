// 테스트 ROM 실행기. 브라우저(?verify=1)와 Node(빌드, 돌연변이 검사)가 같이 쓴다.
(function (root) {
  'use strict';
  const GB = (root.GB = root.GB || {});

  const cstr = (rom, a) => { const o = []; while (rom[a]) o.push(rom[a++]); return [new TextDecoder().decode(new Uint8Array(o)), a + 1]; };

  class TestRun {
    constructor(rom, suite) {
      this.m = new GB.Machine(rom);
      this.m.softBreak = true;
      this.suite = suite; this.frames = 0; this.done = false; this.error = null;
    }
    // LD B,B는 "카메라": HL이 가리키는 (x, y) 목록 위치의 화면 밝기를 DE에 써 준다.
    // ROM은 자기 화면을 읽을 수 없으므로, 실행기는 읽어 주기만 하고 판정은 ROM이 한다.
    camera() {
      const c = this.m.cpu, m = this.m;
      let p = c.hl, d = c.de;
      for (let n = m.peek(p++); n > 0; n--) {
        const x = m.peek(p++), y = m.peek(p++);
        m.write(d++, m.ppu.front[y * 160 + x]);
      }
    }
    // 최대 budget 프레임만큼 진행한다. 끝났으면 true
    advance(budget, limit = 12000) {
      const m = this.m;
      for (let i = 0; i < budget && !this.done; i++) {
        while (m.runFrame() === 'soft') this.camera();
        this.frames++;
        if (m.cpu.locked) { this.error = '정의되지 않은 명령에서 CPU가 멈췄어요. PC=$' + m.cpu.pc.toString(16); this.done = true; }
        else if (m.wram[5] === 0xa5) { this.done = true; m.runFrame(); m.runFrame(); m.runFrame(); }
        else if (this.frames >= limit) { this.error = `${limit}프레임 안에 끝나지 않았어요`; this.done = true; }
      }
      return this.done;
    }
    results() {
      const m = this.m, w = m.wram, out = [];
      const n = String.fromCharCode(...w.subarray(0, 4)) === 'GBT1' ? w[4] : 0;
      for (let i = 0; i < n; i++) {
        const r = 0x10 + i * 32, rd = (o) => w[r + o] | (w[r + o + 1] << 8);
        const [name, next] = cstr(m.cart.rom, rd(0)), [basis] = cstr(m.cart.rom, next);
        const e = rd(2), len = m.cart.rom[e];
        out.push({
          suite: this.suite, name, basis, pass: w[r + 4] === 1,
          measured: Array.from(w.subarray(r + 6, r + 6 + Math.min(26, w[r + 5]))),
          expected: Array.from(m.cart.rom.subarray(e + 1, e + 1 + len)),
        });
      }
      if (this.error || !n) out.push({ suite: this.suite, name: '테스트 ROM 완주', basis: '모든 테스트가 끝나면 $C005에 $A5를 쓴다', pass: false, measured: [this.error || '결과 없음'], expected: ['완주'] });
      return out;
    }
  }
  GB.TestRun = TestRun;
  GB.formatBytes = (a) => a.map((v) => (typeof v === 'number' ? '$' + v.toString(16).toUpperCase().padStart(2, '0') : v)).join(' ');
})(globalThis);
