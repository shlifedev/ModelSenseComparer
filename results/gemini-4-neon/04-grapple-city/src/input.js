// Unified Keyboard + Mouse (Pointer Lock + fallback drag look) + Standard Gamepad API input.

export class InputManager {
  constructor(domElement, callbacks = {}) {
    this.dom = domElement;
    this.callbacks = callbacks;
    this.keys = new Set();
    this.mouseButtons = new Set();
    this.pointerLocked = false;
    this.dragging = false;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.gamepadConnected = false;

    this._prevGpRestart = false;
    this._prevGpMenu = false;
    this._prevGpF3 = false;

    this._bindEvents();
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'F3') {
        e.preventDefault();
        this.callbacks.onToggleTelemetry?.();
        return;
      }
      if (e.code === 'Tab' || e.code === 'Escape') {
        if (e.code === 'Tab') e.preventDefault();
        this.callbacks.onToggleMenu?.();
        return;
      }
      if (e.code === 'KeyR' && !e.repeat) {
        this.callbacks.onRestart?.();
      }
      if (e.code === 'KeyM' && !e.repeat) {
        this.callbacks.onToggleMute?.();
      }
      if (e.code === 'KeyH' && !e.repeat) {
        this.callbacks.onToggleHelp?.();
      }
      this.keys.add(e.code);
      this.callbacks.onUserGesture?.();
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseButtons.clear();
      this.dragging = false;
    });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.dom;
      this.callbacks.onPointerLockChange?.(this.pointerLocked);
    });

    this.dom.addEventListener('mousedown', (e) => {
      this.callbacks.onUserGesture?.();
      this.mouseButtons.add(e.button);
      if (!this.pointerLocked && this.callbacks.shouldRequestPointerLock?.()) {
        try {
          this.dom.requestPointerLock?.();
        } catch { /* fallback to drag look */ }
      }
      if (e.button === 0 || e.button === 2) {
        this.dragging = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      this.mouseButtons.delete(e.button);
      if (this.mouseButtons.size === 0) this.dragging = false;
    });

    this.dom.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('mousemove', (e) => {
      if (this.pointerLocked || this.dragging) {
        const sens = 0.0024;
        this.lookDeltaX += e.movementX * sens;
        this.lookDeltaY += e.movementY * sens;
      }
    });

    window.addEventListener('gamepadconnected', () => {
      this.gamepadConnected = true;
    });
    window.addEventListener('gamepaddisconnected', () => {
      this.gamepadConnected = false;
    });
  }

  requestPointerLock() {
    try {
      this.dom.requestPointerLock?.();
    } catch { /* ignore */ }
  }

  exitPointerLock() {
    try {
      if (document.pointerLockElement) document.exitPointerLock?.();
    } catch { /* ignore */ }
  }

  /**
   * Poll keyboard, mouse, and active Standard Gamepad into a unified control frame.
   */
  poll(dt, isSwinging = false) {
    let moveX = 0;
    let moveZ = 0;

    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ -= 1;

    let grapple = this.mouseButtons.has(0) || this.keys.has('KeyE');
    let reel = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || (isSwinging && this.mouseButtons.has(2));
    let jump = this.keys.has('Space');
    let dash = this.keys.has('KeyQ') || this.keys.has('KeyF') || (!isSwinging && this.mouseButtons.has(2));
    let dive = this.keys.has('KeyC') || this.keys.has('ControlLeft') || this.keys.has('ControlRight');

    let lookX = this.lookDeltaX;
    let lookY = this.lookDeltaY;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;

    // Poll Gamepad API (Standard Gamepad layout)
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let activePad = null;
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i].connected) {
        activePad = pads[i];
        break;
      }
    }
    this.gamepadConnected = !!activePad;

    if (activePad) {
      const deadzone = (v, dz = 0.14) => {
        if (Math.abs(v) < dz) return 0;
        const s = (Math.abs(v) - dz) / (1 - dz);
        return Math.sign(v) * s * s; // smooth quadratic response curve
      };

      const lx = deadzone(activePad.axes[0] || 0);
      const ly = deadzone(activePad.axes[1] || 0);
      if (Math.abs(lx) > 0 || Math.abs(ly) > 0) {
        moveX = Math.max(-1, Math.min(1, moveX + lx));
        moveZ = Math.max(-1, Math.min(1, moveZ - ly));
      }

      const rx = deadzone(activePad.axes[2] || 0, 0.12);
      const ry = deadzone(activePad.axes[3] || 0, 0.12);
      lookX += rx * 2.75 * dt;
      lookY += ry * 2.1 * dt;

      const btn = (idx) => !!(activePad.buttons[idx] && (activePad.buttons[idx].pressed || activePad.buttons[idx].value > 0.35));

      if (btn(7) || btn(5)) grapple = true;      // RT / RB: Grapple
      if (btn(6)) reel = true;                    // LT: Reel-in
      if (btn(0)) jump = true;                    // A / Cross: Jump / Swing-Launch / Wall-Kick
      if (btn(2) || btn(4)) dash = true;          // X / Square / LB: Air Dash
      if (btn(1)) dive = true;                    // B / Circle: Dive / Roll

      const gpRestart = btn(3) || btn(8);         // Y / Back: Restart
      if (gpRestart && !this._prevGpRestart) this.callbacks.onRestart?.();
      this._prevGpRestart = gpRestart;

      const gpMenu = btn(9);                      // Start: Menu
      if (gpMenu && !this._prevGpMenu) this.callbacks.onToggleMenu?.();
      this._prevGpMenu = gpMenu;

      const gpF3 = btn(12) && btn(13);            // D-pad combo or optional
      this._prevGpF3 = gpF3;
    }

    return { moveX, moveZ, lookX, lookY, grapple, reel, jump, dash, dive };
  }
}
