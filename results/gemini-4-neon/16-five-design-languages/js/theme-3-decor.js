/* Theme 3 Decorative Script — Coordinate Perimeter Rulers, Live Hairline Crosshair & Plotter Sweep */
(function () {
  'use strict';

  var registry = (window.ThemeDecor = window.ThemeDecor || {});
  var moveHandler = null;

  registry[3] = {
    mount: function (slots, ctx) {
      // Coordinate perimeter rulers + hairline crosshair
      var cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
      var topHtml = '<div class="t3-ruler-top">' + cols.map(function (c) { return '<span>' + c + '</span>'; }).join('') + '</div>';
      var rows = '';
      for (var i = 1; i <= 10; i++) {
        rows += '<span>' + (i < 10 ? '0' + i : i) + '</span>';
      }
      var leftHtml = '<div class="t3-ruler-left">' + rows + '</div>';
      slots.bg.innerHTML =
        topHtml + leftHtml +
        '<div id="t3-cx" class="t3-crosshair-x" style="top:180px"></div>' +
        '<div id="t3-cy" class="t3-crosshair-y" style="left:320px"></div>';

      slots.header.innerHTML =
        '<div id="t3-coord-badge" class="t3-coord-badge">X: 0320mm · Y: 0180mm · SCALE 1:50</div>';

      slots.nav.innerHTML =
        '<div class="t3-title-block-meta">' +
          '<div><span>SHEET NO.</span>A1-048</div>' +
          '<div><span>PROJECTION</span>ORTHO</div>' +
          '<div><span>SELECTED</span><strong id="t3-tb-code">' + (ctx && ctx.game ? ctx.game.code : 'AV-001') + '</strong></div>' +
          '<div><span>REVISION</span>REV.2026</div>' +
        '</div>';

      var cxEl = document.getElementById('t3-cx');
      var cyEl = document.getElementById('t3-cy');
      var badgeEl = document.getElementById('t3-coord-badge');

      moveHandler = function (e) {
        if (cxEl) cxEl.style.top = e.clientY + 'px';
        if (cyEl) cyEl.style.left = e.clientX + 'px';
        if (badgeEl) {
          var xm = String(Math.round(e.clientX)).padStart(4, '0');
          var ym = String(Math.round(e.clientY)).padStart(4, '0');
          badgeEl.textContent = 'X: ' + xm + 'mm · Y: ' + ym + 'mm · SCALE 1:50';
        }
      };
      window.addEventListener('mousemove', moveHandler, { passive: true });
    },
    onSelectGame: function (game) {
      var tb = document.getElementById('t3-tb-code');
      if (tb) tb.textContent = game.code;
    },
    playTransition: function (stage) {
      stage.innerHTML =
        '<div class="t3-plotter-sweep">' +
          '<div class="t3-plotter-bar"></div>' +
          '<div class="t3-plotter-label">DWG-03 // CYANOTYPE EXPOSURE</div>' +
        '</div>';
      setTimeout(function () { stage.innerHTML = ''; }, 440);
    },
    unmount: function () {
      if (moveHandler) {
        window.removeEventListener('mousemove', moveHandler);
        moveHandler = null;
      }
    }
  };
})();
