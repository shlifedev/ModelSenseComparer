// ?verify=1 automated verification runner & results view
// Compares all built-in Python test cases against real python3 outputs stored in verify_cases.js
// Sets window.__verify = { done: true, checks: [{ name, pass, measured, expected }] }

import { runAndTrace } from './py/index.js';
import { VERIFY_CASES, VERIFY_PYTHON_VERSION } from './verify_cases.js';

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function shorten(s, max = 140) {
  const flat = String(s).replace(/\n/g, '↵');
  return flat.length > max ? flat.slice(0, max - 1) + '…' : flat;
}

export function runVerifyMode(container) {
  container.classList.add('is-verify-mode');
  const checks = [];
  const t0 = performance.now();

  for (const tc of VERIFY_CASES) {
    const res = runAndTrace(tc.code, { trace: true, maxSteps: 50000 });
    const measured = res.ok
      ? res.stdout
      : `${res.stdout}[ERROR ${res.error.type}: ${res.error.message} @ line ${res.error.line}]`;
    const pass = res.ok && measured === tc.expected;
    checks.push({
      name: tc.name,
      pass,
      measured,
      expected: tc.expected,
      steps: res.trace ? res.trace.stepCount : 0,
      ms: Number(res.elapsedMs.toFixed(2)),
    });
  }

  const totalMs = performance.now() - t0;
  const passed = checks.filter((c) => c.pass).length;
  const failed = checks.length - passed;

  // Expose exact required global contract
  window.__verify = {
    done: true,
    pythonVersion: VERIFY_PYTHON_VERSION,
    totalMs: Number(totalMs.toFixed(1)),
    checks: checks.map(({ name, pass, measured, expected }) => ({ name, pass, measured, expected })),
  };

  let showOnlyFailed = false;
  const renderTable = () => {
    const rows = (showOnlyFailed ? checks.filter((c) => !c.pass) : checks).map((c, idx) => `
      <tr class="${c.pass ? 'row-pass' : 'row-fail'}">
        <td class="num-col">${idx + 1}</td>
        <td class="name-col"><code>${esc(c.name)}</code></td>
        <td class="status-col"><span class="v-pill ${c.pass ? 'pill-pass' : 'pill-fail'}">${c.pass ? '통과' : '실패'}</span></td>
        <td class="num-col">${c.steps}</td>
        <td class="num-col">${c.ms.toFixed(1)}ms</td>
        <td class="out-col"><code>${esc(shorten(c.expected))}</code></td>
        <td class="out-col"><code>${esc(shorten(c.measured))}</code></td>
      </tr>
    `).join('');

    container.innerHTML = `
      <div class="verify-wrap">
        <header class="verify-head">
          <div>
            <h1>파이썬 실행기 검증 결과</h1>
            <p class="verify-sub">기준: 실제 <strong>${esc(VERIFY_PYTHON_VERSION)}</strong> 출력 (<code>tests/generate_expected.py</code>로 생성)</p>
          </div>
          <div class="verify-actions">
            <a class="btn btn-secondary" href="${esc(window.location.pathname)}">교실로 돌아가기</a>
          </div>
        </header>
        <section class="verify-stats">
          <div class="stat-card ${failed === 0 ? 'stat-ok' : 'stat-warn'}">
            <span class="stat-lbl">통과율</span>
            <strong class="stat-val">${passed} / ${checks.length} (${((passed / checks.length) * 100).toFixed(1)}%)</strong>
          </div>
          <div class="stat-card">
            <span class="stat-lbl">실패</span>
            <strong class="stat-val">${failed}건</strong>
          </div>
          <div class="stat-card">
            <span class="stat-lbl">전체 실행+추적 시간</span>
            <strong class="stat-val">${totalMs.toFixed(1)} ms</strong>
          </div>
          <div class="stat-card stat-filter">
            <button type="button" class="btn ${showOnlyFailed ? 'btn-primary' : 'btn-secondary'}" id="vf-toggle">
              ${showOnlyFailed ? '전체 보기' : `실패만 보기 (${failed})`}
            </button>
          </div>
        </section>
        <div class="verify-table-wrap">
          <table class="verify-table">
            <thead>
              <tr>
                <th>#</th>
                <th>테스트 이름</th>
                <th>결과</th>
                <th>스텝</th>
                <th>시간</th>
                <th>기대 출력 (python3)</th>
                <th>실측 출력</th>
              </tr>
            </thead>
            <tbody>${rows || '<tr><td colspan="7" class="empty-row">실패한 테스트가 없어요!</td></tr>'}</tbody>
          </table>
        </div>
      </div>
    `;
    const btn = container.querySelector('#vf-toggle');
    if (btn) btn.addEventListener('click', () => { showOnlyFailed = !showOnlyFailed; renderTable(); });
  };

  renderTable();
}
