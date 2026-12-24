(function (S) {
  'use strict';

  const U = S.utils;
  const K = S.KEYS;
  const C = S.CONFIG;

  class InputSystem {
    constructor() {
      this.keys = new Set();
      this.virtualHeld = { left: false, right: false, up: false, down: false };
      this.mouseX = 0;
      this.mouseY = 0;
      this.mouseMoved = false;

      // Rolling buffered actions: { action, ttl, maxTtl, heldByCutscene, src, queuedAt }
      this.buffer = [];
      this.onDebugToggle = null;
      this.onAnyHumanInput = null;
      this.onSkipRequest = null;
      this.onAudioUnlock = null;

      this._boundKeyDown = (e) => this._handleKeyDown(e);
      this._boundKeyUp = (e) => this._handleKeyUp(e);
      this._boundMouseDown = (e) => this._handleMouseDown(e);
      this._boundContextMenu = (e) => e.preventDefault();
      this._boundBlur = () => this.keys.clear();
    }

    attach(target) {
      this.target = target;
      window.addEventListener('keydown', this._boundKeyDown, { passive: false });
      window.addEventListener('keyup', this._boundKeyUp);
      target.addEventListener('mousedown', this._boundMouseDown);
      target.addEventListener('contextmenu', this._boundContextMenu);
      window.addEventListener('blur', this._boundBlur);
    }

    detach() {
      window.removeEventListener('keydown', this._boundKeyDown);
      window.removeEventListener('keyup', this._boundKeyUp);
      if (this.target) {
        this.target.removeEventListener('mousedown', this._boundMouseDown);
        this.target.removeEventListener('contextmenu', this._boundContextMenu);
      }
      window.removeEventListener('blur', this._boundBlur);
    }

    _triggerHuman() {
      if (this.onAudioUnlock) this.onAudioUnlock();
      if (this.onAnyHumanInput) this.onAnyHumanInput();
    }

    _matches(code, list) {
      return list.indexOf(code) !== -1;
    }

    _handleKeyDown(e) {
      const code = e.code;

      if (this._matches(code, K.DEBUG)) {
        e.preventDefault();
        if (!e.repeat && this.onDebugToggle) this.onDebugToggle();
        return;
      }

      if (
        this._matches(code, K.JUMP) ||
        this._matches(code, K.UP) ||
        this._matches(code, K.DOWN) ||
        this._matches(code, K.LEFT) ||
        this._matches(code, K.RIGHT)
      ) {
        e.preventDefault();
      }

      this._triggerHuman();

      if (e.repeat) return;
      this.keys.add(code);

      if (this._matches(code, K.SKIP) && this.onSkipRequest) {
        if (this.onSkipRequest(code)) return;
      }

      if (this._matches(code, K.ATTACK)) this.push('ATTACK', 'human');
      else if (this._matches(code, K.PARRY)) this.push('PARRY', 'human');
      else if (this._matches(code, K.DODGE)) this.push('DODGE', 'human');
      else if (this._matches(code, K.ULT)) this.push('ULT', 'human');
      else if (this._matches(code, K.JUMP)) this.push('JUMP', 'human');
    }

    _handleKeyUp(e) {
      this.keys.delete(e.code);
    }

    _handleMouseDown(e) {
      if (e.target.closest && e.target.closest('.hud-controls, .overlay-card, button')) return;
      this._triggerHuman();
      if (e.button === 0) this.push('ATTACK', 'human');
      else if (e.button === 2) this.push('PARRY', 'human');
      else if (e.button === 1) {
        e.preventDefault();
        this.push('DODGE', 'human');
      }
    }

    push(action, src, customMs) {
      const maxTtl = (customMs || C.INPUT_BUFFER_MS) / 1000;
      // Refresh existing same action to avoid spam flooding while preserving order
      const existing = this.buffer.find((b) => b.action === action);
      if (existing) {
        existing.ttl = Math.max(existing.ttl, maxTtl);
        existing.maxTtl = Math.max(existing.maxTtl, maxTtl);
        existing.src = src || 'human';
        return;
      }
      this.buffer.push({
        action,
        ttl: maxTtl,
        maxTtl,
        heldByCutscene: false,
        src: src || 'human',
        queuedAt: performance.now(),
      });
      if (this.buffer.length > 6) this.buffer.shift();
    }

    setVirtualMove(dx, dy) {
      this.virtualHeld.left = dx < -0.15;
      this.virtualHeld.right = dx > 0.15;
      this.virtualHeld.up = dy < -0.15;
      this.virtualHeld.down = dy > 0.15;
    }

    clearVirtualMove() {
      this.virtualHeld.left = false;
      this.virtualHeld.right = false;
      this.virtualHeld.up = false;
      this.virtualHeld.down = false;
    }

    isHeld(list, vKey) {
      if (vKey && this.virtualHeld[vKey]) return true;
      for (let i = 0; i < list.length; i++) {
        if (this.keys.has(list[i])) return true;
      }
      return false;
    }

    getMoveAxis() {
      let x = 0, y = 0;
      if (this.isHeld(K.LEFT, 'left')) x -= 1;
      if (this.isHeld(K.RIGHT, 'right')) x += 1;
      if (this.isHeld(K.UP, 'up')) y -= 1;
      if (this.isHeld(K.DOWN, 'down')) y += 1;
      return { x, y };
    }

    jumpHeld() {
      return this.isHeld(K.JUMP, null);
    }

    // Freeze / hold buffered inputs during non-interactive phase transitions!
    // Inputs buffered before or during the transition persist and fire on the first playable frame.
    tick(realDt, inCutscene) {
      for (let i = this.buffer.length - 1; i >= 0; i--) {
        const b = this.buffer[i];
        if (inCutscene) {
          b.heldByCutscene = true;
          b.maxTtl = Math.max(b.maxTtl, C.INPUT_HOLD_CUTSCENE_MS / 1000);
          b.ttl = Math.max(b.ttl, 0.22); // Keep alive until control returns!
        } else {
          b.ttl -= realDt;
          if (b.ttl <= 0) this.buffer.splice(i, 1);
        }
      }
    }

    has(action) {
      return this.buffer.some((b) => b.action === action);
    }

    consume(action) {
      const idx = this.buffer.findIndex((b) => b.action === action);
      if (idx === -1) return null;
      return this.buffer.splice(idx, 1)[0];
    }

    consumeAny(actions) {
      for (let i = 0; i < this.buffer.length; i++) {
        if (actions.indexOf(this.buffer[i].action) !== -1) {
          return this.buffer.splice(i, 1)[0];
        }
      }
      return null;
    }

    clearBuffer() {
      this.buffer.length = 0;
    }

    snapshot() {
      return this.buffer.map((b) => ({
        action: b.action,
        ms: Math.max(0, Math.round(b.ttl * 1000)),
        held: b.heldByCutscene,
      }));
    }
  }

  S.InputSystem = InputSystem;
})(window.Solvex = window.Solvex || {});
