// ROM 하나를 돌리는 세션: 실행 루프, 10초 되감기, 상태 저장, 배터리 저장
(function (root) {
  'use strict';
  const GB = root.GB, UI = root.UI;
  const FRAME_MS = 1000 * GB.Machine.FRAME / GB.Machine.CLOCK;
  const REWIND = Math.round(10000 / FRAME_MS); // 10초 = 597프레임

  UI.Session = class {
    // opt: { sound, onStop(이유), onFrame(), persist, tape }
    constructor(opt) { Object.assign(this, { persist: true, tape: null }, opt); this.speed = 1; this.paused = false; this.acc = 0; this.ring = []; this.free = []; this.view = -1; this.muted = [false, false, false, false]; }

    load(rom, { name = '', symText = '', lines = null, key } = {}) {
      this.flushBattery();
      const m = new GB.Machine(rom); // 지원하지 않는 ROM이면 여기서 에러가 난다
      const bps = this.m && this.name === name ? [this.m.breakpoints, this.m.watch] : null;
      this.m = m; this.rom = rom; this.name = name; this.lines = lines;
      this.syms = GB.symTable(symText);
      this.key = key || `${m.cart.title || name}-${UI.hex(rom[0x14e] << 8 | rom[0x14f], 4)}`;
      if (bps) { m.breakpoints = bps[0]; m.watch = bps[1]; }
      if (this.persist && m.cart.battery) { const s = UI.store.get('bat.' + this.key); if (s) { const b = UI.fromB64(s); if (b.length === m.cart.ram.length) m.cart.ram.set(b); } }
      m.apu.muted = this.muted; m.apu.dirty = 1;
      if (this.sound && this.sound.rate) m.apu.setRate(this.sound.rate / this.speed);
      this.ring = []; this.view = -1; this.at = 0; this.resume = false; this.acc = 0; this.batAge = 0;
    }

    // ---- 배터리 저장: 게임이 쓰기를 멈추고 0.5초 뒤 브라우저에 남긴다
    flushBattery() {
      if (!this.m || !this.persist || !this.m.cart.battery || !this.batDirty) return;
      this.batDirty = false; UI.store.set('bat.' + this.key, UI.toB64(this.m.cart.ram));
    }

    // ---- 실행
    tick(dt, input) {
      if (!this.m) return;
      if (input.rewinding || this.holdRewind) { this.rewindTick(dt); return; }
      if (this.rewound) { this.rewound = false; this.sound?.flush?.(); }
      if (this.paused) return;
      this.acc += Math.min(dt, 100) * this.speed;
      const limit = performance.now() + 24; // 느린 기기에서는 밀린 프레임을 버려 멈춘 듯 보이지 않게 한다
      while (this.acc >= FRAME_MS) {
        this.acc -= FRAME_MS;
        if (!this.frame(input.mask)) { this.acc = 0; break; }
        if (performance.now() > limit) { this.acc = Math.min(this.acc, FRAME_MS); break; }
      }
    }
    frame(mask) {
      if (this.view >= 0) this.cut();
      const m = this.m;
      if (!this.resume) {
        if (this.tape) { if (this.at >= this.tape.length) { this.stop('끝'); return false; } mask = this.tape[this.at++]; }
        m.setButtons(mask);
      }
      const r = m.runFrame(this.resume);
      this.sound ? this.sound.pump(m.apu, this.speed) : (m.apu.bufN = 0);
      if (r !== 'frame') {
        this.resume = true;
        if (r === 'watch') { const a = m.watchHit; m.watchHit = -1; this.stop(`$${UI.hex(a, 4)}에 쓰기`); } else this.stop('중단점');
        return false;
      }
      this.resume = false; this.push();
      if (m.cart.dirty) { m.cart.dirty = false; this.batDirty = true; this.batAge = 0; } else if (this.batDirty && ++this.batAge > 30) this.flushBattery();
      this.onFrame?.();
      return true;
    }
    stop(why) { this.paused = true; this.sound?.flush?.(); this.onStop?.(why); }
    step() { // 한 명령
      if (this.view >= 0) this.cut();
      const m = this.m, f = m.frame; m.stepInstruction(); this.crossed(f); m.watchHit = -1; this.resume = true;
      if (this.sound) m.apu.bufN = 0;
    }
    crossed(f) { if (this.tape && this.m.frame !== f && this.at < this.tape.length) this.m.setButtons(this.tape[this.at++]); } // 한 단계씩 가도 데모 입력이 어긋나지 않게
    stepOver() { // CALL과 RST는 돌아올 때까지 돌린다
      const m = this.m, c = m.cpu, op = m.peek(c.pc), call = op === 0xcd || (op & 0xe7) === 0xc4 || (op & 0xc7) === 0xc7;
      if (!call) { this.step(); return; }
      const back = (c.pc + ((op & 0xc7) === 0xc7 ? 1 : 3)) & 0xffff, sp = c.sp;
      for (let i = 0; i < 4e6; i++) { const f = m.frame; m.stepInstruction(); this.crossed(f); if ((c.pc === back && c.sp === sp) || (m.breakpoints.size && m.bpHit())) break; }
      this.view = -1; this.resume = true; m.watchHit = -1; m.apu.bufN = 0;
    }

    // ---- 되감기: 프레임마다 전체 상태를 고리에 담는다(버퍼는 재사용)
    push() {
      const m = this.m; let b = null;
      if (this.ring.length >= REWIND) b = this.ring.shift().s; else if (this.free.length) b = this.free.pop();
      if (b && b.length !== m.stateSize) b = null;
      this.ring.push({ s: m.saveState(b), at: this.at });
    }
    seek(i) { // 고리의 i번째로. 그 뒤는 다시 실행하기 전까지 남겨 둔다
      if (!this.ring.length) return;
      this.view = Math.max(0, Math.min(this.ring.length - 1, i)); const e = this.ring[this.view];
      this.m.loadState(e.s); this.at = e.at; this.resume = false;
    }
    cut() { for (const e of this.ring.splice(this.view + 1)) this.free.push(e.s); this.view = -1; }
    rewindTick(dt) {
      this.rewound = true; this.acc += Math.min(dt, 100); let n = 0; while (this.acc >= FRAME_MS) { this.acc -= FRAME_MS; n++; }
      if (n) this.seek((this.view < 0 ? this.ring.length - 1 : this.view) - n);
    }
    get back() { return this.view < 0 ? 0 : (this.ring.length - 1 - this.view) * FRAME_MS / 1000; } // 몇 초 전인지

    // ---- 상태 저장 칸
    saveSlot(i) { return UI.store.set(`state.${this.key}.${i}`, JSON.stringify({ t: Date.now(), at: this.at, s: UI.toB64(this.m.saveState()) })); }
    readSlot(i) { try { return JSON.parse(UI.store.get(`state.${this.key}.${i}`)); } catch { return null; } }
    loadSlot(i) { const v = this.readSlot(i); if (!v) return false; if (this.view >= 0) this.cut(); this.m.loadState(UI.fromB64(v.s)); this.resume = false; this.at = v.at || 0; this.sound?.flush?.(); return true; }
  };
  UI.REWIND = REWIND; UI.FRAME_MS = FRAME_MS;
})(globalThis);
