(function () {
  'use strict';

  window.ThemeDecorators = window.ThemeDecorators || {};
  let readoutEl = null;
  let onMove = null;

  window.ThemeDecorators[5] = {
    onEnter(ctx) {
      const ruler = document.createElement('div');
      ruler.className = 't5-ruler-top';
      ruler.innerHTML = ['A','B','C','D','E','F','G','H'].map(c => `<span>${c}</span>`).join('');
      const compass = document.createElement('div');
      compass.className = 't5-compass';
      readoutEl = document.createElement('div');
      readoutEl.className = 't5-cursor-readout';
      readoutEl.textContent = 'SCALE 1:100 · X:0mm Y:0mm';
      ctx.root.innerHTML = '';
      ctx.root.appendChild(ruler);
      ctx.root.appendChild(compass);
      ctx.root.appendChild(readoutEl);

      onMove = (e) => {
        if (!readoutEl) return;
        const mmX = Math.round(e.clientX * 0.264);
        const mmY = Math.round(e.clientY * 0.264);
        readoutEl.textContent = `SCALE 1:100 · X:${mmX}mm Y:${mmY}mm`;
      };
      window.addEventListener('pointermove', onMove, { passive: true });
    },

    onLeave(ctx) {
      if (onMove) {
        window.removeEventListener('pointermove', onMove);
        onMove = null;
      }
      readoutEl = null;
      ctx.root.innerHTML = '';
    },

    renderTransition(overlay) {
      overlay.innerHTML =
        '<div class="t5-exposure"></div>' +
        '<div class="t5-axis-h"></div>' +
        '<div class="t5-axis-v"></div>';
      return { swapAt: 210, duration: 580 };
    },

    onInteraction() {},
    onStateChange() {}
  };
})();
