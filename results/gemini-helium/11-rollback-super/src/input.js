(function (root) {
  'use strict';

  const RBF = (root.RBF = root.RBF || {});
  const { BTN } = RBF.C;

  // Convert raw input bitmask into facing-relative numpad direction (1..9)
  // facing = +1 (facing right), -1 (facing left)
  function inputToNumpad(mask, facing) {
    const rawL = (mask & BTN.LEFT) !== 0;
    const rawR = (mask & BTN.RIGHT) !== 0;
    const up = (mask & BTN.UP) !== 0;
    const down = (mask & BTN.DOWN) !== 0;

    let fwd = facing === 1 ? rawR && !rawL : rawL && !rawR;
    let back = facing === 1 ? rawL && !rawR : rawR && !rawL;

    if (up && down) {
      return fwd ? 6 : back ? 4 : 5;
    }
    if (up) return fwd ? 9 : back ? 7 : 8;
    if (down) return fwd ? 3 : back ? 1 : 2;
    return fwd ? 6 : back ? 4 : 5;
  }

  function isDown(n) {
    return n === 1 || n === 2 || n === 3;
  }
  function isFwd(n) {
    return n === 3 || n === 6 || n === 9;
  }
  function isBack(n) {
    return n === 1 || n === 4 || n === 7;
  }
  function isDF(n) {
    return n === 3;
  }
  function isDB(n) {
    return n === 1;
  }

  // Matches ordered stages backward through ring-ordered direction array `hist` (newest at index hist.length - 1).
  // Generous arcade tolerances: gaps between stage transitions up to `maxGap`, total span up to `maxSpan`.
  function matchSequence(hist, predicates, maxSpan, maxGap) {
    let idx = hist.length - 1;
    if (idx < 0) return false;
    const newest = idx;

    let stage = predicates.length - 1;
    let lastMatch = newest;

    while (idx >= 0 && stage >= 0) {
      if (newest - idx > maxSpan) return false;
      const n = hist[idx];
      if (predicates[stage](n)) {
        if (stage < predicates.length - 1 && lastMatch - idx > maxGap) {
          return false;
        }
        lastMatch = idx;
        stage--;
      } else if (stage < predicates.length - 1 && lastMatch - idx > maxGap) {
        return false;
      }
      idx--;
    }
    return stage < 0;
  }

  // Forgiving fighting-game motion checks (dirHistory is oldest..newest numpad integers)
  function hasDoubleQCF(hist) {
    // 236236 with diagonal forgiveness
    return matchSequence(
      hist,
      [isDown, (n) => isDF(n) || isFwd(n), isFwd, isDown, (n) => isDF(n) || isFwd(n), isFwd],
      34,
      10
    );
  }

  function hasDP(hist) {
    // Classic 623 (+ forgiving 6123 / rapid 626 shortcut) without falsely stealing walk-forward -> QCF (236)!
    const len = hist.length;
    if (len < 3) return false;
    const last = hist[len - 1];
    // If ending cleanly on down-forward (3), prefer DP!
    if (isDF(last) && matchSequence(hist, [isFwd, isDown, isDF], 16, 8)) {
      return true;
    }
    // If ending on pure forward (6) after a deliberate clean 2 -> 3 -> 6 quarter-circle, treat as QCF instead!
    if (last === 6 && matchSequence(hist, [isDown, isDF, (n) => n === 6], 12, 6)) {
      return false;
    }
    // Tight 6 -> 2 -> 6 shortcut (missing diagonal, <= 6 frames)
    const last8 = hist.slice(Math.max(0, len - 8));
    if (matchSequence(last8, [isFwd, isDown, (n) => n === 6], 6, 4)) {
      return true;
    }
    return false;
  }

  function hasQCF(hist) {
    // 2 -> (3 optional) -> 6
    const ok = matchSequence(hist, [isDown, isFwd], 18, 12);
    if (!ok) return false;
    const tail = hist.slice(Math.max(0, hist.length - 6));
    return tail.some((n) => n === 6 || n === 3 || n === 9);
  }

  function hasHCF(hist) {
    // 4 -> 2 -> 6 forgiving
    return matchSequence(hist, [isBack, isDown, isFwd], 24, 12);
  }

  function hasQCB(hist) {
    // 2 -> (1 optional) -> 4
    const ok = matchSequence(hist, [isDown, isBack], 18, 12);
    if (!ok) return false;
    const tail = hist.slice(Math.max(0, hist.length - 6));
    return tail.some((n) => n === 4 || n === 1 || n === 7);
  }

  // Forward / Backward double-tap dash check: 6 -> 5 -> 6 (or 4 -> 5 -> 4)
  function hasDash(hist, dir) {
    const target = dir === 1 ? isFwd : isBack;
    const neutral = (n) => n === 5;
    if (hist.length < 3) return false;
    // Current frame must be pressing target
    if (!target(hist[hist.length - 1])) return false;
    // Previous frame must not already be target (rising edge)
    if (target(hist[hist.length - 2])) return false;
    return matchSequence(hist, [target, neutral, target], 13, 8);
  }

  // Live keyboard mapping helper (returns bitmasks for P1 and P2)
  function createKeyboardTracker() {
    const down = new Set();

    function onKeyDown(e) {
      const code = e.code;
      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space'
      ) {
        e.preventDefault();
      }
      down.add(code);
    }

    function onKeyUp(e) {
      down.delete(e.code);
    }

    function clear() {
      down.clear();
    }

    function readP1() {
      let m = 0;
      if (down.has('KeyA')) m |= BTN.LEFT;
      if (down.has('KeyD')) m |= BTN.RIGHT;
      if (down.has('KeyW')) m |= BTN.UP;
      if (down.has('KeyS')) m |= BTN.DOWN;
      if (down.has('KeyJ')) m |= BTN.LIGHT;
      if (down.has('KeyK')) m |= BTN.MEDIUM;
      if (down.has('KeyL')) m |= BTN.HEAVY;
      if (down.has('KeyI')) m |= BTN.THROW;
      if (down.has('KeyU')) m |= BTN.SUPER;
      return m;
    }

    function readP2() {
      let m = 0;
      if (down.has('ArrowLeft')) m |= BTN.LEFT;
      if (down.has('ArrowRight')) m |= BTN.RIGHT;
      if (down.has('ArrowUp')) m |= BTN.UP;
      if (down.has('ArrowDown')) m |= BTN.DOWN;
      if (down.has('KeyZ') || down.has('Numpad4')) m |= BTN.LIGHT;
      if (down.has('KeyX') || down.has('Numpad5')) m |= BTN.MEDIUM;
      if (down.has('KeyC') || down.has('Numpad6')) m |= BTN.HEAVY;
      if (down.has('KeyV') || down.has('Numpad8')) m |= BTN.THROW;
      if (down.has('KeyB') || down.has('Numpad7') || down.has('Numpad0')) m |= BTN.SUPER;
      return m;
    }

    return { onKeyDown, onKeyUp, clear, readP1, readP2, isDown: (c) => down.has(c) };
  }

  RBF.Input = {
    inputToNumpad,
    hasDoubleQCF,
    hasDP,
    hasQCF,
    hasQCB,
    hasHCF,
    hasDash,
    createKeyboardTracker,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { Input: RBF.Input };
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
