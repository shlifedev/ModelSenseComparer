// ?verify=1: 테스트 ROM과 기능 검사를 조금씩 나눠 돌리고 표와 window.__verify로 내놓는다
(function (root) {
  'use strict';
  const GB = root.GB, UI = root.UI, { $, el } = UI;
  const SUITE = { cpu: 'CPU', interrupts: '인터럽트', timer: '타이머', ppu: '화면 타이밍', screen: '화면 그리기', mbc1: 'MBC1', apu: '소리' };
  UI.runVerify = async function () {
    $('bench').hidden = true; $('verify').hidden = false;
    const V = (root.__verify = { done: false, checks: [] }), t0 = performance.now(), ch = new MessageChannel();
    // setTimeout은 뒤에 있는 탭에서 1초씩 밀리므로 메시지로 쉰다. 화면이 갱신될 틈은 50ms마다 준다
    let painted = t0;
    const pause = () => new Promise((r) => { if (performance.now() - painted > 50) { setTimeout(() => { painted = performance.now(); r(); }); return; } ch.port1.onmessage = r; ch.port2.postMessage(0); });
    const lut = UI.lut('moss'), names = Object.keys(SUITE); let last = '', fails = 0;
    const add = (r) => {
      const c = { name: `[${SUITE[r.suite] || r.suite}] ${r.name}`, pass: r.pass, measured: r.measured, expected: r.expected, basis: r.basis };
      V.checks.push(c); if (!r.pass) fails++;
      if (last !== r.suite) { last = r.suite; $('vBody').append(el('tr', { className: 'head' }, el('td', { colSpan: 5, textContent: SUITE[r.suite] || r.suite }))); }
      const tr = el('tr', {}, el('td', { className: r.pass ? 'pass' : 'fail', textContent: r.pass ? '통과' : '실패' }), ...[r.name, r.measured, r.expected, r.basis].map((t) => el('td', { textContent: t })));
      tr.dataset.pass = r.pass; $('vBody').append(tr);
      $('vSum').textContent = `${V.checks.length}개 중 ${V.checks.length - fails}개 통과`;
    };
    $('vFail').onchange = (e) => { for (const tr of $('vBody').children) if (tr.dataset.pass === 'true' || tr.className === 'head') tr.hidden = e.target.checked; };
    try {
      for (const [i, n] of names.entries()) {
        $('vTitle').textContent = `테스트 ROM 실행 중: ${SUITE[n]}`;
        const t = new GB.TestRun(UI.data.roms[n], n); while (!t.advance(20)) await pause();
        for (const r of t.results()) add({ ...r, measured: GB.formatBytes(r.measured), expected: GB.formatBytes(r.expected) });
        const c = el('canvas', { width: 160, height: 144 }); UI.paint(c, t.m.ppu.front, lut);
        $('vShots').append(el('figure', {}, c, el('figcaption', { className: 'dim', textContent: `${SUITE[n]} ROM의 화면` })));
        $('vBar').value = (i + 1) / names.length * 0.4; await pause();
      }
      $('vTitle').textContent = '어셈블러와 게임을 검사하는 중';
      let k = 0;
      for (const r of GB.checks(UI.data)) { if (r) add(r); else { k++; $('vBar').value = 0.4 + 0.6 * k / (k + 25); } await pause(); }
    } catch (e) {
      add({ suite: '실행', name: '검증이 끝까지 돈다', measured: String(e.stack || e), expected: '에러 없음', basis: '실행 중 예외가 나면 실패', pass: false });
    }
    $('vBar').value = 1;
    $('vTitle').textContent = fails ? `${fails}개 실패` : `${V.checks.length}개 모두 통과`;
    V.seconds = (performance.now() - t0) / 1000;
    $('vSum').textContent += `, ${V.seconds.toFixed(1)}초`;
    V.done = true;
  };
})(globalThis);
