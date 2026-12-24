(function () {
  'use strict';

  window.ThemeDecorators = window.ThemeDecorators || {};

  window.ThemeDecorators[2] = {
    onEnter(ctx) {
      ctx.root.innerHTML = [
        '<div class="t2-reg-mark t2-reg-tl"></div>',
        '<div class="t2-reg-mark t2-reg-tr"></div>',
        '<div class="t2-reg-mark t2-reg-bl"></div>',
        '<div class="t2-reg-mark t2-reg-br"></div>'
      ].join('');
    },

    onLeave(ctx) {
      ctx.root.innerHTML = '';
    },

    renderTransition(overlay) {
      overlay.innerHTML =
        '<div class="t2-fold t2-fold-l"></div>' +
        '<div class="t2-fold t2-fold-r"></div>' +
        '<div class="t2-masthead-flash">한국게임신보</div>';
      return { swapAt: 200, duration: 560 };
    },

    onInteraction(type) {
      if (type === 'launch') {
        const mark = document.querySelector('.t2-reg-tr');
        if (mark) {
          mark.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 280 });
        }
      }
    },

    onStateChange() {}
  };
})();
