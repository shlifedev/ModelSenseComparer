// ?verify=1 Verification Runner UI & window.__verify publisher.

import { runAllVerifications } from '../engine/verify.js';
import { escapeHtml } from './tooltip.js';

export async function mountVerifyMode(rootEl, registry) {
  window.__verify = { done: false, checks: [] };

  rootEl.innerHTML = `
    <div class="verify-shell">
      <header class="verify-header">
        <div>
          <h1>CHRONO SPIRE · 엔진 자동 검증 모드 (?verify=1)</h1>
          <p class="verify-sub">무작위 전투 1,000판 적 예고 피해 일치, 전투 중 저장/이어하기 동일성, 무한 루프 안전 차단을 실시간 검증합니다.</p>
        </div>
        <div class="verify-actions">
          <a class="btn btn-secondary" href="./index.html">일반 게임으로</a>
          <a class="btn btn-secondary" href="./index.html?demo=1">데모 봇 (?demo=1)</a>
        </div>
      </header>

      <div class="verify-progress-wrap">
        <div class="verify-progress-label" id="verify-status">검증 초기화 중...</div>
        <div class="verify-bar-track"><div class="verify-bar-fill" id="verify-bar" style="width: 0%"></div></div>
      </div>

      <div id="verify-table-wrap" class="verify-table-wrap"></div>
      <pre id="verify-json" class="verify-json"></pre>
    </div>
  `;

  const statusEl = document.getElementById('verify-status');
  const barEl = document.getElementById('verify-bar');
  const wrapEl = document.getElementById('verify-table-wrap');
  const jsonEl = document.getElementById('verify-json');

  const result = await runAllVerifications(registry, (msg, ratio) => {
    if (statusEl) statusEl.textContent = msg;
    if (barEl) barEl.style.width = `${Math.round(ratio * 100)}%`;
  });

  window.__verify = {
    done: true,
    checks: result.checks.map((c) => ({
      name: c.name,
      pass: !!c.pass,
      measured: c.measured,
      expected: c.expected,
    })),
  };

  const allPass = window.__verify.checks.every((c) => c.pass);
  if (statusEl) {
    statusEl.innerHTML = allPass
      ? '<span class="badge-pass">ALL CHECKS PASSED</span> 모든 자동 검증 항목을 통과했습니다.'
      : '<span class="badge-fail">SOME CHECKS FAILED</span> 일부 검증 항목이 실패했습니다.';
  }

  wrapEl.innerHTML = `
    <table class="verify-table">
      <thead>
        <tr>
          <th>검사 항목</th>
          <th>판정</th>
          <th>측정값 (measured)</th>
          <th>기대값 (expected)</th>
        </tr>
      </thead>
      <tbody>
        ${window.__verify.checks
          .map(
            (c) => `
          <tr class="${c.pass ? 'row-pass' : 'row-fail'}">
            <td>${escapeHtml(c.name)}</td>
            <td><span class="${c.pass ? 'badge-pass' : 'badge-fail'}">${c.pass ? 'PASS' : 'FAIL'}</span></td>
            <td><code>${escapeHtml(c.measured)}</code></td>
            <td><code>${escapeHtml(c.expected)}</code></td>
          </tr>
        `
          )
          .join('')}
      </tbody>
    </table>
  `;

  jsonEl.textContent = `window.__verify = ${JSON.stringify(window.__verify, null, 2)}`;
}
