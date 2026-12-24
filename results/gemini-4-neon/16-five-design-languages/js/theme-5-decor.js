/* Theme 5 Decorative Script — Terminal Clock/TTY Readout, Blinking Block Cursor & Raster Redraw Transition */
(function () {
  'use strict';

  var registry = (window.ThemeDecor = window.ThemeDecor || {});
  var timerId = null;

  function formatTime() {
    var d = new Date();
    var p = function (n) { return n < 10 ? '0' + n : String(n); };
    return 'TTY0 // ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()) + ' KST';
  }

  registry[5] = {
    mount: function (slots) {
      slots.header.innerHTML = '<div id="t5-clock" class="t5-clock-strip">' + formatTime() + '</div>';
      slots.footer.innerHTML = '<span>PROMPT: READY<span class="t5-cursor"></span></span>';
      timerId = setInterval(function () {
        var el = document.getElementById('t5-clock');
        if (el) el.textContent = formatTime();
      }, 1000);
    },
    playTransition: function (stage) {
      stage.innerHTML =
        '<div class="t5-raster-redraw">' +
          '<div class="t5-raster-msg">VT-COMMANDER // REDRAWING 80x25 BUFFER...</div>' +
        '</div>';
      setTimeout(function () { stage.innerHTML = ''; }, 340);
    },
    unmount: function () {
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
    }
  };
})();
