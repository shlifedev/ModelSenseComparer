(function (root) {
  'use strict';

  var params = new URLSearchParams(location.search);
  if (params.get('verify') !== '1') return;

  var app = root.Yeojung.app;
  var verifyRoot = document.getElementById('verify-root');
  if (!app || !verifyRoot) return;

  verifyRoot.hidden = false;
  verifyRoot.classList.add('is-running');
  verifyRoot.innerHTML = '<div class="verify-card"><div class="verify-head"><div class="verify-title">자동 검증 실행 중…</div><div class="verify-summary" id="v-prog">0 / 10</div></div></div>';

  var checks = [];
  window.__verify = { done: false, checks: [] };

  function wait(ms) {
    return new Promise(function (r) { setTimeout(r, ms); });
  }

  function nextFrames(n) {
    return new Promise(function (resolve) {
      var left = n || 2;
      function step() {
        if (--left <= 0) resolve();
        else requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }

  function dispatchPtr(target, type, id, lx, ly) {
    var c = app.localToClient(lx, ly);
    var ev = new PointerEvent(type, {
      pointerId: id,
      clientX: c.x,
      clientY: c.y,
      bubbles: true,
      cancelable: true,
      pointerType: 'touch',
      isPrimary: id === 1 || id === 11
    });
    target.dispatchEvent(ev);
  }

  async function drag(target, ptrId, x0, y0, x1, y1, steps, stepMs, opts) {
    opts = opts || {};
    if (!opts.skipDown) dispatchPtr(target, 'pointerdown', ptrId, x0, y0);
    for (var i = 1; i <= steps; i++) {
      var t = i / steps;
      var x = x0 + (x1 - x0) * t;
      var y = y0 + (y1 - y0) * t;
      dispatchPtr(window, 'pointermove', ptrId, x, y);
      await wait(stepMs || 14);
    }
    if (!opts.skipUp) dispatchPtr(window, 'pointerup', ptrId, x1, y1);
  }

  /**
   * Monitors consecutive rAF frames for NaN values or absurd position/velocity teleports.
   */
  function createMonitor(selector) {
    var samples = [];
    var prev = null;
    var maxPosJump = 0;
    var maxVelJump = 0;
    var hasNaN = false;

    function hook(now) {
      var st = app.getState();
      var val = selector(st);
      if (isNaN(val.pos) || (val.vel !== undefined && isNaN(val.vel))) {
        hasNaN = true;
      }
      if (prev && (now - prev.t) > 0) {
        var dp = Math.abs(val.pos - prev.pos);
        // Ignore intentional rebase jumps flagged via val.rebaseable
        if (!val.rebaseable && dp > maxPosJump) maxPosJump = dp;
        if (val.vel !== undefined && prev.vel !== undefined) {
          var dv = Math.abs(val.vel - prev.vel);
          if (dv > maxVelJump) maxVelJump = dv;
        }
      }
      prev = { pos: val.pos, vel: val.vel, t: now };
      samples.push(val);
    }

    app.addFrameHook(hook);
    return {
      stop: function () {
        app.removeFrameHook(hook);
        return { samples: samples, maxPosJump: maxPosJump, maxVelJump: maxVelJump, hasNaN: hasNaN };
      }
    };
  }

  function record(name, pass, measured, expected) {
    checks.push({ name: name, pass: !!pass, measured: String(measured), expected: String(expected) });
    var p = document.getElementById('v-prog');
    if (p) p.textContent = checks.length + ' / 10';
  }

  async function runAll() {
    await nextFrames(4);
    var st0 = app.getState();
    var W = st0.viewW, H = st0.viewH;

    // 1. 열다가 중간에 잡아 닫기
    {
      app.resetForVerify();
      await nextFrames(3);
      app.openPhoto('p02', false);
      await wait(70); // mid-flight!
      var midMode = app.getState().heroMode;
      var midTy = app.getState().hero.ty;
      var mon = createMonitor(function (s) {
        return { pos: s.hero.ty, vel: s.hero.vy, scale: s.hero.scale, mode: s.heroMode };
      });
      await drag(app.elements.pagerViewport, 1, W * 0.5, H * 0.42, W * 0.5, H * 0.78, 8, 16);
      await wait(620);
      var res = mon.stop();
      var endMode = app.getState().heroMode;
      var pass = midMode === 'opening' && endMode === 'closed' && !res.hasNaN && res.maxPosJump < 240;
      record(
        '열다가 중간에 잡아 닫기',
        pass,
        'mid=' + midMode + '(' + Math.round(midTy) + 'px), end=' + endMode + ', maxΔ=' + Math.round(res.maxPosJump) + 'px',
        'mid=opening, end=closed, Δ<240px'
      );
    }

    // 2. 빠르게 두 번 넘기기
    {
      app.resetForVerify();
      app.openPhoto('p01', false);
      await wait(520);
      var idxStart = app.getState().currentIndex;
      var mon2 = createMonitor(function (s) {
        // Track continuous unwrapped slide coordinate (idx * step - offset)
        return { pos: s.currentIndex * (W + 18) - s.pager.offset, vel: s.pager.velocity };
      });
      await drag(app.elements.pagerViewport, 2, W * 0.85, H * 0.44, W * 0.14, H * 0.44, 5, 12);
      await wait(45); // grab mid-flight!
      await drag(app.elements.pagerViewport, 2, W * 0.85, H * 0.44, W * 0.12, H * 0.44, 5, 12);
      await wait(520);
      var res2 = mon2.stop();
      var idxEnd = app.getState().currentIndex;
      var pass2 = (idxEnd - idxStart) >= 2 && !res2.hasNaN && res2.maxPosJump < W * 0.8;
      record(
        '빠르게 두 번 넘기기',
        pass2,
        'idx ' + idxStart + '→' + idxEnd + ', maxΔ=' + Math.round(res2.maxPosJump) + 'px',
        'Δidx≥2, 연속 이동, Δ<' + Math.round(W * 0.8) + 'px'
      );
    }

    // 3. 시트를 끌다가 안쪽 스크롤로 넘어가기
    {
      app.resetForVerify();
      app.openPhoto('p04', false);
      await wait(520);
      var mon3 = createMonitor(function (s) {
        return { pos: s.sheet.y - s.sheet.innerScrollY };
      });
      var y0 = app.getState().sheet.y;
      // One single continuous upward stroke lifting sheet from peek through full straight into inner scroll!
      await drag(app.elements.sheetScrollViewport, 3, W * 0.5, H - 38, W * 0.5, 16, 22, 14, { skipUp: true });
      var st3 = app.getState();
      var res3 = mon3.stop();
      var pass3 = st3.sheet.y <= st3.sheet.detentY.full + 4 && st3.sheet.innerScrollY > 20 && !res3.hasNaN && res3.maxPosJump < 160;
      record(
        '시트 끌다가 안쪽 스크롤 전환',
        pass3,
        'sheetY ' + Math.round(y0) + '→' + Math.round(st3.sheet.y) + ', inner=' + Math.round(st3.sheet.innerScrollY) + 'px, maxΔ=' + Math.round(res3.maxPosJump) + 'px',
        'full 도달 + inner>20px, Δ<160px'
      );
    }

    // 4. 안쪽 스크롤 끝에서 시트로 내려오기
    {
      var st4Init = app.getState();
      var mon4 = createMonitor(function (s) {
        return { pos: s.sheet.y - s.sheet.innerScrollY };
      });
      // Release finger? Start continuous downward stroke from current scrolled position!
      await drag(app.elements.sheetScrollViewport, 3, W * 0.5, 16, W * 0.5, H - 28, 22, 14, { skipDown: true });
      await wait(480);
      var st4 = app.getState();
      var res4 = mon4.stop();
      var pass4 = st4Init.sheet.innerScrollY > 20 && st4.sheet.innerScrollY <= 1 && st4.sheet.y > st4Init.sheet.y + 180 && !res4.hasNaN && res4.maxPosJump < 180;
      record(
        '안쪽 스크롤 끝에서 시트 하강',
        pass4,
        'inner ' + Math.round(st4Init.sheet.innerScrollY) + '→' + Math.round(st4.sheet.innerScrollY) + 'px, sheetY→' + Math.round(st4.sheet.y) + ', maxΔ=' + Math.round(res4.maxPosJump) + 'px',
        'inner→0 + 시트 하강, Δ<180px'
      );
    }

    // 5. 아래로 끌다 놓는 속도로 복귀·닫기 분기
    {
      app.resetForVerify();
      app.openPhoto('p03', false);
      await wait(520);
      // Slow short drag (100px over ~360ms) -> snaps back open
      await drag(app.elements.pagerViewport, 5, W * 0.5, H * 0.36, W * 0.5, H * 0.47, 15, 24);
      await wait(50);
      var slowReleaseMode = app.getState().heroMode;
      var slowTy = Math.round(app.getState().hero.ty);
      await wait(450);
      var afterSlow = app.getState().heroMode;
      // Fast short flick (150px over ~32ms) -> dismisses!
      await drag(app.elements.pagerViewport, 6, W * 0.5, H * 0.36, W * 0.5, H * 0.55, 4, 8);
      await wait(560);
      var afterFlick = app.getState().heroMode;
      var pass5 = (afterSlow === 'open' || afterSlow === 'opening') && afterFlick === 'closed';
      record(
        '놓는 속도 기반 복귀·닫기 분기',
        pass5,
        '느림=' + afterSlow + '(mid:' + slowReleaseMode + ',' + slowTy + '), 빠름=' + afterFlick,
        '느림=open, 빠름=closed'
      );
    }

    // 6. 스크롤로 원래 칸이 화면 밖일 때 닫기
    {
      app.resetForVerify();
      app.openPhoto('p02', false);
      await wait(500);
      app.elements.gridScroller.scrollTop = 1800; // scroll p02 completely offscreen!
      await nextFrames(2);
      var rectOff = app.getTileRect('p02');
      var mon6 = createMonitor(function (s) {
        return { pos: s.hero.ty, vel: s.hero.vy };
      });
      app.closePhoto(0, 120);
      await wait(620);
      var res6 = mon6.stop();
      var end6 = app.getState().heroMode;
      var pass6 = (!rectOff || !rectOff.visible) && end6 === 'closed' && !res6.hasNaN && res6.maxPosJump < 220;
      record(
        '화면 밖 칸으로 자연스럽게 닫기',
        pass6,
        'offscreen=' + (!rectOff || !rectOff.visible) + ', end=' + end6 + ', maxΔ=' + Math.round(res6.maxPosJump) + 'px',
        'offscreen=true, end=closed, Δ<220px'
      );
    }

    // 7. 확대 후 끝까지 밀어 다음 사진 넘기기
    {
      app.resetForVerify();
      app.openPhoto('p05', false);
      await wait(520);
      var idx7a = app.getState().currentIndex;
      app.toggleDoubleTapZoom(W * 0.5, H * 0.42);
      await wait(450);
      var zoomedScale = app.getState().zoom.scale;
      // Pan hard left across overflow boundary to pull next slide in
      await drag(app.elements.pagerViewport, 7, W * 0.94, H * 0.42, W * 0.02, H * 0.42, 8, 12);
      await wait(60);
      await drag(app.elements.pagerViewport, 7, W * 0.92, H * 0.42, W * 0.02, H * 0.42, 6, 10);
      await wait(520);
      var idx7b = app.getState().currentIndex;
      var pass7 = zoomedScale > 2.0 && idx7b > idx7a;
      record(
        '확대 후 끝까지 밀어 다음 사진',
        pass7,
        'scale=' + zoomedScale.toFixed(2) + '×, idx ' + idx7a + '→' + idx7b,
        'scale>2.0×, 다음 사진 이동'
      );
    }

    // 8. 두 손가락 확대 중 수평·수직 오인 방지
    {
      app.resetForVerify();
      app.openPhoto('p06', false);
      await wait(520);
      var idx8a = app.getState().currentIndex;
      var vp = app.elements.pagerViewport;
      dispatchPtr(vp, 'pointerdown', 11, W * 0.4, H * 0.42);
      dispatchPtr(vp, 'pointerdown', 12, W * 0.6, H * 0.42);
      var midState = '';
      for (var i = 1; i <= 8; i++) {
        var dx = i * 10;
        var dy = i * 4;
        dispatchPtr(window, 'pointermove', 11, W * 0.4 - dx, H * 0.42 + dy);
        dispatchPtr(window, 'pointermove', 12, W * 0.6 + dx, H * 0.42 + dy);
        if (i === 4) midState = app.getState().gestureState;
        await wait(16);
      }
      var peakScale = app.getState().zoom.scale;
      dispatchPtr(window, 'pointerup', 12, W * 0.6 + 80, H * 0.42 + 32);
      dispatchPtr(window, 'pointerup', 11, W * 0.4 - 80, H * 0.42 + 32);
      await wait(240);
      var st8 = app.getState();
      var pass8 = midState === 'photo-pinch' && peakScale > 1.3 && st8.currentIndex === idx8a && st8.heroMode === 'open';
      record(
        '두 손가락 확대 중 오인 방지',
        pass8,
        'state=' + midState + ', scale=' + peakScale.toFixed(2) + '×, idx유지=' + (st8.currentIndex === idx8a) + ', mode=' + st8.heroMode,
        'photo-pinch, scale>1.3×, 페이지·닫힘 없음'
      );
    }

    // 9. 길게 눌러 순서 바꾸기 + 가장자리 자동 스크롤
    {
      app.resetForVerify();
      await nextFrames(3);
      var beforeOrder = app.getState().photoOrder.slice(0, 12).join(',');
      var rect9 = app.getTileRect('p01');
      dispatchPtr(app.getTileEl('p01'), 'pointerdown', 9, rect9.cx, rect9.cy);
      await wait(440); // trigger 340ms long-press!
      var lifted = app.getState().reorder.active;
      var scBefore = app.getState().gridScrollTop;
      // Drag across neighbor & park inside bottom auto-scroll edge zone!
      await drag(app.elements.photoGrid, 9, rect9.cx, rect9.cy, W * 0.5, H - 34, 8, 22, { skipDown: true, skipUp: true });
      await wait(480); // let auto-scroll run
      dispatchPtr(window, 'pointerup', 9, W * 0.5, H - 34);
      await wait(160);
      var st9 = app.getState();
      var afterOrder = st9.photoOrder.slice(0, 12).join(',');
      var pass9 = lifted && beforeOrder !== afterOrder && st9.gridScrollTop > scBefore + 40;
      record(
        '길게 눌러 순서 바꾸기·자동 스크롤',
        pass9,
        'lift=' + lifted + ', 순서변경=' + (beforeOrder !== afterOrder) + ', scroll ' + Math.round(scBefore) + '→' + Math.round(st9.gridScrollTop),
        'lift=true, 순서 변경, scrollTop 증가'
      );
    }

    // 10. 일기 옆으로 밀어 지우기 및 되돌리기
    {
      app.resetForVerify();
      app.switchTab('diary');
      await wait(240);
      var targetId = app.elements.diaryList.children[0].getAttribute('data-id');
      var rowEl = app.getRowEl(targetId);
      var rr = rowEl.getBoundingClientRect();
      var ar = app.elements.app.getBoundingClientRect();
      var ry = rr.top - ar.top + rr.height / 2;
      await drag(rowEl, 10, W * 0.85, ry, W * 0.08, ry, 7, 16);
      await wait(180);
      var delAfter = app.getState().deletedCount;
      var toastOpen = app.getState().toast.open;
      app.elements.toastAction.click();
      await wait(220);
      var delRestored = app.getState().deletedCount;
      var pass10 = delAfter === 1 && toastOpen && delRestored === 0;
      record(
        '일기 밀어 지우기 및 되돌리기',
        pass10,
        '삭제=' + delAfter + ', toast=' + toastOpen + ', 복구후=' + delRestored,
        '삭제=1, toast=true, 복구후=0'
      );
    }

    // External network request sanity check (bonus line in console & summary)
    var extReqs = 0;
    try {
      extReqs = performance.getEntriesByType('resource').filter(function (r) {
        return /^https?:\/\//i.test(r.name) && r.name.indexOf(location.origin) !== 0;
      }).length;
    } catch (e) {}

    window.__verify = {
      done: true,
      externalRequests: extReqs,
      checks: checks
    };

    renderResults(extReqs);
  }

  function renderResults(extReqs) {
    var passCount = checks.filter(function (c) { return c.pass; }).length;
    var allPass = passCount === checks.length;
    verifyRoot.classList.remove('is-running');
    verifyRoot.innerHTML =
      '<div class="verify-card">' +
        '<div class="verify-head">' +
          '<div class="verify-title">자동 검증 결과 · 외부 요청 ' + extReqs + '건</div>' +
          '<div class="verify-summary ' + (allPass ? 'all-pass' : 'has-fail') + '">' + passCount + ' / ' + checks.length + ' PASS</div>' +
        '</div>' +
        '<table class="verify-table">' +
          '<thead><tr><th>#</th><th>시나리오</th><th>결과</th><th>측정값 / 기대값</th></tr></thead>' +
          '<tbody>' +
            checks.map(function (c, i) {
              return '<tr>' +
                '<td class="mono">' + (i + 1) + '</td>' +
                '<td>' + c.name + '</td>' +
                '<td class="' + (c.pass ? 'v-pass' : 'v-fail') + '">' + (c.pass ? 'PASS' : 'FAIL') + '</td>' +
                '<td class="mono">' + c.measured + '<br><span style="opacity:.6">기대: ' + c.expected + '</span></td>' +
              '</tr>';
            }).join('') +
          '</tbody>' +
        '</table>' +
        '<button class="verify-close" id="v-close" type="button">닫고 직접 조작하기</button>' +
      '</div>';

    document.getElementById('v-close').addEventListener('click', function () {
      verifyRoot.hidden = true;
    });
  }

  runAll();
})(window);
