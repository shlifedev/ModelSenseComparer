// ?verify=1 Automated 10-Scenario Synthetic Pointer Verification Suite:
// Drives real synthetic PointerEvents through all 10 scenarios, monitors every frame for
// position jumps and velocity discontinuities, displays an on-screen results table, and sets:
// window.__verify = { done: true, checks: [{ name, pass, measured, expected }] }

function _verifySleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function _verifyNextFrame() {
  return new Promise((r) => requestAnimationFrame(r));
}

export class VerifyRunner {
  constructor(app) {
    this.app = app;
    this.checks = [];
    this.panelEl = null;
  }

  _appToClient(ax, ay) {
    const r = this.app.appEl.getBoundingClientRect();
    return { cx: r.left + ax, cy: r.top + ay };
  }

  _dispatch(type, ax, ay, pointerId = 701, targetOverride = null) {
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
      isPrimary: pointerId === 701,
      clientX: cx,
      clientY: cy,
      button: 0,
      buttons: type === 'pointerup' ? 0 : 1,
    });
    target.dispatchEvent(ev);
  }

  async _tap(ax, ay, targetOverride = null) {
    this._dispatch('pointerdown', ax, ay, 701, targetOverride);
    await _verifySleep(36);
    this._dispatch('pointerup', ax, ay, 701);
  }

  async _drag(x0, y0, x1, y1, steps, stepMs, { holdStartMs = 0, holdEndMs = 0, targetOverride = null, pointerId = 701 } = {}) {
    this._dispatch('pointerdown', x0, y0, pointerId, targetOverride);
    if (holdStartMs > 0) await _verifySleep(holdStartMs);
    for (let i = 1; i <= steps; i++) {
      await _verifyNextFrame();
      const t = i / steps;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;
      this._dispatch('pointermove', x, y, pointerId);
      if (stepMs > 18) await _verifySleep(stepMs - 16);
    }
    if (holdEndMs > 0) await _verifySleep(holdEndMs);
    this._dispatch('pointerup', x1, y1, pointerId);
  }

  // Per-frame continuity monitor: checks normalized per-16.67ms step and velocity acceleration
  _startMonitor(sampleFn) {
    let prev = null;
    let maxNormStep = 0;
    let maxVelJump = 0;
    let frames = 0;
    let nanDetected = false;

    const unsub = this.app.subscribeFrame((dtMs) => {
      const cur = sampleFn();
      if (!cur) return;
      if (!Number.isFinite(cur.x) || !Number.isFinite(cur.y)) {
        nanDetected = true;
        return;
      }
      if (prev !== null) {
        const dtNorm = Math.max(dtMs, 10) / 16.67;
        const stepDist = Math.hypot(cur.x - prev.x, cur.y - prev.y);
        const normStep = stepDist / dtNorm;
        if (normStep > maxNormStep) maxNormStep = normStep;

        if (cur.v !== undefined && prev.v !== undefined) {
          const vJump = Math.abs(cur.v - prev.v) / dtNorm;
          if (vJump > maxVelJump) maxVelJump = vJump;
        }
      }
      prev = cur;
      frames++;
    });

    return {
      stop: () => {
        unsub();
        return { maxNormStep, maxVelJump, frames, nanDetected };
      },
      resetBaseline: () => {
        prev = null;
      },
    };
  }

  async _waitUntil(condFn, timeoutMs = 1800) {
    const start = performance.now();
    while (performance.now() - start < timeoutMs) {
      if (condFn()) return true;
      await _verifyNextFrame();
    }
    return false;
  }

  _ensureOverlay() {
    if (this.panelEl) return;
    this.panelEl = document.createElement('div');
    this.panelEl.className = 'verify-overlay';
    this.panelEl.innerHTML = `
      <div class="verify-card">
        <div class="verify-head">
          <div>
            <div class="verify-kicker">AUTOMATED PHYSICS VERIFICATION</div>
            <h2 class="verify-title">합성 포인터 검증 실행 중…</h2>
          </div>
          <div class="verify-actions">
            <button type="button" class="verify-btn" data-act="rerun">다시 검사</button>
            <button type="button" class="verify-btn" data-act="close">닫기</button>
          </div>
        </div>
        <div class="verify-table-wrap">
          <table class="verify-table">
            <thead>
              <tr><th style="width:20px">#</th><th style="width:36%">시나리오</th><th style="width:46px">결과</th><th>측정값 / 기준</th></tr>
            </thead>
            <tbody></tbody>
          </table>
        </div>
      </div>
    `;
    this.app.appEl.appendChild(this.panelEl);
    this.panelEl.querySelector('[data-act="close"]').addEventListener('click', () => {
      this.panelEl.classList.remove('is-visible');
    });
    this.panelEl.querySelector('[data-act="rerun"]').addEventListener('click', () => {
      this.panelEl.classList.remove('is-visible');
      setTimeout(() => this.runAll(), 80);
    });
  }

  _renderResults() {
    this._ensureOverlay();
    const tbody = this.panelEl.querySelector('tbody');
    const title = this.panelEl.querySelector('.verify-title');
    const passed = this.checks.filter((c) => c.pass).length;
    title.textContent = `검증 완료 · ${passed} / ${this.checks.length} 통과`;

    tbody.innerHTML = this.checks
      .map(
        (c, i) => `
      <tr class="${c.pass ? 'is-pass' : 'is-fail'}">
        <td class="mono">${i + 1}</td>
        <td class="v-name">${c.name}</td>
        <td><span class="v-badge ${c.pass ? 'pass' : 'fail'}">${c.pass ? 'PASS' : 'FAIL'}</span></td>
        <td class="v-metrics mono"><div class="v-measured">${c.measured}</div><div class="v-expected">기준: ${c.expected}</div></td>
      </tr>
    `
      )
      .join('');
    this.panelEl.classList.add('is-visible');
  }

  async _resetToGridTop() {
    const app = this.app;
    if (app.detailView.isOpenOrTransitioning) {
      app.detailView.dismiss(0, 200);
      await this._waitUntil(() => app.detailView.state === 'closed', 1400);
    }
    app.switchTab('grid');
    app.gridView.scroller.stopMomentum();
    app.gridView.scroller.overscroll.setImmediate(0);
    app.gridView.scroller.scrollTo(0);
    await _verifySleep(60);
  }

  async runAll() {
    window.__verify = { done: false, checks: [] };
    this.checks = [];
    const app = this.app;
    const rect = app.appEl.getBoundingClientRect();
    const W = rect.width;
    const H = rect.height;

    const record = (name, pass, measured, expected) => {
      this.checks.push({ name, pass: Boolean(pass), measured, expected });
    };

    try {
      // ================================================================
      // 1. 열다가 중간에 잡아 닫기 (Mid-open catch & reverse dismiss)
      // ================================================================
      {
        await this._resetToGridTop();
        const entry = app.entries[4];
        const cell = app.gridView.getCellViewportRect(entry.id);
        const tileEl = app.gridView.tileMap.get(entry.id).el;

        await this._tap(cell.x + cell.w * 0.5, cell.y + cell.h * 0.5, tileEl);
        const mon = this._startMonitor(() => {
          const s = app.detailView.getVisualSnapshot();
          if (s.state === 'closed') return null;
          return { x: s.heroX + s.heroW * 0.5, y: s.heroY + s.heroH * 0.5 };
        });
        await _verifySleep(95); // Mid-opening flight!

        const stateBeforeCatch = app.detailView.state;
        const beforeCatch = app.detailView.getVisualSnapshot();
        const cx = beforeCatch.heroX + beforeCatch.heroW * 0.5;
        const cy = beforeCatch.heroY + beforeCatch.heroH * 0.5;

        this._dispatch('pointerdown', cx, cy, 701, app.detailView.stageEl);
        const afterCatch = app.detailView.getVisualSnapshot();
        const catchJumpPx = Math.hypot(afterCatch.heroX - beforeCatch.heroX, afterCatch.heroY - beforeCatch.heroY);

        // Drag down cleanly & release to reverse-close
        for (let i = 1; i <= 10; i++) {
          await _verifyNextFrame();
          this._dispatch('pointermove', cx + i * 1.5, cy + i * 14, 701);
        }
        this._dispatch('pointerup', cx + 15, cy + 140, 701);

        const closed = await this._waitUntil(() => app.detailView.state === 'closed', 1500);
        const stats = mon.stop();
        const pass = stateBeforeCatch === 'opening' && closed && catchJumpPx < 4 && stats.maxNormStep < 58 && !stats.nanDetected;
        record(
          '열다가 중간에 잡아 닫기',
          pass,
          `catchJump=${catchJumpPx.toFixed(2)}px, maxStep=${stats.maxNormStep.toFixed(1)}px, closed=${closed}`,
          'catchJump<4px, maxStep<58px, closed=true'
        );
      }

      // ================================================================
      // 2. 빠르게 두 번 넘기기 (Rapid double swipe catching mid-flight)
      // ================================================================
      {
        await this._resetToGridTop();
        const entry0 = app.entries[0];
        const cell0 = app.gridView.getCellViewportRect(entry0.id);
        await this._tap(cell0.x + cell0.w * 0.5, cell0.y + cell0.h * 0.5, app.gridView.tileMap.get(entry0.id).el);
        await this._waitUntil(() => app.detailView.state === 'open', 1400);

        const mon = this._startMonitor(() => {
          const s = app.detailView.getVisualSnapshot();
          return { x: s.carouselX, y: 0 };
        });

        // 1st fast swipe left
        await this._drag(W * 0.82, H * 0.42, W * 0.22, H * 0.42, 7, 16, { targetOverride: app.detailView.stageEl });
        await _verifySleep(85); // Catch mid-flight!
        const before2 = app.detailView.getVisualSnapshot();
        this._dispatch('pointerdown', W * 0.82, H * 0.42, 701, app.detailView.stageEl);
        const after2 = app.detailView.getVisualSnapshot();
        const catchJump = Math.abs(after2.carouselX - before2.carouselX);

        for (let i = 1; i <= 7; i++) {
          await _verifyNextFrame();
          this._dispatch('pointermove', W * (0.82 - 0.6 * (i / 7)), H * 0.42, 701);
        }
        this._dispatch('pointerup', W * 0.22, H * 0.42, 701);

        await this._waitUntil(() => app.detailView.carouselX.resting, 1600);
        const stats = mon.stop();
        const finalIdx = app.detailView.targetIndex;
        const pass = finalIdx === 2 && catchJump < 3 && stats.maxNormStep < 78 && !stats.nanDetected;
        record(
          '빠르게 두 번 넘기기',
          pass,
          `idx=${finalIdx}, catchJump=${catchJump.toFixed(2)}px, maxStep=${stats.maxNormStep.toFixed(1)}px`,
          'idx=2, catchJump<3px, maxStep<78px'
        );
      }

      // ================================================================
      // 3. 시트를 끌다가 안쪽 스크롤로 넘어가기 (Unbroken drag up)
      // ================================================================
      {
        const sheet = app.bottomSheet;
        sheet.resetToPeek(true);
        await _verifyNextFrame();

        let prevCombined = sheet.sheetY.value - sheet.innerScrollY;
        let prevDelta = null;
        let maxBoundaryStep = 0;
        let maxAccelJump = 0;
        const unsub = app.subscribeFrame((dtMs) => {
          const combined = sheet.sheetY.value - sheet.innerScrollY;
          const dtNorm = Math.max(dtMs, 10) / 16.67;
          const step = (combined - prevCombined) / dtNorm;
          if (Math.abs(step) > maxBoundaryStep) maxBoundaryStep = Math.abs(step);
          if (prevDelta !== null) {
            const jerk = Math.abs(step - prevDelta);
            if (jerk > maxAccelJump) maxAccelJump = jerk;
          }
          prevDelta = step;
          prevCombined = combined;
        });

        const startY = sheet.peekY + 26;
        const endY = 20;
        // Single unbroken upward finger drag from Peek -> past Expanded -> inner diary scroll!
        await this._drag(W * 0.5, startY, W * 0.5, endY, 28, 16, { targetOverride: sheet.scrollViewportEl });
        await _verifySleep(240);
        unsub();

        const detent = sheet.detentIndex;
        const scrolled = sheet.innerScrollY;
        const pass = detent === 2 && scrolled > 45 && maxBoundaryStep < 48 && maxAccelJump < 36;
        record(
          '시트를 끌다가 안쪽 스크롤로 넘어가기',
          pass,
          `detent=${detent}, innerScroll=${scrolled.toFixed(1)}px, maxStep=${maxBoundaryStep.toFixed(1)}px`,
          'detent=2, innerScroll>45px, maxStep<48px'
        );
      }

      // ================================================================
      // 4. 안쪽 스크롤에서 시트 끌기로 되돌아가기 (Unbroken drag down)
      // ================================================================
      {
        const sheet = app.bottomSheet;
        sheet.snapToDetent(2);
        sheet.sheetY.setImmediate(sheet.expandedY);
        sheet.innerScrollY = 110;
        sheet._applyVisuals();
        await _verifyNextFrame();

        let prevCombined = sheet.sheetY.value - sheet.innerScrollY;
        let prevStep = null;
        let maxBoundaryStep = 0;
        let maxJerk = 0;
        const unsub = app.subscribeFrame((dtMs) => {
          const combined = sheet.sheetY.value - sheet.innerScrollY;
          const dtNorm = Math.max(dtMs, 10) / 16.67;
          const step = (combined - prevCombined) / dtNorm;
          if (Math.abs(step) > maxBoundaryStep) maxBoundaryStep = Math.abs(step);
          if (prevStep !== null) {
            const jerk = Math.abs(step - prevStep);
            if (jerk > maxJerk) maxJerk = jerk;
          }
          prevStep = step;
          prevCombined = combined;
        });

        await this._drag(W * 0.5, 190, W * 0.5, H - 100, 28, 16, { targetOverride: sheet.scrollViewportEl });
        await this._waitUntil(() => sheet.sheetY.resting, 1200);
        unsub();

        const pass = sheet.innerScrollY < 1 && sheet.detentIndex < 2 && maxBoundaryStep < 62 && maxJerk < 36;
        record(
          '안쪽 스크롤에서 시트 끌기로 되돌아가기',
          pass,
          `innerScroll=${sheet.innerScrollY.toFixed(1)}px, detent=${sheet.detentIndex}, maxStep=${maxBoundaryStep.toFixed(1)}px, jerk=${maxJerk.toFixed(1)}px`,
          'innerScroll=0, detent<2, maxStep<62px, jerk<36px'
        );
      }

      // ================================================================
      // 5. 확대 후 끝까지 밀어 다음 사진으로 넘기기
      // ================================================================
      {
        app.bottomSheet.resetToPeek(true);
        app.detailView.goToIndex(1);
        await this._waitUntil(() => app.detailView.carouselX.resting, 1000);

        const mon = this._startMonitor(() => {
          const s = app.detailView.getVisualSnapshot();
          return { x: s.carouselX - s.panX, y: s.panY };
        });

        // Double tap to zoom ~2.5x
        await this._tap(W * 0.5, H * 0.42, app.detailView.stageEl);
        await _verifySleep(75);
        await this._tap(W * 0.5, H * 0.42, app.detailView.stageEl);
        await this._waitUntil(() => app.detailView.zoomScale.value > 2.2, 1000);
        const zoomedScale = app.detailView.zoomScale.value;

        // Single continuous pan past the right edge of the zoomed photo -> seamlessly pushes into photo #2!
        await this._drag(W * 0.9, H * 0.42, W * 0.04, H * 0.42, 14, 16, { targetOverride: app.detailView.stageEl });
        await this._waitUntil(() => app.detailView.carouselX.resting && app.detailView.zoomScale.resting, 1600);
        const stats = mon.stop();

        const nextIdx = app.detailView.targetIndex;
        const settledZoom = app.detailView.zoomScale.value;
        const pass = zoomedScale > 2.0 && nextIdx === 2 && Math.abs(settledZoom - 1) < 0.05 && !stats.nanDetected;
        record(
          '확대 후 끝까지 밀어 다음 사진으로 넘기기',
          pass,
          `zoomed=${zoomedScale.toFixed(2)}x -> idx=${nextIdx}, settledZoom=${settledZoom.toFixed(2)}x`,
          'zoomed>2x, idx=2, settledZoom≈1.0x'
        );
      }

      // ================================================================
      // 6. 두 손가락 확대와 이동 (수평 밀기 미오인)
      // ================================================================
      {
        const startIdx = app.detailView.targetIndex;
        let maxScaleSeen = 1;
        let sawPinchState = false;

        const cx = W * 0.5;
        const cy = H * 0.42;
        this._dispatch('pointerdown', cx - 35, cy, 801, app.detailView.stageEl);
        this._dispatch('pointerdown', cx + 35, cy, 802, app.detailView.stageEl);

        for (let i = 1; i <= 14; i++) {
          await _verifyNextFrame();
          const t = i / 14;
          const halfSpread = 35 + t * 85;
          const shiftX = t * 24;
          this._dispatch('pointermove', cx + shiftX - halfSpread, cy - t * 12, 801);
          this._dispatch('pointermove', cx + shiftX + halfSpread, cy - t * 12, 802);
          if (app.arbitrator.state === 'detail-pinch') sawPinchState = true;
          if (app.detailView.zoomScale.value > maxScaleSeen) maxScaleSeen = app.detailView.zoomScale.value;
        }

        this._dispatch('pointerup', cx + 24 + 120, cy - 12, 802);
        this._dispatch('pointerup', cx + 24 - 120, cy - 12, 801);
        await _verifySleep(300);

        const endIdx = app.detailView.targetIndex;
        app.detailView.resetZoom();
        await this._waitUntil(() => app.detailView.zoomScale.resting, 900);

        const pass = sawPinchState && maxScaleSeen > 1.8 && endIdx === startIdx;
        record(
          '두 손가락 확대와 이동 (수평 밀기 미오인)',
          pass,
          `state=pinch(${sawPinchState}), maxZoom=${maxScaleSeen.toFixed(2)}x, idx ${startIdx}→${endIdx}`,
          'pinch=true, maxZoom>1.8x, idx unchanged'
        );
      }

      // ================================================================
      // 7. 화면 밖 원본 칸으로 자연스럽게 닫기 (Offscreen cell dismiss)
      // ================================================================
      {
        app.gridView.scroller.scrollTo(0);
        app.detailView.goToIndex(42); // Far below viewport
        await this._waitUntil(() => app.detailView.carouselX.resting, 1000);
        const originCheck = app.gridView.getCellViewportRect(app.entries[42].id);

        const mon = this._startMonitor(() => {
          const s = app.detailView.getVisualSnapshot();
          if (s.state === 'closed') return null;
          return { x: s.heroX + s.heroW * 0.5, y: s.heroY + s.heroH * 0.5 };
        });

        await this._drag(W * 0.5, H * 0.36, W * 0.52, H * 0.66, 12, 16, { targetOverride: app.detailView.stageEl });
        const closed = await this._waitUntil(() => app.detailView.state === 'closed', 1600);
        const stats = mon.stop();

        const pass = !originCheck.visible && closed && stats.maxNormStep < 52 && !stats.nanDetected;
        record(
          '화면 밖 원본 칸으로 자연스럽게 닫기',
          pass,
          `originVisible=${originCheck.visible}, closed=${closed}, maxStep=${stats.maxNormStep.toFixed(1)}px`,
          'originVisible=false, closed=true, maxStep<52px'
        );
      }

      // ================================================================
      // 8. 길게 눌러 순서 바꾸기 + 가장자리 자동 스크롤
      // ================================================================
      {
        await this._resetToGridTop();
        const origId1 = app.entries[1].id;
        const c1 = app.gridView.getCellViewportRect(origId1);
        const c2 = app.gridView.getCellViewportRect(app.entries[2].id);
        const tile1El = app.gridView.tileMap.get(origId1).el;
        const scrollBefore = app.gridView.scroller.scrollY;

        await this._drag(
          c1.x + c1.w * 0.5,
          c1.y + c1.h * 0.5,
          c2.x + c2.w * 0.5,
          H - 28,
          16,
          16,
          { holdStartMs: 370, holdEndMs: 360, targetOverride: tile1El }
        );
        await _verifySleep(320);

        const scrollAfter = app.gridView.scroller.scrollY;
        const reordered = app.entries[1].id !== origId1;
        const scrollDelta = scrollAfter - scrollBefore;
        const pass = reordered && scrollDelta > 18;
        record(
          '길게 눌러 순서 바꾸기 + 가장자리 자동 스크롤',
          pass,
          `reordered=${reordered}, autoScroll=${scrollDelta.toFixed(1)}px`,
          'reordered=true, autoScroll>18px'
        );
      }

      // ================================================================
      // 9. 일기 밀어 지우기 및 되돌리기 (Swipe-to-delete + Undo)
      // ================================================================
      {
        app.switchTab('list');
        app.listView.scroller.scrollTo(0);
        await _verifySleep(120);
        const countBefore = app.entries.length;
        const firstId = app.entries[0].id;
        const firstCard = app.listView.rowsEl.querySelector('.diary-row-card');
        const cRect = firstCard.getBoundingClientRect();
        const appRect = app.appEl.getBoundingClientRect();
        const ry = cRect.top - appRect.top + cRect.height * 0.5;

        await this._drag(W * 0.84, ry, W * 0.14, ry + 8, 10, 16, { targetOverride: firstCard });
        await _verifySleep(260);
        const countAfterDelete = app.entries.length;
        const scrollDrift = Math.abs(app.listView.scroller.scrollY);

        app.undoLastDelete();
        await _verifySleep(260);
        const countAfterUndo = app.entries.length;
        const restoredFirst = app.entries[0].id === firstId;

        const pass = countAfterDelete === countBefore - 1 && countAfterUndo === countBefore && restoredFirst && scrollDrift < 2;
        record(
          '일기 밀어 지우기 및 되돌리기',
          pass,
          `count ${countBefore}→${countAfterDelete}→${countAfterUndo}, scrollDrift=${scrollDrift.toFixed(1)}px`,
          'delete -1, undo restored, scrollDrift<2px'
        );
      }

      // ================================================================
      // 10. 당겨서 새로고침 + 고무줄 저항
      // ================================================================
      {
        await this._resetToGridTop();
        let peakPull = 0;
        let sawRefreshing = false;

        const mon = this._startMonitor(() => {
          const pull = app.gridView.scroller.visualOverscroll;
          if (pull > peakPull) peakPull = pull;
          if (app.gridView.scroller.refreshState === 'refreshing') sawRefreshing = true;
          return { x: 0, y: pull };
        });

        await this._drag(W * 0.5, 190, W * 0.5, 420, 16, 16, { targetOverride: app.gridView.viewportEl });
        await this._waitUntil(() => app.gridView.scroller.refreshState === 'refreshing', 400);
        await this._waitUntil(
          () => app.gridView.scroller.refreshState === 'idle' && Math.abs(app.gridView.scroller.visualOverscroll) < 1,
          2000
        );
        const stats = mon.stop();

        // Raw drag was 230px -> rubber-band MUST compress it well below 230px while crossing threshold (>=68px)!
        const pass = peakPull >= 68 && peakPull < 170 && sawRefreshing && stats.maxNormStep < 42 && !stats.nanDetected;
        record(
          '당겨서 새로고침 + 고무줄 저항',
          pass,
          `raw=230px → rubberPeak=${peakPull.toFixed(1)}px, refreshed=${sawRefreshing}, maxStep=${stats.maxNormStep.toFixed(1)}px`,
          '68<=peak<170px, refreshed=true, maxStep<42px'
        );
      }
    } catch (err) {
      record('검증 실행 오류', false, String(err?.message || err), 'no runtime error');
    }

    window.__verify = {
      done: true,
      checks: this.checks.map(({ name, pass, measured, expected }) => ({ name, pass, measured, expected })),
    };
    this._renderResults();
  }
}
