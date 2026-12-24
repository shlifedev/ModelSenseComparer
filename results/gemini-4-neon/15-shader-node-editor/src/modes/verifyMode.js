// ?verify=1 Automated Verification Suite
// Tests:
//  1. 6 Showcase Presets compile in real WebGL2
//  2. 200 Random Valid Graphs compile in real WebGL2
//  3. Save/Load JSON & Short Share String round-trip produce identical GLSL code
//  4. 200 Random Edits undone 200 times restore bit-identical initial graph state
//  5. Node catalog >= 40, cycle/type guards, DCE & CSE, compile error recovery
// Displays results in an on-screen table and sets:
//   window.__verify = { done: true, checks: [{ name, pass, measured, expected }] }

import { SHOWCASE_PRESETS, generateRandomValidGraph, createRng, createDissolvePreset } from '../core/presets.js';
import { CREATABLE_NODE_DEFS, NODE_DEF_MAP, getNodePorts } from '../core/nodes.js';
import { GraphStore, validateConnection, createEmptyDoc } from '../core/graph.js';
import { compileGraph } from '../core/compiler.js';
import { serializeDocJSON, parseDocJSON, encodeShareString, decodeShareString } from '../core/serialize.js';

const nextTick = () => new Promise(r => setTimeout(r, 0));

export class VerifyRunner {
  constructor(app) {
    this.app = app;
    this.modalEl = null;
  }

