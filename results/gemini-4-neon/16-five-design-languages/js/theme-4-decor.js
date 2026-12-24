/* Theme 4 Decorative Script — Kinetic Exhibition Index Counter & Swiss Curtain Slab Transition */
(function () {
  'use strict';

  var registry = (window.ThemeDecor = window.ThemeDecor || {});

  registry[4] = {
    mount: function (slots, ctx) {
      var idx = ctx && typeof ctx.gameIndex === 'number' ? ctx.gameIndex + 1 : 1;
      var padded = idx < 10 ? '0' + idx : String(idx);
      slots.header.innerHTML =
        '<div class="t4-exhibition-mark">' +
          '<span id="t4-big-num" class="t4-exhibition-num">' + padded + '</span>' +
          '<span class="t4-exhibition-cap">OF 48<br>SELECTED</span>' +
        '</div>';
    },
    onSelectGame: function (game, idx) {
      var el = document.getElementById('t4-big-num');
      if (el) {
        var n = idx + 1;
        el.textContent = n < 10 ? '0' + n : String(n);
      }
    },
    playTransition: function (stage) {
      stage.innerHTML =
        '<div class="t4-curtain-wrap">' +
          '<div class="t4-slab t4-slab-1">04</div>' +
          '<div class="t4-slab t4-slab-2"></div>' +
          '<div class="t4-slab t4-slab-3"></div>' +
        '</div>';
      setTimeout(function () { stage.innerHTML = ''; }, 500);
    },
    unmount: function () {}
  };
})();
