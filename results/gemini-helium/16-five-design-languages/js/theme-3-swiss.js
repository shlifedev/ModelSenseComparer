(function () {
  'use strict';

  window.ThemeDecorators = window.ThemeDecorators || {};
  let coordEl = null;
  let onMove = null;

  window.ThemeDecorators[3] = {
    onEnter(ctx) {
      ctx.root.innerHTML = '<div class="t3-grid-lines"></div>';
      coordEl = document.createElement('div');
      coordEl.className = 't3-coord';
      coordEl.textContent = 'GRID 04 · X 0000 / Y 0000';
      ctx.root.appendChild(coordEl);

      onMove = (e) => {
        if (!coordEl) return;
        const x = String(Math.round(e.clientX)).padStart(4, '0');
        const y = String(Math.round(e.clientY)).padStart(4, '0');
        coordEl.textContent = `GRID 04 · X ${x} / Y ${y}`;
      };
      window.addEventListener('pointermove', onMove, { passive: true });
    },

    onLeave(ctx) {
      if (onMove) {
        window.removeEventListener('pointermove', onMove);
        onMove = null;
      }
      coordEl = null;
      ctx.root.innerHTML = '';
    },

    renderTransition(overlay) {
      overlay.innerHTML =
        '<div class="t3-bar t3-b1"></div>' +
        '<div class="t3-bar t3-b2"></div>' +
        '<div class="t3-bar t3-b3"></div>' +
        '<div class="t3-bar t3-b4"></div>';
      return { swapAt: 210, duration: 600 };
    },

    onInteraction() {},
    onStateChange() {}
  };
})();
