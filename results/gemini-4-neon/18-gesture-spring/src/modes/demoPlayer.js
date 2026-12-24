// ?demo=1 Automated Fake-Finger Choreographed Showcase:
// Drives real synthetic PointerEvents through the app with 1 or 2 visible translucent fingers,
// demonstrating every interaction including mid-flight transition catches!

function _demoSleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function _demoNextFrame() {
  return new Promise((r) => requestAnimationFrame(r));
}

export class DemoPlayer {
  constructor(app) {
    this.app = app;
    this.running = false;
    this.paused = false;
    this.aborted = false;
    this._runToken = 0;

    this._mountUI();
  }

  _mountUI() {
    this.layerEl = document.createElement('div');
    this.layerEl.className = 'demo-layer';
    this.layerEl.innerHTML = `
      <div class="demo-banner">
        <div class="demo-banner-top">
          <span class="demo-pill-tag">DEMO</span>
          <span class="demo-caption">시연 준비 중…</span>
        </div>
        <div class="demo-controls">
          <button type="button" class="demo-ctrl-btn" data-act="pause">일시정지</button>
          <button type="button" class="demo-ctrl-btn" data-act="restart">처음부터</button>
          <button type="button" class="demo-ctrl-btn" data-act="stop">종료</button>
        </div>
      </div>
      <div class="demo-finger" data-finger="1"><span class="demo-finger-ring"></span></div>
      <div class="demo-finger" data-finger="2"><span class="demo-finger-ring"></span></div>
    `;
    this.app.appEl.appendChild(this.layerEl);
    document.body.classList.add('has-demo');

    this.captionEl = this.layerEl.querySelector('.demo-caption');
    this.finger1 = this.layerEl.querySelector('[data-finger="1"]');
    this.finger2 = this.layerEl.querySelector('[data-finger="2"]');
    this.pauseBtn = this.layerEl.querySelector('[data-act="pause"]');

    this.layerEl.querySelector('.demo-controls').addEventListener('click', (e) => {
      e.stopPropagation();
      const btn = e.target.closest?.('.demo-ctrl-btn');
      if (!btn) return;
      const act = btn.dataset.act;
      if (act === 'pause') {
        this.paused = !this.paused;
        this.pauseBtn.textContent = this.paused ? '계속' : '일시정지';
      } else if (act === 'restart') {
        this.stop();
        setTimeout(() => this.start(), 80);
      } else if (act === 'stop') {
        this.stop();
        this.layerEl.classList.add('is-hidden');
        document.body.classList.remove('has-demo');
      }
    });

    // Real user touch gracefully pauses demo so they can take control immediately
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (!this.running || this.paused) return;
        if (!e.isTrusted) return;
        if (e.target.closest?.('.demo-banner')) return;
        this.paused = true;
        this.pauseBtn.textContent = '계속';
        this._setCaption('직접 조작 중 — 일시정지됨 (계속을 눌러 재개)');
        this._hideFingers();
      },
      true
    );
  }

  _setCaption(text) {
    if (this.captionEl) this.captionEl.textContent = text;
  }

  _showFinger(el, x, y, pressed) {
    el.style.opacity = '1';
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    el.classList.toggle('is-pressed', pressed);
  }

  _hideFingers() {
    [this.finger1, this.finger2].forEach((el) => {
      el.style.opacity = '0';
      el.classList.remove('is-pressed');
    });
  }

  async _waitIfPaused(token) {
    while (this.paused && this._runToken === token && !this.aborted) {
      await _demoSleep(80);
    }
    if (this._runToken !== token || this.aborted) throw new Error('demo-aborted');
  }

  async _pause(ms, token) {
    const start = performance.now();
    while (performance.now() - start < ms) {
      await this._waitIfPaused(token);
      await _demoSleep(25);
    }
  }

  _appToClient(ax, ay) {
    const r = this.app.appEl.getBoundingClientRect();
    return { cx: r.left + ax, cy: r.top + ay };
  }

  _dispatch(type, ax, ay, pointerId = 901, targetOverride = null) {
    const { cx, cy } = this._appToClient(ax, ay);
    const target =
      type === 'pointerdown'
        ? targetOverride || document.elementFromPoint(cx, cy) || this.app.appEl
        : window;
    const ev = new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId,
      pointerType: 'touch',
      isPrimary: pointerId === 901,
      clientX: cx,
      clientY: cy,
      button: 0,
      buttons: type === 'pointerup' ? 0 : 1,
    });
    target.dispatchEvent(ev);
  }

  async _tap(ax, ay, token, targetOverride = null) {
    await this._waitIfPaused(token);
    this._showFinger(this.finger1, ax, ay, false);
    await this._pause(90, token);
    this._showFinger(this.finger1, ax, ay, true);
    this._dispatch('pointerdown', ax, ay, 901, targetOverride);
    await this._pause(55, token);
    this._dispatch('pointerup', ax, ay, 901);
    this._showFinger(this.finger1, ax, ay, false);
  }

  async _drag(x0, y0, x1, y1, durationMs, token, { holdStartMs = 0, holdEndMs = 0, ease = 'smooth', targetOverride = null } = {}) {
    await this._waitIfPaused(token);
    this._showFinger(this.finger1, x0, y0, false);
    await this._pause(60, token);
    this._showFinger(this.finger1, x0, y0, true);
    this._dispatch('pointerdown', x0, y0, 901, targetOverride);
    if (holdStartMs > 0) await this._pause(holdStartMs, token);

    const start = performance.now();
    let curX = x0;
    let curY = y0;
    while (true) {
      await this._waitIfPaused(token);
      const t = Math.min(1, (performance.now() - start) / Math.max(16, durationMs));
      const p = ease === 'linear' ? t : ease === 'flick' ? t * t : t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      curX = x0 + (x1 - x0) * p;
      curY = y0 + (y1 - y0) * p;
      this._showFinger(this.finger1, curX, curY, true);
      this._dispatch('pointermove', curX, curY, 901);
      if (t >= 1) break;
      await _demoNextFrame();
    }

    if (holdEndMs > 0) await this._pause(holdEndMs, token);
    this._dispatch('pointerup', curX, curY, 901);
    this._showFinger(this.finger1, curX, curY, false);
  }

  async _pinch(centerX, centerY, startSpread, endSpread, panDx, panDy, durationMs, token) {
    await this._waitIfPaused(token);
    const s1x = centerX - startSpread * 0.5;
    const s2x = centerX + startSpread * 0.5;
    this._showFinger(this.finger1, s1x, centerY, true);
    this._showFinger(this.finger2, s2x, centerY, true);
    this._dispatch('pointerdown', s1x, centerY, 901, this.app.detailView.stageEl);
    this._dispatch('pointerdown', s2x, centerY, 902, this.app.detailView.stageEl);

    const start = performance.now();
    let f1x = s1x, f1y = centerY, f2x = s2x, f2y = centerY;
    while (true) {
      await this._waitIfPaused(token);
      const t = Math.min(1, (performance.now() - start) / durationMs);
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const spread = startSpread + (endSpread - startSpread) * e;
      const mx = centerX + panDx * e;
      const my = centerY + panDy * e;
      f1x = mx - spread * 0.5;
      f1y = my;
      f2x = mx + spread * 0.5;
      f2y = my;
      this._showFinger(this.finger1, f1x, f1y, true);
      this._showFinger(this.finger2, f2x, f2y, true);
      this._dispatch('pointermove', f1x, f1y, 901);
      this._dispatch('pointermove', f2x, f2y, 902);
      if (t >= 1) break;
      await _demoNextFrame();
    }

    await this._pause(220, token);
    this._dispatch('pointerup', f2x, f2y, 902);
    this._dispatch('pointerup', f1x, f1y, 901);
    this._hideFingers();
  }

  async start() {
    this.layerEl.classList.remove('is-hidden');
    this.running = true;
    this.paused = false;
    this.aborted = false;
    this.pauseBtn.textContent = '일시정지';
    const token = ++this._runToken;

    try {
      while (this._runToken === token && !this.aborted) {
        await this._runSequence(token);
        await this._pause(1100, token);
      }
    } catch (err) {
      if (err?.message !== 'demo-aborted') {
        console.error('DemoPlayer error:', err);
      }
    } finally {
      this._hideFingers();
    }
  }

  stop() {
    this.aborted = true;
    this.running = false;
    this._runToken++;
    this._hideFingers();
  }

  async _runSequence(token) {
    const app = this.app;
    const rect = app.appEl.getBoundingClientRect();
    const W = rect.width;
    const H = rect.height;

    // Reset cleanly to Grid top
    if (app.detailView.isOpenOrTransitioning) {
      app.detailView.dismiss(0, 120);
      await this._pause(450, token);
    }
    app.switchTab('grid');
    app.gridView.scroller.scrollTo(0);
    await this._pause(300, token);

    // 1. Pull-to-Refresh
    this._setCaption('1/9 · 당겨서 새로고침 (고무줄 저항)');
    await this._drag(W * 0.5, 190, W * 0.5, 385, 520, token, { holdEndMs: 120, targetOverride: app.gridView.viewportEl });
    // Wait until refresh finishes and spring settles cleanly before Step 2
    for (let i = 0; i < 60; i++) {
      if (app.gridView.scroller.refreshState === 'idle' && Math.abs(app.gridView.scroller.visualOverscroll) < 1) break;
      await this._pause(60, token);
    }
    await this._pause(220, token);

    // 2. Long-press drag-to-reorder + edge auto-scroll
    this._setCaption('2/9 · 길게 눌러 사진 순서 바꾸기 + 가장자리 자동 스크롤');
    const tile1 = app.gridView.getCellViewportRect(app.entries[1].id);
    const tile2 = app.gridView.getCellViewportRect(app.entries[2].id);
    const tile1El = app.gridView.tileMap.get(app.entries[1].id)?.el;
    await this._drag(
      tile1.x + tile1.w * 0.5,
      tile1.y + tile1.h * 0.5,
      tile2.x + tile2.w * 0.5,
      H - 36,
      1050,
      token,
      { holdStartMs: 390, holdEndMs: 340, targetOverride: tile1El }
    );
    await this._pause(420, token);
    app.gridView.scroller.scrollTo(0);
    await this._pause(260, token);

    // 3. Mid-flight catch & reverse during hero opening!
    this._setCaption('3/9 · 열리는 도중 손가락으로 잡아채서 되돌리기!');
    const tile4 = app.gridView.getCellViewportRect(app.entries[4].id);
    const tile4El = app.gridView.tileMap.get(app.entries[4].id)?.el;
    await this._tap(tile4.x + tile4.w * 0.5, tile4.y + tile4.h * 0.5, token, tile4El);
    await this._pause(105, token); // Right in the middle of opening flight!
    const snapMid = app.detailView.getVisualSnapshot();
    const catchX = snapMid.heroX + snapMid.heroW * 0.5;
    const catchY = snapMid.heroY + snapMid.heroH * 0.5;
    await this._drag(catchX, catchY, catchX + 24, catchY + 150, 360, token, { ease: 'smooth', targetOverride: app.detailView.stageEl });
    await this._pause(520, token);

    // Open cleanly now
    this._setCaption('4/9 · 상세 열기 → 빠르게 두 번 넘기기');
    await this._tap(tile4.x + tile4.w * 0.5, tile4.y + tile4.h * 0.5, token, tile4El);
    await this._pause(420, token);

    // Rapid double swipe (2nd flick catches 1st mid-flight!)
    await this._drag(W * 0.82, H * 0.42, W * 0.18, H * 0.42, 165, token, { ease: 'flick', targetOverride: app.detailView.stageEl });
    await this._pause(95, token);
    await this._drag(W * 0.82, H * 0.42, W * 0.18, H * 0.42, 165, token, { ease: 'flick', targetOverride: app.detailView.stageEl });
    await this._pause(520, token);

    // 5. Double-tap zoom -> push past zoomed edge to next photo in one continuous drag!
    this._setCaption('5/9 · 두 번 두드려 확대 → 끝까지 밀어 다음 사진으로');
    await this._tap(W * 0.52, H * 0.42, token, app.detailView.stageEl);
    await this._pause(95, token);
    await this._tap(W * 0.52, H * 0.42, token, app.detailView.stageEl);
    await this._pause(420, token);
    await this._drag(W * 0.9, H * 0.42, W * 0.04, H * 0.42, 420, token, { targetOverride: app.detailView.stageEl });
    await this._pause(480, token);

    // 6. Two-finger pinch-to-zoom & pan
    this._setCaption('6/9 · 두 손가락 확대와 이동 (수평 밀기 미오인)');
    await this._pinch(W * 0.5, H * 0.42, 76, 210, -24, -18, 620, token);
    await this._pause(360, token);
    // Double tap to reset zoom
    await this._tap(W * 0.5, H * 0.42, token, app.detailView.stageEl);
    await this._pause(95, token);
    await this._tap(W * 0.5, H * 0.42, token, app.detailView.stageEl);
    await this._pause(360, token);

    // 7. 3-detent bottom sheet <-> seamless inner scroll boundary
    this._setCaption('7/9 · 3단 바텀 시트 ↔ 안쪽 스크롤 연속 경계');
    const peekY = app.bottomSheet.peekY + 32;
    // Continuous unbroken drag up: Peek -> Half -> Expanded -> Inner scroll!
    await this._drag(W * 0.5, peekY, W * 0.5, 48, 760, token, { targetOverride: app.bottomSheet.scrollViewportEl });
    await this._pause(340, token);
    // Continuous unbroken drag down: Inner scroll -> 0 -> Collapse sheet!
    await this._drag(W * 0.5, 220, W * 0.5, H - 70, 740, token, { targetOverride: app.bottomSheet.scrollViewportEl });
    await this._pause(460, token);

    // 8. Offscreen source cell dismiss
    this._setCaption('8/9 · 화면 밖 원본 칸으로 자연스럽게 닫기');
    app.detailView.goToIndex(36); // Far below viewport top
    await this._pause(450, token);
    await this._drag(W * 0.5, H * 0.36, W * 0.54, H * 0.68, 340, token, { targetOverride: app.detailView.stageEl });
    await this._pause(550, token);

    // 9. Diary List swipe-to-delete + Undo
    this._setCaption('9/9 · 일기 목록 옆으로 밀어 지우기 → 되돌리기');
    app.switchTab('list');
    await this._pause(320, token);
    const firstRow = app.listView.rowsEl.querySelector('.diary-row-card');
    const rRect = firstRow.getBoundingClientRect();
    const appRect = app.appEl.getBoundingClientRect();
    const rowY = rRect.top - appRect.top + rRect.height * 0.5;
    await this._drag(W * 0.82, rowY, W * 0.14, rowY, 320, token, { ease: 'flick', targetOverride: firstRow });
    await this._pause(650, token);

    const undoBtn = document.getElementById('undo-btn');
    const uRect = undoBtn.getBoundingClientRect();
    await this._tap(uRect.left - appRect.left + uRect.width * 0.5, uRect.top - appRect.top + uRect.height * 0.5, token, undoBtn);
    undoBtn.click();
    await this._pause(700, token);
    this._hideFingers();
  }
}