  async run() {
    window.__verify = { done: false, checks: [] };
    this._mountModal();
    const checks = [];
    const t0 = performance.now();

    const addCheck = (name, pass, measured, expected, detail = '') => {
      checks.push({ name, pass: !!pass, measured: String(measured), expected: String(expected) });
      this._renderRows(checks, detail);
    };

    // ------------------------------------------------------------------
    // 1. Node Catalog >= 40 types
    // ------------------------------------------------------------------
    this._setProgress(5, '노드 카탈로그 검사 중...');
    const nodeTypesCount = CREATABLE_NODE_DEFS.length;
    addCheck(
      '노드 종류 수 (40종 이상)',
      nodeTypesCount >= 40,
      `${nodeTypesCount}종`,
      '>= 40종'
    );
    await nextTick();

    // ------------------------------------------------------------------
    // 2. Compile All 6 Showcase Presets in Real WebGL2
    // ------------------------------------------------------------------
    this._setProgress(12, '예제 셰이더 6개 WebGL2 컴파일 검사 중...');
    let presetPass = 0;
    const presetFails = [];
    const presetDocs = [];
    for (const preset of SHOWCASE_PRESETS) {
      const doc = preset.create();
      presetDocs.push({ name: preset.name, doc });
      const comp = compileGraph(doc);
      const glRes = comp.errors.length
        ? { ok: false, error: comp.errors[0].message }
        : this.app.preview3d.testCompile(comp.vertexSource, comp.fragmentSource);
      if (glRes.ok) presetPass++;
      else presetFails.push(`${preset.id}: ${glRes.error}`);
    }
    addCheck(
      '예제 6개 WebGL2 컴파일',
      presetPass === 6,
      `${presetPass}/6`,
      '6/6',
      presetFails.join('; ')
    );
    await nextTick();

    // ------------------------------------------------------------------
    // 3. Compile 200 Random Valid Graphs in Real WebGL2 (chunked for responsiveness)
    // ------------------------------------------------------------------
    const TOTAL_RANDOM = 200;
    let randPass = 0;
    const randFails = [];
    const sampleRandomDocs = [];
    const CHUNK = 10;
    for (let i = 1; i <= TOTAL_RANDOM; i++) {
      const doc = generateRandomValidGraph(i);
      if (i <= 20) sampleRandomDocs.push({ name: `Random #${i}`, doc });
      const comp = compileGraph(doc);
      const glRes = comp.errors.length
        ? { ok: false, error: comp.errors[0].message }
        : this.app.preview3d.testCompile(comp.vertexSource, comp.fragmentSource);
      if (glRes.ok) {
        randPass++;
      } else if (randFails.length < 5) {
        randFails.push(`#${i}: ${glRes.error}`);
      }
      if (i % CHUNK === 0) {
        this._setProgress(15 + Math.round((i / TOTAL_RANDOM) * 50), `무작위 유효 그래프 WebGL2 컴파일 중 (${i}/${TOTAL_RANDOM})...`);
        await nextTick();
      }
    }
    addCheck(
      '무작위 유효 그래프 200개 WebGL2 컴파일',
      randPass === TOTAL_RANDOM,
      `${randPass}/${TOTAL_RANDOM}`,
      `${TOTAL_RANDOM}/${TOTAL_RANDOM}`,
      randFails.join('; ')
    );

    // ------------------------------------------------------------------
    // 4. Save/Load JSON & Short Share String Round-Trip GLSL Code Equivalence
    // ------------------------------------------------------------------
    this._setProgress(70, '저장/불러오기 및 공유 문자열 코드 일치 검사 중...');
    // Also include a graph containing a Subgraph + Comments to ensure full fidelity
    const sgStore = new GraphStore(createDissolvePreset());
    const innerIds = sgStore.doc.nodes.filter(n => n.type !== 'Output').slice(0, 4).map(n => n.id);
    sgStore.groupIntoSubgraph(innerIds, 'VerifySubgraph', false);

    const roundTripTargets = [
      ...presetDocs,
      { name: 'Dissolve+Subgraph', doc: sgStore.doc },
      ...sampleRandomDocs.slice(0, 13),
    ];
    let rtPass = 0;
    let avgShareLen = 0;
    for (const item of roundTripTargets) {
      const origComp = compileGraph(item.doc);
      const fromJson = parseDocJSON(serializeDocJSON(item.doc));
      const jsonComp = compileGraph(fromJson);
      const shareStr = encodeShareString(item.doc);
      avgShareLen += shareStr.length;
      const fromShare = decodeShareString(shareStr);
      const shareComp = compileGraph(fromShare);

      const sameJson = jsonComp.vertexSource === origComp.vertexSource && jsonComp.fragmentSource === origComp.fragmentSource;
      const sameShare = shareComp.vertexSource === origComp.vertexSource && shareComp.fragmentSource === origComp.fragmentSource;
      if (sameJson && sameShare) rtPass++;
    }
    avgShareLen = Math.round(avgShareLen / roundTripTargets.length);
    addCheck(
      '저장/불러오기 & 공유 문자열 코드 일치',
      rtPass === roundTripTargets.length,
      `${rtPass}/${roundTripTargets.length} (공유 평균 ${avgShareLen}자)`,
      `${roundTripTargets.length}/${roundTripTargets.length}`
    );
    await nextTick();

    // ------------------------------------------------------------------
    // 5. 200 Random Edits -> 200 Undos Exact State Restoration
    // ------------------------------------------------------------------
    this._setProgress(82, '무작위 편집 200회 실행 및 200단계 실행 취소 검증 중...');
    const editStore = new GraphStore(createDissolvePreset());
    const initialJson = JSON.stringify(editStore.doc);
    const initialComp = compileGraph(editStore.doc);
    const rng = createRng(20261224);
    const pick = (arr) => arr[Math.floor(rng() * arr.length)];
    const addPool = ['Float', 'Add', 'Multiply', 'Sin', 'Cos', 'Color', 'SimplexNoise', 'Vec2', 'Vec3', 'Clamp', 'Lerp', 'Fresnel', 'Reroute', 'OneMinus'];

    let applied = 0;
    let attempts = 0;
    while (applied < 200 && attempts < 1200) {
      attempts++;
      const op = Math.floor(rng() * 8);
      const prevLen = editStore.undoStack.length;
      const scope = editStore.scope;

      if (op === 0 || scope.nodes.length < 6) {
        const t = pick(addPool);
        editStore.addNode(t, Math.round(rng() * 1400 - 200), Math.round(rng() * 700 - 250));
      } else if (op === 1) {
        const removable = scope.nodes.filter(n => !NODE_DEF_MAP[n.type]?.singleton);
        if (removable.length > 4) {
          editStore.removeNodes([pick(removable).id]);
        }
      } else if (op === 2) {
        const n = pick(scope.nodes);
        editStore.moveNodes([[n.id, { x: n.x + Math.round((rng() - 0.5) * 160), y: n.y + Math.round((rng() - 0.5) * 160) }]]);
      } else if (op === 3) {
        // Attempt a random valid connection
        const nA = pick(scope.nodes);
        const nB = pick(scope.nodes);
        const outs = getNodePorts(nA, editStore.doc).outputs;
        const ins = getNodePorts(nB, editStore.doc).inputs;
        if (outs.length && ins.length) {
          editStore.connect(nA.id, pick(outs).id, nB.id, pick(ins).id);
        }
      } else if (op === 4 && scope.edges.length > 2) {
        editStore.disconnectEdge(pick(scope.edges).id);
      } else if (op === 5) {
        const withFloatParam = scope.nodes.filter(n => NODE_DEF_MAP[n.type]?.params?.some(p => p.kind === 'float'));
        if (withFloatParam.length) {
          const n = pick(withFloatParam);
          const p = NODE_DEF_MAP[n.type].params.find(x => x.kind === 'float');
          editStore.setParam(n.id, p.id, Math.round(rng() * 100) / 100);
        } else {
          editStore.addComment(Math.round(rng() * 500), Math.round(rng() * 300), 260, 180, `Edit #${applied}`, '#38bdf8');
        }
      } else if (op === 6) {
        if (scope.comments.length < 8 && rng() > 0.35) {
          editStore.addComment(Math.round(rng() * 600), Math.round(rng() * 300), 240, 160, `Group ${applied}`, '#10b981');
        } else if (scope.comments.length > 0) {
          editStore.removeComment(pick(scope.comments).id);
        }
      } else if (op === 7) {
        editStore.autoLayout();
      }

      if (editStore.undoStack.length > prevLen) applied++;
    }

    const mutated = JSON.stringify(editStore.doc) !== initialJson;
    let undone = 0;
    while (undone < applied && editStore.undo()) undone++;
    const restoredJson = JSON.stringify(editStore.doc);
    const restoredComp = compileGraph(editStore.doc);
    const exactMatch = mutated
      && undone === 200
      && restoredJson === initialJson
      && restoredComp.vertexSource === initialComp.vertexSource
      && restoredComp.fragmentSource === initialComp.fragmentSource;

    addCheck(
      '무작위 편집 200회 실행 취소 복원',
      exactMatch,
      `${undone}/200 취소 (${exactMatch ? '초기 상태 완전 일치' : '불일치'})`,
      '200/200 초기 상태 완전 일치'
    );
    await nextTick();

    // ------------------------------------------------------------------
    // 6. Cycle Blocking & Incompatible Type Reason Check
    // ------------------------------------------------------------------
    this._setProgress(90, '순환 연결 차단 · DCE/CSE · 컴파일 오류 복구 검사 중...');
    const guardStore = new GraphStore(createEmptyDoc('GuardTest', true));
    const nAdd1 = guardStore.addNode('Add', 0, 0);
    const nAdd2 = guardStore.addNode('Add', 200, 0);
    const nCol = guardStore.addNode('Color', 0, 160);
    const nGrad = guardStore.addNode('Gradient', 200, 160);
    guardStore.connect(nAdd1.id, 'out', nAdd2.id, 'a');
    const cycleRes = validateConnection(guardStore.doc, null, nAdd2.id, 'out', nAdd1.id, 'a');
    const typeRes = validateConnection(guardStore.doc, null, nCol.id, 'rgb', nGrad.id, 't'); // vec3 -> float blocked
    const guardOk = !cycleRes.ok && cycleRes.reason.includes('순환') && !typeRes.ok && typeRes.reason.includes('float');
    addCheck(
      '순환 연결 차단 및 타입 오류 안내',
      guardOk,
      guardOk ? '사이클·타입 차단 + 사유 반환' : '일부 누락',
      '차단 + 사유 메시지'
    );

    // ------------------------------------------------------------------
    // 7. DCE (Dead Code Elimination) & CSE (Single Evaluation)
    // ------------------------------------------------------------------
    const optStore = new GraphStore(createEmptyDoc('OptTest', true));
    const outId = optStore.doc.nodes[0].id;
    const u1 = optStore.addNode('UV', 0, 0);
    const s1 = optStore.addNode('SimplexNoise', 200, -60, { inputs: { scale: 5.0 } });
    const s2 = optStore.addNode('SimplexNoise', 200, 60, { inputs: { scale: 5.0 } }); // identical duplicate -> CSE!
    const dead1 = optStore.addNode('Voronoi', 200, 260); // disconnected -> DCE!
    const addN = optStore.addNode('Add', 420, 0);
    optStore.connect(u1.id, 'uv', s1.id, 'uv');
    optStore.connect(u1.id, 'uv', s2.id, 'uv');
    optStore.connect(s1.id, 'out', addN.id, 'a');
    optStore.connect(s2.id, 'out', addN.id, 'b');
    optStore.connect(addN.id, 'out', outId, 'baseColor');
    const optComp = compileGraph(optStore.doc);
    const mainBody = optComp.fragmentSource.split('void main()')[1] || '';
    const simplexCallCount = (mainBody.match(/simplexNoise2D\(/g) || []).length;
    const hasDeadVoronoi = optComp.fragmentSource.includes('voronoi2D');
    const optOk = optComp.stats.deadEliminated >= 1 && optComp.stats.cseMerged >= 1 && simplexCallCount === 1 && !hasDeadVoronoi && !!dead1;
    addCheck(
      '미사용 노드 제거(DCE) & 중복 계산 병합(CSE)',
      optOk,
      `미사용 제거 ${optComp.stats.deadEliminated}, CSE ${optComp.stats.cseMerged}, 호출 ${simplexCallCount}회`,
      'DCE>=1, CSE>=1, 호출 1회'
    );

    // ------------------------------------------------------------------
    // 8. Compile Error Resilience & Offending Node Pinpointing
    // ------------------------------------------------------------------
    const goodDoc = createDissolvePreset();
    const goodComp = compileGraph(goodDoc);
    this.app.preview3d.updateShader(goodComp);
    const prevProgram = this.app.preview3d.activeProgram;

    const errStore = new GraphStore(createEmptyDoc('ErrTest', true));
    const errOut = errStore.doc.nodes[0].id;
    const badNode = errStore.addNode('CustomGLSL', 120, 120, {
      params: { outputType: 'vec3', expression: 'undefined_symbol_xyz(1.0)' },
    });
    errStore.connect(badNode.id, 'out', errOut, 'baseColor');
    const badComp = compileGraph(errStore.doc);
    const errRes = this.app.preview3d.updateShader(badComp);
    const keptGood = this.app.preview3d.activeProgram === prevProgram && prevProgram !== null;
    const mappedNode = errRes.errors?.some(e => e.nodeId === badNode.id);
    const errOk = !errRes.ok && keptGood && mappedNode;
    addCheck(
      '컴파일 오류 시 마지막 정상 셰이더 유지 & 문제 노드 지목',
      errOk,
      errOk ? `정상 셰이더 유지 + 노드 ${badNode.id} 지목` : '복구/매핑 실패',
      '유지 + 오류 노드 지목'
    );

    // Restore a nice showcase shader on the main preview after verification finishes
    this.app.loadPreset('dissolve');

    const elapsed = Math.round(performance.now() - t0);
    const allPass = checks.every(c => c.pass);
    this._setProgress(100, allPass ? `모든 검사 통과 (${checks.length}/${checks.length} · ${elapsed}ms)` : `일부 검사 실패 (${elapsed}ms)`, allPass);

    window.__verify = {
      done: true,
      checks,
    };
  }

  _mountModal() {
    if (this.modalEl) this.modalEl.remove();
    const el = document.createElement('div');
    el.className = 'verify-overlay';
    el.innerHTML = `
      <div class="verify-card">
        <div class="verify-head">
          <div>
            <span class="mode-pill">VERIFY MODE</span>
            <h2>자동 검증 리포트 (<code>?verify=1</code>)</h2>
          </div>
          <button type="button" class="btn small" id="verify-close">닫고 에디터 보기</button>
        </div>
        <div class="verify-progress-wrap">
          <div class="verify-progress-bar"><div class="verify-progress-fill" style="width:0%"></div></div>
          <div class="verify-status">검증 준비 중...</div>
        </div>
        <table class="verify-table">
          <thead>
            <tr>
              <th>검사 항목</th>
              <th>결과</th>
              <th>측정값</th>
              <th>기준값</th>
            </tr>
          </thead>
          <tbody id="verify-tbody"></tbody>
        </table>
      </div>
    `;
    document.body.appendChild(el);
    this.modalEl = el;
    this.fillEl = el.querySelector('.verify-progress-fill');
    this.statusEl = el.querySelector('.verify-status');
    this.tbodyEl = el.querySelector('#verify-tbody');
    el.querySelector('#verify-close').onclick = () => el.remove();
  }

  _setProgress(pct, text, allPass = null) {
    if (!this.modalEl) return;
    this.fillEl.style.width = `${pct}%`;
    if (allPass === true) this.fillEl.style.background = '#10b981';
    if (allPass === false) this.fillEl.style.background = '#ef4444';
    this.statusEl.textContent = text;
  }

  _renderRows(checks) {
    if (!this.tbodyEl) return;
    this.tbodyEl.innerHTML = checks.map(c => `
      <tr class="${c.pass ? 'pass' : 'fail'}">
        <td>${c.name}</td>
        <td><span class="badge ${c.pass ? 'pass' : 'fail'}">${c.pass ? 'PASS' : 'FAIL'}</span></td>
        <td class="mono">${c.measured}</td>
        <td class="mono">${c.expected}</td>
      </tr>
    `).join('');
  }
}
