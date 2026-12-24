(function (root) {
  'use strict';

  var params = new URLSearchParams(location.search);
  if (params.get('inspect') !== '1') return;

  var app = root.Yeojung.app;
  var inspectRoot = document.getElementById('inspect-root');
  if (!app || !inspectRoot) return;

  inspectRoot.hidden = false;
  inspectRoot.innerHTML =
    '<canvas class="inspect-trail" id="inspect-trail"></canvas>' +
    '<aside class="inspect-panel" aria-label="제스처 물리 상태 모니터">' +
      '<div class="inspect-head"><span>INSPECT</span><span id="ins-motion" class="inspect-badge">SPRING</span></div>' +
      '<div class="inspect-row"><span class="inspect-k">state</span><span class="inspect-v" id="ins-state">idle</span></div>' +
      '<div class="inspect-row"><span class="inspect-k">axis / ptr</span><span class="inspect-v" id="ins-axis">none / 0</span></div>' +
      '<div class="inspect-row"><span class="inspect-k">mode / idx</span><span class="inspect-v" id="ins-mode">closed / 0</span></div>' +
      '<div class="inspect-vector-box">' +
        '<svg viewBox="-26 -26 52 52" width="44" height="44">' +
          '<circle cx="0" cy="0" r="22" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>' +
          '<line x1="-22" y1="0" x2="22" y2="0" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>' +
          '<line x1="0" y1="-22" x2="0" y2="22" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>' +
          '<line id="ins-vec" x1="0" y1="0" x2="0" y2="0" stroke="#ff9f68" stroke-width="2.4" stroke-linecap="round"/>' +
          '<circle id="ins-vec-dot" cx="0" cy="0" r="2.6" fill="#ffbe91"/>' +
        '</svg>' +
        '<div>' +
          '<div class="inspect-row"><span class="inspect-k">vx</span><span class="inspect-v" id="ins-vx">0</span></div>' +
          '<div class="inspect-row"><span class="inspect-k">vy</span><span class="inspect-v" id="ins-vy">0</span></div>' +
          '<div class="inspect-row"><span class="inspect-k">|v|</span><span class="inspect-v" id="ins-spd">0 px/s</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="inspect-springs" id="ins-springs"></div>' +
      '<div class="inspect-row" style="margin-top:6px"><span class="inspect-k">frame</span><span class="inspect-v" id="ins-fps">60 fps · 16.6ms</span></div>' +
      '<canvas class="inspect-spark" id="ins-spark" width="200" height="30"></canvas>' +
    '</aside>';

  var elMotion = document.getElementById('ins-motion');
  var elState = document.getElementById('ins-state');
  var elAxis = document.getElementById('ins-axis');
  var elMode = document.getElementById('ins-mode');
  var elVec = document.getElementById('ins-vec');
  var elVecDot = document.getElementById('ins-vec-dot');
  var elVx = document.getElementById('ins-vx');
  var elVy = document.getElementById('ins-vy');
  var elSpd = document.getElementById('ins-spd');
  var elSprings = document.getElementById('ins-springs');
  var elFps = document.getElementById('ins-fps');
  var sparkCanvas = document.getElementById('ins-spark');
  var sparkCtx = sparkCanvas.getContext('2d');
  var trailCanvas = document.getElementById('inspect-trail');
  var trailCtx = trailCanvas.getContext('2d');

  var trailPoints = [];

  function resizeTrail() {
    var r = inspectRoot.getBoundingClientRect();
    trailCanvas.width = Math.max(1, Math.round(r.width));
    trailCanvas.height = Math.max(1, Math.round(r.height));
  }
  resizeTrail();
  window.addEventListener('resize', resizeTrail);

  window.addEventListener('pointermove', function (e) {
    var r = inspectRoot.getBoundingClientRect();
    trailPoints.push({ x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now(), id: e.pointerId });
    if (trailPoints.length > 60) trailPoints.shift();
  }, { passive: true });

  function fmt(n) { return (Math.round(n * 10) / 10).toFixed(1); }

  app.setInspectActive(true);
  app.addFrameHook(function (now) {
    var st = app.getState();
    elMotion.textContent = st.reducedMotion ? 'REDUCED' : 'SPRING';
    elMotion.classList.toggle('is-reduced', st.reducedMotion);
    elState.textContent = st.gestureState;
    elAxis.textContent = st.lockedAxis + ' / ' + st.pointerCount;
    elMode.textContent = st.heroMode + ' / #' + (st.currentIndex + 1);

    var speed = Math.hypot(st.vx, st.vy);
    var mag = Math.min(20, speed / 90);
    var ang = Math.atan2(st.vy, st.vx);
    var tx = speed > 5 ? Math.cos(ang) * mag : 0;
    var ty = speed > 5 ? Math.sin(ang) * mag : 0;
    elVec.setAttribute('x2', tx.toFixed(1));
    elVec.setAttribute('y2', ty.toFixed(1));
    elVecDot.setAttribute('cx', tx.toFixed(1));
    elVecDot.setAttribute('cy', ty.toFixed(1));
    elVx.textContent = Math.round(st.vx);
    elVy.textContent = Math.round(st.vy);
    elSpd.textContent = Math.round(speed) + ' px/s';

    elSprings.innerHTML =
      '<div class="inspect-row"><span class="inspect-k">hero y/s</span><span class="inspect-v">' + fmt(st.hero.ty) + ' / ' + st.hero.scale.toFixed(2) + '</span></div>' +
      '<div class="inspect-row"><span class="inspect-k">pager ζ' + st.pager.zeta.toFixed(2) + '</span><span class="inspect-v">' + fmt(st.pager.offset) + ' → ' + fmt(st.pager.target) + '</span></div>' +
      '<div class="inspect-row"><span class="inspect-k">zoom s</span><span class="inspect-v">' + st.zoom.scale.toFixed(2) + '× (' + fmt(st.zoom.panX) + ',' + fmt(st.zoom.panY) + ')</span></div>' +
      '<div class="inspect-row"><span class="inspect-k">sheet y/in</span><span class="inspect-v">' + Math.round(st.sheet.y) + ' / ' + Math.round(st.sheet.innerScrollY) + '</span></div>' +
      '<div class="inspect-row"><span class="inspect-k">ptr pull</span><span class="inspect-v">' + fmt(st.ptr.pull) + (st.ptr.refreshing ? ' ↻' : '') + '</span></div>';

    var hist = st.frameMsHistory;
    var avgMs = hist.length ? hist.reduce(function (a, b) { return a + b; }, 0) / hist.length : 16.6;
    var fps = Math.min(120, Math.round(1000 / Math.max(1, avgMs)));
    elFps.textContent = fps + 'fps · ' + st.frameMs.toFixed(1) + 'ms';

    // Sparkline
    var sw = sparkCanvas.width, sh = sparkCanvas.height;
    sparkCtx.clearRect(0, 0, sw, sh);
    sparkCtx.strokeStyle = 'rgba(255,255,255,0.16)';
    sparkCtx.beginPath();
    var line16 = sh - (16.6 / 40) * sh;
    sparkCtx.moveTo(0, line16); sparkCtx.lineTo(sw, line16);
    sparkCtx.stroke();

    if (hist.length > 1) {
      sparkCtx.strokeStyle = '#7ee787';
      sparkCtx.lineWidth = 1.5;
      sparkCtx.beginPath();
      hist.forEach(function (ms, i) {
        var x = (i / Math.max(1, hist.length - 1)) * sw;
        var y = sh - Math.min(1, ms / 40) * (sh - 4) - 2;
        if (i === 0) sparkCtx.moveTo(x, y);
        else sparkCtx.lineTo(x, y);
      });
      sparkCtx.stroke();
    }

    // Touch trail fade
    trailCtx.clearRect(0, 0, trailCanvas.width, trailCanvas.height);
    var cutoff = now - 520;
    while (trailPoints.length && trailPoints[0].t < cutoff) trailPoints.shift();
    for (var p = 0; p < trailPoints.length; p++) {
      var pt = trailPoints[p];
      var age = (now - pt.t) / 520;
      trailCtx.fillStyle = 'rgba(255, 159, 104,' + (0.65 * (1 - age)).toFixed(2) + ')';
      trailCtx.beginPath();
      trailCtx.arc(pt.x, pt.y, 4 * (1 - age * 0.5), 0, Math.PI * 2);
      trailCtx.fill();
    }
  });
})(window);
