// 키보드, 게임패드, 터치를 버튼 비트로 합친다
(function (root) {
  'use strict';
  const UI = root.UI;
  const BIT = { RIGHT: 1, LEFT: 2, UP: 4, DOWN: 8, A: 16, B: 32, SELECT: 64, START: 128 };
  UI.BIT = BIT;
  const KEYS = {
    ArrowRight: 1, ArrowLeft: 2, ArrowUp: 4, ArrowDown: 8, KeyD: 1, KeyA: 2, KeyW: 4, KeyS: 8,
    KeyX: 16, KeyK: 16, Space: 16, KeyZ: 32, KeyJ: 32, ShiftLeft: 64, ShiftRight: 64, Enter: 128,
  };
  UI.Input = class {
    constructor({ onFirst, onPadConnect }) {
      this.keys = 0; this.touch = 0; this.pad = 0; this.rewindKey = false; this.rewindPad = false;
      const down = new Set();
      const typing = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'range';
      const sync = () => { this.keys = 0; for (const c of down) this.keys |= KEYS[c] || 0; this.rewindKey = down.has('Backspace'); };
      addEventListener('keydown', (e) => {
        if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
        // 버튼에 포커스가 있을 때의 Enter와 Space는 그 버튼을 누르는 키다
        if (e.target.tagName === 'BUTTON' && e.target.matches(':focus-visible') && (e.code === 'Enter' || e.code === 'Space')) return;
        if (KEYS[e.code] || e.code === 'Backspace') { down.add(e.code); sync(); e.preventDefault(); onFirst(); }
      });
      addEventListener('keyup', (e) => { down.delete(e.code); sync(); });
      addEventListener('blur', () => { down.clear(); sync(); this.touch = 0; });
      addEventListener('gamepadconnected', (e) => onPadConnect(e.gamepad));
      this.bindTouch(onFirst);
    }
    bindTouch(onFirst) {
      const pad = UI.$('pad'), dpad = UI.$('dpad'), held = new Map(), onDpad = new Set();
      const sync = () => {
        this.touch = 0; for (const v of held.values()) this.touch |= v;
        for (const i of dpad.children) i.classList.toggle('on', !!(this.touch & { U: 4, D: 8, L: 2, R: 1 }[i.dataset.k]));
        for (const b of pad.querySelectorAll('[data-b]')) b.classList.toggle('on', !!(this.touch & BIT[b.dataset.b]));
      };
      const dir = (e) => { // 가운데에서의 각도로 8방향
        const r = dpad.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
        if (Math.hypot(x, y) < 12) return 0;
        const a = Math.round(Math.atan2(y, x) / (Math.PI / 4)) & 7;
        return [1, 1 | 8, 8, 2 | 8, 2, 2 | 4, 4, 1 | 4][a];
      };
      const hit = (e) => { // 손가락을 떼지 않고 A와 B 사이를 미끄러져도 따라간다
        const b = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-b]'); return b ? BIT[b.dataset.b] : 0;
      };
      pad.addEventListener('pointerdown', (e) => {
        const onD = dpad.contains(e.target); if (!onD && !e.target.closest('[data-b]')) return;
        e.preventDefault(); onFirst(); pad.setPointerCapture(e.pointerId);
        held.set(e.pointerId, onD ? dir(e) : hit(e)); if (onD) onDpad.add(e.pointerId); sync();
      });
      pad.addEventListener('pointermove', (e) => { if (held.has(e.pointerId)) { held.set(e.pointerId, onDpad.has(e.pointerId) ? dir(e) : hit(e)); sync(); } });
      for (const t of ['pointerup', 'pointercancel']) pad.addEventListener(t, (e) => { held.delete(e.pointerId); onDpad.delete(e.pointerId); sync(); });
      pad.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    pollPad() {
      let v = 0, rw = false;
      for (const p of navigator.getGamepads ? navigator.getGamepads() : []) {
        if (!p || !p.connected) continue;
        const b = (i) => p.buttons[i] && p.buttons[i].pressed, x = p.axes[0] || 0, y = p.axes[1] || 0;
        if (b(15) || x > 0.5) v |= 1; if (b(14) || x < -0.5) v |= 2; if (b(12) || y < -0.5) v |= 4; if (b(13) || y > 0.5) v |= 8;
        if (b(0) || b(3)) v |= 16; if (b(1) || b(2)) v |= 32; if (b(8)) v |= 64; if (b(9)) v |= 128; if (b(4)) rw = true;
      }
      this.pad = v; this.rewindPad = rw;
    }
    get mask() { return this.keys | this.touch | this.pad; }
    get rewinding() { return this.rewindKey || this.rewindPad; }
  };
})(globalThis);
