// Interactive GPU x Client Version Cohort Crash Breakdown Matrix
// Exposes hidden cohort anomalies (like Scenario 2) purely through visual segmentation
(function (global) {
  'use strict';

  const LiveOps = (global.LiveOps = global.LiveOps || {});
  const CFG = LiveOps.CONFIG;

  function renderCohortView(container, state) {
    if (!container) return;
    const tEnd = state.brushEnd !== null ? state.brushEnd : state.nowTick;
    const tStart = state.brushStart !== null ? state.brushStart : Math.max(state.historyStart, tEnd - 15);
    const cm = state.engine.getCohortMatrix(tStart, tEnd);
    const avgCrash = state.engine.globMean[5][tEnd];

    const share0Pct = (cm.share0 * 100).toFixed(1);
    const share1Pct = (cm.share1 * 100).toFixed(1);

    function cellClass(val) {
      if (Number.isNaN(val)) return 'cohort-cell cell-na';
      if (val >= 3.0) return 'cohort-cell cell-crit';
      if (val >= 1.0) return 'cohort-cell cell-warn';
      return 'cohort-cell cell-ok';
    }

    function cellShape(val) {
      if (Number.isNaN(val)) return '—';
      if (val >= 3.0) return '◆';
      if (val >= 1.0) return '▲';
      return '●';
    }

    const rowsHtml = cm.rows
      .map((r) => {
        const sharePct = (r.gpu.share * 100).toFixed(1);
        const v0 = r.v1420;
        const v1 = r.v1421;
        const ratio = !Number.isNaN(v1) && v0 > 0.01 ? v1 / v0 : null;
        const sel0 = state.selectedCohort && state.selectedCohort.verIdx === 0 && state.selectedCohort.gpuIdx === r.gpuIndex;
        const sel1 = state.selectedCohort && state.selectedCohort.verIdx === 1 && state.selectedCohort.gpuIdx === r.gpuIndex;

        return `
          <tr>
            <td class="cohort-gpu-name">
              <span class="gpu-vendor vendor-${r.gpu.vendor.toLowerCase()}">${r.gpu.vendor}</span>
              <span>${r.gpu.name}</span>
            </td>
            <td class="cohort-share mono">${sharePct}%</td>
            <td>
              <button type="button" class="${cellClass(v0)} ${sel0 ? 'is-selected' : ''}"
                      data-cohort-ver="0" data-cohort-gpu="${r.gpuIndex}"
                      title="클릭하여 v1.42.0 · ${r.gpu.name} 시계열을 차트에 겹쳐 보기">
                <span class="cell-shape">${cellShape(v0)}</span>
                <span class="cell-val mono">${Number.isNaN(v0) ? '미수신' : v0.toFixed(2) + '%'}</span>
              </button>
            </td>
            <td>
              ${
                Number.isNaN(v1)
                  ? `<div class="cohort-cell cell-na"><span class="cell-val mono">배포 전</span></div>`
                  : `<button type="button" class="${cellClass(v1)} ${sel1 ? 'is-selected' : ''}"
                            data-cohort-ver="1" data-cohort-gpu="${r.gpuIndex}"
                            title="클릭하여 v1.42.1 · ${r.gpu.name} 시계열을 차트에 겹쳐 보기">
                      <span class="cell-shape">${cellShape(v1)}</span>
                      <span class="cell-val mono">${v1.toFixed(2)}%</span>
                      ${ratio !== null && ratio >= 2 ? `<span class="cell-mult mono">${ratio.toFixed(0)}×</span>` : ''}
                    </button>`
              }
            </td>
          </tr>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="cohort-panel">
        <div class="cohort-head">
          <div>
            <h2 class="cohort-title">클라이언트 크래시 세그먼트 매트릭스 (GPU × 빌드 버전)</h2>
            <p class="cohort-sub">
              집계 구간: <span class="mono">${CFG.formatTickHM(tStart)} ~ ${CFG.formatTickHM(tEnd)}</span>
              · 전체 가중 평균 크래시: <strong class="mono">${Number.isNaN(avgCrash) ? '-' : avgCrash.toFixed(2) + '%'}</strong>
              · 세그먼트 최대/중앙 배율: <strong class="mono ${cm.skew > 5 ? 'text-crit' : ''}">${cm.skew.toFixed(1)}×</strong>
            </p>
          </div>
          <div class="cohort-head-actions">
            <button type="button" class="btn btn-sm" id="btn-back-timeline">← 시계열 차트로 돌아가기 (g)</button>
          </div>
        </div>

        <div class="cohort-rollout-bar">
          <div class="rollout-label">
            <span>빌드 점유율 분포</span>
            <span class="mono">v1.42.0: ${share0Pct}%  |  v1.42.1: ${share1Pct}%</span>
          </div>
          <div class="rollout-track">
            <div class="rollout-seg seg-v0" style="width:${share0Pct}%"></div>
            <div class="rollout-seg seg-v1" style="width:${share1Pct}%"></div>
          </div>
        </div>

        <div class="cohort-table-wrap">
          <table class="cohort-table">
            <thead>
              <tr>
                <th>GPU 모델</th>
                <th class="num">유저 비중</th>
                <th>v1.42.0 (이전)</th>
                <th>v1.42.1 (00:30 배포)</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </div>

        <div class="cohort-foot">
          <span>셀을 클릭하면 해당 GPU × 빌드 시계열이 전체 평균 크래시 차트 위에 점선으로 겹쳐 표시됩니다.</span>
          <div class="cohort-legend">
            <span><i class="leg-ok">●</i> 정상 (&lt;1%)</span>
            <span><i class="leg-warn">▲</i> 주의 (1~3%)</span>
            <span><i class="leg-crit">◆</i> 급증 (3%+, 빗금)</span>
          </div>
        </div>
      </div>
    `;
  }

  LiveOps.CohortView = {
    renderCohortView,
  };
})(window);
