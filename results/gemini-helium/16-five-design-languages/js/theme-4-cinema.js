(function () {
  'use strict';

  window.ThemeDecorators = window.ThemeDecorators || {};
  let tcEl = null;
  let onScroll = null;

  function formatTC(scrollY) {
    const frames = Math.floor(scrollY / 24);
    const ff = String(frames % 24).padStart(2, '0');
    const ss = String(Math.floor(frames / 24) % 60).padStart(2, '0');
    const mm = String(Math.floor(frames / 1440)).padStart(2, '0');
    return `REEL 04 · 00:${mm}:${ss}:${ff}`;
  }

  window.ThemeDecorators[4] = {
    onEnter(ctx) {
      ctx.root.innerHTML = '<div class="t4-sprocket-rail"></div>';
      tcEl = document.createElement('div');
      tcEl.className = 't4-timecode';
      tcEl.textContent = formatTC(window.scrollY || 0);
      ctx.root.appendChild(tcEl);

      onScroll = () => {
        if (tcEl) tcEl.textContent = formatTC(window.scrollY || 0);
      };
      window.addEventListener('scroll', onScroll, { passive: true });
    },

    onLeave(ctx) {
      if (onScroll) {
        window.removeEventListener('scroll', onScroll);
        onScroll = null;
      }
      tcEl = null;
      ctx.root.innerHTML = '';
    },

    renderTransition(overlay) {
      overlay.innerHTML =
        '<div class="t4-gate-top"></div>' +
        '<div class="t4-gate-bot"></div>' +
        '<div class="t4-reel-mark">REEL 04</div>';
      return { swapAt: 200, duration: 560 };
    },

    onInteraction() {},
    onStateChange() {}
  };
})();
