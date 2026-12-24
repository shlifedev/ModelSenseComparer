(function (root) {
  'use strict';

  var params = new URLSearchParams(location.search);
  if (params.get('demo') !== '1') return;

  var app = root.Yeojung.app;
  var demoRoot = document.getElementById('demo-root');
  if (!app || !demoRoot) return;

  demoRoot.hidden = false;
  demoRoot.innerHTML =
    '<div class="demo-banner">' +
      '<div><span class="demo-step-tag" id="demo-step">시연 준비 중</span><div class="demo-caption" id="demo-caption">가짜 손가락으로 모든 동작을 보여드려요</div></div>' +
      '<div class="demo-controls">' +
        '<button class="demo-btn" id="demo-restart" type="button">다시</button>' +
        '<button class="demo-btn" id="demo-exit" type="button">닫기</button>' +
      '</div>' +
    '</div>' +
    '<div class="fake-finger" id="finger-1"></div>' +
    '<div class="fake-finger" id="finger-2"></div>';

  var stepEl = document.getElementById('demo-step');
  var capEl = document.getElementById('demo-caption');
  var f1 = document.getElementById('finger-1');
  var f2 = document.getElementById('finger-2');
  var aborted = false;
  var runId = 0;

  function setCaption(idx, total, text) {
    stepEl.textContent = '시연 ' + idx + ' / ' + total;
    capEl.textContent = text;
  }

  function wait(ms, myRun) {
    return new Promise(function (resolve) {
      setTimeout(function () { resolve(myRun === runId && !aborted); }, ms);
    });
  }

  function setFinger(el, lx, ly, state) {
    el.style.left = lx.toFixed(1) + 'px';
    el.style.top = ly.toFixed(1) + 'px';
    el.classList.toggle('is-down', state === 'down');
    el.classList.toggle('is-hover', state === 'hover');
  }

  function hideFingers() {
    f1.classList.remove('is-down', 'is-hover');
    f2.classList.remove('is-down', 'is-hover');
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
      isPrimary: id === 101
    });
    target.dispatchEvent(ev);
  }

  function animateDrag(target, ptrId, fingerEl, x0, y0, x1, y1, durMs, myRun, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var start = performance.now();
      if (!opts.skipDown) {
        setFinger(fingerEl, x0, y0, 'down');
        dispatchPtr(target, 'pointerdown', ptrId, x0, y0);
      }
      function frame(now) {
        if (myRun !== runId || aborted) { resolve(false); return; }
        var t = Math.min(1, (now - start) / durMs);
        var e = opts.linear ? t : (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
        var x = x0 + (x1 - x0) * e;
        var y = y0 + (y1 - y0) * e;
        setFinger(fingerEl, x, y, 'down');
        dispatchPtr(window, 'pointermove', ptrId, x, y);
        if (t < 1) requestAnimationFrame(frame);
        else {
          if (!opts.skipUp) {
            dispatchPtr(window, 'pointerup', ptrId, x1, y1);
            setFinger(fingerEl, x1, y1, 'hover');
          }
          resolve(true);
        }
      }
      requestAnimationFrame(frame);
    });
  }

  function animatePinch(target, cx, cy, startHalf, endHalf, durMs, myRun) {
    return new Promise(function (resolve) {
      var start = performance.now();
      setFinger(f1, cx - startHalf, cy - 18, 'down');
      setFinger(f2, cx + startHalf, cy + 18, 'down');
      dispatchPtr(target, 'pointerdown', 201, cx - startHalf, cy - 18);
      dispatchPtr(target, 'pointerdown', 202, cx + startHalf, cy + 18);
      function frame(now) {
        if (myRun !== runId || aborted) { resolve(false); return; }
        var t = Math.min(1, (now - start) / durMs);
        var e = Math.sin(t * Math.PI); // spread out then back
        var half = startHalf + (endHalf - startHalf) * e;
        setFinger(f1, cx - half, cy - 18, 'down');
        setFinger(f2, cx + half, cy + 18, 'down');
        dispatchPtr(window, 'pointermove', 201, cx - half, cy - 18);
        dispatchPtr(window, 'pointermove', 202, cx + half, cy + 18);
        if (t < 1) requestAnimationFrame(frame);
        else {
          dispatchPtr(window, 'pointerup', 202, cx + startHalf, cy + 18);
          dispatchPtr(window, 'pointerup', 201, cx - startHalf, cy - 18);
          hideFingers();
          resolve(true);
        }
      }
      requestAnimationFrame(frame);
    });
  }

  async function runDemo(myRun) {
    aborted = false;
    app.resetForVerify();
    var st = app.getState();
    var W = st.viewW, H = st.viewH;
    await wait(550, myRun);
    if (myRun !== runId || aborted) return;

    // 1. Pull-to-refresh on Grid
    setCaption(1, 8, '당겨서 새로고침 (고무줄 저항)');
    if (!(await animateDrag(app.elements.gridScroller, 101, f1, W * 0.5, 190, W * 0.5, 360, 520, myRun))) return;
    await wait(950, myRun);

    // 2. Open photo hero + MID-FLIGHT CATCH & pull down + release back open!
    setCaption(2, 8, '열기 전환 도중에 잡아채서 되돌리기!');
    var tile2 = app.getTileRect('p02');
    setFinger(f1, tile2.cx, tile2.cy, 'down');
    app.openPhoto('p02', false);
    await wait(115, myRun); // catch right mid-flight!
    if (!(await animateDrag(app.elements.pagerViewport, 101, f1, W * 0.5, H * 0.42, W * 0.56, H * 0.65, 420, myRun, { skipUp: true }))) return;
    await wait(140, myRun);
    if (!(await animateDrag(app.elements.pagerViewport, 101, f1, W * 0.56, H * 0.65, W * 0.5, H * 0.36, 320, myRun, { skipDown: true }))) return;
    await wait(700, myRun);

    // 3. Rapid double swipe left (interrupting mid-flight)
    setCaption(3, 8, '빠르게 두 번 넘기기 (중간 낚아채기)');
    if (!(await animateDrag(app.elements.pagerViewport, 101, f1, W * 0.84, H * 0.44, W * 0.16, H * 0.44, 240, myRun))) return;
    await wait(70, myRun);
    if (!(await animateDrag(app.elements.pagerViewport, 101, f1, W * 0.84, H * 0.44, W * 0.14, H * 0.44, 240, myRun))) return;
    await wait(700, myRun);

    // 4. Double-tap zoom & edge pan straight into next photo
    setCaption(4, 8, '두 번 두드려 확대 → 끝까지 밀어 다음 사진');
    setFinger(f1, W * 0.5, H * 0.44, 'down');
    app.toggleDoubleTapZoom(W * 0.5, H * 0.44);
    await wait(450, myRun);
    if (!(await animateDrag(app.elements.pagerViewport, 101, f1, W * 0.88, H * 0.44, W * 0.04, H * 0.44, 580, myRun))) return;
    await wait(240, myRun);
    if (!(await animateDrag(app.elements.pagerViewport, 101, f1, W * 0.88, H * 0.44, W * 0.08, H * 0.44, 420, myRun))) return;
    await wait(650, myRun);

    // 5. Two-finger pinch zoom
    setCaption(5, 8, '두 손가락 확대·축소 (수평·수직 오인 방지)');
    if (!(await animatePinch(app.elements.pagerViewport, W * 0.5, H * 0.44, 44, 132, 980, myRun))) return;
    await wait(550, myRun);

    // 6. Bottom sheet seamless drag -> inner scroll -> drag back down
    setCaption(6, 8, '바텀 시트 3단 + 안쪽 스크롤 매끄러운 연결');
    if (!(await animateDrag(app.elements.sheetScrollViewport, 101, f1, W * 0.5, H - 40, W * 0.5, 18, 920, myRun, { skipUp: true }))) return;
    await wait(320, myRun);
    if (!(await animateDrag(app.elements.sheetScrollViewport, 101, f1, W * 0.5, 18, W * 0.5, H - 36, 980, myRun, { skipDown: true }))) return;
    await wait(520, myRun);

    // 7. Drag down to dismiss
    setCaption(7, 8, '아래로 끌어 원래 칸으로 되돌리기');
    if (!(await animateDrag(app.elements.pagerViewport, 101, f1, W * 0.5, H * 0.38, W * 0.52, H * 0.78, 420, myRun))) return;
    await wait(780, myRun);

    // 8. Long-press reorder + Diary swipe-to-delete + Undo
    setCaption(8, 8, '일기 탭 · 밀어서 삭제하고 되돌리기');
    app.switchTab('diary');
    await wait(480, myRun);
    var firstId = app.elements.diaryList.children[0].getAttribute('data-id');
    var rowEl = app.getRowEl(firstId);
    var rr = rowEl.getBoundingClientRect();
    var ar = app.elements.app.getBoundingClientRect();
    var ry = rr.top - ar.top + rr.height / 2;
    if (!(await animateDrag(rowEl, 101, f1, W * 0.84, ry, W * 0.08, ry, 420, myRun))) return;
    await wait(950, myRun);
    setFinger(f1, W * 0.8, H - 96, 'down');
    app.elements.toastAction.click();
    await wait(500, myRun);
    hideFingers();
    setCaption(8, 8, '시연 완료! 직접 손가락·마우스로 만져 보세요.');
  }

  document.getElementById('demo-restart').addEventListener('click', function () {
    runId++;
    runDemo(runId);
  });
  document.getElementById('demo-exit').addEventListener('click', function () {
    aborted = true;
    hideFingers();
    demoRoot.hidden = true;
  });

  runDemo(++runId);
})(window);
