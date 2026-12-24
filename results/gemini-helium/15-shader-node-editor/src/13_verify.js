/* =====================================================================
 * 13_verify.js — Automated Self-Verification Suite (?verify=1)
 *   Populates window.__verify = { done: true, checks: [{ name, pass, measured, expected }] }
 *   and displays a clean results table overlay on screen.
 * ===================================================================== */
(function (SGE) {
  'use strict';

  function nextFrame() {
    return new Promise((resolve) => requestAnimationFrame(resolve));
  }

  async function runVerifySuite(app) {
    const overlay = document.createElement('div');
    overlay.className = 'verify-overlay';
    overlay.innerHTML = `
      <div class="verify-card">
        <div class="verify-head">
          <span>자동 검증 스위트 (?verify=1)</span>
          <button id="vClose" class="mini-btn">닫기</button>
        </div>
        <div id="verifyProgress" class="verify-progress">검사 준비 중…</div>
        <div id="verifyBody" class="verify-body"></div>
      </div>
    `;
    document.body.appendChild(overlay);
    overlay.querySelector('#vClose').onclick = () => overlay.remove();

    const progEl = overlay.querySelector('#verifyProgress');
    const bodyEl = overlay.querySelector('#verifyBody');
    const checks = [];

    const addCheck = (name, pass, measured, expected) => {
      checks.push({ name, pass: !!pass, measured, expected });
    };

    // 1. Node catalog count >= 40
    const nodeTypeCount = SGE.countPlaceableNodeTypes();
    addCheck('노드 종류 수', nodeTypeCount >= 40, `${nodeTypeCount}종`, '40종 이상');

    // 2. All 6 showcase examples compile in real WebGL2
    progEl.textContent = '예제 6종 WebGL2 컴파일 검사 중…';
    await nextFrame();
    let exPass = 0;
    const exFails = [];
    for (const ex of SGE.EXAMPLES) {
      const g = ex.build();
      const c = SGE.compileGraph(g);
      const r = app.preview.testCompile(c);
      if (c.ok && r.ok) exPass++;
      else exFails.push(`${ex.id}: ${r.message || c.error}`);
    }
    addCheck('예제 6종 WebGL2 컴파일', exPass === 6, `${exPass}/6 통과${exFails.length ? ' (' + exFails[0].slice(0, 60) + ')' : ''}`, '6/6 통과');

    // 3. 200 random valid graphs compile in real WebGL2
    let randPass = 0;
    const randFails = [];
    for (let i = 1; i <= 200; i++) {
      const g = SGE.generateRandomValidGraph(i);
      const c = SGE.compileGraph(g);
      const r = app.preview.testCompile(c);
      if (c.ok && r.ok) randPass++;
      else randFails.push(`#${i}: ${(r.message || c.error || '').slice(0, 80)}`);
      if (i % 20 === 0) {
        progEl.textContent = `무작위 유효 그래프 컴파일 검사 중… (${i}/200)`;
        await nextFrame();
      }
    }
    addCheck(
      '무작위 유효 그래프 200개 컴파일',
      randPass === 200,
      `${randPass}/200 통과${randFails.length ? ' (예: ' + randFails[0] + ')' : ''}`,
      '200/200 통과'
    );

    // 4. Save/Load JSON round-trip yields identical GLSL
    progEl.textContent = '저장·불러오기(JSON 및 공유 문자열) GLSL 동일성 검사 중…';
    await nextFrame();
    let jsonMatch = 0;
    let shareMatch = 0;
    const testGraphs = [...SGE.EXAMPLES.map((e) => e.build())];
    for (let i = 1; i <= 14; i++) testGraphs.push(SGE.generateRandomValidGraph(1000 + i));
    for (const g of testGraphs) {
      const cOrig = SGE.compileGraph(g).frag;
      const gJson = SGE.parseGraphJSON(SGE.serializeGraphJSON(g));
      if (SGE.compileGraph(gJson).frag === cOrig) jsonMatch++;
      try {
        const encoded = SGE.encodeShareString(g);
        const gShare = SGE.decodeShareString(encoded);
        if (SGE.compileGraph(gShare).frag === cOrig) shareMatch++;
      } catch (err) {
        // counted as fail
      }
    }
    addCheck('JSON 저장→불러오기 GLSL 동일성', jsonMatch === testGraphs.length, `${jsonMatch}/${testGraphs.length} 일치`, `${testGraphs.length}/${testGraphs.length} 일치`);
    addCheck('공유 문자열(sg1:) 왕복 GLSL 동일성', shareMatch === testGraphs.length, `${shareMatch}/${testGraphs.length} 일치`, `${testGraphs.length}/${testGraphs.length} 일치`);

    // 5. 200 random edits fully undone restore initial state exactly
    progEl.textContent = '무작위 편집 200회 → 전부 실행 취소 복원 검사 중…';
    await nextFrame();
    const rng = SGE.mulberry32(987654);
    const initGraph = SGE.buildExampleById('dissolve');
    const initHash = SGE.canonicalGraphSnapshot(initGraph);
    const initGlsl = SGE.compileGraph(initGraph).frag;
    let workGraph = SGE.deepClone(initGraph);
    const hist = new SGE.HistoryManager(200);
    hist.reset(workGraph);

    const editableTypes = ['Float', 'Sin', 'Cos', 'Multiply', 'Add', 'Abs', 'OneMinus', 'Color', 'Fract'];
    for (let step = 0; step < 200; step++) {
      hist.pushBefore(workGraph, `edit_${step}`);
      const roll = rng();
      if (roll < 0.28) {
        // Add node
        const t = editableTypes[Math.floor(rng() * editableTypes.length)];
        workGraph.nodes.push({
          id: SGE.uid('vr'),
          type: t,
          x: Math.round(rng() * 900),
          y: Math.round(rng() * 600),
          params: SGE.getDefaultParams(t),
        });
      } else if (roll < 0.48 && workGraph.nodes.length > 2) {
        // Move random node
        const nd = workGraph.nodes[Math.floor(rng() * workGraph.nodes.length)];
        nd.x += Math.round((rng() - 0.5) * 120);
        nd.y += Math.round((rng() - 0.5) * 120);
      } else if (roll < 0.66) {
        // Change a Float param or add comment
        const flt = workGraph.nodes.find((n) => n.type === 'Float');
        if (flt && rng() < 0.6) {
          flt.params.value = Math.round(rng() * 100) / 10;
        } else {
          workGraph.comments.push({ id: SGE.uid('vc'), title: `C${step}`, x: 10, y: 10, w: 200, h: 120, color: '#3b82f6' });
        }
      } else if (roll < 0.84) {
        // Add valid acyclic edge
        const candidates = workGraph.nodes.filter((n) => (SGE.getNodeDef(n.type).outputs || []).length > 0);
        const targets = workGraph.nodes.filter((n) => (SGE.getNodeDef(n.type).inputs || []).length > 0);
        if (candidates.length && targets.length) {
          const fn = candidates[Math.floor(rng() * candidates.length)];
          const tn = targets[Math.floor(rng() * targets.length)];
          const fp = SGE.getNodeDef(fn.type).outputs[0];
          const tp = SGE.getNodeDef(tn.type).inputs[0];
          if (fn.id !== tn.id && !SGE.wouldCreateCycle(workGraph, fn.id, tn.id)) {
            workGraph.edges = workGraph.edges.filter((e) => !(e.toNode === tn.id && e.toPort === tp.id));
            workGraph.edges.push({ id: SGE.uid('ve'), fromNode: fn.id, fromPort: fp.id, toNode: tn.id, toPort: tp.id });
          }
        }
      } else {
        // Remove a non-Output node
        const removable = workGraph.nodes.filter((n) => n.type !== 'Output');
        if (removable.length > 2) {
          const victim = removable[Math.floor(rng() * removable.length)];
          workGraph.nodes = workGraph.nodes.filter((n) => n.id !== victim.id);
          workGraph.edges = workGraph.edges.filter((e) => e.fromNode !== victim.id && e.toNode !== victim.id);
        }
      }
    }

    let undoCount = 0;
    while (hist.canUndo()) {
      workGraph = hist.undo(workGraph);
      undoCount++;
    }
    const finalHash = SGE.canonicalGraphSnapshot(workGraph);
    const finalGlsl = SGE.compileGraph(workGraph).frag;
    const undoOk = undoCount === 200 && finalHash === initHash && finalGlsl === initGlsl;
    addCheck(
      '무작위 편집 200회 → 전부 취소 복원',
      undoOk,
      `${undoCount}회 취소 · 상태 ${finalHash === initHash ? '완전 일치' : '불일치'} · GLSL ${finalGlsl === initGlsl ? '일치' : '불일치'}`,
      '200회 취소 후 초기 상태와 완전 일치'
    );

    // 6. Extra checks: Cycle detection, CSE deduplication, dead node elimination, compile error isolation
    const cycG = SGE.createEmptyGraph('cycle');
    cycG.nodes.push({ id: 'a', type: 'Add', x: 0, y: 0, params: {} });
    cycG.nodes.push({ id: 'b', type: 'Multiply', x: 200, y: 0, params: {} });
    cycG.edges.push({ id: 'e1', fromNode: 'a', fromPort: 'out', toNode: 'b', toPort: 'a' });
    const cycCheck = SGE.validateConnection(cycG, cycG, { nodeId: 'b', portId: 'out', direction: 'out' }, { nodeId: 'a', portId: 'a', direction: 'in' });
    addCheck('순환 연결 차단 및 안내', !cycCheck.ok && cycCheck.code === 'CYCLE', cycCheck.reason, '차단 + 사유 안내');

    const cseG = SGE.createEmptyGraph('cse');
    cseG.nodes.push({ id: 'u1', type: 'UV', x: 0, y: 0, params: { channel: '0' } });
    cseG.nodes.push({ id: 'u2', type: 'UV', x: 0, y: 120, params: { channel: '0' } });
    cseG.nodes.push({ id: 's1', type: 'Sin', x: 200, y: 0, params: {} });
    cseG.nodes.push({ id: 's2', type: 'Sin', x: 200, y: 120, params: {} });
    cseG.nodes.push({ id: 'dead', type: 'Voronoi', x: 0, y: 300, params: {} });
    cseG.nodes.push({ id: 'comb', type: 'Combine', x: 400, y: 60, params: {} });
    cseG.edges.push({ id: 'e1', fromNode: 'u1', fromPort: 'out', toNode: 's1', toPort: 'x' });
    cseG.edges.push({ id: 'e2', fromNode: 'u2', fromPort: 'out', toNode: 's2', toPort: 'x' });
    cseG.edges.push({ id: 'e3', fromNode: 's1', fromPort: 'out', toNode: 'comb', toPort: 'x' });
    cseG.edges.push({ id: 'e4', fromNode: 's2', fromPort: 'out', toNode: 'comb', toPort: 'y' });
    cseG.edges.push({ id: 'e5', fromNode: 'comb', fromPort: 'xyz', toNode: 'out_1', toPort: 'albedo' });
    const cseComp = SGE.compileGraph(cseG);
    const deadOmitted = cseComp.unusedNodeIds.has('dead') && !/sge_voronoi/.test(cseComp.frag);
    const cseMerged = cseComp.dedupedCount >= 2;
    addCheck('중복 계산 병합(CSE) & 미사용 노드 제거', deadOmitted && cseMerged, `병합 ${cseComp.dedupedCount}건 · dead 제외=${deadOmitted}`, '병합>=2 & 미사용 제거');

    const badG = SGE.createEmptyGraph('errTest');
    badG.nodes.push({ id: 'bad_1', type: 'CustomGLSL', x: 200, y: 180, params: { expr: 'undefinedFn(1.0', outType: 'vec3' } });
    badG.edges.push({ id: 'eb', fromNode: 'bad_1', fromPort: 'out', toNode: 'out_1', toPort: 'albedo' });
    const badComp = SGE.compileGraph(badG);
    const hadGood = !!app.preview.program;
    const errRes = app.preview.applyCompiled(badComp);
    const keptGood = !errRes.ok && hadGood && !!app.preview.program && errRes.errors.some((e) => (e.nodeIds || []).includes('bad_1'));
    // Restore clean example on preview
    app.recompile();
    addCheck('컴파일 오류 복구 & 문제 노드 지목', keptGood, `오류 ${errRes.errors.length}건 · 이전 그림 유지=${!!app.preview.program} · bad_1 지목=${errRes.errors.some((e) => (e.nodeIds || []).includes('bad_1'))}`, '이전 그림 유지 + 오류 노드 지목');

    const allPass = checks.every((c) => c.pass);
    progEl.textContent = allPass ? `전체 통과 (${checks.length}/${checks.length})` : `일부 실패 (${checks.filter((c) => c.pass).length}/${checks.length})`;
    progEl.className = 'verify-progress ' + (allPass ? 'all-pass' : 'has-fail');

    bodyEl.innerHTML = `
      <table class="verify-table">
        <thead><tr><th>검사 항목</th><th>결과</th><th>측정값</th><th>기준</th></tr></thead>
        <tbody>
          ${checks
            .map(
              (c) => `<tr class="${c.pass ? 'pass' : 'fail'}">
                <td>${c.name}</td>
                <td><span class="v-badge ${c.pass ? 'pass' : 'fail'}">${c.pass ? 'PASS' : 'FAIL'}</span></td>
                <td class="mono">${c.measured}</td>
                <td>${c.expected}</td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>
    `;

    window.__verify = { done: true, checks };
  }

  SGE.runVerifySuite = runVerifySuite;
})((window.SGE = window.SGE || {}));
