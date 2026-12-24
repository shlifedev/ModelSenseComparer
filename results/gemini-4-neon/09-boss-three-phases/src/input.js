// Input manager & transition-safe InputBuffer
// Key requirement: inputs pressed right before a cutscene/transition remain buffered
// and execute seamlessly on the exact frame player control returns.

const BUFFER_TTL = 0.22; // 220ms responsive action buffer

class InputManager {
  constructor() {
    this.keys = new Set();
    this.justPressed = new Set();
    this.buffer = []; // Array of { action, ttl, latched, pressedAt }
    this.frozen = false; // True during transitions: freezes TTL of pre-transition buffered inputs!
    this.virtualFrame = null; // Used by ?demo=1 AI (exact same action pipeline)
    this.lastConsumed = null; // Telemetry for F3 debug overlay
    this.time = 0;

    // Bindings
    this.actionMap = {
      jump: ['Space', 'KeyW', 'ArrowUp'],
      attack: ['KeyJ', 'KeyZ'],
      dodge: ['ShiftLeft', 'ShiftRight', 'KeyK', 'KeyX'],
      parry: ['KeyL', 'KeyC'],
      special: ['KeyU', 'KeyE', 'KeyQ', 'KeyV'],
      restart: ['KeyR'],
      skip: ['Space', 'Escape', 'Enter'],
    };
  }

  attachDOM(targetWindow, canvas) {
    this._onKeyDown = (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'F3'].includes(e.code)) {
        e.preventDefault();
      }
      const isRepeat = e.repeat || this.keys.has(e.code);
      this.keys.add(e.code);
      if (!isRepeat) {
        this.justPressed.add(e.code);
        this._queueFromKey(e.code);
      }
    };

    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    this._onBlur = () => {
      this.keys.clear();
    };

    this._onMouseDown = (e) => {
      if (e.target !== canvas) return;
      e.preventDefault();
      if (e.button === 0) {
        this.justPressed.add('MouseLeft');
        this.queueAction('attack');
      } else if (e.button === 2) {
        this.justPressed.add('MouseRight');
        this.queueAction('parry');
      }
    };

    this._onContextMenu = (e) => {
      if (e.target === canvas) e.preventDefault();
    };

    targetWindow.addEventListener('keydown', this._onKeyDown, { passive: false });
    targetWindow.addEventListener('keyup', this._onKeyUp);
    targetWindow.addEventListener('blur', this._onBlur);
    targetWindow.addEventListener('mousedown', this._onMouseDown);
    targetWindow.addEventListener('contextmenu', this._onContextMenu);
  }

  detachDOM(targetWindow) {
    if (!this._onKeyDown) return;
    targetWindow.removeEventListener('keydown', this._onKeyDown);
    targetWindow.removeEventListener('keyup', this._onKeyUp);
    targetWindow.removeEventListener('blur', this._onBlur);
    targetWindow.removeEventListener('mousedown', this._onMouseDown);
    targetWindow.removeEventListener('contextmenu', this._onContextMenu);
  }

  _queueFromKey(code) {
    for (const action of ['parry', 'dodge', 'special', 'attack', 'jump']) {
      if (this.actionMap[action].includes(code)) {
        this.queueAction(action);
      }
    }
  }

  queueAction(action, customTTL) {
    const ttl = customTTL || BUFFER_TTL;
    // Refresh existing entry of same action or push new
    const existing = this.buffer.find((b) => b.action === action);
    if (existing) {
      existing.ttl = Math.max(existing.ttl, ttl);
      existing.pressedAt = this.time;
      if (this.frozen) existing.latched = true;
    } else {
      this.buffer.push({
        action,
        ttl,
        latched: this.frozen,
        pressedAt: this.time,
      });
    }
    // Keep buffer bounded & fresh (at most 3 queued actions)
    if (this.buffer.length > 3) {
      this.buffer.shift();
    }
  }

  // Freeze / latch all unexpired buffered inputs when entering a seamless transition
  freezeForTransition() {
    this.frozen = true;
    for (const item of this.buffer) {
      item.latched = true;
      item.ttl = Math.max(item.ttl, BUFFER_TTL);
    }
  }

  // Release freeze the exact frame gameplay resumes: latched inputs now execute immediately!
  unfreezeFromTransition() {
    this.frozen = false;
    for (const item of this.buffer) {
      // Give latched inputs a crisp execution window so frame-1 pickup never misses
      if (item.latched) {
        item.ttl = Math.max(item.ttl, 0.16);
      }
    }
  }

  setVirtualFrame(frame) {
    this.virtualFrame = frame;
    if (!frame) return;
    if (frame.parry) this.queueAction('parry');
    if (frame.dodge) this.queueAction('dodge');
    if (frame.special) this.queueAction('special');
    if (frame.attack) this.queueAction('attack');
    if (frame.jump) this.queueAction('jump');
  }

  update(dt) {
    this.time += dt;
    if (!this.frozen) {
      for (let i = this.buffer.length - 1; i >= 0; i--) {
        this.buffer[i].ttl -= dt;
        if (this.buffer[i].ttl <= 0) {
          this.buffer.splice(i, 1);
        }
      }
    }
  }

  clearJustPressed() {
    this.justPressed.clear();
  }

  isKeyDown(code) {
    return this.keys.has(code);
  }

  wasKeyPressed(code) {
    return this.justPressed.has(code);
  }

  wasAnyHumanActionKeyPressed() {
    for (const code of this.justPressed) {
      if (
        code === 'KeyA' || code === 'KeyD' || code === 'KeyW' || code === 'KeyS' ||
        code === 'ArrowLeft' || code === 'ArrowRight' || code === 'ArrowUp' || code === 'ArrowDown' ||
        code === 'KeyJ' || code === 'KeyK' || code === 'KeyL' || code === 'KeyU' ||
        code === 'KeyZ' || code === 'KeyX' || code === 'KeyC' || code === 'Space' ||
        code === 'ShiftLeft' || code === 'ShiftRight' || code === 'MouseLeft' || code === 'MouseRight'
      ) {
        return true;
      }
    }
    return false;
  }

  hasBuffered(action) {
    return this.buffer.some((b) => b.action === action && b.ttl > 0);
  }

  consume(action) {
    const idx = this.buffer.findIndex((b) => b.action === action && b.ttl > 0);
    if (idx >= 0) {
      const item = this.buffer.splice(idx, 1)[0];
      this.lastConsumed = {
        action: item.action,
        wasLatched: item.latched,
        consumedAt: this.time,
      };
      return true;
    }
    return false;
  }

  getMoveAxes() {
    if (this.virtualFrame) {
      return {
        x: this.virtualFrame.moveX || 0,
        y: this.virtualFrame.moveY || 0,
      };
    }
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    return { x, y };
  }

  isJumpHeld() {
    if (this.virtualFrame) return !!this.virtualFrame.jumpHeld;
    return this.keys.has('Space') || this.keys.has('KeyW') || this.keys.has('ArrowUp');
  }

  getDebugSnapshot() {
    return {
      frozen: this.frozen,
      items: this.buffer.map((b) => ({
        action: b.action,
        ttlMs: Math.round(b.ttl * 1000),
        latched: b.latched,
      })),
      lastConsumed: this.lastConsumed,
    };
  }
}

module.exports = { InputManager, BUFFER_TTL };
