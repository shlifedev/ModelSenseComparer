// Keyboard input manager supporting both 1P vs CPU and non-overlapping 2P Local same-keyboard play.
// Translates held keys into pure 7-bit fighting-game input bitmasks.

import {
  IN_LEFT,
  IN_RIGHT,
  IN_UP,
  IN_DOWN,
  IN_L,
  IN_M,
  IN_H,
  cleanSOCD,
} from '../core/constants.js';

const PREVENT_DEFAULT_CODES = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
]);

export class InputManager {
  constructor(onFirstGesture = null) {
    this.keys = new Set();
    this.mode = '1p'; // '1p' | '2p' | 'demo'
    this.onFirstGesture = onFirstGesture;
    this.gestureFired = false;

    this.handleKeyDown = (e) => {
      if (this.onFirstGesture && !this.gestureFired) {
        this.gestureFired = true;
        this.onFirstGesture();
      }
      // Allow typing inside inputs if any exist (except sliders)
      if (e.target && (e.target.tagName === 'TEXTAREA' || e.target.type === 'text')) return;
      if (PREVENT_DEFAULT_CODES.has(e.code)) {
        e.preventDefault();
      }
      this.keys.add(e.code);
    };

    this.handleKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    this.handleBlur = () => {
      this.keys.clear();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.handleKeyDown);
      window.addEventListener('keyup', this.handleKeyUp);
      window.addEventListener('blur', this.handleBlur);
    }
  }

  setMode(mode) {
    this.mode = mode;
  }

  samplePlayer(playerIndex) {
    const k = this.keys;
    let bits = 0;

    if (playerIndex === 0) {
      // P1 movement: WASD
      if (k.has('KeyA')) bits |= IN_LEFT;
      if (k.has('KeyD')) bits |= IN_RIGHT;
      if (k.has('KeyW')) bits |= IN_UP;
      if (k.has('KeyS')) bits |= IN_DOWN;

      // P1 attacks: F/G/H (and V/B/N), Throw shortcut R/T
      if (k.has('KeyF') || k.has('KeyV')) bits |= IN_L;
      if (k.has('KeyG') || k.has('KeyB')) bits |= IN_M;
      if (k.has('KeyH') || k.has('KeyN')) bits |= IN_H;
      if (k.has('KeyR') || k.has('KeyT')) bits |= IN_L | IN_M;

      // In 1P vs CPU mode, also allow comfortable right-hand J/K/L + U for P1!
      if (this.mode === '1p') {
        if (k.has('KeyJ')) bits |= IN_L;
        if (k.has('KeyK')) bits |= IN_M;
        if (k.has('KeyL')) bits |= IN_H;
        if (k.has('KeyU')) bits |= IN_L | IN_M;
      }
    } else {
      // P2 movement: Arrow keys (zero overlap with P1!)
      if (k.has('ArrowLeft')) bits |= IN_LEFT;
      if (k.has('ArrowRight')) bits |= IN_RIGHT;
      if (k.has('ArrowUp')) bits |= IN_UP;
      if (k.has('ArrowDown')) bits |= IN_DOWN;

      // P2 attacks: J/K/L OR Comma/Period/Slash OR Numpad 1/2/3, Throw shortcut U/O/Numpad0
      if (k.has('KeyJ') || k.has('Comma') || k.has('Numpad1')) bits |= IN_L;
      if (k.has('KeyK') || k.has('Period') || k.has('Numpad2')) bits |= IN_M;
      if (k.has('KeyL') || k.has('Slash') || k.has('Numpad3')) bits |= IN_H;
      if (k.has('KeyU') || k.has('KeyO') || k.has('Numpad0')) bits |= IN_L | IN_M;
    }

    return cleanSOCD(bits);
  }
}
