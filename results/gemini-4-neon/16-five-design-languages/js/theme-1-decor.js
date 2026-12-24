/* Theme 1 Decorative Script — Oscilloscope Bus Trace, Stepped LED Rack Meter & CRT Relay Transition */
(function () {
  'use strict';

  var registry = (window.ThemeDecor = window.ThemeDecor || {});
  var rafId = null;
  var phase = 0;

  function drawScope(canvas, phaseVal) {
    var ctx = canvas.getContext('2d');
    var w = canvas.width;
    var h = canvas.height;
    ctx.fillStyle = '#0A130E';
    ctx.fillRect(0, 0, w, h);

    // Calibration graticule
    ctx.strokeStyle = 'rgba(70, 184, 108, 0.28)';
    ctx.lineWidth = 1;
    for (var x = 20; x < w; x += 20) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();

    // Phosphor waveform
    ctx.strokeStyle = '#82F0A3';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (var px = 0; px < w; px += 2) {
      var y = h / 2 + Math.sin(px * 0.11 + phaseVal) * (h * 0.28) + Math.sin(px * 0.27 - phaseVal * 1.4) * (h * 0.1);
      if (px === 0) ctx.moveTo(px, y); else ctx.lineTo(px, y);
    }
    ctx.stroke();
  }

  function buildLedBarHtml(litCount) {
    var html = '<div class="t1-led-bars">';
    for (var i = 0; i < 12; i++) {
      var cls = i < litCount ? (i >= 9 ? 't1-led-seg warn' : 't1-led-seg on') : 't1-led-seg';
      html += '<span class="' + cls + '"></span>';
    }
    html += '</div>';
    return html;
  }

  registry[1] = {
    mount: function (slots, ctx) {
      // Header miniature oscilloscope readout
      slots.header.innerHTML =
        '<div class="t1-scope-housing">' +
          '<canvas id="t1-mini-scope" width="120" height="34"></canvas>' +
          '<div class="t1-scope-label">CH-A 60Hz<br>BUS 93.2MB/s</div>' +
        '</div>';

      // Left rack LED telemetry unit
      slots.nav.innerHTML =
        '<div class="t1-rack-meter">' +
          '<div>STORAGE BUS // D:</div>' +
          buildLedBarHtml(8) +
          '<div>NET I/O // ACTIVE</div>' +
          buildLedBarHtml(10) +
          '<div id="t1-unit-code">UNIT LOCK: ' + (ctx && ctx.game ? ctx.game.code : 'AV-001') + '</div>' +
        '</div>';

      // Downloads transfer trace strip
      slots.downloads.innerHTML =
        '<div class="t1-dl-graph-box">' +
          '<canvas id="t1-dl-scope" width="520" height="44" style="width:100%;height:44px;display:block;"></canvas>' +
        '</div>';

      var mini = document.getElementById('t1-mini-scope');
      var dlScope = document.getElementById('t1-dl-scope');
      var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (mini) drawScope(mini, 0);
      if (dlScope) drawScope(dlScope, 1.2);

      if (!reduced) {
        var last = 0;
        var tick = function (ts) {
          if (ts - last > 85) {
            phase += 0.35;
            if (mini) drawScope(mini, phase);
            if (dlScope) drawScope(dlScope, phase * 0.8);
            last = ts;
          }
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      }
    },
    onSelectGame: function (game) {
      var unitEl = document.getElementById('t1-unit-code');
      if (unitEl) unitEl.textContent = 'UNIT LOCK: ' + game.code;
    },
    playTransition: function (stage) {
      stage.innerHTML =
        '<div class="t1-relay-flash">' +
          '<div class="t1-relay-line"></div>' +
          '<div class="t1-relay-tag">CH-01 // TEKTRO-94 RELAY SYNC</div>' +
        '</div>';
      setTimeout(function () { stage.innerHTML = ''; }, 380);
    },
    unmount: function () {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }
  };
})();
